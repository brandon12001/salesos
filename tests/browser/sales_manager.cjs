const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function exercise(browser){
 process.env.VITE_SUPABASE_URL='';
 const {createServer}=await import('vite');
 const vite=await createServer({server:{host:'127.0.0.1',port:0},envDir:false,logLevel:'error'});
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({timezoneId:'Europe/London',viewport:{width:1366,height:768}});
 try{
  const errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   if(route.request().url().startsWith(url+'/'))return route.continue();
   external.push(route.request().url());return route.abort();
  });
  page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2026-12-23T10:15:00Z'));
  await page.addInitScript(()=>Object.defineProperty(window,'LanguageModel',{value:undefined,configurable:true}));
  await page.goto(url);
  await page.locator('.shell').waitFor();
  await page.evaluate(()=>{
   const c=window.SalesCore,s=c.newState(),today=c.today();
   Object.assign(s.settings,{intelligenceMode:2,coldCallMode:1,kpiFirstMode:0,reserveAutoActivate:0});
   function add(company,idx,note){
    const l=c.createLead(s,{company,contact:'Fictional Buyer '+idx,mobile:'0770090012'+idx,crmClearance:'cleared',crmCheckedAt:today,readiness:1});
    if(note){
     s.tasks=s.tasks.filter(t=>t.leadId!==l.id);
     c.log(s,l,'Call','Meaningful conversation',note,0,{contactId:l.contacts[0].id,at:'2026-12-15T10:00:00Z'});
    }
    return l;
   }
   add('Fictional Cold Ltd',1);
   const p=add('Fictional Importers Ltd',2,'First payment delayed. Verify account activation.');
   p.leadPool='reserve';
   const b=add('Fictional Components Ltd',3,'Asked for a quote on €500k in February.');
   c.scheduleCallback(s,b,'2027-01-15','10:30','Check buyer timing',b.contacts[0].id);
   b.crmCheckedAt='2026-11-01';
   add('Fictional Fabrics Ltd',4,'Please remove me.');
   localStorage.setItem(c.KEY,JSON.stringify(s));
  });
  await page.reload();
  const state=()=>page.evaluate(()=>localStorage.getItem(window.SalesCore.KEY));
  const strip=page.locator('.sm-strip');
  await strip.waitFor();
  const before=await state();
  assert.match(await strip.innerText(),/Sales Manager · 3/);
  await page.getByRole('button',{name:/^No answer/}).waitFor();
  if(process.env.MANAGER_PREVIEW)await page.screenshot({path:process.env.MANAGER_PREVIEW+'focus.png'});
  await strip.click();
  const manager=page.getByRole('region',{name:'Opportunity recovery'});
  await manager.waitFor();
  assert.equal(await manager.locator('article').count(),3);
  assert.equal(await manager.getByRole('button',{name:/copy|log call|send/i}).count(),0);
  const first=manager.locator('article').first();
  await first.getByText('Fictional Fabrics Ltd',{exact:true}).waitFor();
  if(process.env.MANAGER_PREVIEW)await page.screenshot({path:process.env.MANAGER_PREVIEW+'manager.png'});
  await manager.getByLabel('Review type').selectOption('blocked');
  assert.equal(await manager.locator('article').count(),2);
  await manager.getByLabel('Find a review').fill('Importers');
  await manager.getByRole('button',{name:'Show evidence'}).click();
  await manager.getByText(/First payment delayed/).waitFor();
  assert.equal(await manager.getByRole('button',{name:'Review next step'}).count(),0);
  await manager.locator('summary').click();
  await manager.getByLabel('Buyer note').fill('Asked for a quote on €500k in February.');
  await manager.getByText(/Note check · Check the pricing window/).waitFor();
  assert.equal(await page.getByText('Review note with on-device AI').count(),0);
  for(const width of [320,390,768,1366]){
   await page.setViewportSize({width,height:800});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'fit at '+width);
   if(width===390&&process.env.MANAGER_PREVIEW)await page.screenshot({path:process.env.MANAGER_PREVIEW+'mobile.png'});
  }
  await manager.getByRole('button',{name:'All opportunities'}).click();
  await page.getByRole('heading',{name:'Opportunities',exact:true}).waitFor();
  await page.evaluate(()=>{
   window.aiCalls=0;
   Object.defineProperty(window,'LanguageModel',{value:{
    availability:async()=>'available',
    create:async()=>({prompt:async()=>{window.aiCalls++;return JSON.stringify({kind:'pricing',quote:'Asked for a quote',amount:'€500k',timing:'February'})},destroy(){}})
   },configurable:true});
  });
  const check=page.getByRole('button',{name:'Review note with on-device AI'});
  await page.getByRole('button',{name:'Sales Manager',exact:true}).click();
  await manager.getByLabel('Find a review').fill('Components');
  await manager.getByRole('button',{name:'Show evidence'}).click();
  await check.waitFor();
  assert.equal(await page.evaluate(()=>window.aiCalls),0);
  await check.click();
  await manager.getByText('In your note · €500k · February').waitFor();
  assert.equal(await state(),before,'opening reviews and analysing a note cannot change saved state');
  await page.getByRole('button',{name:'Back to Focus'}).click();
  await page.getByRole('button',{name:/^Connected \/ Log/}).click();
  const dialog=page.getByRole('dialog',{name:'Log outcome'});
  const notes=dialog.getByLabel('Call notes (optional)');
  await notes.fill('Asked for a quote on €500k in February.');
  await check.click();
  await dialog.getByText('In your note · €500k · February').waitFor();
  await notes.fill('Please remove me.');
  assert.equal(await dialog.getByText(/In your note/).count(),0);
  await dialog.getByText(/Possible contact restriction/).waitFor();
  await notes.fill('Please remove me. Asked for a quote on €500k in February.');
  await check.click();
  await dialog.getByText(/Check both before proceeding/).waitFor();
  await dialog.getByText(/Possible contact restriction/).waitFor();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await state(),before);
  await page.evaluate(()=>{
   const c=window.SalesCore,s=JSON.parse(localStorage.getItem(c.KEY));
   const lead=s.leads.find(l=>l.company==='Fictional Cold Ltd');
   c.log(s,lead,'Note','Saved note','Call back in February.',0,{contactId:lead.contacts[0].id,at:'2026-12-22T10:00:00Z'});
   localStorage.setItem(c.KEY,JSON.stringify(s));
  });
  await page.reload();
  await strip.getByText(/Before calling · Check the buyer/).waitFor();
  await strip.click();
  await manager.locator('article').first().getByText('Fictional Cold Ltd',{exact:true}).waitFor();
  assert.equal(await manager.locator('article').count(),4);
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  console.log('PASS: read-only Sales Manager, blocked and reserve review, small screens, note feedback, optional simulated model, edit reset and no external requests.');
 }finally{await page.close();await vite.close()}
}
module.exports=exercise;
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await exercise(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
