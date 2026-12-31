-- The old top 3 went by live scores. top_past took its place; nothing asks for these any more.
drop function public.top_members(), public.top_members_4d(), public.top_members_abroad(text), public.top_members_4d_abroad(text);
