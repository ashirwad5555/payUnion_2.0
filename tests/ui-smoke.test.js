import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';

const base=process.env.API_TEST_BASE_URL;

test('browser modules complete mock journeys against the Docker API',{skip:!base},async()=>{
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:base,pretendToBeVisual:true});
  globalThis.window=dom.window;
  globalThis.document=dom.window.document;
  globalThis.location=dom.window.location;
  globalThis.localStorage=dom.window.localStorage;
  globalThis.FormData=dom.window.FormData;
  globalThis.confirm=()=>true;
  globalThis.prompt=()=>`RECON-${Date.now()}`;
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=(url,options)=>nativeFetch(new URL(url,base),options);
  const waitFor=async check=>{
    const deadline=Date.now()+5000;
    while(Date.now()<deadline){if(check())return;await new Promise(resolve=>setTimeout(resolve,20))}
    assert.fail('Timed out waiting for UI state');
  };
  const go=async(name,selector)=>{document.querySelector(`[data-page="${name}"]`).click();await waitFor(()=>document.querySelector(selector))};
  try{
    await import('../public/app.js');
    document.querySelector('#auth-name').value='Smoke Demo';
    document.querySelector('#auth-email').value=`smoke-${Date.now()}@example.test`;
    document.querySelector('#auth-password').value='testing-password';
    document.querySelector('#auth-form').requestSubmit();
    await waitFor(()=>document.querySelector('#auth').style.display==='none'&&document.querySelector('#view').textContent.includes('Smoke'));
    assert.match(document.querySelector('#view').textContent,/financial workspace/i);

    await go('assistant','#assistant-form');
    document.querySelector('#assistant-form [name="message"]').value='Send ₹75,000 from Dubai to India';
    document.querySelector('#assistant-form').requestSubmit();
    await waitFor(()=>document.querySelector('.recommendation'));
    assert.match(document.querySelector('.recommendation').textContent,/Forex Intelligence/);
    await go('agents','.agent-card');
    await waitFor(()=>document.querySelectorAll('.agent-card').length===8);
    assert.match(document.querySelector('.agent-trail').textContent,/Supervisor.*Forex Intelligence.*Remittance.*Document Intelligence.*Risk Analysis/);

    await go('remittance','#quote-form');
    await waitFor(()=>document.querySelector('#recipient-list')?.textContent.includes('No saved recipients'));
    document.querySelector('#quote-form [name="recipient"]').value='Mother';
    document.querySelector('#quote-form').requestSubmit();
    await waitFor(()=>document.querySelector('#confirm-transfer'));
    document.querySelector('#confirm-transfer').click();
    await waitFor(()=>document.querySelector('#tx-list')?.textContent.includes('remittance'));

    await go('students','#student-form');
    await waitFor(()=>document.querySelector('#student-list')?.textContent.includes('No plans saved'));
    document.querySelector('#student-form [name="university"]').value='Demo University';
    document.querySelector('#student-form').requestSubmit();
    await waitFor(()=>document.querySelector('#student-list')?.textContent.includes('Demo University'));
    document.querySelector('#student-list [data-pay]').click();
    await waitFor(()=>document.querySelector('#toast').textContent.includes('tuition payment recorded'));

    await go('business','#invoice-form');
    await waitFor(()=>document.querySelector('#invoice-list')?.textContent.includes('No invoices saved'));
    for(const [key,value] of Object.entries({invoiceNumber:'SMOKE-100',supplier:'Demo Supplier',amount:'5000'}))document.querySelector(`#invoice-form [name="${key}"]`).value=value;
    document.querySelector('#invoice-form').requestSubmit();
    await waitFor(()=>document.querySelector('#invoice-list')?.textContent.includes('SMOKE-100'));
    document.querySelector('#invoice-list [data-pay]').click();
    await waitFor(()=>document.querySelector('#invoice-list [data-reconcile]'));
    document.querySelector('#invoice-list [data-reconcile]').click();
    await waitFor(()=>document.querySelector('#invoice-list')?.textContent.includes('reconciled'));

    await go('travel','#travel-form');
    await waitFor(()=>document.querySelector('#travel-list')?.textContent.includes('No travel budgets'));
    document.querySelector('#travel-form [name="destination"]').value='Singapore';
    document.querySelector('#travel-form').requestSubmit();
    await waitFor(()=>document.querySelector('#travel-list')?.textContent.includes('Singapore'));

    await go('forex','#forex-form');
    await waitFor(()=>document.querySelectorAll('.chart-col').length===14);
    await go('documents','#document-form');
    assert.ok(document.querySelector('#document-file'));
    await go('notifications','#notices');
    await waitFor(()=>document.querySelector('#notices [data-read]'));
    document.querySelector('#notices [data-read]').click();
    await waitFor(()=>document.querySelector('#notices')?.textContent.includes('Read'));

    await go('profile','#profile-form');
    document.querySelector('#profile-form [name="name"]').value='Smoke Updated';
    document.querySelector('#profile-form').requestSubmit();
    await waitFor(()=>document.querySelector('#toast').textContent.includes('Profile updated'));
    document.querySelector('#logout').click();
    await waitFor(()=>document.querySelector('#auth').style.display==='grid');
  }finally{
    dom.window.close();
    globalThis.fetch=nativeFetch;
  }
});
