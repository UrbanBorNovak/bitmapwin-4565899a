DO $migration$
DECLARE
  current_definition text;
  old_branch text := 'IF p_trait IN (''5tx-perfect-punk'',''7tx-perfect-punk'') THEN';
  new_branch text := 'IF p_trait IN (''5tx-perfect-punk'',''7tx-perfect-punk'',''10tx-perfect-punk'',''13tx-perfect-punk'',''17tx-perfect-punk'',''21tx-perfect-punk'',''26tx-perfect-punk'',''43tx-perfect-punk'') THEN';
BEGIN
  SELECT pg_get_functiondef('public.official_trait_bitmaps(text,integer,integer)'::regprocedure) INTO current_definition;
  IF position(old_branch in current_definition) = 0 THEN
    RAISE EXCEPTION 'Expected exact-count punk branch is missing; no trait rules were changed';
  END IF;
  EXECUTE replace(current_definition, old_branch, new_branch);
END;
$migration$;