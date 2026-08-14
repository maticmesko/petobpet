ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS site_host text;
ALTER TABLE public.analytics_sessions ADD COLUMN IF NOT EXISTS site_host text;
CREATE INDEX IF NOT EXISTS analytics_events_site_host_idx ON public.analytics_events (analytics_day, site_host);

CREATE OR REPLACE FUNCTION public.analytics_site_hosts(p_from date, p_to date, p_include_internal boolean DEFAULT false)
RETURNS TABLE(site_host text, environment text, pageviews bigint, visitors bigint, sessions bigint, game_starts bigint, completions bigint, five_of_five bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  select
    coalesce(e.site_host, '(neznano)') as site_host,
    e.environment,
    count(*) filter (where e.event_name = 'page_viewed') as pageviews,
    count(distinct e.identity_key) as visitors,
    count(distinct e.session_id) as sessions,
    count(*) filter (where e.event_name in ('puzzle_started','replay_started')) as game_starts,
    count(*) filter (where e.event_name = 'puzzle_completed') as completions,
    count(*) filter (where e.event_name = 'daily_5of5_completed') as five_of_five
  from public.analytics_events e
  where e.analytics_day between p_from and p_to
    and (p_include_internal or e.is_internal = false)
  group by 1, 2
  order by visitors desc
$$;

REVOKE ALL ON FUNCTION public.analytics_site_hosts(date, date, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.analytics_site_hosts(date, date, boolean) TO service_role;