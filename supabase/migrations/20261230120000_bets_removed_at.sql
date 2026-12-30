-- When a member removed a bet. The site then hides it and leaves it out of every total, and their spreadsheet shows it as deleted.
alter table public.bets add column removed_at timestamptz;
