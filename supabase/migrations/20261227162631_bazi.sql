-- A member's own 八字. The birth date and time are turned into pillars in the browser and never reach the database.
-- bazi: year, month, day and, if known, hour, each a number from 0 (甲子) to 59 (癸亥).
-- luck: for the ten-year pillars (大运), {1 or -1, first month as YYYYMM}, or null if the member leaves them out.
-- They can still point to a birth date, so only the member can read them (the "own" policy on profiles).
alter table public.profiles add column bazi int[], add column luck int[];

create function public.bazi_ok(p int[], l int[]) returns boolean
language sql immutable set search_path = '' as $$
  select case when p is null then l is null
    else array_ndims(p) = 1 and cardinality(p) in (3, 4) and array_position(p, null) is null and 0 <= all (p) and 59 >= all (p)
      and (l is null or (array_ndims(l) = 1 and cardinality(l) = 2 and array_position(l, null) is null
        and l[1] in (-1, 1) and l[2] between 190001 and 211112 and l[2] % 100 between 1 and 12)) end
$$;
alter table public.profiles add constraint profiles_bazi check (public.bazi_ok(bazi, luck));

-- Saves the pillars; nulls remove them. Saved settings never change, so a method that uses the old pillars is retired.
create function public.set_bazi(p_pillars int[], p_luck int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); old public.profiles;
begin
  if not coalesce(public.bazi_ok(p_pillars, p_luck), false) then raise exception 'These pillars aren''t valid.'; end if;
  select * into old from public.profiles where id = me for update;
  if not found then raise exception 'Please choose a display name first.'; end if;
  if old.bazi is not distinct from p_pillars and old.luck is not distinct from p_luck then return; end if;
  update public.profiles set bazi = p_pillars, luck = p_luck where id = me;
  update public.methods set retired_at = now() where user_id = me and retired_at is null and rules->'weights' ? 'my_bazi';
end $$;

-- A method can use my_bazi only once the pillars are saved. This guards every way a method can be written.
create function public.needs_bazi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.rules->'weights' ? 'my_bazi' and not exists (select 1 from public.profiles where id = new.user_id and bazi is not null) then
    raise exception 'Please save your 八字 first.';
  end if;
  return new;
end $$;
create trigger needs_bazi before insert on public.methods for each row execute function public.needs_bazi();

revoke execute on function public.bazi_ok(int[], int[]), public.set_bazi(int[], int[]), public.needs_bazi() from public, anon, authenticated;
grant execute on function public.set_bazi(int[], int[]) to authenticated;
grant execute on function public.bazi_ok(int[], int[]) to service_role;

-- One new ingredient: the member's 八字, 大运 and 流年 against the draw's own 八字 (agent/bazi.py).
create or replace function public.rules_ok(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
  known text[] := array['hot_all','hot_last_50','cold_last_50','overdue','recent_weighted','follows_last_draw','common_pairs','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','sunspots','solar_radio_flux','magnetic_storms',
    'my_bazi'];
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
