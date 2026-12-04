-- Central de Ferramentas — interface de acesso Premium independente do provedor.
-- Fase de compatibilidade: nenhuma alteração em assinaturas, comissões ou eventos.
BEGIN;

CREATE OR REPLACE FUNCTION public.my_premium_access()
RETURNS TABLE (
  is_active boolean,
  paid_until timestamptz,
  is_courtesy boolean,
  has_history boolean,
  has_pending_subscription boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    COALESCE(bool_or(s.status = 'active' AND s.paid_until > now()), false),
    max(s.paid_until) FILTER (WHERE s.status = 'active' AND s.paid_until > now()),
    COALESCE(bool_or(
      s.status = 'active' AND s.paid_until > now()
      AND s.stripe_price_id = 'dev_grant'
      AND s.stripe_subscription_id = ('dev_grant_' || s.user_id::text)
    ), false),
    count(*) > 0,
    COALESCE(bool_or(s.status IN ('trialing', 'past_due', 'unpaid', 'incomplete', 'paused')), false)
  FROM public.premium_subscriptions s
  WHERE s.user_id = (SELECT auth.uid());
$function$;

REVOKE ALL ON FUNCTION public.my_premium_access() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_premium_access() TO authenticated;

-- A consulta continua protegida pelo RLS da tabela antiga. Não conceder escrita.
COMMIT;
