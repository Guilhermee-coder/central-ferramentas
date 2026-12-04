-- Aplicar somente após validar a nova tela de 2FA em ambiente de testes.
BEGIN;
CREATE OR REPLACE FUNCTION public.affiliate_admin_overview()
RETURNS TABLE(referral_code text, status text, referrals_total bigint, pending_cents bigint, available_cents bigint, paid_cents bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT a.referral_code, a.status, count(DISTINCT r.id),
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status = 'pending'), 0),
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status = 'available'), 0),
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status = 'paid'), 0)
  FROM public.affiliates a LEFT JOIN public.referrals r ON r.affiliate_user_id = a.user_id
  LEFT JOIN public.commissions c ON c.referral_id = r.id
  GROUP BY a.user_id, a.referral_code, a.status ORDER BY a.referral_code;
END; $$;
REVOKE ALL ON FUNCTION public.affiliate_admin_overview() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.affiliate_admin_overview() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_platform_counts()
RETURNS TABLE(users_total bigint, partners_total bigint, referrals_total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT (SELECT count(*) FROM auth.users), (SELECT count(*) FROM public.affiliates), (SELECT count(*) FROM public.referrals);
END; $$;
REVOKE ALL ON FUNCTION public.admin_platform_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_platform_counts() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_read_settings()
RETURNS TABLE(intended_domain text, announcement text, revision bigint, updated_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT s.intended_domain,s.announcement,s.revision,s.updated_at FROM public.platform_settings s WHERE s.singleton;
END; $$;
REVOKE ALL ON FUNCTION public.admin_read_settings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_read_settings() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_settings_history()
RETURNS TABLE(id bigint,changed_at timestamptz,previous_values jsonb,new_values jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT a.id,a.changed_at,a.previous_values,a.new_values FROM public.platform_settings_audit a ORDER BY a.id DESC LIMIT 20;
END; $$;
REVOKE ALL ON FUNCTION public.admin_settings_history() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_settings_history() TO authenticated;
COMMIT;
