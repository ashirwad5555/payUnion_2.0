import {countries} from '../public/countries.js';

const countryCode=value=>{
  const text=String(value||'').trim().toLowerCase();
  const aliases={usa:'US',uk:'GB',uae:'AE','united states of america':'US'};
  if(aliases[text])return aliases[text];
  return countries.find(country=>country.code.toLowerCase()===text||country.name.toLowerCase()===text)?.code||'';
};
const number=value=>{const parsed=Number(String(value??'').replaceAll(',',''));return parsed>0&&Number.isFinite(parsed)?parsed:null};
const cleanDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value):'';

export function extractBillText(text){
  const raw=String(text||'');
  const amount=raw.match(/(?:total|amount due|balance due|grand total)\s*[:#]?\s*(USD|INR|EUR|GBP|AED|CAD|AUD|SGD|JPY|\$|₹|€|£)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const due=raw.match(/(?:due date|pay by)\s*[:#]?\s*(\d{4}-\d{2}-\d{2})/i);
  const vendor=raw.match(/(?:vendor|bill from|pay to|supplier)\s*[:#]?\s*([^\n\r]+)/i);
  const source=raw.match(/(?:source country|payer country|from country)\s*[:#]?\s*([^\n\r]+)/i);
  const destination=raw.match(/(?:destination country|recipient country|vendor country|to country)\s*[:#]?\s*([^\n\r]+)/i);
  const symbol=amount?.[1];
  const currency=({'$':'USD','₹':'INR','€':'EUR','£':'GBP'}[symbol]||symbol||'').toUpperCase();
  return {recipient:vendor?.[1]?.trim()||'',amount:number(amount?.[2]),currency,amountRole:'recipient',sourceCountry:countryCode(source?.[1]),destinationCountry:countryCode(destination?.[1]),dueDate:cleanDate(due?.[1]),purpose:'Bill payment',status:amount?'needs_review':'unreadable',source:'text'};
}

export async function inspectImage({mime,base64,kind,key,model,fetcher=fetch}){
  if(!key)return {recipient:'',amount:null,currency:'',amountRole:'',sourceCountry:'',destinationCountry:'',dueDate:'',purpose:'',status:'needs_review',source:'mock',note:'Image analysis needs a Gemini API key. Enter details manually.'};
  const prompt=`Read this ${kind==='bill'?'bill or invoice':'payment purpose image, invoice, receipt, or item photo'}. Return only JSON with exactly these keys: recipient, amount, currency, amountRole, sourceCountry, destinationCountry, dueDate, purpose. Extract the recipient or vendor name, numeric amount, ISO 4217 currency, source and destination country as ISO 3166-1 alpha-2 codes, and due date YYYY-MM-DD when visible. amountRole must be "sender" if the amount is explicitly the amount to send, "recipient" if it is a bill total or recipient amount, or "" if unclear. For an item photo, infer a short purpose such as "Laptop purchase". Use empty strings or null for details absent or uncertain. Never invent a country, currency, amount, or date.`;
  const response=await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:mime,data:base64}}]}],generationConfig:{responseMimeType:'application/json'}}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error(`Image analysis failed (${response.status})`);
  const data=await response.json();
  const result=JSON.parse(data?.candidates?.[0]?.content?.parts?.find(part=>part.text)?.text||'{}');
  const currency=/^[A-Z]{3}$/.test(String(result.currency||'').toUpperCase())?String(result.currency).toUpperCase():'';
  const amountRole=['sender','recipient'].includes(result.amountRole)?result.amountRole:'';
  return {recipient:String(result.recipient||'').slice(0,120),amount:number(result.amount),currency,amountRole,sourceCountry:countryCode(result.sourceCountry),destinationCountry:countryCode(result.destinationCountry),dueDate:cleanDate(result.dueDate),purpose:String(result.purpose||'').slice(0,160),status:'needs_review',source:'gemini',note:'Gemini filled the details it could read. Confirm the countries, amount and purpose before comparing dates.'};
}
