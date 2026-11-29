-- Phase 7 RLS / pairing check (SPEC G2, G3). Run in the Auralith project's SQL editor (as postgres) AFTER
-- migrations 0001-0004. It creates 4 throwaway users (A, B, D paired; C unpaired), acts as each of them
-- through the real `authenticated` / `anon` roles, records PASS/FAIL per check, deletes everything it made,
-- and prints the result table. Every row must say ok = true.
create temp table if not exists rls_results (n serial, step text, ok boolean, detail text);
truncate rls_results;

do $$
declare
  admin_role text := current_user;
  ua uuid := gen_random_uuid();
  ub uuid := gen_random_uuid();
  uc uuid := gen_random_uuid();
  ud uuid := gen_random_uuid();
  ga uuid; gb uuid; gc uuid; gd uuid;
  code text;
  cnt int;
  res uuid;
  i int;

  -- as_user(null) = anon (no JWT)
begin
  insert into auth.users (id, aud, role, is_anonymous) values
    (ua, 'authenticated', 'authenticated', true),
    (ub, 'authenticated', 'authenticated', true),
    (uc, 'authenticated', 'authenticated', true);

  -- RLS is on for every sync table
  select count(*) into cnt from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname = 'public' and c.relname in ('sync_groups','group_members','library_items','pairing_codes','pairing_attempts')
    and c.relrowsecurity;
  insert into rls_results (step, ok, detail) values ('rls enabled on 5 tables', cnt = 5, cnt || '/5');

  -- A: own group, two items, a code
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  ga := public.ensure_sync_group();
  perform public.push_library_items('[{"kind":"playlist","item_id":"pl1","data":{"name":"A private"},"deleted":false,"updated_at":1000},
                                      {"kind":"liked","item_id":"t1","data":{"title":"x"},"deleted":false,"updated_at":1000}]'::jsonb);
  code := public.create_pairing_code();
  select count(*) into cnt from public.library_items;
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('A reads own 2 items', cnt = 2, cnt::text);
  insert into rls_results (step, ok, detail) values ('code format XXXX-XXXX', code ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$', code);
  select count(*) into cnt from public.pairing_codes where code_hash = code or code_hash = replace(code, '-', '');
  insert into rls_results (step, ok, detail) values ('code stored only as hash', cnt = 0, cnt::text);

  -- LWW: older write ignored, newer wins
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.push_library_items('[{"kind":"playlist","item_id":"pl1","data":{"name":"older"},"deleted":false,"updated_at":900}]'::jsonb);
  select count(*) into cnt from public.library_items where item_id = 'pl1' and data->>'name' = 'A private';
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('older write ignored (LWW)', cnt = 1, cnt::text);

  -- C: unpaired, sees nothing of A, cannot write tables directly
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  gc := public.ensure_sync_group();
  select count(*) into cnt from public.library_items;
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('unpaired C sees 0 items', cnt = 0, cnt::text);

  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    insert into public.library_items (group_id, kind, item_id, data, updated_at) values (ga, 'liked', 'evil', '{}', 9e12);
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('C direct insert into A group blocked', false, 'insert succeeded');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('C direct insert into A group blocked', true, sqlerrm);
  end;

  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    update public.group_members set group_id = ga where user_id = uc;
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('C cannot move itself into A group', false, 'update succeeded');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('C cannot move itself into A group', true, sqlerrm);
  end;

  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    select count(*) into cnt from public.pairing_codes;
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('C cannot read pairing codes', false, 'select allowed');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('C cannot read pairing codes', true, sqlerrm);
  end;

  -- B: wrong code rejected, right code joins A's group and sees A's items
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  res := public.redeem_pairing_code('ZZZZ-ZZZZ');
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('wrong code rejected', res is null, coalesce(res::text, 'null'));

  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  res := public.redeem_pairing_code(lower(code));
  select count(*) into cnt from public.library_items;
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('right code pairs B with A', res = ga and cnt = 2, res || ' / ' || cnt);

  -- the same code a second time: single use
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  res := public.redeem_pairing_code(code);
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('used code rejected', res is null, coalesce(res::text, 'null'));

  -- expired code (11 minutes old)
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  code := public.create_pairing_code();
  perform set_config('role', admin_role, true);
  update public.pairing_codes set expires_at = now() - interval '1 minute' where group_id = ga and used_at is null;
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  res := public.redeem_pairing_code(code);
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('expired code rejected', res is null, coalesce(res::text, 'null'));

  -- throttle: C now has 2 wrong tries; 3 more = 5, the next one is throttled
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  for i in 1..3 loop perform public.redeem_pairing_code('ZZZZ-ZZZZ'); end loop;
  perform set_config('role', admin_role, true);
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.redeem_pairing_code('ZZZZ-ZZZZ');
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('6th try throttled', false, 'not throttled');
  exception when others then
    insert into rls_results (step, ok, detail) values ('6th try throttled', sqlerrm = 'throttled', sqlerrm);
  end;

  -- anon (no sign-in): no reads, no functions
  begin
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    select count(*) into cnt from public.library_items;
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('anon cannot read items', false, 'select allowed');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('anon cannot read items', true, sqlerrm);
  end;
  begin
    perform set_config('role', 'anon', true);
    perform public.create_pairing_code();
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('anon cannot call functions', false, 'call allowed');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('anon cannot call functions', true, sqlerrm);
  end;

  -- 0003: joining another group drops this device's old empty group; nobody can call the drop helper directly
  perform set_config('role', admin_role, true);
  insert into auth.users (id, aud, role, is_anonymous) values (ud, 'authenticated', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ud, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  gd := public.ensure_sync_group();
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  code := public.create_pairing_code();
  perform set_config('request.jwt.claims', json_build_object('sub', ud, 'role', 'authenticated')::text, true);
  res := public.redeem_pairing_code(code);
  perform set_config('role', admin_role, true);
  select count(*) into cnt from public.sync_groups where id = gd;
  insert into rls_results (step, ok, detail) values ('join drops own old empty group', res = ga and cnt = 0, cnt::text);
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.drop_group_if_empty(ga);
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('drop helper not callable', false, 'call allowed');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('drop helper not callable', true, sqlerrm);
  end;

  -- 0004: device count of the caller's own group only; data of 4 KB or more refused; anon cannot count
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  cnt := public.group_device_count();
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('group_device_count = 3 (A, B, D)', cnt = 3, cnt::text);
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  cnt := public.group_device_count();
  perform set_config('role', admin_role, true);
  insert into rls_results (step, ok, detail) values ('C counts only its own group (1)', cnt = 1, cnt::text);
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.push_library_items(jsonb_build_array(jsonb_build_object('kind', 'liked', 'item_id', 'big',
      'data', jsonb_build_object('title', (select string_agg(md5(g::text), '') from generate_series(1, 160) g)), 'deleted', false, 'updated_at', 5000)));
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('data of 4 KB+ refused', false, 'push accepted');
  exception when check_violation then
    insert into rls_results (step, ok, detail) values ('data of 4 KB+ refused', true, sqlerrm);
  end;
  begin
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    perform public.group_device_count();
    perform set_config('role', admin_role, true);
    insert into rls_results (step, ok, detail) values ('anon cannot call group_device_count', false, 'call allowed');
  exception when insufficient_privilege then
    insert into rls_results (step, ok, detail) values ('anon cannot call group_device_count', true, sqlerrm);
  end;

  -- 0003: group survives while one member is left, is deleted with its items when the last one leaves
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.leave_sync_group();
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  perform public.leave_sync_group();
  perform set_config('role', admin_role, true);
  select count(*) into cnt from public.sync_groups where id = ga;
  insert into rls_results (step, ok, detail) values ('group kept while a member is left', cnt = 1, cnt::text);
  perform set_config('request.jwt.claims', json_build_object('sub', ud, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.leave_sync_group();
  perform set_config('role', admin_role, true);
  select count(*) into cnt from public.library_items where group_id = ga;
  select count(*) + cnt into cnt from public.sync_groups where id = ga;
  insert into rls_results (step, ok, detail) values ('last leave deletes group + items', cnt = 0, cnt::text);

  -- clean up everything this script made
  perform set_config('role', admin_role, true);
  delete from auth.users where id in (ua, ub, uc, ud);
  delete from public.sync_groups where id in (ga, gc, gd);
end $$;

select step, ok, detail from rls_results order by n;
