
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Application Router
 * Version: 1.0.0
 * ============================================================
 *
 * Estratégia:
 *
 * - Navegação pública simples.
 * - Carregamento sob demanda.
 * - Compatível com as URLs existentes.
 * - Sem dependências adicionais.
 *
 * Rotas atuais:
 *
 * /                  -> Aplicação principal
 * /?pagina=planos     -> Página de planos
 *
 * ============================================================
 */

import {
  Suspense,
  lazy,
} from "react";

// ============================================================
// LAZY LOADING
// ============================================================

const App = lazy(
  () => import("./App.jsx"),
);

const SupportChat = lazy(() => import("./features/support/SupportChat.jsx"));

const LegalPages = lazy(() => import("./features/legal/LegalPages.jsx"));
const LEGAL_ROUTES = new Set(["termos", "privacidade", "reembolso", "suporte"]);

const AffiliateAdminPage = lazy(() => import("./features/affiliates/components/AffiliateAdminPage.jsx"));

const PlansPage = lazy(
  () => import(
    "./features/billing/pages/PlansPage.jsx"
  ),
);

// ============================================================
// LOADING STATE
// ============================================================

function LoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: "100vh",
        padding: "24px",
        background: "#f5f7fa",
        color: "#173b61",
        fontFamily: "system-ui, sans-serif",
        textAlign: "center",
      }}
    >
      <p>
        Carregando Central de Ferramentas…
      </p>
    </div>
  );
}

// ============================================================
// ROUTER
// ============================================================

export default function AppRouter() {
  const page = new URLSearchParams(
    window.location.search,
  ).get("pagina");

  const CurrentPage =
    LEGAL_ROUTES.has(page) ? LegalPages : page === "planos"
      ? PlansPage
      : page === "admin-afiliados" ? AffiliateAdminPage : App;

  return (
    <>
      <Suspense fallback={<LoadingScreen />}>
        <CurrentPage />
      </Suspense>
      {page !== "admin-afiliados" && (
        <Suspense fallback={null}>
          <SupportChat />
        </Suspense>
      )}
    </>
  );
}
