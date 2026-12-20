import {analyzeMarket} from './forex.js';

const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatMoney=(value,currency)=>new Intl.NumberFormat('en-US',{style:'currency',currency:currency||'USD',maximumFractionDigits:2}).format(Number(value)||0);
const label=plan=>plan.kind==='bill'?'bill payment':'money transfer';

// Forex Intelligence drafts only from observed rates and the saved option. No future rate is presented as certain.
export function draftForexEmail({plan,type,trigger,market}){
  if(!['scheduled','updated','reminder'].includes(type))throw Error('Unknown reminder type');
  const observed=market?.rate>0?market:null;
  const analysis=observed?analyzeMarket(observed,plan.amount,7,undefined,plan.amountBasis||'source'):null;
  const reviewTime=plan.option.sendTime||plan.option.reviewTime||'09:00 UTC';
  const date=new Date(`${plan.option.date}T12:00:00Z`).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});
  let subject,eyebrow,headline,body;
  if(type==='scheduled'||type==='updated'){
    subject=`PayUnion: your ${label(plan)} reminder is ${type==='updated'?'updated':'set'}`;
    eyebrow=type==='updated'?'REMINDER UPDATED':'REMINDER SCHEDULED';headline=type==='updated'?'Your payment plan is updated.':'Your payment plan is saved.';
    body=`We will remind you to review your ${label(plan)} for ${plan.recipient} on ${date} at ${reviewTime}${plan.targetRate?`, or if your target rate of ${plan.targetRate} ${plan.to} per ${plan.from} is reached sooner`:''}.`;
  }else if(trigger==='rate'){
    subject=`PayUnion rate alert: ${plan.from}/${plan.to} reached your target`;
    eyebrow='TARGET RATE REACHED';headline='Your target rate is here.';
    body=`The observed ${plan.from}/${plan.to} reference rate is ${observed.rate}, meeting your target of ${plan.targetRate}. Review the current route quote before deciding whether to send.`;
  }else{
    subject=`PayUnion reminder: review your ${label(plan)} today`;
    eyebrow='PAYMENT REMINDER';headline='Time to review your payment.';
    body=`Today is the date you selected to review your ${label(plan)} for ${plan.recipient}. Check the current rate and route costs before acting.`;
  }
  const marketLine=observed?`Current ${plan.from}/${plan.to} reference rate: ${observed.rate} (${observed.source==='fastforex'?'FastForex live data':'sample data'}).`:'A current reference rate was unavailable at the time of this message.';
  const trendLine=analysis?analysis.advice:'Review current market conditions in PayUnion before acting.';
  const savedPayout=formatMoney(plan.option.payout,plan.to);
  const sourceAmount=formatMoney(plan.option.sourceAmount??plan.amount,plan.from);
  const details=[['Payment',label(plan)],['Recipient',plan.recipient],['Amount to send',sourceAmount],['Saved route',plan.option.route],['Review date',date],['Suggested send time',reviewTime],['Saved estimated payout',savedPayout],['Saved route fee',formatMoney(plan.option.fee,plan.from)]];
  if(plan.amountBasis==='destination')details.push(['Recipient amount due',formatMoney(plan.amount,plan.to)]);
  if(plan.targetRate)details.push(['Target market rate',`${plan.targetRate} ${plan.to} per ${plan.from}`]);
  const text=[headline,'',body,'',marketLine,trendLine,'',...details.map(([key,value])=>`${key}: ${value}`),'','Your saved payout is an estimate based on the rate when you saved the plan. The amount available now can differ. Verify the current quote, fees and taxes in PayUnion before sending. No payment has been made.','', 'PayUnion · Smart cross-border payment planning'].join('\n');
  const rows=details.map(([key,value])=>`<tr><td style="padding:10px 0;color:#71839a;font-size:13px;border-bottom:1px solid #e8eef4">${escapeHtml(key)}</td><td align="right" style="padding:10px 0;color:#183451;font-size:13px;font-weight:700;border-bottom:1px solid #e8eef4">${escapeHtml(value)}</td></tr>`).join('');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head><body style="margin:0;padding:0;background:#f3f7fb;font-family:Arial,Helvetica,sans-serif;color:#173451"><div style="display:none;font-size:1px;color:#f3f7fb;max-height:0;overflow:hidden">${escapeHtml(body)}</div><table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#f3f7fb;padding:28px 12px"><tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background:#ffffff;border:1px solid #e0eaf2;border-radius:18px;overflow:hidden"><tr><td style="background:#0d4775;padding:24px 32px;color:#ffffff;font-size:22px;font-weight:800">↗ PayUnion</td></tr><tr><td style="padding:34px 32px 18px"><div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#087db1">${escapeHtml(eyebrow)}</div><h1 style="font-size:29px;line-height:1.2;color:#143451;margin:13px 0">${escapeHtml(headline)}</h1><p style="font-size:16px;line-height:1.6;color:#49657d;margin:0">${escapeHtml(body)}</p></td></tr><tr><td style="padding:8px 32px 20px"><div style="background:#ebf6fc;border-radius:14px;padding:20px"><div style="font-size:11px;letter-spacing:1.5px;font-weight:800;color:#267da8">FOREX INTELLIGENCE</div><p style="font-size:16px;font-weight:700;color:#173e60;margin:10px 0 8px">${escapeHtml(marketLine)}</p><p style="font-size:14px;line-height:1.5;color:#46657e;margin:0">${escapeHtml(trendLine)}</p></div></td></tr><tr><td style="padding:0 32px 26px"><h2 style="font-size:17px;margin:0 0 9px;color:#173451">Your saved plan</h2><table role="presentation" cellpadding="0" cellspacing="0" width="100%">${rows}</table></td></tr><tr><td style="padding:22px 32px;background:#f7fafc;border-top:1px solid #e8eef4"><p style="font-size:12px;line-height:1.6;color:#687f92;margin:0">Your saved payout is an estimate from when you made the plan. Verify the current quote, fees and taxes before sending. No payment has been made.</p><p style="font-size:12px;color:#8094a7;margin:14px 0 0">PayUnion · Smart cross-border payment planning</p></td></tr></table></td></tr></table></body></html>`;
  return {subject,text,html};
}
