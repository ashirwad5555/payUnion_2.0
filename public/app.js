import {countries,currencyForCountry,countryForCurrency} from './countries.js';
const app=document.querySelector('#app'),nav=document.querySelector('#nav'),logout=document.querySelector('#logout'),mode=document.querySelector('#mode');
let token=localStorage.getItem('pu_token'),user=JSON.parse(localStorage.getItem('pu_user')||'null'),page='home',kind='person',analysis=null,draft=null,selected=null,editingPlan=null;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n,c)=>new Intl.NumberFormat('en-US',{style:'currency',currency:c||'USD',maximumFractionDigits:2}).format(Number(n)||0);
const sendTimeLabel=option=>{const utc=option.sendTime||option.reviewTime||'09:00 UTC';const date=new Date(`${option.date}T${utc.slice(0,5)}:00Z`);const local=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(date);return local.includes('UTC')?utc:`${utc} · ${local} local`};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const notify=message=>{const el=document.querySelector('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),4000)};
async function api(path,method='GET',data){const response=await fetch('/api'+path,{method,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:data===undefined?undefined:JSON.stringify(data)});const json=await response.json();if(!response.ok)throw Error(json.error||'Request failed');return json.data}
function go(next){page=next;location.hash=next;render();window.scrollTo(0,0)}
function layout(title,subtitle,content){app.innerHTML=`<div class="eyebrow">PAYUNION</div><h1>${title}</h1><p>${subtitle}</p>${content}`}
function wireBack(){document.querySelector('#back')?.addEventListener('click',()=>go(editingPlan?'saved':'home'))}
function showAuth(){nav.hidden=true;logout.hidden=true;mode.textContent='';app.innerHTML=`<div class="auth"><div class="eyebrow">WELCOME TO PAYUNION</div><h1>Move money with more clarity.</h1><p>Sign in to compare options and save payment reminders.</p><div class="card"><form id="auth-form"><label id="name-field">Full name<input name="name" autocomplete="name"></label><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="8" required></label><button class="primary full" type="submit">Create account</button><button type="button" class="auth-toggle" id="auth-toggle">Already have an account? Sign in</button></form></div><p class="subtle">Payments in this app are simulated. Your email is used for reminders when SendGrid is configured.</p></div>`;let register=true;document.querySelector('#auth-toggle').onclick=()=>{register=!register;document.querySelector('#name-field').hidden=!register;document.querySelector('#auth-form .primary').textContent=register?'Create account':'Sign in';document.querySelector('#auth-toggle').textContent=register?'Already have an account? Sign in':'Need an account? Create one'};document.querySelector('#auth-form').onsubmit=async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.target));try{if(register)await api('/register','POST',data);const result=await api('/login','POST',data);token=result.token;user=result.user;localStorage.setItem('pu_token',token);localStorage.setItem('pu_user',JSON.stringify(user));go('home')}catch(error){notify(error.message)}}}
async function status(){try{const health=await api('/health');mode.textContent=`${health.forex==='mock'?'Sample rates':'Live rates'} · ${health.email==='mock'?'Email demo':'Email enabled'}`}catch{mode.textContent='Service unavailable'}}
function home(){layout(`Hello, ${esc(user?.name?.split(' ')[0]||'there')}.`,'What would you like to do?',`<div class="hero"><div><div class="eyebrow">SMART CROSS-BORDER PAYMENTS</div><h2>Choose a payment. See the best options.</h2><p>Compare routes, explore timing, and save a reminder in a few steps.</p></div><div class="hero-art">↗</div></div><div class="actions"><button class="action" id="send-person"><span class="action-icon">↗</span><strong>Send money to a person</strong><span>Enter details and compare the five best sending dates.</span></button><button class="action" id="pay-bill"><span class="action-icon">▤</span><strong>Pay a bill</strong><span>Upload a bill and review the details before comparing.</span></button></div><div class="section"><div class="card row"><div><h3>Future transactions</h3><p>See saved options and upcoming reminders.</p></div><button class="secondary" id="open-saved">View saved</button></div></div>`);document.querySelector('#send-person').onclick=()=>{kind='person';editingPlan=null;go('form')};document.querySelector('#pay-bill').onclick=()=>{kind='bill';editingPlan=null;go('form')};document.querySelector('#open-saved').onclick=()=>go('saved')}
const countryOptions=selected=>countries.map(country=>`<option value="${country.code}" ${country.code===selected?'selected':''}>${esc(country.name)}</option>`).join('');
function syncCurrencies(){
  const form=document.querySelector('#payment-form');
  for(const [countryField,currencyField,display] of [['sourceCountry','from','from-label'],['destinationCountry','to','to-label']]){
    const currency=currencyForCountry(form.elements.namedItem(countryField).value)||'';
    form.elements.namedItem(currencyField).value=currency;
    document.querySelector('#'+display).textContent=currency;
  }
  const basis=form.elements.namedItem('amountBasis').value;
  document.querySelector('#amount-label').firstChild.textContent=basis==='destination'?`Amount recipient needs (${form.elements.namedItem('to').value})`:`Amount to send (${form.elements.namedItem('from').value})`;
}
function form(){
  analysis=null;selected=null;
  const bill=kind==='bill';
  layout(editingPlan?'Edit saved draft':bill?'Pay a bill':'Send money to a person','Tell us who you are paying. Forex Intelligence will focus on when to send.',`
    <button class="back" id="back">← Home</button>
    <div class="grid"><div class="card"><form id="payment-form" class="form-grid">
      <div class="wide purpose-choice"><strong>📸 Add a ${bill?'bill':'purpose'} photo <span class="required">Photo or text required</span></strong><p>🤖 Gemini reads the image and fills any name, amount, currency, country, date and purpose it can find.<br>✍️ No photo? Enter the details below. Review every suggested value before continuing.</p><input id="attachment" type="file" accept="image/*${bill?',.txt':''}" capture="environment"><span class="or-divider">or enter manually</span></div>
      <label class="wide">${bill?'Vendor':'Recipient'}<input name="recipient" required maxlength="120" placeholder="Name"></label>
      <label>Sending from<select name="sourceCountry">${countryOptions('US')}</select></label>
      <label>Sending to<select name="destinationCountry">${countryOptions('IN')}</select></label>
      <div class="currency-pair wide"><span>Send currency <strong id="from-label">USD</strong></span><span>Receive currency <strong id="to-label">INR</strong></span></div>
      <input type="hidden" name="from" value="USD"><input type="hidden" name="to" value="INR"><input type="hidden" name="amountBasis" value="${bill?'destination':'source'}">
      <label id="amount-label">${bill?'Amount recipient needs (INR)':'Amount to send (USD)'}<input name="amount" type="number" min="0.01" max="10000000" step="0.01" required placeholder="1000"></label>
      <label class="wide">✍️ What is this payment for?<input name="purpose" maxlength="160" ${bill?'value="Bill payment"':''} required placeholder="e.g. Family support, laptop purchase, invoice"><small class="subtle">📸 Upload an image to let Gemini suggest this, or write a short description yourself.</small></label>
      ${bill?'<label class="wide">Bill due date<input name="dueDate" type="date"></label>':''}
      <div class="wide"><button type="submit" class="primary full">Find the best sending dates</button></div>
    </form></div><div><div class="notice"><strong>Forex Intelligence</strong><p>One agent uses image reading, live FX rates, fee comparison, trend analysis and email reminders. Results focus on the day to send; route is a supporting detail.</p></div><div id="extraction" class="section" aria-live="polite"></div></div></div><div id="results"></div>`);
  wireBack();
  document.querySelector('#attachment').onchange=inspect;
  for(const field of ['sourceCountry','destinationCountry'])document.querySelector(`[name=${field}]`).onchange=syncCurrencies;
  document.querySelector('#payment-form').onsubmit=submitAnalysis;
  if(editingPlan){
    const saved=editingPlan,payment=document.querySelector('#payment-form');
    for(const field of ['recipient','amount','purpose','dueDate','amountBasis'])if(payment.elements.namedItem(field)&&saved[field]!=null)payment.elements.namedItem(field).value=saved[field];
    for(const field of ['sourceCountry','destinationCountry']){
      const value=saved[field],country=countries.find(item=>item.code===value||item.name===value);
      if(country)payment.elements.namedItem(field).value=country.code;
    }
    syncCurrencies();
    document.querySelector('#back').textContent='← Future transactions';
  }
  document.querySelectorAll('#payment-form input,#payment-form select').forEach(field=>field.addEventListener('input',()=>field.classList.remove('auto-filled')));
}
async function inspect(event){
  const file=event.target.files?.[0];if(!file)return;
  const box=document.querySelector('#extraction'),button=document.querySelector('#payment-form [type=submit]');
  box.innerHTML='<div class="notice"><strong>🤖 Gemini is reading your image…</strong><p>We will fill the fields it can identify. Please review them before continuing.</p></div>';
  button.disabled=true;
  try{
    let result;
    if(file.type==='text/plain')result=await api('/inspect','POST',{kind:'bill',mime:'text/plain',content:await file.text()});
    else{
      const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)});
      result=await api('/inspect','POST',{kind:kind==='bill'?'bill':'purpose',mime:file.type,base64});
    }
    const form=document.querySelector('#payment-form'),filled=[];
    for(const field of ['recipient','amount','purpose'])if(result[field]&&form.elements.namedItem(field)){form.elements.namedItem(field).value=result[field];form.elements.namedItem(field).classList.add('auto-filled');filled.push(field)}
    for(const field of ['sourceCountry','destinationCountry'])if(result[field]&&countries.some(country=>country.code===result[field])){form.elements.namedItem(field).value=result[field];form.elements.namedItem(field).classList.add('auto-filled');filled.push(field)}
    syncCurrencies();
    if(result.currency){
      const from=form.elements.namedItem('from').value,to=form.elements.namedItem('to').value;
      let basis=result.currency===from?'source':result.currency===to?'destination':null;
      if(!basis){
        const suggested=result.amountRole==='sender'?'source':'destination';
        const countryField=suggested==='source'?'sourceCountry':'destinationCountry';
        if(!result[countryField]){
          const country=countryForCurrency(result.currency);
          if(country){form.elements.namedItem(countryField).value=country;form.elements.namedItem(countryField).classList.add('auto-filled');filled.push(countryField)}
        }
        syncCurrencies();
        basis=result.currency===form.elements.namedItem('from').value?'source':result.currency===form.elements.namedItem('to').value?'destination':suggested;
      }
      form.elements.namedItem('amountBasis').value=basis;
      syncCurrencies();
    }
    if(result.dueDate&&form.elements.namedItem('dueDate')){form.elements.namedItem('dueDate').value=result.dueDate;form.elements.namedItem('dueDate').classList.add('auto-filled');filled.push('due date')}
    const expected=form.elements.namedItem(form.elements.namedItem('amountBasis').value==='destination'?'to':'from').value;
    const currencyNote=result.currency&&result.currency!==expected?` The image shows ${esc(result.currency)}, while this form uses ${esc(expected)} for the amount. Review the country and amount before continuing.`:'';
    box.innerHTML=`<div class="notice ${currencyNote?'warn':''}"><strong>✨ Gemini filled ${filled.length} ${filled.length===1?'field':'fields'}</strong><p>${esc(result.note||'Check every field before continuing.')}${currencyNote}</p></div>`;
  }catch(error){box.innerHTML=`<div class="notice warn"><strong>Image could not be read</strong><p>${esc(error.message)}. Enter the details manually.</p></div>`}
  finally{button.disabled=false}
}
const tools=['Purpose review','Live Forex rates','Fees and tax status','Trend and timing','Best sending dates'];
async function submitAnalysis(event){
  event.preventDefault();
  const form=event.target,button=form.querySelector('[type=submit]');
  if(!form.elements.namedItem('purpose').value.trim()){notify('Add a purpose photo or type the purpose manually');form.elements.namedItem('purpose').focus();return}
  button.disabled=true;
  draft={...Object.fromEntries(new FormData(form)),kind};
  const target=document.querySelector('#results');
  target.innerHTML='<div class="section"><div class="eyebrow">FOREX INTELLIGENCE</div><h2>Finding your best sending dates</h2><div id="workflow" class="workflow" aria-live="polite"></div></div>';
  const stepDelay=window.__PAYUNION_STEP_DELAY_MS__??(matchMedia('(prefers-reduced-motion: reduce)').matches?0:2000);
  try{
    const request=api('/analyze','POST',draft);
    for(let i=0;i<tools.length;i++){
      document.querySelector('#workflow').innerHTML=tools.map((name,j)=>`<div class="step ${j<i?'done':j===i?'active':''}"><b>${j<i?'✓':String(j+1).padStart(2,'0')}</b><span>${esc(name)}</span><small>${j<i?'Done':j===i?'Running…':'Waiting'}</small></div>`).join('');
      await sleep(stepDelay);
    }
    analysis=await request;
    showResults(target);
    target.scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){target.innerHTML=`<div class="section notice warn">${esc(error.message)}</div>`}
  finally{button.disabled=false}
}
function chart(points,forecast){
  const history=points.slice(-10),future=forecast,all=[...history,...future];
  const values=all.map(point=>point.rate),rawMin=Math.min(...values),rawMax=Math.max(...values),padding=Math.max((rawMax-rawMin)*.16,rawMax*.001);
  const min=rawMin-padding,max=rawMax+padding,w=760,h=300,left=64,right=18,top=20,bottom=45;
  const x=index=>left+index*(w-left-right)/(all.length-1),y=rate=>top+(max-rate)*(h-top-bottom)/(max-min);
  const path=(arr,offset)=>arr.map((point,index)=>`${index?'L':'M'}${x(index+offset).toFixed(1)},${y(point.rate).toFixed(1)}`).join(' ');
  const grid=Array.from({length:5},(_,index)=>{const value=min+(max-min)*index/4,yy=y(value);return `<g><line x1="${left}" x2="${w-right}" y1="${yy}" y2="${yy}" stroke="#e5edf3"/><text x="${left-10}" y="${yy+4}" text-anchor="end" fill="#6e8297" font-size="12">${value.toFixed(2)}</text></g>`}).join('');
  const labels=[0,Math.floor((history.length-1)/2),history.length-1,history.length,all.length-1].map(index=>`<text x="${x(index)}" y="${h-12}" text-anchor="middle" fill="#6e8297" font-size="12">${esc(all[index].date.slice(5))}</text>`).join('');
  const dots=all.map((point,index)=>`<circle cx="${x(index)}" cy="${y(point.rate)}" r="${index<history.length?4:5}" fill="${index<history.length?'#1388b9':'#d6993b'}" tabindex="0"><title>${esc(point.date)} · ${point.rate} ${index<history.length?'observed':'projected'}</title></circle>`).join('');
  return `<div class="chart-wrap"><svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Ten daily historical exchange rates followed by an illustrative seven-day forecast">${grid}<line x1="${x(history.length-.5)}" x2="${x(history.length-.5)}" y1="${top}" y2="${h-bottom}" stroke="#b4c6d5" stroke-dasharray="4 4"/><path d="${path(history,0)}" fill="none" stroke="#1388b9" stroke-width="3" stroke-linejoin="round"/><path d="${path([history.at(-1),...future],history.length-1)}" fill="none" stroke="#d6993b" stroke-width="3" stroke-dasharray="7 5" stroke-linejoin="round"/>${dots}${labels}</svg><div class="legend"><span>Observed daily rate</span><span>Projected rate · uncertain</span></div><p class="subtle">Rates are destination currency per 1 source currency. Hover or focus a point for its value. Daily data cannot identify the best hour.</p></div>`;
}
function showResults(target){
  const a=analysis,best=a.options[0],trend=a.trend,destination=a.amountBasis==='destination';
  target.innerHTML=`<div class="section"><div class="eyebrow">FOREX INTELLIGENCE · ${esc(a.market.source==='mock'?'SAMPLE RATES':'FASTFOREX LIVE RATE')}</div><h2>Best time to send</h2><div class="timing-hero"><div><span class="badge">${a.recommendation==='wait'?'Consider waiting':'Today leads'}</span><h3>${esc(best.date)}</h3><div class="send-time-line">🕘 Suggested send time: ${esc(sendTimeLabel(best))}</div><p>${esc(a.advice)}</p></div><div class="timing-hero-amount"><small>${destination?'Estimated amount to send':'Estimated recipient amount'}</small><strong>${destination?money(best.sourceAmount,draft.from):money(best.payout,draft.to)}</strong><span>${destination?'to cover '+money(draft.amount,draft.to):'for '+money(draft.amount,draft.from)+' sent'}</span></div></div></div>
  <div class="section card"><div class="section-head"><div><h2>Rate trend</h2><p>10 observed daily rates and an illustrative projection for your planning window.</p></div></div><div class="trend-metrics"><div><span>10-day movement</span><strong>${trend.changePercent>0?'+':''}${trend.changePercent}%</strong></div><div><span>Recent range</span><strong>${trend.low}–${trend.high}</strong></div><div><span>Current reference</span><strong>${a.market.rate}</strong></div><div><span>${destination?'Potential source saving':'Best day vs today'}</span><strong>+${money(trend.estimatedDifference,trend.differenceCurrency)}</strong></div></div>${chart(a.market.points,a.forecast)}<p class="subtle">${esc(trend.method)}</p></div>
  <div class="section"><h2>Five best dates</h2><p>Ranked by ${destination?'lowest estimated amount to send':'highest estimated recipient amount'}. The route is selected behind the scenes for each date. Weekends are excluded; check local bank holidays.</p><p class="subtle">${esc(a.hourInsight.note)} Recheck the live quote immediately before sending.</p><div class="options">${a.options.map(o=>`<div class="option timing-option" data-option="${o.rank}"><div class="timing-rank">#${o.rank}</div><div class="timing-date"><strong>${esc(o.date)}</strong><small>🕘 Suggested send time: ${esc(sendTimeLabel(o))}</small></div><div class="timing-amount"><strong>${destination?money(o.sourceAmount,draft.from):money(o.payout,draft.to)}</strong><small>${destination?'to cover '+money(draft.amount,draft.to):'for '+money(draft.amount,draft.from)+' sent'}</small></div><div class="timing-route"><span>${esc(o.route)}</span><small>Fee ${money(o.fee,draft.from)} · effective rate ${o.rate}</small></div><button class="secondary" data-select="${o.rank}">Choose date</button></div>`).join('')}</div></div>
  <div class="section notice warn"><strong>Before sending</strong><p>${esc(a.taxAssessment.note)} Estimated amounts exclude tax. ${esc(a.disclaimer)}</p></div><div id="choice" class="section"></div>`;
  target.querySelectorAll('[data-select]').forEach(button=>button.onclick=()=>selectOption(Number(button.dataset.select)));
}
function selectOption(rank){const destination=analysis.amountBasis==='destination';selected=analysis.options.find(o=>o.rank===rank);document.querySelectorAll('.option').forEach(el=>el.classList.toggle('selected',Number(el.dataset.option)===rank));const box=document.querySelector('#choice');box.innerHTML=`<div class="card"><h2>${editingPlan?'Update saved draft':'Save this date'}</h2><p>${esc(selected.date)} · suggested send time ${esc(sendTimeLabel(selected))} · ${destination?`send about ${money(selected.sourceAmount,draft.from)} for ${money(draft.amount,draft.to)} due`:`estimated ${money(selected.payout,draft.to)} to ${esc(draft.recipient)}`} via ${esc(selected.route)}. Recheck the live quote before sending.</p><form id="save-form" class="form-grid"><label class="wide">Optional target market rate<input name="targetRate" type="number" min="0.000001" step="any" placeholder="Email me if this rate arrives earlier"></label><div class="wide"><button type="submit" class="primary">${editingPlan?'Update draft and reminder':'Save and remind me'}</button></div></form><p class="subtle">Reminder email goes to ${esc(user.email)} when SendGrid is configured. You can also continue with a simulated payment after saving.</p></div>`;if(editingPlan?.targetRate)box.querySelector('[name=targetRate]').value=editingPlan.targetRate;box.querySelector('form').onsubmit=saveOption;box.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function saveOption(event){
  event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;
  try{
    const targetRate=new FormData(event.target).get('targetRate');
    const input={...draft,route:selected.route,date:selected.date,targetRate};
    const plan=editingPlan?await api(`/plans/${editingPlan.id}`,'PATCH',{...input,action:'update'}):await api('/plans','POST',input);
    notify(editingPlan?'Draft and reminder updated':plan.emailStatus==='mock'?'Draft saved. Email delivery is in demo mode.':'Draft saved. Confirmation email submitted.');
    editingPlan=null;go('saved');
  }catch(error){notify(error.message)}finally{button.disabled=false}
}
function editPlan(plan){editingPlan=plan;kind=plan.kind;go('form')}
function continuePlan(plan){
  layout('Continue saved draft','Review your saved payment before taking the next step.',`<button class="back" id="back">← Future transactions</button><div class="card"><span class="badge">Saved draft</span><h2 style="margin-top:15px">${esc(plan.recipient)}</h2><p>${esc(plan.kind==='bill'?'Bill payment':'Money transfer')} · ${esc(plan.purpose||'Purpose to review')}</p><div class="draft-summary"><div><span>Suggested date and time</span><strong>${esc(plan.option.date)} · ${esc(sendTimeLabel(plan.option))}</strong></div><div><span>Estimated amount to send</span><strong>${money(plan.option.sourceAmount??plan.amount,plan.from)}</strong></div><div><span>Estimated recipient amount</span><strong>${money(plan.option.payout,plan.to)}</strong></div><div><span>Illustrative route</span><strong>${esc(plan.option.route)}</strong></div></div><div class="notice warn"><strong>Review before continuing</strong><p>This is a saved estimate, not a live payment quote. Check the current rate, fees and taxes before sending. The action below is a simulation.</p></div><div class="draft-actions"><button class="primary" id="finish-draft">Continue to simulated payment</button><button class="secondary" id="edit-draft">Edit draft</button></div></div>`);
  document.querySelector('#back').onclick=()=>go('saved');
  document.querySelector('#edit-draft').onclick=()=>editPlan(plan);
  document.querySelector('#finish-draft').onclick=()=>execute(plan.id);
}
async function saved(){
  layout('Future transactions','Your saved drafts and upcoming reminders.',`<div id="saved-list" class="section saved-list"><div class="empty">Loading…</div></div>`);
  const plans=await api('/plans');
  document.querySelector('#saved-list').innerHTML=plans.length?plans.map(plan=>`<div class="saved-item"><div class="row"><div><span class="badge">${['scheduled','notified'].includes(plan.status)?'Saved draft':esc(plan.status)}</span> <span class="badge ${plan.emailStatus==='mock'?'mock':''}">Email: ${esc(plan.emailStatus)}</span><h3 style="margin-top:12px">${esc(plan.recipient)}</h3><p>${esc(plan.kind==='bill'?'Bill':'Person')} · ${esc(plan.option.date)} at ${esc(sendTimeLabel(plan.option))}</p><p><strong>${money(plan.option.sourceAmount??plan.amount,plan.from)}</strong> → estimated <strong>${money(plan.option.payout,plan.to)}</strong> · ${esc(plan.option.route)}</p>${plan.targetRate?`<p class="subtle">Rate alert at ${plan.targetRate} ${esc(plan.to)} per ${esc(plan.from)}</p>`:''}</div><div class="draft-actions">${['scheduled','notified'].includes(plan.status)?`<button class="primary" data-continue="${plan.id}">Continue</button><button class="secondary" data-edit="${plan.id}">Edit</button><button class="secondary" data-cancel="${plan.id}">Cancel</button>`:''}</div></div></div>`).join(''):'<div class="empty">Nothing saved yet. Choose a sending date to create a draft and reminder.</div>';
  for(const button of document.querySelectorAll('[data-continue]'))button.onclick=()=>continuePlan(plans.find(plan=>plan.id===button.dataset.continue));
  for(const button of document.querySelectorAll('[data-edit]'))button.onclick=()=>editPlan(plans.find(plan=>plan.id===button.dataset.edit));
  for(const button of document.querySelectorAll('[data-cancel]'))button.onclick=async()=>{try{await api(`/plans/${button.dataset.cancel}`,'PATCH',{action:'cancel'});notify('Draft cancelled');await saved()}catch(error){notify(error.message)}};
}
async function execute(planId){layout('Simulated payment','Watch the selected route progress.',`<div class="card"><div class="notice warn">Demo only. No money moves.</div><div id="execution" class="execution section" aria-live="polite"></div></div>`);try{const result=await api('/transactions','POST',{planId,confirm:true});const steps=result.steps;for(let i=0;i<steps.length;i++){document.querySelector('#execution').innerHTML=steps.map((s,j)=>`<div class="execution-item ${j<=i?'done':''}">${j<=i?'✓':'○'} ${esc(s)}</div>`).join('');await sleep(window.__PAYUNION_STEP_DELAY_MS__??(matchMedia('(prefers-reduced-motion: reduce)').matches?0:900))}document.querySelector('#execution').insertAdjacentHTML('beforeend','<p>Simulation complete. <button class="secondary" id="activity-link">View activity</button></p>');document.querySelector('#activity-link').onclick=()=>go('activity')}catch(error){notify(error.message);go('saved')}}
async function activity(){layout('Activity','Completed simulated payments.',`<div id="activity-list" class="section saved-list"></div>`);const rows=await api('/transactions');document.querySelector('#activity-list').innerHTML=rows.length?rows.map(t=>`<div class="saved-item"><span class="badge">${esc(t.status)}</span><h3>${esc(t.recipient)}</h3><p>${esc(t.kind)} · ${esc(t.option.route)} · ${money(t.option.payout,t.option.to||'INR')} estimated · ${new Date(t.createdAt).toLocaleDateString()}</p></div>`).join(''):'<div class="empty">No simulated payments yet.</div>'}
async function render(){if(!token){showAuth();return}nav.hidden=false;logout.hidden=false;nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));try{if(page==='home')home();else if(page==='form')form();else if(page==='saved')await saved();else if(page==='activity')await activity();else home()}catch(error){if(error.message==='Session expired'){token=null;localStorage.removeItem('pu_token');showAuth()}else app.innerHTML=`<div class="notice warn">${esc(error.message)}</div>`}}
nav.querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.page));logout.onclick=async()=>{try{await api('/logout','POST')}catch{}token=null;user=null;localStorage.removeItem('pu_token');localStorage.removeItem('pu_user');showAuth()};page=location.hash.slice(1)||'home';render();status();if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
