
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import "./AuthPanel.css";

export default function AuthPanel() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;

      setUser(data.user ?? null);
      setChecking(false);
    }).catch(() => {
      if (active) setChecking(false);
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;

        setUser(session?.user ?? null);
        setChecking(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", closeOnEscape);

    return () =>
      document.removeEventListener(
        "keydown",
        closeOnEscape
      );
  }, [open]);

  
const entrarComGoogle = async () => {
  setBusy(true);
  setError("");

  try {
    const { error: oauthError } =
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/",
        },
      });

    if (oauthError) throw oauthError;
  } catch (err) {
    console.error("Erro de autenticação:", err);
    setError(
      "Não foi possível entrar com Google. Tente novamente."
    );
  } finally {
    setBusy(false);
  }
};


  const switchMode = () => {
    setMode((current) =>
      current === "login" ? "register" : "login"
    );
    setPassword("");
    setError("");
    setMessage("");
  };

  const submit = async (event) => {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const credentials = {
        email: email.trim(),
        password,
      };

      if (mode === "register") {
        const { data, error: authError } =
          await supabase.auth.signUp({
            ...credentials,
            options: {
              emailRedirectTo:
                window.location.origin + "/",
            },
          });

        if (authError) throw authError;

        if (data.session) {
          setOpen(false);
        } else {
          setMessage(
            "Cadastro solicitado! Confira seu e-mail " +
            "e abra o link de confirmação."
          );
        }
      } else {
        const { error: authError } =
          await supabase.auth.signInWithPassword(
            credentials
          );

        if (authError) throw authError;

        setOpen(false);
      }
    } catch (err) {
      const messages = {
        "Invalid login credentials":
          "E-mail ou senha incorretos.",
        "Email not confirmed":
          "Confirme seu e-mail antes de entrar.",
        "User already registered":
          "Este e-mail já possui uma conta.",
      };

      setError(
        messages[err.message] ||
        "Não foi possível concluir a operação. " +
        "Verifique seus dados e tente novamente."
      );
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError("");

    const { error: authError } =
      await supabase.auth.signOut();

    if (authError) {
      setError("Não foi possível sair da conta.");
    }

    setBusy(false);
  };

  if (checking) {
    return (
      <span className="auth-loading">
        Verificando conta...
      </span>
    );
  }

  return (
    <>
      {user ? (
        <div className="auth-account">
          <span title={user.email}>
            {user.email}
          </span>

          <button
            className="auth-signout"
            onClick={signOut}
            disabled={busy}
          >
            Sair
          </button>

          {error && (
            <span role="alert" className="auth-inline-error">
              {error}
            </span>
          )}
        </div>
      ) : (
        <button
          className="auth-entry"
          onClick={() => {
            setMode("login");
            setError("");
            setMessage("");
            setOpen(true);
          }}
        >
          Entrar na conta
        </button>
      )}

      {open && !user && (
        <div
          className="auth-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <section
            className="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >
            <div className="auth-dialog-head">
              <div className="auth-identity">
                <span className="auth-mark">f.</span>
                <span>ferramentas</span>
              </div>

              <button
                className="auth-close"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
              >
                ×
              </button>
            </div>

            <div className="auth-dialog-body">
              <span className="auth-eyebrow">
                SUA ÁREA DE TRABALHO
              </span>

              <h2 id="auth-title">
                {mode === "login"
                  ? "Bem-vindo de volta."
                  : "Crie sua conta."}
              </h2>

              <p>
                {mode === "login"
                  ? "Entre para acessar sua conta."
                  : "Comece a usar sua conta na plataforma."}
              </p>
              
<button
  type="button"
  className="auth-google"
  onClick={entrarComGoogle}
  disabled={busy}
>
  <span className="google-letter">G</span>
  Continuar com Google
</button>

<div className="auth-separator">
  <span>ou entre com seu e-mail</span>
</div>

              <form onSubmit={submit}>
                <label>
                  E-mail
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    placeholder="seuemail@exemplo.com"
                  />
                </label>

                <label>
                  Senha
                  <input
                    type="password"
                    autoComplete={
                      mode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    placeholder="Mínimo de 8 caracteres"
                  />
                </label>

                {error && (
                  <p role="alert" className="auth-error">
                    {error}
                  </p>
                )}

                {message && (
                  <p role="status" className="auth-success">
                    {message}
                  </p>
                )}

                <button
                  type="submit"
                  className="auth-submit"
                  disabled={busy}
                >
                  {busy
                    ? "Processando..."
                    : mode === "login"
                      ? "Entrar"
                      : "Criar conta"}
                </button>
              </form>

              <div className="auth-switch">
                {mode === "login"
                  ? "Ainda não tem uma conta?"
                  : "Já possui uma conta?"}

                <button
                  type="button"
                  onClick={switchMode}
                >
                  {mode === "login"
                    ? "Cadastre-se"
                    : "Faça login"}
                </button>
              </div>
            </div>

            <div className="auth-dialog-footer">
              Central de Ferramentas · Versão beta
            </div>
          </section>
        </div>
      )}
    </>
  );
}
