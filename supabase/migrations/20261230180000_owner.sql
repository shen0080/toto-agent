-- The page for the owner and the moderators (site/owner.html): who has signed up, and cleaning up the forum.
-- Moderators can see it, ban members and hide posts. Only the owner can make or remove moderators, act on a moderator, or delete a post for good.
-- Nobody can change the owner's account here: only the dashboard can set owner.
-- They never return an email address, a 八字, a bet or a method's settings, as the privacy page promises.
alter table public.profiles add column owner boolean not null default false;
do $$ begin
  if (select count(*) from public.profiles where moderator) = 1 then update public.profiles set owner = true where moderator; end if;      -- so far the site's one moderator is its owner
end $$;

-- The signed-in owner or moderator, or an error. Every function below starts with it.
create function public.staff_me() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid() and (owner or moderator);
  if not found or public.from_agent() then raise exception 'Only a moderator can do this.'; end if;
  return me;
end $$;

-- Somebody counts as signed up once they have logged in. "Started" are those who asked for a code and never typed it in.
create function public.owner_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.staff_me();
begin
  return (select jsonb_build_object('owner', me.owner, 'members', count(*) filter (where u.last_sign_in_at is not null),
      'week', count(*) filter (where u.last_sign_in_at is not null and u.created_at > now() - interval '7 days'),
      'month', count(*) filter (where u.last_sign_in_at is not null and u.created_at > now() - interval '30 days'),
      'started', count(*) filter (where u.last_sign_in_at is null)) from auth.users u)
    || jsonb_build_object('posts', (select count(*) from public.forum_posts where not gone),
      'todo', (select count(*) from public.forum_posts p where public.forum_todo(p)));
end $$;

-- Newest first, 50 at a time. p_skip is how many the page has already.
create function public.owner_members(p_search text default '', p_skip int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.staff_me();
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select u.id, f.display_name as name, u.created_at as joined, u.raw_app_meta_data->>'provider' as way,
      greatest(u.last_sign_in_at, (select max(s.updated_at) from auth.sessions s where s.user_id = u.id and s.oauth_client_id is null)) as seen,
      (select count(*) from public.methods m where m.user_id = u.id and m.retired_at is null) + (select count(*) from public.methods_4d m where m.user_id = u.id and m.retired_at is null) as methods,
      (select count(*) from public.forum_posts p where p.user_id = u.id and not p.gone) as posts,
      coalesce(f.owner, false) as owner, coalesce(f.moderator, false) as moderator, coalesce(f.hidden, false) as hidden, coalesce(f.strikes, 0) as strikes,
      case when f.banned_until > now() then f.banned_until end as banned_until, case when f.banned_until > now() then f.ban_reason end as ban_reason
    from auth.users u left join public.profiles f on f.id = u.id
    where u.last_sign_in_at is not null and (coalesce(p_search, '') = '' or strpos(lower(f.display_name), lower(btrim(p_search))) > 0)
    order by u.created_at desc, u.id limit 50 offset greatest(p_skip, 0)) x), '[]');
end $$;

-- The newest posts and replies of everybody, hidden ones too, 50 at a time before p_before.
create function public.owner_posts(p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.staff_me();
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.id desc) from (
    select p.id, coalesce(p.topic_id, p.id) as topic, p.topic_id is null as starts, coalesce(p.title, t.title) as title, p.body, p.created_at, p.agent, p.hidden, p.bot,
      f.display_name as author, (select count(*) from public.forum_reports r where r.post_id = p.id) as reports, public.forum_todo(p) as todo,
      (select count(*) from public.forum_posts r where r.topic_id = p.id and not r.gone) as replies
    from public.forum_posts p left join public.forum_posts t on t.id = p.topic_id left join public.profiles f on f.id = p.user_id
    where not p.gone and (p_before is null or p.id < p_before) order by p.id desc limit 50) x), '[]');
end $$;

-- p_do: ban for the next step (1, 7, then 30 days) or forever; unban; hide all of a member's posts and take them off the ranking, or show them again;
-- moderator gives the right to hide posts and ban on the forum, member takes it back. The owner's own account can't be changed here.
create function public.owner_member(p_user uuid, p_do text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.staff_me(); p public.profiles;
begin
  select * into p from public.profiles where id = p_user and not owner for update;
  if not found then raise exception 'This account can''t be changed.'; end if;
  if not me.owner and (p.moderator or p_do in ('moderator', 'member')) then raise exception 'Only the owner can do this.'; end if;
  if p_do = 'ban' then
    if not public.forum_ban(p.id, 'moderator') then raise exception 'This account can''t be banned.'; end if;
  elsif p_do = 'forever' then
    update public.profiles set banned_until = 'infinity', ban_reason = 'moderator', strikes = strikes + 1 where id = p.id and not moderator;
    if not found then raise exception 'This account can''t be banned.'; end if;
  elsif p_do = 'unban' then
    update public.profiles set banned_until = null, ban_reason = null, strikes = greatest(strikes - 1, 0) where id = p.id and banned_until > now();
    update public.forum_posts set struck = false where user_id = p.id and struck;
  elsif p_do in ('hide', 'show') then
    update public.profiles set hidden = (p_do = 'hide') where id = p.id;
  elsif p_do in ('moderator', 'member') then
    if p_do = 'moderator' and (p.hidden or p.banned_until > now()) then raise exception 'Lift the ban first, and show their posts again.'; end if;
    update public.profiles set moderator = (p_do = 'moderator') where id = p.id;
  else raise exception 'This account can''t be changed.'; end if;
end $$;

-- For the owner only: wipes a post's words for good. The replies to a topic stay.
create function public.owner_erase(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.staff_me();
begin
  if not me.owner then raise exception 'Only the owner can do this.'; end if;
  update public.forum_posts set body = '', title = case when title is not null then '' end, gone = true, seen = true where id = p_id and not gone;
  if not found then raise exception 'Post not found.'; end if;
  delete from public.forum_reports where post_id = p_id;
end $$;

revoke execute on function public.staff_me(), public.owner_overview(), public.owner_members(text, int), public.owner_posts(bigint), public.owner_member(uuid, text), public.owner_erase(bigint) from public, anon, authenticated;
grant execute on function public.owner_overview(), public.owner_members(text, int), public.owner_posts(bigint), public.owner_member(uuid, text), public.owner_erase(bigint) to authenticated;
