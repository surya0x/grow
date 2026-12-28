-- Run as the migration owner: psql -v ON_ERROR_STOP=1 -f tests/grow_les.sql
-- Everything rolls back.
begin;
create temp table cash_before on commit drop as
  select * from public.cash_months(date_trunc('month', public._wib_today())::date) order by month desc limit 1;

create function pg_temp.rejects(p_sql text, p_message text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm <> p_message then raise exception 'expected "%", got "%" from: %', p_message, sqlerrm, p_sql; end if;
    return;
  end;
  raise exception 'expected "%" but it succeeded: %', p_message, p_sql;
end;
$$;

create temp table ids (key text primary key, id uuid);
create function pg_temp.id(p_key text) returns uuid language sql stable as $$ select id from pg_temp.ids where key = p_key $$;

-- Mon-Fri 08:00-20:00.
insert into ids select 'sari', public.save_tutor(null, 'Bu Sari', 'Matematika', '628123456789', 100000, true,
  (select jsonb_agg(jsonb_build_object('weekday', d, 'opens', '08:00', 'closes', '20:00')) from generate_series(1, 5) d));
insert into ids select 'dimas', public.save_tutor(null, 'Pak Dimas', 'Inggris', null, 80000, true, '[]');
insert into ids select 'aulia', public.save_learner(null, null, 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true);
insert into ids select 'bima', public.save_learner(null, null, 'Bima', 'SMP 9', '', null, 2, 500000, 'start', true);

do $$ begin
  assert (select count(*) = 0 from public.invoices where learner_id = pg_temp.id('aulia')), 'end billing waits for the quota';
  assert (select amount = 500000 from public.invoices where learner_id = pg_temp.id('bima')), 'start billing invoices immediately';
end $$;

-- Last week's Monday 14:00 WIB: always in the past and always a working day.
create temp table clock as select
  (date_trunc('week', now() at time zone 'Asia/Jakarta') - interval '7 days' + interval '14 hours') at time zone 'Asia/Jakarta' as mon;

insert into ids select 'group', public.schedule_lessons(pg_temp.id('sari'), array[pg_temp.id('aulia'), pg_temp.id('bima')],
  'Matematika', 'offline', 'Ruang 1', null, mon, 90, 1) from clock;

select pg_temp.rejects(format('select public.schedule_lessons(%L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, %L, 60, 1)',
  pg_temp.id('sari'), public.save_learner(null, null, 'Citra', '', '', null, 8, 0, 'end', true), mon + interval '60 minutes'), 'Tutor busy') from clock;
select pg_temp.rejects(format('select public.schedule_lessons(%L, array[%L]::uuid[], ''Inggris'', ''offline'', '''', null, %L, 60, 1)',
  pg_temp.id('dimas'), pg_temp.id('aulia'), mon + interval '30 minutes'), 'Learner busy') from clock;
select pg_temp.rejects(format('select public.schedule_lessons(%L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, %L, 60, 1)',
  pg_temp.id('sari'), pg_temp.id('aulia'), mon + interval '330 minutes'), 'Outside tutor hours') from clock;
select pg_temp.rejects(format('select public.schedule_lessons(%L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, %L, 60, 1)',
  pg_temp.id('sari'), pg_temp.id('aulia'), mon + interval '5 days'), 'Outside tutor hours') from clock;
select pg_temp.rejects(format('select public.schedule_lessons(%L, array[%L, %L]::uuid[], ''IPA'', ''offline'', '''', null, %L, 60, 1)',
  pg_temp.id('sari'), pg_temp.id('aulia'), pg_temp.id('aulia'), mon + interval '1 day'), 'Invalid learners') from clock;

-- Back to back is not a clash, and one clash anywhere in a series books none of it.
insert into ids select 'next', public.schedule_lessons(pg_temp.id('sari'), array[pg_temp.id('aulia')],
  'Matematika', 'online', '', 'https://meet.google.com/abc', mon + interval '90 minutes', 60, 1) from clock;
do $$ declare before_count int := (select count(*) from public.lessons); begin
  perform pg_temp.rejects(format('select public.schedule_lessons(%L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, %L, 60, 3)',
    pg_temp.id('dimas'), pg_temp.id('aulia'), (select mon - interval '7 days' from clock)), 'Learner busy');
  assert (select count(*) from public.lessons) = before_count, 'a rejected series leaves nothing behind';
end $$;

-- Tutor link: every lesson of that tutor and nobody else's. A newer link leaves the saved one working.
select public.create_share_link(repeat('a', 64), pg_temp.id('sari'), null);
select public.create_share_link(repeat('b', 64), pg_temp.id('sari'), null);
select public.create_share_link(repeat('c', 64), pg_temp.id('dimas'), null);
do $$ declare page jsonb := public.read_tutor_link(repeat('b', 64)); begin
  assert public.read_tutor_link(repeat('a', 64)) = page, 'both links open the same page';
  assert jsonb_array_length(page->'waiting') = 2 and page->'waiting'->0->>'id' = pg_temp.id('group')::text, 'oldest report first';
  assert jsonb_array_length(page->'waiting'->0->'learners') = 2, 'the class is listed';
  assert page::text !~ '628|600000|100000', 'no phone numbers or amounts on the tutor link';
  assert public.read_tutor_link(repeat('c', 64))->'waiting' = '[]'::jsonb, 'other tutors see none of it';
  assert public.read_parent_link(repeat('b', 64)) is null, 'a tutor link is not a parent link';
end $$;
create temp table good_report as select jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present', 'good', 'Lancar', 'practice', 'Soal cerita'),
  jsonb_build_object('learner', pg_temp.id('bima'), 'attendance', 'excused')) as rows;
