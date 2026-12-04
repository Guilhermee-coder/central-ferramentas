
/**
 * CENTRAL DE FERRAMENTAS
 * Biblioteca Premium de Produtos e Serviços
 * Versão 1.0
 *
 * Integração:
 *
 * <ProductServiceLibrary
 *   access={branding.access}
 *   onAddToBudget={...}
 * />
 *
 * Permissões protegidas pela RLS do Supabase.
 */

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CATALOG_PAGE_SIZE,
  centsToEditorPrice,
  formatCatalogPrice,
  listCatalogItems,
  removeCatalogItem,
  saveCatalogItem,
} from "../data/catalogRepository";

import "../styles/product-service-library.css";

const EMPTY_FORM = {
  kind: "service",
  name: "",
  description: "",
  category: "Geral",
  unit: "unidade",
  price: "0,00",
};

const UNITS = [
  "unidade",
  "hora",
  "dia",
  "metro",
  "m²",
  "kg",
  "pacote",
];

function toForm(item) {
  return {
    kind: item.kind,
    name: item.name,
    description: item.description,
    category: item.category,
    unit: item.unit,
    price: centsToEditorPrice(
      item.price_cents,
    ).replace(".", ","),
  };
}

function readableError(error) {
  return error instanceof Error
    ? error.message
    : "Ocorreu um erro inesperado.";
}

