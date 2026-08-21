CREATE TABLE public.admin_security (
  id boolean NOT NULL DEFAULT true PRIMARY KEY CHECK (id),
  totp_secret text,
  totp_enrolled_at timestamptz,
  last_totp_step bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.admin_login_attempts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ip_hash text NOT NULL,
  stage text NOT NULL DEFAULT 'password',
  success boolean NOT NULL DEFAULT false,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_login_attempts_ip_time ON public.admin_login_attempts (ip_hash, attempted_at DESC);

CREATE TABLE public.admin_devices (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  device_hash text NOT NULL UNIQUE,
  label text,
  user_agent text,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.admin_security TO service_role;
GRANT ALL ON public.admin_login_attempts TO service_role;
GRANT ALL ON public.admin_devices TO service_role;

ALTER TABLE public.admin_security ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_devices ENABLE ROW LEVEL SECURITY;