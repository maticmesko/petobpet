-- Osnovni pogledi, ki ohranijo interni promet (filtriranje se zgodi v funkcijah)
CREATE OR REPLACE VIEW public.v_raw_events WITH (security_invoker = on) AS
  SELECT * FROM public.analytics_events WHERE environment = 'production';
CREATE OR REPLACE VIEW public.v_raw_sessions WITH (security_invoker = on) AS
  SELECT * FROM public.analytics_sessions WHERE environment = 'production';
CREATE OR REPLACE VIEW public.v_raw_attempts WITH (security_invoker = on) AS
  SELECT * FROM public.puzzle_attempts WHERE environment = 'production' AND attempt_mode = 'canonical';

REVOKE ALL ON public.v_raw_events FROM anon, authenticated;
REVOKE ALL ON public.v_raw_sessions FROM anon, authenticated;
REVOKE ALL ON public.v_raw_attempts FROM anon, authenticated;
GRANT SELECT ON public.v_raw_events TO service_role;
GRANT SELECT ON public.v_raw_sessions TO service_role;
GRANT SELECT ON public.v_raw_attempts TO service_role;

DROP FUNCTION IF EXISTS public.analytics_daily_overview(date);
DROP FUNCTION IF EXISTS public.analytics_homepage_daily(date, date);
DROP FUNCTION IF EXISTS public.analytics_game_window(text, date, date);
DROP FUNCTION IF EXISTS public.analytics_daily_five(date);
DROP FUNCTION IF EXISTS public.analytics_card_performance(date, date);
DROP FUNCTION IF EXISTS public.analytics_funnel(date, date);
DROP FUNCTION IF EXISTS public.analytics_technical_health(date, date);
DROP FUNCTION IF EXISTS public.analytics_routes(date, date);
DROP FUNCTION IF EXISTS public.analytics_traffic_sources(date, date);

CREATE FUNCTION public.analytics_daily_overview(p_day date, p_include_internal boolean DEFAULT false)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH ev AS (SELECT * FROM public.v_raw_events WHERE analytics_day = p_day AND (p_include_internal OR is_internal = false)),
att AS (SELECT * FROM public.v_raw_attempts WHERE analytics_day = p_day AND is_daily = true AND (p_include_internal OR is_internal = false)),
att_all AS (SELECT * FROM public.v_raw_attempts WHERE analytics_day = p_day AND (p_include_internal OR is_internal = false)),
sess AS (SELECT * FROM public.v_raw_sessions WHERE analytics_day = p_day AND (p_include_internal OR is_internal = false)),
per_identity AS (
  SELECT identity_key,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed_games,
         COUNT(*) AS started_games
  FROM att GROUP BY identity_key
)
SELECT jsonb_build_object(
  'analytics_day', p_day,
  'include_internal', p_include_internal,
  'unique_visitors', (SELECT COUNT(DISTINCT identity_key) FROM ev),
  'homepage_visitors', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name = 'homepage_viewed'),
  'pageviews', (SELECT COUNT(*) FROM ev WHERE event_name IN ('page_viewed','homepage_viewed')),
  'sessions', (SELECT COUNT(*) FROM sess),
  'new_visitors', (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE is_new_visitor),
  'returning_visitors', (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE is_new_visitor IS FALSE),
  'active_solvers', (SELECT COUNT(DISTINCT identity_key) FROM att_all),
  'game_starts', (SELECT COUNT(*) FROM att),
  'game_completions', (SELECT COUNT(*) FROM att WHERE status = 'completed'),
  'all_game_starts', (SELECT COUNT(*) FROM att_all),
  'all_game_completions', (SELECT COUNT(*) FROM att_all WHERE status = 'completed'),
  'in_progress', (SELECT COUNT(*) FROM att_all WHERE status IN ('started','in_progress')),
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
    FROM (SELECT identity_key, SUM(active_duration_ms) total_ms FROM att_all
          WHERE COALESCE(active_duration_ms, 0) > 0 GROUP BY identity_key) t
  ),
  'median_session_active_ms', (
    SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY active_duration_ms)
    FROM sess WHERE COALESCE(active_duration_ms, 0) > 0
  ),
  'share_clicks', (SELECT COUNT(*) FROM ev WHERE event_name = 'result_share_clicked'),
  'share_success', (SELECT COUNT(*) FROM ev WHERE event_name = 'result_share_success'),
  'open_alerts', (SELECT COUNT(*) FROM public.analytics_alerts WHERE status = 'open'),
  'sample_note', CASE WHEN (SELECT COUNT(*) FROM ev) = 0 THEN 'Podatek ni bil merjen' ELSE NULL END
);
$$;

