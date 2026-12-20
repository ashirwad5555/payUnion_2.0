export const rates = {AED: 23.1, USD: 84.2, GBP: 107.3, EUR: 91.5, CAD: 61.8, AUD: 55.4, SGD: 62.5, INR: 1};
export const round = n => Math.round(n * 100) / 100;
export function quotes(amount, currency) {
  if (!Number.isFinite(amount) || amount <= 0 || !rates[currency]) throw new Error('Enter a positive amount and supported currency');
  const routes=[
    {provider:'Bridge Direct', rate:rates[currency], fee:199},
    {provider:'Global Transfer', rate:round(rates[currency]*0.996), fee:99},
    {provider:'Bank Wire', rate:round(rates[currency]*0.985), fee:499}
  ].map(x=>({...x, currency, amount, receivedINR:round(amount*x.rate-x.fee), simulated:true})).sort((a,b)=>b.receivedINR-a.receivedINR);
  if(routes[0].receivedINR<=0)throw new Error('Amount is too small to cover simulated fees');
  return routes.map(route=>({...route,receivedINR:Math.max(0,route.receivedINR)}));
}
export function risk(amount, documents=[]) {
  const indicators=[];
  if (amount>1000000) indicators.push('Large transfer: review source of funds');
  if (!documents.includes('identity')) indicators.push('Identity document needed');
  return {score:Math.min(90,10+indicators.length*25), indicators, status:indicators.length?'review':'low', simulated:true};
}
export function extractInvoice(text){
  if(typeof text!=='string'||!text.trim()||text.length>100000)throw new Error('Provide invoice text under 100 KB');
  const invoiceNumber=text.match(/(?:invoice\s*(?:no|number|#)\s*[:#]?\s*)([A-Z0-9-]+)/i)?.[1]||null;
  const amount=Number(text.match(/(?:amount|total)\s*[: ]\s*(?:USD|GBP|EUR|AED|\$|£|€)?\s*([\d,.]+)/i)?.[1]?.replaceAll(',',''))||null;
  const currency=text.match(/\b(USD|GBP|EUR|AED|CAD|AUD|SGD)\b/i)?.[1]?.toUpperCase()||null;
  const supplier=text.match(/supplier\s*:\s*([^\n]+)/i)?.[1]?.trim()||null;
  const dueDate=text.match(/due\s*date\s*:\s*(\d{4}-\d{2}-\d{2})/i)?.[1]||null;
  const missing=['invoiceNumber','amount','currency','supplier'].filter(key=>!({invoiceNumber,amount,currency,supplier})[key]);
  return {invoiceNumber,amount,currency,supplier,dueDate,missing,simulated:true};
}
export function invoicePlan({invoiceNumber,supplier,amount,currency,dueDate}){
  amount=Number(amount);
  if(!invoiceNumber||!supplier||!Number.isFinite(amount)||amount<=0||!rates[currency])throw new Error('Enter an invoice number, supplier, positive amount and supported currency');
  if(dueDate&&!/^\d{4}-\d{2}-\d{2}$/.test(dueDate))throw new Error('Due date must use YYYY-MM-DD');
  const routes=quotes(amount,currency);
  return {invoiceNumber:String(invoiceNumber).slice(0,80),supplier:String(supplier).slice(0,120),amount,currency,dueDate:dueDate||null,exposureINR:round(amount*rates[currency]),routes,documents:['invoice','supplier identity','purpose evidence'],status:'review',simulated:true};
}
export function forexHistory(currency,days=14){
  if(!rates[currency]||!Number.isInteger(days)||days<1||days>90)throw new Error('Enter a supported currency and 1–90 days');
  return Array.from({length:days},(_,i)=>({day:i+1,rate:round(rates[currency]*(1+Math.sin((i+2)*.71)*.007+Math.cos(i*.33)*.003)),simulated:true}));
}
export function classify(message) {
  const s=message.toLowerCase();
  if(/\b(?:tuition|university|student|study|travel|trip|holiday)\b/.test(s))throw new Error('PayUnion currently supports transfers and business invoices');
  return /invoice|supplier|business|smb/.test(s)?'business':'remittance';
}
export function parseRequest(message){
  if(!message||typeof message!=='string'||message.length>2000)throw new Error('Enter a request under 2000 characters');
  const intent=classify(message);
  const match=message.match(/(?:₹|£|\$|€)?\s*([\d,]+(?:\.\d+)?)/);
  const amount=match?Number(match[1].replaceAll(',','')):null;
  if(!Number.isFinite(amount)||amount<=0)throw new Error('Include a positive amount in your request');
  const currency=message.includes('£')?'GBP':message.includes('€')?'EUR':/dubai|uae|aed/i.test(message)?'AED':message.includes('$')?'USD':'INR';
  const targetINR=message.includes('₹')&&currency!=='INR'?amount:null;
  const sourceAmount=targetINR?round((targetINR+199)/rates[currency]):amount;
  return {intent,amount,currency,targetINR,sourceAmount};
}
export function orchestrate(message) {
  const {intent,amount,currency,targetINR,sourceAmount}=parseRequest(message);
  const steps=['Supervisor']; let details;
  steps.push('Forex Intelligence',intent==='business'?'SMB Invoice':'Remittance','Document Intelligence','Risk Analysis');details={quotes:quotes(sourceAmount,currency),requestedINR:targetINR,estimatedSourceAmount:sourceAmount,sourceCurrency:currency,risk:risk(targetINR||amount),documents:['identity','purpose evidence'],requiresConfirmation:true};
  return {intent,agents:steps,details,summary:`Simulated ${intent} analysis prepared. Review fees, documents and assumptions before confirming any mock action.`,simulated:true};
}
