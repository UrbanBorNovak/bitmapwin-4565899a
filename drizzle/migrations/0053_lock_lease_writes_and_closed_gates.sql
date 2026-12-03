DROP POLICY IF EXISTS "owner or lessee insert leases" ON public.leases;
DROP POLICY IF EXISTS "owner or lessee update leases" ON public.leases;
REVOKE INSERT, UPDATE, DELETE ON public.leases FROM anon, authenticated;
GRANT ALL ON public.leases TO service_role;

CREATE OR REPLACE FUNCTION public.shadow_verify_pass(_slug text, _commitment text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.shadow_commitments c
    JOIN public.shadow_events e ON e.id = c.event_id
    WHERE e.slug = _slug AND c.commitment_hash = _commitment AND e.is_active
  );
$function$;