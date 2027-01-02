-- The slime mould's refined 4D rule put it in the top ten, in place of frozen magnet, so members can use it in their 4D methods.
-- Names are only ever added here: frozen magnet stays accepted, though the site no longer offers it. Nothing else changes.
create or replace function public.rules_ok_4d(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; c text;
  known text[] := array['hot_digits','hot_last_50','cold_last_50','recent_weighted','follows_last_draw','common_pairs','hot_number','overdue_number','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','sunspots','solar_radio_flux','magnetic_storms',
    'ball_diary','parallel_worlds','magic_deck','wind','riemann','children','chord','sandpile','quantum_walk','frozen_magnet','slime_mould','my_bazi','bazi_bridge','bazi_season','bazi_medicine','bazi_follow'];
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
