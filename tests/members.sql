-- Run on an empty local database: psql -v ON_ERROR_STOP=1 -f tests/members.sql (from the repository's top folder)
\set QUIET on
do $$ begin
  create role anon; create role authenticated; create role service_role bypassrls;
exception when duplicate_object then null; end $$;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user', true), '')::uuid $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;      -- as Supabase does
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
\ir ../supabase/migrations/20261227083926_members.sql
\ir ../supabase/migrations/20261227162631_bazi.sql
\ir ../supabase/migrations/20261227174402_forum.sql
\ir ../supabase/migrations/20261229230000_forum_phones.sql
\ir ../supabase/migrations/20261229233000_username_phones.sql
\ir ../supabase/migrations/20261230090000_forum_agent.sql
\ir ../supabase/migrations/20261230160000_invented_methods.sql

create function public.t(label text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FAILED: %', label; end if; raise notice 'ok: %', label; end $$;
create function public.fails(label text, q text, want text) returns void language plpgsql as $$
declare e text;
begin
  begin execute q; exception when others then e := sqlerrm; end;
  if e is null or e !~* want then raise exception 'FAILED: % (got %)', label, coalesce(e, 'no error'); end if;
  raise notice 'ok: %', label;
end $$;
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 6) i;
\set r '\'{"weights":{"moon_phase":3},"own":[8],"avoid":[4],"bet":6,"mix":"any","check":"none"}\''

select t('the invented methods are ingredients, the two left out are not', rules_ok(replace(:r, 'moon_phase', 'chord')::jsonb) and rules_ok(replace(:r, 'moon_phase', 'ball_diary')::jsonb) and not rules_ok(replace(:r, 'moon_phase', 'wind')::jsonb));

set role anon;
select fails('visitor cannot read profiles', 'select * from profiles', 'permission denied');
select fails('visitor cannot read methods', 'select * from methods', 'permission denied');
select fails('visitor cannot read tickets', 'select * from tickets', 'permission denied');
select fails('visitor cannot score', $$select score_draw(1, '[]')$$, 'permission denied');
select fails('visitor cannot save pillars', $$select set_bazi('{1,2,3}', null)$$, 'permission denied');
select fails('visitor cannot add a method', $$select add_method('abc', '{}')$$, 'permission denied');
select t('visitor can read the empty ranking', (select count(*) = 0 from top_members()));

set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000001';
select fails('pillars need a name first', $$select set_bazi('{1,2,3}', null)$$, 'display name first');
select fails('needs a name first', $$select add_method('Moon', '{}')$$, 'display name first');
select fails('must be 18', $$select set_profile('Ann', false)$$, '18');
select fails('no email as a name', $$select set_profile('ann@mail.com', true)$$, 'only letters');
select fails('no spaces', $$select set_profile('Ann Tan', true)$$, 'only letters');
select fails('no hidden characters', $$select set_profile(E'Ann\u200B', true)$$, 'only letters');
select fails('no look-alike letters', $$select set_profile(E'\u0410nn', true)$$, 'only letters');
select fails('name length', $$select set_profile('An', true)$$, '3 to 20');
select fails('reserved', $$select set_profile('Admin_1', true)$$, 'reserved');
select fails('reserved in Chinese', $$select set_profile('管理员', true)$$, 'reserved');
select set_profile(E'  \uFF21nn_Tan ', true);
select t('name tidied', (select display_name = 'Ann_Tan' from profiles));
select set_profile('美玲', true); select set_profile('Ann_Tan', true);
select add_method('Moon', :r), add_method('Moon 2', :r), add_method('Moon 3', :r) \g /dev/null
select set_bazi('{6,17,59,0}', '{-1,199304}');
select t('own pillars saved', (select bazi = '{6,17,59,0}' from profiles));
select set_profile('Ann_Tan', true);
select t('a new name keeps the pillars', (select bazi = '{6,17,59,0}' from profiles));
select fails('bad 大运 direction', $$select set_bazi('{6,17,59}', '{0,199304}')$$, 'valid');
select fails('bad 大运 month', $$select set_bazi('{6,17,59}', '{1,199313}')$$, 'valid');
select fails('大运 without pillars', $$select set_bazi(null, '{1,199312}')$$, 'valid');
select fails('pillar out of range', $$select set_bazi('{6,17,60}', null)$$, 'valid');
select fails('too few pillars', $$select set_bazi('{6,17}', null)$$, 'valid');
select fails('empty pillars', $$select set_bazi('{}', null)$$, 'valid');
select fails('nested pillars', $$select set_bazi('{{1,2},{3,4}}', null)$$, 'valid');
select fails('missing pillar', $$select set_bazi('{6,null,17}', null)$$, 'valid');
select fails('cannot write pillars directly', $$update profiles set bazi = null$$, 'permission denied');
select fails('only 3 methods', format('select add_method(%L, %L)', 'Four', :r), 'already have 3');
select fails('unknown setting', $$select add_method('Bad', '{"weights":{"evil":3},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('extra key', $$select add_method('Bad', '{"weights":{"overdue":3},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none","x":1}')$$, 'recognise');
select fails('number out of range', $$select add_method('Bad', '{"weights":{},"own":[50],"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('repeated number', $$select add_method('Bad', '{"weights":{},"own":[5,5],"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('strength too high', $$select add_method('Bad', '{"weights":{"overdue":99},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('bet too big', $$select add_method('Bad', '{"weights":{"overdue":1},"own":[],"avoid":[],"bet":13,"mix":"any","check":"none"}')$$, 'recognise');
select fails('nothing chosen', $$select add_method('Bad', '{"weights":{},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('null rules', $$select add_method('Bad', null)$$, 'recognise');
select fails('null own', $$select add_method('Bad', '{"weights":{"overdue":1},"own":null,"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('own number also avoided', $$select add_method('Bad', '{"weights":{},"own":[5],"avoid":[5],"bet":6,"mix":"any","check":"none"}')$$, 'recognise');
select fails('cannot write tickets', $$insert into tickets values (1, 1, '2026-01-01', '{1,2,3,4,5,6}', 1)$$, 'permission denied');
select fails('cannot edit own score', $$update tickets set prize = 6$$, 'permission denied');
select fails('cannot unhide', $$update profiles set hidden = false$$, 'permission denied');
select fails('cannot score', $$select score_draw(1, '[]')$$, 'permission denied');
select fails('cannot reset chat limit', $$select use_chat('00000000-0000-0000-0000-000000000001', 9, 9)$$, 'permission denied');

set "test.user" = '00000000-0000-0000-0000-000000000002';
select fails('names are unique', $$select set_profile('ann_TAN', true)$$, 'taken');
select t('check while typing', not username_free('ann_tan') and username_free('Ben'));
select set_profile('Ben', true);
select t('cannot see another member''s pillars', (select count(*) = 0 from profiles where bazi is not null));
select fails('needs pillars for a 八字 method', $$select add_method('Mine', '{"weights":{"my_bazi":3},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}')$$, 'save your 八字');
select set_bazi('{1,2,3}', '{1,199304}');
select add_method('Ben 八字', '{"weights":{"my_bazi":3},"own":[],"avoid":[],"bet":6,"mix":"any","check":"none"}'), add_method('Ben two', :r) \g /dev/null
select set_bazi('{1,2,3}', '{1,199304}');
select t('saving the same pillars retires nothing', (select count(*) = 2 from methods where retired_at is null));
select set_bazi(null, null);
select t('removing the pillars retires only the methods that use them', (select array_agg(name) = '{Ben two}' from methods where retired_at is null));
select retire_method(id) from methods where name = 'Ben two' \g /dev/null

select t('pillars removed', (select bazi is null from profiles));
select t('cannot see another member', (select count(*) = 1 from profiles) and (select count(*) = 0 from methods where name like 'Moon%'));
select fails('cannot rename another''s', $$select rename_method(1, 'Mine now')$$, 'not found');
select fails('cannot retire another''s', $$select retire_method(1)$$, 'not found');
select add_method('Ben one', '{"weights":{"moon_phase":3},"own":[8],"avoid":[4],"bet":6,"mix":"any","check":"none"}') \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000003'; select set_profile('Cat', true); select add_method('Cat one', :r) \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000004'; select set_profile('Dan', true); select add_method('Dan one', :r) \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000005'; select set_profile('Eve', true); select add_method('Eve one', :r) \g /dev/null

set role service_role;
create temp table w (name text, wins int, draws int, cost int, prize int);
insert into w values ('Moon', 0, 20, 1, 0), ('Moon 2', 1, 10, 1, 10), ('Moon 3', 2, 4, 1, 50), ('Ben one', 1, 30, 7, 400), ('Cat one', 1, 6, 1, 10), ('Dan one', 0, 5, 1, 0), ('Eve one', 1, 40, 1, 10);
insert into tickets (method_id, draw, date, numbers, cost, locked_at)
select m.id, d, date '2026-06-01' + d, '{1,2,3,4,5,6}', w.cost, (date '2026-06-01' + d + time '18:00') at time zone 'Asia/Singapore'
from w join methods m on m.name = w.name cross join lateral generate_series(1, w.draws) d;
update tickets set locked_at = (date + time '18:30') at time zone 'Asia/Singapore' where draw = 6 and method_id = (select id from methods where name = 'Cat one');
select score_draw(d, (select jsonb_agg(jsonb_build_object('method_id', m.id, 'matches', 3, 'prize', case when d <= w.wins then w.prize else 0 end)) from w join methods m on m.name = w.name))
from generate_series(1, 40) d \g /dev/null
select t('late ticket is not scored', (select prize is null from tickets where draw = 6 and method_id = (select id from methods where name = 'Cat one')));
select t('scoring twice changes nothing', score_draw(1, '[{"method_id":1,"matches":6,"prize":1000000}]') = 0);
select t('chat limits', use_chat('00000000-0000-0000-0000-000000000001', 2, 3) = 1 and use_chat('00000000-0000-0000-0000-000000000001', 2, 3) = 0
  and use_chat('00000000-0000-0000-0000-000000000001', 2, 3) = -1 and use_chat('00000000-0000-0000-0000-000000000002', 2, 3) = 1
  and use_chat('00000000-0000-0000-0000-000000000003', 2, 3) = -1 and use_chat('00000000-0000-0000-0000-000000000006', 2, 3) = -2);
update methods set replay_wins = 19 where id = 1;

set role anon;
select * from top_members();
select t('ranking', (select array_agg(concat_ws(':', display_name, method, draws, wins, staked, won, net)) from top_members())
  = '{"Cat:Cat one:5:1:5:10:5","Ben:Ben one:30:1:210:400:190","Ann_Tan:Moon 2:10:1:10:10:0"}');
set role service_role; update profiles set hidden = true where display_name = 'Ben'; set role anon;
select t('hidden member leaves the ranking', (select array_agg(display_name) from top_members()) = '{Cat,"Ann_Tan",Eve}');

set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000001';
select t('sees own tickets only', (select count(distinct method_id) = 3 from tickets));
select retire_method(1); select add_method('Moon 4', :r) \g /dev/null
select delete_me();
reset role;
select t('nobody else''s pillars changed', (select count(*) = 0 from profiles where bazi is not null));
select t('deleting the account removes everything', (select count(*) = 0 from methods where user_id = '00000000-0000-0000-0000-000000000001')
  and (select count(*) = 0 from tickets where method_id <= 3) and (select count(*) = 0 from chat_use where user_id = '00000000-0000-0000-0000-000000000001')
  and (select count(*) = 0 from profiles where display_name = 'Ann_Tan'));
