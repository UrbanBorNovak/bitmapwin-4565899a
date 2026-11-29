DROP POLICY IF EXISTS coin_events_host_insert ON public.coin_events;
DROP POLICY IF EXISTS coin_events_host_update ON public.coin_events;
REVOKE INSERT, UPDATE, DELETE ON public.coin_events FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.shadow_post_whisper(_slug text, _commitment text, _nullifier text, _content text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  ev_id uuid;
BEGIN
  SELECT e.id INTO ev_id FROM public.shadow_events e
    JOIN public.shadow_commitments c ON c.event_id = e.id
   WHERE e.slug = _slug AND c.commitment_hash = _commitment AND e.is_active = true;
  IF ev_id IS NULL THEN RETURN false; END IF;
  INSERT INTO public.shadow_whispers (event_id, nullifier_hash, content)
  VALUES (ev_id, _nullifier, _content);
  RETURN true;
END;
$function$;