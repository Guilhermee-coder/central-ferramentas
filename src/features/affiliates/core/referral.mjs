
/**
 * Central de Ferramentas
 * Regras de atribuição de indicações.
 *
 * Este módulo não depende de React nem de Supabase.
 * A atribuição pelo navegador não comprova uma venda.
 */

export const REFERRAL_STORAGE_KEY =
  "central:affiliate:first-touch:v1";

export const ATTRIBUTION_TTL_MS =
  14 * 24 * 60 * 60 * 1000;

const CODE_PATTERN = /^[A-Z0-9_-]{4,24}$/;

export function normalizeReferralCode(value) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toUpperCase();

  return CODE_PATTERN.test(normalized)
    ? normalized
    : null;
}

export function extractReferralFromUrl(currentUrl) {
  const url = new URL(currentUrl);

  const code = normalizeReferralCode(
    url.searchParams.get("ref")
  );

  const hadReferralParameter =
    url.searchParams.has("ref");

  url.searchParams.delete("ref");

  return {
    code,
    hadReferralParameter,
    cleanedPath:
      url.pathname + url.search + url.hash,
  };
}

export function readPendingReferral(
  storage,
  now = Date.now()
) {
  try {
    const raw = storage?.getItem(
      REFERRAL_STORAGE_KEY
    );

    if (!raw) return null;

    const stored = JSON.parse(raw);

    const code = normalizeReferralCode(
      stored?.code
    );

    const savedAt = stored?.savedAt;

    const validTime =
      Number.isFinite(savedAt) &&
      savedAt <= now &&
      now - savedAt <= ATTRIBUTION_TTL_MS;

    if (
      stored?.version !== 1 ||
      !code ||
      !validTime
    ) {
      storage.removeItem(REFERRAL_STORAGE_KEY);
      return null;
    }

    return {
      code,
      savedAt,
    };
  } catch {
    return null;
  }
}

/**
 * Primeiro link válido prevalece durante a janela
 * de atribuição.
 */
export function saveFirstTouch(
  storage,
  rawCode,
  now = Date.now()
) {
  const existing = readPendingReferral(
    storage,
    now
  );

  if (existing) return existing;

  const code = normalizeReferralCode(rawCode);

  if (!code || !storage) {
    return null;
  }

  const next = {
    version: 1,
    code,
    savedAt: now,
  };

  try {
    storage.setItem(
      REFERRAL_STORAGE_KEY,
      JSON.stringify(next)
    );

    return {
      code,
      savedAt: now,
    };
  } catch {
    return null;
  }
}

export function clearPendingReferral(storage) {
  try {
    storage?.removeItem(
      REFERRAL_STORAGE_KEY
    );
  } catch {
    // O navegador pode impedir o armazenamento.
  }
}

export const FINAL_REGISTRATION_RESULTS = new Set([
  "registered",
  "already_registered",
  "invalid_code",
  "account_too_old",
  "self_referral",
]);

export function formatCents(value) {
  const cents = Number(value);

  const safeAmount = Number.isFinite(cents)
    ? cents
    : 0;

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(safeAmount / 100);
}

export function buildReferralLink(siteUrl, code) {
  const normalized = normalizeReferralCode(code);

  if (!normalized) return null;

  const url = new URL(siteUrl);

  url.searchParams.set("ref", normalized);

  return url.toString();
}