select pg_temp.rejects(format('select public.report_with_link(%L, %L, ''Pecahan'', %L)', repeat('c', 64), pg_temp.id('group'), rows), 'Link unavailable') from good_report;
select pg_temp.rejects(format('select public.report_with_link(%L, %L, ''Pecahan'', %L)', repeat('b', 64), pg_temp.id('group'),
  jsonb_build_array(jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present'))), 'Invalid report');
select pg_temp.rejects(format('select public.report_with_link(%L, %L, ''Pecahan'', %L)', repeat('b', 64), pg_temp.id('group'), jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present'),
  jsonb_build_object('learner', pg_temp.id('bima'), 'attendance', 'maybe'))), 'Invalid report');
select public.report_with_link(repeat('b', 64), pg_temp.id('group'), 'Pecahan', rows) from good_report;
select pg_temp.rejects(format('select public.report_with_link(%L, %L, ''Lagi'', %L)', repeat('b', 64), pg_temp.id('group'), rows), 'Lesson closed') from good_report;
do $$ declare page jsonb := public.read_tutor_link(repeat('a', 64)); begin
  assert jsonb_array_length(page->'waiting') = 1 and page->'sent'->0->>'topic' = 'Pecahan', 'a sent report leaves the list';
end $$;

-- A new number, or leaving, cuts a tutor off. Other edits do not.
select public.save_tutor(pg_temp.id('sari'), 'Bu Sari', 'Matematika, IPA', '628123456789', 100000, true,
  (select jsonb_agg(jsonb_build_object('weekday', d, 'opens', '08:00', 'closes', '20:00')) from generate_series(1, 5) d));
do $$ begin assert public.read_tutor_link(repeat('a', 64)) is not null, 'edits that keep the number keep the link'; end $$;
select public.save_tutor(pg_temp.id('sari'), 'Bu Sari', 'Matematika, IPA', '628999999999', 100000, true,
  (select jsonb_agg(jsonb_build_object('weekday', d, 'opens', '08:00', 'closes', '20:00')) from generate_series(1, 5) d));
do $$ begin
  assert public.read_tutor_link(repeat('a', 64)) is null and public.read_tutor_link(repeat('b', 64)) is null, 'a new number revokes every old link';
  assert public.read_tutor_link(repeat('c', 64)) is not null, 'other tutors keep theirs';
end $$;
insert into ids select 'gone', public.save_tutor(null, 'Pak Pergi', '', null, 1, true, '[]');
select public.create_share_link(repeat('8', 64), pg_temp.id('gone'), null);
select public.save_tutor(pg_temp.id('gone'), 'Pak Pergi', '', null, 1, false, '[]');
do $$ begin assert public.read_tutor_link(repeat('8', 64)) is null, 'leaving revokes the link'; end $$;
select pg_temp.rejects(format('select public.create_share_link(%L, %L, null)', repeat('7', 64), pg_temp.id('gone')), 'Link target unavailable');

do $$ begin
  assert (select used = 1 from public.learner_overview where id = pg_temp.id('aulia')), 'present uses one session';
  assert (select used = 0 from public.learner_overview where id = pg_temp.id('bima')), 'excused uses none';
  assert (select tutor_fee = 100000 from public.lessons where id = pg_temp.id('group')), 'the fee is fixed when reported';
end $$;

-- Reopen gives the session back; unexcused absence uses it; the last one bills and starts the next package.
select public.reopen_lesson(pg_temp.id('group'));
do $$ begin assert (select used = 0 from public.learner_overview where id = pg_temp.id('aulia')), 'reopen returns the session'; end $$;
select public.report_lesson(pg_temp.id('group'), 'Pecahan', jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'absent'),
  jsonb_build_object('learner', pg_temp.id('bima'), 'attendance', 'present')), 'admin');
