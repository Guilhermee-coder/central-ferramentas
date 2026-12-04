// Nenhum modo de cobrança está habilitado durante a migração de provedor.
// A autorização Premium continua sendo determinada no servidor.
export const BILLING_RUNTIME = Object.freeze({
  mode: "disabled", targetProvider: "mercado_pago", hostname: typeof window === "undefined" ? "" : window.location.hostname,
  isLocal: false, isProductionDomain: false, sandboxEnabled: false, liveEnabled: false,
  checkoutEnabled: false, reason: "provider_migration",
  display: Object.freeze({planName: "Premium", monthlyPriceCents: 1490, currency: "BRL", interval: "month"}),
});
export function getBillingRuntime() { return BILLING_RUNTIME; }
export function canStartCheckout() { return false; }
export function isLiveBilling() { return false; }
export function isSandboxBilling() { return false; }
export function requireCheckoutEnabled() { throw new Error("A contratação ainda não está disponível neste ambiente."); }
