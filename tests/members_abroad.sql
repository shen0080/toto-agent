-- Run after tests/bets.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/members_abroad.sql (from the repository's top folder)
\set QUIET on
reset role;
\ir ../supabase/migrations/20261229150000_members_abroad.sql
insert into auth.users select ('40000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 2) i;
\set r '\'{"weights":{"moon_phase":3},"own":[8],"avoid":[4],"bet":6,"mix":"any","check":"none"}\''
\set f '\'{"weights":{"moon_phase":3},"own":"8___","avoid":"04","bet":"big"}\''

set role authenticated;
set "test.user" = '40000000-0000-0000-0000-000000000001'; select set_profile('Yva', true); select add_method('Yva T', :r), add_method_4d('Yva F', :f) \g /dev/null
set "test.user" = '40000000-0000-0000-0000-000000000002'; select set_profile('Zed', true); select add_method('Zed T', :r), add_method_4d('Zed F', :f) \g /dev/null
reset role; create temp table before as select (select count(*) from tickets) a, (select count(*) from tickets_4d) b; grant all on before to service_role;

set role service_role;
insert into tickets_abroad (method_id, game, draw, date, numbers, cost, closes_at, locked_at)
select m.id, g, 20260600 + d, date '2026-06-01' + d, '{1,2,3,4,5,6}', 1, c, c - interval '1 hour' from methods m, (values ('star'), ('power')) v(g), generate_series(1, 6) d, lateral (select (date '2026-06-01' + d + time '18:30') at time zone 'Asia/Singapore' c) x where m.name in ('Yva T', 'Zed T');
insert into tickets_4d_abroad (method_id, game, draw, date, number, bet, cost, closes_at, locked_at)
select m.id, 'magnum', 20260600 + d, date '2026-06-01' + d, '8123', 'big', 1, c, c - interval '1 hour' from methods_4d m, generate_series(1, 6) d, lateral (select (date '2026-06-01' + d + time '18:30') at time zone 'Asia/Singapore' c) x where m.name in ('Yva F', 'Zed F');
update tickets_abroad set locked_at = closes_at where draw = 20260606 and game = 'star' and method_id = (select id from methods where name = 'Yva T');
update tickets_4d_abroad set locked_at = closes_at where draw = 20260606 and method_id = (select id from methods_4d where name = 'Yva F');
select score_draw_abroad('star', 20260600 + d, (select jsonb_agg(jsonb_build_object('method_id', id, 'matches', 3, 'prize', case when d = 1 then case name when 'Yva T' then 8 else 28 end else 0 end)) from methods)) from generate_series(1, 6) d \g /dev/null
select score_draw_4d_abroad('magnum', 20260600 + d, (select jsonb_agg(jsonb_build_object('method_id', id, 'hits', 1, 'prize', case when d = 1 then case name when 'Yva F' then 60 else 180 end else 0 end)) from methods_4d)) from generate_series(1, 6) d \g /dev/null
select t('late numbers are never scored', (select count(*) = 1 from tickets_abroad where game = 'star' and prize is null) and (select count(*) = 1 from tickets_4d_abroad where prize is null));
select t('one game''s result leaves the others alone', (select count(*) = 12 from tickets_abroad where game = 'power' and prize is null));
select t('scoring twice changes nothing', score_draw_abroad('star', 20260601, (select jsonb_agg(jsonb_build_object('method_id', id, 'matches', 6, 'prize', 1000)) from methods)) = 0
  and score_draw_4d_abroad('magnum', 20260601, (select jsonb_agg(jsonb_build_object('method_id', id, 'hits', 9, 'prize', 1000)) from methods_4d)) = 0);
select t('Singapore scores are untouched', (select a from before) = (select count(*) from tickets) and (select b from before) = (select count(*) from tickets_4d));

set role anon; set "test.user" = '';
select t('ranking', (select array_agg(concat_ws(':', display_name, method, bet, draws, wins, staked, won, net)) from top_members_abroad('star')) = '{"Zed:Zed T:6:6:1:6:28:22","Yva:Yva T:6:5:1:5:8:3"}'
  and (select array_agg(concat_ws(':', display_name, method, bet, draws, wins, staked, won, net)) from top_members_4d_abroad('magnum')) = '{"Zed:Zed F:big:6:1:6:180:174","Yva:Yva F:big:5:1:5:60:55"}');
select t('a game with no scores has no ranking', (select count(*) = 0 from top_members_abroad('power')) and (select count(*) = 0 from top_members_4d_abroad('damacai')));
select fails('visitor cannot read numbers', 'select * from tickets_abroad', 'permission denied'); select fails('visitor cannot read 4D numbers', 'select * from tickets_4d_abroad', 'permission denied');
select fails('visitor cannot score', $$select score_draw_abroad('star', 1, '[]')$$, 'permission denied'); select fails('visitor cannot score 4D', $$select score_draw_4d_abroad('magnum', 1, '[]')$$, 'permission denied');

set role authenticated; set "test.user" = '40000000-0000-0000-0000-000000000001';
select t('sees own numbers only', (select count(*) = 12 and count(distinct method_id) = 1 from tickets_abroad) and (select count(*) = 6 and count(distinct method_id) = 1 from tickets_4d_abroad));
select fails('cannot score', $$select score_draw_abroad('star', 1, '[]')$$, 'permission denied'); select fails('cannot edit a score', 'update tickets_abroad set prize = 6', 'permission denied'); select fails('cannot edit a 4D score', 'update tickets_4d_abroad set prize = 6', 'permission denied');
select fails('cannot add numbers', $$insert into tickets_abroad values (1, 'star', 1, '2026-01-01', '{1,2,3,4,5,6}', 1, now())$$, 'permission denied');
set "request.jwt.claims" = '{"client_id":"x"}'; select t('an AI agent sees none', (select count(*) = 0 from tickets_abroad) and (select count(*) = 0 from tickets_4d_abroad)); reset "request.jwt.claims";
select delete_me(); reset role;
select t('deleting the account removes them', (select count(*) = 12 from tickets_abroad) and (select count(*) = 6 from tickets_4d_abroad));
