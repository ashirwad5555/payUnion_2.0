const $=s=>document.querySelector(s);const view=$('#view');let token=localStorage.getItem('gb_token'),user=JSON.parse(localStorage.getItem('gb_user')||'null'),page='dashboard',authMode='register';
const nav=[['dashboard','▦','Home'],['assistant','✦','Ask PayUnion'],['remittance','↗','Send money'],['business','▤','Invoices'],['transactions','◷','Activity'],['documents','▧','Documents'],['agents','◉','Agent team'],['profile','⚙','Settings']];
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
function showAuth(){const logged=!!token;$('#auth').style.display=logged?'none':'grid';$('.shell').style.display=logged?'':'none';if(logged)render()}
$('#auth-toggle').onclick=()=>{authMode=authMode==='register'?'login':'register';$('#name-wrap').style.display=authMode==='register'?'grid':'none';$('#auth-submit').firstChild.textContent=authMode==='register'?'Create account ':'Sign in ';$('#auth-toggle').textContent=authMode==='register'?'Already have an account? Sign in':'New here? Create account'};
$('#auth-form').onsubmit=async e=>{e.preventDefault();try{const v={name:$('#auth-name').value,email:$('#auth-email').value,password:$('#auth-password').value};if(authMode==='register')await api('/register','POST',v);const r=await api('/login','POST',v);token=r.token;user=r.user;localStorage.setItem('gb_token',token);localStorage.setItem('gb_user',JSON.stringify(user));showAuth();toast('Welcome to PayUnion')}catch(ex){toast(ex.message)}};
$('#logout').onclick=async()=>{try{await api('/logout','POST')}catch{}token=null;user=null;localStorage.removeItem('gb_token');localStorage.removeItem('gb_user');showAuth()};$('#menu').onclick=()=>$('.sidebar').classList.toggle('open');
async function render(){if(!token)return;initNav();const routes={dashboard,assistant,agents,remittance,business,documents,transactions,profile};try{await routes[page]?.()}catch(e){shell(`${header('ERROR','Could not load this page',esc(e.message))}<button class="secondary" id="retry">Retry</button>`);$('#retry').onclick=render;if(e.message==='Session expired'){$('#logout').click()}}}
async function dashboard(){
  const d=await api('/dashboard');
  shell(`${header('PAYUNION',`Welcome, ${esc(user?.name?.split(' ')[0]||'there')}`,'Send money and manage cross-border invoices in one place.')}<div class="hero"><h2>What would you like to do?</h2><p>Compare simple simulated routes before recording an action.</p><div class="hero-actions"><button class="primary" data-go="remittance">Send money →</button><button class="secondary" data-go="business">Manage invoices</button><button class="secondary" data-go="remittance">Check when to send</button></div></div><div class="grid two home-summary">${card('Recent activity',d.recent.length?d.recent.map(t=>`<p class="muted">${esc(t.type)} · ${money(t.amount,t.currency)} · ${esc(t.status)}</p>`).join(''):'<div class="empty">No activity yet.</div>')}${card('Need help?','<p class="muted">Ask PayUnion to compare transfer or invoice options.</p><button class="secondary" data-go="assistant">Ask PayUnion →</button>')}</div>`);
  document.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>navigate(x.dataset.go));
}
async function agents(){
  const [catalog,history]=await Promise.all([api('/agents'),api('/conversations')]);
  const groups=['Core','Journey'];
  shell(`${header('AI ORCHESTRATION','Meet your agent team','These are coordinated workflow roles. Only the agents relevant to your request run.')}<div class="agent-intro"><div><strong>4 core agents + 2 journey specialists</strong><p>Financial calculations and risk rules are deterministic. In mock mode, no Gemini call is made.</p></div><button class="primary" id="ask-agents">Ask the agents →</button></div>${groups.map(group=>`<h2 class="section-title">${group==='Core'?'Core agents':'Journey specialists'}</h2><div class="grid four">${catalog.agents.filter(agent=>agent.group===group).map(agent=>`<div class="card agent-card"><span class="agent-icon">${esc(agent.icon)}</span><span class="pill">Available</span><h3>${esc(agent.name)}</h3><p class="muted">${esc(agent.role)}</p></div>`).join('')}</div>`).join('')}<h2 class="section-title">Recent agent workflows</h2><div class="card">${history.length?history.slice(0,5).map(item=>`<div class="saved-item"><b>${esc(item.message)}</b><div class="agent-trail">${item.result.agents.map(name=>`<span>${esc(name)}</span>`).join('')}</div></div>`).join(''):'<div class="empty">No workflows yet. Ask the assistant to see which agents run.</div>'}</div>`);
  $('#ask-agents').onclick=()=>navigate('assistant');
}
function timingPanel(t){return `<div class="timing-result"><div class="pill amber">Simulated timing guide</div><h3>${esc(t.title)}</h3><p>${esc(t.reason)}</p><p class="muted">Sample ${esc(t.currency)} → INR rate: ${t.currentRate} · recent average: ${t.averageRate} · recent range: ${t.lowRate}–${t.highRate}</p>${t.action==='wait_and_watch'?`<p class="muted">Watch for a sample rate near ${t.watchRate} or higher.</p>`:''}<p class="muted">${esc(t.limitations)}</p></div>`}
function formatAgentTrail(result){return `<div class="agent-trail" aria-label="Agents used">${result.agents.map(name=>`<span>${esc(name)}</span>`).join('<b>→</b>')}</div>`}
function formatAgentResult(result){
  const d=result.details;
  if(d.quotes)return `<div class="recommendation"><strong>${esc(result.summary)}</strong>${formatAgentTrail(result)}${d.timing?timingPanel(d.timing):''}${d.requestedINR?`<p>Requested recipient amount: ${money(d.requestedINR)} · estimated source: ${money(d.estimatedSourceAmount,d.sourceCurrency)}</p>`:''}<div class="quote-routes">${d.quotes.map(q=>`<div class="quote-route"><strong>${esc(q.provider)}</strong><span>${money(q.receivedINR)} estimated INR</span><small>Rate ${q.rate} · Fee ${money(q.fee)}</small></div>`).join('')}</div><p>Documents: ${(d.documents||[]).map(esc).join(', ')}</p>${d.risk?`<p>Risk check: ${esc(d.risk.status)}${d.risk.indicators.length?' · '+d.risk.indicators.map(esc).join('; '):''}</p>`:''}</div>`;
  return `<div class="recommendation"><strong>${esc(result.summary)}</strong>${formatAgentTrail(result)}<p>Estimated total: ${money(d.totalINR)} · simulated ${esc(d.currency)}</p><p>Documents: ${(d.documents||[]).map(esc).join(', ')}</p></div>`;
}
async function assistant(){
  const [catalog,history]=await Promise.all([api('/agents'),api('/conversations')]);
  shell(`${header('AGENT WORKSPACE','Ask PayUnion','A supervisor coordinates specialist agents and explains the result.')}<div class="grid two assistant-layout" style="margin-top:27px"><div class="card"><div class="chat" id="chat"><div class="bubble">Hi! Tell me what you want to plan. Include an amount and currency so I can compare simulated routes.</div></div><div class="quick-prompts"><button data-prompt="I want to send ₹75,000 from Dubai to my mother in Pune">Send to India</button><button data-prompt="Review my USD 5000 business invoice">Review invoice</button></div><form id="assistant-form" class="chat-input"><input name="message" required maxlength="2000" placeholder="Describe your financial journey..."><button type="submit" class="primary">Send →</button></form></div>${card('Your agent team','<p class="muted">A supervisor selects the specialists needed for each request.</p><div id="agent-mini-roster" class="agent-mini-roster">Loading agents…</div><button id="meet-agents" class="secondary">Meet all agents →</button><p class="muted">Mock mode · No real payment is made</p>')}</div>`);
  const chat=$('#chat');
  $('#meet-agents').onclick=()=>navigate('agents');
  document.querySelectorAll('[data-prompt]').forEach(x=>x.onclick=()=>{$('#assistant-form input').value=x.dataset.prompt});
  bind('#assistant-form',async f=>{
    const msg=f.elements.namedItem('message').value;
    chat.insertAdjacentHTML('beforeend',`<div class="bubble user">${esc(msg)}</div>`);
    const progress=document.createElement('div');progress.className='bubble workflow-bubble';progress.setAttribute('aria-live','polite');progress.innerHTML='<div class="workflow-heading">Preparing the agent workflow…</div>';chat.append(progress);chat.scrollTop=chat.scrollHeight;
    try{
      const result=await api('/assistant','POST',{message:msg});
      const stepDelay=Math.max(0,Number(window.__PAYUNION_STEP_DELAY_MS__??(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:2000)));
      for(let index=0;index<result.agents.length;index++){
        progress.innerHTML=`<div class="workflow-heading">Reviewing your request · step ${index+1} of ${result.agents.length}</div><div class="workflow-steps">${result.agents.map((name,i)=>`<div class="workflow-step ${i<index?'complete':i===index?'active':''}"><span class="workflow-dot">${i<index?'✓':i===index?'◌':i+1}</span><span>${esc(name)}</span><small>${i<index?'Done':i===index?'Running…':'Waiting'}</small></div>`).join('')}</div>`;
        chat.scrollTop=chat.scrollHeight;
        await new Promise(resolve=>setTimeout(resolve,stepDelay));
      }
      progress.innerHTML=formatAgentResult(result);f.reset();
    }catch(error){progress.remove();throw error}
    chat.scrollTop=chat.scrollHeight;
  });
  $('#agent-mini-roster').innerHTML=catalog.agents.slice(0,5).map(agent=>`<div><span>${esc(agent.icon)}</span><b>${esc(agent.name)}</b></div>`).join('');
  for(const conversation of history.reverse())chat.insertAdjacentHTML('beforeend',`<div class="bubble user">${esc(conversation.message)}</div><div class="bubble">${formatAgentResult(conversation.result)}</div>`);
  chat.scrollTop=chat.scrollHeight;
}
async function remittance(){
  shell(`${header('NRI REMITTANCE','Send money, clearly','Compare illustrative routes before recording a mock transfer.')}<div class="grid two" style="margin-top:27px">${card('Prepare a transfer',`<form id="quote-form" class="form-grid"><label>Amount<input name="amount" type="number" min="1" required value="3000"></label><label>Send currency<select name="currency"><option>AED</option><option>USD</option><option>GBP</option><option>EUR</option></select></label><label class="wide">Recipient<input name="recipient" required placeholder="Recipient name"></label><div class="wide form-actions"><button class="primary" type="submit">Compare routes →</button></div></form><div id="quote-result"></div>`)}${card('When should I send?',`<p class="muted">Compare local sample rates. These are not current market prices.</p><form id="timing-form" class="form-grid"><label>Amount<input name="amount" type="number" min="1" required value="3000"></label><label>Currency<select name="currency"><option>AED</option><option>USD</option><option>GBP</option><option>EUR</option></select></label><label class="wide">Days until you need to send<input name="deadlineDays" type="number" min="0" max="365" value="7" required></label><div class="wide form-actions"><button class="secondary" type="submit">Check timing</button></div></form><div id="timing-advice"></div>`)}<div class="card"><h3>Saved recipients</h3><div id="recipient-list"></div></div>${card('Add recipient',`<form id="recipient-form" class="form-grid"><label>Name<input name="name" required maxlength="120"></label><label>Country<input name="country" required maxlength="80" value="India"></label><label class="wide">Relationship<input name="relationship" maxlength="80" placeholder="Family, supplier, etc."></label><div class="wide form-actions"><button class="secondary" type="submit">Save recipient</button></div></form>`)}</div>`);
  const refresh=async()=>{
    $('#recipient-list').innerHTML=(await api('/recipients')).map(r=>`<div class="saved-item row"><div><b>${esc(r.name)}</b><div class="muted">${esc(r.country)} · ${esc(r.relationship)}</div></div><div class="item-actions"><button class="secondary" data-use="${esc(r.name)}">Use</button><button class="secondary" data-delete="${r._id}" aria-label="Remove ${esc(r.name)}">×</button></div></div>`).join('')||'<div class="empty">No saved recipients.</div>';
  };
  $('#recipient-list').onclick=async e=>{
    const use=e.target.closest('[data-use]'),del=e.target.closest('[data-delete]');
    if(use){$('#quote-form').elements.namedItem('recipient').value=use.dataset.use;toast('Recipient selected')}
    if(del){if(!confirm('Remove this saved recipient?'))return;try{await api(`/recipients/${del.dataset.delete}`,'DELETE');toast('Recipient removed');await refresh()}catch(error){toast(error.message)}}
  };
  bind('#recipient-form',async f=>{await api('/recipients','POST',formData(f));f.reset();toast('Recipient saved');await refresh()});
  bind('#timing-form',async f=>{const v=formData(f);const t=await api(`/timing?${new URLSearchParams(v)}`);$('#timing-advice').innerHTML=timingPanel(t)});
  bind('#quote-form',async f=>{
    const v=formData(f),q=await api('/remittances/quote','POST',v);
    $('#quote-result').innerHTML=`<div class="result">${q.timing?timingPanel(q.timing):''}<strong>Best simulated route: ${esc(q.routes[0].provider)}</strong><p>Estimated recipient: ${money(q.routes[0].receivedINR)} · fee ${money(q.routes[0].fee)}</p>${q.routes.map(x=>`<p>${esc(x.provider)} · ${money(x.receivedINR)} · rate ${x.rate} · fee ${money(x.fee)}</p>`).join('')}<p>Risk: ${esc(q.risk.status)} · Documents: ${q.documents.join(', ')}</p><p>Quote valid until ${new Date(q.expiresAt).toLocaleTimeString()}</p><button id="confirm-transfer" class="primary">Confirm mock transfer</button></div>`;
    $('#confirm-transfer').onclick=async()=>{if(!confirm('Record this simulated transfer? No real money will move.'))return;try{const t=await api('/remittances/confirm','POST',{quoteId:q.quoteId,provider:q.routes[0].provider,recipient:v.recipient,confirm:true});toast(`Mock transfer recorded: ${t.status}`);navigate('transactions')}catch(error){toast(error.message)}};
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
async function documents(){
  shell(`${header('DOCUMENT INTELLIGENCE','Your documents','Files stay in the local Docker volume; text invoices use deterministic mock extraction.')}<div class="grid two" style="margin-top:27px">${card('Upload document',`<form id="document-form"><label>Choose a document<input id="document-file" type="file" accept=".txt,.pdf,.png,.jpg,.jpeg,text/plain,application/pdf,image/png,image/jpeg" required></label><p class="muted">Text, PDF, PNG or JPEG · maximum 5 MB. PDF and images are queued for manual review in mock mode.</p><div class="form-actions"><button class="primary" type="submit">Upload document →</button></div></form><div id="document-result"></div>`)}${card('Document checklist','<p class="muted">Remittance: identity and purpose evidence.<br>Business: invoice and supplier identity.</p>')}<div class="card" style="grid-column:1/-1"><h3>Document history</h3><div id="doc-list"></div></div></div>`);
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
  shell(`${header('ACTIVITY','Transaction history','Every activity shown here is simulated and involves no real funds.')}<div class="card" style="margin-top:27px"><div class="form-grid"><label>Search activity<input id="tx-search" placeholder="Recipient, type or currency"></label><label>Filter type<select id="tx-type"><option value="">All types</option><option>remittance</option><option>invoice</option></select></label></div><div id="tx-list" style="margin-top:20px"></div></div>`);
  const transactions=await api('/transactions');
  const renderTable=()=>{const query=$('#tx-search').value.toLowerCase(),kind=$('#tx-type').value,rows=transactions.filter(x=>(!kind||x.type===kind)&&`${x.type} ${x.currency} ${x.recipient||''}`.toLowerCase().includes(query));$('#tx-list').innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>Type</th><th>Amount</th><th>Status</th><th>Recorded</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.type)}</td><td>${money(x.amount,x.currency)}</td><td><span class="pill">${esc(x.status)}</span></td><td>${new Date(x.createdAt).toLocaleString()}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No matching transactions.</div>'};
  $('#tx-search').oninput=renderTable;$('#tx-type').onchange=renderTable;renderTable();
}
async function profile(){
  const me=await api('/me');
  shell(`${header('ACCOUNT','Profile & settings','Manage your local demo account preferences.')}<div class="grid two" style="margin-top:27px">${card('Profile',`<form id="profile-form"><label>Full name<input name="name" value="${esc(me.name)}" required maxlength="100"></label><label style="margin-top:15px">Email<input value="${esc(me.email)}" disabled></label><label style="margin-top:15px">Preferred currency<select name="currency">${['INR','USD','GBP','EUR'].map(c=>`<option ${me.preferences?.currency===c?'selected':''}>${c}</option>`).join('')}</select></label><div class="form-actions"><button type="submit" class="primary">Save changes</button></div></form>`)}${card('Security','<p class="muted">Passwords are stored as salted hashes. Sessions expire after one hour. This is a local demo application; do not use a real banking password.</p>')}</div>`);
  bind('#profile-form',async f=>{const name=f.elements.namedItem('name').value,currency=f.elements.namedItem('currency').value;await api('/me','PATCH',{name,preferences:{currency}});user.name=name;user.preferences={currency};localStorage.setItem('gb_user',JSON.stringify(user));toast('Profile updated');initNav()});
}
page=location.hash.slice(1)||'dashboard';showAuth();window.addEventListener('hashchange',()=>{page=location.hash.slice(1)||'dashboard';render()});

if('serviceWorker' in window.navigator)window.addEventListener('load',()=>window.navigator.serviceWorker.register('/sw.js').catch(()=>{}));
