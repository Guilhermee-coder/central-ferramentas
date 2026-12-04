
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Cloud Budget Manager — v1.0.0
 * ============================================================
 *
 * Requer duas funções da ferramenta de orçamento:
 *
 * captureBudget()
 *   Retorna os dados atuais do orçamento.
 *
 * restoreBudget(snapshot)
 *   Recoloca os dados na ferramenta.
 *
 * As permissões de gravação são validadas no
 * banco PostgreSQL, não neste componente.
 * ============================================================
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "../../../lib/supabaseClient";

import {
  CLOUD_BUDGET_PAGE_SIZE,
  createCloudBudget,
  deleteCloudBudget,
  getCloudBudgetAccount,
  listCloudBudgets,
  readCloudBudget,
  updateCloudBudget,
} from "../data/cloudBudgetRepository";

import "../styles/cloud-budgets.css";

// ------------------------------------------------------------
// HELPERS
// ------------------------------------------------------------

function formatDate(value) {
  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return "Data indisponível";
  }

  return new Date(timestamp).toLocaleString(
    "pt-BR",
    {
      dateStyle: "short",
      timeStyle: "short",
    },
  );
}

function displayError(error) {
  return error instanceof Error
    ? error.message
    : "Ocorreu um erro. Tente novamente.";
}

// ------------------------------------------------------------
// COMPONENT
// ------------------------------------------------------------

