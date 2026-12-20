import test from 'node:test';
import assert from 'node:assert/strict';
import {mockMarket,fastForexMarket,analyzeMarket} from '../server/forex.js';
import {extractBillText,inspectImage} from '../server/vision.js';
import {sendEmail} from '../server/email.js';

test('FastForex adapter requests live and ten-day series with key server-side',async()=>{
  const calls=[];
  const fake=async url=>{const u=new URL(url);calls.push(u);return {ok:true,json:async()=>u.pathname.includes('fetch-one')?{result:{INR:84.1},updated:'2026-12-20'}:{results:{INR:Object.fromEntries(Array.from({length:10},(_,i)=>[`2026-12-${String(11+i).padStart(2,'0')}`,83+i*.1]))}}}};
  const m=await fastForexMarket('USD','INR','test-secret',fake,new Date('2026-12-20T12:00:00Z'));
  assert.equal(m.rate,84.1);assert.equal(m.points.length,10);assert.equal(calls[1].searchParams.get('interval'),'P1D');assert.equal(calls[1].searchParams.get('start'),'2026-12-11');assert(calls.every(u=>u.searchParams.get('api_key')==='test-secret'));
});
test('analysis ranks five routes and explains timing uncertainty',()=>{const m=mockMarket('USD','INR');const a=analyzeMarket(m,1000,7);assert.equal(a.options.length,5);assert.equal(a.market.points.length,10);assert.equal(a.forecast.length,8);assert(a.options.every((o,i)=>o.rank===i+1));assert(a.options.every((o,i)=>i===0||o.payout<=a.options[i-1].payout));assert.match(a.disclaimer,/not guaranteed/);const taxed=analyzeMarket(m,1000,7,5);assert.equal(taxed.options[0].tax,50);assert(taxed.options[0].payout<a.options[0].payout);});
test('bill text extraction leaves unknowns for review',()=>{const bill=extractBillText('Vendor: Acme Ltd\nAmount Due: USD 280.50\nDue Date: 2026-12-29');assert.equal(bill.recipient,'Acme Ltd');assert.equal(bill.amount,280.5);assert.equal(bill.dueDate,'2026-12-29');assert.equal(bill.status,'needs_review');});
test('Gemini vision adapter sends image and parses structured result',async()=>{let request;const result=await inspectImage({mime:'image/png',base64:'aGVsbG8=',kind:'purpose',key:'secret',model:'gemini-test',fetcher:async(u,o)=>{request={u,o};return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"purpose":"Laptop purchase"}'}]}}]})}}});assert.equal(result.purpose,'Laptop purchase');assert.equal(request.o.headers['x-goog-api-key'],'secret');assert.match(request.o.body,/inline_data/);});
test('SendGrid uses sender email and handles mock without delivery',async()=>{assert.equal((await sendEmail({to:'a@example.com',subject:'Hi',message:'Hi'})).status,'mock');let request;const result=await sendEmail({to:'a@example.com',subject:'Hi',message:'Hello',key:'secret',from:'verified@example.com',fetcher:async(u,o)=>{request={u,o};return {status:202}}});assert.equal(result.status,'accepted');assert.equal(JSON.parse(request.o.body).personalizations[0].to[0].email,'a@example.com');});

test('orchestrator executes five agents sequentially',async()=>{const {runWorkflow}=await import('../server/orchestrator.js');const result=await runWorkflow({amount:1000,from:'USD',to:'INR',purpose:'Family support'},async(from,to)=>mockMarket(from,to));assert.deepEqual(result.trace.map(x=>x.agent),['Supervisor','Forex Intelligence','Remittance','Document Intelligence','Risk Analysis']);assert.equal(result.risk.status,'review_required');});