select public.report_lesson(pg_temp.id('next'), 'Aljabar', jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present', 'good', 'Fokus')), 'admin');
insert into ids select 'invoice', id from public.invoices where learner_id = pg_temp.id('aulia');
do $$ begin
  assert (select amount = 600000 and paid_on is null from public.invoices where id = pg_temp.id('invoice')), 'finished quota issues one invoice';
  assert (select term_number = 2 and used = 0 from public.learner_overview where id = pg_temp.id('aulia')), 'the next package opens';
end $$;
select pg_temp.rejects(format('select public.reopen_lesson(%L)', pg_temp.id('next')), 'Lesson settled');

-- A price change never rewrites a package already in use.
select public.save_learner(pg_temp.id('bima'), null, 'Bima', 'SMP 9', '', null, 8, 900000, 'start', true);
do $$ begin assert (select sessions = 2 and price = 500000 from public.learner_overview where id = pg_temp.id('bima')), 'agreed terms are kept'; end $$;

-- Future lessons cannot be reported.
insert into ids select 'future', public.schedule_lessons(pg_temp.id('dimas'), array[pg_temp.id('aulia')],
  'Inggris', 'offline', '', null, now() + interval '3 days', 60, 1);
select pg_temp.rejects(format('select public.report_lesson(%L, ''x'', %L, ''admin'')', pg_temp.id('future'),
  jsonb_build_array(jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present'))), 'Lesson not started');

-- A series moves by the same amount from the chosen lesson on, even over its own old times. Earlier lessons stay.
insert into ids select 'dewi', public.save_learner(null, null, 'Dewi', '', '', null, 8, 0, 'end', true);
insert into ids select 'eka', public.save_learner(null, null, 'Eka', '', '', null, 8, 0, 'end', true);
insert into ids select 'series1', public.schedule_lessons(pg_temp.id('dimas'), array[pg_temp.id('dewi')],
  'IPA', 'offline', 'Ruang 2', null, date_trunc('hour', now()) + interval '10 days', 60, 4);
insert into ids select 'series' || n, id from (
  select l.id, row_number() over (order by l.starts_at) as n from public.lessons l
  where l.series_id = (select series_id from public.lessons where id = pg_temp.id('series1'))) s where n > 1;
create temp table before_move as select id, starts_at from public.lessons where series_id = (select series_id from public.lessons where id = pg_temp.id('series1'));
do $$ begin
  assert public.update_lesson(pg_temp.id('series2'), pg_temp.id('dimas'), array[pg_temp.id('dewi'), pg_temp.id('eka')], 'IPA', 'online', '',
    'https://meet.google.com/new', (select starts_at + interval '7 days' from public.lessons where id = pg_temp.id('series2')), 90, true) = 3, 'three lessons change';
  assert (select bool_and(l.starts_at - b.starts_at = case when l.id = pg_temp.id('series1') then interval '0' else interval '7 days' end)
    from public.lessons l join before_move b using (id)), 'only later lessons move, all by a week';
  assert (select count(*) = 3 from public.lessons l join before_move using (id) where l.meeting_url = 'https://meet.google.com/new'
    and l.ends_at = l.starts_at + interval '90 minutes' and l.status = 'scheduled'
    and (select count(*) from public.lesson_learners x where x.lesson_id = l.id) = 2), 'and all take the new details';
end $$;
select public.update_lesson(pg_temp.id('series4'), pg_temp.id('dimas'), array[pg_temp.id('eka')], 'IPA', 'offline', 'Ruang 2', null,
  (select starts_at from public.lessons where id = pg_temp.id('series4')), 60, false);
do $$ begin
  assert (select array_agg(learner_id) = array[pg_temp.id('eka')] from public.lesson_learners where lesson_id = pg_temp.id('series4')), 'a learner can leave one class';
  assert (select count(*) = 2 from public.lesson_learners where lesson_id = pg_temp.id('series3')), 'and stay in the others';
end $$;
insert into ids select 'blocker', public.schedule_lessons(pg_temp.id('sari'), array[pg_temp.id('eka')], 'IPA', 'offline', '', null,
  (date_trunc('week', now() at time zone 'Asia/Jakarta') + interval '91 days' + interval '10 hours') at time zone 'Asia/Jakarta', 60, 1);
do $$ declare
  snapshot text := (select string_agg(l::text, '|' order by l.id) from public.lessons l);
  gap interval := (select b.starts_at - s.starts_at from public.lessons b, public.lessons s where b.id = pg_temp.id('blocker') and s.id = pg_temp.id('series4'));
begin
  perform pg_temp.rejects(format('select public.update_lesson(%L, %L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, %L, 60, true)',
    pg_temp.id('series2'), pg_temp.id('dimas'), pg_temp.id('eka'), (select starts_at + gap from public.lessons where id = pg_temp.id('series2'))), 'Learner busy');
  assert snapshot = (select string_agg(l::text, '|' order by l.id) from public.lessons l), 'one clash leaves the whole series alone';
end $$;
select public.save_learner(pg_temp.id('dewi'), null, 'Dewi', '', '', null, 8, 0, 'end', false);
select pg_temp.rejects(format('select public.update_lesson(%L, %L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, now() + interval ''200 days'', 60, false)',
  pg_temp.id('series4'), pg_temp.id('dimas'), pg_temp.id('dewi')), 'Invalid learners');
do $$ begin
  assert public.cancel_lesson(pg_temp.id('series3'), true) = 2, 'cancelling takes the later lessons too';
  assert (select count(*) = 2 from public.lessons join before_move using (id) where status = 'scheduled'), 'but not the earlier ones';
end $$;
select pg_temp.rejects(format('select public.update_lesson(%L, %L, array[%L]::uuid[], ''IPA'', ''offline'', '''', null, now() + interval ''200 days'', 60, false)',
  pg_temp.id('series3'), pg_temp.id('dimas'), pg_temp.id('eka')), 'Lesson closed');
select pg_temp.rejects(format('select public.update_lesson(%L, %L, array[%L]::uuid[], ''Topik'', ''offline'', '''', null, now(), 60, false)',
  pg_temp.id('group'), pg_temp.id('sari'), pg_temp.id('aulia')), 'Lesson closed');

-- Parent link: one child, no classmates, no money, expiry respected.
-- Nothing reaches a parent before an admin approves exactly what they read.
select pg_temp.rejects(format('select public.create_share_link(%L, null, %L)', repeat('d', 64), pg_temp.id('aulia')), 'Recap not approved');
select pg_temp.rejects(format('select public.approve_recap(%L, ''stale'', null)', pg_temp.id('aulia')), 'Recap changed');
do $$ begin assert exists (select 1 from public.recaps_pending() p where p.id = pg_temp.id('aulia')), 'new reports wait for approval'; end $$;
select public.approve_recap(pg_temp.id('aulia'), public.recap_state(pg_temp.id('aulia'))->>'version', null);
do $$ begin assert not exists (select 1 from public.recaps_pending() p where p.id = pg_temp.id('aulia')), 'approved recaps stop waiting'; end $$;
select public.create_share_link(repeat('d', 64), null, pg_temp.id('aulia'));
do $$ declare page jsonb := public.read_parent_link(repeat('d', 64)); begin
  assert jsonb_array_length(page->'reports') = 2 and jsonb_array_length(page->'upcoming') = 1, 'history and schedule';
  assert page::text !~ 'Bima|628|600000|Rina', 'nothing about classmates, contacts or prices';
  assert public.read_tutor_link(repeat('d', 64)) is null, 'a parent link cannot report';
end $$;
select public.edit_lesson_report(pg_temp.id('next'), 'Belum diperiksa', jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'good', 'x', 'practice', '', 'homework', '')));
do $$ begin
  assert public.read_parent_link(repeat('d', 64))::text !~ 'Belum diperiksa', 'an unapproved edit stays hidden';
  assert exists (select 1 from public.recaps_pending() p where p.id = pg_temp.id('aulia')), 'the edit waits for approval';
end $$;

-- Tryout scores follow the linked account, and leave with it.
insert into auth.users (id, email, email_confirmed_at)
  select gen_random_uuid(), 'les-' || gen_random_uuid() || '@example.test', now() returning id \gset student_
insert into ids values ('account', :'student_id');
insert into public.attempts (user_id, package_id, title, subject, items, started_at, deadline_at, finished_at, finish_reason, result)
  select pg_temp.id('account'), p.id, 'Tryout Rahasia', p.subject, '[1,2,3,4]', now() - interval '2 hours', now() - interval '1 hour',
    now() - interval '90 minutes', 'manual', '[{"topic":"Aljabar","status":"wrong"},{"topic":"Aljabar","status":"correct"},
      {"topic":"Peluang","status":"empty"},{"topic":"Bilangan","status":"correct"}]'
  from public.packages p order by p.id limit 1;
select public.link_learner_account(pg_temp.id('aulia'), pg_temp.id('account'));
select pg_temp.rejects(format('select public.link_learner_account(%L, %L)', pg_temp.id('aulia'), pg_temp.id('account')), 'Account unavailable');
do $$ declare t jsonb := public.recap_state(pg_temp.id('aulia'))->'draft'->'tryouts'->0; begin
  assert (t->>'score')::int = 50 and t->'topics'->0->>'topic' = 'Peluang' and jsonb_array_length(t->'topics') = 2, 'score and weakest topics first';
  assert public.read_parent_link(repeat('d', 64))->'tryouts' = '[]'::jsonb, 'a new score waits for approval';
end $$;
do $$ declare page jsonb; begin
  perform public.schedule_lessons(pg_temp.id('dimas'), array[pg_temp.id('aulia')], 'Inggris', 'offline', '', null, now() - interval '10 minutes', 30, 1);
  page := public.read_tutor_link(repeat('c', 64));
  assert page->'waiting'->0->'learners'->0->'focus' = '["Peluang", "Aljabar"]'::jsonb, 'the tutor sees what to work on';
  assert page::text !~ 'score|Rahasia', 'but not the score';
  assert jsonb_array_length(public.student_lessons(pg_temp.id('account'))) = 2, 'a linked student sees the running and the next lesson';
  assert public.student_lessons(gen_random_uuid()) is null, 'and nobody else sees any';
end $$;
select public.approve_recap(pg_temp.id('aulia'), public.recap_state(pg_temp.id('aulia'))->>'version', null);
do $$ begin assert public.read_parent_link(repeat('d', 64))::text ~ 'Tryout Rahasia', 'approved scores are shown'; end $$;
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, false);
do $$ begin
  assert public.read_parent_link(repeat('d', 64))::text !~ 'Tryout Rahasia', 'hiding scores works on the approved copy at once';
  assert jsonb_array_length(public.recap_state(pg_temp.id('aulia'))->'draft'->'tryouts') = 0, 'and on the next draft';
