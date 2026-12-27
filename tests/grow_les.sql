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

-- Tutor link: single lesson, single use, replaced links die.
select public.create_share_link(repeat('a', 64), pg_temp.id('group'), null);
select public.create_share_link(repeat('b', 64), pg_temp.id('group'), null);
do $$ begin
  assert public.read_tutor_link(repeat('a', 64)) is null, 'a replaced link stops working';
  assert jsonb_array_length(public.read_tutor_link(repeat('b', 64))->'learners') = 2, 'the new link shows the class';
  assert public.read_tutor_link(repeat('b', 64))::text !~ '628', 'no phone numbers on the tutor link';
  assert public.read_parent_link(repeat('b', 64)) is null, 'a tutor link is not a parent link';
end $$;
select pg_temp.rejects(format('select public.report_with_link(%L, ''Pecahan'', %L)', repeat('b', 64),
  jsonb_build_array(jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present'))), 'Invalid report');
select pg_temp.rejects(format('select public.report_with_link(%L, ''Pecahan'', %L)', repeat('b', 64), jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present'),
  jsonb_build_object('learner', pg_temp.id('bima'), 'attendance', 'maybe'))), 'Invalid report');
select public.report_with_link(repeat('b', 64), 'Pecahan', jsonb_build_array(
  jsonb_build_object('learner', pg_temp.id('aulia'), 'attendance', 'present', 'good', 'Lancar', 'practice', 'Soal cerita'),
  jsonb_build_object('learner', pg_temp.id('bima'), 'attendance', 'excused')));
select pg_temp.rejects(format('select public.report_with_link(%L, ''Lagi'', ''[]'')', repeat('b', 64)), 'Link unavailable');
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

-- Moving a lesson kills the link sent to the previous tutor; cancelling frees the slot.
select public.create_share_link(repeat('c', 64), pg_temp.id('future'), null);
select public.move_lesson(pg_temp.id('future'), pg_temp.id('dimas'), now() + interval '4 days', 60);
do $$ begin assert public.read_tutor_link(repeat('c', 64)) is null, 'moving revokes the link'; end $$;

-- Parent link: one child, no classmates, no money, expiry respected.
select public.create_share_link(repeat('d', 64), null, pg_temp.id('aulia'));
do $$ declare page jsonb := public.read_parent_link(repeat('d', 64)); begin
  assert jsonb_array_length(page->'reports') = 2 and jsonb_array_length(page->'upcoming') = 1, 'history and schedule';
  assert page::text !~ 'Bima|628|600000|Rina', 'nothing about classmates, contacts or prices';
  assert public.read_tutor_link(repeat('d', 64)) is null, 'a parent link cannot report';
end $$;
select public.cancel_lesson(pg_temp.id('future'));
do $$ begin assert jsonb_array_length(public.read_parent_link(repeat('d', 64))->'upcoming') = 0, 'cancelled lessons disappear'; end $$;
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
select public.void_cash_entry((select id from public.cash_entries where payroll_id is not null), null);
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
  assert (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'), 'RLS everywhere';
end $$;

rollback;
