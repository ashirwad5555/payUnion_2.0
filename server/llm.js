const endpoint='https://generativelanguage.googleapis.com/v1beta';

export function createLlmProvider({kind='mock',key,model,fetchImpl=fetch,timeoutMs=12000}={}){
  if(kind==='mock')return {kind,async summarize(result){return result.summary},async structured(){return {mode:'mock',simulated:true}}};
  if(kind!=='gemini')throw new Error('Unsupported AI provider');
  if(!key||!model)throw new Error('Gemini mode requires an API key and model');
  let modelVerified=false;
  async function request(path,options={}){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetchImpl(`${endpoint}${path}`,{...options,headers:{'content-type':'application/json','x-goog-api-key':key},signal:controller.signal});
      if(!response.ok)throw Object.assign(new Error('Gemini request failed'),{status:502});
      return await response.json();
    }catch(error){
      if(error.name==='AbortError')throw Object.assign(new Error('Gemini timed out'),{status:504});
      if(error.status)throw error;
      throw Object.assign(new Error('Gemini unavailable'),{status:502});
    }finally{clearTimeout(timer)}
  }
  async function verifyModel(){
    const response=await request('/models?pageSize=1000');
    const available=(response.models||[]).some(entry=>entry.name===`models/${model}`&&entry.supportedGenerationMethods?.includes('generateContent'));
    if(!available)throw Object.assign(new Error('Configured Gemini model is not available'),{status:502});
    modelVerified=true;
    return {model,available:true};
  }
  async function generate(prompt,structured=false){
    if(!modelVerified)await verifyModel();
    const response=await request(`/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.2,...(structured?{responseMimeType:'application/json'}:{})}})});
    const text=response.candidates?.[0]?.content?.parts?.[0]?.text;
    if(!text)throw Object.assign(new Error('Gemini returned no response'),{status:502});
    return text;
  }
  return {kind,verifyModel,async summarize(result){return generate(`Summarize this simulated financial analysis in two clear sentences. Never claim live rates, regulatory approval or executed real transfers. ${JSON.stringify(result)}`)},async structured(prompt){try{return JSON.parse(await generate(prompt,true))}catch(error){if(error instanceof SyntaxError)throw Object.assign(new Error('Gemini returned invalid JSON'),{status:502});throw error}}};
}
