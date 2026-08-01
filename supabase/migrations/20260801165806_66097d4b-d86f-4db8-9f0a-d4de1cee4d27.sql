-- ============================================================
-- Aggregation functions for Top5ob5 admin analytics
-- All are SECURITY DEFINER + revoked from PUBLIC/anon/authenticated:
-- only the server (service_role) may call them.
-- ============================================================

-- ---------- helper: clean canonical attempts ----------
CREATE OR REPLACE VIEW public.v_clean_attempts AS
SELECT a.*
FROM public.puzzle_attempts a
WHERE a.attempt_mode = 'canonical'
  AND a.is_internal = false
  AND a.environment = 'production';

CREATE OR REPLACE VIEW public.v_clean_events AS
SELECT e.*
FROM public.analytics_events e
WHERE e.is_internal = false
  AND e.environment = 'production';

CREATE OR REPLACE VIEW public.v_clean_sessions AS
SELECT s.*
FROM public.analytics_sessions s
WHERE s.is_internal = false
  AND s.environment = 'production';

REVOKE ALL ON public.v_clean_attempts, public.v_clean_events, public.v_clean_sessions FROM PUBLIC;
GRANT SELECT ON public.v_clean_attempts, public.v_clean_events, public.v_clean_sessions TO service_role;

-- ---------- 1. daily overview ----------
CREATE OR REPLACE FUNCTION public.analytics_daily_overview(p_day date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev AS (SELECT * FROM public.v_clean_events WHERE analytics_day = p_day),
att AS (SELECT * FROM public.v_clean_attempts WHERE analytics_day = p_day AND is_daily = true),
sess AS (SELECT * FROM public.v_clean_sessions WHERE analytics_day = p_day),
per_identity AS (
  SELECT identity_key,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed_games,
         COUNT(*) AS started_games
  FROM att GROUP BY identity_key
)
SELECT jsonb_build_object(
  'analytics_day', p_day,
  'unique_visitors', (SELECT COUNT(DISTINCT identity_key) FROM ev),
  'homepage_visitors', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name = 'homepage_viewed'),
  'sessions', (SELECT COUNT(*) FROM sess),
  'new_visitors', (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE is_new_visitor),
  'returning_visitors', (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE is_new_visitor IS FALSE),
  'active_solvers', (SELECT COUNT(DISTINCT identity_key) FROM att),
  'game_starts', (SELECT COUNT(*) FROM att),
  'game_completions', (SELECT COUNT(*) FROM att WHERE status = 'completed'),
  'avg_completed_per_solver', (SELECT ROUND(AVG(completed_games)::numeric, 2) FROM per_identity),
  'completion_distribution', (
    SELECT COALESCE(jsonb_object_agg(completed_games::text, c), '{}'::jsonb)
    FROM (SELECT completed_games, COUNT(*) c FROM per_identity GROUP BY completed_games) d
  ),
  'five_of_five_count', (SELECT COUNT(*) FROM per_identity WHERE completed_games >= 5),
  'five_of_five_rate', (
    SELECT CASE WHEN COUNT(*) = 0 THEN NULL
      ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE completed_games >= 5) / COUNT(*), 1) END
    FROM per_identity
  ),
  'median_total_active_ms', (
    SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_ms)
    FROM (SELECT identity_key, SUM(active_duration_ms) total_ms FROM att
          WHERE active_duration_ms IS NOT NULL GROUP BY identity_key) t
  ),
  'share_clicks', (SELECT COUNT(*) FROM ev WHERE event_name = 'result_share_clicked'),
  'share_success', (SELECT COUNT(*) FROM ev WHERE event_name = 'result_share_success'),
  'open_alerts', (SELECT COUNT(*) FROM public.analytics_alerts WHERE status = 'open'),
  'sample_note', CASE WHEN (SELECT COUNT(*) FROM ev) = 0 THEN 'Podatek ni bil merjen' ELSE NULL END
);
$$;

