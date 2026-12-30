-- More for members' own AI agents: rename and retire methods, scores on Malaysian draws, the gut feeling test, the member's bets and their 八字.
-- Each member chooses what each agent may use, on the Allow page or in the list of connected agents. Until they do, an agent has only what it had before.
-- The two locks of the migration agents stay. The list in lock 1 grows, and every function here asks agent_member() or agent_may() who is behind the request.

create table public.agent_choices (
  user_id uuid not null references public.profiles on delete cascade,
  client_id uuid not null,                            -- the agent, as in auth.oauth_clients. Many members can share one
  manage boolean not null,                            -- rename and retire methods, and take the gut feeling test
  bets boolean not null,                              -- see, add and remove the bets the member recorded
  bazi boolean not null,                              -- see and change the 八字, and use it in methods
  chosen_at timestamptz not null default now(),
  primary key (user_id, client_id)
);
alter table public.agent_choices enable row level security;
create policy own on public.agent_choices for select to authenticated using (user_id = (select auth.uid()));
create policy not_agents on public.agent_choices as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()));
revoke all on public.agent_choices from public, anon, authenticated;
grant select on public.agent_choices to authenticated;
grant all on public.agent_choices to service_role;

-- For the member on the site, never for an agent. All three off removes the row.
create function public.choose_for_agent(p_client uuid, p_manage boolean default false, p_bets boolean default false, p_bazi boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if public.from_agent() then raise insufficient_privilege using message = 'Connected agents can''t do this.'; end if;
  if me is null then raise exception 'Please sign in.'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'Please choose a display name first.'; end if;
  delete from public.agent_choices where user_id = me and client_id = p_client;
  if not (coalesce(p_manage, false) or coalesce(p_bets, false) or coalesce(p_bazi, false)) then return; end if;
  if not exists (select 1 from auth.oauth_clients where id = p_client) then raise exception 'Agent not found.'; end if;
  insert into public.agent_choices (user_id, client_id, manage, bets, bazi) values (me, p_client, coalesce(p_manage, false), coalesce(p_bets, false), coalesce(p_bazi, false));
end $$;

create function public.agent_allowed(p_what text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select case p_what when 'manage' then manage when 'bets' then bets when 'bazi' then bazi end from public.agent_choices
    where user_id = auth.uid() and client_id = (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'client_id')::uuid), false)
$$;
-- The member behind the request, if they are still connected and chose to allow this.
create function public.agent_may(p_what text) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.agent_member();
begin
  if not public.agent_allowed(p_what) then
    raise insufficient_privilege using message = 'The member hasn''t allowed this agent to use ' || case p_what when 'bets' then 'their bets' when 'bazi' then 'their 八字' else 'this' end || '. They can switch it on under Your connected agents at https://tiobehpio.com/connect.html.';
  end if;
  return me;
end $$;

-- ---------- lock 1: the longer list. lock 2: an agent may change the 八字 in a profile, and nothing else there, if the member allowed it ----------
create or replace function public.agent_gate() returns void language plpgsql stable set search_path = '' as $$
begin
  if public.from_agent() and coalesce(current_setting('request.path', true), '') not in ('/rpc/agent_methods', '/rpc/agent_save_method', '/rpc/agent_change_method',
    '/rpc/agent_bets', '/rpc/agent_add_bet', '/rpc/agent_remove_bet', '/rpc/agent_gut', '/rpc/agent_lock_gut', '/rpc/agent_bazi', '/rpc/agent_set_bazi') then
    raise insufficient_privilege using message = 'Connected agents can''t do this.';
  end if;
end $$;
create or replace function public.not_agents() returns trigger language plpgsql set search_path = '' as $$
begin
  if public.from_agent() and not (tg_op = 'UPDATE' and tg_table_name = 'profiles' and to_jsonb(new) - 'bazi' - 'luck' = to_jsonb(old) - 'bazi' - 'luck' and public.agent_allowed('bazi')) then
    raise insufficient_privilege using message = 'Connected agents can''t do this.';
  end if;
  return case tg_op when 'DELETE' then old else new end;
