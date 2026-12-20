import test from 'node:test';
import assert from 'node:assert/strict';
import {quotes,risk,orchestrate,extractInvoice,invoicePlan,forexHistory,timingAdvice} from '../server/logic.js';

test('forex compares total received after fees',()=>{const q=quotes(1000,'USD');assert.equal(q.length,3);assert.ok(q[0].receivedINR>=q[1].receivedINR);assert.equal(q[0].simulated,true);assert.throws(()=>quotes(-1,'USD'));assert.throws(()=>quotes(1,'USD'))});
test('risk signals missing identity and high amount',()=>{const r=risk(1200000);assert.equal(r.status,'review');assert.equal(r.indicators.length,2);assert.equal(risk(100,['identity']).status,'low')});
test('orchestrator routes distinct intents to agents',()=>{const r=orchestrate('I want to send ₹75,000 from Dubai to my mother in Pune');assert.equal(r.intent,'remittance');assert.ok(r.agents.includes('Risk Analysis'));assert.equal(r.details.requiresConfirmation,true);assert.equal(r.details.requestedINR,75000);assert.ok(r.details.estimatedSourceAmount<4000);assert.throws(()=>orchestrate('I need to pay £18,000 in tuition'));assert.equal(orchestrate('Review a USD 5000 invoice').intent,'business')});
test('invoice extraction identifies fields and missing data',()=>{const x=extractInvoice('Invoice No: GB-1001\nSupplier: Global Supplies\nTotal: USD 5000\nDue Date: 2027-01-15');assert.equal(x.invoiceNumber,'GB-1001');assert.equal(x.amount,5000);assert.equal(x.currency,'USD');assert.deepEqual(x.missing,[]);assert.ok(extractInvoice('Invoice No: 10').missing.includes('amount'))});
test('invoice plan and forex history remain deterministic',()=>{const p=invoicePlan({invoiceNumber:'GB-1',supplier:'Supplier',amount:5000,currency:'USD'});assert.equal(p.exposureINR,421000);assert.equal(p.routes.length,3);assert.deepEqual(forexHistory('USD'),forexHistory('USD'));assert.throws(()=>forexHistory('USD',100))});
test('timing guide considers rate position and deadline without forecasting',()=>{
  const lower=[80,81,82,83,79,78,77,82];
  assert.equal(timingAdvice({amount:1000,currency:'USD',deadlineDays:7,observations:lower}).action,'favorable_now');
  assert.equal(timingAdvice({amount:1000,currency:'USD',deadlineDays:7,observations:[80,81,82,83,84,85,86,79]}).action,'wait_and_watch');
  assert.equal(timingAdvice({amount:1000,currency:'USD',deadlineDays:1,observations:[80,81,82,83,84,85,86,79]}).action,'send_when_ready');
  assert.equal(timingAdvice({amount:1000,currency:'USD',deadlineDays:7,observations:[80,81,82,83,84,85,86,83]}).action,'no_clear_edge');
  assert.throws(()=>timingAdvice({amount:1000,currency:'USD',deadlineDays:-1}));
  assert.throws(()=>orchestrate('Send 300 to Yash'),/sending currency/);
});