-- ---------- 2. homepage daily ----------
CREATE OR REPLACE FUNCTION public.analytics_homepage_daily(p_from date, p_to date)
RETURNS TABLE (
  analytics_day date,
  pageviews bigint,
  unique_visitors bigint,
  sessions bigint,
  new_visitors bigint,
  returning_visitors bigint,
  engaged_sessions bigint,
  bounce_sessions bigint,
  median_active_ms numeric,
  card_impressions bigint,
  game_selections bigint,
  meaningful_starts bigint,
  first_completions bigint,
  five_of_five bigint,
  share_success bigint,
  pwa_prompts bigint,
  pwa_installs bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev AS (SELECT * FROM public.v_clean_events WHERE analytics_day BETWEEN p_from AND p_to),
sess AS (SELECT * FROM public.v_clean_sessions WHERE analytics_day BETWEEN p_from AND p_to),
att AS (SELECT * FROM public.v_clean_attempts WHERE analytics_day BETWEEN p_from AND p_to AND is_daily = true),
days AS (SELECT DISTINCT analytics_day FROM ev)
SELECT d.analytics_day,
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'homepage_viewed'),
  (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'homepage_viewed'),
  (SELECT COUNT(*) FROM sess WHERE sess.analytics_day = d.analytics_day),
  (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_new_visitor),
  (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_new_visitor IS FALSE),
  (SELECT COUNT(*) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_engaged),
  (SELECT COUNT(*) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_engaged IS FALSE AND game_start_count = 0),
  (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY active_duration_ms)
     FROM sess WHERE sess.analytics_day = d.analytics_day AND active_duration_ms IS NOT NULL),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'game_card_impression'),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'game_selected'),
  (SELECT COUNT(*) FROM att WHERE att.analytics_day = d.analytics_day),
  (SELECT COUNT(DISTINCT identity_key) FROM att WHERE att.analytics_day = d.analytics_day AND status = 'completed'),
  (SELECT COUNT(*) FROM (SELECT identity_key FROM att WHERE att.analytics_day = d.analytics_day AND status='completed'
                          GROUP BY identity_key HAVING COUNT(*) >= 5) x),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'result_share_success'),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'pwa_install_prompt_shown'),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'pwa_installed')
FROM days d
ORDER BY d.analytics_day;
$$;

