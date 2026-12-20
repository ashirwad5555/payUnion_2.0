import {countries,currencyForCountry,countryForCurrency} from './countries.js';
const app=document.querySelector('#app'),nav=document.querySelector('#nav'),logout=document.querySelector('#logout'),mode=document.querySelector('#mode');
let token=localStorage.getItem('pu_token'),user=JSON.parse(localStorage.getItem('pu_user')||'null'),page='home',kind='person',analysis=null,draft=null,selected=null;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n,c)=>new Intl.NumberFormat('en-US',{style:'currency',currency:c||'USD',maximumFractionDigits:2}).format(Number(n)||0);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const notify=message=>{const el=document.querySelector('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),4000)};
async function api(path,method='GET',data){const response=await fetch('/api'+path,{method,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:data===undefined?undefined:JSON.stringify(data)});const json=await response.json();if(!response.ok)throw Error(json.error||'Request failed');return json.data}
function go(next){page=next;location.hash=next;render();window.scrollTo(0,0)}
function layout(title,subtitle,content){app.innerHTML=`<div class="eyebrow">PAYUNION</div><h1>${title}</h1><p>${subtitle}</p>${content}`}
function wireBack(){document.querySelector('#back')?.addEventListener('click',()=>go('home'))}
function showAuth(){nav.hidden=true;logout.hidden=true;mode.textContent='';app.innerHTML=`<div class="auth"><div class="eyebrow">WELCOME TO PAYUNION</div><h1>Move money with more clarity.</h1><p>Sign in to compare options and save payment reminders.</p><div class="card"><form id="auth-form"><label id="name-field">Full name<input name="name" autocomplete="name"></label><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="8" required></label><button class="primary full" type="submit">Create account</button><button type="button" class="auth-toggle" id="auth-toggle">Already have an account? Sign in</button></form></div><p class="subtle">Payments in this app are simulated. Your email is used for reminders when SendGrid is configured.</p></div>`;let register=true;document.querySelector('#auth-toggle').onclick=()=>{register=!register;document.querySelector('#name-field').hidden=!register;document.querySelector('#auth-form .primary').textContent=register?'Create account':'Sign in';document.querySelector('#auth-toggle').textContent=register?'Already have an account? Sign in':'Need an account? Create one'};document.querySelector('#auth-form').onsubmit=async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.target));try{if(register)await api('/register','POST',data);const result=await api('/login','POST',data);token=result.token;user=result.user;localStorage.setItem('pu_token',token);localStorage.setItem('pu_user',JSON.stringify(user));go('home')}catch(error){notify(error.message)}}}
async function status(){try{const health=await api('/health');mode.textContent=`${health.forex==='mock'?'Sample rates':'Live rates'} · ${health.email==='mock'?'Email demo':'Email enabled'}`}catch{mode.textContent='Service unavailable'}}
function home(){layout(`Hello, ${esc(user?.name?.split(' ')[0]||'there')}.`,'What would you like to do?',`<div class="hero"><div><div class="eyebrow">SMART CROSS-BORDER PAYMENTS</div><h2>Choose a payment. See the best options.</h2><p>Compare routes, explore timing, and save a reminder in a few steps.</p></div><div class="hero-art">↗</div></div><div class="actions"><button class="action" id="send-person"><span class="action-icon">↗</span><strong>Send money to a person</strong><span>Enter details and compare the five best sending dates.</span></button><button class="action" id="pay-bill"><span class="action-icon">▤</span><strong>Pay a bill</strong><span>Upload a bill and review the details before comparing.</span></button></div><div class="section"><div class="card row"><div><h3>Future transactions</h3><p>See saved options and upcoming reminders.</p></div><button class="secondary" id="open-saved">View saved</button></div></div>`);document.querySelector('#send-person').onclick=()=>{kind='person';go('form')};document.querySelector('#pay-bill').onclick=()=>{kind='bill';go('form')};document.querySelector('#open-saved').onclick=()=>go('saved')}
const countryOptions=selected=>countries.map(country=>`<option value="${country.code}" ${country.code===selected?'selected':''}>${esc(country.name)}</option>`).join('');
function syncCurrencies(){
  const form=document.querySelector('#payment-form');
  for(const [countryField,currencyField,display] of [['sourceCountry','from','from-label'],['destinationCountry','to','to-label']]){
    const currency=currencyForCountry(form.elements.namedItem(countryField).value)||'';
    form.elements.namedItem(currencyField).value=currency;
    document.querySelector('#'+display).textContent=currency;
  }
}
function form(){
  analysis=null;selected=null;
  const bill=kind==='bill';
  layout(bill?'Pay a bill':'Send money to a person','Tell us who you are paying. Forex Intelligence will focus on when to send.',`
    <button class="back" id="back">← Home</button>
    <div class="grid"><div class="card"><form id="payment-form" class="form-grid">
      <div class="wide purpose-choice"><strong>${bill?'Bill photo or manual details':'Purpose photo or manual description'} <span class="required">Required</span></strong><p>${bill?'Choose a bill image and Gemini will fill its details, or type them below.':'Choose a photo and Gemini will suggest the purpose, or describe it yourself below.'}</p><input id="attachment" type="file" accept="image/*${bill?',.txt':''}" capture="environment"><span class="or-divider">or enter manually</span></div>
      <label class="wide">${bill?'Vendor':'Recipient'}<input name="recipient" required maxlength="120" placeholder="Name"></label>
      <label>Sending from<select name="sourceCountry">${countryOptions('US')}</select></label>
      <label>Sending to<select name="destinationCountry">${countryOptions('IN')}</select></label>
      <div class="currency-pair wide"><span>Send currency <strong id="from-label">USD</strong></span><span>Receive currency <strong id="to-label">INR</strong></span></div>
      <input type="hidden" name="from" value="USD"><input type="hidden" name="to" value="INR">
      <label>Amount to send<input name="amount" type="number" min="0.01" max="10000000" step="0.01" required placeholder="1000"></label>
      <label class="wide">Purpose — type it or let Gemini fill it<input name="purpose" maxlength="160" ${bill?'value="Bill payment"':''} required placeholder="Family support, invoice, purchase"></label>
      ${bill?'<label class="wide">Bill due date<input name="dueDate" type="date"></label>':''}
      <div class="wide"><button type="submit" class="primary full">Find the best sending dates</button></div>
    </form></div><div><div class="notice"><strong>Forex Intelligence</strong><p>One agent uses image reading, live FX rates, fee comparison, trend analysis and email reminders. Results focus on the day to send; route is a supporting detail.</p></div><div id="extraction" class="section" aria-live="polite"></div></div></div><div id="results"></div>`);
  wireBack();
  document.querySelector('#attachment').onchange=inspect;
  for(const field of ['sourceCountry','destinationCountry'])document.querySelector(`[name=${field}]`).onchange=syncCurrencies;
  document.querySelector('#payment-form').onsubmit=submitAnalysis;
}
async function inspect(event){
  const file=event.target.files?.[0];if(!file)return;
  const box=document.querySelector('#extraction'),button=document.querySelector('#payment-form [type=submit]');
  box.innerHTML='<div class="notice"><strong>Gemini is reading your image…</strong><p>We will fill the fields it can identify. Please check them before continuing.</p></div>';
  button.disabled=true;
  try{
    let result;
    if(file.type==='text/plain')result=await api('/inspect','POST',{kind:'bill',mime:'text/plain',content:await file.text()});
    else{
      const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)});
      result=await api('/inspect','POST',{kind:kind==='bill'?'bill':'purpose',mime:file.type,base64});
    }
    const form=document.querySelector('#payment-form');
    for(const field of ['recipient','amount','purpose'])if(result[field]&&form.elements.namedItem(field))form.elements.namedItem(field).value=result[field];
    if(result.currency&&kind==='bill'){
      const country=countryForCurrency(result.currency);
      if(country){form.elements.namedItem('destinationCountry').value=country;syncCurrencies()}
    }
    if(result.dueDate&&form.elements.namedItem('dueDate'))form.elements.namedItem('dueDate').value=result.dueDate;
    box.innerHTML=`<div class="notice"><strong>Image reviewed · ${esc(result.source||'Gemini')}</strong><p>${esc(result.note||'Please review the filled details before continuing.')}</p></div>`;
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
  const a=analysis,best=a.options[0],trend=a.trend;
  target.innerHTML=`<div class="section"><div class="eyebrow">FOREX INTELLIGENCE · ${esc(a.market.source==='mock'?'SAMPLE RATES':'FASTFOREX LIVE RATE')}</div><h2>Best time to send</h2><div class="timing-hero"><div><span class="badge">${a.recommendation==='wait'?'Consider waiting':'Today leads'}</span><h3>${esc(best.date)}</h3><p>${esc(a.advice)}</p></div><div class="timing-hero-amount"><small>Estimated recipient amount</small><strong>${money(best.payout,draft.to)}</strong><span>for ${money(draft.amount,draft.from)} sent</span></div></div></div>
  <div class="section card"><div class="section-head"><div><h2>Rate trend</h2><p>10 observed daily rates and an illustrative projection for your planning window.</p></div></div><div class="trend-metrics"><div><span>10-day movement</span><strong>${trend.changePercent>0?'+':''}${trend.changePercent}%</strong></div><div><span>Recent range</span><strong>${trend.low}–${trend.high}</strong></div><div><span>Current reference</span><strong>${a.market.rate}</strong></div><div><span>Best day vs today</span><strong>+${money(trend.estimatedDifference,draft.to)}</strong></div></div>${chart(a.market.points,a.forecast)}<p class="subtle">${esc(trend.method)}</p></div>
  <div class="section"><h2>Five best dates</h2><p>Ranked by estimated recipient amount. The route is selected behind the scenes for each date.</p><div class="options">${a.options.map(o=>`<div class="option timing-option" data-option="${o.rank}"><div class="timing-rank">#${o.rank}</div><div class="timing-date"><strong>${esc(o.date)}</strong><small>Rate review at ${esc(o.reviewTime)}</small></div><div class="timing-amount"><strong>${money(o.payout,draft.to)}</strong><small>for ${money(draft.amount,draft.from)} sent</small></div><div class="timing-route"><span>${esc(o.route)}</span><small>Fee ${money(o.fee,draft.from)} · effective rate ${o.rate}</small></div><button class="secondary" data-select="${o.rank}">Choose date</button></div>`).join('')}</div></div>
  <div class="section notice warn"><strong>Before sending</strong><p>${esc(a.taxAssessment.note)} Estimated amounts exclude tax. ${esc(a.disclaimer)}</p></div><div id="choice" class="section"></div>`;
  target.querySelectorAll('[data-select]').forEach(button=>button.onclick=()=>selectOption(Number(button.dataset.select)));
}
function selectOption(rank){selected=analysis.options.find(o=>o.rank===rank);document.querySelectorAll('.option').forEach(el=>el.classList.toggle('selected',Number(el.dataset.option)===rank));const box=document.querySelector('#choice');box.innerHTML=`<div class="card"><h2>Save this date</h2><p>${esc(selected.date)} · rate check at ${esc(selected.reviewTime)} · estimated ${money(selected.payout,draft.to)} to ${esc(draft.recipient)} via ${esc(selected.route)}</p><form id="save-form" class="form-grid"><label class="wide">Optional target market rate<input name="targetRate" type="number" min="0.000001" step="any" placeholder="Email me if this rate arrives earlier"></label><div class="wide"><button type="submit" class="primary">Save and remind me</button></div></form><p class="subtle">Reminder email goes to ${esc(user.email)} when SendGrid is configured. You can also continue with a simulated payment after saving.</p></div>`;box.querySelector('form').onsubmit=saveOption;box.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function saveOption(event){event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;try{const targetRate=new FormData(event.target).get('targetRate');const plan=await api('/plans','POST',{...draft,route:selected.route,date:selected.date,targetRate});notify(plan.emailStatus==='mock'?'Saved. Email delivery is in demo mode.':'Saved. Confirmation email submitted.');go('saved')}catch(error){notify(error.message)}finally{button.disabled=false}}
async function saved(){layout('Future transactions','Your saved options and reminders.',`<div id="saved-list" class="section saved-list"><div class="empty">Loading…</div></div>`);const plans=await api('/plans');document.querySelector('#saved-list').innerHTML=plans.length?plans.map(p=>`<div class="saved-item"><div class="row"><div><span class="badge">${esc(p.status)}</span> <span class="badge ${p.emailStatus==='mock'?'mock':''}">Email: ${esc(p.emailStatus)}</span><h3 style="margin-top:12px">${esc(p.recipient)}</h3><p>${esc(p.kind==='bill'?'Bill':'Person')} · ${esc(p.option.route)} · ${esc(p.option.date)}</p><p><strong>${money(p.amount,p.from)}</strong> → estimated <strong>${money(p.option.payout,p.to)}</strong></p>${p.targetRate?`<p class="subtle">Rate alert at ${p.targetRate} ${esc(p.to)} per ${esc(p.from)}</p>`:''}</div><div>${['scheduled','notified'].includes(p.status)?`<button class="primary" data-execute="${p.id}">Simulate payment</button> <button class="secondary" data-cancel="${p.id}">Cancel</button>`:''}</div></div></div>`).join(''):'<div class="empty">Nothing saved yet. Choose a payment option to schedule a reminder.</div>';document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{try{await api('/plans/'+b.dataset.cancel,'PATCH',{action:'cancel'});saved()}catch(error){notify(error.message)}});document.querySelectorAll('[data-execute]').forEach(b=>b.onclick=()=>execute(b.dataset.execute))}
async function execute(planId){layout('Simulated payment','Watch the selected route progress.',`<div class="card"><div class="notice warn">Demo only. No money moves.</div><div id="execution" class="execution section" aria-live="polite"></div></div>`);try{const result=await api('/transactions','POST',{planId,confirm:true});const steps=result.steps;for(let i=0;i<steps.length;i++){document.querySelector('#execution').innerHTML=steps.map((s,j)=>`<div class="execution-item ${j<=i?'done':''}">${j<=i?'✓':'○'} ${esc(s)}</div>`).join('');await sleep(window.__PAYUNION_STEP_DELAY_MS__??(matchMedia('(prefers-reduced-motion: reduce)').matches?0:900))}document.querySelector('#execution').insertAdjacentHTML('beforeend','<p>Simulation complete. <button class="secondary" id="activity-link">View activity</button></p>');document.querySelector('#activity-link').onclick=()=>go('activity')}catch(error){notify(error.message);go('saved')}}
async function activity(){layout('Activity','Completed simulated payments.',`<div id="activity-list" class="section saved-list"></div>`);const rows=await api('/transactions');document.querySelector('#activity-list').innerHTML=rows.length?rows.map(t=>`<div class="saved-item"><span class="badge">${esc(t.status)}</span><h3>${esc(t.recipient)}</h3><p>${esc(t.kind)} · ${esc(t.option.route)} · ${money(t.option.payout,t.option.to||'INR')} estimated · ${new Date(t.createdAt).toLocaleDateString()}</p></div>`).join(''):'<div class="empty">No simulated payments yet.</div>'}
async function render(){if(!token){showAuth();return}nav.hidden=false;logout.hidden=false;nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));try{if(page==='home')home();else if(page==='form')form();else if(page==='saved')await saved();else if(page==='activity')await activity();else home()}catch(error){if(error.message==='Session expired'){token=null;localStorage.removeItem('pu_token');showAuth()}else app.innerHTML=`<div class="notice warn">${esc(error.message)}</div>`}}
nav.querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.page));logout.onclick=async()=>{try{await api('/logout','POST')}catch{}token=null;user=null;localStorage.removeItem('pu_token');localStorage.removeItem('pu_user');showAuth()};page=location.hash.slice(1)||'home';render();status();if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
