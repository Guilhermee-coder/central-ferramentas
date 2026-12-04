
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Affiliate Repository
 * Version: 2.2.0
 * ============================================================
 *
 * Data access layer for the affiliate program.
 *
 * Responsibilities:
 * - Authentication and session inspection
 * - Affiliate profile queries
 * - Dashboard and commission queries
 * - Server-side referral attribution requests
 *
 * Security:
 * - No private credentials are used in the browser.
 * - Database reads are protected by Supabase RLS.
 * - Attribution writes are delegated to an Edge Function.
 * ============================================================
 */

import { supabase } from "../../../lib/supabaseClient";

const ATTRIBUTION_FUNCTION = "affiliate-attribution";

const REFERRAL_CODE_PATTERN = /^[A-Z0-9_-]{4,24}$/;
const RECEIPT_PATTERN = /^[a-f0-9]{64}$/;

// ------------------------------------------------------------
// INTERNAL UTILITIES
// ------------------------------------------------------------

function createRepositoryError(operation, cause) {
  const error = new Error(
    `Não foi possível ${operation}.`,
  );

  error.cause = cause;

  return error;
}

function unwrap(result, operation) {
  if (result.error) {
    throw createRepositoryError(
      operation,
      result.error,
    );
  }

  return result.data;
}

function normalizeCode(value) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toUpperCase();

  return REFERRAL_CODE_PATTERN.test(normalized)
    ? normalized
    : null;
}

function isValidReceipt(receipt) {
  return (
    typeof receipt === "string" &&
    RECEIPT_PATTERN.test(receipt)
  );
}

async function invokeAttribution(
  action,
  payload,
  options = {},
) {
  const result = await supabase.functions.invoke(
    ATTRIBUTION_FUNCTION,
    {
      body: {
        action,
        ...payload,
      },

      ...(options.accessToken
        ? {
            headers: {
              Authorization:
                `Bearer ${options.accessToken}`,
            },
          }
        : {}),
    },
  );

  return unwrap(
    result,
    `executar a operação ${action}`,
  );
}

// ------------------------------------------------------------
// AUTHENTICATION
// ------------------------------------------------------------

/**
 * Returns the verified authenticated user,
 * or null when there is no active session.
 */
export async function getAuthenticatedUser() {
  const sessionResult =
    await supabase.auth.getSession();

  const session = unwrap(
    sessionResult,
    "verificar a sessão",
  )?.session;

  if (!session) {
    return null;
  }

  const userResult =
    await supabase.auth.getUser();

  if (
    userResult.error?.name ===
    "AuthSessionMissingError"
  ) {
    return null;
  }

  return (
    unwrap(
      userResult,
      "verificar o usuário",
    )?.user ?? null
  );
}

/**
 * Observes authentication changes.
 * Returns a cleanup function.
 */
export function onAuthenticationChange(callback) {
  if (typeof callback !== "function") {
    throw new TypeError(
      "Authentication callback must be a function.",
    );
  }

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(
    (event) => {
      callback(event);
    },
  );

  return () => {
    subscription.unsubscribe();
  };
}

// ------------------------------------------------------------
// AFFILIATE PROFILE
// ------------------------------------------------------------

export async function getAffiliateForUser(userId) {
  if (!userId) {
    return null;
  }

  const result = await supabase
    .from("affiliates")
    .select(
      "user_id, referral_code, status, created_at",
    )
    .eq("user_id", userId)
    .maybeSingle();

  return unwrap(
    result,
    "consultar o perfil do parceiro",
  );
}

// ------------------------------------------------------------
// DASHBOARD DATA
// ------------------------------------------------------------

export async function getAffiliateOverview() {
  const result = await supabase
    .rpc("affiliate_overview")
    .maybeSingle();

  return unwrap(
    result,
    "carregar os indicadores",
  );
}

export async function getRecentCommissions(
  limit = 15,
) {
  const parsedLimit = Number(limit);

  const safeLimit = Number.isFinite(parsedLimit)
    ? Math.min(
        50,
        Math.max(1, Math.trunc(parsedLimit)),
      )
    : 15;

  const result = await supabase
    .from("commissions")
    .select(
      "id, amount_cents, billing_cycle, status, created_at",
    )
    .order("created_at", {
      ascending: false,
    })
    .limit(safeLimit);

  return (
    unwrap(
      result,
      "consultar o histórico de comissões",
    ) ?? []
  );
}

// ------------------------------------------------------------
// ATTRIBUTION: ISSUE RECEIPT
// ------------------------------------------------------------

/**
 * Requests a temporary attribution receipt.
 *
 * The server validates the Turnstile token
 * before issuing the receipt.
 *
 * @param {string} referralCode
 * @param {string} turnstileToken
 * @returns {Promise<{receipt: string, expiresAt: string}>}
 */
export async function startAttribution(
  referralCode,
  turnstileToken,
) {
  const code = normalizeCode(referralCode);

  if (!code) {
    throw new Error(
      "Código de indicação inválido.",
    );
  }

  if (
    typeof turnstileToken !== "string" ||
    !turnstileToken
  ) {
    throw new Error(
      "A verificação de segurança é obrigatória.",
    );
  }

  const response = await invokeAttribution(
    "start",
    {
      code,
      turnstileToken,
    },
  );

  const expiresAt =
    Date.parse(response?.expiresAt);

  if (
    response?.status !== "created" ||
    !isValidReceipt(response.receipt) ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    throw new Error(
      "O servidor retornou um comprovante inválido.",
    );
  }

  return {
    receipt: response.receipt,
    expiresAt: response.expiresAt,
  };
}

// ------------------------------------------------------------
// ATTRIBUTION: CLAIM RECEIPT
// ------------------------------------------------------------

/**
 * Redeems an existing receipt for the currently
 * authenticated user.
 *
 * User identity is verified again on the server.
 *
 * @param {string} receipt
 * @returns {Promise<string>}
 */
export async function claimAttribution(receipt) {
  if (!isValidReceipt(receipt)) {
    throw new Error(
      "Formato de comprovante inválido.",
    );
  }

  const sessionResult =
    await supabase.auth.getSession();

  const session = unwrap(
    sessionResult,
    "consultar a sessão",
  )?.session;

  if (!session?.access_token) {
    return "not_authenticated";
  }

  const response = await invokeAttribution(
    "claim",
    { receipt },
    {
      accessToken: session.access_token,
    },
  );

  if (typeof response?.status !== "string") {
    throw new Error(
      "O servidor retornou uma resposta inválida.",
    );
  }

  return response.status;
}
