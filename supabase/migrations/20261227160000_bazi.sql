-- A member's own 八字. The birth date and time are turned into pillars in the browser and never reach the database.
-- Each pillar is a number from 0 (甲子) to 59 (癸亥): year, month, day and, if the member knows it, hour.
-- They can still point to a birth date, so only the member can read them (the "own" policy on profiles).
alter table public.profiles add column bazi int[];

create function public.bazi_ok(p int[]) returns boolean
language sql immutable set search_path = '' as $$
  select p is null or (array_ndims(p) = 1 and cardinality(p) in (3, 4) and array_position(p, null) is null and 0 <= all (p) and 59 >= all (p))
$$;
alter table public.profiles add constraint profiles_bazi check (public.bazi_ok(bazi));

-- Saves the pillars; null removes them.
create function public.set_bazi(p_pillars int[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.bazi_ok(p_pillars), false) then raise exception 'These pillars aren''t valid.'; end if;
  update public.profiles set bazi = p_pillars where id = auth.uid();
  if not found then raise exception 'Please choose a display name first.'; end if;
end $$;
revoke execute on function public.bazi_ok(int[]), public.set_bazi(int[]) from public, anon, authenticated;
grant execute on function public.set_bazi(int[]) to authenticated;
grant execute on function public.bazi_ok(int[]) to service_role;

-- Five new ingredients: the BaZi method with the member's own lucky element. A method keeps the element it was saved
-- with, so changing or removing the pillars later never changes a running method.
create or replace function public.rules_ok(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
  known text[] := array['hot_all','hot_last_50','cold_last_50','overdue','recent_weighted','follows_last_draw','common_pairs','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','sunspots','solar_radio_flux','magnetic_storms',
    'my_wood','my_fire','my_earth','my_metal','my_water'];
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
