const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function exercise(page,url){
  await page.goto(url);
  await page.evaluate(()=>{
    const core=window.SalesCore,s=core.newState();
    Object.assign(s.settings,{intelligenceMode:2,kpiFirstMode:0,coldCallMode:0,reserveAutoActivate:0});
    s.meta.outlookEmail={version:1,bcc:'archive+qa@fictional.example',companies:{}};
    const evidence=parts=>{let hash=2166136261;for(const char of JSON.stringify(parts))hash=Math.imul(hash^char.charCodeAt(0),16777619);return(hash>>>0).toString(16)};
    for(const [name,first,num] of [['Fictional North','Maya',321],['Fictional South','Jamie',322]]){
      const l=core.createLead(s,{company:name,contact:first+' Test',title:'Finance Director',email:first.toLowerCase()+'@fictional.example',mobile:'07700900'+num,sector:'Recruitment',crmClearance:'cleared',crmCheckedAt:core.today()});
      s.meta.outlookEmail.companies[l.id]={evidence:evidence([l.company,l.businessDescription||'',l.sector||'',l.standardisedIndustry||'']),subject:'FX quote for '+name,body:'A comparison for '+name+' overseas placements.',missedCallBody:'I just tried to call you about '+name+' overseas placements. Would you be interested in an FX quote?'};
    }
    localStorage.setItem(core.KEY,JSON.stringify(s));
  });
  await page.reload();
  const card=page.getByRole('region',{name:'Call outcomes'}),offer=page.getByRole('region',{name:'Email after no answer'});
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
  const first=await card.getAttribute('data-task-id'),initial=await read();
  const person=t=>{const task=initial.tasks.find(v=>v.id===t);return initial.leads.find(l=>l.id===task.leadId).contacts[0]};
  const mailbox=c=>c.methods.find(m=>m.kind==='email').value;
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await card.getByRole('button',{name:/^No answer/i}).click();
  const link=offer.getByRole('link',{name:'Open in Outlook'});await link.waitFor();
  assert.ok(await link.evaluate(el=>{const rect=el.getBoundingClientRect();return rect.top>=0&&rect.bottom<=window.innerHeight}),'suggestion is visible after reading a long card');
  const parsed=()=>link.getAttribute('href').then(href=>new URL(href));
  assert.equal(decodeURIComponent((await parsed()).pathname),mailbox(person(first)));
  const second=await card.getAttribute('data-task-id');assert.notEqual(first,second);
  const saved=await read();assert.equal(saved.activities.filter(a=>a.type==='Call').length,initial.activities.filter(a=>a.type==='Call').length+1);
  assert.equal((await parsed()).searchParams.get('bcc'),'archive+qa@fictional.example');
  const firstCompany=initial.leads.find(l=>l.contacts.some(c=>c.id===person(first).id)).company;
  assert.match((await parsed()).searchParams.get('body'),new RegExp('I just tried to call you about '+firstCompany));
  assert.ok((await parsed()).searchParams.get('body').endsWith('\r\n\r\nKind regards,'),'message leaves the sender signature to Outlook');
  await offer.getByText('Review or edit draft').click();await offer.getByLabel('Subject',{exact:true}).fill('Fictional R&D + FX');
  assert.equal((await parsed()).searchParams.get('subject'),'Fictional R&D + FX');
  // Intercept only the native handoff; no mailbox is involved in this suite.
  await link.evaluate(el=>el.addEventListener('click',event=>event.preventDefault(),{once:true}));
  await link.click();assert.deepEqual(await read(),saved);
  await page.reload();await link.waitFor();
  assert.equal(decodeURIComponent((await parsed()).pathname),mailbox(person(first)));
  await offer.getByRole('button',{name:'Dismiss'}).click();assert.deepEqual(await read(),saved);
  await page.keyboard.press('n');await link.waitFor();
  assert.equal(decodeURIComponent((await parsed()).pathname),mailbox(person(second)));
  await offer.getByRole('button',{name:'I sent it'}).click();await offer.waitFor({state:'hidden'});
  const final=await read(),sends=final.activities.filter(a=>a.sourceCallId);
  assert.equal(sends.length,1);assert.equal(sends[0].emailRecipient,mailbox(person(second)));
  await page.reload();assert.equal(await offer.count(),0);
  await page.evaluate(({s,contactId})=>{
    const l=s.leads.find(l=>l.contacts.some(c=>c.id===contactId));
    s.meta.outlookEmail.contacts={[contactId]:{leadId:l.id,hold:true,holdReason:'Contact email needs verification'}};
    localStorage.setItem(window.SalesCore.KEY,JSON.stringify(s));
  },{s:initial,contactId:person(first).id});
  await page.reload();await card.getByRole('button',{name:/^No answer/i}).click();
  const hold=page.getByRole('region',{name:'Outlook email on hold'});await hold.waitFor();
  assert.match(await hold.innerText(),/Contact email needs verification/);assert.match(await hold.innerText(),new RegExp(person(first).name));
  assert.equal(await page.getByRole('link',{name:'Open in Outlook'}).count(),0);
  const heldState=await read();await hold.getByRole('button',{name:'Dismiss'}).click();assert.deepEqual(await read(),heldState);
  console.log('PASS: immediate bespoke missed-call draft, exact recipient across queue advance, Bcc, Outlook signature ownership, preview edits, reload, dismissal, keyboard, manual confirmation and visible cold-contact hold.');
}
module.exports=exercise;
if(require.main===module)(async()=>{
  process.env.VITE_SUPABASE_URL='';
  const {createServer}=await import('vite'),vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});await vite.listen();
  const browser=await chromium.launch();
  try{await exercise(await browser.newPage(),'http://127.0.0.1:'+vite.httpServer.address().port)}finally{await browser.close();await vite.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
