DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.shiftlog_incidents) THEN
    ALTER SEQUENCE public.shiftlog_incident_seq RESTART;
  END IF;
END $$;