CREATE OR REPLACE FUNCTION public.assign_puzzle_number(p_game_type text, p_puzzle_id text, p_publication_date date, p_title text DEFAULT NULL::text, p_theme text DEFAULT NULL::text, p_status text DEFAULT 'scheduled'::text)
 RETURNS TABLE(puzzle_number integer, first_time boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_existing_number INTEGER;
  v_next INTEGER;
  v_today DATE := (now() AT TIME ZONE 'Europe/Ljubljana')::DATE;
  v_effective_status TEXT := COALESCE(p_status, 'scheduled');
BEGIN
  IF p_game_type NOT IN ('povezave','casovnica','vijuga','planinka','odmev','flux','mini','midi','skandi') THEN
    RAISE EXCEPTION 'invalid game_type: %', p_game_type;
  END IF;

  IF p_publication_date IS NOT NULL AND p_publication_date <= v_today AND v_effective_status = 'scheduled' THEN
    v_effective_status := 'published';
  END IF;

  SELECT pae.puzzle_number INTO v_existing_number
  FROM public.puzzle_archive_entries pae
  WHERE pae.game_type = p_game_type AND pae.puzzle_id = p_puzzle_id
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.puzzle_archive_entries
    SET publication_date = COALESCE(p_publication_date, publication_date),
        title = COALESCE(p_title, title),
        theme = COALESCE(p_theme, theme),
        status = CASE
          WHEN v_effective_status = 'published' AND status <> 'published' THEN 'published'
          WHEN status IN ('archived','unpublished') THEN status
          ELSE v_effective_status
        END,
        first_published_at = CASE
          WHEN first_published_at IS NULL AND v_effective_status = 'published'
            THEN now()
          ELSE first_published_at
        END
    WHERE game_type = p_game_type AND puzzle_id = p_puzzle_id;
    puzzle_number := v_existing_number;
    first_time := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  UPDATE public.puzzle_number_counters
  SET last_number = last_number + 1
  WHERE game_type = p_game_type
  RETURNING last_number INTO v_next;

  IF NOT FOUND THEN
    INSERT INTO public.puzzle_number_counters (game_type, last_number)
    VALUES (p_game_type, 1)
    RETURNING last_number INTO v_next;
  END IF;

  INSERT INTO public.puzzle_archive_entries (
    game_type, puzzle_id, puzzle_number, publication_date, status,
    title, theme, first_published_at
  ) VALUES (
    p_game_type, p_puzzle_id, v_next, p_publication_date, v_effective_status,
    p_title, p_theme,
    CASE WHEN v_effective_status = 'published' THEN now() ELSE NULL END
  );

  puzzle_number := v_next;
  first_time := TRUE;
  RETURN NEXT;
END;
$function$;

-- Retroaktivna dodelitev številk obstoječim križankam
DO $do$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT cp.id::text AS pid, cp.variant, cp.title, cp.publication_date
    FROM public.crossword_puzzles cp
    LEFT JOIN public.puzzle_archive_entries pae
      ON pae.game_type = cp.variant AND pae.puzzle_id = cp.id::text
    WHERE pae.id IS NULL
    ORDER BY cp.publication_date NULLS LAST, cp.created_at
  LOOP
    PERFORM public.assign_puzzle_number(
      r.variant, r.pid, r.publication_date, r.title, NULL,
      CASE WHEN r.publication_date IS NULL THEN 'draft' ELSE 'scheduled' END
    );
  END LOOP;
END
$do$;