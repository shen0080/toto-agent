-- The gut feeling test: before each draw a member locks in the six numbers they sense, once. After the draw the picks are compared with luck.
-- Browsers can read only their own picks. Saving goes through save_gut; draws and results are written only by the after-draw job.

create table public.gut_draws (
  draw int primary key,
  date date not null,
  closes_at timestamptz not null,                     -- half an hour before the draw, by the database's own clock
  win int[] check (cardinality(win) = 6),
  picks int, matches int, spread numeric              -- set once when scored, so deleting an account later can't change the test
);
create table public.gut_picks (
  user_id uuid not null references public.profiles on delete cascade,
  draw int not null references public.gut_draws,
  numbers int[] not null,
  locked_at timestamptz not null default now(),
  matches int,
  primary key (user_id, draw)
);
create index gut_picks_draw on public.gut_picks (draw);

create function public.save_gut(p_draw int, p_numbers int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); d public.gut_draws;
begin
  if me is null then raise exception 'Please sign in.'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'Please choose a display name first.'; end if;
  if p_numbers is null or array_ndims(p_numbers) is distinct from 1 or cardinality(p_numbers) <> 6
    or (select count(distinct n) <> 6 or min(n) < 1 or max(n) > 49 from unnest(p_numbers) n) then raise exception 'Choose 6 different numbers from 1 to 49.'; end if;
  select * into d from public.gut_draws where draw = p_draw for share;      -- waits if the job is scoring this draw
  if not found or d.win is not null or clock_timestamp() >= d.closes_at then raise exception 'This draw is closed.'; end if;
  insert into public.gut_picks (user_id, draw, numbers, locked_at) values (me, p_draw, (select array_agg(n order by n) from unnest(p_numbers) n), clock_timestamp());
exception when unique_violation then raise exception 'Your numbers for this draw are already locked.';
end $$;

-- What everyone may see: the next draw and the totals of all scored draws. No names and nobody's numbers.
-- luck: what fair draws give on average. spread: the variance of the matches under fair draws, which allows for people choosing the same numbers.
-- strong: for members with 20 or more scored draws, how many there are, and the best one's draws and matches.
create function public.gut_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  with done as (select count(*) filter (where picks > 0) as draws, coalesce(sum(picks), 0) as picks, coalesce(sum(matches), 0) as matches, coalesce(sum(spread), 0) as spread from public.gut_draws where win is not null),
  each_one as (select count(*) as draws, sum(matches) as matches from public.gut_picks where matches is not null group by user_id having count(*) >= 20),
  best as (select draws, matches from each_one order by (matches - draws * 36 / 49.0) / sqrt(draws) desc limit 1)
  select jsonb_build_object(
    'next', (select jsonb_build_object('draw', d.draw, 'date', d.date, 'closes_at', d.closes_at, 'picks', (select count(*) from public.gut_picks p where p.draw = d.draw)) from public.gut_draws d where d.win is null order by d.draw desc limit 1),
    'draws', done.draws, 'picks', done.picks, 'matches', done.matches, 'spread', done.spread,
    'strong', (select count(*) from each_one), 'best', (select to_jsonb(best) from best))
  from done
$$;

-- ---------- only for the after-draw job, with the secret key ----------
create function public.open_gut(p_draw int, p_date date) returns void
language sql security definer set search_path = '' as $$
  insert into public.gut_draws (draw, date, closes_at) values (p_draw, p_date, (p_date + time '18:00') at time zone 'Asia/Singapore') on conflict do nothing
$$;

create function public.settle_gut(p_draw int, p_win int[]) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform 1 from public.gut_draws where draw = p_draw and win is null and clock_timestamp() >= closes_at for update;
  if not found then return 0; end if;
  if cardinality(p_win) <> 6 or (select count(distinct x) <> 6 or min(x) < 1 or max(x) > 49 from unnest(p_win) x) then raise exception 'bad result'; end if;
  update public.gut_picks set matches = (select count(*) from unnest(numbers) x where x = any (p_win)) where draw = p_draw;
  get diagnostics n = row_count;
  update public.gut_draws d set win = p_win, picks = n, matches = (select coalesce(sum(p.matches), 0) from public.gut_picks p where p.draw = p_draw),
    -- six balls drawn from 49 without putting any back: 6 x (1 - 6/49) x the variance of how many picks hold each ball
    spread = (select 6 * (43 / 49.0) * var_samp(c) from (select count(p.user_id) as c from generate_series(1, 49) b left join public.gut_picks p on p.draw = p_draw and b = any (p.numbers) group by b) q)
  where d.draw = p_draw;
  return n;
end $$;

alter table public.gut_draws enable row level security;
alter table public.gut_picks enable row level security;
create policy own on public.gut_picks for select to authenticated using (user_id = (select auth.uid()));
create policy scored on public.gut_draws for select to authenticated using (true);
revoke all on public.gut_draws, public.gut_picks from public, anon, authenticated;
grant select on public.gut_picks to authenticated;
grant select (draw, date, win) on public.gut_draws to authenticated;
grant all on public.gut_draws, public.gut_picks to service_role;
revoke execute on function public.save_gut(int, int[]), public.gut_stats(), public.open_gut(int, date), public.settle_gut(int, int[]) from public, anon, authenticated;
grant execute on function public.gut_stats() to anon, authenticated, service_role;
grant execute on function public.save_gut(int, int[]) to authenticated;
grant execute on function public.open_gut(int, date), public.settle_gut(int, int[]) to service_role;
