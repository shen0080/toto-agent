-- Member accounts, their prediction methods and the top 3 ranking.
-- Browsers can only read their own rows and call the functions granted below. Every change goes through a function
-- that checks it. Tickets and scores are written only by the after-draw job, which uses the project's secret key.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  hidden boolean not null default false,              -- set to true in the dashboard to take someone off the ranking
  created_at timestamptz not null default now()
);
create unique index profiles_name on public.profiles (lower(display_name));

create table public.methods (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  name text not null,
  rules jsonb not null,
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  replay_wins int                                     -- past test draws with 3 or more matches; shown, never ranked
);
create index methods_user on public.methods (user_id);

create table public.tickets (
  method_id bigint not null references public.methods on delete cascade,
  draw int not null,
  date date not null,
  numbers int[] not null check (cardinality(numbers) between 6 and 12),   -- 6 is an ordinary bet, 7 to 12 a System bet
  cost numeric not null check (cost > 0),             -- S$, simulated: nobody places a real bet here
  locked_at timestamptz not null default now(),
  matches int,                                        -- these two stay null until scored, and for good if saved too late
  prize numeric check (prize >= 0),
  primary key (method_id, draw)
);
create index tickets_draw on public.tickets (draw);

create table public.chat_use (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  messages int not null,
  primary key (user_id, day)
);

-- ---------- checks ----------
create function public.clean_name(p text, p_min int, p_max int) returns text
language plpgsql immutable set search_path = '' as $$
declare t text := regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g');
begin
  if char_length(t) < p_min or char_length(t) > p_max then raise exception 'Use % to % characters.', p_min, p_max; end if;
  if t ~ '[@/\\<>[:cntrl:]\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]' or t ~* '(https?:|www\.|\.(com|net|org|sg|io|xyz)\y)' then
    raise exception 'Names can''t contain links, email addresses or special symbols.';
  end if;
  return t;
end $$;

create function public.numbers_ok(j jsonb, p_max int) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(j) is distinct from 'array' then return false; end if;
  if jsonb_array_length(j) > p_max then return false; end if;
  if exists (select 1 from jsonb_array_elements(j) e where jsonb_typeof(e) <> 'number' or e::text !~ '^([1-9]|[1-4][0-9])$') then return false; end if;
  return (select count(distinct e::text) = count(*) from jsonb_array_elements(j) e);
end $$;

