-- Ten more ingredients for TOTO methods: the ones the agent invented itself (agent/invented_picks.py). Nothing else in the check changes.
create or replace function public.rules_ok(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
  known text[] := array['hot_all','hot_last_50','cold_last_50','overdue','recent_weighted','follows_last_draw','common_pairs','learned_model',
    'chinese_bazi','chinese_iching','western_astrology','western_numerology','indian_vedic','egyptian_decans',
    'season','moon_phase','moon_direction','moon_distance','tidal_force','planet_pull_direction','planet_pull_strength','sunspots','solar_radio_flux','magnetic_storms',
    'chord','quantum_walk','riemann','slime_mould','time_mirror','parallel_worlds','frozen_magnet','children','sandpile','ball_diary',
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
