
import {
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync
} from 'node:fs';

import { randomUUID } from 'node:crypto';

import {
  createBillingSimulation
} from '../src/features/billing/domain/billingSimulation.mjs';

// Central de Ferramentas V4
// Registro persistente de homologação local.
// Não conecta a serviços financeiros.
// Utilizar apenas um processo por arquivo.

const LIMIT = 500;

const KEYS = [
  'id',
  'userId',
  'partnerId',
  'sequence',
  'revision',
  'status',
  'amountCents',
  'currency',
  'start',
  'end',
  'confirmedAt'
];

const mockId = value =>
  typeof value === 'string' &&
  /^mock-[a-z0-9_-]{1,80}$/i.test(value);

function validShape(e) {
  return (
    e !== null &&
    typeof e === 'object' &&
    !Array.isArray(e) &&

    Object.keys(e).length === KEYS.length &&

    KEYS.every(k => Object.hasOwn(e, k)) &&

    mockId(e.id) &&
    mockId(e.userId) &&

    (
      e.partnerId === null ||
      mockId(e.partnerId)
    ) &&

    KEYS.every(
      k =>
        e[k] === null ||
        ['string', 'number'].includes(typeof e[k])
    )
  );
}

function replay(events) {
  if (
    !Array.isArray(events) ||
    events.length > LIMIT
  ) {
    throw new Error('invalid_mock_journal');
  }

  const engine = createBillingSimulation();

  for (const event of events) {
    if (
      !validShape(event) ||
      !engine.record(event)
    ) {
      throw new Error('invalid_mock_journal');
    }
  }

  return engine;
}

export function openMockBillingJournal(file) {
  let events = [];

  try {
    events = JSON.parse(
      readFileSync(file, 'utf8')
    );
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  let engine = replay(events);

  function record(event) {
    if (
      !validShape(event) ||
      events.length >= LIMIT
    ) {
      return false;
    }

    const clean = Object.fromEntries(
      KEYS.map(k => [k, event[k]])
    );

    const candidate = replay(events);

    if (!candidate.record(clean)) {
      return false;
    }

    const next = [...events, clean];

    const temp =
      `${file}.${randomUUID()}.tmp`;

    try {
      writeFileSync(
        temp,
        JSON.stringify(next, null, 2),
        {
          flag: 'wx',
          mode: 0o600
        }
      );

      renameSync(temp, file);

    } finally {
      rmSync(temp, { force: true });
    }

    events = next;
    engine = candidate;

    return true;
  }

  return Object.freeze({
    record,

    count: () => events.length,

    access: (id, now) =>
      engine.access(id, now),

    commissions: (id, now) =>
      engine.commissions(id, now),
  });
}
