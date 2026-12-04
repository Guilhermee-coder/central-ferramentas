
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Application Entry Point
 * ============================================================
 *
 * Responsabilidades:
 *
 * - Inicializar o React.
 * - Ativar verificações de desenvolvimento.
 * - Instalar o tratamento global de erros.
 * - Carregar o roteador da aplicação.
 *
 * As rotas e o carregamento sob demanda
 * ficam separados em AppRouter.jsx.
 *
 * ============================================================
 */

import {
  StrictMode,
} from "react";

import {
  createRoot,
} from "react-dom/client";

import AppRouter from "./AppRouter.jsx";

import RootErrorBoundary from
  "./components/RootErrorBoundary.jsx";

import "./index.css";
import "./professional.css";

// ============================================================
// BOOTSTRAP
// ============================================================

const root = document.getElementById("root");

if (!root) {
  throw new Error(
    "Elemento raiz da aplicação não encontrado.",
  );
}

createRoot(root).render(
  <StrictMode>
    <RootErrorBoundary>
      <AppRouter />
    </RootErrorBoundary>
  </StrictMode>,
);
