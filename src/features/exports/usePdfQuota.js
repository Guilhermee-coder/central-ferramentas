
/**
 * CENTRAL DE FERRAMENTAS — Missão 36
 * Consulta e consumo de tentativas de exportação PDF no PostgreSQL.
 * Não confie em contadores locais para definir acesso: todas as decisões
 * acontecem nas RPCs do Supabase vinculadas ao usuário autenticado.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

function friendlyError(error) {
  if (error?.message === "authentication_required" || error?.code === "28000" || error?.code === "PGRST301") {
    return "Entre na sua conta para gerar PDFs e acompanhar suas exportações.";
  }
  if (error?.code === "42883" || error?.code === "PGRST202") {
    return "O controle de PDFs ainda não foi instalado no Supabase. Execute a migração SQL.";
  }
  if (error?.code === "42501") {
    return "Acesso negado pelo Supabase. Confira a sessão e as permissões das funções.";
  }
  return "Não foi possível validar a cota de PDFs. Confira sua conexão e tente novamente.";
}

function normalizeStatus(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Resposta inválida do controle de PDFs.");
  }
  return {
    premium: input.premium === true,
    used: Number.isInteger(input.used) ? input.used : 0,
    limit: input.limit === null ? null : Number(input.limit ?? 10),
    remaining: input.remaining === null ? null : Number(input.remaining ?? 0),
    periodStart: input.periodStart ?? null,
    resetAt: input.resetAt ?? null,
  };
}

export function usePdfQuota(userId) {
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState("");
  const requestSequence = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requestSequence.current;

    if (!userId) {
      setUsage(null);
      setError("");
      setLoading(false);
      return null;
    }

    setLoading(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("pdf_usage_status");
      if (rpcError) throw rpcError;
      const next = normalizeStatus(data);
      if (request === requestSequence.current) setUsage(next);
      return next;
    } catch (caught) {
      if (request === requestSequence.current) {
        setError(friendlyError(caught));
        setUsage(null);
      }
      throw caught;
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // A tela pode iniciar ainda sem usuário e mudar após o login.
    void refresh().catch(() => {});
    return () => { ++requestSequence.current; };
  }, [refresh]);

  const consume = useCallback(async (kind) => {
    if (!userId) {
      throw new Error("Entre na sua conta para gerar PDFs. O plano grátis inclui 10 tentativas por mês.");
    }
    if (kind !== "quote" && kind !== "images") {
      throw new Error("Tipo de PDF inválido.");
    }

    const { data, error: rpcError } = await supabase.rpc(
      "consume_pdf_export",
      { p_kind: kind },
    );
    if (rpcError) throw new Error(friendlyError(rpcError));
    const next = normalizeStatus(data);
    setUsage(next);
    setError("");
    return { ...next, allowed: data.allowed === true };
  }, [userId]);

  return { usage, loading, error, refresh, consume };
}
