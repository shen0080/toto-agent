-- The bet tracker learns the Malaysian games: magnum, sportstoto and damacai (4D), star, power and supreme (Toto 6/50, 6/55 and 6/58).
-- Their cost is in ringgit (RM). A game has one currency, and the page never adds the two together. A Malaysian draw's number is its date, 20261230.
alter table public.bets drop constraint bets_draw_check;
alter table public.bets add constraint bets_draw_check check (draw between 1 and 99999 or draw between 20250101 and 21001231);

-- What one unit costs in the game's own currency, or null if the numbers don't fit the bet. The same amounts as agent/money_score.py, fourd/bets.py and malaysia/games.py.
create or replace function public.bet_cost(p_game text, p_bet text, p_numbers text[]) returns numeric
language plpgsql immutable set search_path = '' as $$
declare n int := cardinality(p_numbers); want int; f int; k int; balls int := case p_game when 'toto' then 49 when 'star' then 50 when 'power' then 55 when 'supreme' then 58 end;
begin
  if p_numbers is null or array_ndims(p_numbers) is distinct from 1 or array_position(p_numbers, null) is not null then return null; end if;
  if balls is not null then
    want := case when p_bet = 'roll' and p_game = 'toto' then 5 when p_bet in ('6', '7', '8', '9', '10', '11', '12') then p_bet::int end;
    if want is null or n <> want or (select count(distinct x) <> n or bool_or(x !~ '^[1-9][0-9]?$') from unnest(p_numbers) x) then return null; end if;
    if (select max(x::int) from unnest(p_numbers) x) > balls then return null; end if;
    if p_bet = 'roll' then return 44; end if;
    return (array[1, 7, 28, 84, 210, 462, 924])[n - 5] * case p_game when 'supreme' then 2 else 1 end;
  elsif p_game in ('4d', 'magnum', 'sportstoto', 'damacai') then
    if n <> 1 or p_numbers[1] !~ '^[0-9]{4}$' then return null; end if;
    if p_bet in ('big', 'small', 'ibet') then return 1; end if;
    if p_bet is distinct from 'system' then return null; end if;
    f := 24;                                            -- orders of the four digits
    for k in select count(*) from regexp_split_to_table(p_numbers[1], '') d group by d loop f := f / (array[1, 2, 6, 24])[k]; end loop;
    return f;
  end if;
  return null;
end $$;

create or replace function public.add_bet(p_game text, p_draw int, p_date date, p_method text, p_changed boolean, p_bet text, p_numbers text[], p_units int) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); one numeric; called text; m bigint; i bigint; today date := (now() at time zone 'Asia/Singapore')::date;
  toto boolean := p_game in ('toto', 'star', 'power', 'supreme');       -- a member's TOTO methods play all of these, and their 4D methods the rest
begin
  if me is null then raise exception 'Please sign in.'; end if;
  perform 1 from public.profiles where id = me for update;            -- one at a time, so the limits can't be raced
  if not found then raise exception 'Please choose a display name first.'; end if;
  one := public.bet_cost(p_game, p_bet, p_numbers);
  if one is null then raise exception 'These numbers don''t fit this bet type.'; end if;
  if p_units is null or p_units not between 1 and 1000 then raise exception 'Use a whole number from 1 to 1,000.'; end if;
  if p_draw is null or p_date is null or p_date not between today - 400 and today + 30
    or (case when p_game in ('toto', '4d') then p_draw not between 1 and 99999 else p_draw <> to_char(p_date, 'YYYYMMDD')::int end) then raise exception 'We can''t record a bet for this draw.'; end if;
  if p_method ~ '^mine:[0-9]{1,15}$' then
    m := substr(p_method, 6)::bigint;
    if toto then select name into called from public.methods where id = m and user_id = me;
    else select name into called from public.methods_4d where id = m and user_id = me; end if;
    if called is null then raise exception 'Method not found.'; end if;
  elsif p_method is null or p_method !~ '^(own|quick|dream|site:[a-z0-9_]{1,40})$' then raise exception 'Method not found.';
  end if;
  if (select count(*) from public.bets where user_id = me and created_at > now() - interval '1 day') >= 200 then raise exception 'That''s 200 bets in a day. Please try again later.'; end if;
  if (select count(*) from public.bets where user_id = me) >= 5000 then raise exception 'You''ve reached 5,000 bets, the most we can keep.'; end if;
  insert into public.bets (user_id, game, draw, date, method, method_name, changed, bet, numbers, units, cost)
  values (me, p_game, p_draw, p_date, p_method, called, coalesce(p_changed, false), p_bet,
    case when toto then (select array_agg(x order by x::int) from unnest(p_numbers) x) else p_numbers end, p_units, one * p_units) returning id into i;
  return i;
end $$;