CREATE FUNCTION public.analytics_homepage_daily(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS TABLE(analytics_day date, pageviews bigint, unique_visitors bigint, sessions bigint,
  new_visitors bigint, returning_visitors bigint, engaged_sessions bigint, bounce_sessions bigint,
  median_active_ms numeric, card_impressions bigint, game_selections bigint, meaningful_starts bigint,
  completions bigint, solvers_with_completion bigint, five_of_five bigint, share_success bigint,
  pwa_prompts bigint, pwa_installs bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH ev AS (SELECT * FROM public.v_raw_events WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)),
sess AS (SELECT * FROM public.v_raw_sessions WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)),
att AS (SELECT * FROM public.v_raw_attempts WHERE analytics_day BETWEEN p_from AND p_to AND is_daily = true AND (p_include_internal OR is_internal = false)),
days AS (SELECT d::date AS analytics_day FROM generate_series(p_from, p_to, interval '1 day') d)
SELECT d.analytics_day,
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name IN ('page_viewed','homepage_viewed')),
  (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE ev.analytics_day = d.analytics_day),
  (SELECT COUNT(*) FROM sess WHERE sess.analytics_day = d.analytics_day),
  (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_new_visitor),
  (SELECT COUNT(DISTINCT identity_key) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_new_visitor IS FALSE),
  (SELECT COUNT(*) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_engaged),
  (SELECT COUNT(*) FROM sess WHERE sess.analytics_day = d.analytics_day AND is_engaged IS FALSE AND game_start_count = 0),
  (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY active_duration_ms)
     FROM sess WHERE sess.analytics_day = d.analytics_day AND COALESCE(active_duration_ms, 0) > 0),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'game_card_impression'),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'game_selected'),
  (SELECT COUNT(*) FROM att WHERE att.analytics_day = d.analytics_day),
  (SELECT COUNT(*) FROM att WHERE att.analytics_day = d.analytics_day AND status = 'completed'),
  (SELECT COUNT(DISTINCT identity_key) FROM att WHERE att.analytics_day = d.analytics_day AND status = 'completed'),
  (SELECT COUNT(*) FROM (SELECT identity_key FROM att WHERE att.analytics_day = d.analytics_day AND status='completed'
                          GROUP BY identity_key HAVING COUNT(*) >= 5) x),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'result_share_success'),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'pwa_install_prompt_shown'),
  (SELECT COUNT(*) FROM ev WHERE ev.analytics_day = d.analytics_day AND event_name = 'pwa_installed')
FROM days d
ORDER BY d.analytics_day;
$$;

