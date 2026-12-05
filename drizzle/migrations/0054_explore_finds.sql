CREATE TABLE public.explore_finds (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('districts','ruins')),
  item_key text NOT NULL CHECK (length(item_key) BETWEEN 1 AND 64),
  found_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, item_key)
);
CREATE INDEX explore_finds_user_time_idx ON public.explore_finds (user_id, found_at DESC);
REVOKE ALL ON public.explore_finds FROM anon, authenticated;
GRANT ALL ON public.explore_finds TO service_role;
ALTER TABLE public.explore_finds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No browser access to explore finds" ON public.explore_finds FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);