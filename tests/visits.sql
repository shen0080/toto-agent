-- Run after tests/owner.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/visits.sql (from the repository's top folder)
\set QUIET on
reset role; truncate auth.users cascade;
insert into auth.users (id) select ('60000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 3) i;
insert into profiles (id, display_name, owner, moderator) select ('60000000-0000-0000-0000-00000000000'||i)::uuid, 'visitor'||i, i = 1, i < 3 from generate_series(1, 3) i;
\ir ../supabase/migrations/20261231120000_visits.sql
set role authenticated; set "test.user" = '60000000-0000-0000-0000-000000000001';
select t('empty at first', (select v->>'total' = '0' and jsonb_array_length(v->'days') = 1 and v->'pages' = '[]' from owner_visits() v));
set role anon; set "test.user" = '';
select count_visit('index', true), count_visit('gut', false), count_visit('index', false), count_visit('4d', true) \g /dev/null
select count_visit('Bad name!', true), count_visit(null, true), count_visit(repeat('a', 31), true), count_visit('gut', null) \g /dev/null
select fails('visitor: '||q, q, 'permission denied') from unnest(array['select owner_visits()', 'select * from visits', 'insert into visits values (now(), ''x'', 9, 9)', 'update visits set views = 0', 'delete from visits']) q;
reset role; insert into visits select (now() at time zone 'Asia/Singapore')::date - g, 'index', 10, 20 from unnest(array[6, 7, 29, 30]) g;
set role authenticated; set "test.user" = '60000000-0000-0000-0000-000000000003';
select fails('member', 'select owner_visits()', 'Only a moderator'); select fails('member reads the table', 'select * from visits', 'permission denied');
set "test.user" = '60000000-0000-0000-0000-000000000002'; select t('a moderator sees it', owner_visits()->>'today' = '2');
set "test.user" = '60000000-0000-0000-0000-000000000001';
select t('totals', (select v->>'today' = '2' and v->>'week' = '12' and v->>'month' = '32' and v->>'total' = '42' and v->>'views' = '85' from owner_visits() v));
select t('14 days, newest first, quiet days too', (select jsonb_array_length(v->'days') = 14 and v#>>'{days,0,visits}' = '2' and v#>>'{days,1,visits}' = '0' and v#>>'{days,6,visits}' = '10' from owner_visits() v));
select t('pages', owner_visits()#>>'{pages,0,page}' = 'index' and owner_visits()#>>'{pages,0,views}' = '62');
set role anon; select count_country('SG'), count_country('SG'), count_country('MY'), count_country('sg'), count_country('<b>'), count_country(null) \g /dev/null
select fails('visitor reads countries', 'select * from visit_countries', 'permission denied');
reset role; insert into visit_countries select (now() at time zone 'Asia/Singapore')::date - 30, 'US', 5; set role authenticated;
select t('countries, 30 days', owner_visits()->'countries' = '[{"country":"SG","visits":2},{"country":"MY","visits":1}]');
set role anon; select count_visit('made-up-'||g, true) from generate_series(1, 200) g \g /dev/null
reset role; select t('made-up pages stop at 60 a day', (select count(*) = 60 from visits where day = (now() at time zone 'Asia/Singapore')::date));
set role anon; select count_visit('index', false) \g /dev/null
reset role; select t('known pages still count', (select views = 3 from visits where day = (now() at time zone 'Asia/Singapore')::date and page = 'index'));
