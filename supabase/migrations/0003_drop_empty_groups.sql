-- Phase 7: a group nobody is in any more is deleted with its data (cascade), instead of staying on the server.
-- Happens when the last device leaves, and when a device joins another group and leaves its old one empty.
create or replace function public.drop_group_if_empty(gid uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.sync_groups g
  where g.id = gid and not exists (select 1 from public.group_members m where m.group_id = gid)
$$;
revoke all on function public.drop_group_if_empty(uuid) from public, anon, authenticated;

create or replace function public.leave_sync_group() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  gid uuid;
begin
  delete from public.group_members where user_id = auth.uid() returning group_id into gid;
  if gid is not null then perform public.drop_group_if_empty(gid); end if;
end $$;

create or replace function public.redeem_pairing_code(code text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  norm text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  target public.pairing_codes%rowtype;
  old_gid uuid;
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
    return null;
  end if;
  select group_id into old_gid from public.group_members where user_id = uid;
  update public.pairing_codes set used_at = now() where code_hash = target.code_hash;
  insert into public.pairing_attempts (user_id, success) values (uid, true);
  insert into public.group_members (user_id, group_id) values (uid, target.group_id)
  on conflict (user_id) do update set group_id = excluded.group_id, joined_at = now();
  if old_gid is not null and old_gid <> target.group_id then perform public.drop_group_if_empty(old_gid); end if;
  return target.group_id;
end $$;

revoke all on function public.leave_sync_group(), public.redeem_pairing_code(text) from public, anon;
grant execute on function public.leave_sync_group(), public.redeem_pairing_code(text) to authenticated;