export default function ProductServiceLibrary({
  access,
  onAddToBudget,
}) {
  // ==========================================================
  // ESTADOS
  // ==========================================================

  const [items, setItems] = useState([]);

  const [kindFilter, setKindFilter] =
    useState("all");

  const [search, setSearch] =
    useState("");

  const [categorySearch, setCategorySearch] =
    useState("");

  const [form, setForm] =
    useState({ ...EMPTY_FORM });

  const [editingId, setEditingId] =
    useState(null);

  const [loading, setLoading] =
    useState(false);

  const [loadingMore, setLoadingMore] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [deletingId, setDeletingId] =
    useState(null);

  const [page, setPage] =
    useState(0);

  const [hasMore, setHasMore] =
    useState(false);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const requestId = useRef(0);
  const formRef = useRef(null);

  const signedIn = Boolean(
    access?.signedIn &&
    access?.userId
  );

  const premium = Boolean(
    signedIn &&
    access?.premium &&
    !access?.loading
  );

  const busy =
    saving || Boolean(deletingId);

  // ==========================================================
  // CARREGAMENTO E BUSCA
  // ==========================================================

  useEffect(() => {
    let alive = true;

    const current = ++requestId.current;

    if (!signedIn) {
      setItems([]);
      setPage(0);
      setHasMore(false);
      setLoading(false);
      setError("");
      setEditingId(null);
      setForm({ ...EMPTY_FORM });

      return () => {
        alive = false;
      };
    }

    setLoading(true);
    setError("");

    // Evita consultar o servidor a cada tecla.

    const timer = setTimeout(async () => {
      try {
        const rows = await listCatalogItems(
          0,
          {
            kind: kindFilter,
            search,
            category: categorySearch,
          },
        );

        if (
          !alive ||
          requestId.current !== current
        ) {
          return;
        }

        setItems(rows);
        setPage(0);

        setHasMore(
          rows.length === CATALOG_PAGE_SIZE,
        );
      } catch (caught) {
        if (
          alive &&
          requestId.current === current
        ) {
          setError(readableError(caught));
          setItems([]);
          setHasMore(false);
        }
      } finally {
        if (
          alive &&
          requestId.current === current
        ) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [
    signedIn,
    access?.userId,
    kindFilter,
    search,
    categorySearch,
    reloadKey,
  ]);

  // ==========================================================
  // FORMULÁRIO
  // ==========================================================

  function changeForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setError("");
    setNotice("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setError("");
  }

  function beginEdit(item) {
    if (!premium) return;

    setEditingId(item.id);
    setForm(toForm(item));
    setNotice("");
    setError("");

    formRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  // ==========================================================
  // SALVAR NOVO OU ATUALIZAR
  // ==========================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (busy || !premium) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const saved = await saveCatalogItem(
        form,
        editingId,
      );

      setNotice(
        `“${saved.name}” foi ${
          editingId ? "atualizado" : "salvo"
        } na sua biblioteca.`,
      );

      setEditingId(null);
      setForm({ ...EMPTY_FORM });

      // Recarrega a listagem para mostrar
      // o item recém-salvo.

      setSearch("");
      setCategorySearch("");
      setKindFilter("all");

      setReloadKey(
        (value) => value + 1,
      );
    } catch (caught) {
      setError(readableError(caught));
    } finally {
      setSaving(false);
    }
  }

  // ==========================================================
  // EXCLUIR
  // ==========================================================

  async function handleDelete(item) {
    if (busy) return;

    const confirmed = window.confirm(
      `Excluir “${item.name}” da sua biblioteca?`,
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");
    setNotice("");

    try {
      await removeCatalogItem(item.id);

      setNotice(
        "Item excluído. Orçamentos já salvos não serão alterados.",
      );

      if (editingId === item.id) {
        cancelEdit();
      }

      setReloadKey(
        (value) => value + 1,
      );
    } catch (caught) {
      setError(readableError(caught));
    } finally {
      setDeletingId(null);
    }
  }

  // ==========================================================
  // ADICIONAR AO ORÇAMENTO
  // ==========================================================

  function handleAdd(item) {
    if (
      typeof onAddToBudget !== "function"
    ) {
      setError(
        "A conexão com o orçamento ainda não foi instalada.",
      );
      return;
    }

    try {
      onAddToBudget(item);

      setError("");

      setNotice(
        `“${item.name}” foi adicionado ao orçamento atual.`,
      );
    } catch (caught) {
      setError(readableError(caught));
    }
  }

  // ==========================================================
  // PAGINAÇÃO
  // ==========================================================

  async function handleMore() {
    if (
      loadingMore ||
      loading ||
      !hasMore ||
      !signedIn
    ) {
      return;
    }

    const current = requestId.current;

    setLoadingMore(true);
    setError("");

    try {
      const rows = await listCatalogItems(
        page + 1,
        {
          kind: kindFilter,
          search,
          category: categorySearch,
        },
      );

      if (requestId.current !== current) {
        return;
      }

      setItems((previous) => {
        const ids = new Set(
          previous.map((item) => item.id),
        );

        return [
          ...previous,
          ...rows.filter(
            (item) => !ids.has(item.id),
          ),
        ];
      });

      setPage(
        (previous) => previous + 1,
      );

      setHasMore(
        rows.length === CATALOG_PAGE_SIZE,
      );
    } catch (caught) {
      if (requestId.current === current) {
        setError(readableError(caught));
      }
    } finally {
      setLoadingMore(false);
    }
  }

  // ==========================================================
  // INTERFACE
  // ==========================================================

  return (
    <section
      className="cf-catalog"
      aria-labelledby="cf-catalog-title"
    >
      <div className="cf-catalog__header">
        <div>
          <span className="cf-catalog__eyebrow">
            PRODUTIVIDADE / PREMIUM
          </span>

          <h2 id="cf-catalog-title">
            Sua biblioteca de produtos e serviços.
          </h2>

          <p>
            Cadastre uma vez, reutilize em novos
            orçamentos e mantenha seus preços
            organizados em todos os dispositivos.
          </p>
        </div>

        <span
          className={
            `cf-catalog__badge ${
              premium ? "is-premium" : ""
            }`
          }
        >
          {access?.loading
            ? "Verificando conta"
            : premium
              ? "Premium ativo"
              : "Premium necessário"}
        </span>
      </div>

      {!signedIn && !access?.loading && (
        <div className="cf-catalog__locked">
          <strong>
            Entre na sua conta para acessar a biblioteca.
          </strong>

          <p>
            Seu catálogo será privado e vinculado
            ao login da Central de Ferramentas.
          </p>
        </div>
      )}

      {signedIn &&
        !premium &&
        !access?.loading && (
          <div className="cf-catalog__locked">
            <div>
              <strong>
                O cadastro de itens é exclusivo do Premium.
              </strong>

              <p>
                Se você já tinha itens salvos, pode
                consultá-los, adicioná-los a orçamentos
                e excluí-los. Para criar ou editar,
                reative o Premium.
              </p>
            </div>

            <a href="/?pagina=planos">
              Conhecer os planos
            </a>
          </div>
        )}

      {access?.error && (
        <p
          className="cf-catalog__error"
          role="alert"
        >
          {access.error}
        </p>
      )}

      {premium && (
        <form
          className="cf-catalog__form"
          onSubmit={handleSubmit}
          ref={formRef}
        >
          <div className="cf-catalog__section-heading">
            <h3>
              {editingId
                ? "Editar item salvo"
                : "Cadastrar novo item"}
            </h3>

            <span>
              Campos marcados com * são obrigatórios
            </span>
          </div>

          <div className="cf-catalog__form-grid">
            <label>
              Tipo *

              <select
                value={form.kind}
                disabled={busy}
                onChange={(e) =>
                  changeForm(
                    "kind",
                    e.target.value,
                  )
                }
              >
                <option value="service">
                  Serviço
                </option>

                <option value="product">
                  Produto
                </option>
              </select>
            </label>

            <label>
              Nome *

              <input
                required
                maxLength={120}
                disabled={busy}
                value={form.name}
                placeholder="Ex.: Instalação de tomada"
                onChange={(e) =>
                  changeForm(
                    "name",
                    e.target.value,
                  )
                }
              />
            </label>

            <label>
              Categoria *

              <input
                required
                maxLength={60}
                disabled={busy}
                value={form.category}
                placeholder="Ex.: Elétrica"
                onChange={(e) =>
                  changeForm(
                    "category",
                    e.target.value,
                  )
                }
              />
            </label>

            <label>
              Preço unitário (R$) *

              <input
                required
                inputMode="decimal"
                disabled={busy}
                value={form.price}
                placeholder="80,00"
                onChange={(e) =>
                  changeForm(
                    "price",
                    e.target.value,
                  )
                }
              />
            </label>

            <label>
              Unidade *

              <select
                value={form.unit}
                disabled={busy}
                onChange={(e) =>
                  changeForm(
                    "unit",
                    e.target.value,
                  )
                }
              >
                {UNITS.map((unit) => (
                  <option
                    key={unit}
                    value={unit}
                  >
                    {unit}
                  </option>
                ))}
              </select>
            </label>

            <label className="cf-catalog__wide">
              Descrição complementar

              <textarea
                rows={2}
                maxLength={400}
                disabled={busy}
                value={form.description}
                placeholder="Detalhes opcionais sobre o produto ou serviço"
                onChange={(e) =>
                  changeForm(
                    "description",
                    e.target.value,
                  )
                }
              />
            </label>
          </div>

          <div className="cf-catalog__form-actions">
            <button
              type="submit"
              className="cf-catalog__primary"
              disabled={busy}
            >
              {saving
                ? "Salvando…"
                : editingId
                  ? "Salvar alterações"
                  : "Salvar na biblioteca"}
            </button>

            {editingId && (
              <button
                type="button"
                disabled={busy}
                onClick={cancelEdit}
              >
                Cancelar edição
              </button>
            )}
          </div>
        </form>
      )}

      {signedIn && (
        <div className="cf-catalog__library">
          <div className="cf-catalog__section-heading">
            <h3>
              Itens da sua biblioteca
            </h3>

            <button
              type="button"
              disabled={loading}
              onClick={() =>
                setReloadKey(
                  (value) => value + 1,
                )
              }
            >
              Atualizar lista
            </button>
          </div>

          <div className="cf-catalog__filters">
            <label>
              <span>
                Buscar por nome
              </span>

              <input
                type="search"
                value={search}
                maxLength={80}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Pesquisar itens cadastrados"
              />
            </label>

            <label>
              <span>
                Buscar por categoria
              </span>

              <input
                type="search"
                value={categorySearch}
                maxLength={60}
                onChange={(e) =>
                  setCategorySearch(
                    e.target.value,
                  )
                }
                placeholder="Ex.: Elétrica"
              />
            </label>

            <label>
              <span>
                Filtrar por tipo
              </span>

              <select
                value={kindFilter}
                onChange={(e) =>
                  setKindFilter(
                    e.target.value,
                  )
                }
              >
                <option value="all">
                  Todos
                </option>

                <option value="service">
                  Serviços
                </option>

                <option value="product">
                  Produtos
                </option>
              </select>
            </label>
          </div>

          {loading ? (
            <p
              className="cf-catalog__empty"
              role="status"
            >
              Carregando sua biblioteca…
            </p>
          ) : items.length === 0 ? (
            <p className="cf-catalog__empty">
              Nenhum item encontrado.{" "}
              {premium
                ? "Cadastre seu primeiro serviço ou produto acima."
                : "Sua biblioteca ainda está vazia."}
            </p>
          ) : (
            <div className="cf-catalog__list">
              {items.map((item) => (
                <article
                  className="cf-catalog__item"
                  key={item.id}
                >
                  <div className="cf-catalog__item-main">
                    <span className="cf-catalog__kind">
                      {item.kind === "service"
                        ? "SERVIÇO"
                        : "PRODUTO"}
                      {" · "}
                      {item.category}
                    </span>

                    <h4>
                      {item.name}
                    </h4>

                    {item.description && (
                      <p>
                        {item.description}
                      </p>
                    )}

                    <small>
                      Por {item.unit}
                    </small>
                  </div>

                  <div className="cf-catalog__item-right">
                    <strong>
                      {formatCatalogPrice(
                        item.price_cents,
                      )}
                    </strong>

                    <div className="cf-catalog__item-actions">
                      <button
                        type="button"
                        className="cf-catalog__add"
                        disabled={busy}
                        onClick={() =>
                          handleAdd(item)
                        }
                      >
                        + No orçamento
                      </button>

                      {premium && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            beginEdit(item)
                          }
                        >
                          Editar
                        </button>
                      )}

                      <button
                        type="button"
                        className="cf-catalog__delete"
                        disabled={busy}
                        onClick={() =>
                          void handleDelete(item)
                        }
                      >
                        {deletingId === item.id
                          ? "Excluindo…"
                          : "Excluir"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {hasMore && (
            <button
              className="cf-catalog__more"
              type="button"
              disabled={
                loadingMore || loading
              }
              onClick={() =>
                void handleMore()
              }
            >
              {loadingMore
                ? "Carregando…"
                : "Carregar mais itens"}
            </button>
          )}
        </div>
      )}

      {error && (
        <p
          className="cf-catalog__error"
          role="alert"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          className="cf-catalog__success"
          role="status"
        >
          {notice}
        </p>
      )}
    </section>
  );
}
