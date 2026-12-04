
/**
 * CENTRAL DE FERRAMENTAS
 * Catálogo Premium v1.0
 *
 * A autorização de gravação está no PostgreSQL,
 * não no React.
 */

import { supabase } from "../../../lib/supabaseClient";

const TABLE = "premium_catalog_items";

const COLUMNS = [
  "id",
  "kind",
  "name",
  "description",
  "category",
  "unit",
  "price_cents",
  "created_at",
  "updated_at",
].join(",");

export const CATALOG_PAGE_SIZE = 24;

const ID_PATTERN =
  /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

const UNITS = new Set([
  "unidade",
  "hora",
  "dia",
  "metro",
  "m²",
  "kg",
  "pacote",
]);

export function formatCatalogPrice(cents) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(cents || 0) / 100);
}

export function centsToEditorPrice(cents) {
  return (Number(cents || 0) / 100).toFixed(2);
}

/**
 * Converte valores como "80,50" e "80.50"
 * para centavos inteiros, evitando problemas
 * de arredondamento na gravação.
 */

export function priceTextToCents(value) {
  const input = String(value ?? "").trim();

  if (!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(input)) {
    throw new Error(
      "Informe um preço válido, como 80,00 (sem separador de milhar).",
    );
  }

  const [whole, fraction = ""] =
    input.replace(",", ".").split(".");

  const cents =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  if (
    !Number.isSafeInteger(cents) ||
    cents > 999999999
  ) {
    throw new Error(
      "O valor máximo permitido é R$ 9.999.999,99.",
    );
  }

  return cents;
}

function cleanText(
  value,
  maxLength,
  label,
  required = false,
) {
  if (typeof value !== "string") {
    throw new Error(`${label} inválido.`);
  }

  const cleaned = value.trim();

  if (
    cleaned.length > maxLength ||
    (required && !cleaned)
  ) {
    throw new Error(
      `${label}: informe ${
        required ? "entre 1 e " : "até "
      }${maxLength} caracteres.`,
    );
  }

  return cleaned;
}

export function validateCatalogForm(form) {
  if (!form || typeof form !== "object") {
    throw new Error("Dados do item inválidos.");
  }

  if (
    !["service", "product"].includes(form.kind)
  ) {
    throw new Error(
      "Escolha produto ou serviço.",
    );
  }

  if (!UNITS.has(form.unit)) {
    throw new Error("Unidade inválida.");
  }

  return {
    kind: form.kind,

    name: cleanText(
      form.name,
      120,
      "Nome",
      true,
    ),

    description: cleanText(
      form.description,
      400,
      "Descrição",
    ),

    category: cleanText(
      form.category,
      60,
      "Categoria",
      true,
    ),

    unit: form.unit,

    price_cents: priceTextToCents(
      form.price,
    ),
  };
}

function fail(error, operation) {
  if (!error) return;

  if (
    error.code === "42501" ||
    error.code === "PGRST301" ||
    error.code === "PGRST116"
  ) {
    throw new Error(
      "Ação não autorizada. Verifique seu login e a assinatura Premium ativa.",
    );
  }

  console.error(
    `[catálogo] Falha ao ${operation}:`,
    error,
  );

  throw new Error(
    `Não foi possível ${operation}. Verifique a conexão ou as permissões no Supabase.`,
  );
}

/**
 * Lista paginada.
 * A pesquisa é executada no Supabase.
 */

export async function listCatalogItems(
  page = 0,
  {
    kind = "all",
    search = "",
    category = "",
  } = {},
) {
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 100000
  ) {
    throw new Error("Página inválida.");
  }

  const from = page * CATALOG_PAGE_SIZE;

  let query = supabase
    .from(TABLE)
    .select(COLUMNS);

  if (
    kind === "product" ||
    kind === "service"
  ) {
    query = query.eq("kind", kind);
  }

  const cleanedSearch = String(search ?? "")
    .trim()
    .slice(0, 80);

  if (cleanedSearch) {
    const escaped = cleanedSearch.replace(
      /[\\%_]/g,
      "\\$&",
    );

    query = query.ilike(
      "name",
      `%${escaped}%`,
    );
  }

  const cleanedCategory = String(category ?? "")
    .trim()
    .slice(0, 60);

  if (cleanedCategory) {
    const escaped = cleanedCategory.replace(
      /[\\%_]/g,
      "\\$&",
    );

    query = query.ilike(
      "category",
      `%${escaped}%`,
    );
  }

  const { data, error } = await query
    .order("updated_at", {
      ascending: false,
    })
    .order("id", {
      ascending: false,
    })
    .range(
      from,
      from + CATALOG_PAGE_SIZE - 1,
    );

  fail(error, "carregar os itens");

  return data ?? [];
}

/**
 * Cria ou atualiza um produto/serviço.
 */

export async function saveCatalogItem(
  form,
  id = null,
) {
  const payload = validateCatalogForm(form);

  if (
    id !== null &&
    (
      typeof id !== "string" ||
      !ID_PATTERN.test(id)
    )
  ) {
    throw new Error("Identificador inválido.");
  }

  const query = id
    ? supabase
        .from(TABLE)
        .update(payload)
        .eq("id", id)
    : supabase
        .from(TABLE)
        .insert(payload);

  const { data, error } = await query
    .select(COLUMNS)
    .maybeSingle();

  fail(error, "salvar o item");

  if (!data) {
    throw new Error(
      "Item não salvo. Verifique se o Premium ainda está ativo.",
    );
  }

  return data;
}

/**
 * Exclui somente um item pertencente
 * ao usuário autenticado.
 */

export async function removeCatalogItem(id) {
  if (
    typeof id !== "string" ||
    !ID_PATTERN.test(id)
  ) {
    throw new Error("Identificador inválido.");
  }

  const { data, error } = await supabase
    .from(TABLE)
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  fail(error, "excluir o item");

  if (!data) {
    throw new Error(
      "Item não encontrado na sua conta.",
    );
  }

  return true;
}
