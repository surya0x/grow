-- Run after the roster migration as the migration owner (psql -v ON_ERROR_STOP=1).
begin;
set local plpgsql.check_asserts = on;

do $$
declare
  prefix text := 'cycle-regression-' || gen_random_uuid();
  month date := '2097-03-01';
  t timestamptz := clock_timestamp();
  early_open timestamptz := t - interval '2 hours';
  early_close timestamptz := t + interval '1 hour';
  late_open timestamptz := t + interval '2 hours';
  late_close timestamptz := t + interval '3 hours';
  awal text := prefix || '-awal';
  akhir text := prefix || '-akhir';
  invalid_package text := prefix || '-invalid';
  first_cycle uuid;
  second_cycle uuid;
  bulk_cycle uuid;
  u uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
    gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  legacy uuid;
  first_early uuid;
  second_early uuid;
  expiry uuid;
  partial uuid;
  late uuid;
  deadline timestamptz;
  progress jsonb;
  topic jsonb;
  role_name text;
  protected_table text;
  rpc text;
begin
  foreach protected_table in array array['cycles', 'cycle_members', 'cycle_snapshots'] loop
    assert (select relrowsecurity from pg_class where oid = ('public.' || protected_table)::regclass);
    foreach role_name in array array['anon', 'authenticated'] loop
      assert not has_table_privilege(role_name, 'public.' || protected_table,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');
    end loop;
    assert not has_table_privilege('service_role', 'public.' || protected_table, 'INSERT,UPDATE,DELETE,TRUNCATE');
  end loop;
  assert not has_table_privilege('service_role', 'public.cycle_snapshots', 'SELECT');
  assert not has_table_privilege('anon', 'public.attempt_outcomes', 'SELECT');
  assert not has_table_privilege('authenticated', 'public.attempt_outcomes', 'SELECT');
  assert has_table_privilege('service_role', 'public.attempt_outcomes', 'SELECT');
  foreach rpc in array array[
    'save_grow_cycle(uuid,text,date,text,text,timestamptz,timestamptz,timestamptz,timestamptz,boolean,uuid[],uuid[])',
    'grow_students(uuid)', 'start_grow_cycle_attempt(uuid,uuid,text)',
    'student_grow_cycles(uuid)', 'grow_cycle_progress(date,text)'
  ] loop
    assert has_function_privilege('service_role', 'public.' || rpc, 'EXECUTE');
    assert not has_function_privilege('anon', 'public.' || rpc, 'EXECUTE');
    assert not has_function_privilege('authenticated', 'public.' || rpc, 'EXECUTE');
  end loop;

  insert into auth.users (id, email, email_confirmed_at)
    select id, id || '@example.test', case when seq <> 7 then t end
    from unnest(u) with ordinality as students(id, seq);
  insert into public.admin_users (user_id) values (u[6]);
  insert into public.packages (id, title, subject, duration_minutes, published, items)
    select form.id, form.title, 'Matematika', 75, true, jsonb_agg(jsonb_build_object(
      'number', n, 'type', case when n = 3 then 'category' else 'single' end,
      'topic', case when n <= 3 then 'Bilangan' else 'Aljabar' end,
      'prompt', form.title || ' item ' || n, 'options', jsonb_build_array('Ya', 'Tidak'),
      'key', case when n = 3 then '[0,1]'::jsonb else '[0]'::jsonb end, 'explanation', 'Original'
    ) order by n)
    from (values (awal, 'Form A'), (akhir, 'Form B'), (invalid_package, 'Form C')) as form(id, title)
    cross join generate_series(1, 30) as slots(n) group by form.id, form.title;

  begin
    perform public.save_grow_cycle(null, 'Overlapping windows', month, awal, akhir,
      early_open, early_close, t, late_close, false);
    raise exception 'Accepted overlapping windows';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Invalid cycle schedule';
  end;
  begin
    perform public.save_grow_cycle(null, 'Unbounded schedule', month, awal, akhir,
      '-infinity', early_close, late_open, late_close, false);
    raise exception 'Accepted an unbounded schedule';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Invalid cycle schedule';
  end;
  update public.packages set items = jsonb_set(items, '{0,topic}', '"Lainnya"') where id = invalid_package;
  begin
    perform public.save_grow_cycle(null, 'Unmatched pair', month, awal, invalid_package,
      early_open, early_close, late_open, late_close, false);
    raise exception 'Accepted an unmatched blueprint';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Packages must match by subject, duration and blueprint';
  end;
  update public.packages set items = jsonb_set(jsonb_set(jsonb_set(items, '{0,topic}', '"Bilangan"'),
    '{0,prompt}', '" fOrm   a Item 2 "'), '{0,options}', '["  TIDAK", " YA "]') where id = invalid_package;
  begin
    perform public.save_grow_cycle(null, 'Duplicated pair', month, awal, invalid_package,
      early_open, early_close, late_open, late_close, false);
    raise exception 'Accepted a duplicate question in another slot';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Packages share a question';
  end;

  assert not has_function_privilege('service_role',
    'public._save_grow_schedule(uuid,text,date,text,text,timestamptz,timestamptz,timestamptz,timestamptz,boolean)', 'EXECUTE');
  assert not public.grow_students(null) @> jsonb_build_array(jsonb_build_object('id',u[6]));
  assert not public.grow_students(null) @> jsonb_build_array(jsonb_build_object('id',u[7]));
  begin
    perform public.save_grow_cycle(null, 'Rejected', month, awal, akhir,
      early_open, early_close, late_open, late_close, false, array[u[1], u[6]]);
    raise exception 'Included admin in roster';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Invalid participants';
  end;
  assert not exists(select 1 from public.cycles where awal_package_id = awal);
  first_cycle := public.save_grow_cycle(null, 'First', month, awal, akhir,
    early_open, early_close, late_open, late_close, false, array[u[1], u[4]]);
  assert public.student_grow_cycles(u[4]) @> jsonb_build_array(jsonb_build_object('id',first_cycle));
  perform public.save_grow_cycle(first_cycle, 'First', month, awal, akhir,
    early_open, early_close, late_open, late_close, false, array[u[3]], array[u[4]]);
  assert public.student_grow_cycles(u[4]) = '[]'::jsonb;
  assert public.student_grow_cycles(u[3]) @> jsonb_build_array(jsonb_build_object('id',first_cycle));
  second_cycle := public.save_grow_cycle(null, 'Second', month, awal, akhir,
    early_open, early_close, late_open, late_close, false, array[u[2], u[4], u[5]]);
  begin
    perform public.save_grow_cycle(second_cycle, 'Second', month, awal, akhir,
      early_open, early_close, late_open, late_close, false, array[u[1]], array[u[4]]);
    raise exception 'Allowed another enrollment for the same month and subject';
  exception when unique_violation then null;
  end;
  assert exists (select 1 from public.cycle_members where cycle_id=second_cycle and user_id=u[4]);
  begin
    perform public.start_grow_cycle_attempt(u[1], second_cycle, 'awal');
    raise exception 'Started a nonmember';
  exception when no_data_found then null;
  end;
  begin
    perform public.start_grow_cycle_attempt(u[4], second_cycle, 'akhir');
    raise exception 'Started before opening';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Cycle phase is closed';
  end;
  assert public.student_grow_cycles(u[6]) = '[]'::jsonb;

  -- Editing a source package before anyone starts cannot change the pinned form.
  update public.packages set title = 'Edited', duration_minutes = 1,
    items = jsonb_set(items, '{0,key}', '[1]') where id = awal;
  legacy := public.start_attempt(u[1], awal);
  first_early := public.start_grow_cycle_attempt(u[1], first_cycle, 'awal');
  assert first_early <> legacy and public.start_attempt(u[1], awal) = legacy;
  select deadline_at into deadline from public.attempts where id = first_early;
  assert (select title = 'Form A' and deadline_at - started_at = interval '75 minutes'
    and items#>'{0,key}' = '[0]'::jsonb from public.attempts where id = first_early);
  assert public.student_grow_cycles(u[1])#>>'{0,awal_attempt_id}' = first_early::text;
  assert public.read_exam(u[2], first_early) is null;
  assert not (public.read_exam(u[1], first_early)#>'{items,0}' ? 'key');

  update public.packages set published = false where id = awal;
  assert public.start_grow_cycle_attempt(u[1], first_cycle, 'awal') = first_early;
  begin
    perform public.start_grow_cycle_attempt(u[2], second_cycle, 'awal');
    raise exception 'Started a retired package';
  exception when no_data_found then
    assert sqlerrm = 'Package unavailable';
  end;
  update public.packages set published = true where id = awal;

  second_early := public.start_grow_cycle_attempt(u[2], second_cycle, 'awal');
  expiry := public.start_grow_cycle_attempt(u[3], first_cycle, 'awal');
  partial := public.start_grow_cycle_attempt(u[5], second_cycle, 'awal');
  assert public.save_answer(u[1], first_early, 1, '[1]', false);  -- fully answered but wrong
  assert public.save_answer(u[2], second_early, 1, '[0]', false);
  assert public.save_answer(u[3], expiry, 1, '[0]', false);
  assert public.save_answer(u[5], partial, 3, '[0,-1]', false);
  assert public.finish_attempt(u[2], second_early);
  assert public.finish_attempt(u[5], partial);
  assert (select result->0 = '{"topic":"Bilangan","status":"correct"}'::jsonb
    from public.attempt_outcomes where id = second_early);
  assert not exists (select 1 from public.attempt_outcomes where id = first_early);
  assert public.grow_students(first_cycle) @> jsonb_build_array(
    jsonb_build_object('id',u[1],'selected',true,'awal','running'));
  assert public.grow_students(second_cycle) @> jsonb_build_array(
    jsonb_build_object('id',u[2],'selected',true,'awal','done','completed',1,'latest',3));
  begin
    perform public.save_grow_cycle(second_cycle, 'Second', month, awal, akhir,
      early_open, early_close, late_open, late_close, false, '{}', array[u[2],u[4]]);
    raise exception 'Removed participant who already started';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Participant already started';
  end;
  assert exists (select 1 from public.cycle_members where cycle_id=second_cycle and user_id=u[4]);
  update public.attempts set started_at = t - interval '2 hours', deadline_at = t - interval '1 hour'
    where id = expiry;

  begin
    perform public.save_grow_cycle(first_cycle, 'Moved', date '2097-04-01', awal, akhir,
      early_open, early_close, late_open, late_close, false);
    raise exception 'Changed reporting month after an official start';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Cycle package pair and reporting scope are locked';
  end;
  begin
    perform public.save_grow_cycle(first_cycle, 'Swapped', month, akhir, awal,
      early_open, early_close, late_open, late_close, false);
    raise exception 'Changed package pair after an official start';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Cycle package pair and reporting scope are locked';
  end;
  early_close := t - interval '1 hour';
  late_open := t - interval '30 minutes';
  perform public.save_grow_cycle(first_cycle, 'First', month, awal, akhir,
    early_open, early_close, late_open, late_close, false);
  perform public.save_grow_cycle(second_cycle, 'Second', month, awal, akhir,
    early_open, early_close, late_open, late_close, false);
  assert public.start_grow_cycle_attempt(u[1], first_cycle, 'awal') = first_early;
  assert (select deadline_at = deadline from public.attempts where id = first_early);
  begin
    perform public.start_grow_cycle_attempt(u[4], second_cycle, 'awal');
    raise exception 'Allowed a new start after closing';
  exception when invalid_parameter_value then
    assert sqlerrm = 'Cycle phase is closed';
  end;
  assert public.finish_attempt(u[1], first_early);
  assert public.start_grow_cycle_attempt(u[1], first_cycle, 'awal') = first_early;

  update public.packages set items = jsonb_set(items, '{0,key}', '[1]') where id = akhir;
  late := public.start_grow_cycle_attempt(u[1], first_cycle, 'akhir');
  assert public.save_answer(u[1], late, 1, '[0]', false);
  assert public.save_answer(u[1], late, 2, '[0]', false);
  assert public.finish_attempt(u[1], late);
  late := public.start_grow_cycle_attempt(u[2], second_cycle, 'akhir');
  assert public.save_answer(u[2], late, 1, '[1]', false);
  assert public.finish_attempt(u[2], late);
  late := public.start_grow_cycle_attempt(u[4], second_cycle, 'akhir');
  assert public.save_answer(u[4], late, 1, '[0]', false);
  assert public.finish_attempt(u[4], late);

  progress := public.grow_cycle_progress(month, 'Matematika');
  assert progress @> '{"paired":2,"awal_only":1,"akhir_only":1,"neither":1}'::jsonb, progress::text;
  assert abs((progress->>'awal')::numeric - 100.0 / 60) < 0.000001;
  assert abs((progress->>'akhir')::numeric - 200.0 / 60) < 0.000001;
  select item into topic from jsonb_array_elements(progress->'topics') as x(item) where item->>'topic' = 'Bilangan';
  assert topic @> '{"awal_correct":1,"akhir_correct":2,"total":6}'::jsonb, progress::text;
  assert (select finish_reason = 'expired' from public.attempts where id = expiry);
  assert public.grow_cycle_progress(month, 'Bahasa Indonesia') =
    '{"paired":0,"awal_only":0,"akhir_only":0,"neither":0,"awal":null,"akhir":null,"topics":[]}'::jsonb;

  -- The bulk option skips assigned students and never enrolls unconfirmed or admin accounts.
  insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), prefix || '@example.test', t);
  update public.packages set duration_minutes = 75 where id = awal;
  bulk_cycle := public.save_grow_cycle(null, 'Bulk', month, awal, akhir,
    early_open, early_close, late_open, late_close, true);
  assert exists (select 1 from public.cycle_members m join auth.users a on a.id = m.user_id
    where m.cycle_id = bulk_cycle and a.email = prefix || '@example.test');
  assert not exists (select 1 from public.cycle_members m where m.cycle_id = bulk_cycle and m.user_id = any(u));
end;
$$;

rollback;
