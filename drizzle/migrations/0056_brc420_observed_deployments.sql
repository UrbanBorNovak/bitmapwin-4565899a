CREATE TABLE public.brc420_deployments (
 inscription_id text PRIMARY KEY CHECK (inscription_id ~ '^[0-9a-f]{64}i[0-9]+$'),
 source_id text NOT NULL CHECK (source_id ~ '^[0-9a-f]{64}i[0-9]+$'),
 name text NOT NULL,
 max_supply bigint NOT NULL CHECK (max_supply > 0 AND max_supply <= 9007199254740991),
 price_sats bigint NOT NULL CHECK (price_sats >= 420 AND price_sats <= 9007199254740991),
 price_btc text NOT NULL,
 source_mime text NOT NULL,
 block_height integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.brc420_deployments TO anon, authenticated;
GRANT ALL ON public.brc420_deployments TO service_role;
ALTER TABLE public.brc420_deployments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public deployment observations" ON public.brc420_deployments FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX brc420_deployments_created_idx ON public.brc420_deployments (created_at DESC, inscription_id);
CREATE INDEX brc420_deployments_source_idx ON public.brc420_deployments (source_id);
COMMENT ON TABLE public.brc420_deployments IS 'Confirmed payload observations only. Not a canonical BRC-420 index; deployment precedence, ownership at reveal, royalty receiver and mint supply are not established.';