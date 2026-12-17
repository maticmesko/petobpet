CREATE TABLE public.top5_editorial_queue (
  puzzle_date date PRIMARY KEY,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.top5_editorial_queue FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.top5_editorial_queue TO service_role;
ALTER TABLE public.top5_editorial_queue ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.top5_editorial_queue IS
  'Uredniška čakalnica (tedenski uvoz). payload piše uvoz, review_state piše samo urednik v adminu. Brez RLS politik: dostop ima samo service_role.';

-- Uvoz nikoli ne sme pobrisati uredniških odločitev: prazen review_state ob UPDATE ohrani starega.
CREATE FUNCTION public.top5_editorial_queue_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
    IF NEW.review_state = '{}'::jsonb AND OLD.review_state <> '{}'::jsonb THEN
      NEW.review_state := OLD.review_state;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER top5_editorial_queue_guard
BEFORE INSERT OR UPDATE ON public.top5_editorial_queue
FOR EACH ROW EXECUTE FUNCTION public.top5_editorial_queue_guard();

CREATE FUNCTION public.top5_editorial_norm(p text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT regexp_replace(lower(coalesce(p, '')), '[\s[:punct:]]+', '', 'g')
$$;

-- Varno razporedi pesem Odmeva: samo na prazen prihodnji dan, brez zamenjav, premikov ali brisanja.
-- Vpis v daily_song in arhivska številka sta v isti transakciji.
CREATE FUNCTION public.top5_editorial_schedule_song(
  p_date date,
  p_title text,
  p_artist text,
  p_preview_url text,
  p_artwork_url text,
  p_itunes_id bigint,
  p_category text,
  p_clip_start_ms integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/Ljubljana')::date;
  v_other date;
  v_arch record;
  v_number integer;
BEGIN
  IF p_date IS NULL OR p_date <= v_today THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_future');
  END IF;
  IF p_itunes_id IS NULL OR coalesce(btrim(p_title), '') = '' OR coalesce(btrim(p_artist), '') = ''
     OR coalesce(btrim(p_category), '') = '' OR coalesce(p_preview_url, '') !~ '^https://' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_input');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('top5_editorial_schedule_song'));

  IF EXISTS (SELECT 1 FROM public.daily_song WHERE puzzle_date = p_date) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'date_taken');
  END IF;

  SELECT puzzle_date INTO v_other FROM public.daily_song
  WHERE itunes_track_id = p_itunes_id LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'track_used', 'date', v_other);
  END IF;

  SELECT puzzle_date INTO v_other FROM public.daily_song
  WHERE public.top5_editorial_norm(title) = public.top5_editorial_norm(p_title)
    AND public.top5_editorial_norm(artist) = public.top5_editorial_norm(p_artist)
  ORDER BY puzzle_date LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'song_used', 'date', v_other);
  END IF;

  SELECT puzzle_number, publication_date INTO v_arch FROM public.puzzle_archive_entries
  WHERE game_type = 'odmev' AND puzzle_id = p_itunes_id::text;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'archive_exists',
      'date', v_arch.publication_date, 'number', v_arch.puzzle_number);
  END IF;

  SELECT puzzle_number INTO v_arch FROM public.puzzle_archive_entries
  WHERE game_type = 'odmev' AND publication_date = p_date AND deleted_at IS NULL LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'archive_date_taken', 'number', v_arch.puzzle_number);
  END IF;

  INSERT INTO public.daily_song (puzzle_date, title, artist, preview_url, artwork_url, itunes_track_id, category, clip_start_ms)
  VALUES (p_date, btrim(p_title), btrim(p_artist), p_preview_url, p_artwork_url, p_itunes_id, btrim(p_category),
          greatest(coalesce(p_clip_start_ms, 0), 0));

  -- Naslov v arhivu je namig, nikoli naslov pesmi.
  SELECT a.puzzle_number INTO v_number
  FROM public.assign_puzzle_number('odmev', p_itunes_id::text, p_date, btrim(p_category), NULL, 'scheduled') a;

  RETURN jsonb_build_object('ok', true, 'code', 'scheduled', 'number', v_number);
END $$;

REVOKE ALL ON FUNCTION public.top5_editorial_schedule_song(date, text, text, text, text, bigint, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.top5_editorial_schedule_song(date, text, text, text, text, bigint, text, integer) TO service_role;

-- Potrdi misel za prihodnji dan: samo če dan še nima misli; ostali stolpci dneva ostanejo nedotaknjeni.
CREATE FUNCTION public.top5_editorial_approve_quote(p_date date, p_text text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/Ljubljana')::date;
  v_text text := btrim(coalesce(p_text, ''));
  v_existing uuid;
  v_has_row boolean;
  v_quote uuid;
  v_created boolean := false;
BEGIN
  IF p_date IS NULL OR p_date <= v_today THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_future');
  END IF;
  IF char_length(v_text) < 3 OR char_length(v_text) > 500 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_input');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('top5_editorial_approve_quote'));

  SELECT quote_id INTO v_existing FROM public.daily_puzzles WHERE puzzle_date = p_date FOR UPDATE;
  v_has_row := FOUND;
  IF v_has_row AND v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'quote_exists', 'quote_id', v_existing);
  END IF;

  SELECT id INTO v_quote FROM public.praise_lines WHERE btrim(text) = v_text ORDER BY created_at LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO public.praise_lines (text, kind) VALUES (v_text, 'quote') RETURNING id INTO v_quote;
    v_created := true;
  END IF;

  IF v_has_row THEN
    UPDATE public.daily_puzzles SET quote_id = v_quote WHERE puzzle_date = p_date AND quote_id IS NULL;
  ELSE
    INSERT INTO public.daily_puzzles (puzzle_date, quote_id) VALUES (p_date, v_quote);
  END IF;

  RETURN jsonb_build_object('ok', true, 'code', 'approved', 'quote_id', v_quote, 'created', v_created);
END $$;

REVOKE ALL ON FUNCTION public.top5_editorial_approve_quote(date, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.top5_editorial_approve_quote(date, text) TO service_role;
REVOKE ALL ON FUNCTION public.top5_editorial_queue_guard() FROM PUBLIC, anon, authenticated;