-- Members' own AI agents (supabase/functions/mcp, address /member). An agent's token comes from Supabase's OAuth server and carries a client_id.
-- Without the locks below it could do everything its member can. With them it can call two functions, agent_methods and agent_save_method.
-- Must be applied before the OAuth server is switched on. tests/agents.sql and tests/agent_login_test.ts try to get past the locks.

create function public.from_agent() returns boolean language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ? 'client_id', false)
$$;

-- Lock 1. The API runs this before every request. It refuses an agent anything that isn't on this list, functions and tables added later included.
create function public.agent_gate() returns void language plpgsql stable set search_path = '' as $$
begin
  if public.from_agent() and coalesce(current_setting('request.path', true), '') not in ('/rpc/agent_methods', '/rpc/agent_save_method') then
    raise insufficient_privilege using message = 'Connected agents can''t do this.';
  end if;
end $$;

-- Lock 2. If lock 1 were ever switched off, an agent still couldn't read a table directly, or change or delete a profile, which holds the 八字.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create policy not_agents on public.%I as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()))', t);
  end loop;
end $$;
create function public.not_agents() returns trigger language plpgsql set search_path = '' as $$
begin
  if public.from_agent() then raise insufficient_privilege using message = 'Connected agents can''t do this.'; end if;
  return case tg_op when 'DELETE' then old else new end;
end $$;
create trigger not_agents before insert or update or delete on public.profiles for each row execute function public.not_agents();

-- The member behind an agent's request. Pressing Disconnect deletes the agent's session, so it stops at once and not when its token runs out.
create function public.agent_member() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare c jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if not public.from_agent() or not exists (select 1 from auth.sessions where id = (c->>'session_id')::uuid and user_id = auth.uid() and oauth_client_id = (c->>'client_id')::uuid) then
    raise insufficient_privilege using message = 'This agent is disconnected. Connect it again to log in.';
  end if;
  return auth.uid();
end $$;

-- The member's current methods with their record. The numbers of a method that uses the 八字 are left out, because they could hint at it.
create function public.agent_methods(p_game text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.agent_member(); r jsonb;
begin
  if p_game = 'toto' then
    select jsonb_agg(jsonb_build_object('name', m.name, 'rules', m.rules, 'uses_bazi', m.rules->'weights' ? 'my_bazi', 'draws', s.draws, 'wins', s.wins, 'net', s.net,
      'last', case when m.rules->'weights' ? 'my_bazi' then null else s.last end) order by m.id) into r
    from public.methods m cross join lateral (
      select count(t.prize)::int as draws, (count(*) filter (where t.prize > 0))::int as wins, coalesce(sum(t.prize - t.cost), 0) as net,
        (jsonb_agg(jsonb_build_object('draw', t.draw, 'date', t.date, 'numbers', t.numbers, 'prize', t.prize) order by t.draw desc))->0 as last
      from public.tickets t where t.method_id = m.id) s
    where m.user_id = me and m.retired_at is null;
  elsif p_game = '4d' then
    select jsonb_agg(jsonb_build_object('name', m.name, 'rules', m.rules, 'uses_bazi', m.rules->'weights' ? 'my_bazi', 'draws', s.draws, 'wins', s.wins, 'net', s.net,
      'last', case when m.rules->'weights' ? 'my_bazi' then null else s.last end) order by m.id) into r
    from public.methods_4d m cross join lateral (
      select count(t.prize)::int as draws, (count(*) filter (where t.prize > 0))::int as wins, coalesce(sum(t.prize - t.cost), 0) as net,
        (jsonb_agg(jsonb_build_object('draw', t.draw, 'date', t.date, 'numbers', t.number, 'prize', t.prize) order by t.draw desc))->0 as last
      from public.tickets_4d t where t.method_id = m.id) s
    where m.user_id = me and m.retired_at is null;
  else raise exception 'The game is toto or 4d.'; end if;
  return coalesce(r, '[]');
end $$;

-- Saves a method under the same checks and limits as the site: 3 at a time and 10 a week for each game.
create function public.agent_save_method(p_game text, p_name text, p_rules jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.agent_member();
  if p_rules->'weights' ? 'my_bazi' then raise exception 'A method that uses the 八字 can only be made on the site.'; end if;
  if p_game = 'toto' then perform public.add_method(p_name, p_rules);
  elsif p_game = '4d' then perform public.add_method_4d(p_name, p_rules);
  else raise exception 'The game is toto or 4d.'; end if;
end $$;

revoke execute on function public.from_agent(), public.agent_gate(), public.not_agents(), public.agent_member(), public.agent_methods(text), public.agent_save_method(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.from_agent(), public.agent_gate() to anon, authenticated, service_role;
grant execute on function public.agent_methods(text), public.agent_save_method(text, text, jsonb) to authenticated;

alter role authenticator set pgrst.db_pre_request = 'public.agent_gate';
notify pgrst, 'reload config';
