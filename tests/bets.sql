-- Run after tests/gut.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/bets.sql (from the repository's top folder)
\set QUIET on
create or replace function public.from_agent() returns boolean language sql stable set search_path = '' as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ? 'client_id', false) $$;      -- from the migration agents, which needs Supabase's login tables
grant execute on function public.from_agent() to anon, authenticated, service_role;
\ir ../supabase/migrations/20261229130000_bets.sql
\ir ../supabase/migrations/20261229200000_bets_malaysia.sql
\ir ../supabase/migrations/20261230120000_bets_removed_at.sql
\ir ../supabase/migrations/20261230121000_bets_keep_removed.sql
insert into auth.users select ('30000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 3) i;
\set day '(now() at time zone \'Asia/Singapore\')::date'

select t('cost '||g||b||n::text, bet_cost(g, b, n) is not distinct from c) from (values ('toto', '6', '{1,2,3,4,5,49}'::text[], 1), ('toto', '7', '{1,2,3,4,5,6,7}', 7), ('toto', '12', '{1,2,3,4,5,6,7,8,9,10,11,12}', 924), ('toto', 'roll', '{1,2,3,4,5}', 44),
  ('4d', 'big', '{0361}', 1), ('4d', 'small', '{0000}', 1), ('4d', 'ibet', '{1123}', 1), ('4d', 'system', '{0361}', 24), ('4d', 'system', '{1123}', 12), ('4d', 'system', '{1122}', 6), ('4d', 'system', '{1112}', 4), ('4d', 'system', '{1111}', 1),
  ('star', '6', '{1,2,3,4,5,50}', 1), ('power', '7', '{1,2,3,4,5,6,55}', 7), ('supreme', '6', '{1,2,3,4,5,58}', 2), ('supreme', '12', '{1,2,3,4,5,6,7,8,9,10,11,12}', 1848), ('magnum', 'system', '{0361}', 24), ('damacai', 'ibet', '{0361}', 1), ('sportstoto', 'small', '{0361}', 1)) v(g, b, n, c);
select t('refused '||coalesce(g, '-')||coalesce(b, '-')||coalesce(n::text, '-'), bet_cost(g, b, n) is null) from (values ('toto', '6', '{1,2,3,4,5}'::text[]), ('toto', '6', '{1,2,3,4,5,5}'), ('toto', '6', '{1,2,3,4,5,50}'), ('toto', '6', '{0,2,3,4,5,6}'), ('toto', '6', '{01,1,3,4,5,6}'), ('toto', '6', '{x,1,3,4,5,6}'),
  ('toto', '13', '{1,2,3,4,5,6}'), ('toto', null, '{1,2,3,4,5,6}'), ('toto', '6', null), ('toto', '6', '{}'), ('toto', '6', '{1,2,3,4,5,null}'), ('toto', '6', '{{1,2,3},{4,5,6}}'), ('4d', 'big', '{361}'), ('4d', 'big', '{0361,1234}'), ('4d', 'roll', '{0361}'), ('4d', null, '{0361}'), ('lotto', '6', '{1,2,3,4,5,6}'), (null, '6', '{1}'),
  ('star', '6', '{1,2,3,4,5,51}'), ('power', '6', '{1,2,3,4,5,56}'), ('supreme', '6', '{1,2,3,4,5,59}'), ('star', 'roll', '{1,2,3,4,5}'), ('magnum', '6', '{1,2,3,4,5,6}'), ('star', 'big', '{0361}')) v(g, b, n);

set role anon; set "test.user" = '';
select fails('visitor cannot read bets', 'select * from bets', 'permission denied');
select fails('visitor cannot add', format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', :day, 'own', '6', '{1,2,3,4,5,6}'), 'permission denied');
set role authenticated; set "test.user" = '30000000-0000-0000-0000-000000000001';
select fails('needs a name first', format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', :day, 'own', '6', '{1,2,3,4,5,6}'), 'display name first');
select set_profile('Hana', true);
select add_method('Moon', '{"weights":{"moon_phase":3},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}') as mine \gset
select add_bet('toto', 4248, :day, 'mine:'||:mine, null, '7', '{9,10,3,1,2,40,5}', 3) as one \gset
select t('saved in order, with the method''s name and the full cost', (select numbers = '{1,2,3,5,9,10,40}' and cost = 21 and method_name = 'Moon' and not changed from bets));
select add_bet('4d', 5581, :day, 'site:moon_phase', true, 'system', '{0361}', 2) \g /dev/null
select t('4D saved', (select cost = 48 and changed and numbers = '{0361}' from bets where game = '4d'));
select fails('bad stake '||u, format('select add_bet(%L, 4248, %L, %L, false, %L, %L, %s)', 'toto', :day, 'own', '6', '{1,2,3,4,5,6}', u), 'whole number') from (values ('0'), ('-1'), ('1001'), ('null')) v(u);
select fails('bad draw date '||coalesce(x::text, '-'), format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', x, 'own', '6', '{1,2,3,4,5,6}'), 'for this draw') from (values (:day - 500), (:day + 60), (null::date)) v(x);
select fails('bad method '||coalesce(m, '-'), format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', :day, m, '6', '{1,2,3,4,5,6}'), 'Method not found') from (values ('mine:999999'), ('mine:x'), ('site:<b>'), (''), (null)) v(m);
select fails('a TOTO method is not a 4D one', format('select add_bet(%L, 5581, %L, %L, false, %L, %L, 1)', '4d', :day, 'mine:'||:mine, 'big', '{0361}'), 'Method not found');
select fails('numbers must fit', format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', :day, 'own', '7', '{1,2,3,4,5,6}'), 'fit this bet');
select add_bet('star', to_char(:day, 'YYYYMMDD')::int, :day, 'mine:'||:mine, false, '6', '{50,2,3,4,5,6}', 2) as abroad \gset
select t('a TOTO method plays Malaysian Toto', (select method_name = 'Moon' and cost = 2 and numbers = '{2,3,4,5,6,50}' from bets where id = :abroad)); select remove_bet(:abroad);
select fails('a TOTO method doesn''t play Magnum', format('select add_bet(%L, %s, %L, %L, false, %L, %L, 1)', 'magnum', to_char(:day, 'YYYYMMDD'), :day, 'mine:'||:mine, 'big', '{0361}'), 'Method not found');
select fails('a Malaysian draw is its date', format('select add_bet(%L, %s, %L, %L, false, %L, %L, 1)', 'magnum', d, :day, 'own', 'big', '{0361}'), 'for this draw') from (values ('4248'), (to_char(:day + 1, 'YYYYMMDD'))) v(d);
select fails('cannot write bets directly', 'update bets set cost = 1', 'permission denied');
select fails('cannot insert directly', 'insert into bets (game) values (1)', 'permission denied');
set "test.user" = '30000000-0000-0000-0000-000000000002'; select set_profile('Ivan', true);
select t('cannot see another member''s bets', (select count(*) = 0 from bets));
select fails('cannot remove another''s bet', format('select remove_bet(%s)', :one), 'not found');
select fails('cannot use another''s method', format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', :day, 'mine:'||:mine, '6', '{1,2,3,4,5,6}'), 'Method not found');
set "test.user" = '30000000-0000-0000-0000-000000000001';
set request.jwt.claims = '{"client_id":"x"}'; select t('an agent sees no bets', (select count(*) = 0 from bets)); reset request.jwt.claims;
select remove_bet(:one); select t('removed bets are kept and marked', (select count(*) filter (where removed_at is null) = 1 and bool_or(id = :one and removed_at is not null) from bets));
select fails('cannot remove a bet twice', format('select remove_bet(%s)', :one), 'not found');
select add_bet('toto', 4248, :day, 'own', false, '6', '{1,2,3,4,5,6}', 1) from generate_series(1, 197) \g /dev/null
select fails('200 a day', format('select add_bet(%L, 4248, %L, %L, false, %L, %L, 1)', 'toto', :day, 'own', '6', '{1,2,3,4,5,6}'), '200 bets');
select delete_me(); reset role;
select t('deleting the account deletes its bets', (select count(*) = 0 from bets));
\echo bets: all passed