end $$;
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, true);
select public.approve_recap(pg_temp.id('aulia'), public.recap_state(pg_temp.id('aulia'))->>'version', null);
select public.save_learner(pg_temp.id('aulia'), null, 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, true);
do $$ begin assert public.read_parent_link(repeat('d', 64))::text !~ 'Tryout Rahasia', 'unlinking a wrong account removes its scores'; end $$;

-- Changing the guardian's number cuts off the previous recipient for good; other edits keep the link.
do $$ begin assert public.read_parent_link(repeat('d', 64)) is not null, 'edits that keep the number keep the link'; end $$;
-- Student link: opens that child's account only, holds back scores until approval, and survives a second link.
select pg_temp.rejects(format('select public.create_student_link(%L, %L)', repeat('9', 64), pg_temp.id('aulia')), 'Link target unavailable');
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, true);
select public.create_student_link(repeat('9', 64), pg_temp.id('aulia'));
select public.create_student_link(repeat('6', 64), pg_temp.id('aulia'));
do $$ declare me jsonb := public.read_student_link(repeat('9', 64)); begin
  assert me->>'user' = pg_temp.id('account')::text and me = public.read_student_link(repeat('6', 64)), 'both links open the same student';
  assert me->'approved' = '[]'::jsonb, 'the score waits for approval';
  assert public.read_parent_link(repeat('9', 64)) is null and public.read_tutor_link(repeat('9', 64)) is null, 'and open nothing else';
  assert public.read_student_link(repeat('d', 64)) is null, 'a parent link cannot sit a tryout';
