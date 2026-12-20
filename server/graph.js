import {Annotation,StateGraph,START,END} from '@langchain/langgraph';
import {parseRequest,quotes,risk,timingAdvice} from './logic.js';

export const agentCatalog=[
  {name:'Supervisor',role:'Routes the request and coordinates the workflow',group:'Core',icon:'✦'},
  {name:'Forex Intelligence',role:'Compares simulated rates, fees and INR outcomes',group:'Core',icon:'↔'},
  {name:'Document Intelligence',role:'Checks required documents and invoice fields',group:'Core',icon:'▧'},
  {name:'Risk Analysis',role:'Applies deterministic review rules and risk flags',group:'Core',icon:'◈'},
  {name:'Remittance',role:'Prepares and tracks mock transfers after approval',group:'Journey',icon:'↗'},
  {name:'SMB Invoice',role:'Reviews invoices, exposure and reconciliation',group:'Journey',icon:'▤'}
];

const State=Annotation.Root({
  message:Annotation(),parsed:Annotation(),routes:Annotation(),timing:Annotation(),details:Annotation(),
  agents:Annotation({reducer:(current,next)=>[...current,...next],default:()=>[]}),
  summary:Annotation()
});

const graph=new StateGraph(State)
  .addNode('supervisor',state=>({parsed:parseRequest(state.message),agents:['Supervisor']}))
  .addNode('forex',state=>{
    const {currency,sourceAmount}=state.parsed;
    return {routes:quotes(sourceAmount,currency),timing:state.parsed.intent==='remittance'&&currency!=='INR'?timingAdvice({amount:sourceAmount,currency,deadlineDays:state.parsed.deadlineDays}):null,agents:['Forex Intelligence']};
  })
  .addNode('remittance',state=>({details:{quotes:state.routes,timing:state.timing,requestedINR:state.parsed.targetINR,estimatedSourceAmount:state.parsed.sourceAmount,sourceCurrency:state.parsed.currency,requiresConfirmation:true},agents:['Remittance']}))
  .addNode('business',state=>({details:{quotes:state.routes,exposureINR:state.routes[0].receivedINR,requiresConfirmation:true},agents:['SMB Invoice']}))
  .addNode('documents',state=>({details:{...state.details,documents:['identity','purpose evidence']},agents:['Document Intelligence']}))
  .addNode('risk',state=>({details:{...state.details,risk:risk(state.parsed.targetINR||state.routes[0].receivedINR)},agents:['Risk Analysis']}))
  .addNode('final',state=>({summary:`Simulated ${state.parsed.intent} analysis prepared. Review fees, documents and assumptions before confirming any mock action.`}))
  .addEdge(START,'supervisor')
  .addEdge('supervisor','forex')
  .addConditionalEdges('forex',state=>state.parsed.intent,{remittance:'remittance',business:'business'})
  .addEdge('remittance','documents')
  .addEdge('business','documents')
  .addEdge('documents','risk')
  .addEdge('risk','final')
  .addEdge('final',END)
  .compile();

export async function runAgentWorkflow(message){
  const state=await graph.invoke({message},{recursionLimit:12});
  return {intent:state.parsed.intent,agents:state.agents,details:state.details,summary:state.summary,simulated:true};
}
