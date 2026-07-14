DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'daily_matches_public'
      AND c.relkind = 'v'
  ) THEN
    EXECUTE 'ALTER VIEW public.daily_matches_public SET (security_invoker = true)';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'daily_matches'
      AND c.relkind = 'v'
  ) THEN
    EXECUTE 'ALTER VIEW public.daily_matches SET (security_invoker = true)';
  END IF;
END
$$;

NOTIFY pgrst, 'reload schema';
