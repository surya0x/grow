-- Run against a migrated Supabase database as the migration owner (psql -v ON_ERROR_STOP=1).
begin;
set local plpgsql.check_asserts = on;

do $$
declare
  client_role text;
  protected_table text;
  protected_function text;
  student uuid := gen_random_uuid();
  other_student uuid := gen_random_uuid();
  package text := 'sql-integration-' || student;
  attempt uuid;
  overdue uuid;
  other_overdue uuid;
  retired_tryout uuid;
  exam jsonb;
  review jsonb;
  finished timestamptz;
  base_ip text := student || ':ip';
  base_email text := student || ':email';
  i integer;
begin
  foreach client_role in array array['anon', 'authenticated'] loop
    foreach protected_table in array array['packages', 'attempts', 'admin_users', 'registration_limits'] loop
      assert not has_table_privilege(client_role, 'public.' || protected_table,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'), protected_table || ' leaked to ' || client_role;
      assert not has_any_column_privilege(client_role, 'public.' || protected_table, 'SELECT,INSERT,UPDATE,REFERENCES');
      assert (select relrowsecurity from pg_class where oid = ('public.' || protected_table)::regclass);
    end loop;
    foreach protected_function in array array[
      'start_attempt(uuid,text)', 'read_exam(uuid,uuid)', 'save_answer(uuid,uuid,integer,jsonb,boolean)',
      'finish_attempt(uuid,uuid)', 'finish_expired(uuid)', 'consume_registration_limit(text,text,integer,integer)', 'count_grow_students()',
      '_finalize_grow_attempt(uuid,uuid,boolean)'
    ] loop
      assert not has_function_privilege(client_role, 'public.' || protected_function, 'EXECUTE'),
        protected_function || ' leaked to ' || client_role;
    end loop;
  end loop;
  assert not has_table_privilege('service_role', 'public.attempts', 'INSERT,UPDATE,DELETE,TRUNCATE');
  assert not has_function_privilege('service_role', 'public._finalize_grow_attempt(uuid,uuid,boolean)', 'EXECUTE');

  insert into auth.users (id) values (student), (other_student);
  declare
    before_count integer := public.count_grow_students();
  begin
    update auth.users set email_confirmed_at = now() where id in (student, other_student);
    insert into public.admin_users (user_id) values (other_student);
    assert public.count_grow_students() = before_count + 1, 'count only confirmed non-admin users';
    delete from public.admin_users where user_id = other_student;
  end;
  insert into public.packages (id, title, subject, duration_minutes, published, items) values
  (package, 'Original', 'Matematika', 60, true, '[
    {"number":1,"type":"multiple","topic":"A","prompt":"MCMA","stimulus":"Passage","options":["A","B","C"],"key":[0,2],"explanation":"Original explanation"},
    {"number":2,"type":"multiple","topic":"A","prompt":"Extra","options":["A","B","C"],"key":[0,2],"explanation":"Extra answer"},
    {"number":3,"type":"category","topic":"B","prompt":"Incomplete","options":["A","B"],"key":[0,1],"explanation":"Incomplete answer"},
    {"number":4,"type":"category","topic":"B","prompt":"Position","options":["A","B"],"key":[0,1],"explanation":"Positions matter"},
    {"number":5,"type":"single","topic":"C","prompt":"Blank","options":["A","B"],"key":[0],"explanation":"No answer"},
    {"number":6,"type":"category","topic":"B","prompt":"Complete","options":["A","B"],"key":[0,1],"explanation":"Both correct"}
  ]');

  attempt := public.start_attempt(student, package);
  assert public.start_attempt(student, package) = attempt, 'start must resume an active attempt';
  assert public.read_exam(other_student, attempt) is null;
  assert not public.save_answer(other_student, attempt, 1, '[1]', false);
  assert not public.finish_attempt(other_student, attempt);
  exam := public.read_exam(student, attempt);
  assert exam->'finished_at' = 'null'::jsonb;
  assert exam#>>'{items,0,stimulus}' = 'Passage';
  assert not exists (select 1 from jsonb_array_elements(exam->'items') as q(item)
    where q.item ?| array['key', 'explanation']);

  update public.packages set title = 'New version', subject = 'Bahasa Indonesia',
    items = jsonb_set(items, '{0,key}', '[1]'), published = false where id = package;
  assert public.start_attempt(student, package) = attempt, 'retirement must preserve active attempts';
  assert public.save_answer(student, attempt, 1, '[2,0]', true);
  assert public.save_answer(student, attempt, 2, '[0,1,2]', false);
  assert public.save_answer(student, attempt, 3, '[0,-1]', false);
  assert public.save_answer(student, attempt, 4, '[1,0]', false);
  assert public.save_answer(student, attempt, 5, '[]', true);
  assert public.save_answer(student, attempt, 6, '[0,1]', false);
  assert public.read_exam(student, attempt)#>'{answers,1}' = '{"value":[2,0],"flagged":true}'::jsonb;
  assert public.finish_attempt(student, attempt);
  select a.result, a.finished_at into review, finished from public.attempts a where a.id = attempt;
  assert review#>'{0,key}' = '[0,2]'::jsonb and review#>>'{0,explanation}' = 'Original explanation';
  assert (select jsonb_agg(item->'status' order by seq) from jsonb_array_elements(review)
    with ordinality as q(item, seq)) = '["correct","wrong","empty","wrong","empty","correct"]'::jsonb;
  assert (select a.correct_count = 2 and a.question_count = 6 and a.title = 'Original'
    and a.subject = 'Matematika' and a.finish_reason = 'manual' from public.attempts a where a.id = attempt);
  assert not public.save_answer(student, attempt, 1, '[1]', false);
  assert public.finish_attempt(student, attempt);
  assert (select a.result = review and a.finished_at = finished from public.attempts a where a.id = attempt);
  assert not exists (select 1 from jsonb_array_elements(public.read_exam(student, attempt)->'items') as q(item)
    where q.item ?| array['key', 'explanation']);
  begin
    retired_tryout := public.start_attempt(student, package);
    raise exception 'retired package allowed new attempts';
  exception when no_data_found then null;
  end;

  update public.packages set published = true where id = package;
  overdue := public.start_attempt(student, package);
  other_overdue := public.start_attempt(other_student, package);
  assert overdue <> attempt and other_overdue <> overdue;
  assert public.save_answer(student, overdue, 1, '[1]', false);
  update public.attempts set started_at = clock_timestamp() - interval '2 hours',
    deadline_at = clock_timestamp() - interval '1 hour' where id in (overdue, other_overdue);
  perform public.finish_expired(other_student);
  assert (select a.finish_reason = 'expired' from public.attempts a where a.id = other_overdue);
  assert (select a.finished_at is null from public.attempts a where a.id = overdue);
  assert public.read_exam(student, overdue)->'finished_at' <> 'null'::jsonb, 'reading must finalize overdue exams';
  assert not public.save_answer(student, overdue, 1, '[0,2]', false);
  assert (select a.finish_reason = 'expired' and a.result#>'{0,value}' = '[1]'::jsonb
    and a.result#>>'{0,status}' = 'correct' from public.attempts a where a.id = overdue);
  overdue := public.start_attempt(student, package);
  update public.attempts set started_at = clock_timestamp() - interval '2 hours',
    deadline_at = clock_timestamp() - interval '1 hour' where id = overdue;
  assert not public.save_answer(student, overdue, 1, '[1]', false), 'the deadline must reject an otherwise valid save';
  assert (select a.finish_reason = 'expired' and a.result#>>'{0,status}' = 'empty'
    from public.attempts a where a.id = overdue);

  assert not public.consume_registration_limit(null, base_email);
  for i in 1..3 loop
    assert public.consume_registration_limit(base_ip, base_email);
  end loop;
  assert not public.consume_registration_limit(base_ip || ':different', base_email), 'email limit spans IPs';
  assert public.consume_registration_limit(base_ip, base_email || ':different');
  assert public.consume_registration_limit(base_ip, base_email || ':different');
  for i in 1..3 loop
    assert not public.consume_registration_limit(base_ip, base_email || ':different'), 'IP limit spans emails';
  end loop;
  assert public.consume_registration_limit(base_ip || ':different', base_email || ':different'),
    'rejected IPs must not consume email quota';
  assert not public.consume_registration_limit(base_ip || ':different', base_email || ':different');
  update public.registration_limits set expires_at = clock_timestamp() - interval '1 second'
    where identifier in (base_ip, base_email);
  assert public.consume_registration_limit(base_ip, base_email || ':reopened'), 'expired quota must reopen';
  assert not exists (select 1 from public.registration_limits where identifier = base_email),
    'stale counters must be purged';
end;
$$;

rollback;
