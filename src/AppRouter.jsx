import { Suspense, lazy } from "react";
import { resolveRoute } from "./routes.mjs";

const App = lazy(() => import("./App.jsx"));
const LandingPage = lazy(() => import("./features/landing/LandingPage.jsx"));
const SupportChat = lazy(() => import("./features/support/SupportChat.jsx"));
const LegalPages = lazy(() => import("./features/legal/LegalPages.jsx"));
const AffiliateAdminPage = lazy(() => import("./features/affiliates/components/AffiliateAdminPage.jsx"));
const PlansPage = lazy(() => import("./features/billing/pages/PlansPage.jsx"));
const ReferralTracker = lazy(() => import("./components/ReferralTracker.jsx"));

// Normaliza URLs antes que os componentes de autenticação sejam carregados.
const route = resolveRoute(window.location.href);
const currentPath = window.location.pathname + window.location.search + window.location.hash;
if (route.path !== currentPath) window.history.replaceState(window.history.state, "", route.path);

function LoadingScreen() {
  return <div role="status" aria-live="polite" style={{display:"grid",placeItems:"center",minHeight:"100vh",padding:24,background:"#f5f7fa",color:"#173b61"}}>Carregando Central de Ferramentas…</div>;
}
function NotFound() {
  return <main style={{maxWidth:640,margin:"80px auto",padding:24}}><h1>Página não encontrada</h1><p>O endereço informado não existe.</p><p><a href="/">Página inicial</a> · <a href="/home">Abrir ferramentas</a></p></main>;
}
const pages = { landing: LandingPage, home: App, plans: PlansPage, legal: LegalPages, admin: AffiliateAdminPage, "not-found": NotFound };

export default function AppRouter() {
  const CurrentPage = pages[route.view];
  return <>
    <Suspense fallback={<LoadingScreen />}><CurrentPage /></Suspense>
    {/* App já contém o rastreador. Nas novas páginas públicas, preserve as indicações. */}
    {["landing", "plans"].includes(route.view) && <Suspense fallback={null}><ReferralTracker /></Suspense>}
    {route.view !== "admin" && <Suspense fallback={null}><SupportChat /></Suspense>}
  </>;
}
