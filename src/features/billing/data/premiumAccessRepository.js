/** Interface de consulta ao Premium, independente do provedor de pagamento.
 * Não cria assinaturas, não modifica permissões e não recebe credenciais privadas.
 */
export const EMPTY_PREMIUM_ACCESS = Object.freeze({
  is_active: false,
  paid_until: null,
  is_courtesy: false,
  has_history: false,
  has_pending_subscription: false,
});

export function normalizePremiumAccess(data) {
  const flags = ['is_active', 'is_courtesy', 'has_history', 'has_pending_subscription'];
  if (!data || flags.some((key) => typeof data[key] !== 'boolean')) {
    throw new Error('Resposta de acesso Premium inválida.');
  }
  if (data.paid_until !== null && (typeof data.paid_until !== 'string' || !Number.isFinite(Date.parse(data.paid_until)))) {
    throw new Error('Validade Premium inválida.');
  }
  if ((data.is_active && !data.paid_until) || (!data.is_active && data.paid_until !== null) ||
      (data.is_courtesy && !data.is_active) || (data.is_active && !data.has_history)) {
    throw new Error('Estado de acesso Premium inconsistente.');
  }
  return Object.freeze({
    is_active: data.is_active,
    paid_until: data.paid_until,
    is_courtesy: data.is_courtesy,
    has_history: data.has_history,
    has_pending_subscription: data.has_pending_subscription,
  });
}

export async function getPremiumAccess(client) {
  const { data, error } = await client.rpc('my_premium_access').single();
  if (error) throw error;
  return normalizePremiumAccess(data);
}
