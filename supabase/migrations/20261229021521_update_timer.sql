-- Wakes the update-timer function every 10 minutes. It starts the site update when one is owed, because GitHub's timer runs late.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('update-timer', '3-59/10 * * * *',
      $q$ select net.http_post(url := 'https://jhmzlsohbsyhvolkijru.supabase.co/functions/v1/update-timer', body := '{}'::jsonb, timeout_milliseconds := 30000) $q$);
  end if;
end $$;
