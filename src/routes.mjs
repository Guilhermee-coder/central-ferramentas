// Rotas públicas e compatibilidade com endereços antigos.
const legalPages = new Set(["termos", "privacidade", "reembolso", "suporte"]);

export function resolveRoute(input) {
  const url = new URL(input);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const legacy = url.searchParams.get("pagina");
  const fragment = new URLSearchParams(url.hash.slice(1));
  const authReturn = ["code", "error", "error_code", "error_description", "access_token", "refresh_token", "token_hash"].some(key => url.searchParams.has(key) || fragment.has(key));
  let view = "not-found";
  if (legacy === "planos") {
    url.pathname = "/plans";
    url.searchParams.delete("pagina");
    view = "plans";
  } else if (legalPages.has(legacy)) {
    view = "legal";
  } else if (legacy === "admin-afiliados") {
    view = "admin";
  } else if (path === "/" && authReturn) {
    // Mantém o callback original autorizado no Supabase, inclusive hash.
    url.pathname = "/home";
    view = "home";
  } else if (path === "/") {
    view = "landing";
  } else if (path === "/home") {
    url.pathname = "/home";
    view = "home";
  } else if (path === "/plans") {
    url.pathname = "/plans";
    view = "plans";
  }
  return { view, path: url.pathname + url.search + url.hash };
}
