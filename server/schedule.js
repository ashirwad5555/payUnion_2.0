import {isoDay} from './forex.js';

export function isSendTimeDue(plan,now=new Date()){
  const date=String(plan?.option?.date||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
  const time=String(plan.option.sendTime||plan.option.reviewTime||'09:00 UTC');
  const match=time.match(/^([01]\d|2[0-3]):([0-5]\d) UTC$/);
  const hour=match?Number(match[1]):9,minute=match?Number(match[2]):0;
  const today=isoDay(now);
  return date<today||(date===today&&(now.getUTCHours()>hour||(now.getUTCHours()===hour&&now.getUTCMinutes()>=minute)));
}
