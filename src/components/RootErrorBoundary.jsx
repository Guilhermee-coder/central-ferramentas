
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Global UI Error Boundary
 * Version: 1.0.0
 * ============================================================
 *
 * Responsabilidades:
 *
 * - Capturar falhas inesperadas de renderização.
 * - Exibir uma tela de recuperação acessível.
 * - Evitar exposição de detalhes internos ao visitante.
 * - Oferecer recarregamento e retorno à plataforma.
 *
 * Limitações:
 *
 * - Não captura erros de requisições assíncronas.
 * - Não substitui o tratamento de erros do Supabase.
 * - Não substitui monitoramento de produção.
 *
 * ============================================================
 */

import {
  Component,
} from "react";

// ============================================================
// ERROR BOUNDARY
// ============================================================

export default class RootErrorBoundary extends Component {
  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  // ----------------------------------------------------------
  // CAPTURA DE ERRO
  // ----------------------------------------------------------

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  // ----------------------------------------------------------
  // DIAGNÓSTICO
  // ----------------------------------------------------------

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error(
        "[Central de Ferramentas] Erro na interface:",
        error,
        info,
      );
    } else {
      console.error(
        "[Central de Ferramentas] Falha inesperada na interface.",
      );
    }
  }

  // ----------------------------------------------------------
  // RENDERIZAÇÃO
  // ----------------------------------------------------------

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        role="alert"
        style={{
          minHeight: "100vh",

          display: "grid",
          placeItems: "center",

          padding: "24px",

          background: "#f5f7fa",
          color: "#102b46",

          fontFamily: [
            "system-ui",
            "-apple-system",
            "BlinkMacSystemFont",
            "'Segoe UI'",
            "sans-serif",
          ].join(", "),
        }}
      >
        <section
          aria-labelledby="erro-titulo"
          style={{
            width: "100%",
            maxWidth: "540px",

            padding: "clamp(24px, 5vw, 44px)",

            background: "#ffffff",

            border: "1px solid #dbe4ec",
            borderRadius: "16px",

            boxShadow:
              "0 14px 50px rgba(12, 35, 58, 0.06)",
          }}
        >
          {/* Identidade visual */}

          <p
            style={{
              fontSize: "12px",
              letterSpacing: ".12em",
              fontWeight: 700,
              color: "#47728f",
            }}
          >
            CENTRAL DE FERRAMENTAS
          </p>

          {/* Mensagem principal */}

          <h1
            id="erro-titulo"
            style={{
              fontSize:
                "clamp(24px, 4vw, 32px)",

              lineHeight: 1.2,
            }}
          >
            Não foi possível carregar esta tela.
          </h1>

          <p
            style={{
              color: "#526a7f",
              lineHeight: 1.7,
            }}
          >
            Houve um problema inesperado.
            Seus trabalhos salvos na conta
            não são apagados por este aviso.
            Caso tenha alterações ainda não
            salvas, tente recuperá-las antes
            de fechar a página.
          </p>

          {/* Ações de recuperação */}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",

              gap: "12px",
              marginTop: "24px",
            }}
          >
            <button
              type="button"
              onClick={() =>
                window.location.reload()
              }
              style={{
                padding: "12px 18px",

                borderRadius: "8px",
                border: "1px solid #174b75",

                background: "#174b75",
                color: "#ffffff",

                font: "inherit",
                fontWeight: 700,

                cursor: "pointer",
              }}
            >
              Tentar novamente
            </button>

            <a
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",

                padding: "12px 18px",

                border:
                  "1px solid #ccdbe6",

                borderRadius: "8px",

                textDecoration: "none",
                fontWeight: 700,

                color: "#174b75",
              }}
            >
              Voltar ao início
            </a>
          </div>
        </section>
      </main>
    );
  }
}
