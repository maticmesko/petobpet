
REVOKE EXECUTE ON FUNCTION public.assign_puzzle_number(TEXT, TEXT, DATE, TEXT, TEXT, TEXT) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_puzzle_number(TEXT, TEXT, DATE, TEXT, TEXT, TEXT) TO service_role;
