-- The top 3 now goes by how members' methods would have done on past draws, not by their live scores. malaysia/past_test.py works the results out,
-- minutes after a method is saved. A method can be retired, and its place used again, 24 hours after it was saved.
-- Only the owner and moderators can look at other members' methods; the top 3 shows a username and a result, never the method or its name.
alter table public.methods add column past jsonb, add column tested_at timestamptz;             -- past: {game: {draws, wins, luck, beats, spent, won, ...}}. replay_wins isn't used any more
alter table public.methods_4d add column past jsonb, add column tested_at timestamptz;

-- The best of the site's own methods in each game on the same past draws, by bet type. Written by the same job.
create table public.past_bars (
  game text not null,
  bet text not null,
  method text not null,
  wins int not null,
  luck numeric not null,
  beats numeric not null,                              -- the share of random pickers it does better than, in %
  primary key (game, bet)
);

-- Every current method's result in every game, with the bar it has to pass: the best site method with the same bet type.
-- A game tested with ordinary bets only has one bar, for all its bet types.
create function public.past_results() returns table (user_id uuid, side text, id bigint, game text, draws int, wins int, luck numeric, beats numeric, bar numeric, tested_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, m.side, m.id, g.key, (g.value->>'draws')::int, (g.value->>'wins')::int, (g.value->>'luck')::numeric, (g.value->>'beats')::numeric,
    coalesce((select b.beats from public.past_bars b where b.game = g.key and b.bet = m.rules->>'bet'), (select b.beats from public.past_bars b where b.game = g.key and b.bet = '6')), m.tested_at
  from (select x.user_id, 'toto' as side, x.id, x.rules, x.past, x.tested_at from public.methods x where x.retired_at is null and x.past is not null
    union all select x.user_id, '4d', x.id, x.rules, x.past, x.tested_at from public.methods_4d x where x.retired_at is null and x.past is not null) m cross join lateral jsonb_each(m.past) g
$$;

-- ---------- the ranking of one game: each member's best method that beats every method of the site; the older result wins a tie ----------
-- game is an id in site/games.js, with toto and 4d for Singapore's own.
create function public.top_past(p_game text) returns table (display_name text, draws int, wins int, luck numeric, beats numeric)
language sql stable security definer set search_path = '' as $$
  with best as (select distinct on (r.user_id) r.* from public.past_results() r where r.game = p_game and r.beats > r.bar order by r.user_id, r.beats desc, r.tested_at, r.id)
  select f.display_name, b.draws, b.wins, b.luck, b.beats from best b join public.profiles f on f.id = b.user_id
  where not f.hidden order by b.beats desc, b.tested_at, b.id limit 3
$$;

-- ---------- the 24 hours ----------
-- Methods that stopped early, because their 八字 changed, keep their place until the 24 hours are over.
create function public.places_taken(p_user uuid, p_side text) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from (select 'toto' as side, user_id, created_at, retired_at from public.methods union all select '4d', user_id, created_at, retired_at from public.methods_4d) m
  where m.user_id = p_user and m.side = p_side and (m.retired_at is null or m.created_at > now() - interval '24 hours')
$$;

create or replace function public.add_method(p_name text, p_rules jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i bigint; n text;
begin
  perform 1 from public.profiles where id = me for update;            -- one at a time, so the limit can't be raced
  if not found then raise exception 'Please choose a display name first.'; end if;
  n := public.clean_name(p_name, 3, 40);
  if not coalesce(public.rules_ok(p_rules), false) then raise exception 'This method has a setting we don''t recognise.'; end if;
  if (select count(*) from public.methods where user_id = me and retired_at is null) >= 3 then raise exception 'You already have 3 methods. Retire one first.'; end if;
  if public.places_taken(me, 'toto') >= 3 then raise exception 'A place opens again 24 hours after its method was saved.'; end if;
  insert into public.methods (user_id, name, rules) values (me, n, p_rules) returning id into i;
  return i;
end $$;

create or replace function public.add_method_4d(p_name text, p_rules jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i bigint; n text;
begin
  perform 1 from public.profiles where id = me for update;
  if not found then raise exception 'Please choose a display name first.'; end if;
  n := public.clean_name(p_name, 3, 40);
  if not coalesce(public.rules_ok_4d(p_rules), false) then raise exception 'This method has a setting we don''t recognise.'; end if;
  if (select count(*) from public.methods_4d where user_id = me and retired_at is null) >= 3 then raise exception 'You already have 3 methods. Retire one first.'; end if;
  if public.places_taken(me, '4d') >= 3 then raise exception 'A place opens again 24 hours after its method was saved.'; end if;
  insert into public.methods_4d (user_id, name, rules) values (me, n, p_rules) returning id into i;
  return i;
end $$;

create or replace function public.retire_method(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare saved timestamptz;
begin
  select created_at into saved from public.methods where id = p_id and user_id = auth.uid() and retired_at is null for update;
  if not found then raise exception 'Method not found.'; end if;
  if saved > now() - interval '24 hours' then raise exception 'You can retire a method 24 hours after you saved it.'; end if;
  update public.methods set retired_at = now() where id = p_id;
end $$;

create or replace function public.retire_method_4d(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare saved timestamptz;
begin
  select created_at into saved from public.methods_4d where id = p_id and user_id = auth.uid() and retired_at is null for update;
  if not found then raise exception 'Method not found.'; end if;
  if saved > now() - interval '24 hours' then raise exception 'You can retire a method 24 hours after you saved it.'; end if;
  update public.methods_4d set retired_at = now() where id = p_id;
end $$;

-- ---------- the owner's page ----------
-- Every member's current methods with their settings and results, newest first, 50 at a time. For the owner and moderators only (staff_me).
-- A method that uses a 八字 shows only that it does. The biggest past wins are left out, because their numbers could hint at the 八字.
create function public.owner_methods(p_skip int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.staff_me();
  return coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from (
    select m.*, f.display_name as author, (select coalesce(jsonb_object_agg(r.game, jsonb_build_object('draws', r.draws, 'wins', r.wins, 'luck', r.luck, 'beats', r.beats, 'ranks', r.beats > r.bar)), '{}') from public.past_results() r where r.side = m.side and r.id = m.id) as past
    from (select a.user_id, 'toto' as side, a.id, a.name, a.rules, a.created_at, a.tested_at from public.methods a where a.retired_at is null
      union all select a.user_id, '4d', a.id, a.name, a.rules, a.created_at, a.tested_at from public.methods_4d a where a.retired_at is null) m
    join public.profiles f on f.id = m.user_id order by m.created_at desc, m.side, m.id limit 50 offset greatest(p_skip, 0)) x), '[]');
end $$;

-- ---------- starting the test ----------
-- True while a method waits for its test. The function update-timer asks this before it starts test-methods.yml on GitHub.
create function public.untested() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.methods where retired_at is null and past is null) or exists (select 1 from public.methods_4d where retired_at is null and past is null)
$$;
create function public.start_test() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_net') then
    perform net.http_post(url := 'https://jhmzlsohbsyhvolkijru.supabase.co/functions/v1/update-timer', body := '{}'::jsonb, timeout_milliseconds := 30000);
  end if;
  return null;
exception when others then return null;                -- saving must not fail because of this; the timer asks again within 10 minutes
end $$;
create trigger start_test after insert on public.methods for each statement execute function public.start_test();
create trigger start_test after insert on public.methods_4d for each statement execute function public.start_test();

-- ---------- permissions ----------
alter table public.past_bars enable row level security;
create policy everyone on public.past_bars for select to anon, authenticated using (true);
revoke all on public.past_bars from public, anon, authenticated;
grant select on public.past_bars to anon, authenticated;
grant all on public.past_bars to service_role;
revoke execute on function public.past_results(), public.top_past(text), public.places_taken(uuid, text), public.owner_methods(int), public.untested(), public.start_test() from public, anon, authenticated;
grant execute on function public.top_past(text) to anon, authenticated, service_role;
grant execute on function public.owner_methods(int) to authenticated;
grant execute on function public.untested() to service_role;
