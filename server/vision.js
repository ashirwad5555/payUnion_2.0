export function extractBillText(text) {
  const amountMatch = String(text).match(/(?:total|amount due|balance due)\s*[:#]?\s*(USD|INR|EUR|GBP|AED|\$|₹|€|£)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const dueMatch = String(text).match(/(?:due date|pay by)\s*[:#]?\s*(\d{4}-\d{2}-\d{2})/i);
  const vendorMatch = String(text).match(/(?:vendor|bill from|pay to)\s*[:#]?\s*([^\n\r]+)/i);
  const symbol = amountMatch?.[1];
  const currency = { '$':'USD', '₹':'INR', '€':'EUR', '£':'GBP' }[symbol] || symbol || '';
  return {recipient:vendorMatch?.[1]?.trim() || '', amount:amountMatch ? Number(amountMatch[2].replaceAll(',','')) : null, currency, dueDate:dueMatch?.[1] || '', purpose:'Bill payment', status:amountMatch ? 'needs_review':'unreadable'};
}
export async function inspectImage({mime, base64, kind, key, model, fetcher=fetch}) {
  if (!key) return {recipient:'',amount:null,currency:'',dueDate:'',purpose:'',status:'needs_review',source:'mock',note:'Image analysis needs a Gemini API key. Enter details manually.'};
  const prompt = kind === 'bill' ? 'Read this bill or invoice. Return only JSON with recipient, amount, currency (ISO 4217), dueDate (YYYY-MM-DD), purpose. Use empty strings or null for uncertain values. Never invent missing data.' : 'Identify the purchase or transfer purpose from this image. Return only JSON with purpose. Use an empty string if uncertain.';
  const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:mime,data:base64}}]}],generationConfig:{responseMimeType:'application/json'}}),signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error(`Image analysis failed (${response.status})`);
  const data = await response.json();
  const result = JSON.parse(data?.candidates?.[0]?.content?.parts?.find(p=>p.text)?.text || '{}');
  return {recipient:String(result.recipient||'').slice(0,120),amount:Number(result.amount)>0?Number(result.amount):null,currency:String(result.currency||'').toUpperCase().slice(0,3),dueDate:String(result.dueDate||'').slice(0,10),purpose:String(result.purpose||'').slice(0,160),status:'needs_review',source:'gemini',note:'Review all extracted details before continuing.'};
}