end $$;
select public.approve_recap(pg_temp.id('aulia'), public.recap_state(pg_temp.id('aulia'))->>'version', null);
do $$ begin
  assert jsonb_array_length(public.read_student_link(repeat('9', 64))->'approved') = 1, 'approval releases the score';
  assert (select s->>'name' = 'Aulia' from jsonb_array_elements(public.grow_students(null)) s where s->>'id' = pg_temp.id('account')::text), 'rosters use the learner name';
end $$;
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', false, true);
do $$ begin assert public.read_student_link(repeat('9', 64)) is null, 'an inactive student is locked out'; end $$;
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, true);
do $$ begin
  assert public.read_student_link(repeat('9', 64)) is null and public.read_student_link(repeat('6', 64)) is null, 'coming back does not revive old links';
end $$;
-- Switching accounts: the old link opens neither the new account nor, after switching back, the first one.
select public.create_student_link(repeat('4', 64), pg_temp.id('aulia'));
do $$ begin assert public.read_student_link(repeat('4', 64)) is not null, 'a fresh link works'; end $$;
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia P', 'SMP 9', 'Bu Rina', '628111111111', 4, 700000, 'end', true, true);
do $$ begin assert public.read_student_link(repeat('4', 64)) is not null, 'other edits keep it'; end $$;
insert into auth.users (id, email, email_confirmed_at)
  select gen_random_uuid(), 'les2-' || gen_random_uuid() || '@example.test', now() returning id \gset second_
