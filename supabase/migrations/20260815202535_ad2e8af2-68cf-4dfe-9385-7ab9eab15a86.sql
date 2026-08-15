INSERT INTO public.game_catalog (game_key, display_name, is_active, is_daily, counts_toward_daily_goal, daily_order, legacy_aliases, brand_color)
VALUES
  ('mini',   'Mini križanka',        true, false, false, NULL, '{}', 'mini'),
  ('midi',   'Midi križanka',        true, false, false, NULL, '{}', 'midi'),
  ('skandi', 'Velika skandinavka',   true, false, false, NULL, '{}', 'skandi')
ON CONFLICT (game_key) DO UPDATE
  SET display_name = EXCLUDED.display_name,
      is_active = EXCLUDED.is_active,
      is_daily = EXCLUDED.is_daily,
      counts_toward_daily_goal = EXCLUDED.counts_toward_daily_goal,
      brand_color = EXCLUDED.brand_color;