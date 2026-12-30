-- The agent's own posts: one thread a week for the Singapore draws, with each result as a reply (agent/weekly_thread.py).
-- They have no member as their author. The pages show them under the agent's name, marked as automatic.
alter table public.forum_posts
  add column agent boolean not null default false,
  add column slot text unique;                                  -- what an agent's post is about, such as week:2027-01-04 or toto:4249, so it is never posted twice

-- p_in: the slot of the topic to reply to, or null to start one. Returns the new post's id, or null if it is there already or the topic isn't open.
create function public.forum_agent(p_slot text, p_in text, p_category text, p_title text, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare t bigint; i bigint;
begin
  if exists (select 1 from public.forum_posts where slot = p_slot) then return null; end if;
  if char_length(p_body) not between 2 and 2000 or char_length(p_title) not between 4 and 80 then raise exception 'too long or too short'; end if;
  if p_in is not null then
    update public.forum_posts set last_at = now() where slot = p_in and topic_id is null and not hidden and not gone returning id into t;
    if t is null then return null; end if;
    insert into public.forum_posts (topic_id, body, agent, slot, bot) values (t, p_body, true, p_slot, 'ok') on conflict (slot) do nothing returning id into i;
  else
    insert into public.forum_posts (category, title, body, agent, slot, bot) values (p_category, p_title, p_body, true, p_slot, 'ok') on conflict (slot) do nothing returning id into i;
  end if;
  return i;
end $$;
revoke execute on function public.forum_agent(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.forum_agent(text, text, text, text, text) to service_role;

-- The New Year's Day topic gets that draw's result too.
update public.forum_posts set slot = 'topic:toto:4248' where id = 8 and topic_id is null and title like 'New Year''s Day TOTO%';

-- The two reading functions as before, with "agent" added.
create or replace function public.forum_topics(p_category text default null, p_before timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.forum_reader();
begin
  return jsonb_build_object('moderator', me.moderator, 'banned', public.forum_ban_of(me),
    'reported', case when me.moderator then (select count(*) from public.forum_posts p where public.forum_todo(p)) end,
    'topics', coalesce((select jsonb_agg(to_jsonb(x) order by x.last_at desc, x.id desc) from (
      select p.id, p.category, p.title, p.gone, p.hidden, p.created_at, p.last_at, p.agent, f.display_name as author,
        (select count(*) from public.forum_posts r where r.topic_id = p.id and not r.gone and not r.hidden) as replies
      from public.forum_posts p left join public.profiles f on f.id = p.user_id
      where p.topic_id is null and (p_category is null or p.category = p_category) and (p_before is null or p.last_at < p_before)
        and (not (p.hidden or coalesce(f.hidden, false)) or me.moderator)
        and (not p.gone or exists (select 1 from public.forum_posts r where r.topic_id = p.id and not r.gone and not r.hidden))
      order by p.last_at desc, p.id desc limit 20) x), '[]'));
end $$;

create or replace function public.forum_read(p_topic bigint, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.forum_reader(); t public.forum_posts;
begin
  select * into t from public.forum_posts where id = p_topic and topic_id is null;
  if not found or ((t.hidden or exists (select 1 from public.profiles where id = t.user_id and hidden)) and not me.moderator) then raise exception 'This topic isn''t here any more.'; end if;
  return jsonb_build_object('moderator', me.moderator, 'banned', public.forum_ban_of(me), 'posts', (
    select jsonb_agg(to_jsonb(x) order by x.id) from (
      select p.id, p.topic_id, p.category, p.title, p.created_at, p.gone, p.agent, p.hidden or coalesce(f.hidden, false) as hidden, p.user_id = me.id as mine,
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
