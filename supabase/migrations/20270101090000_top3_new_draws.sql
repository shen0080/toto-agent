-- The top 3 counts only real draws after a method was saved (Jerry, 1 January 2027), because past winning numbers can be written into a formula.
-- Every method, formula or mix, enters by the same rule: at least 5 scored draws, at least one prize, and more prizes than an average random picker would have won.

-- The share of random pickers, in %, that win less often than wins in n draws, each with the chance p; those that win as often count half. The same sum as beats() in malaysia/past_test.py.
create function public.beats(n int, p float8, wins int) returns numeric language plpgsql immutable strict set search_path = '' as $$
declare x float8 := (1 - p) ^ n; s float8 := 0;
begin
  for k in 1..wins loop s := s + x; x := x * (n - k + 1) / k * p / (1 - p); end loop;
  return round((100 * (s + x / 2))::numeric, 4);
end $$;

-- Each current method's record in each game on the draws it had numbers for. Its chance of a win per draw comes from its past test, where it depends on the bet type and not on the wins.
create function public.live_results() returns table (user_id uuid, side text, id bigint, game text, draws int, wins int, luck numeric, beats numeric)
language sql stable security definer set search_path = '' as $$
  with t as (select 'toto' as side, 'toto' as game, method_id, prize from public.tickets union all select 'toto', game, method_id, prize from public.tickets_abroad
      union all select '4d', '4d', method_id, prize from public.tickets_4d union all select '4d', game, method_id, prize from public.tickets_4d_abroad),
    s as (select side, game, method_id, count(*)::int as draws, (count(*) filter (where prize > 0))::int as wins from t where prize is not null group by 1, 2, 3),
    m as (select 'toto' as side, id, user_id, past from public.methods where retired_at is null union all select '4d', id, user_id, past from public.methods_4d where retired_at is null),
    x as (select m.user_id, s.*, (m.past->s.game->>'luck')::float8 / (m.past->s.game->>'draws')::float8 as p from s join m on m.side = s.side and m.id = s.method_id where m.past ? s.game)
  select user_id, side, method_id, game, draws, wins, round((draws * p)::numeric, 1), public.beats(draws, p, wins) from x
$$;

-- Each member's best method in one game. The name is older than the rule: open pages still ask for top_past.
create or replace function public.top_past(p_game text) returns table (display_name text, draws int, wins int, luck numeric, beats numeric)
language sql stable security definer set search_path = '' as $$
  with best as (select distinct on (r.user_id) r.* from public.live_results() r where r.game = p_game and r.draws >= 5 and r.wins > 0 and r.beats > 50 order by r.user_id, r.beats desc, r.draws desc, r.id)
  select f.display_name, b.draws, b.wins, b.luck, b.beats from best b join public.profiles f on f.id = b.user_id
  where not f.hidden order by b.beats desc, b.draws desc, b.id limit 3
$$;
revoke execute on function public.beats(int, float8, int), public.live_results() from public, anon, authenticated;
