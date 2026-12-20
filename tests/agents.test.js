import test from 'node:test';
import assert from 'node:assert/strict';
import {runAgentWorkflow,agentCatalog} from '../server/graph.js';
import {createLlmProvider} from '../server/llm.js';

test('LangGraph coordinates specialist paths without network calls',async()=>{
  const cases=[
    ['Send ₹75,000 from Dubai to India','remittance',['Supervisor','Forex Intelligence','Remittance','Document Intelligence','Risk Analysis']],
    ['Pay £18,000 in tuition','student',['Supervisor','Forex Intelligence','Student Finance','Document Intelligence']],
    ['Review USD 5000 business invoice','business',['Supervisor','Forex Intelligence','SMB Invoice','Document Intelligence','Risk Analysis']],
    ['Plan a $100 travel day','travel',['Supervisor','Forex Intelligence','Travel Finance']]
  ];
  assert.equal(agentCatalog.length,8);
  assert.equal(agentCatalog.filter(agent=>agent.group==='Core').length,4);
  assert.equal(agentCatalog.filter(agent=>agent.group==='Journey').length,4);
  for(const [message,intent,agents] of cases){
    const result=await runAgentWorkflow(message);
    assert.equal(result.intent,intent);
    assert.deepEqual(result.agents,agents);
    assert.equal(result.simulated,true);
  }
});

test('mock LLM returns deterministic summary',async()=>{
  const provider=createLlmProvider({kind:'mock'});
  assert.equal(await provider.summarize({summary:'Mock summary'}),'Mock summary');
});

test('Gemini adapter validates model and parses structured JSON using a stub',async()=>{
  const calls=[];
  const fetchImpl=async(url,options)=>{
    calls.push({url,options});
    if(url.endsWith('/models?pageSize=1000'))return {ok:true,json:async()=>({models:[{name:'models/test-model',supportedGenerationMethods:['generateContent']}]})};
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:options.body.includes('responseMimeType')?'{"answer":"ok"}':'Mock explanation'}]}}]})};
  };
  const provider=createLlmProvider({kind:'gemini',key:'test-key',model:'test-model',fetchImpl});
  assert.equal(await provider.summarize({summary:'Simulated'}),'Mock explanation');
  assert.deepEqual(await provider.structured('Return JSON'),{answer:'ok'});
  assert.equal(calls.length,3);
  assert.equal(calls[0].options.headers['x-goog-api-key'],'test-key');
});

test('Gemini adapter reports unavailable models and timeouts',async()=>{
  const unavailable=createLlmProvider({kind:'gemini',key:'test-key',model:'missing',fetchImpl:async()=>({ok:true,json:async()=>({models:[]})})});
  await assert.rejects(unavailable.summarize({summary:'x'}),/not available/);
  const timeout=createLlmProvider({kind:'gemini',key:'test-key',model:'test-model',timeoutMs:5,fetchImpl:(_url,options)=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'}))))});
  await assert.rejects(timeout.verifyModel(),/timed out/);
});
