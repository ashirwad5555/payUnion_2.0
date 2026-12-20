const DAY = 86400000;
export const isoDay = value => new Date(value).toISOString().slice(0, 10);
const weekday=date=>{const day=new Date(`${date}T12:00:00Z`).getUTCDay();return day!==0&&day!==6};
const round = (n, digits = 2) => Number(n.toFixed(digits));
const routes = [
  {name: 'Bridge Direct', spread: 0.006, fixedFee: 2.5, variableFee: 0.003},
  {name: 'Global Transfer', spread: 0.008, fixedFee: 1, variableFee: 0.004},
  {name: 'Express Remit', spread: 0.012, fixedFee: 0, variableFee: 0.005},
  {name: 'Bank Wire', spread: 0.004, fixedFee: 18, variableFee: 0.002},
  {name: 'Value Transfer', spread: 0.015, fixedFee: 0, variableFee: 0.001}
];
export function mockMarket(from, to, now = new Date()) {
  const base = from === to ? 1 : ({'USD:INR': 83.4, 'EUR:INR': 90.1, 'GBP:INR': 105.5, 'AED:INR': 22.7, 'USD:EUR': 0.92, 'USD:GBP': 0.79}[`${from}:${to}`] || 1.12);
  const points = Array.from({length: 10}, (_, i) => ({date: isoDay(now.getTime() - (9-i)*DAY), rate: round(base * (1 + (i-5)*0.00055 + Math.sin(i*1.7)*0.002), 6)}));
  const hourly=Array.from({length:96},(_,i)=>{const timestamp=new Date(now.getTime()-(95-i)*3600000),hour=timestamp.getUTCHours();return {dateTime:timestamp.toISOString(),rate:round(base*(1+Math.sin(hour/24*Math.PI*2)*.001),6)}});
  return {from,to,rate:points.at(-1).rate,points,hourly,source:'mock',updatedAt:now.toISOString()};
}
export async function fastForexMarket(from, to, key, fetcher = fetch, now = new Date()) {
  const dates = {start: isoDay(now.getTime() - 10*DAY), end: isoDay(now)};
  async function get(path, params) {
    const url = new URL(`https://api.fastforex.io/${path}`);
    for (const [k,v] of Object.entries(params)) url.searchParams.set(k,v);
    const response = await fetcher(url, {headers:{'x-api-key':key},signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error(`FastForex request failed (${response.status})`);
    return response.json();
  }
  const [live,history,hourlyData]=await Promise.all([
    get('fetch-one',{from,to}),
    get('time-series',{from,to,...dates,interval:'P1D'}),
    get('fx/ohlc/time-series',{pair:`${from}${to}`,interval:'PT1H',limit:'96'}).catch(()=>null)
  ]);
  const rate = Number(live?.result?.[to]);
  const raw = history?.results?.[to];
  const points = Object.entries(raw || {}).map(([date, value]) => ({date, rate:Number(value)})).filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.rate > 0).sort((a,b) => a.date.localeCompare(b.date)).slice(-10);
  if (!(rate > 0) || points.length < 2) throw new Error('FastForex returned incomplete market data');
  const hourly=(Array.isArray(hourlyData?.results)?hourlyData.results:[]).map(point=>({dateTime:point.dtm,rate:Number(point.c)})).filter(point=>!Number.isNaN(Date.parse(point.dateTime))&&point.rate>0).sort((a,b)=>a.dateTime.localeCompare(b.dateTime));
  return {from,to,rate,points,hourly,source:'fastforex',updatedAt:live.updated||now.toISOString()};
}
export function suggestSendHour(hourly=[]){
  const days=new Map();
  for(const point of hourly){
    const time=new Date(point.dateTime);
    if(Number.isNaN(time.getTime())||!(point.rate>0))continue;
    const day=isoDay(time);
    if(!weekday(day))continue;
    if(!days.has(day))days.set(day,[]);
    days.get(day).push({hour:time.getUTCHours(),rate:point.rate});
  }
  const scores=new Map();
  for(const points of days.values()){
    if(points.length<18)continue;
    const average=points.reduce((sum,point)=>sum+point.rate,0)/points.length;
    for(const point of points){
      const values=scores.get(point.hour)||[];
      values.push(point.rate/average-1);
      scores.set(point.hour,values);
    }
  }
  const ranked=[...scores].filter(([,values])=>values.length>=2).map(([hour,values])=>({hour,score:values.reduce((sum,value)=>sum+value,0)/values.length,samples:values.length})).sort((a,b)=>b.score-a.score||a.hour-b.hour);
  if(!ranked.length)return {time:'09:00 UTC',basis:'fallback',samples:0,note:'Hourly history was unavailable. 09:00 UTC is a planned review time, not a predicted best hour.'};
  const best=ranked[0];
  return {time:`${String(best.hour).padStart(2,'0')}:00 UTC`,basis:'historical_hourly_pattern',samples:best.samples,note:`This hour ranked highest in ${best.samples} recent hourly observations after adjusting for each day’s average. It does not predict the best hour on a future date.`};
}
export function analyzeMarket(market,amount,deadline,taxAssessment={amount:null,status:'requires_review'},amountBasis='source'){
  if(!(amount>0&&amount<=10000000))throw new Error('Enter an amount from 0.01 to 10,000,000');
  if(!['source','destination'].includes(amountBasis))throw new Error('Invalid amount currency');
  const series=market.points.map(point=>point.rate),first=series[0],last=series.at(-1);
  const changePercent=round((last/first-1)*100,2),low=round(Math.min(...series),6),high=round(Math.max(...series),6);
  const slope=series.length>1?(last-first)/(series.length-1):0;
  const drift=Math.max(-.002,Math.min(.002,slope/market.rate));
  const today=isoDay(new Date());
  const days=7;
  const forecast=Array.from({length:Math.floor(days)+1},(_,index)=>({date:isoDay(Date.parse(`${today}T00:00:00Z`)+index*DAY),rate:round(market.rate*(1+drift*index),6),illustrative:index>0}));
  const hour=suggestSendHour(market.hourly);
  const allOptions=forecast.filter(point=>weekday(point.date)).map(point=>routes.map(route=>{
    const effectiveRate=point.rate*(1-route.spread);
    const sourceAmount=amountBasis==='destination'?round((amount/effectiveRate+route.fixedFee)/(1-route.variableFee)):amount;
    const fee=round(route.fixedFee+sourceAmount*route.variableFee);
    const payout=round(Math.max(0,sourceAmount-fee)*effectiveRate);
    return {route:route.name,date:point.date,reviewTime:hour.time,sendTime:hour.time,rate:round(effectiveRate,6),fee,tax:null,payout,sourceAmount,to:market.to};
  }).sort((a,b)=>amountBasis==='destination'?a.sourceAmount-b.sourceAmount:b.payout-a.payout)[0]);
  const sorted=[...allOptions].sort((a,b)=>amountBasis==='destination'?a.sourceAmount-b.sourceAmount||a.date.localeCompare(b.date):b.payout-a.payout||a.date.localeCompare(b.date));
  const options=sorted.slice(0,5).map((option,index)=>({...option,rank:index+1}));
  const todayOption=allOptions.find(option=>option.date===today),best=options[0];
  const difference=amountBasis==='destination'?round((todayOption?.sourceAmount||best.sourceAmount)-best.sourceAmount):round(best.payout-(todayOption?.payout||best.payout));
  const wait=best.date!==today&&(difference>.01||!todayOption);
  const differenceCurrency=amountBasis==='destination'?market.from:market.to;
  const trend={changePercent,low,high,direction:changePercent>.1?'rising':changePercent<-.1?'falling':'mostly flat',bestDate:best.date,estimatedDifference:difference,differenceCurrency,method:'Capped straight-line projection from ten daily observations; future rates can move differently.'};
  const advantage=amountBasis==='destination'?`about ${difference} less ${market.from} needed`:`about ${difference} more ${market.to} received`;
  return {market,forecast,options,hourInsight:hour,trend,taxAssessment,amountBasis,advice:wait?`The estimate favours ${best.date}${todayOption?`, with ${advantage} than sending today`:''}. Wait only if your deadline allows; future rates can move differently.`:'Today has the strongest estimate in your selected window. Recheck the live rate before sending.',recommendation:wait?'wait':'send_today',disclaimer:'The five options rank dates using illustrative route fees. The displayed send hour comes from a short historical hourly pattern or a default reminder time. It is not a guaranteed best hour. Bank holidays are not assessed. Rates and payouts are not guaranteed; applicable tax has not been assessed. No money moves in this demo.'};
}
