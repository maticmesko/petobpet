CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS private.cron_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO private.cron_config (key, value)
VALUES ('readiness_token', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.cron_token_valid(p_key text, p_token text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = private, public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.cron_config c
    WHERE c.key = p_key AND c.value = p_token
  );
$$;

REVOKE ALL ON FUNCTION public.cron_token_valid(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cron_token_valid(text, text) TO service_role;

SELECT cron.unschedule(jobname) FROM cron.job WHERE jobname IN ('top5-pripravljenost-22utc','top5-pripravljenost-23utc');

SELECT cron.schedule('top5-pripravljenost-22utc', '0 22 * * *', $$
  SELECT net.http_post(
    url := 'https://petobpet.lovable.app/api/public/pripravljenost',
    headers := jsonb_build_object('content-type','application/json','x-cron-token', (SELECT value FROM private.cron_config WHERE key = 'readiness_token')),
    body := '{}'::jsonb
  );
$$);

SELECT cron.schedule('top5-pripravljenost-23utc', '0 23 * * *', $$
  SELECT net.http_post(
    url := 'https://petobpet.lovable.app/api/public/pripravljenost',
    headers := jsonb_build_object('content-type','application/json','x-cron-token', (SELECT value FROM private.cron_config WHERE key = 'readiness_token')),
    body := '{}'::jsonb
  );
$$);