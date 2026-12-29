-- Members' own record of the bets they placed, for the page tracker.html. Private: nobody else sees it, and nothing here is ranked.
-- The site never places a bet. Prizes aren't stored: site/prizes.js works them out in the browser from site/results.json.

create table public.bets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  game text not null,                                 -- 'toto' or '4d'. A new game needs only a new part in bet_cost
  draw int not null check (draw between 1 and 99999),
  date date not null,
  method text not null check (method ~ '^(own|quick|dream|mine:[0-9]{1,15}|site:[a-z0-9_]{1,40})$'),       -- mine: one of the member's methods; site: one of the agent's
  method_name text,                                   -- what the member's method was called then, so the record outlives it
  changed boolean not null default false,             -- the member changed the numbers the method gave
  bet text not null,                                  -- toto: '6' to '12' or 'roll'; 4d: 'big', 'small', 'ibet' or 'system'
  numbers text[] not null,                            -- toto: {'3','17',...}; 4d: {'0361'}
  units int not null check (units between 1 and 1000),
  cost numeric not null check (cost > 0),             -- S$ for all units
  created_at timestamptz not null default now()
);
create index bets_user on public.bets (user_id, id);

-- What one unit costs in S$, or null if the numbers don't fit the bet. The same amounts as agent/money_score.py and fourd/bets.py.
create function public.bet_cost(p_game text, p_bet text, p_numbers text[]) returns numeric
language plpgsql immutable set search_path = '' as $$
declare n int := cardinality(p_numbers); want int; f int; k int;
begin
  if p_numbers is null or array_ndims(p_numbers) is distinct from 1 or array_position(p_numbers, null) is not null then return null; end if;
  if p_game = 'toto' then
    want := case when p_bet = 'roll' then 5 when p_bet in ('6', '7', '8', '9', '10', '11', '12') then p_bet::int end;
    if want is null or n <> want or (select count(distinct x) <> n or bool_or(x !~ '^([1-9]|[1-4][0-9])$') from unnest(p_numbers) x) then return null; end if;
    if p_bet = 'roll' then return 44; end if;
    return (array[1, 7, 28, 84, 210, 462, 924])[n - 5];
  elsif p_game = '4d' then
    if n <> 1 or p_numbers[1] !~ '^[0-9]{4}$' then return null; end if;
    if p_bet in ('big', 'small', 'ibet') then return 1; end if;
    if p_bet is distinct from 'system' then return null; end if;
    f := 24;                                            -- orders of the four digits
    for k in select count(*) from regexp_split_to_table(p_numbers[1], '') d group by d loop f := f / (array[1, 2, 6, 24])[k]; end loop;
    return f;
  end if;
  return null;
end $$;

create function public.add_bet(p_game text, p_draw int, p_date date, p_method text, p_changed boolean, p_bet text, p_numbers text[], p_units int) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); one numeric; called text; m bigint; i bigint; today date := (now() at time zone 'Asia/Singapore')::date;
begin
  if me is null then raise exception 'Please sign in.'; end if;
  perform 1 from public.profiles where id = me for update;            -- one at a time, so the limits can't be raced
  if not found then raise exception 'Please choose a display name first.'; end if;
  one := public.bet_cost(p_game, p_bet, p_numbers);
  if one is null then raise exception 'These numbers don''t fit this bet type.'; end if;
  if p_units is null or p_units not between 1 and 1000 then raise exception 'Use a whole number from 1 to 1,000.'; end if;
  if p_draw is null or p_draw not between 1 and 99999 or p_date is null or p_date not between today - 400 and today + 30 then raise exception 'We can''t record a bet for this draw.'; end if;
  if p_method ~ '^mine:[0-9]{1,15}$' then
    m := substr(p_method, 6)::bigint;
    if p_game = 'toto' then select name into called from public.methods where id = m and user_id = me;
    else select name into called from public.methods_4d where id = m and user_id = me; end if;
    if called is null then raise exception 'Method not found.'; end if;
  elsif p_method is null or p_method !~ '^(own|quick|dream|site:[a-z0-9_]{1,40})$' then raise exception 'Method not found.';
  end if;
  if (select count(*) from public.bets where user_id = me and created_at > now() - interval '1 day') >= 200 then raise exception 'That''s 200 bets in a day. Please try again later.'; end if;
  if (select count(*) from public.bets where user_id = me) >= 5000 then raise exception 'You''ve reached 5,000 bets, the most we can keep.'; end if;
  insert into public.bets (user_id, game, draw, date, method, method_name, changed, bet, numbers, units, cost)
  values (me, p_game, p_draw, p_date, p_method, called, coalesce(p_changed, false), p_bet,
    case when p_game = 'toto' then (select array_agg(x order by x::int) from unnest(p_numbers) x) else p_numbers end, p_units, one * p_units) returning id into i;
  return i;
end $$;

create function public.remove_bet(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.bets where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Bet not found.'; end if;
end $$;

alter table public.bets enable row level security;
create policy own on public.bets for select to authenticated using (user_id = (select auth.uid()));
create policy not_agents on public.bets as restrictive to authenticated using (not (select public.from_agent())) with check (not (select public.from_agent()));      -- a member's AI agent can't read it
revoke all on public.bets from public, anon, authenticated;
grant select on public.bets to authenticated;
grant all on public.bets to service_role;
revoke execute on function public.bet_cost(text, text, text[]), public.add_bet(text, int, date, text, boolean, text, text[], int), public.remove_bet(bigint) from public, anon, authenticated;
grant execute on function public.add_bet(text, int, date, text, boolean, text, text[], int), public.remove_bet(bigint) to authenticated;
