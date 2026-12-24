const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function exercise(browser){
 process.env.VITE_SUPABASE_URL='';
 const {createServer}=await import('vite');
 const vite=await createServer({server:{host:'127.0.0.1',port:0},envDir:false,logLevel:'error'});
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({timezoneId:'Europe/London',permissions:['clipboard-read','clipboard-write'],viewport:{width:1366,height:920}});
 const errors=[],external=[];
 const button=(name)=>page.locator('main').getByRole('button',{name,exact:true});
 const snap=async name=>{if(process.env.CORE_PREVIEW)await page.screenshot({path:process.env.CORE_PREVIEW+name+'.png'})};
 const state=()=>page.evaluate(()=>localStorage.getItem(window.SalesCore.KEY));
 try{
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',r=>{
   if(r.request().url().startsWith(url+'/'))return r.continue();
   external.push(r.request().url());return r.abort();
  });
  page.setDefaultTimeout(12000);
  await page.clock.setFixedTime(new Date('2026-12-23T10:15:00Z'));
  await page.goto(url);
  await page.locator('.shell').waitFor();
  await page.evaluate(()=>{
   const c=window.SalesCore,s=c.newState(),today=c.today();
   Object.assign(s.settings,{intelligenceMode:2,coldCallMode:1,kpiFirstMode:0,reserveAutoActivate:0});
   function add(company,i,extra={}){
    return c.createLead(s,{company,contact:'Fictional Buyer '+i,mobile:'0770090012'+i,email:'test'+i+'@fictional.example',title:'Finance Director',
     crmClearance:'cleared',crmCheckedAt:today,readiness:1,countriesMentioned:'Germany',businessDescription:'Test equipment importer based in the UK.',
     internationalActivityEvidence:'The company imports equipment from Germany.',descriptionSources:'https://fictional.example/trade',...extra});
   }
   add('Fictional Discovery',0,{internationalActivityEvidence:'No evidence found.',opportunityScore:99});
   const first=add('Fictional Components',1,{currenciesConfirmed:'EUR; GBP',linkedin:'https://www.linkedin.com/in/fictional-contact/',fx:{provider:'Example Bank',paymentTiming:'Monthly',flows:[{pair:'EUR/GBP',period:'monthly',confidence:'confirmed',amount:150000,currency:'EUR',direction:'buy'}]}});
   const next=add('Fictional Imports',2);
   const previous=c.addTask(s,next,'email','Previous email',today,{contactId:next.contacts[0].id});previous.status='completed';
   c.log(s,next,'Task','Email sent (manually confirmed)','',0,{taskId:previous.id,at:'2026-12-21T11:00:00Z'});
   add('Fictional Group',3,{crmClearance:'hold',leadPool:'reserve'});
   const caution=add('Fictional Textiles',4);
   c.log(s,caution,'Call','Meaningful conversation','Asked for a callback in February.',0,{contactId:caution.contacts[0].id,at:'2026-12-15T11:00:00Z'});
   add('Fictional Capital',5,{crmCheckedAt:'2026-11-12'});
   c.log(s,first,'Note','Saved note','The director passed me to treasury for the next review.',0,{at:'2026-12-17T11:00:00Z'});
   // A referral pauses a cold introduction. Keep the explicitly agreed call available.
   const person=first.contacts[0];
   c.addTask(s,first,'call','Agreed treasury handover',today,{origin:'commitment',isCommitment:true,contactId:person.id,methodId:c.anyPhone(person).id});
   if(c.checkInvariants(s).length)throw Error('Check fictional data');
   localStorage.setItem(c.KEY,JSON.stringify(s));
  });
  await page.reload();await button('Core 500').waitFor();
  const saved=await state();
  await button('Core 500').click();
  const scope=page.getByRole('combobox',{name:'Company group'});
  const detail=page.getByRole('article',{name:'Company intelligence'});
  await scope.waitFor();
  assert.equal(await page.locator('.cb-metrics strong').allTextContents().then(v=>v.join(',')),'4,1,0,1');
  await snap('plan');
  await page.getByLabel('Search companies').fill('components');
  await detail.getByText('Fictional Components',{exact:true}).waitFor();
  await detail.getByRole('region',{name:'Sales coach'}).waitFor();
  await button('Copy internal handover').click();
  await detail.getByText('Copied for this record').waitFor();
  assert.doesNotMatch(await page.evaluate(()=>navigator.clipboard.readText()),/Fictional|07700|fictional\.example|150000/);
  await button('Database intelligence').click();
  await page.getByRole('heading',{name:'Daily research · Whole book'}).waitFor();
  await page.locator('.dr-filters button').filter({hasText:'Needs fresh evidence'}).click();
  await page.getByLabel('Search daily research').fill('Fictional Components');
  assert.equal(await page.locator('.dr-results button').count(),1);
  await page.locator('.dr-results button').click();
  await detail.getByRole('heading',{name:'Fictional Components'}).waitFor();
  await detail.getByText('FX authority unconfirmed').first().waitFor();
  await button('Database intelligence').click();
  await snap('data');
  await page.locator('.cb-data button').filter({hasText:'LinkedIn profile'}).click();
  assert.equal(await page.locator('.cb-choices button').count(),3);
  await button('Compare names').click();
  const names=page.getByLabel('Company names',{exact:true});
  await names.fill('Fictional Components\nFictional Components\nFictional Components Limited\nMissing Sample');
  await page.getByText('3 distinct names · 1 repeated').waitFor();
  await page.getByText('No candidate',{exact:true}).waitFor();
  await page.getByText('Check name',{exact:true}).waitFor();
  await page.getByText('Same name',{exact:true}).waitFor();
  await names.fill('Example\tcontact@fictional.example');
  await page.getByRole('alert').filter({hasText:'one company name'}).waitFor();
  await button('Conversion').click();
  await button('Compare names').click();assert.equal(await names.inputValue(),'');
  await button('Conversion').click();
  await page.getByRole('heading',{name:/Industry conversion/}).waitFor();
  await snap('conversion');
  for(const view of ['Conversion','Database intelligence','Weekly plan']){
   await button(view).click();
   for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:850});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),view+' fits at '+width);
    if(width===390&&view==='Weekly plan')await snap('mobile');
   }
  }
  await scope.selectOption('all');
  await page.getByLabel('Search companies').fill('Group');
  await detail.getByText(/Ownership on hold/).first().waitFor();
  assert.equal(await button('Evidence & clearance').count(),0);
  await scope.selectOption('recover');
  await button('Review evidence').click();
  await page.getByRole('region',{name:'Opportunity recovery'}).waitFor();
  await button('Back to Focus').click();
  await page.evaluate(()=>{
   Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
    availability:async()=>'available',
    create:async()=>({destroy(){},prompt:async()=>JSON.stringify({kind:'referral',quote:'passed me to treasury',timing:'',amount:''})})
   }});
  });
  await button('Core 500').click();
  await button('Start Core Focus').click();
  await button('End Core Focus').waitFor();
  await page.locator('.focus-card').getByText(/Fictional Components/).first().waitFor();
  const focused=(await page.locator('.focus-card').getAttribute('data-task-id'));
  assert.equal(JSON.parse(saved).tasks.find(t=>t.id===focused).title,'Agreed treasury handover');
  assert.ok(await page.locator('.os-pauses button').filter({hasText:'Fictional Components'}).count(),'earlier routine call stays on hold');
  await snap('focus');
  await page.locator('summary').filter({hasText:/Sales coach ·/}).click();
  await page.locator('.book-coach summary').click();
  await button('Review note with on-device AI').click();
  await page.locator('.book-coach').getByText(/Coach · Verify internally/).waitFor();
  assert.equal(await state(),saved,'viewing, filtering, copying and starting a session must not write to the workspace');
  await page.getByRole('button',{name:/^No answer/}).click();
  await page.locator('.focus-card').getByText(/Fictional Imports/).first().waitFor();
  await button('Weekly plan').click();
  assert.equal(await page.locator('.cb-metrics strong').nth(1).textContent(),'2');
  await button('Start Core Focus').click();await button('End Core Focus').click();
  assert.equal(await button('End Core Focus').count(),0);
  await page.evaluate(()=>{
   const c=window.SalesCore,s=JSON.parse(localStorage.getItem(c.KEY));
   s.settings.intelligenceMode=1;
   const weak=s.leads.find(l=>l.company==='Fictional Discovery');
   c.scheduleCallback(s,weak,c.today(),'10:00','Confirmed callback',weak.contacts[0].id);
   localStorage.setItem(c.KEY,JSON.stringify(s));
  });
  await page.reload();await button('Core 500').click();await button('Start Core Focus').click();
  await page.locator('.focus-card').getByText(/Fictional Discovery/).first().waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: Core 500 company filters, review, internal clipboard, mobile, conversions, Core Focus, explicit outcomes, due priority outside book and no network.');
 }catch(e){await snap('failure');if(errors.length)console.error(errors);throw e}
 finally{await page.close();await vite.close()}
}
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await exercise(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
module.exports=exercise;