-- ---------- 3. homepage card performance ----------
CREATE OR REPLACE FUNCTION public.analytics_card_performance(p_from date, p_to date)
RETURNS TABLE (
  game_key text,
  impressions bigint,
  unique_viewers bigint,
  selections bigint,
  ctr numeric,
  meaningful_starts bigint,
  impression_to_start numeric,
  completions bigint,
  avg_position numeric,
  first_selected bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev AS (SELECT * FROM public.v_clean_events WHERE analytics_day BETWEEN p_from AND p_to),
imp AS (SELECT game_key, COUNT(*) c, COUNT(DISTINCT identity_key) u,
               AVG(NULLIF((properties->>'position')::numeric, NULL)) pos
        FROM ev WHERE event_name='game_card_impression' AND game_key IS NOT NULL GROUP BY game_key),
sel AS (SELECT game_key, COUNT(*) c FROM ev WHERE event_name='game_selected' AND game_key IS NOT NULL GROUP BY game_key),
att AS (SELECT game_key, COUNT(*) starts, COUNT(*) FILTER (WHERE status='completed') comps
        FROM public.v_clean_attempts WHERE analytics_day BETWEEN p_from AND p_to GROUP BY game_key),
firsts AS (
  SELECT game_key, COUNT(*) c FROM (
    SELECT DISTINCT ON (identity_key, analytics_day) identity_key, analytics_day, game_key
    FROM ev WHERE event_name='game_selected' AND game_key IS NOT NULL
    ORDER BY identity_key, analytics_day, received_at_server
  ) f GROUP BY game_key
)
SELECT g.game_key,
  COALESCE(imp.c, 0), COALESCE(imp.u, 0), COALESCE(sel.c, 0),
  CASE WHEN COALESCE(imp.c,0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(sel.c,0) / imp.c, 1) END,
  COALESCE(att.starts, 0),
  CASE WHEN COALESCE(imp.c,0) = 0 THEN NULL ELSE ROUND(100.0 * COALESCE(att.starts,0) / imp.c, 1) END,
  COALESCE(att.comps, 0),
  ROUND(COALESCE(imp.pos, 0), 2),
  COALESCE(firsts.c, 0)
FROM public.game_catalog g
LEFT JOIN imp ON imp.game_key = g.game_key
LEFT JOIN sel ON sel.game_key = g.game_key
LEFT JOIN att ON att.game_key = g.game_key
LEFT JOIN firsts ON firsts.game_key = g.game_key
WHERE g.is_active
ORDER BY g.daily_order NULLS LAST, g.game_key;
$$;

-- ---------- 4. per-game edition metrics (pooled, reusable window) ----------
CREATE OR REPLACE FUNCTION public.analytics_game_window(
  p_game text,
  p_from date,
  p_to date
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH att AS (
  SELECT * FROM public.v_clean_attempts
  WHERE game_key = public.canonical_game_key(p_game)
    AND edition_date BETWEEN p_from AND p_to
),
tech AS (
  SELECT COUNT(DISTINCT identity_key) AS affected, COUNT(*) AS errors
  FROM public.v_clean_events
  WHERE game_key = public.canonical_game_key(p_game)
    AND edition_date BETWEEN p_from AND p_to
    AND event_name IN ('frontend_error','api_error','database_error','audio_load_failed','audio_play_failed')
),
fb AS (
  SELECT
    AVG(CASE difficulty_rating WHEN 'too_easy' THEN 1 WHEN 'just_right' THEN 2 WHEN 'too_hard' THEN 3 END) AS difficulty_score,
    AVG(CASE enjoyment_rating WHEN 'dislike' THEN 1 WHEN 'okay' THEN 2 WHEN 'love' THEN 3 END) AS enjoyment_score,
    COUNT(*) AS responses
  FROM public.puzzle_feedback
  WHERE game_key = public.canonical_game_key(p_game)
    AND edition_date BETWEEN p_from AND p_to
    AND is_internal = false
),
editions AS (SELECT COUNT(DISTINCT edition_date) n FROM att)
SELECT jsonb_build_object(
  'game_key', public.canonical_game_key(p_game),
  'from', p_from,
  'to', p_to,
  'editions', (SELECT n FROM editions),
  'starts', (SELECT COUNT(*) FROM att),
  'unique_starters', (SELECT COUNT(DISTINCT identity_key) FROM att),
  'completions', (SELECT COUNT(*) FROM att WHERE status='completed'),
  'completion_rate', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status='completed')/COUNT(*),1) END FROM att),
  'no_hint_completions', (SELECT COUNT(*) FROM att WHERE status='completed' AND COALESCE(used_hint,false)=false),
  'no_hint_rate_of_starters', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status='completed' AND COALESCE(used_hint,false)=false)/COUNT(*),1) END FROM att),
  'no_hint_share_of_completions', (SELECT CASE WHEN COUNT(*) FILTER (WHERE status='completed')=0 THEN NULL
      ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status='completed' AND COALESCE(used_hint,false)=false)/COUNT(*) FILTER (WHERE status='completed'),1) END FROM att),
  'median_active_ms', (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY active_duration_ms) FROM att WHERE active_duration_ms IS NOT NULL),
  'p25_active_ms', (SELECT PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY active_duration_ms) FROM att WHERE active_duration_ms IS NOT NULL),
  'p75_active_ms', (SELECT PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY active_duration_ms) FROM att WHERE active_duration_ms IS NOT NULL),
  'time_sample', (SELECT COUNT(*) FROM att WHERE active_duration_ms IS NOT NULL),
  'hint_usage_rate', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE COALESCE(used_hint,false))/COUNT(*),1) END FROM att),
  'total_hints', (SELECT SUM(hint_count) FROM att),
  'avg_hints_per_starter', (SELECT ROUND(AVG(COALESCE(hint_count,0))::numeric,2) FROM att),
  'avg_hints_among_users', (SELECT ROUND(AVG(hint_count)::numeric,2) FROM att WHERE COALESCE(used_hint,false)),
  'avg_mistakes_per_starter', (SELECT ROUND(AVG(COALESCE(mistake_count,0))::numeric,2) FROM att),
  'avg_mistakes_per_completion', (SELECT ROUND(AVG(COALESCE(mistake_count,0))::numeric,2) FROM att WHERE status='completed'),
  'early_exits', (SELECT COUNT(*) FROM att WHERE early_exit),
  'early_exit_rate', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE early_exit)/COUNT(*),1) END FROM att),
  'inactive_exits', (SELECT COUNT(*) FROM att WHERE status IN ('in_progress','expired_abandoned') AND last_activity_at < now() - interval '30 minutes'),
  'abandoned', (SELECT COUNT(*) FROM att WHERE status <> 'completed' AND edition_date < public.analytics_day(now())),
  'abandonment_rate', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status <> 'completed' AND edition_date < public.analytics_day(now()))/COUNT(*),1) END FROM att),
  'resumes', (SELECT COALESCE(SUM(resumed_count),0) FROM att),
  'resume_rate', (SELECT CASE WHEN COUNT(*) FILTER (WHERE exit_stage IS NOT NULL)=0 THEN NULL
      ELSE ROUND(100.0*COUNT(*) FILTER (WHERE resumed_count > 0)/COUNT(*) FILTER (WHERE exit_stage IS NOT NULL),1) END FROM att),
  'technical_errors', (SELECT errors FROM tech),
  'technical_affected', (SELECT affected FROM tech),
  'technical_error_rate', (SELECT CASE WHEN (SELECT COUNT(DISTINCT identity_key) FROM att)=0 THEN NULL
      ELSE ROUND(100.0*(SELECT affected FROM tech)/(SELECT COUNT(DISTINCT identity_key) FROM att),1) END),
  'difficulty_score', (SELECT ROUND(difficulty_score::numeric,2) FROM fb),
  'enjoyment_score', (SELECT ROUND(enjoyment_score::numeric,2) FROM fb),
  'feedback_responses', (SELECT responses FROM fb),
  'measured', (SELECT COUNT(*) > 0 FROM att)
);
$$;

