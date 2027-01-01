-- A member's TOTO method can hold its own formula (rules.code, read and worked out by site/formula.js, never run as code) with the words that explain it (rules.about).
-- A mix of the site's ingredients stays as it was. A method with a formula isn't in the top 3, because past winning numbers can be written into it.

create function public.formula_ok(r jsonb) returns boolean language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(r->'code') is distinct from 'string' or jsonb_typeof(r->'about') is distinct from 'string' or length(r->>'code') not between 10 and 6000 or length(r->>'about') > 1500 then return false; end if;
  if r->'weights' is distinct from '{}'::jsonb or r->'own' is distinct from '[]'::jsonb then return false; end if;
  return public.rules_ok((r - 'code' - 'about') || '{"weights": {"hot_all": 1}}');                   -- the avoid list, bet type, balance and check, by the same rules as any method
end $$;
create function public.uses_bazi(r jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(r->'weights' ?| array['my_bazi','bazi_bridge','bazi_season','bazi_medicine','bazi_follow'], false) or coalesce(r->>'code', '') ~ '[''"](my_bazi|bazi_\w+)[''"]'
$$;
revoke execute on function public.formula_ok(jsonb), public.uses_bazi(jsonb) from public, anon, authenticated;
grant execute on function public.formula_ok(jsonb), public.uses_bazi(jsonb) to service_role;

-- Every function that asks whether a method uses the 八字 now looks into its formula too, and the check of a method's settings accepts a formula.
do $$
declare f oid; was text; now_ text; n int := 0;
begin
  for f in select oid from pg_proc where pronamespace = 'public'::regnamespace and proname <> 'uses_bazi' and prosrc like '%->''weights'' ?| array[''my_bazi''%' order by oid loop
    was := pg_get_functiondef(f);
    now_ := regexp_replace(was, '([a-z_.]*rules)->''weights'' \?\| array\[''my_bazi''[^]]*\]', 'public.uses_bazi(\1)', 'g');
    if now_ = was or now_ like '%?| array[''my_bazi''%' then raise exception 'not changed: %', f::regprocedure; end if;
    execute now_; n := n + 1;
  end loop;
  if n < 2 then raise exception 'only % functions changed', n; end if;
  was := pg_get_functiondef('public.rules_ok(jsonb)'::regprocedure);
  now_ := replace(was, 'is distinct from ''object'' then return false; end if;' || chr(10) || '  if (select array_agg', 'is distinct from ''object'' then return false; end if;' || chr(10) || '  if r ? ''code'' then return public.formula_ok(r); end if;' || chr(10) || '  if (select array_agg');
  if now_ = was then raise exception 'rules_ok was not changed'; end if;
  execute now_;
end $$;

-- The bar for a formula is out of reach, so it never enters the top 3.
create or replace function public.past_results() returns table (user_id uuid, side text, id bigint, game text, draws int, wins int, luck numeric, beats numeric, bar numeric, tested_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, m.side, m.id, g.key, (g.value->>'draws')::int, (g.value->>'wins')::int, (g.value->>'luck')::numeric, (g.value->>'beats')::numeric,
    case when m.rules ? 'code' then 'Infinity'::numeric else coalesce((select b.beats from public.past_bars b where b.game = g.key and b.bet = m.rules->>'bet'), (select b.beats from public.past_bars b where b.game = g.key and b.bet = '6')) end, m.tested_at
  from (select x.user_id, 'toto' as side, x.id, x.rules, x.past, x.tested_at from public.methods x where x.retired_at is null and x.past is not null
    union all select x.user_id, '4d', x.id, x.rules, x.past, x.tested_at from public.methods_4d x where x.retired_at is null and x.past is not null) m cross join lateral jsonb_each(m.past) g
$$;

-- Counts one formula written by the AI; returns how many the member has left today, -1 if a limit is reached, -2 without a username. Like use_chat, with its own count.
alter table public.chat_use add column formulas int not null default 0;
create function public.use_formula(p_user uuid, p_each int, p_all int) returns int
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Singapore')::date; n int;
begin
  perform pg_advisory_xact_lock(4247);
  if not exists (select 1 from public.profiles where id = p_user) then return -2; end if;
  if (select coalesce(sum(formulas), 0) from public.chat_use where day = d) >= p_all then return -1; end if;
  insert into public.chat_use as c (user_id, day, messages, formulas) values (p_user, d, 0, 1) on conflict (user_id, day) do update set formulas = c.formulas + 1 where c.formulas < p_each returning formulas into n;
  return case when n is null then -1 else p_each - n end;
end $$;
revoke execute on function public.use_formula(uuid, int, int) from public, anon, authenticated;
grant execute on function public.use_formula(uuid, int, int) to service_role;
