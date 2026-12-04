
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPremiumAccess,
  EMPTY_PREMIUM_ACCESS
} from '../src/features/billing/data/premiumAccessRepository.js';

// Testes exclusivamente locais, com dados fictícios.
// Sem rede, credenciais ou movimentação financeira.

const DAY = 86400000;
const START = Date.parse('2026-12-01T00:00:00Z');
const END = Date.parse('2027-01-01T00:00:00Z');
const NEXT = Date.parse('2027-02-01T00:00:00Z');
const THIRD = Date.parse('2027-03-01T00:00:00Z');

const customer = 'mock-customer';
const partner = 'mock-partner';

const cycle = (n, changes = {}) => ({
  id: `mock-cycle-${n}`,
  customer,
  partner,
  sequence: n,
  revision: 1,
  status: 'paid',
  cents: 1490,
  currency: 'BRL',
  start: [START, END, NEXT][n - 1],
  end: [END, NEXT, THIRD][n - 1],
  confirmedAt: [START, END, NEXT][n - 1],
  ...changes,
});

function fixture() {
  const ledger = new Map();

  return {
    record(e) {
      if (
        !e ||
        !/^mock-cycle-[1-3]$/.test(e.id) ||
        !Number.isInteger(e.revision) ||
        e.revision < 1 ||
        !Number.isInteger(e.sequence) ||
        e.sequence < 1 ||
        e.sequence > 3 ||
        e.id !== `mock-cycle-${e.sequence}` ||
        e.customer !== customer ||
        ![partner, customer, null].includes(e.partner) ||
        !['pending', 'paid', 'failed', 'refunded'].includes(e.status) ||
        e.cents !== 1490 ||
        e.currency !== 'BRL' ||
        e.start !== [START, END, NEXT][e.sequence - 1] ||
        e.end !== [END, NEXT, THIRD][e.sequence - 1] ||
        !Number.isFinite(e.confirmedAt)
      ) {
        return false;
      }

      const old = ledger.get(e.id);

      if (
        old &&
        (
          e.revision <= old.revision ||
          old.status === 'refunded' ||
          e.partner !== old.partner ||
          e.confirmedAt !== old.confirmedAt
        )
      ) {
        return false;
      }

      ledger.set(e.id, Object.freeze({ ...e }));
      return true;
    },

    client(user, now) {
      return {
        rpc(name) {
          assert.equal(name, 'my_premium_access');

          return {
            async single() {
              const rows = [...ledger.values()]
                .filter(e => e.customer === user);

              const active = rows.filter(
                e =>
                  e.status === 'paid' &&
                  e.start <= now &&
                  now < e.end
              );

              return {
                error: null,
                data: {
                  ...EMPTY_PREMIUM_ACCESS,
                  is_active: active.length > 0,
                  paid_until: active.length
                    ? new Date(
                        Math.max(...active.map(e => e.end))
                      ).toISOString()
                    : null,
                  has_history: rows.length > 0,
                  has_pending_subscription: rows.some(
                    e => e.status === 'pending'
                  ),
                },
              };
            },
          };
        },
      };
    },

    commissions(user, now) {
      return [...ledger.values()]
        .filter(
          e =>
            e.partner === user &&
            e.partner !== e.customer &&
            e.sequence <= 2 &&
            ['paid', 'refunded'].includes(e.status)
        )
        .map(e => ({
          id: e.id,
          cents: Math.round(e.cents / 4),
          status:
            e.status === 'refunded'
              ? 'reversed'
              : now < e.confirmedAt + 7 * DAY
                ? 'pending'
                : 'eligible',
        }));
    },
  };
}

// TESTE 01
test(
  'fluxo simulado: pendência não concede acesso nem comissão',
  async () => {
    const f = fixture();

    f.record(cycle(1, { status: 'pending' }));

    const a = await getPremiumAccess(
      f.client(customer, START)
    );

    assert.equal(a.is_active, false);
    assert.equal(a.has_pending_subscription, true);
    assert.deepEqual(f.commissions(partner, START), []);
  }
);

// TESTE 02
test(
  'fluxo simulado: confirmação concede acesso e mantém comissão em carência',
  async () => {
    const f = fixture();

    f.record(cycle(1, { status: 'pending' }));

    assert.equal(
      f.record(cycle(1, { revision: 2 })),
      true
    );

    assert.equal(
      (await getPremiumAccess(
        f.client(customer, START)
      )).is_active,
      true
    );

    assert.deepEqual(
      f.commissions(partner, START + 7 * DAY - 1),
      [
        {
          id: 'mock-cycle-1',
          cents: 373,
          status: 'pending',
        },
      ]
    );

    assert.equal(
      f.commissions(partner, START + 7 * DAY)[0].status,
      'eligible'
    );
  }
);

// TESTE 03
test(
  'fluxo simulado: reentrega e terceira cobrança não duplicam comissões',
  () => {
    const f = fixture();

    f.record(cycle(1));

    assert.equal(f.record(cycle(1)), false);

    f.record(cycle(2));
    f.record(cycle(3));

    assert.equal(
      f.commissions(partner, THIRD).length,
      2
    );
  }
);

// TESTE 04
test(
  'fluxo simulado: estorno revoga ciclo e reverte comissão',
  async () => {
    const f = fixture();

    f.record(cycle(1));

    assert.equal(
      f.record(
        cycle(1, {
          revision: 2,
          status: 'refunded',
        })
      ),
      true
    );

    assert.equal(f.record(cycle(1)), false);

    assert.equal(
      (await getPremiumAccess(
        f.client(customer, START + DAY)
      )).is_active,
      false
    );

    assert.equal(
      f.commissions(partner, START + DAY)[0].status,
      'reversed'
    );
  }
);

// TESTE 05
test(
  'fluxo simulado: renovação recusada não prolonga acesso nem gera comissão',
  async () => {
    const f = fixture();

    f.record(cycle(1));
    f.record(cycle(2, { status: 'failed' }));

    assert.equal(
      (await getPremiumAccess(
        f.client(customer, END - 1)
      )).is_active,
      true
    );

    assert.equal(
      (await getPremiumAccess(
        f.client(customer, END)
      )).is_active,
      false
    );

    assert.equal(
      f.commissions(partner, END).length,
      1
    );
  }
);

// TESTE 06
test(
  'fluxo simulado: autoindicação não gera comissão; outra conta não recebe acesso',
  async () => {
    const f = fixture();

    f.record(
      cycle(1, {
        partner: customer,
      })
    );

    assert.equal(
      (await getPremiumAccess(
        f.client(customer, START)
      )).is_active,
      true
    );

    assert.deepEqual(
      await getPremiumAccess(
        f.client(partner, START)
      ),
      EMPTY_PREMIUM_ACCESS
    );

    assert.deepEqual(
      f.commissions(customer, START + 8 * DAY),
      []
    );
  }
);

// TESTE 07
test(
  'fluxo simulado: valor ou moeda incompatíveis são rejeitados',
  async () => {
    const f = fixture();

    assert.equal(
      f.record(cycle(1, { cents: 1 })),
      false
    );

    assert.equal(
      f.record(cycle(1, { currency: 'USD' })),
      false
    );

    assert.deepEqual(
      await getPremiumAccess(
        f.client(customer, START)
      ),
      EMPTY_PREMIUM_ACCESS
    );
  }
);
