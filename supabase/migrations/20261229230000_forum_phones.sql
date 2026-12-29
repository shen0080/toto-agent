-- The forum refuses more ways of writing a phone number (Singapore, Malaysia, China mobiles, or any number with a + in front),
-- and tells members how to type 4D numbers. Two 4D numbers with a space between can look exactly like a Singapore phone number,
-- so they are still refused; with a comma, or on separate lines, they pass.
create function public.has_phone(p text) returns boolean
language sql immutable set search_path = '' as $$
  -- s: up to 3 spaces, dots, dashes, brackets and the like between groups of digits. Not a comma and not a new line.
  with x as (select normalize(coalesce(p, ''), NFKC) as t, '[ .()_/|*~·•‐‑‒–—―-]{0,3}' as s)
  select t ~ ('(^|[^0-9])(65' || s || ')?([3689][0-9]{3}' || s || '[0-9]{4}|[3689][0-9]{3}' || s || '[0-9]{2}' || s || '[0-9]{2}|[689][0-9]' || s || '[0-9]{2}' || s || '[0-9]{2}' || s || '[0-9]{2}|[689][0-9]{2}' || s || '[0-9]{3}' || s || '[0-9]{2}|[689]' || s || '[0-9]{3}' || s || '[0-9]{4})($|[^0-9])')
      or t ~ ('(^|[^0-9])(60|0|60' || s || '0)' || s || '(1[0-9]|[3-9]|8[0-9])' || s || '[0-9]{3,4}' || s || '[0-9]{4}($|[^0-9])')
      or t ~ ('(^|[^0-9])(86' || s || ')?1[3-9][0-9]' || s || '[0-9]{4}' || s || '[0-9]{4}($|[^0-9])')
      or t ~ ('\+[0-9](' || s || '[0-9]){7}')
  from x
$$;
revoke execute on function public.has_phone(text) from public, anon, authenticated;

create or replace function public.forum_text(p text, p_min int, p_max int) returns text
language plpgsql immutable set search_path = '' as $$
declare t text; plain text;
begin
  t := regexp_replace(replace(coalesce(p, ''), E'\r', ''), '[\u0001-\u0009\u000B-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]', ' ', 'g');
  t := btrim(regexp_replace(t, '\n\s*\n\s*', E'\n\n', 'g'), E' \n');
  if char_length(t) < p_min or char_length(t) > p_max then raise exception 'Use % to % characters.', p_min, p_max; end if;
  plain := normalize(t, NFKC);
  if plain ~* '(https?:|www\.|\y(t|wa)\.me\y|[a-z0-9-]\.(com|net|org|sg|io|xyz|info|cc|top|vip|app|link|site|online|shop|asia|bet|win)\y|[^\s@]@[^\s@]+\.[a-z])' then
    raise exception 'Links and email addresses aren''t allowed here.'; end if;
  if public.has_phone(plain) then raise exception 'Phone numbers aren''t allowed here. If these are 4D numbers, put a comma between them, like 3717, 8546.'; end if;
  return t;
end $$;
