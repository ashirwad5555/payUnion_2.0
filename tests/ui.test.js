import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {JSDOM} from 'jsdom';
const base=process.env.API_TEST_BASE_URL;
test('browser UI walks through person flow and sequential agent display',{skip:!base},async()=>{
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8'),dom=new JSDOM(html,{url:base,pretendToBeVisual:true});
  globalThis.window=dom.window;globalThis.document=dom.window.document;globalThis.localStorage=dom.window.localStorage;globalThis.location=dom.window.location;globalThis.FormData=dom.window.FormData;globalThis.matchMedia=()=>({matches:false});
  dom.window.__PAYUNION_STEP_DELAY_MS__=0;dom.window.scrollTo=()=>{};dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
  const nativeFetch=globalThis.fetch;globalThis.fetch=(url,opts)=>nativeFetch(new URL(url,base),opts);
  await import('../public/app.js');
  const wait=async check=>{const end=Date.now()+5000;while(Date.now()<end){if(check())return;await new Promise(r=>setTimeout(r,20))}assert.fail('UI did not reach expected state: '+document.querySelector('#app').textContent.slice(0,500))};
  const form=document.querySelector('#auth-form');form.elements.namedItem('name').value='UI Test';form.elements.namedItem('email').value=`ui-${Date.now()}@example.com`;form.elements.namedItem('password').value='password-123';form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await wait(()=>!!document.querySelector('#send-person'));
  document.querySelector('#send-person').click();const payment=document.querySelector('#payment-form');for(const [key,value] of Object.entries({recipient:'Alex',sourceCountry:'United States',destinationCountry:'India',amount:'1000',from:'USD',to:'INR'}))payment.elements.namedItem(key).value=value;payment.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await wait(()=>!!document.querySelector('[data-select="1"]'));assert.match(document.querySelector('#app').textContent,/Your five best options/);assert.equal(document.querySelectorAll('.option').length,5);
  document.querySelector('[data-select="1"]').click();document.querySelector('#save-form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await wait(()=>!!document.querySelector('[data-execute]'));assert.match(document.querySelector('#saved-list').textContent,/Alex/);
  globalThis.fetch=nativeFetch;dom.window.close();
});