end $$;

-- ---------- methods ----------
-- As before, now with each method's id and its scores in the games outside Singapore. The numbers of a method that uses the 八字 could hint at it,
-- so they come only if the member allowed the 八字.
create or replace function public.agent_methods(p_game text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.agent_member(); r jsonb; see boolean := public.agent_allowed('bazi');
begin
  if p_game = 'toto' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'rules', m.rules, 'uses_bazi', m.rules->'weights' ? 'my_bazi', 'draws', s.draws, 'wins', s.wins, 'net', s.net,
      'last', case when see or not m.rules->'weights' ? 'my_bazi' then s.last end, 'abroad', a.list) order by m.id) into r
    from public.methods m cross join lateral (
      select count(t.prize)::int as draws, (count(*) filter (where t.prize > 0))::int as wins, coalesce(sum(t.prize - t.cost), 0) as net,
        (jsonb_agg(jsonb_build_object('draw', t.draw, 'date', t.date, 'numbers', t.numbers, 'prize', t.prize) order by t.draw desc))->0 as last
      from public.tickets t where t.method_id = m.id) s
    cross join lateral (select coalesce(jsonb_object_agg(g.game, to_jsonb(g) - 'game'), '{}') as list from (
      select t.game, count(t.prize)::int as draws, (count(*) filter (where t.prize > 0))::int as wins, coalesce(sum(t.prize - t.cost), 0) as net,
        case when see or not m.rules->'weights' ? 'my_bazi' then (jsonb_agg(jsonb_build_object('date', t.date, 'numbers', t.numbers, 'prize', t.prize) order by t.draw desc))->0 end as last
      from public.tickets_abroad t where t.method_id = m.id group by t.game) g) a
    where m.user_id = me and m.retired_at is null;
  elsif p_game = '4d' then
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'rules', m.rules, 'uses_bazi', m.rules->'weights' ? 'my_bazi', 'draws', s.draws, 'wins', s.wins, 'net', s.net,
      'last', case when see or not m.rules->'weights' ? 'my_bazi' then s.last end, 'abroad', a.list) order by m.id) into r
    from public.methods_4d m cross join lateral (
      select count(t.prize)::int as draws, (count(*) filter (where t.prize > 0))::int as wins, coalesce(sum(t.prize - t.cost), 0) as net,
        (jsonb_agg(jsonb_build_object('draw', t.draw, 'date', t.date, 'numbers', t.number, 'prize', t.prize) order by t.draw desc))->0 as last
      from public.tickets_4d t where t.method_id = m.id) s
    cross join lateral (select coalesce(jsonb_object_agg(g.game, to_jsonb(g) - 'game'), '{}') as list from (
      select t.game, count(t.prize)::int as draws, (count(*) filter (where t.prize > 0))::int as wins, coalesce(sum(t.prize - t.cost), 0) as net,
        case when see or not m.rules->'weights' ? 'my_bazi' then (jsonb_agg(jsonb_build_object('date', t.date, 'numbers', t.number, 'prize', t.prize) order by t.draw desc))->0 end as last
      from public.tickets_4d_abroad t where t.method_id = m.id group by t.game) g) a
    where m.user_id = me and m.retired_at is null;
  else raise exception 'The game is toto or 4d.'; end if;
  return coalesce(r, '[]');
end $$;

