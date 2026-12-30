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
select t('visitor can list', forum_topics()->'topics' = '[]' and forum_topics()->>'moderator' = 'false');
select fails('visitor cannot see reports', 'select forum_reported()', 'permission denied');
select fails('visitor cannot report', 'select forum_report(1)', 'permission denied');
select fails('visitor cannot moderate', $$select forum_moderate(1, 'hide')$$, 'permission denied');
select fails('visitor cannot read the table', 'select * from forum_posts', 'permission denied');
select fails('visitor cannot post', $$select forum_post(null, 'general', 'Hello', 'Hi there')$$, 'permission denied');
select fails('visitor cannot test names', $$select username_free('abc')$$, 'permission denied');
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000007';
select fails('needs a username to post', $$select forum_post(null, 'general', 'Hello', 'Hi there')$$, 'username first');
select t('but not to read', forum_topics()->'topics' = '[]');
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
select fails('says how to type 4D numbers', $$select forum_post(null, 'general', 'Hello', 'Tonight 3717 8546')$$, 'comma');
reset role;
select fails('no phone as a username: '||x, format('select clean_username(%L)', x), 'phone') from unnest(array['91234567', '9123_4567', 'call91234567', '6591234567', '0123456789', '打91234567']) x;
select t('fine as a username: '||x, clean_username(x) = x) from unnest(array['MightyMouse', 'Huat8888', 'Lucky_1234', '3717', '发财168', 'Tan_1965']) x;
select t('phone: '||x, has_phone(x)) from unnest(array['91234567', '9123 4567', '9123-4567', '9123  4567', '9123.4567', '9123 - 4567', '9123–4567', '(65) 9123 4567', '6591234567', '+65-6123-4567', '91 23 45 67', '9123 45 67', '912 345 67', '9 123 4567', '９１２３ ４５６７', '3717 8546', '8546/2827',
  '012-345 6789', '0123456789', '012 3456 7890', '011-1234 5678', '+60 12-345 6789', '60123456789', '60 012 345 6789', '03-1234 5678', '04-123 4567', '139 1234 5678', '+86 139 1234 5678', '+1 415 555 1234', '+44 20 7946 0958', '打91234567。']) x;
