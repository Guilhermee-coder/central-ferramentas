-- Instalar primeiro em banco de testes; depende da migração de afiliados v1.
BEGIN;
CREATE TABLE IF NOT EXISTS public.affiliate_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE public.affiliate_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.affiliate_admins FROM PUBLIC, anon, authenticated;
-- A lista de responsáveis só pode ser provisionada por administrador do banco.
CREATE OR REPLACE FUNCTION public.affiliate_admin_overview()
RETURNS TABLE(referral_code text, status text, referrals_total bigint, pending_cents bigint, available_cents bigint, paid_cents bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id = auth.uid()) THEN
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
COMMIT;
