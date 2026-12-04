import test from 'node:test';
import assert from 'node:assert/strict';

// Especificação local: eventos, contas e datas são fictícios.
// Não chama APIs, não usa credenciais e não altera o Supabase.
const PRICE_CENTS = 1490;
const at = (value) => Date.parse(value);
const period1 = Object.freeze({
  id: 'mock-cycle-1', revision: 1, status: 'paid',
  amountCents: PRICE_CENTS, currency: 'BRL',
  startsAt: at('2026-12-01T00:00:00Z'),
  endsAt: at('2027-01-01T00:00:00Z'),
});
const period2 = Object.freeze({
  ...period1, id: 'mock-cycle-2',
  startsAt: period1.endsAt,
  endsAt: at('2027-02-01T00:00:00Z'),
});

function createFixture({ courtesy = false } = {}) {
  const cycles = new Map();
  let renewalCancelled = false;
  return {
    record(event) {
      if (!event || !/^mock-cycle-[1-9]\d*$/.test(event.id) ||
          !Number.isSafeInteger(event.revision) || event.revision < 1 ||
          !['pending', 'paid', 'failed', 'refunded'].includes(event.status) ||
          event.amountCents !== PRICE_CENTS || event.currency !== 'BRL' ||
          !Number.isFinite(event.startsAt) || !Number.isFinite(event.endsAt) ||
          event.endsAt <= event.startsAt) return false;
      const previous = cycles.get(event.id);
      if (previous && event.revision <= previous.revision) return false;
      if (previous && (previous.startsAt !== event.startsAt || previous.endsAt !== event.endsAt)) return false;
      if (previous?.status === 'refunded') return false;
      cycles.set(event.id, Object.freeze({ ...event }));
      return true;
    },
    cancelRenewal() { renewalCancelled = true; },
    snapshot(now) {
      const paid = [...cycles.values()].filter(c => c.status === 'paid');
      const current = paid.filter(c => c.startsAt <= now && now < c.endsAt);
      return {
        premium: courtesy || current.length > 0,
        courtesy,
        renewalCancelled,
        paidCycles: paid.length,
        currentUntil: current.length ? Math.max(...current.map(c => c.endsAt)) : null,
      };
    },
  };
}

test('pagamento pendente não libera Premium', () => {
  const f = createFixture();
  f.record({ ...period1, status: 'pending' });
  assert.equal(f.snapshot(period1.startsAt).premium, false);
});
test('pagamento fictício confirmado libera apenas o período pago', () => {
  const f = createFixture();
  assert.equal(f.record(period1), true);
  assert.equal(f.snapshot(period1.startsAt - 1).premium, false);
  assert.equal(f.snapshot(period1.startsAt).premium, true);
  assert.equal(f.snapshot(period1.endsAt).premium, false);
});
test('evento duplicado não cria outro ciclo', () => {
  const f = createFixture();
  f.record(period1);
  assert.equal(f.record(period1), false);
  assert.equal(f.snapshot(period1.startsAt).paidCycles, 1);
});
test('renovação confirmada mantém acesso no período seguinte', () => {
  const f = createFixture();
  f.record(period1); f.record(period2);
  assert.equal(f.snapshot(period2.startsAt).premium, true);
  assert.equal(f.snapshot(period2.startsAt).currentUntil, period2.endsAt);
  assert.equal(f.snapshot(period2.endsAt).premium, false);
});
test('renovação recusada não estende a validade', () => {
  const f = createFixture();
  f.record(period1); f.record({ ...period2, status: 'failed' });
  assert.equal(f.snapshot(period1.endsAt - 1).premium, true);
  assert.equal(f.snapshot(period2.startsAt).premium, false);
});
test('cancelamento de renovação mantém período já pago', () => {
  const f = createFixture();
  f.record(period1); f.cancelRenewal();
  assert.equal(f.snapshot(period1.startsAt).renewalCancelled, true);
  assert.equal(f.snapshot(period1.startsAt).premium, true);
  assert.equal(f.snapshot(period1.endsAt).premium, false);
});
test('estorno remove acesso do ciclo e impede evento antigo de reativá-lo', () => {
  const f = createFixture();
  f.record(period1);
  assert.equal(f.record({ ...period1, revision: 2, status: 'refunded' }), true);
  assert.equal(f.record(period1), false);
  assert.equal(f.snapshot(period1.startsAt).premium, false);
});
test('valor e moeda incompatíveis são rejeitados', () => {
  const f = createFixture();
  assert.equal(f.record({ ...period1, amountCents: 1 }), false);
  assert.equal(f.record({ ...period1, currency: 'USD' }), false);
  assert.equal(f.snapshot(period1.startsAt).premium, false);
});
test('cortesia permanece independente de cancelamentos e estornos', () => {
  const f = createFixture({ courtesy: true });
  f.record(period1); f.cancelRenewal();
  f.record({ ...period1, revision: 2, status: 'refunded' });
  assert.equal(f.snapshot(period2.endsAt).premium, true);
  assert.equal(f.snapshot(period2.endsAt).courtesy, true);
});
