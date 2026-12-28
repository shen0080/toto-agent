-- Members' 4D methods. The same rules as the TOTO ones in the first migration, in tables of their own, so neither side can touch the other's scores.
-- A member has one account and one saved 八字 for both, and up to 3 methods on each side.

create table public.methods_4d (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  name text not null,
  rules jsonb not null,
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  replay_wins int,                                    -- past draws won with this bet type, and what luck gives on average; shown, never ranked
  replay_luck numeric
);
create index methods_4d_user on public.methods_4d (user_id);

create table public.tickets_4d (
  method_id bigint not null references public.methods_4d on delete cascade,
  draw int not null,
  date date not null,
  number text not null check (number ~ '^[0-9]{4}$'),
  bet text not null check (bet in ('big', 'small', 'ibet', 'system')),
  cost numeric not null check (cost > 0),             -- S$, simulated: nobody places a real bet here
  locked_at timestamptz not null default now(),
  hits int,                                           -- winning numbers it matched; these two stay null until scored, and for good if saved too late
  prize numeric check (prize >= 0),
  primary key (method_id, draw)
);
create index tickets_4d_draw on public.tickets_4d (draw);

-- {"weights": {"moon_phase": 3}, "own": "8__8", "avoid": "4", "bet": "big"}; see fourd/member_methods.py. Never text or code that gets run.
create function public.rules_ok_4d(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; c text;
  known text[] := array['hot_digits','hot_last_50','cold_last_50','recent_weighted','follows_last_draw','common_pairs','hot_number','overdue_number','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','my_bazi'];
begin
  if jsonb_typeof(r) is distinct from 'object' then return false; end if;
  if (select array_agg(x order by x) from jsonb_object_keys(r) x) is distinct from array['avoid','bet','own','weights'] then return false; end if;
  if jsonb_typeof(r->'weights') <> 'object' or jsonb_typeof(r->'own') <> 'string' or jsonb_typeof(r->'avoid') <> 'string' or jsonb_typeof(r->'bet') <> 'string' then return false; end if;
  for k, v in select * from jsonb_each(r->'weights') loop
    if k <> all (known) or v::text !~ '^[1-5]$' then return false; end if;
  end loop;
  if r->>'own' !~ '^[0-9_]{4}$' or r->>'avoid' !~ '^0?1?2?3?4?5?6?7?8?9?$' or char_length(r->>'avoid') > 5 then return false; end if;
  foreach c in array regexp_split_to_array(r->>'avoid', '') loop
    if c <> '' and strpos(r->>'own', c) > 0 then return false; end if;
  end loop;
  if r->>'bet' not in ('big', 'small', 'ibet', 'system') then return false; end if;
  return r->'weights' <> '{}'::jsonb or r->>'own' !~ '_';                -- something has to decide every place
end $$;
alter table public.methods_4d add constraint methods_4d_rules check (public.rules_ok_4d(rules));
create trigger needs_bazi before insert on public.methods_4d for each row execute function public.needs_bazi();

-- ---------- what a signed-in member can do ----------
create function public.add_method_4d(p_name text, p_rules jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i bigint; n text;
begin
  perform 1 from public.profiles where id = me for update;            -- one at a time, so the limit can't be raced
  if not found then raise exception 'Please choose a display name first.'; end if;
  n := public.clean_name(p_name, 3, 40);
  if not coalesce(public.rules_ok_4d(p_rules), false) then raise exception 'This method has a setting we don''t recognise.'; end if;
  if (select count(*) from public.methods_4d where user_id = me and retired_at is null) >= 3 then raise exception 'You already have 3 methods. Retire one first.'; end if;
  if (select count(*) from public.methods_4d where user_id = me and created_at > now() - interval '7 days') >= 10 then raise exception 'That''s 10 new methods this week. Please try again later.'; end if;
  insert into public.methods_4d (user_id, name, rules) values (me, n, p_rules) returning id into i;
  return i;
end $$;

create function public.rename_method_4d(p_id bigint, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.methods_4d set name = public.clean_name(p_name, 3, 40) where id = p_id and user_id = auth.uid() and retired_at is null;
  if not found then raise exception 'Method not found.'; end if;
end $$;

create function public.retire_method_4d(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.methods_4d set retired_at = now() where id = p_id and user_id = auth.uid() and retired_at is null;
  if not found then raise exception 'Method not found.'; end if;
end $$;

-- As before, and a change of pillars now also retires the 4D methods that use them.
create or replace function public.set_bazi(p_pillars int[], p_luck int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); old public.profiles;
begin
  if not coalesce(public.bazi_ok(p_pillars, p_luck), false) then raise exception 'These pillars aren''t valid.'; end if;
  select * into old from public.profiles where id = me for update;
  if not found then raise exception 'Please choose a display name first.'; end if;
  if old.bazi is not distinct from p_pillars and old.luck is not distinct from p_luck then return; end if;
  update public.profiles set bazi = p_pillars, luck = p_luck where id = me;
  update public.methods set retired_at = now() where user_id = me and retired_at is null and rules->'weights' ? 'my_bazi';
  update public.methods_4d set retired_at = now() where user_id = me and retired_at is null and rules->'weights' ? 'my_bazi';
end $$;

-- ---------- the ranking: the same rule as top_members ----------
create function public.top_members_4d() returns table (display_name text, method text, bet text, draws int, wins int, staked numeric, won numeric, net numeric)
language sql stable security definer set search_path = '' as $$
  with s as (
    select m.id, m.user_id, m.name, m.rules->>'bet' as bet, count(*)::int as draws,
      (count(*) filter (where t.prize > 0))::int as wins, sum(t.cost) as staked, sum(t.prize) as won
    from public.methods_4d m join public.tickets_4d t on t.method_id = m.id
    where m.retired_at is null and t.prize is not null group by m.id
  ),
  ranked as (select s.*, (s.won - s.staked) / s.staked as rank_by from s where s.draws >= 5 and s.wins >= 1),
  best as (select distinct on (user_id) * from ranked order by user_id, rank_by desc, draws desc, id)
  select f.display_name, b.name, b.bet, b.draws, b.wins, b.staked, b.won, b.won - b.staked
  from best b join public.profiles f on f.id = b.user_id where not f.hidden
  order by b.rank_by desc, b.draws desc, b.id limit 3
$$;

-- ---------- only for the after-draw job, with the secret key ----------
-- p_results is [{"method_id": 1, "hits": 1, "prize": 60}, ...], worked out by fourd/members.py.
create function public.score_draw_4d(p_draw int, p_results jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.tickets_4d t set hits = r.hits, prize = r.prize
  from jsonb_to_recordset(p_results) as r(method_id bigint, hits int, prize numeric)
  where t.method_id = r.method_id and t.draw = p_draw and t.prize is null and r.prize is not null
    and t.locked_at < (t.date + time '18:30') at time zone 'Asia/Singapore';
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- permissions ----------
alter table public.methods_4d enable row level security;
alter table public.tickets_4d enable row level security;
create policy own on public.methods_4d for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.tickets_4d for select to authenticated using (method_id in (select id from public.methods_4d where user_id = (select auth.uid())));
revoke all on public.methods_4d, public.tickets_4d from public, anon, authenticated;
grant select on public.methods_4d, public.tickets_4d to authenticated;
grant all on public.methods_4d, public.tickets_4d to service_role;

revoke execute on function public.rules_ok_4d(jsonb), public.add_method_4d(text, jsonb), public.rename_method_4d(bigint, text), public.retire_method_4d(bigint),
  public.top_members_4d(), public.score_draw_4d(int, jsonb) from public, anon, authenticated;
grant execute on function public.top_members_4d() to anon, authenticated;
grant execute on function public.add_method_4d(text, jsonb), public.rename_method_4d(bigint, text), public.retire_method_4d(bigint) to authenticated;
grant execute on function public.top_members_4d(), public.score_draw_4d(int, jsonb), public.rules_ok_4d(jsonb) to service_role;
