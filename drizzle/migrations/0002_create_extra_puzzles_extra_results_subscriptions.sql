CREATE TABLE public.extra_puzzles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game text NOT NULL CHECK (game IN ('nit','stopnice','lestvica','cvetober')),
  title text NOT NULL,
  content jsonb NOT NULL,
  status text NOT NULL DEFAULT 'osnutek' CHECK (status IN ('osnutek','potrjeno','zavrnjeno')),
  publication_date date,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT extra_puzzles_game_title_uniq UNIQUE (game, title),
  CONSTRAINT extra_puzzles_date_needs_approval CHECK (publication_date IS NULL OR status = 'potrjeno')
);
REVOKE ALL ON public.extra_puzzles FROM anon, authenticated;
GRANT ALL ON public.extra_puzzles TO service_role;
ALTER TABLE public.extra_puzzles ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX extra_puzzles_game_date_uniq ON public.extra_puzzles (game, publication_date) WHERE publication_date IS NOT NULL;

CREATE TABLE public.extra_results (
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (char_length(game) BETWEEN 2 AND 24),
  puzzle_date date NOT NULL,
  solved boolean NOT NULL DEFAULT false,
  duration_ms integer NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  hints_used integer NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
  mistakes integer NOT NULL DEFAULT 0 CHECK (mistakes >= 0),
  score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 1000),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, game, puzzle_date)
);
REVOKE ALL ON public.extra_results FROM anon, authenticated;
GRANT ALL ON public.extra_results TO service_role;
ALTER TABLE public.extra_results ENABLE ROW LEVEL SECURITY;
CREATE INDEX extra_results_game_date_idx ON public.extra_results (game, puzzle_date);

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  paddle_subscription_id text NOT NULL UNIQUE,
  paddle_customer_id text,
  product_id text,
  price_id text,
  plan text NOT NULL DEFAULT 'month' CHECK (plan IN ('month','year')),
  offer text,
  status text NOT NULL,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  environment text NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox','live')),
  last_event_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.subscriptions FROM anon, authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX subscriptions_user_idx ON public.subscriptions (user_id, environment);