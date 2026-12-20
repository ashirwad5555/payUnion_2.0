import test from 'node:test';
import assert from 'node:assert/strict';

const base=process.env.API_TEST_BASE_URL;
const call=async(path,method='GET',data,token)=>{
  const response=await fetch(`${base}/api${path}`,{method,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  return {status:response.status,...await response.json()};
};

test('mock HTTP journeys, ownership and approval gates',{skip:!base},async()=>{
  const email=`demo-${Date.now()}@example.test`;
  const landing=await fetch(base);
  assert.equal(landing.status,200);
  assert.match(await landing.text(),/GlobalBridge AI/);
  assert.match(landing.headers.get('content-security-policy'),/default-src 'self'/);
  assert.equal((await call('/health')).data.database,'isolated-test-memory');
  assert.equal((await call('/register','POST',{name:'Demo User',email,password:'testing-password'})).status,201);
  assert.equal((await call('/register','POST',{name:'Duplicate',email,password:'testing-password'})).status,409);
  assert.equal((await call('/login','POST',{email,password:'wrong-password'})).status,401);
  const login=await call('/login','POST',{email,password:'testing-password'});
  assert.equal(login.status,200);
  const token=login.data.token;
  assert.equal((await call('/dashboard')).status,401);
  assert.equal((await call('/dashboard','GET',undefined,token)).status,200);
  const agents=await call('/agents','GET',undefined,token);
  assert.equal(agents.status,200);
  assert.equal(agents.data.agents.length,8);
  assert.ok(agents.data.agents.some(agent=>agent.name==='Risk Analysis'));
  assert.equal((await call('/forex/history?currency=USD&days=14')).data.points.length,14);

  const recipient=await call('/recipients','POST',{name:'Mother',country:'India',relationship:'Family'},token);
  assert.equal(recipient.status,201);
  assert.equal((await call('/recipients','GET',undefined,token)).data.length,1);

  const quote=await call('/remittances/quote','POST',{amount:3000,currency:'AED',recipient:'Mother'},token);
  assert.equal(quote.status,201);
  assert.equal(quote.data.routes[0].simulated,true);
  const action={quoteId:quote.data.quoteId,provider:quote.data.routes[0].provider,recipient:'Mother'};
  assert.equal((await call('/remittances/confirm','POST',{...action,confirm:false},token)).status,400);
  assert.equal((await call('/remittances/confirm','POST',{...action,confirm:true},token)).status,201);
  assert.equal((await call('/remittances/confirm','POST',{...action,confirm:true},token)).status,409);
  assert.equal((await call('/transactions','GET',undefined,token)).data.length,1);

  const student=await call('/students','POST',{destination:'UK',university:'Example University',tuition:18000,currency:'GBP',months:12,livingMonthly:1200},token);
  assert.equal(student.status,201);
  assert.ok(student.data.totalINR>student.data.tuitionINR);
  assert.equal((await call(`/students/${student.data._id}`,'PATCH',{livingMonthly:1300},token)).status,200);
  assert.equal((await call('/tuition-payments','POST',{planId:student.data._id,confirm:false},token)).status,400);
  assert.equal((await call('/tuition-payments','POST',{planId:student.data._id,confirm:true},token)).status,201);
  assert.equal((await call('/tuition-payments','POST',{planId:student.data._id,confirm:true},token)).status,409);
  const travel=await call('/travel','POST',{destination:'Singapore',currency:'SGD',days:7,budgetDaily:100,accommodation:700,transport:250},token);
  assert.equal(travel.status,201);
  assert.equal((await call(`/travel/${travel.data._id}`,'PATCH',{budgetDaily:110},token)).status,200);

  const extraction=await call('/invoices/extract','POST',{filename:'sample-invoice.txt',content:'Invoice No: GB-1001\nSupplier: Global Supplies\nTotal: USD 5000\nDue Date: 2027-01-15'},token);
  assert.equal(extraction.status,201);
  assert.equal(extraction.data.invoiceNumber,'GB-1001');
  assert.equal(extraction.data.amount,5000);
  const invoice=await call('/invoices','POST',{invoiceNumber:'GB-1001',supplier:'Global Supplies',amount:5000,currency:'USD',dueDate:'2027-01-15'},token);
  assert.equal(invoice.status,201);
  assert.equal((await call(`/invoices/${invoice.data._id}/pay`,'POST',{confirm:false},token)).status,400);
  assert.equal((await call(`/invoices/${invoice.data._id}/pay`,'POST',{confirm:true},token)).status,201);
  assert.equal((await call(`/invoices/${invoice.data._id}/pay`,'POST',{confirm:true},token)).status,409);
  assert.equal((await call(`/invoices/${invoice.data._id}/reconcile`,'POST',{reference:'DEMO-REF-1'},token)).status,200);
  assert.equal((await call('/transactions','GET',undefined,token)).data.length,3);
  assert.equal((await call('/documents','GET',undefined,token)).data.length,1);
  const upload=await call('/documents/upload','POST',{filename:'sample.txt',mime:'text/plain',contentBase64:Buffer.from('Invoice No: GB-1002\nSupplier: Example Co\nTotal: USD 100').toString('base64')},token);
  assert.equal(upload.status,201);
  assert.equal(upload.data.extracted.invoiceNumber,'GB-1002');
  assert.equal((await call('/documents/upload','POST',{filename:'fake.pdf',mime:'application/pdf',contentBase64:Buffer.from('not a PDF').toString('base64')},token)).status,400);
  const downloaded=await fetch(`${base}/api/documents/${upload.data.id}/download`,{headers:{authorization:`Bearer ${token}`}});
  assert.equal(downloaded.status,200);
  assert.match(await downloaded.text(),/GB-1002/);
  const notices=(await call('/notifications','GET',undefined,token)).data;
  assert.ok(notices.length>=2);
  assert.equal((await call(`/notifications/${notices[0]._id}/read`,'PATCH',{},token)).status,200);

  const assistant=await call('/assistant','POST',{message:'I need to pay £18,000 in tuition'},token);
  assert.equal(assistant.status,201);
  assert.equal(assistant.data.intent,'student');
  assert.ok(assistant.data.agents.includes('Student Finance'));
  assert.equal((await call('/conversations','GET',undefined,token)).data.length,1);
  const otherEmail=`other-${Date.now()}@example.test`;
  await call('/register','POST',{name:'Other User',email:otherEmail,password:'testing-password'});
  const otherToken=(await call('/login','POST',{email:otherEmail,password:'testing-password'})).data.token;
  assert.equal((await call(`/students/${student.data._id}`,'PATCH',{livingMonthly:9999},otherToken)).status,404);
  assert.equal((await call(`/documents/${upload.data.id}/download`,'GET',undefined,otherToken)).status,404);
  assert.equal((await call(`/recipients/${recipient.data._id}`,'DELETE',undefined,otherToken)).status,404);
  assert.equal((await call(`/recipients/${recipient.data._id}`,'PATCH',{relationship:'Parent'},token)).status,200);
  assert.equal((await call('/logout','POST',{},token)).status,200);
  assert.equal((await call('/dashboard','GET',undefined,token)).status,401);
});
