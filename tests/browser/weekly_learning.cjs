const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function exercise(browser){
 process.env.VITE_SUPABASE_URL='';
 const {createServer}=await import('vite');
 const vite=await createServer({server:{host:'127.0.0.1',port:0},envDir:false,logLevel:'error'});
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({timezoneId:'Europe/London',viewport:{width:1366,height:920}});
 const logs=[],external=[];
 const btn=name=>page.locator('main').getByRole('button',{name,exact:typeof name==='string'});
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
 const screen=page.getByRole('region',{name:'Weekly review'});
 const test=()=>screen.getByRole('button',{name:/^Weekly test/}).click();
 const open=async()=>{await btn('Core 500').click();await btn('Weekly review').click();await screen.waitFor()};
 const snap=async name=>{if(process.env.LEARN_PREVIEW)await page.screenshot({path:process.env.LEARN_PREVIEW+name+'.png',fullPage:true})};
 const fits=async label=>{
  for(const width of [320,768,1366]){
   await page.setViewportSize({width,height:860});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' fits '+width);
   if(width===320&&label==='Weekly test')await snap('mobile');
  }
 };
 try{
  page.on('pageerror',e=>logs.push(e.message));
  await page.route('**/*',r=>{
   if(r.request().url().startsWith(url+'/'))return r.continue();
   external.push(r.request().url());return r.abort();
  });
  page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(new Date('2026-12-23T10:15:00Z'));
  await page.goto(url);await page.locator('.shell').waitFor();
  await page.evaluate(()=>{
   const c=window.SalesCore,s=c.newState(),today=c.today();
   Object.assign(s.settings,{intelligenceMode:2,coldCallMode:1,kpiFirstMode:0,reserveAutoActivate:0});
   for(const i of [3,5,6,7,8]){
    const l=c.createLead(s,{id:'company-'+i,company:'Fictional Imports '+i,contact:'Test Buyer '+i,mobile:'0770090012'+i,
     email:'buyer'+i+'@fictional.example',title:'Finance Director',crmClearance:'cleared',crmCheckedAt:today,readiness:1,
     countriesMentioned:'Germany',businessDescription:'Fictional equipment importer.',internationalActivityEvidence:'Imports equipment from Germany.'});
    if(i===8){
     const task=s.tasks.find(t=>t.leadId===l.id);
     task.status='completed';task.completedAt='2026-11-01T10:10:00Z';
     c.log(s,l,'Call','No answer','',0,{taskId:task.id,contactId:l.contacts[0].id,at:task.completedAt});
    }
   }
   if(c.checkInvariants(s).length)throw Error('Invalid fictional setup');
   localStorage.setItem(c.KEY,JSON.stringify(s));
  });
  await page.reload();await btn('Core 500').waitFor();
  const before=await state();
  await open();await fits('Coach');
  await btn('Call times').click();await screen.getByLabel('Call timing by role').waitFor();await fits('Call times');
  await btn('Follow-ups').click();await screen.getByLabel('Group missed calls by').selectOption({label:'First contact’s title'});
  await fits('Follow-ups');
  await btn('Companies').click();await screen.getByText(/Only dated hedging research/).waitFor();await fits('Companies');
  await test();await fits('Weekly test');await snap('start');
  assert.deepEqual(await state(),before,'Reports are read only');
  // Only the trial ID is fixed so the fictional cold companies receive the new question.
  await page.evaluate(()=>{
   const uuid=crypto.randomUUID.bind(crypto);
   crypto.randomUUID=()=>{crypto.randomUUID=uuid;return '52683fa9-2623-4f05-9278-d61cae81aa51'};
  });
  await screen.getByLabel('Question to test').selectOption('flow');
  await page.clock.setFixedTime(new Date('2026-12-23T10:15:04Z'));
  await btn('Start 7-day test').click();await btn('Stop and save results').waitFor();
  await screen.getByText(/In progress · through/).waitFor();
  const started=await state();
  assert.equal(started.meta.weeklyLearning.trial.question,'flow');
  for(const k of ['activities','leads','tasks','suppression','settings'])assert.deepEqual(started[k],before[k]);
  await page.reload();
  const prompt=page.locator('.focus-purpose').getByText(/Which currencies, if any/);
  await prompt.waitFor();await snap('focus');
  await btn(/^No answer N/).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)).activities.some(a=>a.callOutcome==='no_answer'));
  await prompt.waitFor();
  assert.equal((await state()).meta.weeklyLearning.trial.samples.length,0);
  await btn(/^Connected \/ Log/).click();
  const dialog=page.getByRole('dialog',{name:'Log outcome'});
  await dialog.getByPlaceholder('What changed? What did they say?').fill('We make supplier payments in euros.');
  await dialog.getByRole('button',{name:'Save & Next'}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal((await state()).meta.weeklyLearning.trial.samples.length,1);
  await page.reload();
  await page.evaluate(()=>Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
   availability:async()=>'available',create:async()=>({destroy(){},prompt:async()=>JSON.stringify({kind:'payment',quote:'supplier payments in euros',timing:'',amount:''})})
  }})&&true);
  await open();await screen.getByText(/Review evidence · 1 company/).click();
  await screen.locator('details details summary').first().click();
  await btn('Review note with on-device AI').click();
  await screen.getByText(/On-device AI ·/).first().waitFor();
  assert.equal(await screen.locator('q').first().textContent(),'supplier payments in euros');
  await test();await screen.getByText('0 / 1',{exact:true}).waitFor();await snap('results');
  await btn('Stop and save results').click();await screen.getByText('Past tests · 1').click();
  const stopped=await state();
  assert.equal(stopped.meta.weeklyLearning.trial,null);
  assert.equal(stopped.meta.weeklyLearning.history[0].test.companies,1);
  assert.equal(stopped.meta.weeklyLearning.default,null);
  await page.reload();await btn('Core 500').waitFor();assert.equal(await prompt.count(),0);
  assert.deepEqual(logs,[]);assert.deepEqual(external,[]);
  console.log('PASS: Weekly review, narrow screens, read-only reports, optional Focus test, saved call, misses, reload and stop.');
 }catch(e){
  console.error('Browser diagnostics',logs,external,await page.locator('main').innerText().then(t=>t.slice(0,490)).catch(()=>''));
  await snap('failure');throw e;
 }finally{await page.close();await vite.close()}
}
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await exercise(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
module.exports=exercise;