CREATE FUNCTION public.analytics_game_window(p_game text, p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH att AS (
  SELECT * FROM public.v_raw_attempts
  WHERE game_key = public.canonical_game_key(p_game)
    AND edition_date BETWEEN p_from AND p_to
    AND (p_include_internal OR is_internal = false)
),
tech AS (
  SELECT COUNT(DISTINCT identity_key) AS affected, COUNT(*) AS errors
  FROM public.v_raw_events
  WHERE game_key = public.canonical_game_key(p_game)
    AND edition_date BETWEEN p_from AND p_to
    AND (p_include_internal OR is_internal = false)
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
    AND (p_include_internal OR is_internal = false)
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
  'internal_starts', (SELECT COUNT(*) FROM public.v_raw_attempts
      WHERE game_key = public.canonical_game_key(p_game) AND edition_date BETWEEN p_from AND p_to AND is_internal),
  'internal_completions', (SELECT COUNT(*) FROM public.v_raw_attempts
      WHERE game_key = public.canonical_game_key(p_game) AND edition_date BETWEEN p_from AND p_to AND is_internal AND status='completed'),
  'completion_rate', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status='completed')/COUNT(*),1) END FROM att),
  'no_hint_completions', (SELECT COUNT(*) FROM att WHERE status='completed' AND COALESCE(used_hint,false)=false),
  'no_hint_rate_of_starters', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status='completed' AND COALESCE(used_hint,false)=false)/COUNT(*),1) END FROM att),
  'no_hint_share_of_completions', (SELECT CASE WHEN COUNT(*) FILTER (WHERE status='completed')=0 THEN NULL
      ELSE ROUND(100.0*COUNT(*) FILTER (WHERE status='completed' AND COALESCE(used_hint,false)=false)/COUNT(*) FILTER (WHERE status='completed'),1) END FROM att),
  'median_active_ms', (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY active_duration_ms) FROM att WHERE COALESCE(active_duration_ms,0) > 0),
  'p25_active_ms', (SELECT PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY active_duration_ms) FROM att WHERE COALESCE(active_duration_ms,0) > 0),
  'p75_active_ms', (SELECT PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY active_duration_ms) FROM att WHERE COALESCE(active_duration_ms,0) > 0),
  'time_sample', (SELECT COUNT(*) FROM att WHERE COALESCE(active_duration_ms,0) > 0),
  'hint_usage_rate', (SELECT CASE WHEN COUNT(*)=0 THEN NULL ELSE ROUND(100.0*COUNT(*) FILTER (WHERE COALESCE(used_hint,false))/COUNT(*),1) END FROM att),
  'total_hints', (SELECT COALESCE(SUM(hint_count),0) FROM att),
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

CREATE FUNCTION public.analytics_daily_five(p_day date, p_include_internal boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  result jsonb := '[]'::jsonb;
  g record;
  today jsonb;
  b7 jsonb;
  b28 jsonb;
BEGIN
  FOR g IN
    SELECT game_key, display_name, daily_order, brand_color
    FROM public.game_catalog
    WHERE is_daily AND counts_toward_daily_goal AND is_active
    ORDER BY daily_order
  LOOP
    today := public.analytics_game_window(g.game_key, p_day, p_day, p_include_internal);
    b7  := public.analytics_game_window(g.game_key, p_day - 7, p_day - 1, p_include_internal);
    b28 := public.analytics_game_window(g.game_key, p_day - 28, p_day - 1, p_include_internal);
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
  RETURN jsonb_build_object('analytics_day', p_day, 'include_internal', p_include_internal, 'games', result);
END;
$$;

CREATE FUNCTION public.analytics_card_performance(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS TABLE(game_key text, impressions bigint, unique_viewers bigint, selections bigint, ctr numeric,
  meaningful_starts bigint, impression_to_start numeric, completions bigint, avg_position numeric, first_selected bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH ev AS (SELECT * FROM public.v_raw_events WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)),
imp AS (SELECT ev.game_key, COUNT(*) c, COUNT(DISTINCT identity_key) u,
               AVG(NULLIF((properties->>'position')::numeric, NULL)) pos
        FROM ev WHERE event_name='game_card_impression' AND ev.game_key IS NOT NULL GROUP BY ev.game_key),
sel AS (SELECT ev.game_key, COUNT(*) c FROM ev WHERE event_name='game_selected' AND ev.game_key IS NOT NULL GROUP BY ev.game_key),
att AS (SELECT a.game_key, COUNT(*) starts, COUNT(*) FILTER (WHERE status='completed') comps
        FROM public.v_raw_attempts a WHERE a.analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR a.is_internal = false) GROUP BY a.game_key),
firsts AS (
  SELECT f.game_key, COUNT(*) c FROM (
    SELECT DISTINCT ON (identity_key, analytics_day) identity_key, analytics_day, ev.game_key
    FROM ev WHERE event_name='game_selected' AND ev.game_key IS NOT NULL
    ORDER BY identity_key, analytics_day, received_at_server
  ) f GROUP BY f.game_key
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

CREATE FUNCTION public.analytics_funnel(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH ev AS (SELECT * FROM public.v_raw_events WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)),
att AS (SELECT * FROM public.v_raw_attempts WHERE analytics_day BETWEEN p_from AND p_to AND is_daily = true AND (p_include_internal OR is_internal = false)),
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

CREATE FUNCTION public.analytics_technical_health(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH ev AS (SELECT * FROM public.v_raw_events WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false))
SELECT jsonb_build_object(
  'frontend_errors', (SELECT COUNT(*) FROM ev WHERE event_name='frontend_error'),
  'api_errors', (SELECT COUNT(*) FROM ev WHERE event_name='api_error'),
  'database_errors', (SELECT COUNT(*) FROM ev WHERE event_name='database_error'),
  'audio_load_failed', (SELECT COUNT(*) FROM ev WHERE event_name='audio_load_failed'),
  'audio_play_failed', (SELECT COUNT(*) FROM ev WHERE event_name='audio_play_failed'),
  'share_failed', (SELECT COUNT(*) FROM ev WHERE event_name='share_failed'),
  'offline_sessions', (SELECT COUNT(DISTINCT session_id) FROM ev WHERE event_name='offline_state_detected'),
  'affected_players', (SELECT COUNT(DISTINCT identity_key) FROM ev WHERE event_name IN ('frontend_error','api_error','database_error','audio_load_failed','audio_play_failed')),
  'stale_attempts', (SELECT COUNT(*) FROM public.v_raw_attempts
      WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)
        AND status IN ('started','in_progress') AND last_activity_at < now() - interval '2 hours'),
  'web_vitals', (SELECT COALESCE(jsonb_object_agg(metric, val), '{}'::jsonb) FROM (
      SELECT properties->>'metric' AS metric,
             ROUND(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY (properties->>'value')::numeric)::numeric, 1) AS val
      FROM ev WHERE event_name='web_vitals_measured' AND properties ? 'metric' AND properties ? 'value'
      GROUP BY 1) t),
  'errors_by_version', (SELECT COALESCE(jsonb_object_agg(COALESCE(app_version,'neznano'), c), '{}'::jsonb) FROM
      (SELECT app_version, COUNT(*) c FROM ev WHERE event_name='frontend_error' GROUP BY app_version) t)
);
$$;

