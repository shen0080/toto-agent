-- Run after tests/own_formulas.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/top3_new_draws.sql (from the repository's top folder)
\set QUIET on
reset role; truncate auth.users cascade;
\ir ../supabase/migrations/20270101090000_top3_new_draws.sql
select t('the same share as past_test.py', beats(1048, 19.5 / 1048, 28) = 96.7824 and beats(5, .0186, 0) between 40 and 50);
insert into auth.users (id) select ('90000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 6) i;
insert into profiles (id, display_name) select ('90000000-0000-0000-0000-00000000000'||i)::uuid, 'live'||i from generate_series(1, 6) i;
insert into methods (id, user_id, name, rules, past) overriding system value select 900 + i, ('90000000-0000-0000-0000-00000000000'||i)::uuid, 'M'||i, case when i = 1 then '{"weights":{},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none","code":"function score(n) { return n; }","about":""}'::jsonb else '{"weights":{"moon_phase":3},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}'::jsonb end,
  jsonb_build_object('toto', jsonb_build_object('draws', 1048, 'wins', case when i = 4 then 1048 else 5 end, 'luck', 19.5, 'beats', case when i = 4 then 100 else 1 end)) from generate_series(1, 6) i;
-- 1: 2 wins in 6 with a formula. 2: 1 in 5. 3: 1 in 4, too few. 4: perfect on past draws, nothing since. 5: 1 in 9. 6: 1 in 200, worse than luck
insert into tickets (method_id, draw, date, numbers, cost, prize) select 900 + i, 5000 + d, '2027-02-01', '{1,2,3,4,5,6}', 1, case when d <= w then 10 else 0 end
  from (values (1, 2, 6), (2, 1, 5), (3, 1, 4), (4, 0, 9), (5, 1, 9), (6, 1, 200)) v(i, w, n), generate_series(1, n) d;
insert into tickets (method_id, draw, date, numbers, cost) values (903, 5099, '2027-02-01', '{1,2,3,4,5,6}', 1);
set role anon; select t('new draws only, a formula by the same rule', (select array_agg(display_name || ':' || wins || '/' || draws) from top_past('toto')) = '{live1:2/6,live2:1/5,live5:1/9}');
select t('no other game', (select count(*) = 0 from top_past('star'))); select fails('the list behind it is closed', 'select * from live_results()', 'permission denied');
reset role; update methods set retired_at = now() where id = 901; select t('a retired method leaves', (select array_agg(display_name) from top_past('toto')) = '{live2,live5}');