select public.save_learner(pg_temp.id('aulia'), :'second_id', 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, true);
do $$ begin assert public.read_student_link(repeat('4', 64)) is null, 'an old link does not open the replacement account'; end $$;
select public.save_learner(pg_temp.id('aulia'), pg_temp.id('account'), 'Aulia', 'SMP 9', 'Bu Rina', '628111111111', 2, 600000, 'end', true, true);
do $$ begin assert public.read_student_link(repeat('4', 64)) is null, 'nor the first one after switching back'; end $$;
select public.create_student_link(repeat('0', 64), pg_temp.id('aulia'));
insert into public.admin_users (user_id) values (pg_temp.id('account'));
do $$ begin assert public.read_student_link(repeat('0', 64)) is null, 'a link never opens an admin account'; end $$;
delete from public.admin_users where user_id = pg_temp.id('account');
do $$ begin assert public.read_student_link(repeat('0', 64)) is not null, 'the admin check alone blocked it'; end $$;
select public.revoke_student_links(pg_temp.id('aulia'));
do $$ begin
  assert public.read_student_link(repeat('0', 64)) is null, 'revoking ends it';
  assert public.read_parent_link(repeat('d', 64)) is not null, 'but not the parent link';
end $$;
insert into auth.users (id, email, email_confirmed_at) select gen_random_uuid(), t.email, now() from public.tryout_account(pg_temp.id('bima')) t;
do $$ declare found record; begin
  select * into found from public.tryout_account(pg_temp.id('bima'));
  assert found.user_id is null and found.placeholder is not null, 'an interrupted placeholder is found again';
  perform public.link_learner_account(pg_temp.id('bima'), found.placeholder);
  assert (select s->>'email' = '' and s->>'name' = 'Bima' from jsonb_array_elements(public.grow_students(null)) s where s->>'id' = found.placeholder::text), 'its address is not shown';
end $$;
select public.create_student_link(repeat('5', 64), pg_temp.id('bima'));
select public.create_share_link(repeat('f', 64), null, pg_temp.id('bima')) from (
  select public.approve_recap(pg_temp.id('bima'), public.recap_state(pg_temp.id('bima'))->>'version', null)) approved;
select public.save_learner(pg_temp.id('bima'), (select user_id from public.learners where id = pg_temp.id('bima')), 'Bima', 'SMP 9', '', '628222222222', 8, 900000, 'start', true, true);
do $$ begin
  assert public.read_parent_link(repeat('f', 64)) is null, 'a new number revokes the old link';
  assert public.read_student_link(repeat('5', 64)) is null, 'and the tryout link sent to it';
