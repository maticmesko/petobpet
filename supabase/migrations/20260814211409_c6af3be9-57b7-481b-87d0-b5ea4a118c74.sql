UPDATE public.puzzle_archive_entries a
SET title = COALESCE(a.title, e.name), theme = COALESCE(a.theme, e.name)
FROM public.povezave_events e
WHERE a.game_type = 'povezave' AND a.puzzle_id::text = e.id::text AND (a.title IS NULL OR a.theme IS NULL);

UPDATE public.puzzle_archive_entries a
SET title = COALESCE(a.title, e.theme), theme = COALESCE(a.theme, e.theme)
FROM public.casovnica_events e
WHERE a.game_type = 'casovnica' AND a.puzzle_id::text = e.id::text AND (a.title IS NULL OR a.theme IS NULL);

UPDATE public.puzzle_archive_entries a
SET title = COALESCE(a.title, e.theme), theme = COALESCE(a.theme, e.theme)
FROM public.vijuga_events e
WHERE a.game_type = 'vijuga' AND a.puzzle_id::text = e.id::text AND (a.title IS NULL OR a.theme IS NULL);

UPDATE public.puzzle_archive_entries a
SET title = COALESCE(a.title, e.name), theme = COALESCE(a.theme, e.peak, e.name)
FROM public.planinka_events e
WHERE a.game_type = 'planinka' AND a.puzzle_id::text = e.id::text AND (a.title IS NULL OR a.theme IS NULL);

UPDATE public.puzzle_archive_entries a
SET title = COALESCE(a.title, s.title), theme = COALESCE(a.theme, s.artist)
FROM public.daily_song s
WHERE a.game_type = 'odmev' AND a.puzzle_id::text = s.itunes_track_id::text AND (a.title IS NULL OR a.theme IS NULL);