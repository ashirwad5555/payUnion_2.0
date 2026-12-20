import {analyzeMarket} from './forex.js';

export async function runWorkflow(input,marketProvider){
  const trace=[];
  const stage=async(name,work)=>{const startedAt=new Date().toISOString();const value=await work();trace.push({agent:name,status:'complete',startedAt,finishedAt:new Date().toISOString()});return value};
  const request=await stage('Supervisor',()=>{
    const amount=Number(input.amount),from=String(input.from||'').toUpperCase(),to=String(input.to||'').toUpperCase();
    if(!/^[A-Z]{3}$/.test(from)||!/^[A-Z]{3}$/.test(to)||from===to)throw Error('Choose different three-letter source and destination currencies');
    if(!(amount>0&&amount<=10000000))throw Error('Enter a valid amount');
    return {amount,from,to,deadlineDays:input.deadlineDays??7,taxPercent:input.taxPercent??0};
  });
  const market=await stage('Forex Intelligence',()=>marketProvider(request.from,request.to));
  const analysis=await stage('Remittance',()=>analyzeMarket(market,request.amount,request.deadlineDays,request.taxPercent));
  const documents=await stage('Document Intelligence',()=>({attachmentReviewed:Boolean(input.attachmentReviewed),purpose:String(input.purpose||'').slice(0,160),note:'Review extracted fields and any required payment documents before acting.'}));
  const risk=await stage('Risk Analysis',()=>({status:'review_required',note:'Identity, recipient and payment purpose require review. This simulation does not perform compliance screening.'}));
  return {...analysis,documents,risk,trace};
}