end $$;
select public.approve_recap(pg_temp.id('bima'), public.recap_state(pg_temp.id('bima'))->>'version', null);
do $$ begin
  assert public.read_parent_link(repeat('f', 64)) is null, 'approving again does not revive it';
  assert public.read_parent_link(repeat('d', 64)) is not null, 'other learners keep their links';
end $$;

do $$ declare before_count int := jsonb_array_length(public.read_parent_link(repeat('d', 64))->'upcoming'); begin
  perform public.cancel_lesson(pg_temp.id('future'), false);
  assert jsonb_array_length(public.read_parent_link(repeat('d', 64))->'upcoming') = before_count - 1, 'cancelled lessons disappear';
end $$;
update public.share_links set expires_at = now() - interval '1 second' where token_hash = repeat('d', 64);
do $$ begin assert public.read_parent_link(repeat('d', 64)) is null, 'expired links stop working'; end $$;

-- Paying is once only, and undoing it reopens the invoice.
select public.pay_invoice(pg_temp.id('invoice'), public._wib_today(), null);
select pg_temp.rejects(format('select public.pay_invoice(%L, public._wib_today(), null)', pg_temp.id('invoice')), 'Invoice closed');
select pg_temp.rejects(format('select public.void_invoice(%L)', pg_temp.id('invoice')), 'Invoice closed');
select public.void_cash_entry((select id from public.cash_entries where invoice_id = pg_temp.id('invoice')), null);
do $$ begin assert (select paid_on is null from public.invoices where id = pg_temp.id('invoice')), 'undo reopens the invoice'; end $$;
select public.pay_invoice(pg_temp.id('invoice'), public._wib_today(), null);

-- Payroll pays what was shown, once.
create temp table pay_month as
  select date_trunc('month', mon at time zone 'Asia/Jakarta')::date as m from clock;
do $$ begin
  assert (select lessons = 2 and amount = 200000 from public.payroll_due((select m from pay_month)) where tutor_id = pg_temp.id('sari')), 'two taught lessons';
end $$;
select pg_temp.rejects(format('select public.pay_tutor(%L, %L, 100000, public._wib_today(), null)', pg_temp.id('sari'), m), 'Payroll changed') from pay_month;
select public.pay_tutor(pg_temp.id('sari'), m, 200000, public._wib_today(), null) from pay_month;
select pg_temp.rejects(format('select public.pay_tutor(%L, %L, 200000, public._wib_today(), null)', pg_temp.id('sari'), m), 'Payroll changed') from pay_month;
do $$ begin
  assert (select a.cash_in - b.cash_in = 600000 and a.cash_out - b.cash_out = 200000
    from public.cash_months(date_trunc('month', public._wib_today())::date) a join cash_before b using (month)), 'cash matches the invoice and payroll, without the voided entry';
end $$;
select public.void_cash_entry((select e.id from public.cash_entries e join public.payrolls p on p.id = e.payroll_id
  where p.tutor_id = pg_temp.id('sari')), null);
do $$ begin
  assert (select amount = 200000 from public.payroll_due((select m from pay_month)) where tutor_id = pg_temp.id('sari')), 'undo makes the fee payable again';
end $$;

-- Nobody but the server may touch any of it.
do $$ declare leak text; begin
  select string_agg(format('%s %s', r.rolname, c.relname), ', ') into leak
  from pg_class c cross join (values ('anon'), ('authenticated')) as r(rolname)
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')
    and has_table_privilege(r.rolname, c.oid, 'select, insert, update, delete');
  assert leak is null, 'browser roles can reach: ' || leak;
  select string_agg(format('%s %s', r.rolname, p.proname), ', ') into leak
  from pg_proc p cross join (values ('anon'), ('authenticated')) as r(rolname)
  where p.pronamespace = 'public'::regnamespace and has_function_privilege(r.rolname, p.oid, 'execute');
  assert leak is null, 'browser roles can run: ' || leak;
  assert not has_table_privilege('service_role', 'public.share_links', 'select'), 'link hashes stay unreadable';
  assert not has_column_privilege('service_role', 'public.invoices', 'paid_on', 'update'), 'invoices are settled only by paying them';
  assert not has_table_privilege('service_role', 'public.learner_recaps', 'select, insert, update'), 'recaps change only through approval';
  assert (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'), 'RLS everywhere';
end $$;

rollback;
