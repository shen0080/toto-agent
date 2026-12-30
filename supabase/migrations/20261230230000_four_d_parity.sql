-- The 4D side catches up with TOTO: a balance and a divination check for members' methods, more ingredients, and a gut feeling test.
-- mix and check are left out of a method that doesn't use them, so the methods saved before stay as they are.
create or replace function public.rules_ok_4d(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; c text;
  known text[] := array['hot_digits','hot_last_50','cold_last_50','recent_weighted','follows_last_draw','common_pairs','hot_number','overdue_number','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','sunspots','solar_radio_flux','magnetic_storms',
    'ball_diary','parallel_worlds','magic_deck','wind','riemann','children','chord','sandpile','quantum_walk','frozen_magnet','my_bazi'];
begin
  if jsonb_typeof(r) is distinct from 'object' then return false; end if;
  if (select array_agg(x order by x) from jsonb_object_keys(r) x where x not in ('check','mix')) is distinct from array['avoid','bet','own','weights'] then return false; end if;
  if jsonb_typeof(r->'weights') <> 'object' or jsonb_typeof(r->'own') <> 'string' or jsonb_typeof(r->'avoid') <> 'string' or jsonb_typeof(r->'bet') <> 'string' then return false; end if;
  for k, v in select * from jsonb_each(r->'weights') loop
    if k <> all (known) or v::text !~ '^[1-5]$' then return false; end if;
  end loop;
  if r->>'own' !~ '^[0-9_]{4}$' or r->>'avoid' !~ '^0?1?2?3?4?5?6?7?8?9?$' or char_length(r->>'avoid') > 5 then return false; end if;
  foreach c in array regexp_split_to_array(r->>'avoid', '') loop
    if c <> '' and strpos(r->>'own', c) > 0 then return false; end if;
  end loop;
  if r->>'bet' not in ('big', 'small', 'ibet', 'system') then return false; end if;
  if r ? 'mix' and (r->'mix') not in ('"odd_even"'::jsonb, '"low_high"'::jsonb) then return false; end if;
  if r ? 'check' and (r->'check') not in ('"plum_blossom"'::jsonb, '"bazi_element"'::jsonb) then return false; end if;
  return r->'weights' <> '{}'::jsonb or r->>'own' !~ '_';                -- something has to decide every place
end $$;

-- ---------- the 4D gut feeling test ----------
-- Before each Singapore 4D draw a member locks in one number, once. It is scored by how many of its digits are in the right place of the first prize.
-- Luck gives 0.4 a draw. The same rules as the TOTO test in 20261228173000_gut.sql.
create table public.gut_draws_4d (
  draw int primary key,
  date date not null,
  closes_at timestamptz not null,                     -- half an hour before the draw, by the database's own clock
  win text check (win ~ '^[0-9]{4}$'),                -- the first prize
  picks int, matches int, spread numeric              -- set once when scored, so deleting an account later can't change the test
);
create table public.gut_picks_4d (
  user_id uuid not null references public.profiles on delete cascade,
  draw int not null references public.gut_draws_4d,
  number text not null check (number ~ '^[0-9]{4}$'),
  locked_at timestamptz not null default now(),
  matches int,
  primary key (user_id, draw)
);
create index gut_picks_4d_draw on public.gut_picks_4d (draw);

create function public.save_gut_4d(p_draw int, p_number text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); d public.gut_draws_4d;
begin
  if me is null then raise exception 'Please sign in.'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'Please choose a display name first.'; end if;
  if p_number is null or p_number !~ '^[0-9]{4}$' then raise exception 'Choose a number from 0000 to 9999.'; end if;
  select * into d from public.gut_draws_4d where draw = p_draw for share;      -- waits if the job is scoring this draw
  if not found or d.win is not null or clock_timestamp() >= d.closes_at then raise exception 'This draw is closed.'; end if;
  insert into public.gut_picks_4d (user_id, draw, number, locked_at) values (me, p_draw, p_number, clock_timestamp());
exception when unique_violation then raise exception 'Your number for this draw is already locked.';
end $$;

-- What everyone may see: the next draw and the totals of all scored draws. No names and nobody's numbers.
-- luck: what fair draws give on average. spread: the variance of the digits matched under fair draws, which allows for people choosing the same digits.
-- strong: for members with 20 or more scored draws, how many there are, and the best one's draws and matches.
create function public.gut_stats_4d() returns jsonb
language sql stable security definer set search_path = '' as $$
  with done as (select count(*) filter (where picks > 0) as draws, coalesce(sum(picks), 0) as picks, coalesce(sum(matches), 0) as matches, coalesce(sum(spread), 0) as spread from public.gut_draws_4d where win is not null),
  each_one as (select count(*) as draws, sum(matches) as matches from public.gut_picks_4d where matches is not null group by user_id having count(*) >= 20),
  best as (select draws, matches from each_one order by (matches - draws * 0.4) / sqrt(draws) desc limit 1)
  select jsonb_build_object(
    'next', (select jsonb_build_object('draw', d.draw, 'date', d.date, 'closes_at', d.closes_at, 'picks', (select count(*) from public.gut_picks_4d p where p.draw = d.draw)) from public.gut_draws_4d d where d.win is null order by d.draw desc limit 1),
    'draws', done.draws, 'picks', done.picks, 'matches', done.matches, 'spread', done.spread,
    'strong', (select count(*) from each_one), 'best', (select to_jsonb(best) from best))
  from done
$$;

-- ---------- only for the after-draw job, with the secret key ----------
create function public.open_gut_4d(p_draw int, p_date date) returns void
language sql security definer set search_path = '' as $$
  insert into public.gut_draws_4d (draw, date, closes_at) values (p_draw, p_date, (p_date + time '18:00') at time zone 'Asia/Singapore') on conflict do nothing
$$;

create function public.settle_gut_4d(p_draw int, p_win text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform 1 from public.gut_draws_4d where draw = p_draw and win is null and clock_timestamp() >= closes_at for update;
  if not found then return 0; end if;
  if p_win is null or p_win !~ '^[0-9]{4}$' then raise exception 'bad result'; end if;
  update public.gut_picks_4d set matches = (select count(*) from generate_series(1, 4) i where substr(number, i, 1) = substr(p_win, i, 1)) where draw = p_draw;
  get diagnostics n = row_count;
  update public.gut_draws_4d d set win = p_win, picks = n, matches = (select coalesce(sum(p.matches), 0) from public.gut_picks_4d p where p.draw = p_draw),
    -- each place draws one of ten digits: the variance of how many picks have each digit there, added up over the four places
    spread = (select sum(v) from (select var_pop(c) as v from (select i, count(p.user_id) as c from generate_series(1, 4) i cross join generate_series(0, 9) d left join public.gut_picks_4d p on p.draw = p_draw and substr(p.number, i, 1) = d::text group by i, d) q group by i) q)
  where d.draw = p_draw;
  return n;
end $$;

alter table public.gut_draws_4d enable row level security;
alter table public.gut_picks_4d enable row level security;
create policy not_agents on public.gut_draws_4d as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()));
create policy not_agents on public.gut_picks_4d as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()));
create policy own on public.gut_picks_4d for select to authenticated using (user_id = (select auth.uid()));
create policy scored on public.gut_draws_4d for select to authenticated using (true);
revoke all on public.gut_draws_4d, public.gut_picks_4d from public, anon, authenticated;
grant select on public.gut_picks_4d to authenticated;
grant select (draw, date, win) on public.gut_draws_4d to authenticated;
grant all on public.gut_draws_4d, public.gut_picks_4d to service_role;
revoke execute on function public.save_gut_4d(int, text), public.gut_stats_4d(), public.open_gut_4d(int, date), public.settle_gut_4d(int, text) from public, anon, authenticated;
grant execute on function public.gut_stats_4d() to anon, authenticated, service_role;
grant execute on function public.save_gut_4d(int, text) to authenticated;
grant execute on function public.open_gut_4d(int, date), public.settle_gut_4d(int, text) to service_role;
