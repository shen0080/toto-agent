-- Unique usernames, and a forum for members.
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
  add column moderator boolean not null default false,          -- set to true in the dashboard; can remove posts and block members
  add column blocked boolean not null default false;            -- can read the forum but not post

create table public.forum_posts (
  id bigint generated always as identity primary key,
  topic_id bigint references public.forum_posts on delete cascade,          -- null for the post that starts a topic
  user_id uuid references public.profiles on delete set null,
  category text check (category in ('ideas', 'methods', 'dreams', 'metaphysics', 'general')),
  title text,
  body text not null,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),                   -- topics only: the latest reply
  hidden boolean not null default false,                        -- by a moderator, or by 3 reports until a moderator looks
  gone boolean not null default false,                          -- removed by its author; the words are wiped, the row still counts for the limits
  check ((topic_id is null) = (title is not null and category is not null))
);
create index forum_topics on public.forum_posts (last_at desc, id desc) where topic_id is null;
create index forum_replies on public.forum_posts (topic_id, id);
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

-- The signed-in member, or an error. Everything below starts with it, so visitors can't read the forum.
create function public.forum_me() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Please choose a username first.'; end if;
  return me;
end $$;

create function public.forum_topics(p_category text default null, p_before timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.forum_me();
begin
  return jsonb_build_object('moderator', me.moderator, 'blocked', me.blocked or me.hidden,
    'reported', case when me.moderator then (select count(distinct r.post_id) from public.forum_reports r join public.forum_posts p on p.id = r.post_id where not p.gone) end,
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
declare me public.profiles := public.forum_me(); t public.forum_posts;
begin
  select * into t from public.forum_posts where id = p_topic and topic_id is null;
  if not found or ((t.hidden or exists (select 1 from public.profiles where id = t.user_id and hidden)) and not me.moderator) then raise exception 'This topic isn''t here any more.'; end if;
  return jsonb_build_object('moderator', me.moderator, 'blocked', me.blocked or me.hidden, 'posts', (
    select jsonb_agg(to_jsonb(x) order by x.id) from (
      select p.id, p.topic_id, p.category, p.title, p.created_at, p.gone, p.hidden or coalesce(f.hidden, false) as hidden, p.user_id = me.id as mine,
        case when (p.hidden or f.hidden) and not me.moderator then null else f.display_name end as author,
        case when (p.hidden or f.hidden) and not me.moderator then '' else p.body end as body,
        exists (select 1 from public.forum_reports r where r.post_id = p.id and r.user_id = me.id) as reported,
        case when me.moderator then (select count(*) from public.forum_reports r where r.post_id = p.id) end as reports,
        case when me.moderator then f.blocked end as author_blocked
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
  if me.blocked or me.hidden then raise exception 'A moderator has stopped this account from posting.'; end if;
  b := public.forum_text(p_body, 2, 2000);
  if exists (select 1 from public.forum_posts where user_id = me.id and created_at > now() - interval '10 seconds') then raise exception 'Please wait a few seconds between posts.'; end if;
  if (select count(*) from public.forum_posts where user_id = me.id and created_at > now() - interval '1 day') >= 40 then raise exception 'That''s 40 posts in a day. Please try again later.'; end if;
  if exists (select 1 from public.forum_posts where user_id = me.id and body = b and created_at > now() - interval '1 day') then raise exception 'You''ve already posted this.'; end if;
  if p_topic is null then
    if p_category is null or p_category not in ('ideas', 'methods', 'dreams', 'metaphysics', 'general') then raise exception 'Please choose a section.'; end if;
    t := regexp_replace(public.forum_text(p_title, 4, 80), '\s+', ' ', 'g');
    if (select count(*) from public.forum_posts where user_id = me.id and topic_id is null and created_at > now() - interval '1 day') >= 5 then raise exception 'That''s 5 new topics in a day. Please try again later.'; end if;
    insert into public.forum_posts (user_id, category, title, body) values (me.id, p_category, t, b) returning id into i;
  else
    update public.forum_posts set last_at = now() where id = p_topic and topic_id is null and not hidden and not gone;
    if not found then raise exception 'This topic is closed to replies.'; end if;
    insert into public.forum_posts (topic_id, user_id, body) values (p_topic, me.id, b) returning id into i;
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
  if me.blocked or (select count(*) from public.forum_reports where user_id = me.id and created_at > now() - interval '1 day') >= 20 then raise exception 'You can''t report more posts today.'; end if;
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
    select p.id, coalesce(p.topic_id, p.id) as topic, p.body, p.hidden, f.display_name as author, count(*) as reports
    from public.forum_reports r join public.forum_posts p on p.id = r.post_id left join public.profiles f on f.id = p.user_id
    where not p.gone group by p.id, f.display_name order by count(*) desc, p.id limit 100) x), '[]');
end $$;

-- p_do: hide, show (also clears the reports), block or unblock (the post's author).
create function public.forum_moderate(p_id bigint, p_do text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.forum_me(); who uuid;
begin
  if not me.moderator then raise exception 'Only a moderator can do this.'; end if;
  select user_id into who from public.forum_posts where id = p_id;
  if not found then raise exception 'Post not found.'; end if;
  if p_do = 'hide' then update public.forum_posts set hidden = true where id = p_id;
  elsif p_do = 'show' then update public.forum_posts set hidden = false where id = p_id;
  elsif p_do in ('block', 'unblock') then
    update public.profiles set blocked = (p_do = 'block') where id = who and not moderator;
    if not found then raise exception 'This account can''t be blocked.'; end if;
  else raise exception 'Post not found.'; end if;
  if p_do in ('hide', 'show') then delete from public.forum_reports where post_id = p_id; end if;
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

-- ---------- permissions ----------
alter table public.forum_posts enable row level security;
alter table public.forum_reports enable row level security;             -- no policies: only the functions above reach these tables
revoke all on public.forum_posts, public.forum_reports from public, anon, authenticated;
grant all on public.forum_posts, public.forum_reports to service_role;
revoke execute on function public.clean_username(text), public.username_free(text), public.forum_text(text, int, int), public.forum_me(), public.forum_topics(text, timestamptz),
  public.forum_read(bigint, bigint), public.forum_post(bigint, text, text, text), public.forum_delete(bigint), public.forum_report(bigint), public.forum_reported(),
  public.forum_moderate(bigint, text), public.forum_leave() from public, anon, authenticated;
grant execute on function public.username_free(text), public.forum_topics(text, timestamptz), public.forum_read(bigint, bigint), public.forum_post(bigint, text, text, text),
  public.forum_delete(bigint), public.forum_report(bigint), public.forum_reported(), public.forum_moderate(bigint, text) to authenticated;