-- A method is a small set of settings, never text or code that gets run.
create function public.rules_ok(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
  known text[] := array['hot_all','hot_last_50','cold_last_50','overdue','recent_weighted','follows_last_draw','common_pairs','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','sunspots','solar_radio_flux','magnetic_storms'];
begin
  if jsonb_typeof(r) is distinct from 'object' then return false; end if;
  if (select array_agg(x order by x) from jsonb_object_keys(r) x) is distinct from array['avoid','bet','check','mix','own','weights'] then return false; end if;
  if jsonb_typeof(r->'weights') is distinct from 'object' then return false; end if;
  for k, v in select * from jsonb_each(r->'weights') loop
    if k <> all (known) or v::text !~ '^[1-5]$' then return false; end if;
  end loop;
  if not public.numbers_ok(r->'own', 6) or not public.numbers_ok(r->'avoid', 18) then return false; end if;
  if exists (select 1 from jsonb_array_elements(r->'own') a join jsonb_array_elements(r->'avoid') b on a = b) then return false; end if;
  if r->>'bet' is null or r->>'bet' not in ('6', '7', '8', '9', '10', '11', '12') or jsonb_typeof(r->'bet') <> 'number' then return false; end if;
  if r->>'mix' is null or r->>'mix' not in ('any', 'odd_even', 'low_high') then return false; end if;
  if r->>'check' is null or r->>'check' not in ('none', 'plum_blossom', 'bazi_element') then return false; end if;
  return r->'weights' <> '{}'::jsonb or jsonb_array_length(r->'own') > 0;
end $$;
alter table public.methods add constraint methods_rules check (public.rules_ok(rules));

-- ---------- what a signed-in member can do ----------
create function public.set_profile(p_name text, p_adult boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text;
begin
  if me is null then raise exception 'Please sign in.'; end if;
  if p_adult is not true then raise exception 'You must be 18 or older.'; end if;
  n := public.clean_name(p_name, 2, 24);
  insert into public.profiles (id, display_name) values (me, n) on conflict (id) do update set display_name = excluded.display_name;
exception when unique_violation then raise exception 'That name is taken.';
end $$;

create function public.add_method(p_name text, p_rules jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i bigint; n text;
begin
  perform 1 from public.profiles where id = me for update;            -- one at a time, so the limit can't be raced
  if not found then raise exception 'Please choose a display name first.'; end if;
  n := public.clean_name(p_name, 3, 40);
  if not coalesce(public.rules_ok(p_rules), false) then raise exception 'This method has a setting we don''t recognise.'; end if;
  if (select count(*) from public.methods where user_id = me and retired_at is null) >= 3 then raise exception 'You already have 3 methods. Retire one first.'; end if;
  if (select count(*) from public.methods where user_id = me and created_at > now() - interval '7 days') >= 10 then raise exception 'That''s 10 new methods this week. Please try again later.'; end if;
  insert into public.methods (user_id, name, rules) values (me, n, p_rules) returning id into i;
  return i;
end $$;

create function public.rename_method(p_id bigint, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.methods set name = public.clean_name(p_name, 3, 40) where id = p_id and user_id = auth.uid() and retired_at is null;
  if not found then raise exception 'Method not found.'; end if;
end $$;

create function public.retire_method(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.methods set retired_at = now() where id = p_id and user_id = auth.uid() and retired_at is null;
  if not found then raise exception 'Method not found.'; end if;
end $$;

-- Deletes the account and, through the links between tables, everything stored with it.
create function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- the ranking ----------
-- Net is prize money minus the cost of the bets, all simulated. THE RANKING RULE IS THE ONE LINE MARKED BELOW:
-- each member's best current method, by net money for every dollar staked. It needs 5 scored draws and at least one prize.
create function public.top_members() returns table (display_name text, method text, bet int, draws int, wins int, staked numeric, won numeric, net numeric)
language sql stable security definer set search_path = '' as $$
  with s as (
    select m.id, m.user_id, m.name, (m.rules->>'bet')::int as bet, count(*)::int as draws,
      (count(*) filter (where t.prize > 0))::int as wins, sum(t.cost) as staked, sum(t.prize) as won
    from public.methods m join public.tickets t on t.method_id = m.id
    where m.retired_at is null and t.prize is not null group by m.id
  ),
  ranked as (
    select s.*, (s.won - s.staked) / s.staked as rank_by          -- the ranking rule
    from s where s.draws >= 5 and s.wins >= 1
  ),
  best as (select distinct on (user_id) * from ranked order by user_id, rank_by desc, draws desc, id)
  select f.display_name, b.name, b.bet, b.draws, b.wins, b.staked, b.won, b.won - b.staked
  from best b join public.profiles f on f.id = b.user_id where not f.hidden
  order by b.rank_by desc, b.draws desc, b.id limit 3
$$;

-- ---------- only for the after-draw job and the chat, with the secret key ----------
-- p_results is [{"method_id": 1, "matches": 3, "prize": 10}, ...], worked out by agent/money_score.py.
create function public.score_draw(p_draw int, p_results jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.tickets t set matches = r.matches, prize = r.prize
  from jsonb_to_recordset(p_results) as r(method_id bigint, matches int, prize numeric)
  where t.method_id = r.method_id and t.draw = p_draw and t.prize is null and r.prize is not null
    and t.locked_at < (t.date + time '18:30') at time zone 'Asia/Singapore';
  get diagnostics n = row_count;
  return n;
end $$;

-- Counts one chat message; returns how many the member has left today, or -1 if a limit is reached.
create function public.use_chat(p_user uuid, p_each int, p_all int) returns int
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Singapore')::date; n int;
begin
  perform pg_advisory_xact_lock(4247);
  if not exists (select 1 from public.profiles where id = p_user) then return -2; end if;
  if (select coalesce(sum(messages), 0) from public.chat_use where day = d) >= p_all then return -1; end if;
  insert into public.chat_use as c values (p_user, d, 1) on conflict (user_id, day) do update set messages = c.messages + 1 where c.messages < p_each returning messages into n;
  delete from public.chat_use where day < d - 7;
  return case when n is null then -1 else p_each - n end;
end $$;

-- ---------- permissions ----------
alter table public.profiles enable row level security;
alter table public.methods enable row level security;
alter table public.tickets enable row level security;
alter table public.chat_use enable row level security;
create policy own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own on public.methods for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.tickets for select to authenticated using (method_id in (select id from public.methods where user_id = (select auth.uid())));
revoke all on public.profiles, public.methods, public.tickets, public.chat_use from public, anon, authenticated;
grant select on public.profiles, public.methods, public.tickets to authenticated;
grant all on public.profiles, public.methods, public.tickets, public.chat_use to service_role;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.top_members() to anon, authenticated;
grant execute on function public.set_profile(text, boolean), public.add_method(text, jsonb), public.rename_method(bigint, text), public.retire_method(bigint), public.delete_me() to authenticated;
grant execute on function public.top_members(), public.score_draw(int, jsonb), public.use_chat(uuid, int, int), public.rules_ok(jsonb), public.numbers_ok(jsonb, int) to service_role;
