-- Apply only after the founder migration, first in the test project.
BEGIN;
CREATE TABLE IF NOT EXISTS public.platform_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  intended_domain text NOT NULL DEFAULT 'centralferramentas.online' CHECK (char_length(intended_domain) <= 253),
  announcement text NOT NULL DEFAULT '' CHECK (char_length(announcement) <= 240),
  revision bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.platform_settings(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.platform_settings_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL,
  previous_values jsonb NOT NULL,
  new_values jsonb NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_settings, public.platform_settings_audit FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.read_platform_announcement()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.announcement FROM public.platform_settings s WHERE s.singleton;
$$;
REVOKE ALL ON FUNCTION public.read_platform_announcement() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_platform_announcement() TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.admin_read_settings()
RETURNS TABLE(intended_domain text, announcement text, revision bigint, updated_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT s.intended_domain,s.announcement,s.revision,s.updated_at FROM public.platform_settings s WHERE s.singleton;
END; $$;
REVOKE ALL ON FUNCTION public.admin_read_settings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_read_settings() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_update_settings(p_domain text,p_announcement text,p_revision bigint)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE before_row public.platform_settings%ROWTYPE; after_row public.platform_settings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') OR coalesce(auth.jwt()->>'aal','') <> 'aal2' THEN
    RAISE EXCEPTION 'not_authorized_or_mfa_required' USING ERRCODE='42501';
  END IF;
  p_domain := lower(btrim(p_domain)); p_announcement := btrim(p_announcement);
  IF p_domain IS NULL OR char_length(p_domain)>253 OR p_domain !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' OR p_announcement IS NULL OR char_length(p_announcement)>240 OR p_revision IS NULL THEN
    RAISE EXCEPTION 'invalid_settings' USING ERRCODE='22023';
  END IF;
  SELECT * INTO STRICT before_row FROM public.platform_settings s WHERE s.singleton FOR UPDATE;
  IF before_row.revision <> p_revision THEN RAISE EXCEPTION 'settings_conflict' USING ERRCODE='40001'; END IF;
  IF before_row.intended_domain=p_domain AND before_row.announcement=p_announcement THEN RETURN before_row.revision; END IF;
  UPDATE public.platform_settings s SET intended_domain=p_domain,announcement=p_announcement,revision=s.revision+1,updated_at=now() WHERE s.singleton RETURNING * INTO after_row;
  INSERT INTO public.platform_settings_audit(actor_id,previous_values,new_values) VALUES(auth.uid(),to_jsonb(before_row),to_jsonb(after_row));
  RETURN after_row.revision;
END; $$;
REVOKE ALL ON FUNCTION public.admin_update_settings(text,text,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_settings(text,text,bigint) TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_settings_history()
RETURNS TABLE(id bigint,changed_at timestamptz,previous_values jsonb,new_values jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT a.id,a.changed_at,a.previous_values,a.new_values FROM public.platform_settings_audit a ORDER BY a.id DESC LIMIT 20;
END; $$;
REVOKE ALL ON FUNCTION public.admin_settings_history() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_settings_history() TO authenticated;
COMMIT;
