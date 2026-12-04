import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_PREMIUM_ACCESS, getPremiumAccess, normalizePremiumAccess } from '../src/features/billing/data/premiumAccessRepository.js';
const active = { ...EMPTY_PREMIUM_ACCESS, is_active: true, has_history: true, paid_until: '2026-12-28T00:00:00Z' };
const client = (data, error = null) => ({ rpc(name) { assert.equal(name, 'my_premium_access'); return { async single() { return {data, error}; } }; } });
test('consulta neutra de conta gratuita', async () => assert.deepEqual(await getPremiumAccess(client(EMPTY_PREMIUM_ACCESS)), EMPTY_PREMIUM_ACCESS));
test('decisão ativa vem do servidor e não do relógio local', async () => assert.equal((await getPremiumAccess(client(active))).is_active, true));
test('cortesia reconhecida sem acesso a identificadores do provedor', async () => {
  const value = await getPremiumAccess(client({...active, is_courtesy:true, stripe_subscription_id:'private-placeholder'}));
  assert.equal(value.is_courtesy, true); assert.equal(Object.hasOwn(value,'stripe_subscription_id'), false);
});
test('erros de servidor não são confundidos com plano gratuito', async () => await assert.rejects(getPremiumAccess(client(null, new Error('offline'))), /offline/));
test('resposta inválida ou inconsistente é rejeitada', () => {
  for (const value of [null, {}, {...active, paid_until:null}, {...active, paid_until:'invalid'}, {...EMPTY_PREMIUM_ACCESS, is_courtesy:true}, {...EMPTY_PREMIUM_ACCESS, paid_until:active.paid_until}, {...active, has_history:false}]) assert.throws(() => normalizePremiumAccess(value));
});