-- ---------- 5. today's five games + same-game 7/28 baselines ----------
CREATE OR REPLACE FUNCTION public.analytics_daily_five(p_day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb := '[]'::jsonb;
  g record;
  today jsonb;
  b7 jsonb;
  b28 jsonb;
  d7_from date;
  d28_from date;
BEGIN
  d7_from := p_day - 7;
  d28_from := p_day - 28;
  FOR g IN
    SELECT game_key, display_name, daily_order, brand_color
    FROM public.game_catalog
    WHERE is_daily AND counts_toward_daily_goal AND is_active
    ORDER BY daily_order
  LOOP
    today := public.analytics_game_window(g.game_key, p_day, p_day);
    -- baselines exclude the current edition
    b7  := public.analytics_game_window(g.game_key, d7_from, p_day - 1);
    b28 := public.analytics_game_window(g.game_key, d28_from, p_day - 1);
    result := result || jsonb_build_array(jsonb_build_object(
      'game_key', g.game_key,
      'display_name', g.display_name,
      'daily_order', g.daily_order,
      'brand_color', g.brand_color,
      'today', today,
      'baseline_7d', b7,
      'baseline_28d', b28
    ));
  END LOOP;
  RETURN jsonb_build_object('analytics_day', p_day, 'games', result);
END;
$$;

-- ---------- 6. realtime ----------
CREATE OR REPLACE FUNCTION public.analytics_realtime()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev5 AS (SELECT * FROM public.v_clean_events WHERE received_at_server > now() - interval '5 minutes'),
ev30 AS (SELECT * FROM public.v_clean_events WHERE received_at_server > now() - interval '30 minutes')
SELECT jsonb_build_object(
  'active_5m', (SELECT COUNT(DISTINCT identity_key) FROM ev5),
  'active_30m', (SELECT COUNT(DISTINCT identity_key) FROM ev30),
  'pages', (SELECT COALESCE(jsonb_object_agg(page_path, c), '{}'::jsonb) FROM
             (SELECT page_path, COUNT(DISTINCT identity_key) c FROM ev5 WHERE page_path IS NOT NULL GROUP BY page_path) t),
  'games_in_progress', (SELECT COALESCE(jsonb_object_agg(game_key, c), '{}'::jsonb) FROM
             (SELECT game_key, COUNT(*) c FROM public.v_clean_attempts
               WHERE status IN ('started','in_progress') AND last_activity_at > now() - interval '30 minutes'
               GROUP BY game_key) t),
  'devices', (SELECT COALESCE(jsonb_object_agg(COALESCE(device_category,'neznano'), c), '{}'::jsonb) FROM
             (SELECT device_category, COUNT(DISTINCT identity_key) c FROM ev30 GROUP BY device_category) t),
  'sources', (SELECT COALESCE(jsonb_object_agg(COALESCE(referrer_domain,'neposredno'), c), '{}'::jsonb) FROM
             (SELECT referrer_domain, COUNT(DISTINCT identity_key) c FROM ev30 GROUP BY referrer_domain) t),
  'as_of', now()
);
$$;

-- ---------- 7. traffic sources ----------
CREATE OR REPLACE FUNCTION public.analytics_traffic_sources(p_from date, p_to date)
RETURNS TABLE (
  source text,
  medium text,
  campaign text,
  referrer_domain text,
  visitors bigint,
  sessions bigint,
  game_starts bigint,
  completions bigint,
  avg_completed numeric,
  five_of_five bigint,
  shares bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH sess AS (SELECT * FROM public.v_clean_sessions WHERE analytics_day BETWEEN p_from AND p_to),
shares AS (
  SELECT session_id, COUNT(*) AS share_count
  FROM public.v_clean_events
  WHERE analytics_day BETWEEN p_from AND p_to AND event_name = 'result_share_success'
  GROUP BY session_id
)
SELECT COALESCE(s.utm_source, CASE WHEN s.referrer_domain IS NULL THEN 'neposredno' ELSE 'referral' END) AS source,
       COALESCE(s.utm_medium, '—'),
       COALESCE(s.utm_campaign, '—'),
       COALESCE(s.referrer_domain, '—'),
       COUNT(DISTINCT s.identity_key),
       COUNT(*),
       COALESCE(SUM(s.game_start_count), 0),
       COALESCE(SUM(s.game_completion_count), 0),
       ROUND(AVG(s.game_completion_count)::numeric, 2),
       COUNT(*) FILTER (WHERE s.produced_5of5),
       COALESCE(SUM(sh.share_count), 0)
FROM sess s
LEFT JOIN shares sh ON sh.session_id = s.session_id
GROUP BY 1,2,3,4
ORDER BY 5 DESC;
$$;

-- ---------- 8. route analytics ----------
CREATE OR REPLACE FUNCTION public.analytics_routes(p_from date, p_to date)
RETURNS TABLE (
  page_path text,
  pageviews bigint,
  unique_visitors bigint,
  entrances bigint,
  exits bigint,
  technical_errors bigint,
  error_rate numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev AS (SELECT * FROM public.v_clean_events WHERE analytics_day BETWEEN p_from AND p_to)
SELECT p.page_path,
  COUNT(*) FILTER (WHERE p.event_name='page_viewed'),
  COUNT(DISTINCT p.identity_key),
  (SELECT COUNT(*) FROM public.v_clean_sessions s WHERE s.analytics_day BETWEEN p_from AND p_to AND s.landing_page = p.page_path),
  (SELECT COUNT(*) FROM public.v_clean_sessions s WHERE s.analytics_day BETWEEN p_from AND p_to AND s.exit_page = p.page_path),
  COUNT(*) FILTER (WHERE p.event_name IN ('frontend_error','api_error','database_error')),
  CASE WHEN COUNT(DISTINCT p.identity_key)=0 THEN NULL ELSE
    ROUND(100.0 * COUNT(DISTINCT p.identity_key) FILTER (WHERE p.event_name IN ('frontend_error','api_error','database_error'))
      / COUNT(DISTINCT p.identity_key), 1) END
FROM ev p
WHERE p.page_path IS NOT NULL
GROUP BY p.page_path
ORDER BY 2 DESC;
$$;

-- ---------- 9. funnel ----------
CREATE OR REPLACE FUNCTION public.analytics_funnel(p_from date, p_to date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev AS (SELECT * FROM public.v_clean_events WHERE analytics_day BETWEEN p_from AND p_to),
att AS (SELECT * FROM public.v_clean_attempts WHERE analytics_day BETWEEN p_from AND p_to AND is_daily = true),
comp AS (SELECT identity_key, COUNT(*) c FROM att WHERE status='completed' GROUP BY identity_key)
SELECT jsonb_build_object(
  'homepage_viewed', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name='homepage_viewed'),
  'card_seen', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name='game_card_impression'),
  'game_selected', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name='game_selected'),
  'game_started', (SELECT COUNT(DISTINCT identity_key) FROM att),
  'first_completion', (SELECT COUNT(*) FROM comp WHERE c >= 1),
  'three_completions', (SELECT COUNT(*) FROM comp WHERE c >= 3),
  'five_of_five', (SELECT COUNT(*) FROM comp WHERE c >= 5),
  'shared', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name='result_share_success')
);
$$;

