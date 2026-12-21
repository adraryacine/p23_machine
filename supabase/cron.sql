-- Déclenche l'envoi des rappels chaque minute.
-- 1) Dashboard > Database > Extensions : activer pg_cron et pg_net
-- 2) Remplacer TON-PROJET et TON-CRON-SECRET (le même que le secret CRON_SECRET de la fonction)
select cron.schedule(
  'lavo-notifications',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://TON-PROJET.supabase.co/functions/v1/send-notifications',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'TON-CRON-SECRET'),
    body    := '{}'::jsonb
  );
  $$
);

-- Pour arrêter : select cron.unschedule('lavo-notifications');
