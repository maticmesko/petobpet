ALTER TABLE public.email_campaigns
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'marketing',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'poslano',
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS error text;

ALTER TABLE public.email_campaigns ALTER COLUMN sent_at DROP NOT NULL;
ALTER TABLE public.email_campaigns ALTER COLUMN sent_at DROP DEFAULT;

ALTER TABLE public.email_campaigns
  ADD CONSTRAINT email_campaigns_status_chk CHECK (status IN ('nacrtovano','poslano','preklicano','napaka'));
ALTER TABLE public.email_campaigns
  ADD CONSTRAINT email_campaigns_audience_chk CHECK (audience IN ('marketing','opomniki','vsi'));

CREATE INDEX IF NOT EXISTS email_campaigns_due_idx ON public.email_campaigns (status, scheduled_at);

GRANT ALL ON public.email_campaigns TO service_role;