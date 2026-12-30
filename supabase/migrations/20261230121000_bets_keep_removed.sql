-- Removing a bet marks it instead of erasing it. Apply this only once the site that reads removed_at is live. Deleting the account still erases every bet.
create or replace function public.remove_bet(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.bets set removed_at = now() where id = p_id and user_id = auth.uid() and removed_at is null;
  if not found then raise exception 'Bet not found.'; end if;
end $$;
