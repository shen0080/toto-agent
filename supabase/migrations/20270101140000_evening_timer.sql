-- From 6pm to midnight, Singapore time, update-timer is also woken between its usual calls, so a new result is noticed within 5 minutes.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('update-timer-evening', '8-58/10 10-15 * * *',
      $q$ select net.http_post(url := 'https://jhmzlsohbsyhvolkijru.supabase.co/functions/v1/update-timer', body := '{}'::jsonb, timeout_milliseconds := 30000) $q$);
  end if;
end $$;
