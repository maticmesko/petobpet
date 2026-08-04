-- E-mail preferences / contacts
CREATE TABLE IF NOT EXISTS public.email_contacts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  marketing_opt_in boolean NOT NULL DEFAULT true,
  reminders_opt_in boolean NOT NULL DEFAULT true,
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  last_reminder_sent_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS email_contacts_token_idx ON public.email_contacts(unsubscribe_token);
CREATE INDEX IF NOT EXISTS email_contacts_email_idx ON public.email_contacts(lower(email));

GRANT SELECT, UPDATE ON public.email_contacts TO authenticated;
GRANT ALL ON public.email_contacts TO service_role;
ALTER TABLE public.email_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own contact select" ON public.email_contacts;
CREATE POLICY "own contact select" ON public.email_contacts FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "own contact update" ON public.email_contacts;
CREATE POLICY "own contact update" ON public.email_contacts FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Known devices for security alerts
CREATE TABLE IF NOT EXISTS public.auth_known_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_hash text NOT NULL,
  user_agent text,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_hash)
);
GRANT ALL ON public.auth_known_devices TO service_role;
ALTER TABLE public.auth_known_devices ENABLE ROW LEVEL SECURITY;

-- Outgoing e-mail log
CREATE TABLE IF NOT EXISTS public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  to_email text NOT NULL,
  user_id uuid,
  subject text,
  status text NOT NULL,
  provider_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_log_created_idx ON public.email_log(created_at DESC);
CREATE INDEX IF NOT EXISTS email_log_kind_idx ON public.email_log(kind, created_at DESC);
GRANT ALL ON public.email_log TO service_role;
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

-- Marketing campaigns sent from admin
CREATE TABLE IF NOT EXISTS public.email_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  body text NOT NULL,
  recipients_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.email_campaigns TO service_role;
ALTER TABLE public.email_campaigns ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.email_contacts_touch() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS email_contacts_touch_tr ON public.email_contacts;
CREATE TRIGGER email_contacts_touch_tr BEFORE UPDATE ON public.email_contacts
FOR EACH ROW EXECUTE FUNCTION public.email_contacts_touch();