create or replace function public.agent_save_method(p_game text, p_name text, p_rules jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.agent_member();
  if p_rules->'weights' ? 'my_bazi' then perform public.agent_may('bazi'); end if;
  if p_game = 'toto' then perform public.add_method(p_name, p_rules);
  elsif p_game = '4d' then perform public.add_method_4d(p_name, p_rules);
  else raise exception 'The game is toto or 4d.'; end if;
end $$;

-- A new name renames the method; no name retires it. The functions of the site check that it is the member's own.
create function public.agent_change_method(p_game text, p_id bigint, p_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.agent_may('manage');
  if p_game = 'toto' then if p_name is null then perform public.retire_method(p_id); else perform public.rename_method(p_id, p_name); end if;
  elsif p_game = '4d' then if p_name is null then perform public.retire_method_4d(p_id); else perform public.rename_method_4d(p_id, p_name); end if;
  else raise exception 'The game is toto or 4d.'; end if;
end $$;

-- ---------- bets ----------
create function public.agent_bets() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.agent_may('bets');
begin
  return jsonb_build_object(
    'methods', (select coalesce(jsonb_agg(x), '[]') from (select id, name, 'toto' as kind, retired_at is not null as retired from public.methods where user_id = me union all select id, name, '4d', retired_at is not null from public.methods_4d where user_id = me) x),
    'bets', (select coalesce(jsonb_agg(to_jsonb(b) - 'user_id' - 'removed_at' order by b.date desc, b.id desc), '[]') from public.bets b where b.user_id = me and b.removed_at is null));
end $$;
create function public.agent_add_bet(p_game text, p_draw int, p_date date, p_method text, p_changed boolean, p_bet text, p_numbers text[], p_units int) returns bigint language plpgsql security definer set search_path = '' as $$
begin perform public.agent_may('bets'); return public.add_bet(p_game, p_draw, p_date, p_method, p_changed, p_bet, p_numbers, p_units); end $$;
create function public.agent_remove_bet(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.agent_may('bets'); perform public.remove_bet(p_id); end $$;

-- ---------- the gut feeling test ----------
create function public.agent_gut() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.agent_may('manage');
begin
  return public.gut_stats() || jsonb_build_object('mine', (select coalesce(jsonb_agg(jsonb_build_object('draw', p.draw, 'date', d.date, 'numbers', p.numbers, 'locked_at', p.locked_at, 'matches', p.matches, 'win', d.win) order by p.draw desc), '[]')
    from public.gut_picks p join public.gut_draws d on d.draw = p.draw where p.user_id = me));
end $$;
create function public.agent_lock_gut(p_draw int, p_numbers int[]) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.agent_may('manage'); perform public.save_gut(p_draw, p_numbers); end $$;

-- ---------- the 八字: pillars only. The database never has the birth date ----------
create function public.agent_bazi() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.agent_may('bazi');
begin
  return (select jsonb_build_object('bazi', p.bazi, 'luck', p.luck, 'used_by', (select coalesce(jsonb_agg(x.name), '[]') from (select name from public.methods where user_id = me and retired_at is null and rules->'weights' ? 'my_bazi'
    union all select name from public.methods_4d where user_id = me and retired_at is null and rules->'weights' ? 'my_bazi') x)) from public.profiles p where p.id = me);
end $$;
create function public.agent_set_bazi(p_pillars int[], p_luck int[]) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.agent_may('bazi'); perform public.set_bazi(p_pillars, p_luck); end $$;

revoke execute on function public.choose_for_agent(uuid, boolean, boolean, boolean), public.agent_allowed(text), public.agent_may(text), public.agent_change_method(text, bigint, text), public.agent_bets(),
  public.agent_add_bet(text, int, date, text, boolean, text, text[], int), public.agent_remove_bet(bigint), public.agent_gut(), public.agent_lock_gut(int, int[]), public.agent_bazi(), public.agent_set_bazi(int[], int[]) from public, anon, authenticated;
grant execute on function public.choose_for_agent(uuid, boolean, boolean, boolean), public.agent_change_method(text, bigint, text), public.agent_bets(),
  public.agent_add_bet(text, int, date, text, boolean, text, text[], int), public.agent_remove_bet(bigint), public.agent_gut(), public.agent_lock_gut(int, int[]), public.agent_bazi(), public.agent_set_bazi(int[], int[]) to authenticated;
notify pgrst, 'reload schema';
