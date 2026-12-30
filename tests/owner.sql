-- Run after tests/bets.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/owner.sql (from the repository's top folder)
\set QUIET on
reset role; truncate auth.users cascade;
-- the parts of Supabase's login tables that the owner's page reads
alter table auth.users add created_at timestamptz default now(), add last_sign_in_at timestamptz default now(), add raw_app_meta_data jsonb default '{"provider":"google"}', add email text default 'secret@mail.test';
create table auth.sessions (user_id uuid, updated_at timestamptz, oauth_client_id uuid);
insert into auth.users (id) select ('50000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 6) i;
update auth.users set created_at = now() - interval '10 days' where id::text ~ '2$';
update auth.users set last_sign_in_at = null where id::text ~ '6$';                          -- asked for a code, never used it
insert into profiles (id, display_name, moderator, bazi) select ('50000000-0000-0000-0000-00000000000'||i)::uuid, 'person'||i, i = 1, '{6,17,59,0}' from generate_series(1, 4) i;
insert into auth.sessions values ('50000000-0000-0000-0000-000000000002', now() + interval '1 hour', null), ('50000000-0000-0000-0000-000000000002', now() + interval '9 hours', gen_random_uuid());
\ir ../supabase/migrations/20261230180000_owner.sql
select t('the only moderator becomes the owner', (select array_agg(display_name) = '{person1}' from profiles where owner));
\set two '\'50000000-0000-0000-0000-000000000002\''

set role anon; set "test.user" = '';
select fails('visitor: '||q, q, 'permission denied') from unnest(array['select owner_overview()', 'select owner_members()', 'select owner_posts()', 'select owner_erase(1)', $$select owner_member('50000000-0000-0000-0000-000000000002', 'ban')$$]) q;
reset role; update profiles set moderator = true where display_name = 'person3'; set role authenticated;
select fails('person'||u||': '||q, format('select set_config(%L, %L, false), x from (%s) x', 'test.user', '50000000-0000-0000-0000-00000000000'||u, q), 'Only a moderator')
  from unnest(array['select owner_overview()', 'select owner_members()', 'select owner_posts()', 'select owner_erase(1)', $$select owner_member('50000000-0000-0000-0000-000000000002', 'ban')$$]) q, unnest(array[2, 5]) u;      -- a member, somebody without a username
set "test.user" = '50000000-0000-0000-0000-000000000002';
select fails('cannot make oneself owner', 'update profiles set owner = true', 'permission denied');
select fails('the check itself is closed', 'select staff_me()', 'permission denied');
select forum_post(null, 'general', 'First topic', 'words of person2') as topic \gset
set "test.user" = '50000000-0000-0000-0000-000000000004';
select forum_post(:topic, null, null, 'a reply') as reply \gset
select forum_report(:topic) \g /dev/null

set "test.user" = '50000000-0000-0000-0000-000000000001';
set "request.jwt.claims" = '{"client_id":"x"}'; select fails('not even the owner''s own AI agent', 'select owner_overview()', 'Only a moderator'); reset "request.jwt.claims";
select t('counts', owner_overview() = '{"owner":true,"members":5,"week":4,"month":5,"started":1,"posts":2,"todo":1}');
select t('members', (select jsonb_array_length(m) = 5 and m::text !~ 'mail|bazi' and m->4->>'name' = 'person2' and m->4->>'posts' = '1' from owner_members() m));
select t('somebody without a username yet', (select count(*) = 1 from jsonb_array_elements(owner_members()) x where x->>'name' is null));
select t('last seen comes from their own login, not an agent''s', (owner_members('PERSON2')#>>'{0,seen}')::timestamptz between now() + interval '50 minutes' and now() + interval '1 hour');
select t('search', jsonb_array_length(owner_members('PERSON2')) = 1 and owner_members('%') = '[]');
select t('next page', jsonb_array_length(owner_members('', 4)) = 1);
select t('posts, newest first', (select p#>>'{0,body}' = 'a reply' and p#>>'{0,title}' = 'First topic' and p#>>'{1,todo}' = 'true' and p#>>'{1,replies}' = '1' from owner_posts() p) and jsonb_array_length(owner_posts(:reply)) = 1);

select owner_member(:two, 'ban') \g /dev/null
select t('banned for a day', (select (x->>'banned_until')::timestamptz < now() + interval '25 hours' from jsonb_array_elements(owner_members('person2')) x));
select fails('no moderator while banned', format('select owner_member(%L, %L)', :two, 'moderator'), 'Lift the ban');
select owner_member(:two, 'unban'), owner_member(:two, 'forever') \g /dev/null
select t('for good', owner_members('person2')#>>'{0,banned_until}' = 'infinity');
select owner_member(:two, 'unban'), owner_member(:two, 'hide') \g /dev/null
set role anon; set "test.user" = ''; select t('a hidden member''s posts are off the forum', forum_topics()->'topics' = '[]'); set role authenticated; set "test.user" = '50000000-0000-0000-0000-000000000001';
select owner_member(:two, 'show'), owner_member(:two, 'moderator') \g /dev/null
select t('back, with moderator rights', owner_members('person2')#>>'{0,moderator}' = 'true' and jsonb_array_length(forum_topics()->'topics') = 1);
select fails('a moderator cannot be banned', format('select owner_member(%L, %L)', :two, 'ban'), 'can.t be banned');
set "test.user" = '50000000-0000-0000-0000-000000000002'; select t('the new moderator can moderate', jsonb_array_length(forum_reported()) = 1);
\set four '\'50000000-0000-0000-0000-000000000004\''
select t('and sees the page, but not as the owner', owner_overview()->>'owner' = 'false' and jsonb_array_length(owner_members()) = 5 and jsonb_array_length(owner_posts()) = 2);
select owner_member(:four, 'ban'), owner_member(:four, 'unban'), owner_member(:four, 'forever'), owner_member(:four, 'unban'), owner_member(:four, 'hide'), owner_member(:four, 'show') \g /dev/null
select fails('cannot touch the owner: '||d, format('select owner_member(%L, %L)', '50000000-0000-0000-0000-000000000001', d), 'can.t be changed') from unnest(array['ban', 'forever', 'unban', 'hide', 'show', 'member', 'moderator']) d;
select fails('nor another moderator: '||d, format('select owner_member(%L, %L)', '50000000-0000-0000-0000-000000000003', d), 'Only the owner') from unnest(array['ban', 'forever', 'hide', 'member']) d;
select fails('nor make one', format('select owner_member(%L, %L)', :four, 'moderator'), 'Only the owner');
select fails('nor delete for good', format('select owner_erase(%s)', :topic), 'Only the owner');
select fails('nor make oneself owner', 'update profiles set owner = true', 'permission denied');
reset role; select t('the owner is as before', (select owner and moderator and not hidden and banned_until is null from profiles where display_name = 'person1')); set role authenticated;
set "test.user" = '50000000-0000-0000-0000-000000000001'; select owner_member(:two, 'member') \g /dev/null
set "test.user" = '50000000-0000-0000-0000-000000000002'; select fails('and loses it again: '||q, q, 'moderator') from unnest(array['select forum_reported()', 'select owner_members()']) q;
set "test.user" = '50000000-0000-0000-0000-000000000001';
select fails('the owner''s account is safe: '||d, format('select owner_member(auth.uid(), %L)', d), 'can.t be changed') from unnest(array['ban', 'forever', 'hide', 'member']) d;
select fails('unknown action', format('select owner_member(%L, %L)', :two, 'x'), 'can.t be changed');
select owner_erase(:topic) \g /dev/null
select fails('once', format('select owner_erase(%s)', :topic), 'not found');
select t('the words are gone, the reply stays, nothing left to check', (select count(*) = 0 from jsonb_array_elements(owner_posts()) x where x->>'body' ~ 'person2') and (forum_read(:topic)#>>'{posts,1,body}') = 'a reply' and owner_overview()->>'todo' = '0');
