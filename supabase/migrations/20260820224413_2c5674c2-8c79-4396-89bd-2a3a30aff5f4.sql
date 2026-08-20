revoke all on function public.analytics_play_times(date, date, boolean, integer) from public;
revoke all on function public.analytics_play_times(date, date, boolean, integer) from anon;
revoke all on function public.analytics_play_times(date, date, boolean, integer) from authenticated;
grant execute on function public.analytics_play_times(date, date, boolean, integer) to service_role;