-- ---------- 10. retention cohorts ----------
CREATE OR REPLACE FUNCTION public.analytics_retention(p_from date, p_to date)
RETURNS TABLE (
  cohort_day date,
  cohort_size bigint,
  d1 bigint,
  d2 bigint,
  d7 bigint,
  d14 bigint,
  d30 bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH firsts AS (
  SELECT identity_key, MIN(analytics_day) AS cohort_day
  FROM public.v_clean_attempts GROUP BY identity_key
),
activity AS (SELECT DISTINCT identity_key, analytics_day FROM public.v_clean_attempts),
c AS (SELECT * FROM firsts WHERE cohort_day BETWEEN p_from AND p_to)
SELECT c.cohort_day,
  COUNT(*),
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM activity a WHERE a.identity_key=c.identity_key AND a.analytics_day = c.cohort_day + 1)),
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM activity a WHERE a.identity_key=c.identity_key AND a.analytics_day = c.cohort_day + 2)),
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM activity a WHERE a.identity_key=c.identity_key AND a.analytics_day = c.cohort_day + 7)),
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM activity a WHERE a.identity_key=c.identity_key AND a.analytics_day = c.cohort_day + 14)),
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM activity a WHERE a.identity_key=c.identity_key AND a.analytics_day = c.cohort_day + 30))
FROM c
GROUP BY c.cohort_day
ORDER BY c.cohort_day;
$$;

