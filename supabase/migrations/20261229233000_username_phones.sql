-- A username can't look like a phone number. Names chosen before this stay as they are.
create or replace function public.clean_username(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare t text := normalize(btrim(coalesce(p, '')), NFKC);      -- full-width letters become ordinary ones
begin
  if t !~ '^[A-Za-z0-9_\u3400-\u4DBF\u4E00-\u9FFF]+$' then raise exception 'Use only letters, numbers, underscores or Chinese characters, with no spaces.'; end if;
  if char_length(t) > 20 or char_length(t) < (case when t ~ '[\u3400-\u9FFF]' then 2 else 3 end) then raise exception 'Use 3 to 20 characters, or at least 2 if the name has Chinese characters.'; end if;
  if lower(replace(t, '_', '')) ~ '^(the)?(admin|administrator|mod|moderator|support|official|staff|system|agent|toto|totoagent|totoprediction|tiobehpio|singaporepools|deletedmember|管理员|版主|客服|官方|系统|智能体|新加坡博彩)[0-9]*$' then
    raise exception 'That name is reserved. Please choose another.'; end if;
  if public.has_phone(t) then raise exception 'A username can''t look like a phone number. Please choose another.'; end if;
  return t;
end $$;
