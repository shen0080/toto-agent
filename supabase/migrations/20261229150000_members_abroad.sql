-- Members' methods on games outside Singapore, starting with the six Malaysian ones. The methods stay where they are: a TOTO method also plays every
-- other country's Toto games and a 4D method every 4D game. Only the numbers and scores are kept apart here, by game, because each has its own currency.
-- game is the id in site/games.js. Another country needs no change here. Written by malaysia/members.py; nothing here touches the Singapore scores.

create table public.tickets_abroad (
  method_id bigint not null references public.methods on delete cascade,
  game text not null check (game ~ '^[a-z0-9]{2,20}$'),
  draw int not null,                                  -- the date as a number, 20261230
  date date not null,
  numbers int[] not null check (cardinality(numbers) between 6 and 12),
  cost numeric not null check (cost > 0),             -- in the game's own currency, simulated
  closes_at timestamptz not null,
  locked_at timestamptz not null default now(),
  matches int,                                        -- these two stay null until scored, and for good if saved too late
  prize numeric check (prize >= 0),
  primary key (method_id, game, draw)
);
create index tickets_abroad_draw on public.tickets_abroad (game, draw);

create table public.tickets_4d_abroad (
  method_id bigint not null references public.methods_4d on delete cascade,
  game text not null check (game ~ '^[a-z0-9]{2,20}$'),
  draw int not null,
  date date not null,
  number text not null check (number ~ '^[0-9]{4}$'),
  bet text not null check (bet in ('big', 'small', 'ibet', 'system')),
  cost numeric not null check (cost > 0),
  closes_at timestamptz not null,
  locked_at timestamptz not null default now(),
  hits int,
  prize numeric check (prize >= 0),
  primary key (method_id, game, draw)
);
create index tickets_4d_abroad_draw on public.tickets_4d_abroad (game, draw);

-- ---------- the ranking of one game: the same rule as top_members ----------
create function public.top_members_abroad(p_game text) returns table (display_name text, method text, bet int, draws int, wins int, staked numeric, won numeric, net numeric)
language sql stable security definer set search_path = '' as $$
  with s as (
    select m.id, m.user_id, m.name, (m.rules->>'bet')::int as bet, count(*)::int as draws,
      (count(*) filter (where t.prize > 0))::int as wins, sum(t.cost) as staked, sum(t.prize) as won
    from public.methods m join public.tickets_abroad t on t.method_id = m.id
    where t.game = p_game and m.retired_at is null and t.prize is not null group by m.id
  ),
  ranked as (select s.*, (s.won - s.staked) / s.staked as rank_by from s where s.draws >= 5 and s.wins >= 1),
  best as (select distinct on (user_id) * from ranked order by user_id, rank_by desc, draws desc, id)
  select f.display_name, b.name, b.bet, b.draws, b.wins, b.staked, b.won, b.won - b.staked
  from best b join public.profiles f on f.id = b.user_id where not f.hidden
  order by b.rank_by desc, b.draws desc, b.id limit 3
$$;

create function public.top_members_4d_abroad(p_game text) returns table (display_name text, method text, bet text, draws int, wins int, staked numeric, won numeric, net numeric)
language sql stable security definer set search_path = '' as $$
  with s as (
    select m.id, m.user_id, m.name, m.rules->>'bet' as bet, count(*)::int as draws,
      (count(*) filter (where t.prize > 0))::int as wins, sum(t.cost) as staked, sum(t.prize) as won
    from public.methods_4d m join public.tickets_4d_abroad t on t.method_id = m.id
    where t.game = p_game and m.retired_at is null and t.prize is not null group by m.id
  ),
  ranked as (select s.*, (s.won - s.staked) / s.staked as rank_by from s where s.draws >= 5 and s.wins >= 1),
  best as (select distinct on (user_id) * from ranked order by user_id, rank_by desc, draws desc, id)
  select f.display_name, b.name, b.bet, b.draws, b.wins, b.staked, b.won, b.won - b.staked
  from best b join public.profiles f on f.id = b.user_id where not f.hidden
  order by b.rank_by desc, b.draws desc, b.id limit 3
$$;

-- ---------- only for the after-draw job, with the secret key ----------
create function public.score_draw_abroad(p_game text, p_draw int, p_results jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.tickets_abroad t set matches = r.matches, prize = r.prize
  from jsonb_to_recordset(p_results) as r(method_id bigint, matches int, prize numeric)
  where t.method_id = r.method_id and t.game = p_game and t.draw = p_draw and t.prize is null and r.prize is not null and t.locked_at < t.closes_at;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.score_draw_4d_abroad(p_game text, p_draw int, p_results jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.tickets_4d_abroad t set hits = r.hits, prize = r.prize
  from jsonb_to_recordset(p_results) as r(method_id bigint, hits int, prize numeric)
  where t.method_id = r.method_id and t.game = p_game and t.draw = p_draw and t.prize is null and r.prize is not null and t.locked_at < t.closes_at;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- permissions ----------
alter table public.tickets_abroad enable row level security;
alter table public.tickets_4d_abroad enable row level security;
create policy own on public.tickets_abroad for select to authenticated using (method_id in (select id from public.methods where user_id = (select auth.uid())));
create policy own on public.tickets_4d_abroad for select to authenticated using (method_id in (select id from public.methods_4d where user_id = (select auth.uid())));
create policy not_agents on public.tickets_abroad as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()));      -- a member's AI agent can't read them
create policy not_agents on public.tickets_4d_abroad as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()));
revoke all on public.tickets_abroad, public.tickets_4d_abroad from public, anon, authenticated;
grant select on public.tickets_abroad, public.tickets_4d_abroad to authenticated;
grant all on public.tickets_abroad, public.tickets_4d_abroad to service_role;
revoke execute on function public.top_members_abroad(text), public.top_members_4d_abroad(text), public.score_draw_abroad(text, int, jsonb), public.score_draw_4d_abroad(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.top_members_abroad(text), public.top_members_4d_abroad(text) to anon, authenticated, service_role;
grant execute on function public.score_draw_abroad(text, int, jsonb), public.score_draw_4d_abroad(text, int, jsonb) to service_role;
