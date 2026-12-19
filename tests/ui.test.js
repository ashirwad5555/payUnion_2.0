import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';

test('frontend renders dashboard and key interactive screens',async()=>{
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:'http://localhost:8001/',pretendToBeVisual:true});
  globalThis.window=dom.window;
  globalThis.document=dom.window.document;
  globalThis.location=dom.window.location;
  globalThis.localStorage=dom.window.localStorage;
  globalThis.FormData=dom.window.FormData;
  globalThis.confirm=()=>true;
  const studentRows=[];
  globalThis.fetch=async (url,options={})=>{
    const path=String(url);
    let data=[];
    if(path==='/api/dashboard')data={counts:{transactions:0,student_plans:0,travel_budgets:0,invoices:0,notifications:0},recent:[],insights:[{rate:84.2}]};
    if(path==='/api/students'){
      if(options.method==='POST'){
        const payload=JSON.parse(options.body);
        data={_id:'student-1',...payload,totalINR:3000000,tuitionINR:1900000,monthlyINR:128000,documents:['passport'],timeline:['Confirm admission']};
        studentRows.push(data);
      }else data=studentRows;
    }
    if(path.startsWith('/api/forex/history'))data={points:Array.from({length:14},(_,i)=>({day:i+1,rate:84+i/10}))};
    if(path.startsWith('/api/forex?'))data=[{provider:'Bridge Direct',rate:84.2,fee:199,receivedINR:84001}];
    return {ok:true,status:200,json:async()=>({ok:true,data})};
  };
  localStorage.setItem('gb_token','test-token');
  localStorage.setItem('gb_user',JSON.stringify({name:'Demo User',email:'demo@example.test'}));
  await import('../public/app.js');
  const wait=()=>new Promise(resolve=>setTimeout(resolve,15));
  await wait();
  assert.match(document.querySelector('#view').textContent,/Good (morning|afternoon|evening), Demo/);
  document.querySelector('[data-page="students"]').click();
  await wait();
  assert.match(document.querySelector('#view').textContent,/Plan education abroad/);
  assert.ok(document.querySelector('#student-form [name="tuition"]'));
  document.querySelector('#student-form [name="university"]').value='Example University';
  document.querySelector('#student-form').requestSubmit();
  await wait();
  assert.match(document.querySelector('#student-result').textContent,/Total estimate/);
  assert.match(document.querySelector('#student-list').textContent,/Example University/);
  document.querySelector('[data-page="business"]').click();
  await wait();
  assert.ok(document.querySelector('#invoice-form'));
  document.querySelector('[data-page="documents"]').click();
  await wait();
  assert.ok(document.querySelector('#document-file'));
  document.querySelector('[data-page="forex"]').click();
  await wait();
  assert.equal(document.querySelectorAll('.chart-col').length,14);
  dom.window.close();
});
