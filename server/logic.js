export const rates = {AED: 23.1, USD: 84.2, GBP: 107.3, EUR: 91.5, CAD: 61.8, AUD: 55.4, SGD: 62.5, INR: 1};
export const round = n => Math.round(n * 100) / 100;
export function quotes(amount, currency) {
  if (!Number.isFinite(amount) || amount <= 0 || !rates[currency]) throw new Error('Enter a positive amount and supported currency');
  return [
    {provider:'Bridge Direct', rate:rates[currency], fee:199},
    {provider:'Global Transfer', rate:round(rates[currency]*0.996), fee:99},
    {provider:'Bank Wire', rate:round(rates[currency]*0.985), fee:499}
  ].map(x=>({...x, currency, amount, receivedINR:round(amount*x.rate-x.fee), simulated:true})).sort((a,b)=>b.receivedINR-a.receivedINR);
}
export function risk(amount, documents=[]) {
  const indicators=[];
  if (amount>1000000) indicators.push('Large transfer: review source of funds');
  if (!documents.includes('identity')) indicators.push('Identity document needed');
  return {score:Math.min(90,10+indicators.length*25), indicators, status:indicators.length?'review':'low', simulated:true};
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
export function orchestrate(message) {
  if (!message||typeof message!=='string'||message.length>2000) throw new Error('Enter a request under 2000 characters');
  const intent=classify(message); const match=message.match(/(?:₹|£|\$|€)?\s*([\d,]+(?:\.\d+)?)/); const amount=match?Number(match[1].replaceAll(',','')):75000;
  const currency=message.includes('£')?'GBP':message.includes('€')?'EUR':/dubai|uae|aed/i.test(message)?'AED':message.includes('$')?'USD':'INR';
  const targetINR=message.includes('₹')&&currency!=='INR'?amount:null;
  const sourceAmount=targetINR?round((targetINR+199)/rates[currency]):amount;
  const steps=['Supervisor']; let details;
  if(intent==='student'){steps.push('Forex Intelligence','Student Finance','Document Intelligence');details=studentPlan({tuition:amount,currency:currency==='INR'?'GBP':currency});}
  else if(intent==='travel'){steps.push('Forex Intelligence','Travel Finance');details=travelPlan({destination:'Selected destination',currency:currency==='INR'?'USD':currency,days:7,budgetDaily:amount});}
  else {steps.push('Forex Intelligence',intent==='business'?'SMB Invoice':'Remittance','Document Intelligence','Risk Analysis');details={quotes:quotes(sourceAmount,currency),requestedINR:targetINR,estimatedSourceAmount:sourceAmount,sourceCurrency:currency,risk:risk(targetINR||amount),documents:['identity','purpose evidence'],requiresConfirmation:true};}
  return {intent,agents:steps,details,summary:`Simulated ${intent} analysis prepared. Review fees, documents and assumptions before confirming any mock action.`,simulated:true};
}
