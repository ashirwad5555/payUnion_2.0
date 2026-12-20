import {Annotation,StateGraph,START,END} from '@langchain/langgraph';
import {parseRequest,quotes,risk,studentPlan,travelPlan} from './logic.js';

export const agentCatalog=[
  {name:'Supervisor',role:'Routes the request and coordinates the workflow',group:'Core',icon:'✦'},
  {name:'Forex Intelligence',role:'Compares simulated rates, fees and INR outcomes',group:'Core',icon:'↔'},
  {name:'Document Intelligence',role:'Checks required documents and invoice fields',group:'Core',icon:'▧'},
  {name:'Risk Analysis',role:'Applies deterministic review rules and risk flags',group:'Core',icon:'◈'},
  {name:'Remittance',role:'Prepares and tracks mock transfers after approval',group:'Journey',icon:'↗'},
  {name:'Student Finance',role:'Plans tuition and living expenses',group:'Journey',icon:'🎓'},
  {name:'SMB Invoice',role:'Reviews invoices, exposure and reconciliation',group:'Journey',icon:'▤'},
  {name:'Travel Finance',role:'Builds trip budgets and emergency reserves',group:'Journey',icon:'◇'}
];

const State=Annotation.Root({
  message:Annotation(),parsed:Annotation(),routes:Annotation(),details:Annotation(),
  agents:Annotation({reducer:(current,next)=>[...current,...next],default:()=>[]}),
  summary:Annotation()
});

const graph=new StateGraph(State)
  .addNode('supervisor',state=>({parsed:parseRequest(state.message),agents:['Supervisor']}))
  .addNode('forex',state=>{
    const {intent,amount,currency,sourceAmount}=state.parsed;
    const quoteCurrency=currency==='INR'?(intent==='student'?'GBP':intent==='travel'?'USD':'INR'):currency;
    return {routes:quotes(intent==='student'||intent==='travel'?amount:sourceAmount,quoteCurrency),agents:['Forex Intelligence']};
  })
  .addNode('remittance',state=>({details:{quotes:state.routes,requestedINR:state.parsed.targetINR,estimatedSourceAmount:state.parsed.sourceAmount,sourceCurrency:state.parsed.currency,requiresConfirmation:true},agents:['Remittance']}))
  .addNode('business',state=>({details:{quotes:state.routes,exposureINR:state.routes[0].receivedINR,requiresConfirmation:true},agents:['SMB Invoice']}))
  .addNode('student',state=>({details:studentPlan({tuition:state.parsed.amount,currency:state.parsed.currency==='INR'?'GBP':state.parsed.currency}),agents:['Student Finance']}))
  .addNode('travel',state=>({details:travelPlan({destination:'Selected destination',currency:state.parsed.currency==='INR'?'USD':state.parsed.currency,days:7,budgetDaily:state.parsed.amount}),agents:['Travel Finance']}))
  .addNode('documents',state=>({details:{...state.details,documents:state.parsed.intent==='student'?['passport','admission letter','fee invoice','identity']:['identity','purpose evidence']},agents:['Document Intelligence']}))
  .addNode('risk',state=>({details:{...state.details,risk:risk(state.parsed.targetINR||state.routes[0].receivedINR)},agents:['Risk Analysis']}))
  .addNode('final',state=>({summary:`Simulated ${state.parsed.intent} analysis prepared. Review fees, documents and assumptions before confirming any mock action.`}))
  .addEdge(START,'supervisor')
  .addEdge('supervisor','forex')
  .addConditionalEdges('forex',state=>state.parsed.intent,{remittance:'remittance',business:'business',student:'student',travel:'travel'})
  .addEdge('remittance','documents')
  .addEdge('business','documents')
  .addEdge('student','documents')
  .addConditionalEdges('documents',state=>state.parsed.intent==='student'?'final':'risk',{final:'final',risk:'risk'})
  .addEdge('risk','final')
  .addEdge('travel','final')
  .addEdge('final',END)
  .compile();

export async function runAgentWorkflow(message){
  const state=await graph.invoke({message},{recursionLimit:12});
  return {intent:state.parsed.intent,agents:state.agents,details:state.details,summary:state.summary,simulated:true};
}
