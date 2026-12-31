-- Run after tests/visits.sql and tests/four_d_parity.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/past_ranking.sql (from the repository's top folder)
\set QUIET on
reset role; truncate auth.users cascade;
\ir ../supabase/migrations/20261231170000_past_ranking.sql
\ir ../supabase/migrations/20261231190000_drop_live_ranking.sql
insert into auth.users (id) select ('70000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 5) i;
insert into profiles (id, display_name, owner, moderator, bazi) select ('70000000-0000-0000-0000-00000000000'||i)::uuid, 'ranked'||i, i = 1, i < 3, '{6,17,59,0}' from generate_series(1, 5) i;
insert into past_bars values ('toto', '6', 'chinese_iching', 28, 19.5, 96.78), ('toto', '7', 'chinese_iching', 42, 32.4, 95.16), ('star', '6', 'chord', 37, 22, 99.85), ('4d', 'big', 'parallel_worlds', 19, 11.1, 98.54);
\set r '\'{"weights":{"moon_phase":3},"own":[8],"avoid":[4],"bet":6,"mix":"any","check":"none"}\''
\set f '\'{"weights":{"my_bazi":3},"own":"8___","avoid":"04","bet":"big"}\''

-- 24 hours
set role authenticated; set "test.user" = '70000000-0000-0000-0000-000000000003';
select add_method('One', :r) as one, add_method('Two', :r) as two, add_method('Three', :r) as three \gset
select fails('still 3 at once', format('select add_method(%L, %L)', 'Four', :r), 'already have 3');
select fails('not before 24 hours', format('select retire_method(%s)', :one), '24 hours');
select rename_method(:one, 'Uno');
reset role; update methods set created_at = now() - interval '24 hours 1 second' where id = :one; set role authenticated;
select fails('the others still wait', format('select retire_method(%s)', :two), '24 hours');
set "test.user" = '70000000-0000-0000-0000-000000000004'; select fails('not another''s', format('select retire_method(%s)', :one), 'not found');
set "test.user" = '70000000-0000-0000-0000-000000000003';
select retire_method(:one); select add_method('Four', :r) as four \gset
select t('its place is free at once', (select count(*) = 3 from methods where retired_at is null));
select add_method_4d('Own 八字', :f), add_method_4d('Second', :f) \g /dev/null
select fails('the same on the 4D side', 'select retire_method_4d(max(id)) from methods_4d', '24 hours');
select set_bazi('{1,2,3}', null); select t('new pillars still retire at once', (select count(*) = 0 from methods_4d where retired_at is null));
select add_method_4d('Third', :f) \g /dev/null
select fails('but their places wait', format('select add_method_4d(%L, %L)', 'Fourth', :f), '24 hours after');
reset role; update methods_4d set created_at = now() - interval '25 hours' where name = 'Second'; set role authenticated;
select add_method_4d('Fourth', :f) \g /dev/null

-- the ranking
set "test.user" = '70000000-0000-0000-0000-000000000004'; select add_method('Dan', :r), add_method('Dan 7', replace(:r, '"bet":6', '"bet":7')::jsonb) \g /dev/null
set "test.user" = '70000000-0000-0000-0000-000000000005'; select add_method('Eve', :r) \g /dev/null
set "test.user" = '70000000-0000-0000-0000-000000000002'; select add_method('Bob', :r) \g /dev/null
set "test.user" = '70000000-0000-0000-0000-000000000001'; select add_method('Ann', :r) \g /dev/null
select fails('nobody writes their own result', $$update methods set past = '{}'$$, 'permission denied');
select fails('or a bar', $$delete from past_bars$$, 'permission denied');
select fails('members cannot read all results', 'select * from past_results()', 'permission denied');
set role service_role; select t('waiting for the test', untested());
create function pg_temp.done(w int, b numeric) returns jsonb language sql as $$ select jsonb_build_object('toto', jsonb_build_object('draws', 1048, 'wins', w, 'luck', 19.5, 'beats', b)) $$;
update methods m set past = pg_temp.done(w, b), tested_at = now() from (values ('Two', 28, 96.78), ('Three', 30, 98.9), ('Four', 31, 99.3), ('Dan', 29, 97.9), ('Dan 7', 43, 96.5), ('Eve', 33, 99.8), ('Bob', 29, 97.9), ('Ann', 20, 55)) v(n, w, b) where v.n = m.name;
update methods set tested_at = now() - interval '1 minute' where name = 'Bob';
update methods set past = past || '{"star":{"draws":1249,"wins":38,"luck":22,"beats":99.9}}' where name = 'Dan 7';
update methods_4d set past = '{"4d":{"draws":4818,"wins":19,"luck":11.1,"beats":98.54}}'; select t('nothing waits', not untested());
set role anon; set "test.user" = '';
select t('one place each, only above the bar, the older result first', (select array_agg(concat_ws(':', display_name, wins, beats)) from top_past('toto')) = '{ranked5:33:99.8,ranked3:31:99.3,ranked2:29:97.9}');
select t('no method, name or bet type in it', (select string_agg(k, ',' order by k) = 'beats,display_name,draws,luck,wins' from (select jsonb_object_keys(to_jsonb(x)) k from (select * from top_past('toto') limit 1) x) y));
select t('a System method goes by the ordinary bar where there is no other', (select count(*) = 1 from top_past('star')));
select t('as good as the bar is not enough', (select count(*) = 0 from top_past('4d')));
select t('a visitor can read the bars', (select count(*) = 4 from past_bars));
reset role; update profiles set hidden = true where display_name = 'ranked5'; select t('hidden members leave', (select count(*) = 3 from top_past('toto')) and not exists (select 1 from top_past('toto') where display_name = 'ranked5'));

-- who sees members' methods
set role anon; select fails('visitor', 'select owner_methods()', 'permission denied');
set role authenticated; set "test.user" = '70000000-0000-0000-0000-000000000003';
select fails('member', 'select owner_methods()', 'moderator'); select t('members see only their own', (select count(distinct user_id) = 1 from methods));
set "test.user" = '70000000-0000-0000-0000-000000000002';
select t('moderator', (select jsonb_array_length(m) = 10 and m::text !~ 'best|user_id' from owner_methods() m) and jsonb_array_length(owner_methods(9)) = 1);
set "request.jwt.claims" = '{"client_id":"x"}'; select fails('not their AI agent', 'select owner_methods()', 'moderator'); reset "request.jwt.claims";
set "test.user" = '70000000-0000-0000-0000-000000000001';
select t('owner', (select x->>'author' = 'ranked3' and x#>>'{past,toto,ranks}' = 'true' and x->'rules' = :r::jsonb from jsonb_array_elements(owner_methods()) x where x->>'name' = 'Four'));
