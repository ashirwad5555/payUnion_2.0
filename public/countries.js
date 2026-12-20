export const countries=[
  {code:'US',name:'United States',currency:'USD'},
  {code:'IN',name:'India',currency:'INR'},
  {code:'GB',name:'United Kingdom',currency:'GBP'},
  {code:'AE',name:'United Arab Emirates',currency:'AED'},
  {code:'DE',name:'Germany',currency:'EUR'},
  {code:'FR',name:'France',currency:'EUR'},
  {code:'NL',name:'Netherlands',currency:'EUR'},
  {code:'CA',name:'Canada',currency:'CAD'},
  {code:'AU',name:'Australia',currency:'AUD'},
  {code:'SG',name:'Singapore',currency:'SGD'},
  {code:'JP',name:'Japan',currency:'JPY'}
];
export const currencyForCountry=code=>countries.find(country=>country.code===code)?.currency||null;
export const countryForCurrency=currency=>{const matches=countries.filter(country=>country.currency===currency);return matches.length===1?matches[0].code:null};
