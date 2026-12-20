import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,scryptSync,timingSafeEqual,createHmac} from 'node:crypto';
import {MongoClient,ObjectId} from 'mongodb';
import {mockMarket,fastForexMarket,isoDay} from './forex.js';
import {extractBillText,inspectImage,draftForexEmail,sendEmail,analyzePayment} from './agent.js';
import {currencyForCountry} from '../public/countries.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
try {for(const line of (await readFile(path.join(root,'.env'),'utf8')).split(/\r?\n/)){const match=line.match(/^([A-Z_]+)=(.*)$/);if(match&&!process.env[match[1]])process.env[match[1]]=match[2];}} catch {}
const providerKey=value=>value&&!(value.startsWith('PASTE_')&&value.endsWith('_HERE'))?value:undefined;
const config={port:Number(process.env.PORT||8000),db:process.env.MONGODB_DATABASE||'payunion',uri:process.env.MONGODB_URI,dbProvider:process.env.DB_PROVIDER||'atlas',fastForexKey:providerKey(process.env.FASTFOREX_API_KEY),sendGridKey:providerKey(process.env.SENDGRID_API_KEY),fromEmail:process.env.SENDGRID_FROM_EMAIL,geminiKey:process.env.GEMINI_API_KEY,geminiModel:process.env.GEMINI_MODEL||'gemini-3.5-flash-lite'};
if(config.dbProvider==='memory'&&process.env.APP_ENV!=='test')throw Error('Memory database is for tests only');
if(config.dbProvider==='atlas'&&!config.uri)throw Error('MONGODB_URI is required');
const secret=process.env.SESSION_SECRET||(config.dbProvider==='memory'?randomBytes(32).toString('hex'):null);
if(!secret)throw Error('SESSION_SECRET is required');
const mongo=config.dbProvider==='atlas'?new MongoClient(config.uri,{serverSelectionTimeoutMS:8000,maxPoolSize:10}):null;
if(mongo)await mongo.connect();
const db=mongo?mongo.db(config.db):(await import('./test-memory-db.js')).createTestDatabase();
const col=name=>db.collection(name);
await Promise.all([col('users').createIndex({email:1},{unique:true}),col('sessions').createIndex({tokenHash:1},{unique:true}),col('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),col('plans').createIndex({userId:1,createdAt:-1}),col('transactions').createIndex({userId:1,createdAt:-1})]);
const headers={'x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'same-origin','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"};
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function send(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers});res.end(JSON.stringify({ok:status<400,...(status<400?{data}:{error:data})}));}
async function body(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>8*1024*1024)throw fail('Request too large',413);chunks.push(chunk)}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{throw fail('Invalid JSON')}}
const hash=(password,salt=randomBytes(16).toString('hex'))=>`${salt}:${scryptSync(password,salt,64).toString('hex')}`;
function verify(password,stored){try{const [salt,digest]=stored.split(':');return timingSafeEqual(Buffer.from(hash(password,salt).split(':')[1],'hex'),Buffer.from(digest,'hex'))}catch{return false}}
const tokenHash=token=>createHmac('sha256',secret).update(token).digest('hex');
async function auth(req){const token=req.headers.authorization?.replace(/^Bearer /,'');if(!token||!/^[a-f0-9]{64}$/.test(token))throw fail('Sign in to continue',401);const session=await col('sessions').findOne({tokenHash:tokenHash(token),expiresAt:{$gt:new Date()}});if(!session)throw fail('Session expired',401);return session.userId;}
const validCurrency=value=>/^[A-Z]{3}$/.test(String(value||''));
const id=value=>{if(!ObjectId.isValid(value))throw fail('Invalid ID');return new ObjectId(value)};
const publicPlan=plan=>({
  id:plan._id.toString(),kind:plan.kind,recipient:plan.recipient,
  sourceCountry:plan.sourceCountry,destinationCountry:plan.destinationCountry,
  purpose:plan.purpose,dueDate:plan.dueDate||'',amount:plan.amount,
  amountBasis:plan.amountBasis||'source',from:plan.from,to:plan.to,
  option:plan.option,targetRate:plan.targetRate,status:plan.status,
  emailStatus:plan.emailStatus,createdAt:plan.createdAt,updatedAt:plan.updatedAt,notifiedAt:plan.notifiedAt
});
let marketCache=new Map();
async function market(from,to){const key=`${from}:${to}`,cached=marketCache.get(key);if(cached&&Date.now()-cached.at<60000)return cached.value;const value=config.fastForexKey?await fastForexMarket(from,to,config.fastForexKey):mockMarket(from,to);marketCache.set(key,{value,at:Date.now()});return value;}
async function analyze(input){return analyzePayment(input,market);}
async function alertPlans(){
  const pending=await col('plans').find({status:'scheduled'}).limit(100).toArray();
  for(const plan of pending){
    try{
      const now=new Date(),today=isoDay(now);
      const dateDue=plan.option.date<today||(plan.option.date===today&&now.getUTCHours()>=9);
      let fresh=null;
      try{fresh=await market(plan.from,plan.to)}catch(error){if(!dateDue)throw error;console.error('Rate unavailable for date reminder:',error.message)}
      const rateReached=Boolean(plan.targetRate&&fresh&&fresh.rate>=plan.targetRate);
      if(!dateDue&&!rateReached)continue;
      const claimed=await col('plans').findOneAndUpdate({_id:plan._id,status:'scheduled'},{$set:{status:'alerting',updatedAt:new Date()}});
      if(!claimed)continue;
      try{
        const draft=draftForexEmail({plan,type:'reminder',trigger:rateReached?'rate':'date',market:fresh});
        const result=await sendEmail({to:plan.email,subject:draft.subject,message:draft.text,html:draft.html,key:config.sendGridKey,from:config.fromEmail});
        await col('plans').updateOne({_id:plan._id,status:'alerting'},{$set:{status:'notified',emailStatus:result.status,notifiedAt:new Date(),updatedAt:new Date()}});
      }catch(error){
        await col('plans').updateOne({_id:plan._id,status:'alerting'},{$set:{status:'scheduled',emailStatus:'failed',updatedAt:new Date()}});
        console.error('Reminder failed:',error.message);
      }
    }catch(error){console.error('Reminder check failed:',error.message)}
  }
}
async function route(req,res){const url=new URL(req.url,'http://localhost'),p=url.pathname,method=req.method;
  if(p==='/api/health') {await db.command({ping:1});return send(res,200,{status:'healthy',database:config.dbProvider,forex:config.fastForexKey?'fastforex':'mock',email:config.sendGridKey&&config.fromEmail?'sendgrid':'mock',vision:config.geminiKey?'gemini':'mock'});}
  if(p==='/api/register'&&method==='POST'){const v=await body(req);if(typeof v.name!=='string'||!v.name.trim()||v.name.length>100||!/^\S+@\S+\.\S+$/.test(String(v.email||''))||String(v.email).length>254||typeof v.password!=='string'||v.password.length<8||v.password.length>128)throw fail('Enter a name, valid email and password of 8–128 characters');const u={name:v.name.trim(),email:v.email.toLowerCase(),passwordHash:hash(v.password),createdAt:new Date()};try{const result=await col('users').insertOne(u);return send(res,201,{id:result.insertedId.toString(),name:u.name,email:u.email})}catch(error){if(error.code===11000)throw fail('Email already registered',409);throw error}}
  if(p==='/api/login'&&method==='POST'){const v=await body(req),u=await col('users').findOne({email:String(v.email||'').toLowerCase()});if(!u||!verify(String(v.password||''),u.passwordHash))throw fail('Invalid email or password',401);const token=randomBytes(32).toString('hex');await col('sessions').insertOne({tokenHash:tokenHash(token),userId:u._id.toString(),expiresAt:new Date(Date.now()+3600000)});return send(res,200,{token,user:{id:u._id.toString(),name:u.name,email:u.email}});}
  const userId=await auth(req);
  if(p==='/api/me'&&method==='GET'){const u=await col('users').findOne({_id:id(userId)});return send(res,200,{id:userId,name:u.name,email:u.email});}
  if(p==='/api/logout'&&method==='POST'){await col('sessions').deleteOne({tokenHash:tokenHash(req.headers.authorization?.replace(/^Bearer /,'')||'')});return send(res,200,{signedOut:true});}
  if(p==='/api/analyze'&&method==='POST'){const v=await body(req);return send(res,200,await analyze(v));}
  if(p==='/api/inspect'&&method==='POST'){const v=await body(req);if(!['bill','purpose'].includes(v.kind))throw fail('Choose bill or purpose');if(v.mime==='text/plain'&&v.kind==='bill'&&typeof v.content==='string')return send(res,200,{...extractBillText(v.content),source:'text'});if(!['image/jpeg','image/png','image/webp'].includes(v.mime)||typeof v.base64!=='string'||v.base64.length>7_000_000||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v.base64))throw fail('Upload a JPEG, PNG or WebP image under 5 MB');const bytes=Buffer.from(v.base64,'base64');if(!bytes.length||bytes.length>5*1024*1024)throw fail('Invalid image');const magic=v.mime==='image/jpeg'?bytes.subarray(0,3).toString('hex')==='ffd8ff':v.mime==='image/png'?bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a':bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';if(!magic)throw fail('Invalid image data');return send(res,200,await inspectImage({mime:v.mime,base64:v.base64,kind:v.kind,key:config.geminiKey,model:config.geminiModel}));}
  if(p==='/api/plans'&&method==='GET'){const plans=await col('plans').find({userId}).sort({createdAt:-1}).limit(100).toArray();return send(res,200,plans.map(publicPlan));}
  async function preparePlan(v){
    if(!['person','bill'].includes(v.kind)||typeof v.recipient!=='string'||!v.recipient.trim()||v.recipient.length>120)throw fail('Enter a recipient');
    const analysis=await analyze(v);
    const option=analysis.options.find(choice=>choice.route===v.route&&choice.date===v.date);
    if(!option)throw fail('Select a current ranked date');
    const targetRate=v.targetRate===''||v.targetRate==null?null:Number(v.targetRate);
    if(targetRate!==null&&(!(targetRate>0)||targetRate>1000000))throw fail('Enter a valid target rate');
    return {analysis,fields:{kind:v.kind,recipient:v.recipient.trim(),sourceCountry:v.sourceCountry,destinationCountry:v.destinationCountry,purpose:String(v.purpose).trim().slice(0,160),dueDate:String(v.dueDate||'').slice(0,10),amount:Number(v.amount),amountBasis:analysis.amountBasis,from:String(v.from).toUpperCase(),to:String(v.to).toUpperCase(),option,targetRate}};
  }
  async function confirmSchedule(plan,marketData,emailType){
    try{
      const draft=draftForexEmail({plan,type:emailType,market:marketData});
      const mail=await sendEmail({to:plan.email,subject:draft.subject,message:draft.text,html:draft.html,key:config.sendGridKey,from:config.fromEmail});
      plan.emailStatus=mail.status;
    }catch(error){plan.emailStatus='failed';console.error('Schedule email failed:',error.message)}
    await col('plans').updateOne({_id:plan._id,userId},{$set:{emailStatus:plan.emailStatus}});
  }
  if(p==='/api/plans'&&method==='POST'){
    const {analysis,fields}=await preparePlan(await body(req));
    const owner=await col('users').findOne({_id:id(userId)});
    const plan={...fields,userId,email:owner.email,status:'scheduled',emailStatus:'pending',createdAt:new Date(),updatedAt:new Date()};
    const result=await col('plans').insertOne(plan);plan._id=result.insertedId;
    await confirmSchedule(plan,analysis.market,'scheduled');
    return send(res,201,publicPlan(plan));
  }
  if(p.startsWith('/api/plans/')&&method==='PATCH'){
    const planId=id(p.split('/')[3]),v=await body(req);
    const existing=await col('plans').findOne({_id:planId,userId});
    if(!existing||!['scheduled','notified'].includes(existing.status))throw fail('Draft not found or already completed',409);
    if(v.action==='cancel'){
      const changed=await col('plans').findOneAndUpdate({_id:planId,userId,status:existing.status},{$set:{status:'cancelled',updatedAt:new Date()}});
      if(!changed)throw fail('Draft changed; refresh and try again',409);
      return send(res,200,{cancelled:true});
    }
    if(v.action!=='update')throw fail('Unsupported action');
    const {analysis,fields}=await preparePlan(v);
    const update={...fields,status:'scheduled',emailStatus:'pending',notifiedAt:null,updatedAt:new Date()};
    const changed=await col('plans').findOneAndUpdate({_id:planId,userId,status:existing.status},{$set:update});
    if(!changed)throw fail('Draft changed; refresh and try again',409);
    const plan={...existing,...update};
    await confirmSchedule(plan,analysis.market,'updated');
    return send(res,200,publicPlan(plan));
  }
  if(p==='/api/transactions'&&method==='GET'){const rows=await col('transactions').find({userId}).sort({createdAt:-1}).limit(100).toArray();return send(res,200,rows.map(t=>({id:t._id.toString(),kind:t.kind,recipient:t.recipient,option:t.option,to:t.to,status:t.status,createdAt:t.createdAt})));}
  if(p==='/api/transactions'&&method==='POST'){const v=await body(req);if(v.confirm!==true)throw fail('Confirm the simulated payment');const plan=await col('plans').findOne({_id:id(v.planId),userId});if(!plan||!['scheduled','notified'].includes(plan.status))throw fail('Saved option not found or unavailable',409);const changed=await col('plans').findOneAndUpdate({_id:plan._id,userId,status:plan.status},{$set:{status:'simulated_complete',updatedAt:new Date()}});if(!changed)throw fail('Option already used',409);const t={userId,kind:plan.kind,recipient:plan.recipient,option:plan.option,to:plan.to,status:'simulated_complete',createdAt:new Date()};const result=await col('transactions').insertOne(t);return send(res,201,{id:result.insertedId.toString(),...t,simulated:true,steps:['Payment initiated','Route selected','FX conversion simulated','Recipient credit simulated','Complete']});}
  throw fail('Route not found',404);
}
const server=http.createServer(async(req,res)=>{try{if(req.url.startsWith('/api/'))return await route(req,res);if(req.method!=='GET')throw fail('Method not allowed',405);const filename=req.url==='/'?'index.html':decodeURIComponent(req.url.slice(1).split('?')[0]);if(!/^[\w./-]+$/.test(filename)||filename.includes('..'))throw fail('Not found',404);const bytes=await readFile(path.join(root,'public',filename));const type=filename.endsWith('.css')?'text/css':filename.endsWith('.js')?'text/javascript':filename.endsWith('.svg')?'image/svg+xml':filename.endsWith('.png')?'image/png':filename.endsWith('.webmanifest')?'application/manifest+json':'text/html';res.writeHead(200,{'content-type':type,...headers});res.end(bytes)}catch(error){if(error.code==='ENOENT')return send(res,404,'Not found');if(error.code===11000)return send(res,409,'Record already exists');if(!error.status)console.error('Request failed:',error.message);send(res,error.status||500,error.status?error.message:'Internal server error')}});
server.listen(config.port,'0.0.0.0',()=>console.log(`PayUnion listening on ${config.port}`));
const timer=setInterval(()=>alertPlans().catch(error=>console.error('Scheduler failed:',error.message)),60000);timer.unref();
const stop=async()=>{clearInterval(timer);server.close();if(mongo)await mongo.close();process.exit(0)};process.on('SIGINT',stop);process.on('SIGTERM',stop);
