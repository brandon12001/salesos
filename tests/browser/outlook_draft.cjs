const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function exercise(page,url){
  await page.goto(url);
  await page.evaluate(()=>{
    const core=window.SalesCore,s=core.newState();
    Object.assign(s.settings,{intelligenceMode:2,kpiFirstMode:0,coldCallMode:0,reserveAutoActivate:0});
    s.meta.outlookEmail={version:1,bcc:'archive+qa@fictional.example'};
    for(const [name,first,num] of [['Fictional North','Maya',321],['Fictional South','Jamie',322]]){
      core.createLead(s,{company:name,contact:first+' Test',title:'Finance Director',email:first.toLowerCase()+'@fictional.example',mobile:'07700900'+num,sector:'Recruitment',crmClearance:'cleared',crmCheckedAt:core.today()});
    }
    localStorage.setItem(core.KEY,JSON.stringify(s));
  });
  await page.reload();
  const card=page.getByRole('region',{name:'Call outcomes'}),offer=page.getByRole('region',{name:'Email after no answer'});
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
  const first=await card.getAttribute('data-task-id'),initial=await read();
  const person=t=>{const task=initial.tasks.find(v=>v.id===t);return initial.leads.find(l=>l.id===task.leadId).contacts[0]};
  const mailbox=c=>c.methods.find(m=>m.kind==='email').value;
  const prepared=page.getByRole('region',{name:'Prepared call email'}),preparedLink=prepared.getByRole('link',{name:'Open in Outlook'});
  await preparedLink.waitFor();assert.equal(decodeURIComponent(new URL(await preparedLink.getAttribute('href')).pathname),mailbox(person(first)));
  const preparedBody=new URL(await preparedLink.getAttribute('href')).searchParams.get('body');
  assert.ok(preparedBody.endsWith('\r\n\r\nKind regards,'));assert.doesNotMatch(preparedBody,/just tried|Best regards/);
  await preparedLink.evaluate(el=>el.addEventListener('click',event=>event.preventDefault(),{once:true}));
  await preparedLink.click();assert.deepEqual(await read(),initial,'opening a prepared email never records a call or send');
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await card.getByRole('button',{name:/^No answer/i}).click();
  const link=offer.getByRole('link',{name:'Open in Outlook'});await link.waitFor();
  assert.ok(await link.evaluate(el=>{const rect=el.getBoundingClientRect();return rect.top>=0&&rect.bottom<=window.innerHeight}),'suggestion is visible after reading a long card');
  const parsed=()=>link.getAttribute('href').then(href=>new URL(href));
  assert.equal(decodeURIComponent((await parsed()).pathname),mailbox(person(first)));
  const second=await card.getAttribute('data-task-id');assert.notEqual(first,second);
  assert.equal(decodeURIComponent(new URL(await preparedLink.getAttribute('href')).pathname),mailbox(person(second)),'upcoming call and previous missed-call drafts keep separate recipients');
  const saved=await read();assert.equal(saved.activities.filter(a=>a.type==='Call').length,initial.activities.filter(a=>a.type==='Call').length+1);
  assert.equal((await parsed()).searchParams.get('bcc'),'archive+qa@fictional.example');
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
  console.log('PASS: ready pre-call email, signature-free close, immediate missed-call draft, exact recipients across queue advance, Bcc, preview edits, reload, dismissal, keyboard and manual confirmation.');
}
module.exports=exercise;
if(require.main===module)(async()=>{
  process.env.VITE_SUPABASE_URL='';
  const {createServer}=await import('vite'),vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});await vite.listen();
  const browser=await chromium.launch();
  try{await exercise(await browser.newPage(),'http://127.0.0.1:'+vite.httpServer.address().port)}finally{await browser.close();await vite.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
