CREATE OR REPLACE FUNCTION public.top5_editorial_norm(p text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT regexp_replace(
    translate(lower(coalesce(p, '')),
      'čćšžđáàâäãåéèêëíìîïóòôöõúùûüýñçßø',
      'ccszdaaaaaaeeeeiiiiooooouuuuyncso'),
    '[\s[:punct:]’‘“”„«»–—]+', '', 'g')
$$;
REVOKE ALL ON FUNCTION public.top5_editorial_norm(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.top5_editorial_norm(text) TO service_role;