export default function CloudBudgetManager({
  captureBudget,
  restoreBudget,
}) {
  const [account, setAccount] = useState({
    loading: true,
    signedIn: false,
    premium: false,
  });

  const [budgets, setBudgets] = useState([]);
  const [title, setTitle] = useState("");
  const [search, setSearch] = useState("");
  const visibleBudgets = budgets.filter((item) => item.title.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR")));
  const [selectedId, setSelectedId] = useState(null);

  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const busyRef = useRef(false);

  const isConnected =
    typeof captureBudget === "function" &&
    typeof restoreBudget === "function";

  // ----------------------------------------------------------
  // INITIAL LOAD
  // ----------------------------------------------------------

  const refresh = useCallback(async () => {
    const result =
      await getCloudBudgetAccount();

    if (!result.user) {
      setAccount({
        loading: false,
        signedIn: false,
        premium: false,
      });

      setBudgets([]);
      setSelectedId(null);
      setHasMore(false);

      return;
    }

    const records =
      await listCloudBudgets(0);

    setAccount({
      loading: false,
      signedIn: true,
      premium: result.premium,
    });

    setBudgets(records);
    setPage(0);

    setHasMore(
      records.length === CLOUD_BUDGET_PAGE_SIZE,
    );
  }, []);

  useEffect(() => {
    let active = true;

    async function reload() {
      try {
        if (!active) return;

        await refresh();
      } catch (caught) {
        if (active) {
          setAccount((previous) => ({
            ...previous,
            loading: false,
          }));

          setError(displayError(caught));
        }
      }
    }

    void reload();

    const { data } =
      supabase.auth.onAuthStateChange((event) => {
        if (
          event === "SIGNED_IN" ||
          event === "SIGNED_OUT" ||
          event === "INITIAL_SESSION" ||
          event === "TOKEN_REFRESHED"
        ) {
          queueMicrotask(() => {
            if (active) {
              void reload();
            }
          });
        }
      });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [refresh]);

  // ----------------------------------------------------------
  // SHARED OPERATION WRAPPER
  // ----------------------------------------------------------

  async function runOperation(operation) {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await operation();
    } catch (caught) {
      console.error(
        "[cloud-budgets] Operation failed:",
        caught,
      );

      setError(displayError(caught));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // ----------------------------------------------------------
  // CREATE
  // ----------------------------------------------------------

  function handleCreate() {
    void runOperation(async () => {
      if (!account.premium) {
        throw new Error(
          "É necessário ter Premium ativo para salvar novos trabalhos.",
        );
      }

      if (!isConnected) {
        throw new Error(
          "A ferramenta de orçamento ainda não foi conectada ao salvamento.",
        );
      }

      const snapshot =
        await captureBudget();

      const saved = await createCloudBudget({
        title,
        content: snapshot,
      });

      setSelectedId(saved.id);

      await refresh();

      setMessage(
        "Orçamento salvo na sua conta com sucesso.",
      );
    });
  }

  // ----------------------------------------------------------
  // UPDATE
  // ----------------------------------------------------------

  function handleUpdate() {
    void runOperation(async () => {
      if (!selectedId) {
        throw new Error(
          "Escolha um orçamento salvo para atualizar.",
        );
      }

      if (!account.premium) {
        throw new Error(
          "É necessário ter Premium ativo para atualizar trabalhos.",
        );
      }

      if (!isConnected) {
        throw new Error(
          "A ferramenta ainda não está conectada.",
        );
      }

      const confirmed = window.confirm(
        "Substituir os dados da versão salva pelos dados atuais da ferramenta?",
      );

      if (!confirmed) return;

      const snapshot =
        await captureBudget();

      await updateCloudBudget(
        selectedId,
        {
          title,
          content: snapshot,
        },
      );

      await refresh();

      setMessage(
        "Orçamento atualizado com sucesso.",
      );
    });
  }

  // ----------------------------------------------------------
  // LOAD
  // ----------------------------------------------------------

  function handleLoad(budget) {
    void runOperation(async () => {
      if (!isConnected) {
        throw new Error(
          "A ferramenta ainda não está conectada ao carregamento.",
        );
      }

      const confirmed = window.confirm(
        "Carregar este orçamento? Os dados que não foram salvos na ferramenta poderão ser substituídos.",
      );

      if (!confirmed) return;

      const saved =
        await readCloudBudget(budget.id);

      await restoreBudget(saved.content);

      setSelectedId(saved.id);
      setTitle(saved.title);

      setMessage(
        "Orçamento recuperado. Você pode continuar editando.",
      );
    });
  }

  // ----------------------------------------------------------
  // DELETE
  // ----------------------------------------------------------

  function handleDuplicate(budget) {
    void runOperation(async () => {
      if (!account.premium) throw new Error("É necessário ter Premium ativo para duplicar trabalhos.");
      const original = await readCloudBudget(budget.id);
      const titleCopy = (original.title.slice(0, 112) + " (cópia)").slice(0, 120);
      await createCloudBudget({ title: titleCopy, content: original.content });
      await refresh();
      setSearch("");
      setMessage("Cópia criada na biblioteca. Abra a cópia para editá-la sem alterar o original.");
    });
  }

  function handleDelete(budget) {
    void runOperation(async () => {
      const confirmed = window.confirm(
        `Excluir permanentemente "${budget.title}"? Esta ação não pode ser desfeita.`,
      );

      if (!confirmed) return;

      await deleteCloudBudget(budget.id);

      if (selectedId === budget.id) {
        setSelectedId(null);
      }

      await refresh();

      setMessage(
        "Orçamento excluído da nuvem.",
      );
    });
  }

  // ----------------------------------------------------------
  // PAGINATION
  // ----------------------------------------------------------

  function handleLoadMore() {
    void runOperation(async () => {
      const nextPage = page + 1;

      const more =
        await listCloudBudgets(nextPage);

      setBudgets((current) => {
        const existingIds = new Set(
          current.map((budget) => budget.id),
        );

        return [
          ...current,
          ...more.filter(
            (budget) =>
              !existingIds.has(budget.id),
          ),
        ];
      });

      setPage(nextPage);

      setHasMore(
        more.length === CLOUD_BUDGET_PAGE_SIZE,
      );
    });
  }

  // ----------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------

  return (
    <section
      className="cf-cloud"
      aria-labelledby="cf-cloud-title"
    >
      <header className="cf-cloud__header">
        <div>
          <span className="cf-cloud__eyebrow">
            CENTRAL PREMIUM
          </span>

          <h2 id="cf-cloud-title">
            Meus orçamentos
          </h2>

          <p>
            Salve seus trabalhos e continue de onde
            parou, usando sua conta.
          </p>
        </div>

        <span
          className={
            account.premium
              ? "cf-cloud__status cf-cloud__status--premium"
              : "cf-cloud__status"
          }
        >
          {account.loading
            ? "Verificando"
            : account.premium
              ? "Premium ativo"
              : "Modo gratuito"}
        </span>
      </header>

      {account.loading ? (
        <p
          className="cf-cloud__info"
          role="status"
        >
          Carregando sua biblioteca…
        </p>
      ) : !account.signedIn ? (
        <div className="cf-cloud__empty">
          <strong>Entre na sua conta</strong>

          <p>
            Faça login na plataforma para acessar
            seus orçamentos salvos.
          </p>
        </div>
      ) : (
        <>
          {!account.premium && (
            <div className="cf-cloud__notice">
              <div>
                <strong>
                  Salvamento exclusivo do Premium
                </strong>

                <p>
                  Você pode consultar trabalhos já
                  salvos. Para criar ou atualizar
                  orçamentos na nuvem, é necessário
                  ter uma assinatura ativa.
                </p>
              </div>

              <a href="/?pagina=planos">
                Ver planos
              </a>
            </div>
          )}

          {!isConnected && (
            <p
              className="cf-cloud__info"
              role="status"
            >
              O painel está instalado. Falta conectar
              os campos da ferramenta de orçamentos
              às funções de salvar e carregar.
            </p>
          )}

          <div className="cf-cloud__editor">
            <label htmlFor="cf-budget-title">
              Nome do orçamento
            </label>

            <input
              id="cf-budget-title"
              type="text"
              maxLength={120}
              placeholder="Ex.: Instalação elétrica — Cliente João"
              value={title}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              disabled={busy}
            />

            <div className="cf-cloud__actions">
              <button
                type="button"
                className="cf-cloud__primary"
                onClick={handleCreate}
                disabled={
                  busy ||
                  !account.premium ||
                  !isConnected ||
                  !title.trim()
                }
              >
                Salvar novo orçamento
              </button>

              <button
                type="button"
                className="cf-cloud__secondary"
                onClick={handleUpdate}
                disabled={
                  busy ||
                  !account.premium ||
                  !isConnected ||
                  !selectedId ||
                  !title.trim()
                }
              >
                Atualizar selecionado
              </button>
            </div>
          </div>

          <div className="cf-cloud__library">
            <div className="cf-cloud__library-heading">
              <h3>Biblioteca de trabalhos</h3>

              <button
                type="button"
                onClick={() =>
                  void runOperation(refresh)
                }
                disabled={busy}
              >
                Atualizar lista
              </button>
            </div>

            <label htmlFor="cf-cloud-search">Buscar nos trabalhos carregados</label>
            <input id="cf-cloud-search" className="cf-cloud__search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Digite o nome do orçamento" />
            {budgets.length === 0 ? (
              <div className="cf-cloud__empty">
                <strong>
                  Nenhum orçamento salvo
                </strong>

                <p>
                  Quando você salvar seu primeiro
                  orçamento, ele aparecerá aqui.
                </p>
              </div>
            ) : (
              <div className="cf-cloud__list">
                {visibleBudgets.length === 0 && <p>Nenhum trabalho carregado corresponde à busca.</p>}
                {visibleBudgets.map((budget) => (
                  <article
                    key={budget.id}
                    className={
                      selectedId === budget.id
                        ? "cf-cloud__item cf-cloud__item--selected"
                        : "cf-cloud__item"
                    }
                  >
                    <div className="cf-cloud__item-details">
                      <strong>{budget.title}</strong>

                      <span>
                        Atualizado em{" "}
                        {formatDate(budget.updated_at)}
                      </span>
                    </div>

                    <div className="cf-cloud__item-actions">
                      <button
                        type="button"
                        disabled={
                          busy || !isConnected
                        }
                        onClick={() =>
                          handleLoad(budget)
                        }
                      >
                        Abrir
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setSelectedId(budget.id);
                          setTitle(budget.title);
                          setMessage(
                            "Orçamento selecionado para atualização.",
                          );
                        }}
                      >
                        Selecionar
                      </button>

                      <button type="button" disabled={busy || !account.premium} onClick={() => handleDuplicate(budget)}>Duplicar</button>

                      <button
                        type="button"
                        className="cf-cloud__delete"
                        disabled={busy}
                        onClick={() =>
                          handleDelete(budget)
                        }
                      >
                        Excluir
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {hasMore && (
              <button
                type="button"
                className="cf-cloud__load-more"
                onClick={handleLoadMore}
                disabled={busy}
              >
                Carregar mais trabalhos
              </button>
            )}
          </div>
        </>
      )}

      {error && (
        <p
          className="cf-cloud__error"
          role="alert"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          className="cf-cloud__success"
          role="status"
        >
          {message}
        </p>
      )}
    </section>
  );
}
