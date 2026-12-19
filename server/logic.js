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
export function studentPlan({destination='UK',university='',tuition,currency='GBP',months=12,livingMonthly=1200}) {
  tuition=Number(tuition); months=Number(months); livingMonthly=Number(livingMonthly);
  if (!Number.isFinite(tuition)||tuition<=0||!Number.isInteger(months)||months<1||months>60||!Number.isFinite(livingMonthly)||livingMonthly<0) throw new Error('Enter valid tuition, months and living expenses');
  const best=quotes(tuition,currency)[0];
  return {destination,university,tuition,currency,months,livingMonthly,tuitionINR:round(tuition*best.rate+best.fee),livingTotal:round(livingMonthly*months),totalINR:round((tuition+livingMonthly*months)*best.rate+best.fee),monthlyINR:round(livingMonthly*best.rate),documents:['passport','admission letter','fee invoice','identity'],timeline:['Confirm admission','Compare simulated routes','Verify documents','Schedule tuition payment'],quote:best,simulated:true};
}
export function travelPlan({destination,currency='USD',days,budgetDaily,accommodation=0,transport=0}) {
  days=Number(days); budgetDaily=Number(budgetDaily); accommodation=Number(accommodation); transport=Number(transport);
  if (!destination||!Number.isInteger(days)||days<1||days>365||!Number.isFinite(budgetDaily)||budgetDaily<=0||!Number.isFinite(accommodation)||!Number.isFinite(transport)||accommodation<0||transport<0) throw new Error('Enter a destination, valid days and expenses');
  const subtotal=days*budgetDaily+accommodation+transport;
  const reserve=round(subtotal*.15); const quote=quotes(subtotal+reserve,currency)[0];
  return {destination,currency,days,budgetDaily,accommodation,transport,emergencyReserve:reserve,total:round(subtotal+reserve),totalINR:round((subtotal+reserve)*quote.rate+quote.fee),quote,simulated:true};
}
export function classify(message) {
  const s=message.toLowerCase();
  return /invoice|supplier|business|smb/.test(s)?'business':/tuition|university|student|study/.test(s)?'student':/travel|trip|holiday/.test(s)?'travel':'remittance';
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
  if(intent==='student'){steps.push('Forex Intelligence','Student Finance','Document Intelligence');details=studentPlan({tuition:amount,currency:currency==='INR'?'GBP':currency});}
  else if(intent==='travel'){steps.push('Forex Intelligence','Travel Finance');details=travelPlan({destination:'Selected destination',currency:currency==='INR'?'USD':currency,days:7,budgetDaily:amount});}
  else {steps.push('Forex Intelligence',intent==='business'?'SMB Invoice':'Remittance','Document Intelligence','Risk Analysis');details={quotes:quotes(sourceAmount,currency),requestedINR:targetINR,estimatedSourceAmount:sourceAmount,sourceCurrency:currency,risk:risk(targetINR||amount),documents:['identity','purpose evidence'],requiresConfirmation:true};}
  return {intent,agents:steps,details,summary:`Simulated ${intent} analysis prepared. Review fees, documents and assumptions before confirming any mock action.`,simulated:true};
}
