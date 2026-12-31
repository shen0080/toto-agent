-- Four more ways to choose the helpful element from a member's own 八字: 通关, 调候, 病药 and 从旺 (WAYS in agent/bazi.py).
-- Every function that asks whether a method uses the 八字 now asks for all five, and the two that check a method's settings accept them.
do $$
declare f oid; was text; now_ text; n int := 0; ways text := '''my_bazi'',''bazi_bridge'',''bazi_season'',''bazi_medicine'',''bazi_follow''';
begin
  for f in select oid from pg_proc where pronamespace = 'public'::regnamespace and prosrc like '%my_bazi%' order by oid loop
    was := pg_get_functiondef(f);
    now_ := replace(replace(was, '? ''my_bazi''', '?| array[' || ways || ']'), ',''my_bazi''];', ',' || ways || '];');
    now_ := regexp_replace(now_, ',(\s*)''my_bazi''\];', ',\1' || ways || '];');
    if now_ = was then raise exception 'nothing to change in %', f::regprocedure; end if;
    execute now_; n := n + 1;
  end loop;
  if n < 4 then raise exception 'only % functions changed', n; end if;                  -- 7 where the agents' functions are in place
end $$;
