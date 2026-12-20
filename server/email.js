export async function sendEmail({to, subject, message, html, key, from, fetcher=fetch}) {
  if (!key || !from) return {status:'mock',note:'Email was not sent. Add and verify SendGrid credentials to enable delivery.'};
  const response = await fetcher('https://api.sendgrid.com/v3/mail/send',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({personalizations:[{to:[{email:to}],subject}],from:{email:from,name:'PayUnion'},content:[{type:'text/plain',value:message},...(html?[{type:'text/html',value:html}]:[])]}),signal:AbortSignal.timeout(10000)});
  if (response.status !== 202) throw new Error(`SendGrid rejected email (${response.status})`);
  return {status:'accepted',note:'SendGrid accepted the message for delivery.'};
}
