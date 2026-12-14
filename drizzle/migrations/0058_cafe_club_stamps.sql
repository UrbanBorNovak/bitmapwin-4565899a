CREATE TABLE public.cafe_club_stamps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  stamp_day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, stamp_day)
);
CREATE INDEX cafe_club_stamps_user_idx ON public.cafe_club_stamps (user_id, created_at DESC);
ALTER TABLE public.cafe_club_stamps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cafe stamps deny browser" ON public.cafe_club_stamps FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.cafe_club_stamps FROM anon, authenticated;
GRANT ALL ON public.cafe_club_stamps TO service_role;