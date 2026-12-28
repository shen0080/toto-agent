-- Run after tests/members.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/members_4d.sql (from the repository's top folder)
\set QUIET on
\ir ../supabase/migrations/20261228080000_members_4d.sql
insert into auth.users select ('10000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 3) i;
\set r '\'{"weights":{"moon_phase":3},"own":"8___","avoid":"04","bet":"big"}\''
\set b '\'{"weights":{"my_bazi":3},"own":"____","avoid":"","bet":"ibet"}\''
\set toto '\'{"weights":{"moon_phase":3},"own":[8],"avoid":[4],"bet":6,"mix":"any","check":"none"}\''

set role anon; set "test.user" = '';
select fails('visitor cannot read 4D methods', 'select * from methods_4d', 'permission denied');
select fails('visitor cannot read 4D tickets', 'select * from tickets_4d', 'permission denied');
select fails('visitor cannot add', $$select add_method_4d('abc', '{}')$$, 'permission denied');
select fails('visitor cannot score', $$select score_draw_4d(1, '[]')$$, 'permission denied');
select t('visitor can read the empty ranking', (select count(*) = 0 from top_members_4d()));

set role authenticated; set "test.user" = '10000000-0000-0000-0000-000000000001';
select fails('needs a name first', format('select add_method_4d(%L, %L)', 'Moon', :r), 'display name first');
select set_profile('Fay', true);
select fails('needs pillars', format('select add_method_4d(%L, %L)', 'Mine', :b), 'save your 八字');
select set_bazi('{1,2,3}', null);
select add_method_4d('Moon', :r), add_method_4d('Mine', :b), add_method_4d('Fixed', '{"weights":{},"own":"8888","avoid":"","bet":"system"}') \g /dev/null
select id as moon from methods_4d where name = 'Moon' \gset
select fails('only 3 methods', format('select add_method_4d(%L, %L)', 'Four', :r), 'already have 3');
select add_method('Moon TOTO', :toto) \g /dev/null
select t('TOTO methods have their own 3', (select count(*) = 1 from methods) and (select count(*) = 3 from methods_4d));
reset role;
select t('good rules', bool_and(rules_ok_4d(x::jsonb))) from (values ('{"weights":{"moon_phase":5},"own":"____","avoid":"01234","bet":"small"}'), ('{"weights":{},"own":"0123","avoid":"9","bet":"big"}')) v(x);
select t('bad rules: '||x, not coalesce(rules_ok_4d(x::jsonb), false)) from (values ('null'), ('[]'), ('{}'), ('{"weights":{"evil":3},"own":"____","avoid":"","bet":"big"}'), ('{"weights":{"overdue":3},"own":"____","avoid":"","bet":"big"}'),
  ('{"weights":{"moon_phase":6},"own":"____","avoid":"","bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"___","avoid":"","bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"___x","avoid":"","bet":"big"}'),
  ('{"weights":{"moon_phase":3},"own":"____","avoid":"40","bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"____","avoid":"44","bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"____","avoid":"012345","bet":"big"}'),
  ('{"weights":{"moon_phase":3},"own":"4___","avoid":"4","bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"____","avoid":"","bet":"roll"}'), ('{"weights":{"moon_phase":3},"own":null,"avoid":"","bet":"big"}'),
  ('{"weights":{"moon_phase":3},"own":"____","avoid":null,"bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"____","avoid":"","bet":null}'), ('{"weights":[],"own":"8888","avoid":"","bet":"big"}'),
  ('{"weights":{},"own":"888_","avoid":"","bet":"big"}'), ('{"weights":{"moon_phase":3},"own":"____","avoid":"","bet":"big","x":1}'), (E'{"weights":{"moon_phase":3},"own":"8888\\n","avoid":"","bet":"big"}')) v(x);
set role authenticated;
select fails('cannot write tickets', $$insert into tickets_4d values (1, 1, '2026-01-01', '1234', 'big', 1)$$, 'permission denied');
select fails('cannot edit own score', $$update tickets_4d set prize = 6$$, 'permission denied');
select fails('cannot edit a method', $$update methods_4d set rules = '{}'$$, 'permission denied');
select fails('cannot score', $$select score_draw_4d(1, '[]')$$, 'permission denied');
select set_bazi(null, null);
select t('removing the pillars retires only the 4D method that uses them', (select array_agg(name order by name) = '{Fixed,Moon}' from methods_4d where retired_at is null));
set "test.user" = '10000000-0000-0000-0000-000000000002'; select set_profile('Gus', true);
select t('cannot see another member', (select count(*) = 0 from methods_4d));
select fails('cannot rename another''s', format('select rename_method_4d(%s, %L)', :moon, 'Mine now'), 'not found');
select fails('cannot retire another''s', format('select retire_method_4d(%s)', :moon), 'not found');
select add_method_4d('Gus one', :r) \g /dev/null
select rename_method_4d(id, 'Gus two') from methods_4d;
select t('renamed', (select name = 'Gus two' from methods_4d));

set role service_role;
insert into tickets_4d (method_id, draw, date, number, bet, cost, locked_at)
select m.id, d, date '2026-06-01' + d, '8123', 'big', 1, (date '2026-06-01' + d + time '18:00') at time zone 'Asia/Singapore' from methods_4d m cross join generate_series(1, 6) d where m.name in ('Moon', 'Gus two');
update tickets_4d set locked_at = (date + time '18:30') at time zone 'Asia/Singapore' where draw = 6 and method_id = :moon;
select score_draw_4d(d, (select jsonb_agg(jsonb_build_object('method_id', id, 'hits', 1, 'prize', case when d = 1 then case name when 'Moon' then 60 else 250 end else 0 end)) from methods_4d)) from generate_series(1, 6) d \g /dev/null
select t('late ticket is not scored', (select prize is null from tickets_4d where draw = 6 and method_id = :moon));
select t('scoring twice changes nothing', score_draw_4d(1, jsonb_build_array(jsonb_build_object('method_id', :moon, 'hits', 9, 'prize', 1000))) = 0);
set role anon;
select t('ranking', (select array_agg(concat_ws(':', display_name, method, bet, draws, wins, staked, won, net)) from top_members_4d()) = '{"Gus:Gus two:big:6:1:6:250:244","Fay:Moon:big:5:1:5:60:55"}');
set role authenticated; set "test.user" = '10000000-0000-0000-0000-000000000001';
select t('sees own tickets only', (select count(distinct method_id) = 1 from tickets_4d));
select delete_me(); reset role;
select t('deleting the account removes everything', (select count(*) = 0 from methods_4d where name in ('Moon', 'Mine', 'Fixed')) and (select count(*) = 0 from tickets_4d where method_id = :moon));