CREATE FUNCTION public.analytics_routes(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS TABLE(page_path text, pageviews bigint, unique_visitors bigint, entrances bigint, exits bigint,
  technical_errors bigint, error_rate numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH ev AS (SELECT * FROM public.v_raw_events WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false))
SELECT p.page_path,
  COUNT(*) FILTER (WHERE p.event_name IN ('page_viewed','homepage_viewed')),
  COUNT(DISTINCT p.identity_key),
  (SELECT COUNT(*) FROM public.v_raw_sessions s WHERE s.analytics_day BETWEEN p_from AND p_to
     AND (p_include_internal OR s.is_internal = false) AND s.landing_page = p.page_path),
  (SELECT COUNT(*) FROM public.v_raw_sessions s WHERE s.analytics_day BETWEEN p_from AND p_to
     AND (p_include_internal OR s.is_internal = false) AND s.exit_page = p.page_path),
  COUNT(*) FILTER (WHERE p.event_name IN ('frontend_error','api_error','database_error')),
  CASE WHEN COUNT(DISTINCT p.identity_key)=0 THEN NULL ELSE
    ROUND(100.0 * COUNT(DISTINCT p.identity_key) FILTER (WHERE p.event_name IN ('frontend_error','api_error','database_error'))
      / COUNT(DISTINCT p.identity_key), 1) END
FROM ev p
WHERE p.page_path IS NOT NULL
GROUP BY p.page_path
ORDER BY 2 DESC;
$$;

CREATE FUNCTION public.analytics_traffic_sources(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS TABLE(source text, medium text, campaign text, referrer_domain text, visitors bigint, sessions bigint,
  game_starts bigint, completions bigint, avg_completed numeric, five_of_five bigint, shares bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH sess AS (SELECT * FROM public.v_raw_sessions WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)),
shares AS (
  SELECT session_id, COUNT(*) AS share_count
  FROM public.v_raw_events
  WHERE analytics_day BETWEEN p_from AND p_to AND (p_include_internal OR is_internal = false)
    AND event_name = 'result_share_success'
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

-- Zbrani dnevnik napak in sumljivih poskusov
CREATE OR REPLACE FUNCTION public.analytics_error_log(p_from date, p_to date, p_include_internal boolean DEFAULT true, p_limit integer DEFAULT 300)
RETURNS TABLE(kind text, occurred_at timestamp with time zone, label text, game_key text, page_path text,
  identity_key text, session_id uuid, device_category text, browser_family text, app_version text,
  is_internal boolean, detail jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
WITH errs AS (
  SELECT 'dogodek'::text AS kind, e.received_at_server AS occurred_at, e.event_name AS label,
         e.game_key, e.page_path, e.identity_key, e.session_id, e.device_category, e.browser_family,
         e.app_version, e.is_internal, e.properties AS detail
  FROM public.v_raw_events e
  WHERE e.analytics_day BETWEEN p_from AND p_to
    AND (p_include_internal OR e.is_internal = false)
    AND e.event_name IN ('frontend_error','api_error','database_error','audio_load_failed',
                         'audio_play_failed','share_failed','offline_state_detected')
),
stale AS (
  SELECT CASE WHEN a.edition_date < public.analytics_day(now()) THEN 'opuscen_poskus' ELSE 'zastal_poskus' END::text,
         a.last_activity_at, ('poskus: ' || a.status)::text, a.game_key, NULL::text, a.identity_key,
         a.source_session_id, NULL::text, NULL::text, NULL::text, a.is_internal,
         jsonb_build_object('status', a.status, 'edition_date', a.edition_date, 'puzzle_id', a.puzzle_id,
           'hints', a.hint_count, 'mistakes', a.mistake_count, 'active_ms', a.active_duration_ms,
           'started_at', a.started_at, 'exit_stage', a.exit_stage)
  FROM public.v_raw_attempts a
  WHERE a.analytics_day BETWEEN p_from AND p_to
    AND (p_include_internal OR a.is_internal = false)
    AND a.status IN ('started','in_progress')
    AND a.last_activity_at < now() - interval '2 hours'
),
weird AS (
  SELECT 'nemogoc_cas'::text, a.last_activity_at, 'sumljiv čas'::text, a.game_key, NULL::text, a.identity_key,
         a.source_session_id, NULL::text, NULL::text, NULL::text, a.is_internal,
         jsonb_build_object('active_ms', a.active_duration_ms, 'wall_ms', a.wall_duration_ms,
           'status', a.status, 'edition_date', a.edition_date)
  FROM public.v_raw_attempts a
  WHERE a.analytics_day BETWEEN p_from AND p_to
    AND (p_include_internal OR a.is_internal = false)
    AND (a.active_duration_ms < 0 OR a.active_duration_ms > 6*3600*1000
         OR (a.active_duration_ms IS NOT NULL AND a.wall_duration_ms IS NOT NULL AND a.active_duration_ms > a.wall_duration_ms + 2000))
),
nodur AS (
  SELECT 'zaključek_brez_časa'::text, COALESCE(a.completed_at, a.last_activity_at), 'zaključek brez izmerjenega časa'::text,
         a.game_key, NULL::text, a.identity_key, a.source_session_id, NULL::text, NULL::text, NULL::text, a.is_internal,
         jsonb_build_object('edition_date', a.edition_date, 'puzzle_id', a.puzzle_id)
  FROM public.v_raw_attempts a
  WHERE a.analytics_day BETWEEN p_from AND p_to
    AND (p_include_internal OR a.is_internal = false)
    AND a.status = 'completed' AND COALESCE(a.active_duration_ms, 0) = 0
)
SELECT * FROM (
  SELECT * FROM errs UNION ALL SELECT * FROM stale UNION ALL SELECT * FROM weird UNION ALL SELECT * FROM nodur
) u
ORDER BY occurred_at DESC
LIMIT p_limit;
$$;

GRANT EXECUTE ON FUNCTION public.analytics_daily_overview(date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_homepage_daily(date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_game_window(text, date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_daily_five(date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_card_performance(date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_funnel(date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_technical_health(date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_routes(date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_traffic_sources(date, date, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.analytics_error_log(date, date, boolean, integer) TO service_role;