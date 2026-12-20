import {readFile} from 'node:fs/promises';
import {MongoClient,ObjectId} from 'mongodb';

const config=Object.fromEntries((await readFile(new URL('../.env',import.meta.url),'utf8')).split('\n').filter(line=>line.includes('=')).map(line=>{const split=line.indexOf('=');return [line.slice(0,split),line.slice(split+1)]}));
const normal=process.env.ATLAS_SMOKE_TARGET==='normal';
const baseline=process.env.ATLAS_SMOKE_BASELINE==='1';
const base=normal?'http://127.0.0.1:8000':process.env.API_TEST_BASE_URL||'http://127.0.0.1:8002';
const database=normal?(config.MONGODB_DATABASE||'globalbridge_ai'):(process.env.MONGODB_TEST_DATABASE||config.MONGODB_TEST_DATABASE||'globalbridge_ai_test');
if(!config.MONGODB_URI)throw new Error('MONGODB_URI is required');
const client=new MongoClient(config.MONGODB_URI,{serverSelectionTimeoutMS:8000});
let userId,token;
async function call(path,method='GET',body){
  const response=await fetch(`${base}/api${path}`,{method,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const payload=await response.json();
  if(!response.ok)throw new Error(`${method} ${path} returned ${response.status}: ${payload.error}`);
  return payload.data;
}
try{
  await client.connect();
  const health=await call('/health');
  if(health.database!=='atlas')throw new Error('Smoke runtime is not Atlas-backed');
  const email=`atlas-smoke-${Date.now()}@example.test`;
  const user=await call('/register','POST',{name:'Atlas Smoke',email,password:'temporary-test-password'});
  userId=user.id;
  token=(await call('/login','POST',{email,password:'temporary-test-password'})).token;
  await call('/dashboard');
  if(!baseline){
    const timing=await call('/timing?amount=300&currency=USD&deadlineDays=7');
    if(!timing.simulated||timing.observations.length!==14)throw new Error('Timing guide did not return 14 sample observations');
  }
  const analysis=await call('/assistant','POST',{message:'Send 300 USD to Yash'});
  if(analysis.agents.join('→')!=='Supervisor→Forex Intelligence→Remittance→Document Intelligence→Risk Analysis')throw new Error('Agent order did not match');
  const quote=await call('/remittances/quote','POST',{amount:300,currency:'USD',recipient:'Yash'});
  await call('/remittances/confirm','POST',{quoteId:quote.quoteId,provider:quote.routes[0].provider,recipient:'Yash',confirm:true});
  const invoice=await call('/invoices','POST',{invoiceNumber:`SMOKE-${Date.now()}`,supplier:'Test Supplier',amount:500,currency:'USD'});
  await call(`/invoices/${invoice._id}/pay`,'POST',{confirm:true});
  await call(`/invoices/${invoice._id}/reconcile`,'POST',{reference:'ATLAS-SMOKE'});
  if(!normal){
    const document=await call('/documents/upload','POST',{filename:'smoke.txt',mime:'text/plain',contentBase64:Buffer.from('Invoice No: SMOKE-1\nSupplier: Test Supplier\nTotal: USD 500').toString('base64')});
    const download=await fetch(`${base}/api/documents/${document.id}/download`,{headers:{authorization:`Bearer ${token}`}});
    if(!download.ok||!(await download.text()).includes('SMOKE-1'))throw new Error('Document download failed');
  }
  if((await call('/transactions')).length!==2)throw new Error('Transaction count did not match');
  await call('/logout','POST',{});
  console.log(`Atlas-backed runtime smoke passed: auth, dashboard, ${baseline?'':'timing, '}five-agent workflow, transfer, invoice, ${normal?'':'document, '}logout`);
}finally{
  if(userId){
    const db=client.db(database);
    const names=['sessions','transactions','invoices','documents','conversations','agent_runs','notifications','recipients','forex_quotes','risk_assessments','audit_logs','payment_status_history'];
    for(const name of names)await db.collection(name).deleteMany({userId});
    await db.collection('users').deleteOne({_id:new ObjectId(userId)});
    console.log('Removed records for the temporary smoke user');
  }
  await client.close();
}
