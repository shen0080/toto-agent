-- Run after tests/members.sql, on the same database: psql -v ON_ERROR_STOP=1 -f tests/forum.sql
\set QUIET on
reset role; truncate auth.users cascade;
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1, 7) i;
insert into profiles (id, display_name) select ('00000000-0000-0000-0000-00000000000'||i)::uuid, 'user'||i from generate_series(1, 6) i;
update profiles set moderator = true where display_name = 'user6';
create function public.later() returns void language sql security definer as $$ update public.forum_posts set created_at = created_at - interval '1 minute' $$;       -- passes the 10-second wait
grant execute on function later() to authenticated;
\set as 'set "test.user" = \'00000000-0000-0000-0000-00000000000'

set role anon;
select fails('visitor cannot list', 'select forum_topics()', 'permission denied');
select fails('visitor cannot read', 'select forum_read(1)', 'permission denied');
select fails('visitor cannot post', $$select forum_post(null, 'general', 'Hello', 'Hi there')$$, 'permission denied');
select fails('visitor cannot test names', $$select username_free('abc')$$, 'permission denied');
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000007';
select fails('needs a username', 'select forum_topics()', 'username first');
set "test.user" = '00000000-0000-0000-0000-000000000001';
select fails('no direct reading', 'select * from forum_posts', 'permission denied');
select fails('no direct writing', $$insert into forum_posts (body) values ('x')$$, 'permission denied');
select fails('cannot make oneself moderator', 'update profiles set moderator = true', 'permission denied');
select fails('no links', $$select forum_post(null, 'general', 'Hello', 'see https://x.y')$$, 'Links');
select fails('no bare links', $$select forum_post(null, 'general', 'Hello', 'join mybet88.com now')$$, 'Links');
select fails('no full-width links', $$select forum_post(null, 'general', 'Hello', 'mybet88．ｃｏｍ')$$, 'Links');
select fails('no chat links', $$select forum_post(null, 'general', 'Hello', 'wa.me/123')$$, 'Links');
select fails('no emails', $$select forum_post(null, 'general', 'Hello', 'mail a@b.co')$$, 'Links');
select fails('no links in titles', $$select forum_post(null, 'general', 'win at x.com', 'Hello all')$$, 'Links');
select fails('no phones', $$select forum_post(null, 'general', 'Hello', 'Loan? Call +65 9123 4567')$$, 'Phone');
select fails('no phones in Chinese', $$select forum_post(null, 'general', 'Hello', '借钱请打91234567。')$$, 'Phone');
select fails('unknown section', $$select forum_post(null, 'x', 'Hello', 'Hi there')$$, 'section');
select fails('title too short', $$select forum_post(null, 'general', 'Hi', 'Hi there')$$, 'characters');
select fails('body too long', $$select forum_post(null, 'general', 'Hello', repeat('a', 2001))$$, 'characters');
select forum_post(null, 'ideas', 'My  numbers', E'8 18 28 33 41 49, or 08 18 28 33 41 49.\nDraw 4247 on 2026-12-28.\n\n\n\nS$1,000,000!') as topic \gset
select t('text kept, blank lines tidied', (forum_read(:topic)#>>'{posts,0,body}') = E'8 18 28 33 41 49, or 08 18 28 33 41 49.\nDraw 4247 on 2026-12-28.\n\nS$1,000,000!' and (forum_read(:topic)#>>'{posts,0,title}') = 'My numbers');
select fails('too fast', $$select forum_post(null, 'general', 'Hello', 'Hi there')$$, 'few seconds'); select later() \g /dev/null
select forum_post(:topic, null, null, 'my own reply') as r1 \gset
select later() \g /dev/null
select fails('no repeats', format('select forum_post(%s, null, null, %L)', :topic, 'my own reply'), 'already posted');
set "test.user" = '00000000-0000-0000-0000-000000000002';
select forum_post(:topic, null, null, 'nice <b>idea</b>') as r2 \gset
select t('list', (forum_topics()#>>'{topics,0,replies}') = '2' and (forum_topics()#>>'{topics,0,author}') = 'user1' and forum_topics()->>'reported' is null);
select t('section filter', jsonb_array_length(forum_topics('dreams')->'topics') = 0 and jsonb_array_length(forum_topics('ideas')->'topics') = 1);
select t('no ids or flags leak', not (forum_read(:topic)#>'{posts,0}' ? 'user_id') and (forum_read(:topic)#>>'{posts,0,author_blocked}') is null);
select t('mine', (forum_read(:topic)#>>'{posts,0,mine}') = 'false' and (forum_read(:topic)#>>'{posts,2,mine}') = 'true');
select fails('cannot remove another''s post', format('select forum_delete(%s)', :topic), 'not found');
select fails('cannot report oneself', format('select forum_report(%s)', :r2), 'not found');
select fails('cannot moderate', format('select forum_moderate(%s, %L)', :topic, 'hide'), 'moderator');
select fails('cannot see reports', 'select forum_reported()', 'moderator');
select fails('cannot reply to a reply', format('select forum_post(%s, null, null, %L)', :r1, 'hello'), 'few seconds|closed');
select later() \g /dev/null
select fails('cannot reply to a reply', format('select forum_post(%s, null, null, %L)', :r1, 'hello'), 'closed');
select forum_report(:r1), forum_report(:r1) \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000003'; select forum_report(:r1) \g /dev/null
select t('two members'' reports do not hide', (forum_read(:topic)#>>'{posts,1,body}') = 'my own reply');
set "test.user" = '00000000-0000-0000-0000-000000000004'; select forum_report(:r1) \g /dev/null
select t('the third does', (forum_read(:topic)#>>'{posts,1,body}') = '' and (forum_read(:topic)#>>'{posts,1,hidden}') = 'true' and (forum_read(:topic)#>>'{posts,1,author}') is null);
set "test.user" = '00000000-0000-0000-0000-000000000006';
select t('moderator sees it', (forum_reported()#>>'{0,body}') = 'my own reply' and (forum_reported()#>>'{0,reports}') = '3' and forum_topics()->>'reported' = '1');
select forum_moderate(:r1, 'show') \g /dev/null
select t('restored', forum_reported() = '[]' and (forum_read(:topic)#>>'{posts,1,hidden}') = 'false');
select fails('moderators cannot block themselves', format('select forum_moderate(%s, %L)', forum_post(:topic, null, null, 'from the moderator'), 'block'), 'can.t be blocked');
select forum_moderate(:r2, 'block') \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000002';
select fails('blocked member', format('select forum_post(%s, null, null, %L)', :topic, 'again'), 'stopped');
select t('blocked member can still read', jsonb_array_length(forum_topics()->'topics') = 1);
set "test.user" = '00000000-0000-0000-0000-000000000006'; select forum_moderate(:topic, 'hide') \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000003';
select t('hidden topic leaves the list', jsonb_array_length(forum_topics()->'topics') = 0);
select fails('hidden topic cannot be opened', format('select forum_read(%s)', :topic), 'any more');
select fails('hidden topic takes no replies', format('select forum_post(%s, null, null, %L)', :topic, 'hello'), 'closed');
set "test.user" = '00000000-0000-0000-0000-000000000006'; select forum_moderate(:topic, 'show') \g /dev/null

-- the older "hidden" switch on a profile covers the forum too
reset role; update profiles set hidden = true where display_name = 'user1'; set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000003';
select t('a hidden member''s topic is off the list', jsonb_array_length(forum_topics()->'topics') = 0);
select fails('and cannot be opened', format('select forum_read(%s)', :topic), 'any more');
set "test.user" = '00000000-0000-0000-0000-000000000001'; select fails('nor can they post', $$select forum_post(null, 'general', 'Hello', 'Hi there')$$, 'stopped');
reset role; update profiles set hidden = false; set role authenticated;

-- limits, and removing one's own posts doesn't reset them
set "test.user" = '00000000-0000-0000-0000-000000000005';
do $$ begin for i in 1..5 loop perform public.forum_delete(public.forum_post(null, 'general', 'Topic '||i, 'words '||i)); perform public.later(); end loop; end $$;
select t('removed topics leave the list', jsonb_array_length(forum_topics('general')->'topics') = 0);
select fails('5 topics a day', $$select forum_post(null, 'general', 'Topic 6', 'words 6')$$, '5 new topics');
do $$ begin for i in 1..35 loop perform public.forum_post((select min((x->>'id')::bigint) from jsonb_array_elements(public.forum_topics()->'topics') x), null, null, 'reply '||i); perform public.later(); end loop; end $$;
select fails('40 posts a day', format('select forum_post(%s, null, null, %L)', :topic, 'one more'), '40 posts');
reset role; select t('removed words are wiped', (select count(*) = 5 from forum_posts where gone and body = '' and title = '')); set role authenticated;

-- deleting an account
set "test.user" = '00000000-0000-0000-0000-000000000001'; select later() \g /dev/null
select forum_post(null, 'dreams', 'Nobody answered', 'Lonely topic') \g /dev/null
select delete_me();
set "test.user" = '00000000-0000-0000-0000-000000000003';
select t('a topic with replies stays without the author''s words', (select x->>'title' = '' and x->>'author' is null and x->>'gone' = 'true' from jsonb_array_elements(forum_topics()->'topics') x) and (forum_read(:topic)#>>'{posts,0,body}') = '');
select fails('and takes no more replies', format('select forum_post(%s, null, null, %L)', :topic, 'hello'), 'closed');
reset role;
select t('everything else of theirs is gone', (select count(*) = 0 from forum_posts where title = 'Nobody answered' or id = :r1));
