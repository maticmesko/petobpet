-- ============================================================
-- Top5ob5 analytics foundation (additive, non-destructive)
-- ============================================================

-- Analytics day: starts 05:00 Europe/Ljubljana, ends next day 04:59:59
CREATE OR REPLACE FUNCTION public.analytics_day(ts timestamptz)
RETURNS date
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT (((ts AT TIME ZONE 'Europe/Ljubljana') - interval '5 hours'))::date;
$$;

-- ------------------------------------------------------------
-- 1. Central game catalog
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_catalog (
  game_key text PRIMARY KEY,
  display_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_daily boolean NOT NULL DEFAULT false,
  counts_toward_daily_goal boolean NOT NULL DEFAULT false,
  daily_order integer,
  legacy_aliases text[] NOT NULL DEFAULT '{}',
  brand_color text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.game_catalog TO service_role;
ALTER TABLE public.game_catalog ENABLE ROW LEVEL SECURITY;

INSERT INTO public.game_catalog (game_key, display_name, is_active, is_daily, counts_toward_daily_goal, daily_order, legacy_aliases, brand_color) VALUES
  ('povezave',  'Povezave',  true, true,  true, 1, '{}',       'povezave'),
  ('casovnica', 'Časovnica', true, true,  true, 2, '{}',       'casovnica'),
  ('vijuga',    'Vijuga',    true, true,  true, 3, '{}',       'vijuga'),
  ('odmev',     'Odmev',     true, true,  true, 4, '{}',       'odmev'),
  ('planinka',  'Planinka',  true, true,  true, 5, '{}',       'planinka'),
  ('preklop',   'Preklop',   true, false, false, NULL, '{flux}', 'flux')
ON CONFLICT (game_key) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  is_daily = EXCLUDED.is_daily,
  counts_toward_daily_goal = EXCLUDED.counts_toward_daily_goal,
  daily_order = EXCLUDED.daily_order,
  legacy_aliases = EXCLUDED.legacy_aliases,
  brand_color = EXCLUDED.brand_color,
  updated_at = now();

-- Canonical game key resolver (maps legacy aliases, e.g. flux -> preklop)
CREATE OR REPLACE FUNCTION public.canonical_game_key(p_key text)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT gc.game_key FROM public.game_catalog gc
      WHERE gc.game_key = p_key OR p_key = ANY(gc.legacy_aliases) LIMIT 1),
    p_key
  );
$$;

