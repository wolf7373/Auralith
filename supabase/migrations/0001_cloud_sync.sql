-- Auralith Phase 7: cross-device sync (SPEC G1-G3).
-- Run once in the Supabase SQL editor of the Auralith project (not Resonix). Safe to re-run.
--
-- Model: every device is an anonymous Supabase user (role "authenticated"). Paired devices share one sync group.
-- Clients may only READ their own group's rows (RLS). Every write goes through the SECURITY DEFINER functions
-- below, which always use auth.uid() and never trust a group id from the client. RLS is never disabled, and the
-- client never has the service_role key.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.sync_groups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  user_id uuid primary key references auth.users (id) on delete cascade, -- one group per device
  group_id uuid not null references public.sync_groups (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index if not exists group_members_group_idx on public.group_members (group_id);

create sequence if not exists public.library_revision_seq;

-- One row per synced thing: kind 'playlist' (name/description), 'playlist_track' (one track in one playlist,
-- with its position), 'liked' (one liked song). Deletes are tombstones (deleted = true), never row deletes,
-- so an offline device learns about them. updated_at = client ms when the change was made: newer wins.
create table if not exists public.library_items (
  group_id uuid not null references public.sync_groups (id) on delete cascade,
  kind text not null check (kind in ('playlist', 'playlist_track', 'liked')),
  item_id text not null check (char_length(item_id) between 1 and 300),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 16384),
  deleted boolean not null default false,
  updated_at bigint not null,
  revision bigint not null default nextval('public.library_revision_seq'), -- server order, the pull cursor
  primary key (group_id, kind, item_id)
);
create index if not exists library_items_pull_idx on public.library_items (group_id, revision);

-- Only hashes (sha256 hex) are stored, never the code itself.
create table if not exists public.pairing_codes (
  code_hash text primary key,
  group_id uuid not null references public.sync_groups (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists public.pairing_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now(),
  success boolean not null
);
create index if not exists pairing_attempts_user_idx on public.pairing_attempts (user_id, attempted_at);

-- RLS on every table. Read policies only; no insert/update/delete policies at all.
alter table public.sync_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.library_items enable row level security;
alter table public.pairing_codes enable row level security;
alter table public.pairing_attempts enable row level security;

revoke all on public.sync_groups, public.group_members, public.library_items, public.pairing_codes,
  public.pairing_attempts from anon, authenticated;
grant select on public.group_members, public.library_items to authenticated;

create or replace function public.my_group_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select gm.group_id from public.group_members gm where gm.user_id = auth.uid()
$$;

drop policy if exists "own membership" on public.group_members;
create policy "own membership" on public.group_members for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "own group items" on public.library_items;
create policy "own group items" on public.library_items for select to authenticated
  using (group_id = (select public.my_group_id()));

-- Puts the caller in a group of its own if it has none. Returns the caller's group.
create or replace function public.ensure_sync_group() returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select group_id into gid from public.group_members where user_id = uid;
  if gid is null then
    insert into public.sync_groups default values returning id into gid;
    insert into public.group_members (user_id, group_id) values (uid, gid);
  end if;
  return gid;
end $$;

-- New 8-character code XXXX-XXXX from 32 symbols (no 0/O/1/I), valid 10 minutes, for the caller's group.
-- Earlier unused codes of the group stop working.
create or replace function public.create_pairing_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  uid uuid := auth.uid();
  gid uuid;
  bytes bytea;
  raw text := '';
  i int;
begin
  gid := public.ensure_sync_group();
  delete from public.pairing_codes where group_id = gid and used_at is null;
  delete from public.pairing_codes where expires_at < now() - interval '1 day';
  bytes := extensions.gen_random_bytes(8);
  for i in 0..7 loop
    raw := raw || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1); -- 256 % 32 = 0: no bias
  end loop;
  insert into public.pairing_codes (code_hash, group_id, created_by, expires_at)
  values (encode(extensions.digest(raw, 'sha256'), 'hex'), gid, uid, now() + interval '10 minutes');
  return substr(raw, 1, 4) || '-' || substr(raw, 5, 4);
end $$;

-- Joins the group behind a code. Throttled: 5 wrong tries in 15 minutes block this device for 15 minutes.
-- Errors: not_signed_in, throttled, invalid_code (wrong, expired or already used: same answer on purpose).
create or replace function public.redeem_pairing_code(code text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  norm text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  target public.pairing_codes%rowtype;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.pairing_attempts
      where user_id = uid and not success and attempted_at > now() - interval '15 minutes') >= 5 then
    raise exception 'throttled';
  end if;
  select * into target from public.pairing_codes
  where code_hash = encode(extensions.digest(norm, 'sha256'), 'hex') and used_at is null and expires_at > now()
  for update;
  if not found or norm !~ '^[A-HJ-NP-Z2-9]{8}$' then
    insert into public.pairing_attempts (user_id, success) values (uid, false);
    return null; -- the client shows invalid_code; a raise here would roll back the attempt row
  end if;
  update public.pairing_codes set used_at = now() where code_hash = target.code_hash;
  insert into public.pairing_attempts (user_id, success) values (uid, true);
  insert into public.group_members (user_id, group_id) values (uid, target.group_id)
  on conflict (user_id) do update set group_id = excluded.group_id, joined_at = now();
  return target.group_id;
end $$;

-- Leaves the group (this device stops syncing). The group's data stays for the other devices.
create or replace function public.leave_sync_group() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.group_members where user_id = auth.uid()
$$;

-- Writes changes into the caller's group. Newer updated_at wins; an older or equal one is ignored.
-- items: [{ kind, item_id, data, deleted, updated_at }], at most 500 per call.
create or replace function public.push_library_items(items jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  gid uuid := public.my_group_id();
  written integer;
begin
  if gid is null then raise exception 'no_group'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then raise exception 'bad_items'; end if;
  insert into public.library_items (group_id, kind, item_id, data, deleted, updated_at)
  select gid, e->>'kind', e->>'item_id', coalesce(e->'data', '{}'::jsonb), coalesce((e->>'deleted')::boolean, false),
         (e->>'updated_at')::bigint
  from jsonb_array_elements(items) e
  on conflict (group_id, kind, item_id) do update
    set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at,
        revision = nextval('public.library_revision_seq')
    where excluded.updated_at > public.library_items.updated_at;
  get diagnostics written = row_count;
  return written;
end $$;

revoke all on function public.my_group_id(), public.ensure_sync_group(), public.create_pairing_code(),
  public.redeem_pairing_code(text), public.leave_sync_group(), public.push_library_items(jsonb) from public, anon;
grant execute on function public.my_group_id(), public.ensure_sync_group(), public.create_pairing_code(),
  public.redeem_pairing_code(text), public.leave_sync_group(), public.push_library_items(jsonb) to authenticated;
