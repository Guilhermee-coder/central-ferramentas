
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Turnstile Challenge
 * Version: 2.2.0
 * ============================================================
 *
 * Cloudflare Turnstile integration.
 *
 * Features:
 * - Explicit widget rendering
 * - Shared script loading
 * - Token expiration handling
 * - Error recovery
 * - Cleanup on component unmount
 * - No private credentials in client code
 * ============================================================
 */

import {
  useEffect,
  useRef,
  useState,
} from "react";

import "../styles/turnstile.css";

// ------------------------------------------------------------
// CONFIGURATION
// ------------------------------------------------------------

const SCRIPT_ID = "central-turnstile-script";

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const TURNSTILE_ACTION = "affiliate_start";

let scriptPromise = null;

// ------------------------------------------------------------
// SDK LOADER
// ------------------------------------------------------------

function loadTurnstileSdk() {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    let script =
      document.getElementById(SCRIPT_ID);

    const existingScript = Boolean(script);

    if (!script) {
      script = document.createElement("script");

      script.id = SCRIPT_ID;
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
    }

    function handleLoad() {
      if (!window.turnstile) {
        reject(
          new Error(
            "A biblioteca Turnstile não ficou disponível.",
          ),
        );

        return;
      }

      resolve(window.turnstile);
    }

    function handleError() {
      reject(
        new Error(
          "Não foi possível carregar o Turnstile.",
        ),
      );
    }

    script.addEventListener(
      "load",
      handleLoad,
      { once: true },
    );

    script.addEventListener(
      "error",
      handleError,
      { once: true },
    );

    if (!existingScript) {
      document.head.appendChild(script);
    }
  }).catch((error) => {
    scriptPromise = null;

    if (!window.turnstile) {
      document
        .getElementById(SCRIPT_ID)
        ?.remove();
    }

    throw error;
  });

  return scriptPromise;
}

// ------------------------------------------------------------
// COMPONENT
// ------------------------------------------------------------

export default function TurnstileChallenge({
  onVerified,
  onFailure,
}) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const turnstileRef = useRef(null);
  const processingRef = useRef(false);

  const callbacksRef = useRef({
    onVerified,
    onFailure,
  });

  callbacksRef.current = {
    onVerified,
    onFailure,
  };

  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const siteKey =
    import.meta.env.VITE_TURNSTILE_SITE_KEY;

  // ----------------------------------------------------------
  // WIDGET LIFECYCLE
  // ----------------------------------------------------------

  useEffect(() => {
    if (!siteKey) {
      setStatus("error");
      setError(
        "A chave pública do Turnstile não foi configurada.",
      );

      return undefined;
    }

    let disposed = false;

    setStatus("loading");
    setError("");

    async function initialize() {
      try {
        const turnstile =
          await loadTurnstileSdk();

        if (
          disposed ||
          !containerRef.current
        ) {
          return;
        }

        turnstileRef.current = turnstile;

        const widgetId = turnstile.render(
          containerRef.current,
          {
            sitekey: siteKey,
            action: TURNSTILE_ACTION,

            theme: "auto",
            appearance: "always",

            callback: async (token) => {
              if (
                disposed ||
                processingRef.current
              ) {
                return;
              }

              processingRef.current = true;

              setStatus("verifying");
              setError("");

              try {
                await callbacksRef.current
                  .onVerified(token);

                if (!disposed) {
                  setStatus("verified");
                }
              } catch (caught) {
                if (!disposed) {
                  console.error(
                    "[turnstile] Verification failed",
                    caught,
                  );

                  setStatus("error");
                  setError(
                    "Não foi possível validar a visita. Clique em tentar novamente.",
                  );

                  callbacksRef.current
                    .onFailure?.(
                      "Falha ao validar a indicação.",
                    );
                }
              } finally {
                processingRef.current = false;
              }
            },

            "expired-callback": () => {
              if (disposed) return;

              setStatus("error");
              setError(
                "A verificação expirou. Tente novamente.",
              );
            },

            "timeout-callback": () => {
              if (disposed) return;

              setStatus("error");
              setError(
                "A verificação demorou demais. Tente novamente.",
              );
            },

            "error-callback": (code) => {
              if (disposed) return;

              console.warn(
                "[turnstile] Widget error:",
                code,
              );

              setStatus("error");
              setError(
                "Não foi possível concluir a verificação.",
              );

              return true;
            },
          },
        );

        widgetIdRef.current = widgetId;

        if (!disposed) {
          setStatus("ready");
        }
      } catch (caught) {
        if (!disposed) {
          console.error(
            "[turnstile] Initialization failed",
            caught,
          );

          setStatus("error");
          setError(
            "Falha ao carregar o sistema de verificação.",
          );
        }
      }
    }

    void initialize();

    return () => {
      disposed = true;

      const turnstile =
        turnstileRef.current;

      const widgetId =
        widgetIdRef.current;

      if (
        turnstile &&
        widgetId !== null
      ) {
        try {
          turnstile.remove(widgetId);
        } catch (caught) {
          console.warn(
            "[turnstile] Cleanup:",
            caught,
          );
        }
      }

      widgetIdRef.current = null;
      turnstileRef.current = null;
    };
  }, [siteKey, attempt]);

  // ----------------------------------------------------------
  // RETRY
  // ----------------------------------------------------------

  function handleRetry() {
    if (processingRef.current) {
      return;
    }

    setError("");

    const turnstile =
      turnstileRef.current;

    const widgetId =
      widgetIdRef.current;

    if (
      turnstile &&
      widgetId !== null
    ) {
      try {
        turnstile.reset(widgetId);
        setStatus("ready");
        return;
      } catch {
        // Recreate widget below.
      }
    }

    setAttempt((current) => current + 1);
  }

  // ----------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------

  return (
    <aside
      className="affiliate-turnstile"
      aria-labelledby="affiliate-turnstile-title"
    >
      <div className="affiliate-turnstile__header">
        <div className="affiliate-turnstile__icon">
          <svg
            viewBox="0 0 24 24"
            width="21"
            height="21"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3 20 7v5c0 5-3.2 8-8 9-4.8-1-8-4-8-9V7l8-4Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </div>

        <div>
          <span className="affiliate-turnstile__eyebrow">
            SEGURANÇA DO PARCEIRO
          </span>

          <h2 id="affiliate-turnstile-title">
            Verifique sua indicação
          </h2>
        </div>
      </div>

      <p className="affiliate-turnstile__description">
        Conclua esta verificação antes de criar
        sua conta. Assim podemos associar sua
        visita ao parceiro que compartilhou
        o link.
      </p>

      <div
        ref={containerRef}
        className="affiliate-turnstile__widget"
        aria-label="Verificação Cloudflare"
      />

      {status === "loading" && (
        <p
          className="affiliate-turnstile__status"
          role="status"
        >
          Carregando verificação…
        </p>
      )}

      {status === "verifying" && (
        <p
          className="affiliate-turnstile__status"
          role="status"
        >
          Validando sua visita…
        </p>
      )}

      {error && (
        <div
          className="affiliate-turnstile__error"
          role="alert"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={handleRetry}
            disabled={processingRef.current}
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div className="affiliate-turnstile__footer">
        <span
          className="affiliate-turnstile__dot"
          aria-hidden="true"
        />

        <span>
          Protegido por Cloudflare Turnstile
        </span>
      </div>
    </aside>
  );
}
