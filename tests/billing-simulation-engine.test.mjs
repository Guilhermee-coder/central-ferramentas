
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createBillingSimulation
} from '../src/features/billing/domain/billingSimulation.mjs';

const DAY = 86400000;
const start = Date.UTC(2026, 11, 1);

const user = 'mock-user';
const partner = 'mock-partner';

const event = (sequence = 1, changes = {}) => ({
  id: `mock-cycle-${sequence}`,
  userId: user,
  partnerId: partner,
  sequence,
  revision: 1,
  status: 'paid',
  amountCents: 1490,
  currency: 'BRL',
  start: start + (sequence - 1) * 30 * DAY,
  end: start + sequence * 30 * DAY,
  confirmedAt: start + (sequence - 1) * 30 * DAY,
  ...changes,
});

test('motor: confirmação, carência e isolamento de conta', () => {
  const m = createBillingSimulation();

  assert.equal(
    m.record(event(1, {
      status: 'pending',
      confirmedAt: null
    })),
    true
  );

  assert.equal(
    m.access(user, start).is_active,
    false
  );

  assert.equal(
    m.record(event(1, { revision: 2 })),
    true
  );

  assert.equal(
    m.access(user, start).is_active,
    true
  );

  assert.equal(
    m.access(partner, start).is_active,
    false
  );

  assert.equal(
    m.commissions(partner, start)[0].status,
    'pending'
  );

  assert.equal(
    m.commissions(partner, start + 7 * DAY)[0].status,
    'available'
  );

  assert.equal(
    m.commissions(partner, start + 7 * DAY)[0].amount_cents,
    373
  );
});

test('motor: duplicatas e limite de dois ciclos', () => {
  const m = createBillingSimulation();

  assert.equal(m.record(event()), true);
  assert.equal(m.record(event()), false);

  assert.equal(m.record(event(2)), true);
  assert.equal(m.record(event(3)), true);

  assert.equal(
    m.commissions(partner, start + 90 * DAY).length,
    2
  );
});

test('motor: estorno impede reativação por evento antigo', () => {
  const m = createBillingSimulation();

  m.record(event());

  assert.equal(
    m.record(event(1, {
      revision: 2,
      status: 'refunded'
    })),
    true
  );

  assert.equal(
    m.record(event(1, {
      revision: 3
    })),
    false
  );

  assert.equal(
    m.access(user, start).is_active,
    false
  );

  assert.equal(
    m.commissions(partner, start)[0].status,
    'reversed'
  );
});

test('motor: valor, moeda, autoindicação e dados externos', () => {
  const m = createBillingSimulation();

  assert.equal(
    m.record(event(1, { amountCents: 1 })),
    false
  );

  assert.equal(
    m.record(event(1, { currency: 'USD' })),
    false
  );

  assert.equal(
    m.record(event(1, { id: 'real-payment' })),
    false
  );

  assert.equal(
    m.record(event(1, { partnerId: user })),
    true
  );

  assert.deepEqual(
    m.commissions(user, start),
    []
  );
});

test('motor: renovação recusada e vencimento', () => {
  const m = createBillingSimulation();

  m.record(event());

  m.record(event(2, {
    status: 'failed',
    confirmedAt: null
  }));

  assert.equal(
    m.access(user, start + 30 * DAY).is_active,
    false
  );

  assert.equal(
    m.commissions(partner, start + 31 * DAY).length,
    1
  );
});

test('motor: não permite trocar referência nem sobrepor períodos', () => {
  const m = createBillingSimulation();

  m.record(event());

  assert.equal(
    m.record(event(1, {
      revision: 2,
      id: 'mock-other'
    })),
    false
  );

  assert.equal(
    m.record(event(2, {
      start: start + DAY
    })),
    false
  );
});
