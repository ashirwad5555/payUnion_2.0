const $=s=>document.querySelector(s);const view=$('#view');let token=localStorage.getItem('gb_token'),user=JSON.parse(localStorage.getItem('gb_user')||'null'),page='dashboard',authMode='register';
const nav=[['dashboard','▦','Overview'],['assistant','✦','AI assistant'],['agents','◉','Agent team'],['remittance','↗','Send money'],['students','🎓','Student finance'],['business','▤','Business finance'],['travel','◈','Travel planner'],['forex','↔','Forex insights'],['documents','▧','Documents'],['transactions','◷','Transactions'],['notifications','♧','Notifications'],['profile','⚙','Profile & settings']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n,c='INR')=>new Intl.NumberFormat('en-IN',{style:'currency',currency:c,maximumFractionDigits:2}).format(Number(n)||0);
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),3500)}
async function api(path,method='GET',data){const r=await fetch('/api'+path,{method,headers:{'content-type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:data?JSON.stringify(data):undefined});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j.data}
function formData(form){return Object.fromEntries(new FormData(form).entries())}
const header=(kicker,title,subtitle)=>`<div class="eyebrow">${kicker}</div><div class="row"><div><h1 class="page-title">${title}</h1><div class="muted">${subtitle}</div></div></div>`;
function shell(content){view.innerHTML=`<div class="content">${content}</div>`}
function card(title,body){return `<div class="card"><h3>${title}</h3>${body}</div>`}
function bind(id,fn){$(id)?.addEventListener('submit',async e=>{e.preventDefault();const button=e.target.querySelector('button[type=submit]');button.disabled=true;try{await fn(e.target)}catch(ex){toast(ex.message)}finally{button.disabled=false}})}
function navigate(p){page=p;location.hash=p;render()}
function initNav(){const n=$('#nav');n.innerHTML=nav.map(([id,icon,label])=>`<button class="nav-item ${id===page?'active':''}" data-page="${id}"><span>${icon}</span>${label}</button>`).join('');n.querySelectorAll('button').forEach(x=>x.onclick=()=>{navigate(x.dataset.page);$('.sidebar').classList.remove('open')});$('#crumb').textContent=nav.find(x=>x[0]===page)?.[2]||'Overview';$('#avatar').textContent=(user?.name||'GB').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase()}
function showAuth(){const logged=!!token;$('#auth').style.display=logged?'none':'grid';$('.shell').style.display=logged?'grid':'none';if(logged)render()}
$('#auth-toggle').onclick=()=>{authMode=authMode==='register'?'login':'register';$('#name-wrap').style.display=authMode==='register'?'grid':'none';$('#auth-submit').firstChild.textContent=authMode==='register'?'Create account ':'Sign in ';$('#auth-toggle').textContent=authMode==='register'?'Already have an account? Sign in':'New here? Create account'};
$('#auth-form').onsubmit=async e=>{e.preventDefault();try{const v={name:$('#auth-name').value,email:$('#auth-email').value,password:$('#auth-password').value};if(authMode==='register')await api('/register','POST',v);const r=await api('/login','POST',v);token=r.token;user=r.user;localStorage.setItem('gb_token',token);localStorage.setItem('gb_user',JSON.stringify(user));showAuth();toast('Welcome to GlobalBridge AI')}catch(ex){toast(ex.message)}};
$('#logout').onclick=async()=>{try{await api('/logout','POST')}catch{}token=null;user=null;localStorage.removeItem('gb_token');localStorage.removeItem('gb_user');showAuth()};$('#menu').onclick=()=>$('.sidebar').classList.toggle('open');
async function render(){if(!token)return;initNav();const routes={dashboard,assistant,agents,remittance,students,business,travel,forex,documents,transactions,notifications,profile};try{await routes[page]?.()}catch(e){shell(`${header('ERROR','Could not load this page',esc(e.message))}<button class="secondary" id="retry">Retry</button>`);$('#retry').onclick=render;if(e.message==='Session expired'){$('#logout').click()}}}
async function dashboard(){const d=await api('/dashboard');shell(`${header('YOUR FINANCIAL WORKSPACE',`Good ${new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'}, ${esc(user?.name?.split(' ')[0]||'there')} 👋`,'Everything you need for a clearer cross-border journey.')}<div class="hero"><div class="eyebrow" style="color:#7ef3df">INTELLIGENCE FOR EVERY BORDER</div><h2>Make your next global money move with confidence.</h2><p>Explore simulated rates, compare routes, and get a coordinated recommendation from our specialist agents.</p><button class="primary" data-go="assistant">Ask GlobalBridge AI →</button> <button class="secondary" data-go="agents">Meet the agent team</button></div><div class="grid four"><div class="card stat"><span class="icon">↗</span><div class="label">Mock transfers</div><strong>${d.counts.transactions}</strong><small>Recorded activities</small></div><div class="card stat"><span class="icon">🎓</span><div class="label">Student plans</div><strong>${d.counts.student_plans}</strong><small>Saved budgets</small></div><div class="card stat"><span class="icon">▤</span><div class="label">Business invoices</div><strong>${d.counts.invoices}</strong><small>Under review</small></div><div class="card stat"><span class="icon">◈</span><div class="label">Travel plans</div><strong>${d.counts.travel_budgets}</strong><small>Trips planned</small></div></div><h2 class="section-title">What would you like to do?</h2><div class="grid four">${[['remittance','↗','Send money','Compare routes & fees'],['students','🎓','Study abroad','Plan tuition & living'],['business','▤','Business finance','Review invoices'],['travel','◈','Travel budget','Plan every expense']].map(x=>`<div class="card action" data-go="${x[0]}"><span class="action-icon">${x[1]}</span><div><h3>${x[2]}</h3><p>${x[3]}</p></div><span class="arrow">→</span></div>`).join('')}</div><h2 class="section-title">Exchange snapshot <span class="pill amber">Simulated</span></h2><div class="grid two">${card('USD → INR',`<div style="font-size:29px;font-weight:800">${money(d.insights[0].rate)}</div><div class="muted">Illustrative rate per USD · Fees apply</div>`)}${card('Recent activity',d.recent.length?d.recent.map(t=>`<p class="muted">${esc(t.type)} · ${money(t.amount,t.currency)} · ${esc(t.status)}</p>`).join(''):'<div class="empty">No activity yet. Your simulated journeys will appear here.</div>')}</div>`);document.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>navigate(x.dataset.go))}
async function agents(){
  const [catalog,history]=await Promise.all([api('/agents'),api('/conversations')]);
  const groups=['Core','Journey'];
  shell(`${header('AI ORCHESTRATION','Meet your agent team','These are coordinated workflow roles. Only the agents relevant to your request run.')}<div class="agent-intro"><div><strong>4 core agents + 4 journey specialists</strong><p>Financial calculations and risk rules are deterministic. In mock mode, no Gemini call is made.</p></div><button class="primary" id="ask-agents">Ask the agents →</button></div>${groups.map(group=>`<h2 class="section-title">${group==='Core'?'Core agents':'Journey specialists'}</h2><div class="grid four">${catalog.agents.filter(agent=>agent.group===group).map(agent=>`<div class="card agent-card"><span class="agent-icon">${esc(agent.icon)}</span><span class="pill">Available</span><h3>${esc(agent.name)}</h3><p class="muted">${esc(agent.role)}</p></div>`).join('')}</div>`).join('')}<h2 class="section-title">Recent agent workflows</h2><div class="card">${history.length?history.slice(0,5).map(item=>`<div class="saved-item"><b>${esc(item.message)}</b><div class="agent-trail">${item.result.agents.map(name=>`<span>${esc(name)}</span>`).join('')}</div></div>`).join(''):'<div class="empty">No workflows yet. Ask the assistant to see which agents run.</div>'}</div>`);
  $('#ask-agents').onclick=()=>navigate('assistant');
}
function formatAgentTrail(result){return `<div class="agent-trail" aria-label="Agents used">${result.agents.map(name=>`<span>${esc(name)}</span>`).join('<b>→</b>')}</div>`}
function formatAgentResult(result){
  const d=result.details;
  if(d.quotes)return `<div class="recommendation"><strong>${esc(result.summary)}</strong>${formatAgentTrail(result)}${d.requestedINR?`<p>Requested recipient amount: ${money(d.requestedINR)} · estimated source: ${money(d.estimatedSourceAmount,d.sourceCurrency)}</p>`:''}<table><thead><tr><th>Simulated route</th><th>Rate</th><th>Fee</th><th>Estimated INR</th></tr></thead><tbody>${d.quotes.map(q=>`<tr><td>${esc(q.provider)}</td><td>${q.rate}</td><td>${money(q.fee)}</td><td>${money(q.receivedINR)}</td></tr>`).join('')}</tbody></table><p>Documents: ${(d.documents||[]).map(esc).join(', ')}</p>${d.risk?`<p>Risk check: ${esc(d.risk.status)}${d.risk.indicators.length?' · '+d.risk.indicators.map(esc).join('; '):''}</p>`:''}</div>`;
  return `<div class="recommendation"><strong>${esc(result.summary)}</strong>${formatAgentTrail(result)}<p>Estimated total: ${money(d.totalINR)} · simulated ${esc(d.currency)}</p><p>Documents: ${(d.documents||[]).map(esc).join(', ')}</p></div>`;
}
async function assistant(){
  shell(`${header('AGENT WORKSPACE','AI financial assistant','A supervisor coordinates specialist agents and explains the result.')}<div class="grid two assistant-layout" style="margin-top:27px"><div class="card"><div class="chat" id="chat"><div class="bubble">Hi! Tell me what you want to plan. Include an amount and currency so I can compare simulated routes.</div></div><div class="quick-prompts"><button data-prompt="I want to send ₹75,000 from Dubai to my mother in Pune">Send to India</button><button data-prompt="I am going to the UK and need to pay £18,000 in tuition">Plan tuition</button><button data-prompt="Review my USD 5000 business invoice">Review invoice</button></div><form id="assistant-form" class="chat-input"><input name="message" required maxlength="2000" placeholder="Describe your financial journey..."><button type="submit" class="primary">Send →</button></form></div>${card('Your agent team','<p class="muted">A supervisor selects the specialists needed for each request.</p><div id="agent-mini-roster" class="agent-mini-roster">Loading agents…</div><button id="meet-agents" class="secondary">Meet all agents →</button><p class="muted">Mock mode · No real payment is made</p>')}</div>`);
  const chat=$('#chat');
  $('#meet-agents').onclick=()=>navigate('agents');
  document.querySelectorAll('[data-prompt]').forEach(x=>x.onclick=()=>{$('#assistant-form input').value=x.dataset.prompt});
  bind('#assistant-form',async f=>{
    const msg=f.elements.namedItem('message').value;
    chat.innerHTML+=`<div class="bubble user">${esc(msg)}</div><div class="bubble" id="thinking">Coordinating agents…</div>`;chat.scrollTop=chat.scrollHeight;
    try{const result=await api('/assistant','POST',{message:msg});$('#thinking').outerHTML=`<div class="bubble">${formatAgentResult(result)}</div>`;f.reset()}catch(error){$('#thinking').remove();throw error}
    chat.scrollTop=chat.scrollHeight;
  });
  const catalog=await api('/agents');
  $('#agent-mini-roster').innerHTML=catalog.agents.slice(0,5).map(agent=>`<div><span>${esc(agent.icon)}</span><b>${esc(agent.name)}</b></div>`).join('');
  for(const conversation of (await api('/conversations')).reverse())chat.insertAdjacentHTML('beforeend',`<div class="bubble user">${esc(conversation.message)}</div><div class="bubble">${formatAgentResult(conversation.result)}</div>`);
  chat.scrollTop=chat.scrollHeight;
}
async function remittance(){
  shell(`${header('NRI REMITTANCE','Send money, clearly','Compare illustrative routes before recording a mock transfer.')}<div class="grid two" style="margin-top:27px">${card('Prepare a transfer',`<form id="quote-form" class="form-grid"><label>Amount<input name="amount" type="number" min="1" required value="3000"></label><label>Send currency<select name="currency"><option>AED</option><option>USD</option><option>GBP</option><option>EUR</option></select></label><label class="wide">Recipient<input name="recipient" required placeholder="Recipient name"></label><div class="wide form-actions"><button class="primary" type="submit">Compare routes →</button></div></form><div id="quote-result"></div>`)}${card('Your protection','<p class="muted">Quotes and fees are illustrative. A separate confirmation is required before a mock transaction is recorded. No funds move.</p><div class="pill amber">Identity document may be needed</div>')}<div class="card"><h3>Saved recipients</h3><div id="recipient-list"></div></div>${card('Add recipient',`<form id="recipient-form" class="form-grid"><label>Name<input name="name" required maxlength="120"></label><label>Country<input name="country" required maxlength="80" value="India"></label><label class="wide">Relationship<input name="relationship" maxlength="80" placeholder="Family, supplier, etc."></label><div class="wide form-actions"><button class="secondary" type="submit">Save recipient</button></div></form>`)}</div>`);
  const refresh=async()=>{
    $('#recipient-list').innerHTML=(await api('/recipients')).map(r=>`<div class="saved-item row"><div><b>${esc(r.name)}</b><div class="muted">${esc(r.country)} · ${esc(r.relationship)}</div></div><div class="item-actions"><button class="secondary" data-use="${esc(r.name)}">Use</button><button class="secondary" data-delete="${r._id}" aria-label="Remove ${esc(r.name)}">×</button></div></div>`).join('')||'<div class="empty">No saved recipients.</div>';
  };
  $('#recipient-list').onclick=async e=>{
    const use=e.target.closest('[data-use]'),del=e.target.closest('[data-delete]');
    if(use){$('#quote-form').elements.namedItem('recipient').value=use.dataset.use;toast('Recipient selected')}
    if(del){if(!confirm('Remove this saved recipient?'))return;try{await api(`/recipients/${del.dataset.delete}`,'DELETE');toast('Recipient removed');await refresh()}catch(error){toast(error.message)}}
  };
  bind('#recipient-form',async f=>{await api('/recipients','POST',formData(f));f.reset();toast('Recipient saved');await refresh()});
  bind('#quote-form',async f=>{
    const v=formData(f),q=await api('/remittances/quote','POST',v);
    $('#quote-result').innerHTML=`<div class="result"><strong>Best simulated route: ${esc(q.routes[0].provider)}</strong><p>Estimated recipient: ${money(q.routes[0].receivedINR)} · fee ${money(q.routes[0].fee)}</p>${q.routes.map(x=>`<p>${esc(x.provider)} · ${money(x.receivedINR)} · rate ${x.rate} · fee ${money(x.fee)}</p>`).join('')}<p>Risk: ${esc(q.risk.status)} · Documents: ${q.documents.join(', ')}</p><p>Quote valid until ${new Date(q.expiresAt).toLocaleTimeString()}</p><button id="confirm-transfer" class="primary">Confirm mock transfer</button></div>`;
    $('#confirm-transfer').onclick=async()=>{if(!confirm('Record this simulated transfer? No real money will move.'))return;try{const t=await api('/remittances/confirm','POST',{quoteId:q.quoteId,provider:q.routes[0].provider,recipient:v.recipient,confirm:true});toast(`Mock transfer recorded: ${t.status}`);navigate('transactions')}catch(error){toast(error.message)}};
  });
  await refresh();
}
async function students(){
  shell(`${header('STUDENT FINANCE','Plan education abroad','Build a tuition and living-cost estimate with transparent simulated rates.')}<div class="grid two" style="margin-top:27px">${card('Student finance plan',`<form id="student-form" class="form-grid"><label>Destination<input name="destination" required value="UK"></label><label>University<input name="university" required placeholder="University name"></label><label>Tuition amount<input name="tuition" type="number" min="1" required value="18000"></label><label>Currency<select name="currency"><option>GBP</option><option>USD</option><option>EUR</option><option>CAD</option></select></label><label>Months<input name="months" type="number" min="1" max="60" value="12"></label><label>Monthly living cost<input name="livingMonthly" type="number" min="0" value="1200"></label><div class="wide form-actions"><button class="primary" type="submit">Save plan →</button></div></form><div id="student-result"></div>`)}${card('Saved plans','<div id="student-list" class="muted">Loading…</div>')}</div>`);
  let editingId=null,plans=[];
  const refresh=async()=>{
    plans=await api('/students');
    $('#student-list').innerHTML=plans.map(p=>`<div class="saved-item"><b>${esc(p.university||p.destination)}</b><div class="muted">${money(p.totalINR)} estimated · ${p.months} months</div><div class="item-actions"><button class="secondary" data-edit="${p._id}">Edit plan</button><button class="secondary" data-pay="${p._id}">Record mock tuition payment</button></div></div>`).join('')||'<div class="empty">No plans saved yet.</div>';
  };
  $('#student-list').onclick=async e=>{
    const edit=e.target.closest('[data-edit]'),pay=e.target.closest('[data-pay]');
    if(edit){const p=plans.find(x=>x._id===edit.dataset.edit);if(!p)return;editingId=p._id;for(const key of ['destination','university','tuition','currency','months','livingMonthly'])$('#student-form').elements.namedItem(key).value=p[key];$('#student-form button[type=submit]').textContent='Update plan →';$('#student-form').scrollIntoView({behavior:'smooth'});}
    if(pay){if(!confirm('Record a simulated tuition payment? No real money will move.'))return;try{await api('/tuition-payments','POST',{planId:pay.dataset.pay,confirm:true});toast('Mock tuition payment recorded')}catch(error){toast(error.message)}}
  };
  bind('#student-form',async f=>{
    const p=await api(editingId?`/students/${editingId}`:'/students',editingId?'PATCH':'POST',formData(f));
    $('#student-result').innerHTML=`<div class="result"><strong>Total estimate: ${money(p.totalINR)}</strong><p>Tuition: ${money(p.tuitionINR)} · Monthly living: ${money(p.monthlyINR)}</p><p>Documents: ${p.documents.join(', ')}</p><p>${p.timeline.join(' → ')}</p></div>`;
    toast(editingId?'Student plan updated':'Student plan saved');editingId=null;f.querySelector('button[type=submit]').textContent='Save plan →';await refresh();
  });
  await refresh();
}
async function business(){
  shell(`${header('SMB FINANCE','Business finance','Extract a text invoice, compare exposure, and reconcile mock payments.')}<div class="grid two" style="margin-top:27px">${card('Extract invoice details',`<form id="extract-form"><label>Text invoice file<input id="invoice-file" type="file" accept=".txt,text/plain" required></label><div class="form-actions"><button class="secondary" type="submit">Extract with mock OCR</button></div></form><div id="extract-result"></div>`)}${card('Record invoice',`<form id="invoice-form" class="form-grid"><label>Invoice number<input name="invoiceNumber" required></label><label>Supplier<input name="supplier" required></label><label>Amount<input name="amount" type="number" min="1" required></label><label>Currency<select name="currency"><option>USD</option><option>GBP</option><option>EUR</option><option>AED</option></select></label><label class="wide">Due date<input name="dueDate" type="date"></label><div class="wide form-actions"><button class="primary" type="submit">Save invoice →</button></div></form>`)}<div class="card wide" style="grid-column:1/-1"><h3>Invoice history</h3><div id="invoice-list"></div></div></div>`);
  const refresh=async()=>{
    $('#invoice-list').innerHTML=(await api('/invoices')).map(x=>`<div class="saved-item row"><div><b>${esc(x.invoiceNumber)}</b> · ${esc(x.supplier)}<div class="muted">${money(x.amount,x.currency)} · approx. ${money(x.exposureINR)} · <span class="pill ${x.status==='review'?'amber':''}">${esc(x.status)}</span></div></div>${x.status==='review'?`<button class="secondary" data-pay="${x._id}">Simulate payment</button>`:x.status==='simulated_paid'?`<button class="secondary" data-reconcile="${x._id}">Reconcile</button>`:''}</div>`).join('')||'<div class="empty">No invoices saved yet.</div>';
  };
  $('#invoice-list').onclick=async e=>{
    const pay=e.target.closest('[data-pay]'),reconcile=e.target.closest('[data-reconcile]');
    try{
      if(pay){if(!confirm('Record a simulated invoice payment? No money will move.'))return;await api(`/invoices/${pay.dataset.pay}/pay`,'POST',{confirm:true});toast('Mock invoice payment recorded')}
      if(reconcile){const reference=prompt('Enter a reconciliation reference');if(!reference)return;await api(`/invoices/${reconcile.dataset.reconcile}/reconcile`,'POST',{reference});toast('Invoice reconciled')}
      await refresh();
    }catch(error){toast(error.message)}
  };
  bind('#extract-form',async()=>{
    const file=$('#invoice-file').files[0];if(!file||file.size>100000)throw Error('Choose a text invoice under 100 KB');
    const data=await api('/invoices/extract','POST',{filename:file.name,content:await file.text()});
    $('#extract-result').innerHTML=`<div class="result"><strong>Extracted invoice fields</strong><pre>${esc(JSON.stringify(data,null,2))}</pre></div>`;
    for(const key of ['invoiceNumber','supplier','amount','currency','dueDate'])if(data[key])$('#invoice-form').elements.namedItem(key).value=data[key];
    toast(data.missing.length?'Extraction needs review':'Invoice fields extracted');
  });
  bind('#invoice-form',async f=>{await api('/invoices','POST',formData(f));f.reset();toast('Invoice saved');await refresh()});
  await refresh();
}
async function travel(){
  shell(`${header('TRAVEL FINANCE','Plan your next journey','Estimate daily spending, transport, accommodation and an emergency reserve.')}<div class="grid two" style="margin-top:27px">${card('Travel budget',`<form id="travel-form" class="form-grid"><label>Destination<input name="destination" required placeholder="e.g. Singapore"></label><label>Currency<select name="currency"><option>USD</option><option>SGD</option><option>EUR</option><option>GBP</option></select></label><label>Trip length (days)<input name="days" type="number" min="1" max="365" required value="7"></label><label>Daily spend<input name="budgetDaily" type="number" min="1" required value="100"></label><label>Accommodation total<input name="accommodation" type="number" min="0" value="700"></label><label>Transport total<input name="transport" type="number" min="0" value="250"></label><div class="wide form-actions"><button class="primary" type="submit">Save budget →</button></div></form><div id="travel-result"></div>`)}${card('Saved journeys','<div id="travel-list"></div>')}</div>`);
  let editingId=null,budgets=[];
  const refresh=async()=>{budgets=await api('/travel');$('#travel-list').innerHTML=budgets.map(x=>`<div class="saved-item"><b>${esc(x.destination)}</b><div class="muted">${x.days} days · ${money(x.totalINR)} estimated</div><div class="item-actions"><button class="secondary" data-edit="${x._id}">Edit budget</button></div></div>`).join('')||'<div class="empty">No travel budgets yet.</div>'};
  $('#travel-list').onclick=e=>{const button=e.target.closest('[data-edit]');if(!button)return;const budget=budgets.find(x=>x._id===button.dataset.edit);if(!budget)return;editingId=budget._id;for(const key of ['destination','currency','days','budgetDaily','accommodation','transport'])$('#travel-form').elements.namedItem(key).value=budget[key];$('#travel-form button[type=submit]').textContent='Update budget →';$('#travel-form').scrollIntoView({behavior:'smooth'})};
  bind('#travel-form',async f=>{const p=await api(editingId?`/travel/${editingId}`:'/travel',editingId?'PATCH':'POST',formData(f));$('#travel-result').innerHTML=`<div class="result"><strong>Estimated total: ${money(p.totalINR)}</strong><p>${money(p.total,p.currency)} including ${money(p.emergencyReserve,p.currency)} reserve.</p><p>Simulated rate: ${p.quote.rate} INR per ${p.currency}; fee ${money(p.quote.fee)}</p></div>`;toast(editingId?'Travel budget updated':'Travel budget saved');editingId=null;f.querySelector('button[type=submit]').textContent='Save budget →';await refresh()});
  await refresh();
}
async function forex(){
  shell(`${header('FOREX INTELLIGENCE','Compare currency routes','Illustrative rates and fees for planning, never live market data.')}<div class="grid two" style="margin-top:27px">${card('Currency comparison',`<form id="forex-form" class="form-grid"><label>Amount<input name="amount" type="number" min="1" required value="1000"></label><label>Currency<select name="currency"><option>USD</option><option>AED</option><option>GBP</option><option>EUR</option><option>CAD</option><option>AUD</option><option>SGD</option></select></label><div class="wide form-actions"><button type="submit" class="primary">Compare →</button></div></form><div id="forex-result"></div>`)}${card('About the numbers','<p class="muted">Every route uses fixed mock rates. Received INR equals amount × rate minus a fixed simulated fee. Actual bank rates will differ.</p><span class="pill amber">Simulated history</span>')}<div class="card" style="grid-column:1/-1"><h3>Illustrative rate history</h3><div id="forex-chart" class="chart" aria-label="Simulated rate history"></div></div></div>`);
  bind('#forex-form',async f=>{
    const v=formData(f);
    const [q,history]=await Promise.all([api(`/forex?amount=${encodeURIComponent(v.amount)}&currency=${encodeURIComponent(v.currency)}`),api(`/forex/history?currency=${encodeURIComponent(v.currency)}&days=14`)]);
    $('#forex-result').innerHTML=`<div class="result">${q.map(x=>`<p><strong>${esc(x.provider)}: ${money(x.receivedINR)}</strong><br>Rate ${x.rate} · fee ${money(x.fee)}</p>`).join('')}</div>`;
    const values=history.points.map(x=>x.rate),min=Math.min(...values),max=Math.max(...values),spread=max-min||1;
    $('#forex-chart').innerHTML=history.points.map(x=>`<div class="chart-col" title="Day ${x.day}: ${x.rate} INR"><span style="height:${Math.max(12,Math.round((x.rate-min)/spread*75+20))}%"></span><small>${x.day}</small></div>`).join('');
    $('#forex-chart').setAttribute('aria-label',`Simulated ${v.currency} to INR rates over 14 days`);
  });
  $('#forex-form').requestSubmit();
}
async function documents(){
  shell(`${header('DOCUMENT INTELLIGENCE','Your documents','Files stay in the local Docker volume; text invoices use deterministic mock extraction.')}<div class="grid two" style="margin-top:27px">${card('Upload document',`<form id="document-form"><label>Choose a document<input id="document-file" type="file" accept=".txt,.pdf,.png,.jpg,.jpeg,text/plain,application/pdf,image/png,image/jpeg" required></label><p class="muted">Text, PDF, PNG or JPEG · maximum 5 MB. PDF and images are queued for manual review in mock mode.</p><div class="form-actions"><button class="primary" type="submit">Upload document →</button></div></form><div id="document-result"></div>`)}${card('Document checklist','<p class="muted">Remittance: identity and purpose evidence.<br>Student: passport, admission letter and fee invoice.<br>Business: invoice and supplier identity.</p>')}<div class="card" style="grid-column:1/-1"><h3>Document history</h3><div id="doc-list"></div></div></div>`);
  const refresh=async()=>{
    $('#doc-list').innerHTML=(await api('/documents')).map(x=>`<div class="saved-item row"><div><b>${esc(x.filename)}</b><div class="muted">${esc(x.status)} · ${new Date(x.createdAt).toLocaleString()}${x.extracted?.missing?.length?` · Missing: ${esc(x.extracted.missing.join(', '))}`:''}</div></div>${x.storageId?`<button class="secondary" data-download="${x._id}" data-filename="${esc(x.filename)}">Download</button>`:''}</div>`).join('')||'<div class="empty">No documents yet.</div>';
  };
  $('#doc-list').onclick=async e=>{
    const button=e.target.closest('[data-download]');if(!button)return;
    try{const response=await fetch(`/api/documents/${button.dataset.download}/download`,{headers:{Authorization:`Bearer ${token}`}});if(!response.ok)throw Error('Document download failed');const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download=button.dataset.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(error){toast(error.message)}
  };
  bind('#document-form',async f=>{
    const file=$('#document-file').files[0];if(!file||file.size>5*1024*1024)throw Error('Choose a document under 5 MB');
    const contentBase64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Could not read file'));reader.readAsDataURL(file)});
    const result=await api('/documents/upload','POST',{filename:file.name,mime:file.type||'text/plain',contentBase64});
    $('#document-result').innerHTML=`<div class="result"><strong>${esc(result.status)}</strong>${result.extracted?`<pre>${esc(JSON.stringify(result.extracted,null,2))}</pre>`:''}</div>`;
    toast('Document uploaded');f.reset();await refresh();
  });
  await refresh();
}
async function transactions(){
  shell(`${header('ACTIVITY','Transaction history','Every activity shown here is simulated and involves no real funds.')}<div class="card" style="margin-top:27px"><div class="form-grid"><label>Search activity<input id="tx-search" placeholder="Recipient, type or currency"></label><label>Filter type<select id="tx-type"><option value="">All types</option><option>remittance</option><option>tuition</option><option>invoice</option></select></label></div><div id="tx-list" style="margin-top:20px"></div></div>`);
  const transactions=await api('/transactions');
  const renderTable=()=>{const query=$('#tx-search').value.toLowerCase(),kind=$('#tx-type').value,rows=transactions.filter(x=>(!kind||x.type===kind)&&`${x.type} ${x.currency} ${x.recipient||''}`.toLowerCase().includes(query));$('#tx-list').innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>Type</th><th>Amount</th><th>Status</th><th>Recorded</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.type)}</td><td>${money(x.amount,x.currency)}</td><td><span class="pill">${esc(x.status)}</span></td><td>${new Date(x.createdAt).toLocaleString()}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No matching transactions.</div>'};
  $('#tx-search').oninput=renderTable;$('#tx-type').onchange=renderTable;renderTable();
}
async function notifications(){
  shell(`${header('UPDATES','Notifications','Important simulated journey updates appear here.')}<div class="card" style="margin-top:27px"><div id="notices"></div></div>`);
  const refresh=async()=>{$('#notices').innerHTML=(await api('/notifications')).map(x=>`<div class="saved-item row"><div><b>${esc(x.title)}</b><div class="muted">${esc(x.message)}</div></div>${x.read?'<span class="pill">Read</span>':`<button class="secondary" data-read="${x._id}">Mark read</button>`}</div>`).join('')||'<div class="empty">No notifications yet.</div>'};
  $('#notices').onclick=async e=>{const button=e.target.closest('[data-read]');if(!button)return;try{await api(`/notifications/${button.dataset.read}/read`,'PATCH',{});await refresh()}catch(error){toast(error.message)}};
  await refresh();
}
async function profile(){
  const me=await api('/me');
  shell(`${header('ACCOUNT','Profile & settings','Manage your local demo account preferences.')}<div class="grid two" style="margin-top:27px">${card('Profile',`<form id="profile-form"><label>Full name<input name="name" value="${esc(me.name)}" required maxlength="100"></label><label style="margin-top:15px">Email<input value="${esc(me.email)}" disabled></label><label style="margin-top:15px">Preferred currency<select name="currency">${['INR','USD','GBP','EUR'].map(c=>`<option ${me.preferences?.currency===c?'selected':''}>${c}</option>`).join('')}</select></label><div class="form-actions"><button type="submit" class="primary">Save changes</button></div></form>`)}${card('Security','<p class="muted">Passwords are stored as salted hashes. Sessions expire after one hour. This is a local demo application; do not use a real banking password.</p>')}</div>`);
  bind('#profile-form',async f=>{const name=f.elements.namedItem('name').value,currency=f.elements.namedItem('currency').value;await api('/me','PATCH',{name,preferences:{currency}});user.name=name;user.preferences={currency};localStorage.setItem('gb_user',JSON.stringify(user));toast('Profile updated');initNav()});
}
page=location.hash.slice(1)||'dashboard';showAuth();window.addEventListener('hashchange',()=>{page=location.hash.slice(1)||'dashboard';render()});
