-- Atualização 05: consultas administrativas. Aplicar primeiro em ambiente de teste.
BEGIN;
CREATE OR REPLACE FUNCTION public.admin_user_directory(p_search text DEFAULT '', p_offset integer DEFAULT 0)
RETURNS TABLE(account_id uuid, email_masked text, registered_at timestamptz, is_premium boolean, is_partner boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2'
    OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') THEN
    RAISE EXCEPTION 'not_authorized_or_mfa_required' USING ERRCODE='42501';
  END IF;
  IF p_search IS NULL OR char_length(p_search)>120 OR p_offset IS NULL OR p_offset<0 OR p_offset>1000000 THEN
    RAISE EXCEPTION 'invalid_filter' USING ERRCODE='22023';
  END IF;
  RETURN QUERY SELECT u.id,
    CASE WHEN u.email IS NULL OR u.email='' THEN '(sem e-mail)' ELSE left(split_part(u.email,'@',1),1)||'***@'||split_part(u.email,'@',2) END,
    u.created_at,
    EXISTS (SELECT 1 FROM public.premium_subscriptions s WHERE s.user_id=u.id AND s.status='active' AND s.paid_until>now()),
    EXISTS (SELECT 1 FROM public.affiliates a WHERE a.user_id=u.id)
  FROM auth.users u
  WHERE p_search='' OR strpos(lower(coalesce(u.email,'')),lower(btrim(p_search)))>0 OR strpos(u.id::text,lower(btrim(p_search)))>0
  ORDER BY u.created_at DESC NULLS LAST,u.id LIMIT 26 OFFSET p_offset;
END; $$;
REVOKE ALL ON FUNCTION public.admin_user_directory(text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_user_directory(text,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_partner_referrals(p_code text,p_offset integer DEFAULT 0)
RETURNS TABLE(referral_id uuid, registered_at timestamptz, pending_cents bigint, available_cents bigint, paid_cents bigint, reversed_cents bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2'
    OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role='founder') THEN
    RAISE EXCEPTION 'not_authorized_or_mfa_required' USING ERRCODE='42501';
  END IF;
  IF p_code IS NULL OR p_code !~ '^[A-Z0-9_-]{4,24}$' OR p_offset IS NULL OR p_offset<0 OR p_offset>1000000 THEN
    RAISE EXCEPTION 'invalid_filter' USING ERRCODE='22023';
  END IF;
  RETURN QUERY SELECT r.id,r.created_at,
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status='pending'),0),
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status='available'),0),
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status='paid'),0),
    coalesce(sum(c.amount_cents) FILTER (WHERE c.status='reversed'),0)
  FROM public.affiliates a JOIN public.referrals r ON r.affiliate_user_id=a.user_id
  LEFT JOIN public.commissions c ON c.referral_id=r.id
  WHERE a.referral_code=p_code GROUP BY r.id,r.created_at
  ORDER BY r.created_at DESC,r.id LIMIT 26 OFFSET p_offset;
END; $$;
REVOKE ALL ON FUNCTION public.admin_partner_referrals(text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_partner_referrals(text,integer) TO authenticated;
COMMIT;
