create or replace function public.analytics_play_times(
  p_from date,
  p_to date,
  p_include_internal boolean default false,
  p_slot_minutes integer default 60
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with base as (
  select
    e.event_name,
    e.session_id,
    e.identity_key,
    e.attempt_id,
    (e.received_at_server at time zone 'Europe/Ljubljana') as ts_local
  from public.analytics_events e
  where e.analytics_day between p_from and p_to
    and (p_include_internal or e.is_internal = false)
), marked as (
  select
    event_name, session_id, identity_key, attempt_id,
    extract(isodow from ts_local)::int as dow,
    extract(hour from ts_local)::int as hh,
    (floor(
       (extract(hour from ts_local)::int * 60 + extract(minute from ts_local)::int)
       / greatest(coalesce(p_slot_minutes, 60), 5)
     ) * greatest(coalesce(p_slot_minutes, 60), 5))::int as slot_min
  from base
), slots as (
  select
    slot_min,
    lpad((slot_min / 60)::text, 2, '0') || ':' || lpad((slot_min % 60)::text, 2, '0') as slot_label,
    count(*) filter (where event_name = 'page_viewed') as pageviews,
    count(distinct session_id) as sessions,
    count(distinct identity_key) as visitors,
    count(distinct attempt_id) filter (where event_name = 'puzzle_started') as game_starts,
    count(distinct attempt_id) filter (where event_name = 'puzzle_completed') as completions,
    count(*) filter (where event_name = 'session_started') as session_starts
  from marked
  group by 1
), days as (
  select
    dow,
    case dow when 1 then 'ponedeljek' when 2 then 'torek' when 3 then 'sreda'
             when 4 then 'četrtek' when 5 then 'petek' when 6 then 'sobota'
             else 'nedelja' end as day_label,
    count(*) filter (where event_name = 'page_viewed') as pageviews,
    count(distinct session_id) as sessions,
    count(distinct identity_key) as visitors,
    count(distinct attempt_id) filter (where event_name = 'puzzle_started') as game_starts,
    count(distinct attempt_id) filter (where event_name = 'puzzle_completed') as completions
  from marked
  group by 1
), hours as (
  select
    hh,
    count(distinct session_id) as sessions,
    count(distinct attempt_id) filter (where event_name = 'puzzle_started') as game_starts
  from marked
  group by 1
)
select jsonb_build_object(
  'from', p_from,
  'to', p_to,
  'slot_minutes', greatest(coalesce(p_slot_minutes, 60), 5),
  'timezone', 'Europe/Ljubljana',
  'slots', coalesce((select jsonb_agg(to_jsonb(s) order by s.slot_min) from slots s), '[]'::jsonb),
  'weekdays', coalesce((select jsonb_agg(to_jsonb(d) order by d.dow) from days d), '[]'::jsonb),
  'peak_slot', (select slot_label from slots order by game_starts desc, sessions desc, slot_min limit 1),
  'peak_slot_hour', (select hh from hours order by sessions desc, hh limit 1),
  'peak_weekday', (select day_label from days order by game_starts desc, sessions desc, dow limit 1),
  'total_sessions', (select count(distinct session_id) from marked),
  'total_starts', (select count(distinct attempt_id) from marked where event_name = 'puzzle_started')
);
$$;

grant execute on function public.analytics_play_times(date, date, boolean, integer) to service_role;