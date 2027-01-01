-- Run after tests/bazi_ways.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/own_formulas.sql (from the repository's top folder)
\set QUIET on
reset role; truncate auth.users cascade;
\ir ../supabase/migrations/20270101080000_own_formulas.sql
insert into auth.users (id) select ('80000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 4) i;
insert into profiles (id, display_name) select ('80000000-0000-0000-0000-00000000000'||i)::uuid, 'maker'||i from generate_series(1, 4) i;
\set r '\'{"weights":{},"own":[],"avoid":[4],"bet":7,"mix":"odd_even","check":"plum_blossom","code":"function score(n) { return n; }","about":"Big numbers first."}\''
\set b '\'{"weights":{},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none","code":"const m = method(\\"my_bazi\\"); function score(n) { return m.includes(n); }","about":""}\''
select t('a formula is fine', rules_ok(:r)); select t('so is a mix', rules_ok('{"weights":{"moon_phase":3},"own":[8],"avoid":[4],"bet":6,"mix":"any","check":"none"}'));
select t('not both', not rules_ok(:r::jsonb || '{"weights":{"moon_phase":3}}')); select t('or with own numbers', not rules_ok(:r::jsonb || '{"own":[8]}'));
select t('not without its words', not rules_ok(:r::jsonb - 'about')); select t('nothing else', not rules_ok(:r::jsonb || '{"x":1}')); select t('no other bet', not rules_ok(:r::jsonb || '{"bet":5}'));
select t('code is text', not rules_ok(:r::jsonb || '{"code":5}')); select t('not too long', not rules_ok(:r::jsonb || jsonb_build_object('code', repeat('x', 6001)))); select t('nor its words', not rules_ok(:r::jsonb || jsonb_build_object('about', repeat('x', 1501))));
select t('no wrong avoid list', not rules_ok(:r::jsonb || '{"avoid":[50]}')); select t('4D takes no formula', not coalesce(rules_ok_4d(:r), false));
set role authenticated; set "test.user" = '80000000-0000-0000-0000-000000000001';
select add_method('Big first', :r) as one \gset
select fails('needs a saved 八字', format('select add_method(%L, %L)', 'Mine', :b), '八字');
select set_bazi('{1,2,3}', null); select add_method('Mine', :b) \g /dev/null
select set_bazi('{1,2,4}', null); select t('a new 八字 retires it, and only it', (select array_agg(name) = '{Big first}' from methods where retired_at is null));
select fails('no member spends the AI allowance alone', $$select use_formula(auth.uid(), 99, 99)$$, 'permission denied');
reset role; insert into past_bars values ('toto', '7', 'chinese_iching', 42, 32.4, 95.16) on conflict (game, bet) do nothing;
update methods set past = '{"toto":{"draws":1048,"wins":1048,"luck":32.4,"beats":100}}', tested_at = now() where id = :one;
select t('a perfect formula stays out of the top 3', (select count(*) = 0 from top_past('toto')));
select t('two each, then no more', array(select use_formula('80000000-0000-0000-0000-000000000001', 2, 3) from generate_series(1, 3)) = '{1,0,-1}');
select t('and a limit for all', array(select use_formula('80000000-0000-0000-0000-000000000002', 2, 3) from generate_series(1, 2)) = '{1,-1}'); select t('needs a username', use_formula('80000000-0000-0000-0000-000000000009', 2, 9) = -2);
select t('chat has its own count', use_chat('80000000-0000-0000-0000-000000000001', 5, 9) = 4);
