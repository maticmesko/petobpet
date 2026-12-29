create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  prefs jsonb not null default '{"daily":true,"streak":true,"news":true,"winback":true}'::jsonb,
  user_agent text,
  enabled boolean not null default true,
  failures integer not null default 0,
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.push_subscriptions from anon, authenticated;
grant all on public.push_subscriptions to service_role;
create index push_subscriptions_player_idx on public.push_subscriptions(player_id);
alter table public.push_subscriptions enable row level security;
-- no policies: only the service role (server) reads and writes it

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  player_id uuid,
  user_id uuid,
  channel text not null check (channel in ('push','email')),
  kind text not null,
  copy_key text,
  game_day date not null,
  status text not null default 'sent' check (status in ('sent','failed','gone')),
  error text,
  clicked_at timestamptz,
  created_at timestamptz not null default now()
);
revoke all on public.notification_log from anon, authenticated;
grant all on public.notification_log to service_role;
create index notification_log_player_day_idx on public.notification_log(player_id, game_day);
create index notification_log_user_day_idx on public.notification_log(user_id, game_day);
create index notification_log_created_idx on public.notification_log(created_at);
alter table public.notification_log enable row level security;
-- no policies

create table if not exists private.app_secrets (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
create or replace function public.get_app_secret(p_key text) returns text
  language sql stable security definer set search_path = private, public
  as $$ select value from private.app_secrets where key = p_key $$;
create or replace function public.set_app_secret_if_absent(p_key text, p_value text) returns text
  language plpgsql security definer set search_path = private, public
  as $$
  begin
    insert into private.app_secrets(key, value) values (p_key, p_value) on conflict (key) do nothing;
    return (select value from private.app_secrets where key = p_key);
  end $$;
revoke all on function public.get_app_secret(text) from public, anon, authenticated;
revoke all on function public.set_app_secret_if_absent(text, text) from public, anon, authenticated;
grant execute on function public.get_app_secret(text) to service_role;
grant execute on function public.set_app_secret_if_absent(text, text) to service_role;

insert into private.cron_config(key, value) values ('notify_token', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;