-- ------------------------------------------------------------
-- 2. Metric definitions
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.metric_definitions (
  metric_key text PRIMARY KEY,
  label_sl text NOT NULL,
  definition_sl text NOT NULL,
  numerator_sl text,
  denominator_sl text,
  exclusions_sl text,
  update_frequency_sl text NOT NULL DEFAULT 'vsakih 5 minut',
  timezone text NOT NULL DEFAULT 'Europe/Ljubljana',
  min_sample integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.metric_definitions TO service_role;
ALTER TABLE public.metric_definitions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.metric_definitions
  (metric_key, label_sl, definition_sl, numerator_sl, denominator_sl, exclusions_sl, min_sample) VALUES
('unique_visitor','Ocenjeni edinstveni obiskovalec','Prijavljeni uporabnik se šteje po ID računa, drugi po prvoosebnem naključnem ID-ju naprave. Prstni odtisi brskalnika se ne uporabljajo. Ko se anonimni igralec prijavi, se pretekla dejavnost poveže brez dvojnega štetja.','Število različnih identitet','—','Admin, testni promet, boti, staging',0),
('session','Seja','Seja se začne s prvo dejavnostjo in se konča po 30 minutah neaktivnosti.','Število sej','—','Admin, testni promet, boti',0),
('homepage_view','Ogled naslovnice','Ena šteje ob odprtju ali osvežitvi naslovnice. Prehodi znotraj aplikacije se štejejo pravilno, brez podvojitev.','Ogledi naslovnice','—','Podvojeni dogodki, boti',0),
('card_impression','Prikaz kartice igre','Šteje, ko je vsaj 50 % kartice vidne vsaj 1 sekundo.','Prikazi kartic','—','Prikazi krajši od 1 s',0),
('game_viewed','Ogled igre','Pot igre je bila naložena.','Ogledi igre','—','—',0),
('game_started','Smiselno začeta igra','Igralec je opravil prvo smiselno dejanje v uganki. Zgolj odprtje igre ne šteje.','Edinstveni začetki','—','Odprtja brez dejanja, ponovne igre',0),
('canonical_attempt','Glavni poskus','Prvi veljavni poskus za eno identiteto in eno edicijo uganke.','Glavni poskusi','—','Ponovne igre',0),
('replay','Ponovna igra','Vsak kasnejši poskus iste uganke. Ne šteje v zaključke, 5/5, niz, Družbe, dnevno lestvico in dnevni čas.','Ponovne igre','—','—',0),
('completion','Zaključek','Strežniško potrjen uspešen zaključek glavnega poskusa.','Zaključki glavnih poskusov','—','Ponovne igre, vdaje',0),
('completion_rate','Delež zaključkov','Edinstveni zaključki glavnih poskusov deljeno z edinstvenimi začetki.','Edinstveni zaključki','Edinstveni začetki','Ponovne igre, admin, testi, boti',30),
('no_hint_completion','Zaključek brez namiga','Zaključki brez uporabe namiga. Prikazujemo tudi delež med začetniki in delež med vsemi zaključki.','Zaključki brez namiga','Edinstveni začetki oz. vsi zaključki','Ponovne igre',30),
('hint_usage_rate','Delež uporabe namigov','Edinstveni začetniki, ki so uporabili vsaj en namig, deljeno z vsemi začetniki.','Začetniki z vsaj enim namigom','Edinstveni začetniki','Ponovne igre',30),
('avg_mistakes','Povprečne napake','Vsota smiselnih napačnih dejanj deljeno z edinstvenimi začetniki. Ločeno prikazujemo napake na zaključen poskus.','Vsota napak','Edinstveni začetniki','Tehnične napake',30),
('active_solve_time','Aktivni čas reševanja','Šteje samo čas, ko je stran vidna, zavihek aktiven in igralec dejaven. Izključeni so skriti zavihek, ozadje in premori, daljši od 60 s. Čas po uri (wall-clock) se hrani ločeno.','Vsota aktivnega časa','Veljavni glavni poskusi','Skriti zavihek, premori nad 60 s',10),
('early_exit','Zgodnji izstop','Izstop v prvih 30 s aktivnega reševanja ali izstop pred prvo enoto napredka (prva skupina, beseda, pravilna postavitev ali korak).','Zgodnji izstopi','Edinstveni začetki','Ponovne igre',30),
('inactive_exit','Neaktivni izstop','Igralec je po začetku vsaj 30 minut prekinil dejavnost.','Neaktivni izstopi','Edinstveni začetki','—',30),
('daily_abandonment','Opustitev do 5.00','Uganka je bila začeta, a ne zaključena pred naslednjo menjavo edicije ob 5.00.','Opuščeni glavni poskusi','Edinstveni začetki','Ponovne igre',30),
('resume_after_exit','Nadaljevanje po izstopu','Igralec se vrne k istemu glavnemu poskusu po izstopu ali premoru in nadaljuje pred zaključkom edicije.','Nadaljevanja','Igralci, ki so izstopili','—',10),
('technical_error_rate','Delež tehničnih napak','Edinstveni igralci z vsaj eno tehnično napako deljeno z edinstvenimi začetniki oz. obiskovalci poti. Tehnične napake nikoli niso pomešane z napakami v uganki.','Prizadeti igralci','Edinstveni začetniki ali obiskovalci','Napake v uganki',10),
('daily_5of5_rate','Delež 5/5','Edinstveni igralci, ki zaključijo vseh pet dnevnih iger, deljeno z igralci, ki so začeli vsaj eno dnevno igro. Preklop nikoli ne šteje.','Igralci s 5/5','Igralci z vsaj enim začetkom','Preklop, ponovne igre',30),
('engaged_homepage_session','Angažirana seja na naslovnici','Seja z vsaj 10 s aktivnega časa na naslovnici ali vsaj 25 % globine drsenja ali klikom na kartico igre ali drugim smiselnim navigacijskim dejanjem.','Angažirane seje','Seje z ogledom naslovnice','Boti',30),
('homepage_bounce','Odboj z naslovnice','Seja z naslovnico brez smiselne interakcije in brez izbire igre.','Odbojne seje','Seje z ogledom naslovnice','Boti',30)
ON CONFLICT (metric_key) DO UPDATE SET
  label_sl = EXCLUDED.label_sl,
  definition_sl = EXCLUDED.definition_sl,
  numerator_sl = EXCLUDED.numerator_sl,
  denominator_sl = EXCLUDED.denominator_sl,
  exclusions_sl = EXCLUDED.exclusions_sl,
  min_sample = EXCLUDED.min_sample,
  updated_at = now();

-- ------------------------------------------------------------
-- 3. Raw append-only events
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_events (
  event_id uuid PRIMARY KEY,
  event_name text NOT NULL,
  event_schema_version integer NOT NULL DEFAULT 1,
  occurred_at_client timestamptz,
  received_at_server timestamptz NOT NULL DEFAULT now(),
  analytics_day date NOT NULL,
  session_id uuid,
  anonymous_id uuid,
  user_id uuid,
  identity_key text NOT NULL,
  page_path text,
  page_title text,
  referrer_domain text,
  landing_page text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  game_key text,
  puzzle_id text,
  puzzle_number integer,
  edition_date date,
  attempt_id uuid,
  is_daily boolean,
  environment text NOT NULL DEFAULT 'production',
  app_version text,
  device_category text,
  operating_system text,
  browser_family text,
  viewport_group text,
  consent_mode text,
  is_internal boolean NOT NULL DEFAULT false,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT ALL ON public.analytics_events TO service_role;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS analytics_events_received_idx ON public.analytics_events (received_at_server DESC);
CREATE INDEX IF NOT EXISTS analytics_events_day_idx ON public.analytics_events (analytics_day);
CREATE INDEX IF NOT EXISTS analytics_events_name_day_idx ON public.analytics_events (event_name, analytics_day);
CREATE INDEX IF NOT EXISTS analytics_events_identity_idx ON public.analytics_events (identity_key, analytics_day);
CREATE INDEX IF NOT EXISTS analytics_events_session_idx ON public.analytics_events (session_id);
CREATE INDEX IF NOT EXISTS analytics_events_game_day_idx ON public.analytics_events (game_key, analytics_day);
CREATE INDEX IF NOT EXISTS analytics_events_puzzle_idx ON public.analytics_events (puzzle_id);
CREATE INDEX IF NOT EXISTS analytics_events_attempt_idx ON public.analytics_events (attempt_id);
CREATE INDEX IF NOT EXISTS analytics_events_referrer_idx ON public.analytics_events (referrer_domain);
CREATE INDEX IF NOT EXISTS analytics_events_campaign_idx ON public.analytics_events (utm_campaign);
CREATE INDEX IF NOT EXISTS analytics_events_path_day_idx ON public.analytics_events (page_path, analytics_day);

-- ------------------------------------------------------------
-- 4. Sessions
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_sessions (
  session_id uuid PRIMARY KEY,
  identity_key text NOT NULL,
  anonymous_id uuid,
  user_id uuid,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  analytics_day date NOT NULL,
  landing_page text,
  exit_page text,
  referrer_domain text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  device_category text,
  operating_system text,
  browser_family text,
  viewport_group text,
  environment text NOT NULL DEFAULT 'production',
  is_internal boolean NOT NULL DEFAULT false,
  active_duration_ms integer,
  pageview_count integer NOT NULL DEFAULT 0,
  meaningful_interaction_count integer NOT NULL DEFAULT 0,
  game_start_count integer NOT NULL DEFAULT 0,
  game_completion_count integer NOT NULL DEFAULT 0,
  max_scroll_depth integer,
  is_engaged boolean,
  produced_5of5 boolean NOT NULL DEFAULT false,
  is_new_visitor boolean,
  source text NOT NULL DEFAULT 'live',
  measurement_quality text NOT NULL DEFAULT 'full',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.analytics_sessions TO service_role;
ALTER TABLE public.analytics_sessions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS analytics_sessions_day_idx ON public.analytics_sessions (analytics_day);
CREATE INDEX IF NOT EXISTS analytics_sessions_identity_idx ON public.analytics_sessions (identity_key);
CREATE INDEX IF NOT EXISTS analytics_sessions_activity_idx ON public.analytics_sessions (last_activity_at DESC);
CREATE INDEX IF NOT EXISTS analytics_sessions_source_idx ON public.analytics_sessions (utm_source, utm_medium, utm_campaign);

-- ------------------------------------------------------------
-- 5. Puzzle attempts (canonical + replays)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.puzzle_attempts (
  attempt_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity_key text NOT NULL,
  anonymous_id uuid,
  user_id uuid,
  puzzle_id text NOT NULL,
  game_key text NOT NULL,
  puzzle_number integer,
  edition_date date NOT NULL,
  analytics_day date NOT NULL,
  is_daily boolean NOT NULL DEFAULT true,
  attempt_mode text NOT NULL DEFAULT 'canonical',
  status text NOT NULL DEFAULT 'started',
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  active_duration_ms integer,
  wall_duration_ms integer,
  meaningful_action_count integer,
  mistake_count integer,
  hint_count integer,
  used_hint boolean,
  solution_used boolean,
  exit_stage text,
  early_exit boolean,
  resumed_count integer NOT NULL DEFAULT 0,
  completion_position_in_daily_sequence integer,
  source_session_id uuid,
  environment text NOT NULL DEFAULT 'production',
  is_internal boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'live',
  measurement_quality text NOT NULL DEFAULT 'full',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT puzzle_attempts_mode_chk CHECK (attempt_mode IN ('canonical','replay')),
  CONSTRAINT puzzle_attempts_status_chk CHECK (status IN ('started','in_progress','completed','expired_abandoned')),
  CONSTRAINT puzzle_attempts_source_chk CHECK (source IN ('live','legacy')),
  CONSTRAINT puzzle_attempts_quality_chk CHECK (measurement_quality IN ('full','partial'))
);

GRANT ALL ON public.puzzle_attempts TO service_role;
ALTER TABLE public.puzzle_attempts ENABLE ROW LEVEL SECURITY;

-- one canonical attempt per identity + puzzle edition
CREATE UNIQUE INDEX IF NOT EXISTS puzzle_attempts_canonical_uniq
  ON public.puzzle_attempts (identity_key, game_key, edition_date)
  WHERE attempt_mode = 'canonical';

CREATE INDEX IF NOT EXISTS puzzle_attempts_game_day_idx ON public.puzzle_attempts (game_key, analytics_day);
CREATE INDEX IF NOT EXISTS puzzle_attempts_edition_idx ON public.puzzle_attempts (game_key, edition_date);
CREATE INDEX IF NOT EXISTS puzzle_attempts_identity_idx ON public.puzzle_attempts (identity_key);
CREATE INDEX IF NOT EXISTS puzzle_attempts_puzzle_idx ON public.puzzle_attempts (puzzle_id);
CREATE INDEX IF NOT EXISTS puzzle_attempts_status_idx ON public.puzzle_attempts (status, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS puzzle_attempts_session_idx ON public.puzzle_attempts (source_session_id);

-- ------------------------------------------------------------
-- 6. Feedback
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.puzzle_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  puzzle_id text,
  game_key text,
  edition_date date,
  analytics_day date,
  attempt_id uuid,
  identity_key text NOT NULL,
  difficulty_rating text,
  enjoyment_rating text,
  favorite_daily_game text,
  issue_report_type text,
  comment text,
  environment text NOT NULL DEFAULT 'production',
  is_internal boolean NOT NULL DEFAULT false,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT puzzle_feedback_difficulty_chk CHECK (difficulty_rating IS NULL OR difficulty_rating IN ('too_easy','just_right','too_hard')),
  CONSTRAINT puzzle_feedback_enjoyment_chk CHECK (enjoyment_rating IS NULL OR enjoyment_rating IN ('dislike','okay','love'))
);

GRANT ALL ON public.puzzle_feedback TO service_role;
ALTER TABLE public.puzzle_feedback ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS puzzle_feedback_game_day_idx ON public.puzzle_feedback (game_key, analytics_day);
CREATE INDEX IF NOT EXISTS puzzle_feedback_puzzle_idx ON public.puzzle_feedback (puzzle_id);
CREATE UNIQUE INDEX IF NOT EXISTS puzzle_feedback_identity_uniq
  ON public.puzzle_feedback (identity_key, game_key, edition_date)
  WHERE game_key IS NOT NULL AND edition_date IS NOT NULL;

-- ------------------------------------------------------------
-- 7. Alerts
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  game_key text,
  puzzle_id text,
  analytics_day date,
  metric_name text,
  observed_value numeric,
  baseline_7d numeric,
  baseline_28d numeric,
  sample_size integer,
  status text NOT NULL DEFAULT 'open',
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_alerts_status_chk CHECK (status IN ('open','acknowledged','resolved','ignored'))
);

GRANT ALL ON public.analytics_alerts TO service_role;
ALTER TABLE public.analytics_alerts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS analytics_alerts_open_idx ON public.analytics_alerts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS analytics_alerts_game_day_idx ON public.analytics_alerts (game_key, analytics_day);
CREATE UNIQUE INDEX IF NOT EXISTS analytics_alerts_uniq
  ON public.analytics_alerts (alert_type, game_key, analytics_day, metric_name);

-- ------------------------------------------------------------
-- 8. Editorial difficulty on existing archive (additive)
-- ------------------------------------------------------------
ALTER TABLE public.puzzle_archive_entries
  ADD COLUMN IF NOT EXISTS editorial_difficulty_score smallint,
  ADD COLUMN IF NOT EXISTS editorial_difficulty_label text,
  ADD COLUMN IF NOT EXISTS target_solve_seconds integer,
  ADD COLUMN IF NOT EXISTS expected_completion_rate_min numeric,
  ADD COLUMN IF NOT EXISTS expected_completion_rate_max numeric,
  ADD COLUMN IF NOT EXISTS expected_no_hint_rate_min numeric,
  ADD COLUMN IF NOT EXISTS expected_no_hint_rate_max numeric,
  ADD COLUMN IF NOT EXISTS expected_hint_rate_min numeric,
  ADD COLUMN IF NOT EXISTS expected_hint_rate_max numeric,
  ADD COLUMN IF NOT EXISTS editorial_note text;

-- updated_at triggers for the new tables
CREATE OR REPLACE FUNCTION public.analytics_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS game_catalog_touch ON public.game_catalog;
CREATE TRIGGER game_catalog_touch BEFORE UPDATE ON public.game_catalog
  FOR EACH ROW EXECUTE FUNCTION public.analytics_touch_updated_at();

DROP TRIGGER IF EXISTS analytics_sessions_touch ON public.analytics_sessions;
CREATE TRIGGER analytics_sessions_touch BEFORE UPDATE ON public.analytics_sessions
  FOR EACH ROW EXECUTE FUNCTION public.analytics_touch_updated_at();

DROP TRIGGER IF EXISTS puzzle_attempts_touch ON public.puzzle_attempts;
CREATE TRIGGER puzzle_attempts_touch BEFORE UPDATE ON public.puzzle_attempts
  FOR EACH ROW EXECUTE FUNCTION public.analytics_touch_updated_at();

DROP TRIGGER IF EXISTS analytics_alerts_touch ON public.analytics_alerts;
CREATE TRIGGER analytics_alerts_touch BEFORE UPDATE ON public.analytics_alerts
  FOR EACH ROW EXECUTE FUNCTION public.analytics_touch_updated_at();