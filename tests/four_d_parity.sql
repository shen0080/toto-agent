-- Run after tests/members.sql, members_4d.sql, gut.sql, bets.sql, owner.sql and members_abroad.sql on the same local database: psql -v ON_ERROR_STOP=1 -f tests/four_d_parity.sql
\set QUIET on
reset role;
\ir ../supabase/migrations/20261230230000_four_d_parity.sql
select t('good rules', bool_and(rules_ok_4d(x::jsonb))) from (values ('{"weights":{"moon_phase":5},"own":"____","avoid":"01234","bet":"small"}'), ('{"weights":{"sunspots":1,"chord":5,"wind":2,"magic_deck":3},"own":"8___","avoid":"","bet":"big","mix":"odd_even"}'),
  ('{"weights":{"my_bazi":5},"own":"____","avoid":"","bet":"ibet","mix":"low_high","check":"plum_blossom"}'), ('{"weights":{"season":5},"own":"____","avoid":"","bet":"big","check":"bazi_element"}')) v(x);
select t('bad rules: '||x, not coalesce(rules_ok_4d(x::jsonb), false)) from (values ('{"weights":{"season":5},"own":"____","avoid":"","bet":"big","mix":"any"}'), ('{"weights":{"season":5},"own":"____","avoid":"","bet":"big","check":null}'),
  ('{"weights":{"season":5},"own":"____","avoid":"","bet":"big","check":"none"}'), ('{"weights":{"season":5},"own":"____","avoid":"","bet":"big","mix":["odd_even"]}'), ('{"weights":{"slime_mould":5},"own":"____","avoid":"","bet":"big"}'),
  ('{"weights":{"season":5},"own":"____","avoid":"","mix":"odd_even"}'), ('{"weights":{"season":5},"own":"____","avoid":"","bet":"big","more":1}'), ('{"weights":{"all_streams_vote":5},"own":"____","avoid":"","bet":"big"}')) v(x);

insert into auth.users select ('00000000-0000-0000-0000-0000000004'||lpad(i::text, 2, '0'))::uuid from generate_series(1, 5) i;
set role service_role;
select open_gut_4d(9001, (now() at time zone 'Asia/Singapore')::date + 3), open_gut_4d(9001, (now() at time zone 'Asia/Singapore')::date + 9) \g /dev/null
select t('closes at 6pm Singapore time, and opening twice changes nothing', (select closes_at = (date + time '18:00') at time zone 'Asia/Singapore' and date = (now() at time zone 'Asia/Singapore')::date + 3 from gut_draws_4d where draw = 9001));
set role anon; set "test.user" = '';
select fails('visitor cannot read picks', 'select * from gut_picks_4d', 'permission denied');
select fails('visitor cannot save', $$select save_gut_4d(9001, '1234')$$, 'permission denied');
select fails('visitor cannot settle', $$select settle_gut_4d(9001, '1234')$$, 'permission denied');
select t('visitor sees the next draw', (select (gut_stats_4d()->'next'->>'draw')::int = 9001 and (gut_stats_4d()->>'picks')::int = 0));

set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000401';
select fails('needs a name', $$select save_gut_4d(9001, '1234')$$, 'display name first');
select set_profile('Four_A', true);
select fails('bad number '||coalesce(x, 'null'), format('select save_gut_4d(9001, %L)', x), '0000 to 9999') from (values ('123'), ('12345'), ('12a4'), (E'1234\n'), (''), (null)) v(x);
select fails('unknown draw', $$select save_gut_4d(9999, '1234')$$, 'closed');
select save_gut_4d(9001, '0011');
select fails('no second try', $$select save_gut_4d(9001, '1234')$$, 'already locked');
select fails('no editing', $$update gut_picks_4d set number = '1234'$$, 'permission denied');
select fails('no removing', $$delete from gut_picks_4d$$, 'permission denied');
select fails('cannot score', $$select settle_gut_4d(9001, '1234')$$, 'permission denied');
select fails('cannot open draws', $$select open_gut_4d(9002, '2030-01-01')$$, 'permission denied');
set "test.user" = '00000000-0000-0000-0000-000000000402'; select set_profile('Four_B', true); select save_gut_4d(9001, '0923');
select t('cannot see another member''s pick', (select count(*) = 1 from gut_picks_4d));
set role service_role;
select t('cannot be scored before it closes', settle_gut_4d(9001, '0021') = 0);
update gut_draws_4d set closes_at = now() - interval '1 minute' where draw = 9001;
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000403'; select set_profile('Four_C', true);
select fails('too late', $$select save_gut_4d(9001, '1234')$$, 'closed');
set role service_role;
select t('scored', settle_gut_4d(9001, '0021') = 2);
select t('scored once only', settle_gut_4d(9001, '9999') = 0);
select t('only digits in the right place count', (select array_agg(matches order by number) = '{3,2}' from gut_picks_4d) and (select picks = 2 and matches = 5 from gut_draws_4d where draw = 9001));
-- two picks sharing their first digit: 2 x 2 x .1 - .04 there, and .2 - .04 in each of the other places
select t('spread allows for shared digits', (select abs(spread - (.36 + 3 * .16)) < 1e-9 from gut_draws_4d where draw = 9001));
insert into gut_draws_4d select g, date '2025-01-01' + g, now() - interval '1 day' from generate_series(1, 25) g;
insert into gut_picks_4d (user_id, draw, number) select '00000000-0000-0000-0000-000000000401', g, '1234' from generate_series(1, 25) g;
select settle_gut_4d(g, '1299') from generate_series(1, 25) g \g /dev/null
select t('one pick alone has the textbook spread', (select abs(spread - .36) < 1e-9 from gut_draws_4d where draw = 1));
set role anon;
select t('totals', (select s->>'draws' = '26' and s->>'picks' = '27' and s->>'matches' = '55' and s->>'strong' = '1' and s->'best' = '{"draws": 26, "matches": 53}' and s->>'next' is null from gut_stats_4d() s));
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000401'; select delete_me();
reset role;
select t('deleting an account removes its picks but not the test''s totals', (select count(*) = 1 from gut_picks_4d) and (gut_stats_4d()->>'matches')::int = 55);
