
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Cloud Budget Repository — v1.0.0
 * ============================================================
 *
 * Camada de acesso aos orçamentos na nuvem.
 *
 * O banco decide quem pode salvar e atualizar.
 * O navegador não possui permissões administrativas.
 *
 * Recursos:
 * - Listagem paginada
 * - Criação
 * - Recuperação
 * - Atualização
 * - Exclusão
 * - Validação de conteúdo
 * ============================================================
 */

import { supabase } from "../../../lib/supabaseClient";
import { getPremiumAccess } from "../../billing/data/premiumAccessRepository.js";

const TABLE = "saved_budgets";

export const CLOUD_BUDGET_PAGE_SIZE = 20;

const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_BYTES = 120000;

const FULL_COLUMNS =
  "id, title, content, created_at, updated_at";

const LIST_COLUMNS =
  "id, title, created_at, updated_at";

// ------------------------------------------------------------
// ERRORS
// ------------------------------------------------------------

export class CloudBudgetError extends Error {
  constructor(code, message, cause) {
    super(message);

    this.name = "CloudBudgetError";
    this.code = code;
    this.cause = cause;
  }
}

function handleDatabaseError(error, operation) {
  if (!error) return;

  if (
    error.code === "42501" ||
    error.code === "PGRST301"
  ) {
    throw new CloudBudgetError(
      "not_allowed",
      "A operação não foi autorizada. Verifique seu login e sua assinatura Premium.",
      error,
    );
  }

  throw new CloudBudgetError(
    "database_error",
    `Não foi possível ${operation}. Tente novamente.`,
    error,
  );
}

// ------------------------------------------------------------
// VALIDATION
// ------------------------------------------------------------

function validateTitle(value) {
  if (typeof value !== "string") {
    throw new CloudBudgetError(
      "invalid_title",
      "Informe um nome para o orçamento.",
    );
  }

  const title = value.trim();

  if (
    title.length < 1 ||
    title.length > MAX_TITLE_LENGTH
  ) {
    throw new CloudBudgetError(
      "invalid_title",
      "O nome precisa ter entre 1 e 120 caracteres.",
    );
  }

  return title;
}

function validateSnapshot(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new CloudBudgetError(
      "invalid_content",
      "Os dados do orçamento precisam ser um objeto.",
    );
  }

  let serialized;

  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new CloudBudgetError(
      "invalid_content",
      "Não foi possível preparar os dados do orçamento.",
    );
  }

  if (typeof serialized !== "string") {
    throw new CloudBudgetError(
      "invalid_content",
      "Os dados do orçamento são inválidos.",
    );
  }

  const bytes = new TextEncoder()
    .encode(serialized)
    .length;

  if (bytes > MAX_CONTENT_BYTES) {
    throw new CloudBudgetError(
      "content_too_large",
      "Este orçamento excede o tamanho permitido para salvamento. Imagens e logotipos grandes precisarão ser enviados separadamente.",
    );
  }

  const snapshot = JSON.parse(serialized);

  if (
    !snapshot ||
    Array.isArray(snapshot) ||
    typeof snapshot !== "object"
  ) {
    throw new CloudBudgetError(
      "invalid_content",
      "O conteúdo não pode ser salvo.",
    );
  }

  return snapshot;
}

function validateId(id) {
  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    throw new CloudBudgetError(
      "invalid_id",
      "Identificador de orçamento inválido.",
    );
  }

  return id;
}

// ------------------------------------------------------------
// AUTHENTICATION
// ------------------------------------------------------------

export async function getCloudBudgetAccount() {
  const sessionResult =
    await supabase.auth.getSession();

  if (sessionResult.error) {
    handleDatabaseError(
      sessionResult.error,
      "verificar a sessão",
    );
  }

  if (!sessionResult.data.session) {
    return {
      user: null,
      premium: false,
    };
  }

  const userResult =
    await supabase.auth.getUser();

  if (userResult.error) {
    handleDatabaseError(
      userResult.error,
      "verificar o usuário",
    );
  }

  const user = userResult.data.user;

  if (!user) {
    return {
      user: null,
      premium: false,
    };
  }

  // A consulta aqui é somente para a interface.
  // A autorização real está nas políticas RLS.
  try {
    const access = await getPremiumAccess(supabase);
    return { user, premium: access.is_active };
  } catch (error) {
    handleDatabaseError(error, "consultar o acesso Premium");
    throw error;
  }
}

// ------------------------------------------------------------
// LIST BUDGETS
// ------------------------------------------------------------

export async function listCloudBudgets(page = 0) {
  const safePage =
    Number.isInteger(page) && page >= 0
      ? page
      : 0;

  const from =
    safePage * CLOUD_BUDGET_PAGE_SIZE;

  const to =
    from + CLOUD_BUDGET_PAGE_SIZE - 1;

  const result = await supabase
    .from(TABLE)
    .select(LIST_COLUMNS)
    .order("updated_at", {
      ascending: false,
    })
    .range(from, to);

  handleDatabaseError(
    result.error,
    "listar os orçamentos",
  );

  return result.data ?? [];
}

// ------------------------------------------------------------
// READ BUDGET
// ------------------------------------------------------------

export async function readCloudBudget(id) {
  const safeId = validateId(id);

  const result = await supabase
    .from(TABLE)
    .select(FULL_COLUMNS)
    .eq("id", safeId)
    .maybeSingle();

  handleDatabaseError(
    result.error,
    "recuperar o orçamento",
  );

  if (!result.data) {
    throw new CloudBudgetError(
      "not_found",
      "Este orçamento não foi encontrado na sua conta.",
    );
  }

  return result.data;
}

// ------------------------------------------------------------
// CREATE BUDGET
// ------------------------------------------------------------

export async function createCloudBudget({
  title,
  content,
}) {
  const safeTitle = validateTitle(title);
  const safeContent = validateSnapshot(content);

  const result = await supabase
    .from(TABLE)
    .insert({
      title: safeTitle,
      content: safeContent,
    })
    .select(FULL_COLUMNS)
    .single();

  handleDatabaseError(
    result.error,
    "salvar o orçamento",
  );

  return result.data;
}

// ------------------------------------------------------------
// UPDATE BUDGET
// ------------------------------------------------------------

export async function updateCloudBudget(
  id,
  { title, content },
) {
  const safeId = validateId(id);
  const safeTitle = validateTitle(title);
  const safeContent = validateSnapshot(content);

  const result = await supabase
    .from(TABLE)
    .update({
      title: safeTitle,
      content: safeContent,
    })
    .eq("id", safeId)
    .select(FULL_COLUMNS)
    .maybeSingle();

  handleDatabaseError(
    result.error,
    "atualizar o orçamento",
  );

  if (!result.data) {
    throw new CloudBudgetError(
      "not_updated",
      "O orçamento não foi atualizado. Verifique se a assinatura está ativa.",
    );
  }

  return result.data;
}

// ------------------------------------------------------------
// DELETE BUDGET
// ------------------------------------------------------------

export async function deleteCloudBudget(id) {
  const safeId = validateId(id);

  const result = await supabase
    .from(TABLE)
    .delete()
    .eq("id", safeId)
    .select("id")
    .maybeSingle();

  handleDatabaseError(
    result.error,
    "excluir o orçamento",
  );

  if (!result.data) {
    throw new CloudBudgetError(
      "not_found",
      "O orçamento não foi encontrado ou já foi excluído.",
    );
  }

  return true;
}
