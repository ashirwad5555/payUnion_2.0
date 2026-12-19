import test from 'node:test';
import assert from 'node:assert/strict';
import {quotes,risk,studentPlan,travelPlan,orchestrate} from '../server/logic.js';

test('forex compares total received after fees',()=>{const q=quotes(1000,'USD');assert.equal(q.length,3);assert.ok(q[0].receivedINR>=q[1].receivedINR);assert.equal(q[0].simulated,true);assert.throws(()=>quotes(-1,'USD'))});
test('risk signals missing identity and high amount',()=>{const r=risk(1200000);assert.equal(r.status,'review');assert.equal(r.indicators.length,2);assert.equal(risk(100,['identity']).status,'low')});
test('student plan adds living and tuition costs',()=>{const p=studentPlan({tuition:18000,currency:'GBP',months:12,livingMonthly:1200});assert.equal(p.livingTotal,14400);assert.ok(p.totalINR>p.tuitionINR);assert.equal(p.timeline.length,4);assert.throws(()=>studentPlan({tuition:18000,livingMonthly:'nope'}))});
test('travel plan includes emergency reserve',()=>{const p=travelPlan({destination:'Singapore',currency:'SGD',days:7,budgetDaily:100,accommodation:700,transport:250});assert.equal(p.emergencyReserve,247.5);assert.equal(p.total,1897.5);assert.throws(()=>travelPlan({destination:'Singapore',days:7,budgetDaily:100,transport:'invalid'}))});
test('orchestrator routes distinct intents to agents',()=>{const r=orchestrate('I want to send ₹75,000 from Dubai to my mother in Pune');assert.equal(r.intent,'remittance');assert.ok(r.agents.includes('Risk Analysis'));assert.equal(r.details.requiresConfirmation,true);assert.equal(r.details.requestedINR,75000);assert.ok(r.details.estimatedSourceAmount<4000);assert.equal(orchestrate('I need to pay £18,000 in tuition').intent,'student');assert.equal(orchestrate('Review a USD 5000 invoice').intent,'business')});
