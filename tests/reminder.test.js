import test from 'node:test';
import assert from 'node:assert/strict';
import {draftForexEmail} from '../server/reminder.js';
import {mockMarket} from '../server/forex.js';
import {sendEmail} from '../server/email.js';

const market=mockMarket('USD','INR',new Date('2026-12-20T12:00:00Z'));
const plan={kind:'person',recipient:'Alex <script>alert(1)</script>',amount:1000,from:'USD',to:'INR',targetRate:90,option:{route:'Bridge Direct',date:'2026-12-23',payout:82000,fee:5.5}};

test('Forex Intelligence drafts a styled schedule confirmation with a plain-text fallback',()=>{
  const draft=draftForexEmail({plan,type:'scheduled',market});
  assert.match(draft.subject,/reminder is set/);
  assert.match(draft.text,/December 23, 2026/);
  assert.match(draft.text,/target rate/);
  assert.match(draft.html,/FOREX INTELLIGENCE/);
  assert.match(draft.html,/max-width:600px/);
  assert(!draft.html.includes('<script>'));
  assert.match(draft.html,/&lt;script&gt;/);
  assert.match(draft.text,/No payment has been made/);
});

test('date reminder does not falsely claim target rate was reached',()=>{
  const draft=draftForexEmail({plan,type:'reminder',trigger:'date',market});
  assert.match(draft.subject,/review your money transfer today/);
  assert.doesNotMatch(draft.text,/meeting your target/);
  assert.match(draft.text,/Verify the current quote/);
});

test('rate reminder identifies observed reference rate and uncertainty',()=>{
  const draft=draftForexEmail({plan:{...plan,targetRate:80},type:'reminder',trigger:'rate',market});
  assert.match(draft.subject,/reached your target/);
  assert.match(draft.text,/observed USD\/INR reference rate/);
  assert.match(draft.text,/amount available now can differ/);
});

test('SendGrid receives both MIME parts in the required order',async()=>{
  let payload;
  await sendEmail({to:'sender@example.com',subject:'Reminder',message:'Plain text',html:'<p>Styled reminder</p>',key:'test-key',from:'verified@example.com',fetcher:async(_url,options)=>{payload=JSON.parse(options.body);return {status:202}}});
  assert.deepEqual(payload.content.map(part=>part.type),['text/plain','text/html']);
  assert.equal(payload.from.name,'PayUnion');
});

test('updated draft email identifies the change',()=>{const draft=draftForexEmail({plan,type:'updated',market});assert.match(draft.subject,/reminder is updated/);assert.match(draft.text,/payment plan is updated/);});
