-- Unique usernames, and a forum that anyone can read and members can post in.
-- display_name now holds the username. It was already unique whatever its capital letters (index profiles_name).
-- Names chosen before this keep working until their owner changes them.

create function public.clean_username(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare t text := normalize(btrim(coalesce(p, '')), NFKC);      -- full-width letters become ordinary ones
begin
  if t !~ '^[A-Za-z0-9_\u3400-\u4DBF\u4E00-\u9FFF]+$' then raise exception 'Use only letters, numbers, underscores or Chinese characters, with no spaces.'; end if;
  if char_length(t) > 20 or char_length(t) < (case when t ~ '[\u3400-\u9FFF]' then 2 else 3 end) then raise exception 'Use 3 to 20 characters, or at least 2 if the name has Chinese characters.'; end if;
  if lower(replace(t, '_', '')) ~ '^(the)?(admin|administrator|mod|moderator|support|official|staff|system|agent|toto|totoagent|totoprediction|tiobehpio|singaporepools|deletedmember|管理员|版主|客服|官方|系统|智能体|新加坡博彩)[0-9]*$' then
    raise exception 'That name is reserved. Please choose another.'; end if;
  return t;
end $$;

create or replace function public.set_profile(p_name text, p_adult boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text;
begin
  if me is null then raise exception 'Please sign in.'; end if;
  if p_adult is not true then raise exception 'You must be 18 or older.'; end if;
  n := public.clean_username(p_name);
  insert into public.profiles (id, display_name) values (me, n) on conflict (id) do update set display_name = excluded.display_name;
exception when unique_violation then raise exception 'That name is taken.';
end $$;

-- For the check while typing. The index decides in the end, so two people can't get one name at the same moment.
create function public.username_free(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  return not exists (select 1 from public.profiles where lower(display_name) = lower(public.clean_username(p_name)) and id <> auth.uid());
end $$;

-- ---------- the forum ----------
alter table public.profiles
  add column moderator boolean not null default false,          -- set to true in the dashboard; can remove posts and ban members; the bot leaves their posts alone
  add column banned_until timestamptz,                          -- can read the forum but not post until then; 'infinity' is for good
  add column ban_reason text,
  add column strikes int not null default 0;                    -- how many bans so far: 1 day, then 7 days, then 30 days each time

create table public.forum_posts (
  id bigint generated always as identity primary key,
  topic_id bigint references public.forum_posts on delete cascade,          -- null for the post that starts a topic
  user_id uuid references public.profiles on delete set null,
  category text check (category in ('ideas', 'methods', 'dreams', 'metaphysics', 'general')),
  title text,
  body text not null,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),                   -- topics only: the latest reply
  hidden boolean not null default false,                        -- by the bot, a moderator, or 3 reports
  bot text check (bot in ('ok', 'advertising', 'off_topic', 'abusive', 'unsure', 'care')),       -- what the bot decided; null while it waits
  bot_tries int not null default 0,
  bot_at timestamptz,
  struck boolean not null default false,                        -- this post led to a ban
  seen boolean not null default false,                          -- a moderator has dealt with it
  gone boolean not null default false,                          -- removed by its author; the words are wiped, the row still counts for the limits
  check ((topic_id is null) = (title is not null and category is not null))
);
create index forum_topics on public.forum_posts (last_at desc, id desc) where topic_id is null;
create index forum_replies on public.forum_posts (topic_id, id);
create index forum_waiting on public.forum_posts (id) where bot is null and not gone;
create index forum_authors on public.forum_posts (user_id, created_at);

create table public.forum_reports (
  post_id bigint not null references public.forum_posts on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index forum_reports_user on public.forum_reports (user_id);

create function public.forum_text(p text, p_min int, p_max int) returns text
language plpgsql immutable set search_path = '' as $$
declare t text; plain text;
begin
  t := regexp_replace(replace(coalesce(p, ''), E'\r', ''), '[\u0001-\u0009\u000B-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]', ' ', 'g');
  t := btrim(regexp_replace(t, '\n\s*\n\s*', E'\n\n', 'g'), E' \n');
  if char_length(t) < p_min or char_length(t) > p_max then raise exception 'Use % to % characters.', p_min, p_max; end if;
  plain := normalize(t, NFKC);
  if plain ~* '(https?:|www\.|\y(t|wa)\.me\y|[a-z0-9-]\.(com|net|org|sg|io|xyz|info|cc|top|vip|app|link|site|online|shop|asia|bet|win)\y|[^\s@]@[^\s@]+\.[a-z])' then
    raise exception 'Links and email addresses aren''t allowed here.'; end if;
  if plain ~ '(^|[^0-9])(\+?65[ -]?)?[3689][0-9]{3}[ -]?[0-9]{4}($|[^0-9])' then raise exception 'Phone numbers aren''t allowed here.'; end if;
  return t;
end $$;

-- The signed-in member, or an error. Everything that writes starts with it.
create function public.forum_me() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Please choose a username first.'; end if;
  return me;
end $$;

-- Anyone may read. A visitor, or somebody without a username yet, is a reader with no id and no rights.
create function public.forum_reader() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then me.moderator := false; me.hidden := false; end if;
  return me;
end $$;

create function public.forum_ban_of(p public.profiles) returns jsonb
language sql stable set search_path = '' as $$
  select case when p.hidden then jsonb_build_object('until', 'infinity', 'why', 'moderator') when p.banned_until > now() then jsonb_build_object('until', p.banned_until, 'why', p.ban_reason) end
$$;

-- What a moderator still has to look at: reports, and whatever the bot hid, wasn't sure about or couldn't check.
create function public.forum_todo(p public.forum_posts) returns boolean
language sql stable set search_path = '' as $$
  select not p.gone and (exists (select 1 from public.forum_reports r where r.post_id = p.id) or (not p.seen and (p.bot <> 'ok' or (p.bot is null and p.bot_tries >= 6))))
$$;

create function public.forum_topics(p_category text default null, p_before timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.forum_reader();
begin
  return jsonb_build_object('moderator', me.moderator, 'banned', public.forum_ban_of(me),
    'reported', case when me.moderator then (select count(*) from public.forum_posts p where public.forum_todo(p)) end,
    'topics', coalesce((select jsonb_agg(to_jsonb(x) order by x.last_at desc, x.id desc) from (
      select p.id, p.category, p.title, p.gone, p.hidden, p.created_at, p.last_at, f.display_name as author,
        (select count(*) from public.forum_posts r where r.topic_id = p.id and not r.gone and not r.hidden) as replies
      from public.forum_posts p left join public.profiles f on f.id = p.user_id
      where p.topic_id is null and (p_category is null or p.category = p_category) and (p_before is null or p.last_at < p_before)
        and (not (p.hidden or coalesce(f.hidden, false)) or me.moderator)
        and (not p.gone or exists (select 1 from public.forum_posts r where r.topic_id = p.id and not r.gone and not r.hidden))
      order by p.last_at desc, p.id desc limit 20) x), '[]'));
end $$;

-- A topic and up to 50 replies after p_after. Hidden words, and all words of a member whose profile is set to hidden, reach moderators only.
create function public.forum_read(p_topic bigint, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.forum_reader(); t public.forum_posts;
begin
  select * into t from public.forum_posts where id = p_topic and topic_id is null;
  if not found or ((t.hidden or exists (select 1 from public.profiles where id = t.user_id and hidden)) and not me.moderator) then raise exception 'This topic isn''t here any more.'; end if;
  return jsonb_build_object('moderator', me.moderator, 'banned', public.forum_ban_of(me), 'posts', (
    select jsonb_agg(to_jsonb(x) order by x.id) from (
      select p.id, p.topic_id, p.category, p.title, p.created_at, p.gone, p.hidden or coalesce(f.hidden, false) as hidden, p.user_id = me.id as mine,
        case when (p.hidden or f.hidden) and not me.moderator then null else f.display_name end as author,
        case when (p.hidden or f.hidden) and not me.moderator then '' else p.body end as body,
        exists (select 1 from public.forum_reports r where r.post_id = p.id and r.user_id = me.id) as reported,
        case when me.moderator then (select count(*) from public.forum_reports r where r.post_id = p.id) end as reports,
        p.bot = 'care' as care, case when p.hidden and p.bot in ('advertising', 'off_topic', 'abusive') then p.bot end as why,
        case when me.moderator then p.bot end as bot, case when me.moderator then f.banned_until > now() end as author_banned, case when me.moderator then public.forum_todo(p) end as todo
      from public.forum_posts p left join public.profiles f on f.id = p.user_id
      where (p.id = p_topic and p_after = 0) or (p.topic_id = p_topic and p.id > p_after)
      order by p.id limit 51) x));
end $$;

-- p_topic null starts a topic; otherwise it replies to one. Returns the new post's id.
create function public.forum_post(p_topic bigint, p_category text, p_title text, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.forum_me(); t text; b text; i bigint;
begin
  perform 1 from public.profiles where id = me.id for update;           -- one at a time, so the limits can't be raced
  if public.forum_ban_of(me) is not null then raise exception 'This account can''t post at the moment.'; end if;
  b := public.forum_text(p_body, 2, 2000);
  if exists (select 1 from public.forum_posts where user_id = me.id and created_at > now() - interval '10 seconds') then raise exception 'Please wait a few seconds between posts.'; end if;
  if (select count(*) from public.forum_posts where user_id = me.id and created_at > now() - interval '1 day') >= 40 then raise exception 'That''s 40 posts in a day. Please try again later.'; end if;
  if exists (select 1 from public.forum_posts where user_id = me.id and body = b and created_at > now() - interval '1 day') then raise exception 'You''ve already posted this.'; end if;
  if p_topic is null then
    if p_category is null or p_category not in ('ideas', 'methods', 'dreams', 'metaphysics', 'general') then raise exception 'Please choose a section.'; end if;
    t := regexp_replace(public.forum_text(p_title, 4, 80), '\s+', ' ', 'g');
    if (select count(*) from public.forum_posts where user_id = me.id and topic_id is null and created_at > now() - interval '1 day') >= 5 then raise exception 'That''s 5 new topics in a day. Please try again later.'; end if;
    insert into public.forum_posts (user_id, category, title, body, bot) values (me.id, p_category, t, b, case when me.moderator then 'ok' end) returning id into i;
  else
    update public.forum_posts set last_at = now() where id = p_topic and topic_id is null and not hidden and not gone;
    if not found then raise exception 'This topic is closed to replies.'; end if;
    insert into public.forum_posts (topic_id, user_id, body, bot) values (p_topic, me.id, b, case when me.moderator then 'ok' end) returning id into i;
  end if;
  return i;
end $$;

create function public.forum_delete(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.forum_me();
begin
  update public.forum_posts set body = '', title = case when title is not null then '' end, gone = true where id = p_id and user_id = me.id and not gone;
  if not found then raise exception 'Post not found.'; end if;
end $$;

-- Three members' reports hide a post until a moderator looks at it.
create function public.forum_report(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.forum_me();
begin
  perform 1 from public.forum_posts where id = p_id and not gone and not hidden and user_id <> me.id for update;
  if not found then raise exception 'Post not found.'; end if;
  if public.forum_ban_of(me) is not null or (select count(*) from public.forum_reports where user_id = me.id and created_at > now() - interval '1 day') >= 20 then raise exception 'You can''t report more posts today.'; end if;
  insert into public.forum_reports (post_id, user_id) values (p_id, me.id) on conflict do nothing;
  if (select count(*) from public.forum_reports where post_id = p_id) >= 3 then update public.forum_posts set hidden = true where id = p_id; end if;
end $$;

-- ---------- moderators ----------
create function public.forum_reported() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.forum_me();
begin
  if not me.moderator then raise exception 'Only a moderator can do this.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select p.id, coalesce(p.topic_id, p.id) as topic, p.title, p.body, p.hidden, p.bot, f.display_name as author, (select count(*) from public.forum_reports r where r.post_id = p.id) as reports
    from public.forum_posts p left join public.profiles f on f.id = p.user_id
    where public.forum_todo(p) order by p.id desc limit 100) x), '[]');
end $$;

-- A ban lasts 1 day, then 7 days, then 30 days each time. A ban that is still running isn't made longer, and moderators can't be banned.
create function public.forum_ban(p_user uuid, p_why text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set strikes = strikes + 1, ban_reason = p_why, banned_until = now() + case strikes when 0 then interval '1 day' when 1 then interval '7 days' else interval '30 days' end
  where id = p_user and not moderator and (banned_until is null or banned_until <= now());
  return found;
end $$;

-- p_do: hide a post; show it again, which also takes back a ban it led to; ban its author for the next step, or for good; unban, which takes the strike back.
create function public.forum_moderate(p_id bigint, p_do text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.forum_me(); p public.forum_posts;
begin
  if not me.moderator then raise exception 'Only a moderator can do this.'; end if;
  select * into p from public.forum_posts where id = p_id for update;
  if not found then raise exception 'Post not found.'; end if;
  if p_do in ('hide', 'show') then
    if p_do = 'show' and p.struck then update public.profiles set strikes = greatest(strikes - 1, 0), banned_until = null, ban_reason = null where id = p.user_id; end if;
    update public.forum_posts set hidden = (p_do = 'hide'), seen = true, bot = case when p_do = 'show' and bot is distinct from 'care' then 'ok' else bot end, struck = struck and p_do = 'hide' where id = p_id;
    delete from public.forum_reports where post_id = p_id;
  elsif p_do = 'ban' then
    if not public.forum_ban(p.user_id, 'moderator') then raise exception 'This account can''t be banned.'; end if;
  elsif p_do = 'forever' then
    update public.profiles set banned_until = 'infinity', ban_reason = 'moderator', strikes = strikes + 1 where id = p.user_id and not moderator;
    if not found then raise exception 'This account can''t be banned.'; end if;
  elsif p_do = 'unban' then
    update public.profiles set banned_until = null, ban_reason = null, strikes = greatest(strikes - 1, 0) where id = p.user_id and banned_until > now();
    update public.forum_posts set struck = false where user_id = p.user_id and struck;
  else raise exception 'Post not found.'; end if;
end $$;

-- ---------- the bot (supabase/functions/forum-bot), with the secret key ----------
-- Hands over up to 5 posts nobody has judged yet, without names. A post that couldn't be checked comes back later, 6 times at most, then goes to the moderators.
create function public.forum_bot_next(p_all int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ids bigint[];
begin
  perform pg_advisory_xact_lock(4248);
  if (select count(*) from public.forum_posts where bot_at > now() - interval '1 day') >= p_all then return '[]'; end if;
  select array_agg(id) into ids from (select id from public.forum_posts where bot is null and not gone and bot_tries < 6 and (bot_at is null or bot_at < now() - bot_tries * interval '4 minutes') order by id limit 5) x;
  update public.forum_posts set bot_tries = bot_tries + 1, bot_at = now() where id = any(ids);
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'title', coalesce(t.title, p.title), 'start', left(t.body, 600), 'reply', p.topic_id is not null, 'body', p.body) order by p.id)
    from public.forum_posts p left join public.forum_posts t on t.id = p.topic_id where p.id = any(ids)), '[]');
end $$;

create function public.forum_bot_says(p_id bigint, p_verdict text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.forum_posts; bad boolean := p_verdict in ('advertising', 'off_topic', 'abusive');
begin
  select * into p from public.forum_posts where id = p_id and bot is null and not seen for update;       -- a moderator's decision stands
  if not found then return; end if;
  update public.forum_posts set bot = p_verdict, hidden = hidden or bad, struck = bad and public.forum_ban(p.user_id, p_verdict) where id = p_id;
end $$;

-- Deleting an account removes its replies and topics. A topic others have replied to stays, without the author's words or name.
create function public.forum_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.forum_posts where user_id = old.id and topic_id is not null;
  delete from public.forum_posts p where p.user_id = old.id and not exists (select 1 from public.forum_posts r where r.topic_id = p.id);
  update public.forum_posts set title = '', body = '', gone = true, user_id = null where user_id = old.id;
  return old;
end $$;
create trigger forum_leave before delete on public.profiles for each row execute function public.forum_leave();

-- Wakes the bot straight after each post, and every 5 minutes for anything it missed. The call carries no words and no key:
-- the function only works through the waiting posts, so it does no harm if somebody else calls it.
create function public.forum_wake() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.forum_posts where bot is null and not gone and bot_tries < 6) then
    execute $q$ select net.http_post(url := 'https://jhmzlsohbsyhvolkijru.supabase.co/functions/v1/forum-bot', body := '{}'::jsonb, timeout_milliseconds := 5000) $q$;
  end if;
exception when others then raise warning 'forum bot not called: %', sqlerrm;              -- a post never fails because of the bot
end $$;
create function public.forum_posted() returns trigger
language plpgsql security definer set search_path = '' as $$ begin perform public.forum_wake(); return null; end $$;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then                -- not on a local test database
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    create trigger forum_posted after insert on public.forum_posts for each statement execute function public.forum_posted();
    perform cron.schedule('forum-bot', '*/5 * * * *', 'select public.forum_wake()');
  end if;
end $$;

-- ---------- permissions ----------
alter table public.forum_posts enable row level security;
alter table public.forum_reports enable row level security;             -- no policies: only the functions above reach these tables
revoke all on public.forum_posts, public.forum_reports from public, anon, authenticated;
grant all on public.forum_posts, public.forum_reports to service_role;
revoke execute on function public.clean_username(text), public.username_free(text), public.forum_text(text, int, int), public.forum_me(), public.forum_topics(text, timestamptz),
  public.forum_read(bigint, bigint), public.forum_post(bigint, text, text, text), public.forum_delete(bigint), public.forum_report(bigint), public.forum_reported(),
  public.forum_moderate(bigint, text), public.forum_leave(), public.forum_reader(), public.forum_ban_of(public.profiles), public.forum_todo(public.forum_posts), public.forum_ban(uuid, text),
  public.forum_bot_next(int), public.forum_bot_says(bigint, text), public.forum_wake(), public.forum_posted() from public, anon, authenticated;
grant execute on function public.username_free(text), public.forum_topics(text, timestamptz), public.forum_read(bigint, bigint), public.forum_post(bigint, text, text, text),
  public.forum_delete(bigint), public.forum_report(bigint), public.forum_reported(), public.forum_moderate(bigint, text) to authenticated;
grant execute on function public.forum_bot_next(int), public.forum_bot_says(bigint, text) to service_role;
grant execute on function public.forum_topics(text, timestamptz), public.forum_read(bigint, bigint) to anon;
