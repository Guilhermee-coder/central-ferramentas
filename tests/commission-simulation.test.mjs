import test from "node:test";
import assert from "node:assert/strict";
// Especificação executável local, não é o cálculo financeiro do backend.
function simulate(events) {
  const seen = new Set(); const customers = new Map(); const result = [];
  for (const e of events) {
    if (!e.confirmed || e.self || e.refunded || seen.has(e.id)) continue;
    seen.add(e.id);
    const cycle = (customers.get(e.customer) ?? 0) + 1;
    customers.set(e.customer, cycle);
    if (cycle <= 2) result.push({ id:e.id, cycle, cents:Math.round(e.cents/4), status:"pending" });
  }
  return result;
}
test("simulação: só duas cobranças confirmadas, sem duplicação", () => {
  const event = {customer:"fictional", cents:1490, confirmed:true};
  assert.deepEqual(simulate([{...event,id:"A"},{...event,id:"A"},{...event,id:"B"},{...event,id:"C"}]), [{id:"A",cycle:1,cents:373,status:"pending"},{id:"B",cycle:2,cents:373,status:"pending"}]);
});
test("simulação: rejeita autoindicação, estorno e pagamento não confirmado", () => {
  assert.deepEqual(simulate([{id:"A",self:true,confirmed:true},{id:"B",confirmed:true,refunded:true},{id:"C",confirmed:false}]), []);
});
