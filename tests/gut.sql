-- Run after tests/members.sql on the same local database: psql -v ON_ERROR_STOP=1 -f tests/gut.sql
\set QUIET on
reset role;
\ir ../supabase/migrations/20261228173000_gut.sql
insert into auth.users select ('00000000-0000-0000-0000-0000000001'||lpad(i::text, 2, '0'))::uuid from generate_series(1, 5) i;
set role service_role;
select open_gut(9001, (now() at time zone 'Asia/Singapore')::date + 3) \g /dev/null
select open_gut(9001, (now() at time zone 'Asia/Singapore')::date + 9) \g /dev/null
select t('closes at 6pm Singapore time, and opening twice changes nothing', (select closes_at = (date + time '18:00') at time zone 'Asia/Singapore' and date = (now() at time zone 'Asia/Singapore')::date + 3 from gut_draws where draw = 9001));

set role anon;
select fails('visitor cannot read picks', 'select * from gut_picks', 'permission denied');
select fails('visitor cannot save', $$select save_gut(9001, '{1,2,3,4,5,6}')$$, 'permission denied');
select fails('visitor cannot settle', $$select settle_gut(9001, '{1,2,3,4,5,6}')$$, 'permission denied');
select t('visitor sees the next draw', (select (gut_stats()->'next'->>'draw')::int = 9001 and (gut_stats()->>'picks')::int = 0));

set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000101';
select fails('needs a name', $$select save_gut(9001, '{1,2,3,4,5,6}')$$, 'display name first');
select set_profile('Gut_A', true);
select fails('five numbers', $$select save_gut(9001, '{1,2,3,4,5}')$$, '6 different');
select fails('repeated number', $$select save_gut(9001, '{1,2,3,4,5,5}')$$, '6 different');
select fails('number too high', $$select save_gut(9001, '{1,2,3,4,5,50}')$$, '6 different');
select fails('empty number', $$select save_gut(9001, '{1,2,3,4,5,null}')$$, '6 different');
select fails('nothing', $$select save_gut(9001, null)$$, '6 different');
select fails('nested', $$select save_gut(9001, '{{1,2,3},{4,5,6}}')$$, '6 different');
select fails('unknown draw', $$select save_gut(9999, '{1,2,3,4,5,6}')$$, 'closed');
select save_gut(9001, '{6,5,4,3,2,1}');
select fails('no second try', $$select save_gut(9001, '{7,8,9,10,11,12}')$$, 'already locked');
select fails('no editing', $$update gut_picks set numbers = '{7,8,9,10,11,12}'$$, 'permission denied');
select fails('no removing', $$delete from gut_picks$$, 'permission denied');
select fails('cannot score', $$select settle_gut(9001, '{1,2,3,4,5,6}')$$, 'permission denied');
select fails('cannot open draws', $$select open_gut(9002, '2030-01-01')$$, 'permission denied');
select t('numbers saved in order', (select numbers = '{1,2,3,4,5,6}' from gut_picks));
set "test.user" = '00000000-0000-0000-0000-000000000102'; select set_profile('Gut_B', true); select save_gut(9001, '{1,2,3,44,45,46}');
select t('cannot see another member''s pick', (select count(*) = 1 from gut_picks));

set role service_role;
select t('cannot be scored before it closes', settle_gut(9001, '{1,2,3,44,48,49}') = 0);
update gut_draws set closes_at = now() - interval '1 minute' where draw = 9001;
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000103'; select set_profile('Gut_C', true);
select fails('too late', $$select save_gut(9001, '{1,2,3,4,5,6}')$$, 'closed');
set role service_role;
select t('scored', settle_gut(9001, '{1,2,3,44,48,49}') = 2);
select t('scored once only', settle_gut(9001, '{4,5,6,7,8,9}') = 0);
select t('matches', (select array_agg(matches order by matches) = '{3,4}' from gut_picks) and (select picks = 2 and matches = 7 from gut_draws where draw = 9001));
-- two picks sharing three numbers: 3 balls on 2 picks, 6 on 1, 40 on none
select t('spread allows for shared numbers', (select abs(spread - 6 * (43/49.0) * (18 - 144/49.0) / 48) < 1e-9 from gut_draws where draw = 9001));
insert into gut_draws select g, date '2025-01-01' + g, now() - interval '1 day' from generate_series(1, 25) g;
insert into gut_picks (user_id, draw, numbers) select '00000000-0000-0000-0000-000000000101', g, '{1,2,3,4,5,6}' from generate_series(1, 25) g;
select settle_gut(g, '{1,2,10,11,12,13}') from generate_series(1, 25) g \g /dev/null
select t('one pick alone has the textbook spread', (select abs(spread - 36 * 43 * 43 / (49.0 * 49 * 48)) < 1e-9 from gut_draws where draw = 1));
set role anon;
select t('totals', (select s->>'draws' = '26' and s->>'picks' = '27' and s->>'matches' = '57' and s->>'strong' = '1' and s->'best' = '{"draws": 26, "matches": 53}' and s->>'next' is null from gut_stats() s));
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000101'; select delete_me();
reset role;
select t('deleting an account removes its picks but not the test''s totals', (select count(*) = 1 from gut_picks) and (gut_stats()->>'matches')::int = 57);
