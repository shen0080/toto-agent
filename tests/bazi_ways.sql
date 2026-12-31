-- Run after tests/past_ranking.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/bazi_ways.sql (from the repository's top folder)
\set QUIET on
reset role; truncate auth.users cascade;
\ir ../supabase/migrations/20261231200000_bazi_ways.sql
create temp table w as select unnest(array['my_bazi','bazi_bridge','bazi_season','bazi_medicine','bazi_follow']) k; grant select on w to public;
create function pg_temp.r(k text) returns jsonb language sql as $$ select jsonb_build_object('weights', jsonb_build_object(k, 3), 'own', '[]'::jsonb, 'avoid', '[]'::jsonb, 'bet', 6, 'mix', 'any', 'check', 'none') $$;
create function pg_temp.r4(k text) returns jsonb language sql as $$ select jsonb_build_object('weights', jsonb_build_object(k, 3), 'own', '____', 'avoid', '', 'bet', 'big') $$;
select t('all five are accepted on both sides', (select bool_and(rules_ok(pg_temp.r(k)) and rules_ok_4d(pg_temp.r4(k))) from w));
select t('a made-up one is not', not rules_ok(pg_temp.r('bazi_magic')) and not rules_ok_4d(pg_temp.r4('bazi_magic')));
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b1'), ('00000000-0000-0000-0000-0000000000b2');
insert into profiles (id, display_name, bazi) values ('00000000-0000-0000-0000-0000000000b1', 'has_bazi', '{1,2,3,4}'), ('00000000-0000-0000-0000-0000000000b2', 'no_bazi', null);
do $$ declare x text; begin
  for x in select k from w loop
    begin insert into methods (user_id, name, rules) values ('00000000-0000-0000-0000-0000000000b2', 'No pillars', pg_temp.r(x)); raise exception 'not refused: %', x;
    exception when others then if sqlerrm not like '%save your 八字%' then raise; end if; end;
  end loop;
end $$;
insert into methods (user_id, name, rules) select '00000000-0000-0000-0000-0000000000b1', 'way ' || k, pg_temp.r(k) from w where k <> 'my_bazi' limit 2;
insert into methods_4d (user_id, name, rules) select '00000000-0000-0000-0000-0000000000b1', 'way ' || k, pg_temp.r4(k) from w where k like '%m%' or k = 'bazi_follow' limit 3;
insert into methods_4d (user_id, name, rules) values ('00000000-0000-0000-0000-0000000000b1', 'Moon only', pg_temp.r4('moon_phase'));
select t('nothing still asks for the first one alone', not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and prosrc like '%? ''my_bazi''%'));
