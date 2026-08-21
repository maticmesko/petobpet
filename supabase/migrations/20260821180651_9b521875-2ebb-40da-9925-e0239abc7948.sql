CREATE TABLE public.user_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  kind text NOT NULL DEFAULT 'general',
  message text NOT NULL,
  reply_email text,
  game_key text,
  edition_date date,
  puzzle_number integer,
  page_path text,
  user_agent text,
  status text NOT NULL DEFAULT 'open',
  admin_note text,
  reply_body text,
  replied_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.user_messages TO service_role;

ALTER TABLE public.user_messages ENABLE ROW LEVEL SECURITY;

CREATE INDEX user_messages_created_idx ON public.user_messages (created_at DESC);
CREATE INDEX user_messages_status_idx ON public.user_messages (status);

CREATE TRIGGER user_messages_touch
BEFORE UPDATE ON public.user_messages
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();