-- ---------- 11. technical health ----------
CREATE OR REPLACE FUNCTION public.analytics_technical_health(p_from date, p_to date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH ev AS (SELECT * FROM public.v_clean_events WHERE analytics_day BETWEEN p_from AND p_to)
SELECT jsonb_build_object(
  'frontend_errors', (SELECT COUNT(*) FROM ev WHERE event_name='frontend_error'),
  'api_errors', (SELECT COUNT(*) FROM ev WHERE event_name='api_error'),
  'database_errors', (SELECT COUNT(*) FROM ev WHERE event_name='database_error'),
  'audio_load_failed', (SELECT COUNT(*) FROM ev WHERE event_name='audio_load_failed'),
  'audio_play_failed', (SELECT COUNT(*) FROM ev WHERE event_name='audio_play_failed'),
  'share_failed', (SELECT COUNT(*) FROM ev WHERE event_name='share_failed'),
  'offline_sessions', (SELECT COUNT(DISTINCT session_id) FROM ev WHERE event_name='offline_state_detected'),
  'affected_players', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name IN ('frontend_error','api_error','database_error','audio_load_failed','audio_play_failed')),
  'web_vitals', (SELECT COALESCE(jsonb_object_agg(metric, val), '{}'::jsonb) FROM (
      SELECT properties->>'metric' AS metric,
             ROUND(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY (properties->>'value')::numeric)::numeric, 1) AS val
      FROM ev WHERE event_name='web_vitals_measured' AND properties ? 'metric' AND properties ? 'value'
      GROUP BY 1) t),
  'errors_by_version', (SELECT COALESCE(jsonb_object_agg(COALESCE(app_version,'neznano'), c), '{}'::jsonb) FROM
      (SELECT app_version, COUNT(*) c FROM ev WHERE event_name='frontend_error' GROUP BY app_version) t)
);
$$;