select t('not a phone: '||x, not has_phone(x)) from unnest(array['3717, 8546', '3717，8546', '3717、8546', E'3717\n8546\n9123', '6741 and 9395', '2727 8546', '0123 4567 8901', '0361 4361 0787', '1, 4, 9, 28, 40, 46', '1 4 9 28 40 46', '9 12 23 34 40 46', '3 17 20 24 26 29 32', '09 12 23 34 40 46', '5,074 draws since April 1991', '963,600 dreams won 2,218', '2026-12-28', '28/12/2026 6.30pm', '$1,000,000', 'draw 4247, 4248', '3717 x 2', '1800-6668668']) x;
set role authenticated;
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
select t('list', (forum_topics()#>>'{topics,0,replies}') = '2' and (forum_topics()#>>'{topics,0,author}') = 'user1' and forum_topics()->>'banned' is null and forum_topics()->>'reported' is null);
select t('section filter', jsonb_array_length(forum_topics('dreams')->'topics') = 0 and jsonb_array_length(forum_topics('ideas')->'topics') = 1);
select t('no ids or flags leak', not (forum_read(:topic)#>'{posts,0}' ? 'user_id') and (forum_read(:topic)#>>'{posts,0,author_banned}') is null);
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
set role anon; set "test.user" = '';
select t('a visitor reads the topic but not hidden words, flags or reports', (select x#>>'{posts,0,body}' <> '' and x#>>'{posts,1,body}' = '' and x#>>'{posts,1,author}' is null and x#>>'{posts,1,reports}' is null and x#>>'{posts,1,bot}' is null and x#>>'{posts,0,mine}' is null from forum_read(:topic) x));
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000006';
select t('moderator sees it', (forum_reported()#>>'{0,body}') = 'my own reply' and (forum_reported()#>>'{0,bot}') is null and (forum_reported()#>>'{0,reports}') = '3' and forum_topics()->>'reported' = '1');
select forum_moderate(:r1, 'show') \g /dev/null
select t('restored', forum_reported() = '[]' and (forum_read(:topic)#>>'{posts,1,hidden}') = 'false');
select fails('moderators cannot block themselves', format('select forum_moderate(%s, %L)', forum_post(:topic, null, null, 'from the moderator'), 'ban'), 'can.t be banned');
select forum_moderate(:r2, 'ban') \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000002';
select fails('banned member', format('select forum_post(%s, null, null, %L)', :topic, 'again'), 'can.t post');
select t('told until when', (forum_topics()#>>'{banned,until}')::timestamptz between now() + interval '23 hours' and now() + interval '25 hours');
select t('blocked member can still read', jsonb_array_length(forum_topics()->'topics') = 1);
set "test.user" = '00000000-0000-0000-0000-000000000006'; select forum_moderate(:topic, 'hide') \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000003';
select t('hidden topic leaves the list', jsonb_array_length(forum_topics()->'topics') = 0);
select fails('hidden topic cannot be opened', format('select forum_read(%s)', :topic), 'any more');
set role anon; set "test.user" = '';
select fails('nor by a visitor', format('select forum_read(%s)', :topic), 'any more');
select t('nor listed for one', forum_topics()->'topics' = '[]');
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000003';
select fails('hidden topic takes no replies', format('select forum_post(%s, null, null, %L)', :topic, 'hello'), 'closed');
set "test.user" = '00000000-0000-0000-0000-000000000006'; select forum_moderate(:topic, 'show') \g /dev/null

-- the older "hidden" switch on a profile covers the forum too
reset role; update profiles set hidden = true where display_name = 'user1'; set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000003';
select t('a hidden member''s topic is off the list', jsonb_array_length(forum_topics()->'topics') = 0);
select fails('and cannot be opened', format('select forum_read(%s)', :topic), 'any more');
set "test.user" = '00000000-0000-0000-0000-000000000001'; select fails('nor can they post', $$select forum_post(null, 'general', 'Hello', 'Hi there')$$, 'can.t post');
reset role; update profiles set hidden = false; set role authenticated;

-- limits, and removing one's own posts doesn't reset them
set "test.user" = '00000000-0000-0000-0000-000000000005';
do $$ begin for i in 1..5 loop perform public.forum_delete(public.forum_post(null, 'general', 'Topic '||i, 'words '||i)); perform public.later(); end loop; end $$;
select t('removed topics leave the list', jsonb_array_length(forum_topics('general')->'topics') = 0);
select fails('5 topics a day', $$select forum_post(null, 'general', 'Topic 6', 'words 6')$$, '5 new topics');
do $$ begin for i in 1..35 loop perform public.forum_post((select min((x->>'id')::bigint) from jsonb_array_elements(public.forum_topics()->'topics') x), null, null, 'reply '||i); perform public.later(); end loop; end $$;
select fails('40 posts a day', format('select forum_post(%s, null, null, %L)', :topic, 'one more'), '40 posts');
reset role; select t('removed words are wiped', (select count(*) = 5 from forum_posts where gone and body = '' and title = '')); set role authenticated;

-- the bot and its bans. user4 posts; moderators' posts skip the bot
select fails('members cannot run the bot', 'select forum_bot_next(9)', 'permission denied');
select fails('nor give its verdict', $$select forum_bot_says(1, 'ok')$$, 'permission denied');
select fails('nor ban', $$select forum_ban('00000000-0000-0000-0000-000000000001', 'x')$$, 'permission denied');
reset role; update forum_posts set bot = 'ok' where bot is null; set role authenticated;
set "test.user" = '00000000-0000-0000-0000-000000000004'; select later() \g /dev/null
select forum_post(:topic, null, null, 'cheap handbags') as b1 \gset
select later() \g /dev/null
select forum_post(:topic, null, null, 'more handbags') as b2 \gset
set role service_role;
select t('bot gets waiting posts, with the topic and no names', (select jsonb_array_length(x) = 2 and x#>>'{0,body}' = 'cheap handbags' and x#>>'{0,title}' = 'My numbers' and x#>>'{0,reply}' = 'true' and x::text !~ 'user[0-9]' from forum_bot_next(1000) x));
select t('not twice at once', forum_bot_next(1000) = '[]');
select forum_bot_says(:b1, 'advertising'), forum_bot_says(:b2, 'advertising') \g /dev/null
select t('one ban for posts made before it', (select strikes = 1 and banned_until < now() + interval '25 hours' and ban_reason = 'advertising' from profiles where display_name = 'user4') and (select array_agg(struck order by id) = '{t,f}' from forum_posts where id in (:b1, :b2)));
set role authenticated;
select fails('banned by the bot', format('select forum_post(%s, null, null, %L)', :topic, 'again'), 'can.t post');
select t('the reason shows, the words do not', (select x->>'why' = 'advertising' and x->>'body' = '' from jsonb_array_elements(forum_read(:topic)->'posts') x where x->>'id' = :'b1'));
set "test.user" = '00000000-0000-0000-0000-000000000006';
select t('moderator can check the bot', (select count(*) = 2 from jsonb_array_elements(forum_reported()) x where x->>'bot' = 'advertising'));
select forum_moderate(:b1, 'show'), forum_moderate(:b2, 'hide') \g /dev/null
select t('undoing takes the ban back, and the list is clear', forum_reported() = '[]' and (select x->>'author_banned' is null and x->>'bot' = 'ok' from jsonb_array_elements(forum_read(:topic)->'posts') x where x->>'id' = :'b1'));
reset role; select t('and the strike', (select strikes = 0 and banned_until is null from profiles where display_name = 'user4'));
select forum_bot_says(:b1, 'off_topic') \g /dev/null
select t('the bot cannot overrule a moderator', (select bot = 'ok' and not hidden from forum_posts where id = :b1));
do $$ declare u uuid := '00000000-0000-0000-0000-000000000004'; begin
  perform public.forum_ban(u, 'off_topic'); perform public.t('1 day', (select banned_until = now() + interval '1 day' from public.profiles where id = u));
  update public.profiles set banned_until = now() where id = u; perform public.forum_ban(u, 'off_topic'); perform public.t('then 7 days', (select banned_until = now() + interval '7 days' from public.profiles where id = u));
  update public.profiles set banned_until = now() where id = u; perform public.forum_ban(u, 'off_topic'); perform public.t('then 30 days', (select banned_until = now() + interval '30 days' from public.profiles where id = u));
  perform public.t('moderators are never banned', not public.forum_ban('00000000-0000-0000-0000-000000000006', 'x'));
end $$;
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000006'; select forum_moderate(:b1, 'unban'), forum_moderate(:b1, 'forever') \g /dev/null
set "test.user" = '00000000-0000-0000-0000-000000000004'; select t('banned for good', forum_topics()#>>'{banned,until}' = 'infinity');
set "test.user" = '00000000-0000-0000-0000-000000000003'; select later() \g /dev/null
select forum_post(:topic, null, null, 'a post the bot cannot read') as b3 \gset
reset role;
do $$ begin for i in 1..8 loop perform public.forum_bot_next(1000); update public.forum_posts set bot_at = now() - interval '1 hour' where bot is null; end loop; end $$;
select t('6 tries, then a moderator', (select bot_tries = 6 from forum_posts where id = :b3) and (select forum_todo(p) from forum_posts p where id = :b3));
select t('daily limit', forum_bot_next(1) = '[]');
set role authenticated;

-- deleting an account
set "test.user" = '00000000-0000-0000-0000-000000000001'; select later() \g /dev/null
select forum_post(null, 'dreams', 'Nobody answered', 'Lonely topic') \g /dev/null
select delete_me();
set "test.user" = '00000000-0000-0000-0000-000000000003';
select t('a topic with replies stays without the author''s words', (select x->>'title' = '' and x->>'author' is null and x->>'gone' = 'true' from jsonb_array_elements(forum_topics()->'topics') x) and (forum_read(:topic)#>>'{posts,0,body}') = '');
select fails('and takes no more replies', format('select forum_post(%s, null, null, %L)', :topic, 'hello'), 'closed');
reset role;
select t('everything else of theirs is gone', (select count(*) = 0 from forum_posts where title = 'Nobody answered' or id = :r1));

-- the agent's weekly thread
set role authenticated; set "test.user" = '00000000-0000-0000-0000-000000000003';
select fails('members cannot post as the agent', $$select forum_agent('week:x', null, 'general', 'Title', 'Body')$$, 'permission denied');
set role anon; select fails('nor visitors', $$select forum_agent('week:x', null, 'general', 'Title', 'Body')$$, 'permission denied');
set role service_role;
select forum_agent('week:1', null, 'general', 'Draws this week', 'First 3717, second 8546') as w \gset
select t('posted once', :w is not null and forum_agent('week:1', null, 'general', 'Draws this week', 'Again') is null);
select t('result posted once', forum_agent('toto:1', 'week:1', null, null, 'Result') is not null and forum_agent('toto:1', 'week:1', null, null, 'Result') is null);
select t('no topic, no reply', forum_agent('toto:2', 'week:9', null, null, 'Result') is null);
set role authenticated;
select t('shown as the agent''s', (select x->>'agent' = 'true' and x->>'author' is null and x->>'replies' = '1' from jsonb_array_elements(forum_topics()->'topics') x where x->>'id' = :'w') and (forum_read(:w)#>>'{posts,1,agent}') = 'true' and (forum_read(:w)#>>'{posts,1,mine}') is distinct from 'true');
select t('members can reply to it', forum_post(:w, null, null, 'Mine: 8 18 28') is not null);
set "test.user" = '00000000-0000-0000-0000-000000000006';
select fails('the agent cannot be banned', format('select forum_moderate(%s, %L)', :w, 'ban'), 'banned');
select forum_moderate(:w, 'hide') \g /dev/null
set role service_role; select t('a hidden topic gets no more replies', forum_agent('toto:3', 'week:1', null, null, 'Result') is null); reset role;
