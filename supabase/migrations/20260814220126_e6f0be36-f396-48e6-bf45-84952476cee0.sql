CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.unschedule(jobname) FROM cron.job WHERE jobname IN ('top5-pripravljenost-22utc','top5-pripravljenost-23utc');

SELECT cron.schedule(
  'top5-pripravljenost-22utc',
  '0 22 * * *',
  $$
  SELECT net.http_post(
    url := 'https://petobpet.lovable.app/api/public/pripravljenost',
    headers := jsonb_build_object('content-type','application/json','x-cron-secret', current_setting('app.cron_secret', true)),
    body := '{}'::jsonb
  );
  $$
);

SELECT cron.schedule(
  'top5-pripravljenost-23utc',
  '0 23 * * *',
  $$
  SELECT net.http_post(
    url := 'https://petobpet.lovable.app/api/public/pripravljenost',
    headers := jsonb_build_object('content-type','application/json','x-cron-secret', current_setting('app.cron_secret', true)),
    body := '{}'::jsonb
  );
  $$
);