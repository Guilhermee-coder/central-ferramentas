
-- ==================================================
-- CENTRAL DE FERRAMENTAS
-- AFFILIATE SYSTEM / MIGRATION V1
-- ==================================================
-- Tabelas, segurança RLS e funções.
-- Não implementa cobranças ou transferências.
-- ==================================================

BEGIN;

-- --------------------------------------------------
-- 1. TABELA DE AFILIADOS
-- --------------------------------------------------

CREATE TABLE IF NOT EXISTS public.affiliates (
  user_id UUID PRIMARY KEY
    REFERENCES auth.users(id)
    ON DELETE CASCADE,

  referral_code TEXT NOT NULL UNIQUE
    CHECK (
      referral_code ~ '^[A-Z0-9_-]{4,24}$'
    ),

  status TEXT NOT NULL DEFAULT 'active'
    CHECK (
      status IN ('active', 'paused')
    ),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- --------------------------------------------------
-- 2. TABELA DE INDICAÇÕES
-- --------------------------------------------------

CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  affiliate_user_id UUID NOT NULL
    REFERENCES public.affiliates(user_id),

  referred_user_id UUID NOT NULL UNIQUE
    REFERENCES auth.users(id)
    ON DELETE CASCADE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT no_self_referral
    CHECK (
      affiliate_user_id <> referred_user_id
    )
);

-- --------------------------------------------------
-- 3. TABELA DE COMISSÕES
-- --------------------------------------------------

CREATE TABLE IF NOT EXISTS public.commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  referral_id UUID NOT NULL
    REFERENCES public.referrals(id),

  billing_cycle SMALLINT NOT NULL
    CHECK (billing_cycle IN (1, 2)),

  payment_reference TEXT NOT NULL UNIQUE,

  amount_cents INTEGER NOT NULL
    CHECK (amount_cents >= 0),

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'available',
        'paid',
        'reversed'
      )
    ),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (
    referral_id,
    billing_cycle
  )
);

-- --------------------------------------------------
-- 4. ÍNDICES
-- --------------------------------------------------

CREATE INDEX IF NOT EXISTS
  referrals_affiliate_idx
ON public.referrals(affiliate_user_id);

CREATE INDEX IF NOT EXISTS
  commissions_referral_idx
ON public.commissions(referral_id);

-- --------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- --------------------------------------------------

ALTER TABLE public.affiliates
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.referrals
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commissions
  ENABLE ROW LEVEL SECURITY;

-- Cada usuário só pode ler seu perfil de afiliado.

DROP POLICY IF EXISTS affiliate_read_own
ON public.affiliates;

CREATE POLICY affiliate_read_own
ON public.affiliates
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
);

-- Cada afiliado só pode consultar suas indicações.

DROP POLICY IF EXISTS referrals_read_own
ON public.referrals;

CREATE POLICY referrals_read_own
ON public.referrals
FOR SELECT
TO authenticated
USING (
  affiliate_user_id = (SELECT auth.uid())
);

-- Cada afiliado só pode consultar suas comissões.

DROP POLICY IF EXISTS commissions_read_own
ON public.commissions;

CREATE POLICY commissions_read_own
ON public.commissions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.referrals AS r
    WHERE r.id = commissions.referral_id
      AND r.affiliate_user_id =
        (SELECT auth.uid())
  )
);

-- --------------------------------------------------
-- 6. PERMISSÕES DE LEITURA
-- --------------------------------------------------

REVOKE ALL
ON public.affiliates
FROM anon, authenticated;

REVOKE ALL
ON public.referrals
FROM anon, authenticated;

REVOKE ALL
ON public.commissions
FROM anon, authenticated;

GRANT USAGE ON SCHEMA public
TO authenticated;

GRANT SELECT
ON public.affiliates
TO authenticated;

GRANT SELECT
ON public.referrals
TO authenticated;

GRANT SELECT
ON public.commissions
TO authenticated;

-- --------------------------------------------------
-- 7. FUNÇÃO DE RESUMO DO PAINEL
-- --------------------------------------------------

CREATE OR REPLACE FUNCTION
  public.affiliate_overview()
RETURNS TABLE (
  referrals_total BIGINT,
  pending_cents BIGINT,
  available_cents BIGINT,
  paid_cents BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    COUNT(DISTINCT r.id)::BIGINT,

    COALESCE(
      SUM(c.amount_cents)
        FILTER (
          WHERE c.status = 'pending'
        ),
      0
    )::BIGINT,

    COALESCE(
      SUM(c.amount_cents)
        FILTER (
          WHERE c.status = 'available'
        ),
      0
    )::BIGINT,

    COALESCE(
      SUM(c.amount_cents)
        FILTER (
          WHERE c.status = 'paid'
        ),
      0
    )::BIGINT

  FROM public.affiliates AS a

  LEFT JOIN public.referrals AS r
    ON r.affiliate_user_id = a.user_id

  LEFT JOIN public.commissions AS c
    ON c.referral_id = r.id

  WHERE a.user_id = (SELECT auth.uid())

  GROUP BY a.user_id;
$$;

REVOKE ALL
ON FUNCTION public.affiliate_overview()
FROM PUBLIC, anon;

GRANT EXECUTE
ON FUNCTION public.affiliate_overview()
TO authenticated;

-- --------------------------------------------------
-- 8. REGISTRO DE INDICAÇÃO
-- --------------------------------------------------

CREATE OR REPLACE FUNCTION
  public.register_referral(p_code TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer_id UUID;
  v_partner_id UUID;
  v_customer_created TIMESTAMPTZ;
BEGIN
  -- Identidade obtida diretamente da sessão.

  v_customer_id := (SELECT auth.uid());

  IF v_customer_id IS NULL THEN
    RETURN 'not_authenticated';
  END IF;

  -- Validar formato do código.

  IF p_code IS NULL
    OR p_code !~ '^[A-Z0-9_-]{4,24}$'
  THEN
    RETURN 'invalid_code';
  END IF;

  -- Impedir múltiplas indicações.

  IF EXISTS (
    SELECT 1
    FROM public.referrals
    WHERE referred_user_id = v_customer_id
  ) THEN
    RETURN 'already_registered';
  END IF;

  -- Consultar data de criação da conta.

  SELECT u.created_at
  INTO v_customer_created
  FROM auth.users AS u
  WHERE u.id = v_customer_id;

  -- Não atribuir contas antigas.

  IF v_customer_created IS NULL
    OR v_customer_created > now()
    OR v_customer_created <
      now() - INTERVAL '14 days'
  THEN
    RETURN 'account_too_old';
  END IF;

  -- Encontrar parceiro ativo.

  SELECT a.user_id
  INTO v_partner_id
  FROM public.affiliates AS a
  WHERE a.referral_code = p_code
    AND a.status = 'active';

  IF v_partner_id IS NULL THEN
    RETURN 'invalid_code';
  END IF;

  -- Bloquear autocomissão / autoindicação.

  IF v_partner_id = v_customer_id THEN
    RETURN 'self_referral';
  END IF;

  -- Registrar apenas uma atribuição por usuário.

  INSERT INTO public.referrals (
    affiliate_user_id,
    referred_user_id
  )
  VALUES (
    v_partner_id,
    v_customer_id
  )
  ON CONFLICT (referred_user_id)
  DO NOTHING;

  IF FOUND THEN
    RETURN 'registered';
  END IF;

  RETURN 'already_registered';
END;
$$;

REVOKE ALL
ON FUNCTION public.register_referral(TEXT)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.register_referral(TEXT)
TO authenticated;

COMMIT;
