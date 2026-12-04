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
-- A role pertence ao UUID do usuário, nunca a um email declarado pelo navegador.
ALTER TABLE public.affiliate_admins ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'administrator' CHECK (role IN ('administrator','founder'));
CREATE OR REPLACE FUNCTION public.my_admin_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.role FROM public.affiliate_admins a WHERE a.user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.my_admin_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_admin_role() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_platform_counts()
RETURNS TABLE(users_total bigint, partners_total bigint, referrals_total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT (SELECT count(*) FROM auth.users), (SELECT count(*) FROM public.affiliates), (SELECT count(*) FROM public.referrals);
END; $$;
REVOKE ALL ON FUNCTION public.admin_platform_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_platform_counts() TO authenticated;
-- Provisionamento manual pelo proprietário do banco, em ambiente de teste.
DO $$
DECLARE v_user_id uuid;
BEGIN
  SELECT id INTO STRICT v_user_id FROM auth.users WHERE email = 'guilhermemelodeassuncao@gmail.com' AND email_confirmed_at IS NOT NULL;
  INSERT INTO public.affiliate_admins(user_id,role) VALUES(v_user_id,'founder')
  ON CONFLICT(user_id) DO UPDATE SET role = 'founder';
END $$;
COMMIT;
