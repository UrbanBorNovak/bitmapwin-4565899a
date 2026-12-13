ALTER TABLE public.brc420_deployments
  ADD COLUMN verification_status text NOT NULL DEFAULT 'observed' CHECK (verification_status IN ('observed','audit_required','verified','rejected','unavailable')),
  ADD COLUMN verification_reason text,
  ADD COLUMN royalty_receiver text,
  ADD COLUMN indexed_tip integer,
  ADD COLUMN audit_target bigint NOT NULL DEFAULT 0,
  ADD COLUMN audit_generation integer NOT NULL DEFAULT 0,
  ADD COLUMN audit_next_page integer NOT NULL DEFAULT 1,
  ADD COLUMN verified_supply bigint NOT NULL DEFAULT 0,
  ADD COLUMN verified_at timestamptz,
  ADD COLUMN source_unmoved boolean NOT NULL DEFAULT false,
  ADD COLUMN precedence_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN ownership_verified boolean NOT NULL DEFAULT false;

CREATE TABLE public.brc420_mints (
  deployment_id text NOT NULL REFERENCES public.brc420_deployments(inscription_id) ON DELETE CASCADE,
  audit_generation integer NOT NULL,
  inscription_id text NOT NULL CHECK (inscription_id ~ '^[0-9a-f]{64}i[0-9]+$'),
  block_height integer NOT NULL,
  inscription_index integer NOT NULL CHECK (inscription_index >= 0),
  commit_txid text NOT NULL CHECK (commit_txid ~ '^[0-9a-f]{64}$'),
  commit_royalty_sats bigint NOT NULL CHECK (commit_royalty_sats >= 420),
  verified_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (deployment_id, audit_generation, inscription_id)
);
GRANT SELECT ON public.brc420_mints TO anon, authenticated;
GRANT ALL ON public.brc420_mints TO service_role;
ALTER TABLE public.brc420_mints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public verified mint proofs" ON public.brc420_mints FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX brc420_mints_inscription_idx ON public.brc420_mints (inscription_id);
CREATE INDEX brc420_mints_audit_idx ON public.brc420_mints (deployment_id, audit_generation, block_height, inscription_index);
COMMENT ON TABLE public.brc420_deployments IS 'BRC-420 deployments with chain checks against a fully covered public index. Paid minting requires verified precedence, historical ownership, royalty receiver and complete audited supply.';
COMMENT ON TABLE public.brc420_mints IS 'Server-verified BRC-420 mint evidence: exact reveal envelope plus the required creator royalty in its commit transaction. Public read; trusted verification routines only write.';