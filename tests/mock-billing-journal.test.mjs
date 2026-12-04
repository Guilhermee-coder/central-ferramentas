
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync
} from 'node:fs';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  openMockBillingJournal
} from '../scripts/mock-billing-journal.mjs';

const DAY = 86400000;
const start = Date.UTC(2026, 11, 1);

const user = 'mock-user';
const partner = 'mock-partner';

const event = (changes = {}) => ({
  id: 'mock-payment-1',
  userId: user,
  partnerId: partner,
  sequence: 1,
  revision: 1,
  status: 'paid',
  amountCents: 1490,
  currency: 'BRL',
  start,
  end: start + 30 * DAY,
  confirmedAt: start,
  ...changes,
});

function fixture(t) {
  const dir = mkdtempSync(
    join(tmpdir(), 'cf-mock-')
  );

  t.after(() =>
    rmSync(dir, {
      recursive: true,
      force: true
    })
  );

  return join(dir, 'events.json');
}

test(
  'journal: recupera acesso e carência após reabertura',
  t => {
    const file = fixture(t);

    assert.equal(
      openMockBillingJournal(file).record(event()),
      true
    );

    const j = openMockBillingJournal(file);

    assert.equal(j.count(), 1);

    assert.equal(
      j.access(user, start).is_active,
      true
    );

    assert.equal(
      j.commissions(partner, start)[0].status,
      'pending'
    );

    assert.equal(
      j.commissions(
        partner,
        start + 7 * DAY
      )[0].status,
      'available'
    );
  }
);

test(
  'journal: duplicatas não modificam o arquivo',
  t => {
    const file = fixture(t);
    const j = openMockBillingJournal(file);

    j.record(event());

    const before = readFileSync(file, 'utf8');

    assert.equal(
      j.record(event()),
      false
    );

    assert.equal(
      readFileSync(file, 'utf8'),
      before
    );

    assert.equal(j.count(), 1);
  }
);

test(
  'journal: estorno persistido bloqueia evento antigo',
  t => {
    const file = fixture(t);
    const j = openMockBillingJournal(file);

    j.record(event());

    j.record(event({
      revision: 2,
      status: 'refunded'
    }));

    const restored = openMockBillingJournal(file);

    assert.equal(
      restored.record(event()),
      false
    );

    assert.equal(
      restored.access(user, start).is_active,
      false
    );

    assert.equal(
      restored.commissions(
        partner,
        start
      )[0].status,
      'reversed'
    );
  }
);

test(
  'journal: rejeita histórico inválido sem sobrescrever',
  t => {
    const file = fixture(t);

    writeFileSync(
      file,
      JSON.stringify([
        event(),
        event()
      ])
    );

    const before = readFileSync(file, 'utf8');

    assert.throws(
      () => openMockBillingJournal(file),
      /invalid_mock_journal/
    );

    assert.equal(
      readFileSync(file, 'utf8'),
      before
    );
  }
);

test(
  'journal: rejeita campos extras e identificadores não fictícios',
  t => {
    const j = openMockBillingJournal(
      fixture(t)
    );

    assert.equal(
      j.record(event({
        extra: 'mock-extra'
      })),
      false
    );

    assert.equal(
      j.record(event({
        userId: 'external-user'
      })),
      false
    );

    assert.equal(j.count(), 0);
  }
);
