// Contratação suspensa até a validação do novo provedor no servidor.
export class CheckoutError extends Error {
  constructor(code, message) { super(message); this.name = "CheckoutError"; this.code = code; }
}
export async function createPremiumCheckout() {
  throw new CheckoutError("provider_migration", "A contratação está temporariamente indisponível.");
}
