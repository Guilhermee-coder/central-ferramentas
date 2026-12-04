
// Central de Ferramentas
// Motor local de homologação de assinaturas.
// Não conecta a serviços financeiros.

const PRICE = 1490;
const HOLD = 7 * 86400000;

const STATES = new Set([
  'pending',
  'paid',
  'failed',
  'refunded',
]);

const TRANSITIONS = {
  pending: ['pending', 'paid', 'failed'],
  failed: ['failed', 'paid'],
  paid: ['paid', 'refunded'],
  refunded: [],
};

export function createBillingSimulation() {
  const cycles = new Map();

  const key = e =>
    JSON.stringify([e.userId, e.sequence]);

  function record(event) {
    if (!event || typeof event !== 'object')
      return false;

    const {
      id,
      userId,
      partnerId,
      sequence,
      revision,
      status,
      amountCents,
      currency,
      start,
      end,
      confirmedAt,
    } = event;

    if (
      typeof id !== 'string' ||
      !id.startsWith('mock-') ||

      typeof userId !== 'string' ||
      !userId.startsWith('mock-') ||

      !(
        partnerId === null ||
        (
          typeof partnerId === 'string' &&
          partnerId.startsWith('mock-')
        )
      ) ||

      !Number.isSafeInteger(sequence) ||
      sequence < 1 ||

      !Number.isSafeInteger(revision) ||
      revision < 1 ||

      !STATES.has(status) ||
      amountCents !== PRICE ||
      currency !== 'BRL' ||

      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      end <= start ||

      (
        ['paid', 'refunded'].includes(status)
          ? !Number.isSafeInteger(confirmedAt) ||
            confirmedAt >= end
          : confirmedAt !== null
      )
    ) {
      return false;
    }

    const old = cycles.get(key(event));

    // Proteção contra referências duplicadas.

    if (
      [...cycles.values()].some(
        c => c.id === id &&
        key(c) !== key(event)
      )
    ) {
      return false;
    }

    // Controle de transições.

    if (old) {
      if (
        old.id !== id ||
        old.partnerId !== partnerId ||
        old.start !== start ||
        old.end !== end ||
        old.revision >= revision ||

        !TRANSITIONS[old.status].includes(status) ||

        (
          old.confirmedAt !== null &&
          old.confirmedAt !== confirmedAt
        )
      ) {
        return false;
      }
    } else if (status === 'refunded') {
      return false;
    }

    // Impede sobreposição de ciclos e troca de parceiro.

    const others = [...cycles.values()].filter(
      c =>
        c.userId === userId &&
        key(c) !== key(event)
    );

    if (
      others.some(
        c =>
          c.partnerId !== partnerId ||
          (start < c.end && c.start < end)
      )
    ) {
      return false;
    }

    cycles.set(
      key(event),
      Object.freeze({
        id,
        userId,
        partnerId,
        sequence,
        revision,
        status,
        amountCents,
        currency,
        start,
        end,
        confirmedAt,
      })
    );

    return true;
  }

  // Consulta simulada de acesso Premium.

  function access(userId, now) {
    if (!Number.isSafeInteger(now))
      throw new TypeError('invalid_time');

    const rows = [...cycles.values()].filter(
      c => c.userId === userId
    );

    const active = rows.filter(
      c =>
        c.status === 'paid' &&
        c.confirmedAt <= now &&
        c.start <= now &&
        now < c.end
    );

    return {
      is_active: active.length > 0,

      paid_until: active.length
        ? new Date(
            Math.max(
              ...active.map(c => c.end)
            )
          ).toISOString()
        : null,

      is_courtesy: false,

      has_history: rows.length > 0,

      has_pending_subscription: rows.some(
        c => c.status === 'pending'
      ),
    };
  }

  // Consulta simulada de comissões.

  function commissions(partnerId, now) {
    if (!Number.isSafeInteger(now))
      throw new TypeError('invalid_time');

    if (
      typeof partnerId !== 'string' ||
      !partnerId.startsWith('mock-')
    ) {
      return [];
    }

    return [...cycles.values()]
      .filter(
        c =>
          c.partnerId === partnerId &&
          c.userId !== partnerId &&
          c.sequence <= 2 &&
          ['paid', 'refunded'].includes(c.status) &&
          c.confirmedAt <= now
      )
      .map(c => ({
        payment_reference: c.id,

        billing_cycle: c.sequence,

        amount_cents: Math.round(
          c.amountCents / 4
        ),

        status:
          c.status === 'refunded'
            ? 'reversed'
            : now >= c.confirmedAt + HOLD
              ? 'available'
              : 'pending',
      }));
  }

  return Object.freeze({
    record,
    access,
    commissions,
  });
}
