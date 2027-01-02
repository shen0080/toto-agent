-- Run after tests/top3_new_draws.sql, on the same local database: psql -v ON_ERROR_STOP=1 -f tests/slime_mould_4d.sql (from the repository's top folder)
\set QUIET on
reset role;
\ir ../supabase/migrations/20270102120000_slime_mould_4d.sql
select t('accepted: '||k, rules_ok_4d(format('{"weights":{"%s":5},"own":"____","avoid":"","bet":"big"}', k)::jsonb)) from unnest('{slime_mould,frozen_magnet,ball_diary,my_bazi,bazi_follow}'::text[]) k;
select t('not accepted: '||k, not rules_ok_4d(format('{"weights":{"%s":5},"own":"____","avoid":"","bet":"big"}', k)::jsonb)) from unnest('{time_mirror,evil}'::text[]) k;