-- ---------- 12. data quality ----------
CREATE OR REPLACE FUNCTION public.analytics_data_quality()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
SELECT jsonb_build_object(
  'duplicate_canonical_attempts', (
    SELECT COUNT(*) FROM (SELECT identity_key, game_key, edition_date FROM public.puzzle_attempts
      WHERE attempt_mode='canonical' GROUP BY 1,2,3 HAVING COUNT(*) > 1) t),
  'completions_without_start', (
    SELECT COUNT(*) FROM public.puzzle_attempts WHERE status='completed' AND started_at IS NULL),
  'events_without_puzzle_id', (
    SELECT COUNT(*) FROM public.analytics_events
      WHERE game_key IS NOT NULL AND puzzle_id IS NULL AND event_name LIKE 'puzzle_%'),
  'occasional_counted_as_daily', (
    SELECT COUNT(*) FROM public.puzzle_attempts a
      JOIN public.game_catalog g ON g.game_key = a.game_key
      WHERE a.is_daily = true AND g.counts_toward_daily_goal = false),
  'preklop_in_daily_five', (
    SELECT COUNT(*) FROM public.game_catalog WHERE game_key='preklop' AND counts_toward_daily_goal),
  'odmev_missing_from_daily', (
    SELECT COUNT(*) FROM public.game_catalog WHERE game_key='odmev' AND counts_toward_daily_goal = false),
  'legacy_flux_rows', (
    SELECT COUNT(*) FROM public.analytics_events WHERE game_key = 'flux'),
  'impossible_times', (
    SELECT COUNT(*) FROM public.puzzle_attempts
      WHERE active_duration_ms IS NOT NULL AND (active_duration_ms < 0 OR active_duration_ms > 6*3600*1000)),
  'active_greater_than_wall', (
    SELECT COUNT(*) FROM public.puzzle_attempts
      WHERE active_duration_ms IS NOT NULL AND wall_duration_ms IS NOT NULL AND active_duration_ms > wall_duration_ms + 2000),
  'stale_in_progress', (
    SELECT COUNT(*) FROM public.puzzle_attempts
      WHERE status IN ('started','in_progress') AND last_activity_at < now() - interval '2 days'),
  'internal_traffic_rows', (
    SELECT COUNT(*) FROM public.analytics_events WHERE is_internal),
  'checked_at', now()
);
$$;

-- ---------- security: server-only ----------
DO $$
DECLARE fn text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'analytics\_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.canonical_game_key(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.canonical_game_key(text) TO service_role;