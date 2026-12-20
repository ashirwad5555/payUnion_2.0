import test from 'node:test';
import assert from 'node:assert/strict';
const base=process.env.API_TEST_BASE_URL;
test('complete mock journey and scheduled plan ownership',{skip:!base},async()=>{
  const email=`payunion-${Date.now()}@example.com`,password='test-pass-123';
  async function call(path,method='GET',data,token){const response=await fetch(base+'/api'+path,{method,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:data?JSON.stringify(data):undefined});const json=await response.json();return {status:response.status,...json}}
  const health=await call('/health');assert.equal(health.data.forex,'mock');assert.equal(health.data.email,'mock');
  assert.equal((await call('/register','POST',{name:'Test User',email,password})).status,201);
  const login=await call('/login','POST',{email,password}),token=login.data.token;assert(token);
  const input={kind:'person',recipient:'Alex',sourceCountry:'US',destinationCountry:'IN',amount:1000,from:'USD',to:'INR',purpose:'Family support',deadlineDays:7};
  const analysis=await call('/analyze','POST',input,token);assert.equal(analysis.data.options.length,5);assert.match(analysis.data.options[0].sendTime,/^\d{2}:00 UTC$/);assert.equal(new Set(analysis.data.options.map(o=>o.date)).size,5);assert.equal(analysis.data.agent,'Forex Intelligence');assert.equal(analysis.data.taxAssessment.amount,null);const option=analysis.data.options[0];
  assert.equal((await call('/analyze','POST',{...input,from:'EUR'},token)).status,400);assert.equal((await call('/analyze','POST',{...input,purpose:''},token)).status,400);
  const saved=await call('/plans','POST',{...input,route:option.route,date:option.date},token);assert.equal(saved.status,201);assert.equal(saved.data.emailStatus,'mock');
  const list=await call('/plans','GET',null,token);assert.equal(list.data.length,1);assert.equal(list.data[0].purpose,'Family support');
  const revised={...input,recipient:'Alex Updated',amount:1200,purpose:'Family support update'};
  const revisedQuote=await call('/analyze','POST',revised,token),revisedOption=revisedQuote.data.options[0];
  const updated=await call(`/plans/${saved.data.id}`,'PATCH',{...revised,route:revisedOption.route,date:revisedOption.date,targetRate:'',action:'update'},token);
  assert.equal(updated.status,200);assert.equal(updated.data.id,saved.data.id);assert.equal(updated.data.recipient,'Alex Updated');assert.equal(updated.data.amount,1200);
  const reopened=await call('/plans','GET',null,token);assert.equal(reopened.data.length,1);assert.equal(reopened.data[0].recipient,'Alex Updated');
  const paid=await call('/transactions','POST',{planId:saved.data.id,confirm:true},token);assert.equal(paid.status,201);assert.equal(paid.data.simulated,true);assert.equal(paid.data.steps.length,5);
  assert.equal((await call('/transactions','POST',{planId:saved.data.id,confirm:true},token)).status,409);
  const otherEmail=`other-${Date.now()}@example.com`;await call('/register','POST',{name:'Other',email:otherEmail,password});const other=(await call('/login','POST',{email:otherEmail,password})).data.token;assert.equal((await call('/plans','GET',null,other)).data.length,0);assert.equal((await call(`/plans/${saved.data.id}`,'PATCH',{...revised,route:revisedOption.route,date:revisedOption.date,action:'update'},other)).status,409);
  const billInput={...input,kind:'bill',recipient:'Example Vendor',amount:4200,amountBasis:'destination',purpose:'Invoice',dueDate:'2026-12-29'};const billAnalysis=await call('/analyze','POST',billInput,token);assert.equal(billAnalysis.data.amountBasis,'destination');const billOption=billAnalysis.data.options[0];const bill=await call('/plans','POST',{...billInput,route:billOption.route,date:billOption.date},token);assert.equal(bill.status,201);assert.equal(bill.data.kind,'bill');assert.equal(bill.data.amountBasis,'destination');assert(bill.data.option.sourceAmount<4200);
  const extracted=await call('/inspect','POST',{kind:'bill',mime:'text/plain',content:'Vendor: Example\nAmount Due: EUR 42.00\nDue Date: 2026-12-29'},token);assert.equal(extracted.data.amount,42);
});
