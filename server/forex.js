const DAY = 86400000;
export const isoDay = value => new Date(value).toISOString().slice(0, 10);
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
  return {from, to, rate: points.at(-1).rate, points, source: 'mock', updatedAt: now.toISOString()};
}
export async function fastForexMarket(from, to, key, fetcher = fetch, now = new Date()) {
  const dates = {start: isoDay(now.getTime() - 10*DAY), end: isoDay(now)};
  async function get(path, params) {
    const url = new URL(`https://api.fastforex.io/${path}`);
    for (const [k,v] of Object.entries({...params, api_key: key})) url.searchParams.set(k,v);
    const response = await fetcher(url, {signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error(`FastForex request failed (${response.status})`);
    return response.json();
  }
  const [live, history] = await Promise.all([
    get('fetch-one', {from, to}),
    get('time-series', {from, to, ...dates, interval:'P1D'})
  ]);
  const rate = Number(live?.result?.[to]);
  const raw = history?.results?.[to];
  const points = Object.entries(raw || {}).map(([date, value]) => ({date, rate:Number(value)})).filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.rate > 0).sort((a,b) => a.date.localeCompare(b.date)).slice(-10);
  if (!(rate > 0) || points.length < 2) throw new Error('FastForex returned incomplete market data');
  return {from, to, rate, points, source:'fastforex', updatedAt:live.updated || now.toISOString()};
}
export function analyzeMarket(market, amount, deadline, taxPercent = 0) {
  if (!(Number(taxPercent) >= 0 && Number(taxPercent) <= 30)) throw new Error('Enter an estimated tax percentage from 0 to 30');
  if (!(amount > 0 && amount <= 10000000)) throw new Error('Enter an amount from 0.01 to 10,000,000');
  const series = market.points.map(p => p.rate);
  const n = series.length, slope = n > 1 ? (series.at(-1)-series[0])/(n-1) : 0;
  const drift = Math.max(-0.002, Math.min(0.002, slope/market.rate));
  const today = isoDay(new Date());
  const days = Math.max(0, Math.min(7, Number.isFinite(Number(deadline)) ? Number(deadline) : 7));
  const forecast = Array.from({length:Math.floor(days)+1}, (_, i) => ({date:isoDay(Date.parse(`${today}T00:00:00Z`)+i*DAY), rate:round(market.rate*(1+drift*i),6), illustrative:i>0}));
  const options = routes.map(route => {
    const candidates = forecast.map(point => {
      const fee = round(route.fixedFee + amount*route.variableFee);
      const tax = round(amount * Number(taxPercent) / 100);
      const effectiveRate = point.rate*(1-route.spread);
      return {route:route.name, date:point.date, rate:round(effectiveRate,6), fee, tax, payout:round(Math.max(0,amount-fee-tax)*effectiveRate), sourceAmount:amount};
    });
    return candidates.sort((a,b)=>b.payout-a.payout)[0];
  }).sort((a,b)=>b.payout-a.payout).map((option,index)=>({...option,rank:index+1}));
  const best = options[0];
  const todayBest = options.map(o => {
    const route = routes.find(r=>r.name===o.route);
    return round(Math.max(0,amount-(route.fixedFee+amount*route.variableFee)-amount*Number(taxPercent)/100)*market.rate*(1-route.spread));
  }).sort((a,b)=>b-a)[0];
  const wait = best.date !== today && best.payout > todayBest + 0.01;
  return {market, forecast, options, advice:wait ? `Consider waiting until ${best.date}. The recent trend suggests a higher estimated payout, but future rates are uncertain.` : 'Today is a reasonable time based on the recent trend. Future rates are uncertain.', recommendation:wait?'wait':'send_today', disclaimer:'Forecasts and route fees are illustrative estimates, not guaranteed quotes. Tax is based only on the percentage you entered; legal tax treatment has not been verified. No money moves in this demo.'};
}
