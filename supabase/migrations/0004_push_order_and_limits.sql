-- Phase 7 review fixes.
-- 1. Pushes to one group run one at a time (transaction advisory lock), so within a group revision order equals
--    commit order and a device's pull cursor can never jump over a row that commits later.
-- 2. Abuse limits: at most 20000 items per group, item data under 4 KB (track snapshots are under 1 KB).
-- 3. Old pairing attempts (over 1 day) are cleaned up when a code is made.
-- 4. group_device_count(): how many devices are in the caller's group (shown in Settings).
alter table public.library_items drop constraint if exists library_items_data_check;
alter table public.library_items add constraint library_items_data_check check (pg_column_size(data) < 4096);

create or replace function public.push_library_items(items jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  gid uuid := public.my_group_id();
  written integer;
begin
  if gid is null then raise exception 'no_group'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then raise exception 'bad_items'; end if;
  perform pg_advisory_xact_lock(hashtextextended(gid::text, 0));
  if (select count(*) from public.library_items where group_id = gid) > 20000 then raise exception 'group_full'; end if;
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
  delete from public.pairing_attempts where attempted_at < now() - interval '1 day';
  bytes := extensions.gen_random_bytes(8);
  for i in 0..7 loop
    raw := raw || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  insert into public.pairing_codes (code_hash, group_id, created_by, expires_at)
  values (encode(extensions.digest(raw, 'sha256'), 'hex'), gid, uid, now() + interval '10 minutes');
  return substr(raw, 1, 4) || '-' || substr(raw, 5, 4);
end $$;

create or replace function public.group_device_count() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.group_members m where m.group_id = public.my_group_id()
$$;

revoke all on function public.push_library_items(jsonb), public.create_pairing_code(), public.group_device_count()
  from public, anon;
grant execute on function public.push_library_items(jsonb), public.create_pairing_code(), public.group_device_count()
  to authenticated;
