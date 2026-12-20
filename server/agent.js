import {analyzeMarket} from './forex.js';
import {currencyForCountry} from '../public/countries.js';
import {assessTax} from './tax.js';
import {extractBillText,inspectImage} from './vision.js';
import {draftForexEmail} from './reminder.js';
import {sendEmail} from './email.js';

const invalid=message=>Object.assign(new Error(message),{status:400});

// One Forex Intelligence agent coordinates these tools. Each tool has a concrete result.
export async function analyzePayment(input,marketProvider){
  const tools=[];
  const run=async(name,work)=>{const startedAt=new Date().toISOString();const value=await work();tools.push({name,status:'complete',startedAt,finishedAt:new Date().toISOString()});return value};
  const request=await run('Purpose review',()=>{
    const amount=Number(input.amount),from=String(input.from||'').toUpperCase(),to=String(input.to||'').toUpperCase();
    const sourceCountry=String(input.sourceCountry||''),destinationCountry=String(input.destinationCountry||'');
    if(!currencyForCountry(sourceCountry)||!currencyForCountry(destinationCountry))throw invalid('Choose supported source and destination countries');
    if(currencyForCountry(sourceCountry)!==from||currencyForCountry(destinationCountry)!==to||from===to)throw invalid('Currency must match the selected country');
    if(!(amount>0&&amount<=10000000))throw invalid('Enter a valid amount');
    if(!String(input.purpose||'').trim())throw invalid('Add a purpose photo or enter the purpose manually');
    const amountBasis=input.amountBasis==='destination'?'destination':'source';
    return {amount,amountBasis,from,to,sourceCountry,destinationCountry,purpose:String(input.purpose).trim(),deadlineDays:input.deadlineDays??7};
  });
  const market=await run('Live Forex rates',()=>marketProvider(request.from,request.to));
  const taxAssessment=await run('Fees and tax status',()=>assessTax(request));
  const analysis=await run('Trend and timing',()=>analyzeMarket(market,request.amount,request.deadlineDays,taxAssessment,request.amountBasis));
  await run('Best sending dates',()=>analysis.options);
  return {...analysis,agent:'Forex Intelligence',tools};
}
export {extractBillText,inspectImage,draftForexEmail,sendEmail};
