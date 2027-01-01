DO $$
DECLARE
  has_pending_rows BOOLEAN;
BEGIN
  IF to_regclass('public.pending_signups') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.pending_signups)'
      INTO has_pending_rows;

    IF has_pending_rows THEN
      RAISE NOTICE 'Keeping pending_signups because it contains data';
    ELSE
      DROP TABLE public.pending_signups;
    END IF;
  END IF;
END;
$$;
