import {countries} from '../public/countries.js';

// A tax rule cannot be inferred reliably from country and amount alone.
// Keep the assessment on the server and never subtract an invented tax from a payout.
export function assessTax({sourceCountry,destinationCountry,purpose}){
  return {
    amount:null,
    status:'requires_review',
    note:`Tax treatment for ${countries.find(c=>c.code===sourceCountry)?.name||sourceCountry} to ${countries.find(c=>c.code===destinationCountry)?.name||destinationCountry} depends on residency, purpose and local rules. Verify it before sending.`,
    purpose:purpose||null
  };
}
