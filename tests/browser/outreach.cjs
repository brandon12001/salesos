const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function exercise(browser){
 process.env.VITE_SUPABASE_URL='';
 const {createServer}=await import('vite');
 // Only this test server injects a fictional research feed, with no cloud connection.
 const fixture={name:'fictional-source',enforce:'pre',load(id){
  if(!id.endsWith('/src/components/DailyResearch.tsx'))return;
  const code=require('node:fs').readFileSync(id,'utf8');
  const original="const empty:Feed={rows:new Map(),status:'local'};";
  assert.ok(code.includes(original));
  return code.replace(original,"const empty:Feed={rows:new Map(JSON.parse(localStorage.getItem('fictional-feed')||'[]')),status:'ready'};");
 }};
 const vite=await createServer({server:{host:'127.0.0.1',port:0},envDir:false,logLevel:'error',plugins:[fixture]});
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({timezoneId:'Europe/London',viewport:{width:1366,height:850}});
 const errors=[],external=[];
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
 try{
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   if(r.request().url().startsWith(url+'/'))return r.continue();
   external.push(r.request().url());return r.abort();
  });
  page.setDefaultTimeout(20000);
  await page.clock.setFixedTime(new Date('2026-12-23T10:15:00Z'));
  await page.goto(url);
  await page.locator('.shell').waitFor();
  await page.evaluate(()=>{
   const c=window.SalesCore,s=c.newState();
   Object.assign(s.settings,{intelligenceMode:2,coldCallMode:1,kpiFirstMode:0,reserveAutoActivate:0,callableTopUp:0});
   function add(company,contact,i){
    return c.createLead(s,{company,contact,title:'Finance Director',mobile:'0770090012'+i,email:'test'+i+'@fictional.example',crmClearance:'cleared',crmCheckedAt:c.today(),readiness:1});
   }
   const l=add('Fictional Held','Fictional Finn',2);
   add('Fictional Eligible','Fictional Ellie',3);
   const row={lead_id:l.id,company:l.company,company_number:l.companyNumber||'',checked_on:c.today(),people_checked_on:c.today(),
    items:[{kind:'role',review:true,contactId:l.contacts[0].id,fact:'Role requires review.',url:'https://fictional.example/team',date:c.today()}]};
   localStorage.setItem(c.KEY,JSON.stringify(s));
   localStorage.setItem('fictional-feed',JSON.stringify([[l.id,row]]));
  });
  await page.reload();
  await page.locator('.focus-card').filter({hasText:'Fictional Eligible'}).waitFor();
  assert.doesNotMatch(await page.locator('.focus-call-dock').innerText(),/Fictional Finn|900122/);
  const summary=page.locator('.os-pauses summary');
  assert.match(await summary.innerText(),/^1 outreach/);
  const before=await state();
  await summary.click();
  await page.locator('.os-pauses button').filter({hasText:'Fictional Held'}).click();
  const panel=page.locator('.os-contact:visible');
  const flag=panel.locator('.os-flag');
  await flag.getByText('Review this flag',{exact:true}).click();
  const clear=flag.getByText('Verified · clear this flag for 30 days',{exact:true});
  assert.ok(await clear.isDisabled());
  await flag.locator('textarea').fill('Buyer verified role by phone on 23 December.');
  assert.deepEqual(await state(),before);
  await clear.click();
  await flag.getByText(/Verified · Fictional Finn/).waitFor();
  const after=await state();
  assert.equal(after.meta.outreachReviews.checks[0].action,'verified');
  assert.deepEqual(after.tasks,before.tasks);
  assert.deepEqual(after.activities,before.activities);
  assert.deepEqual(after.leads,before.leads);
  await panel.locator('summary').click();
  await panel.getByText('I confirmed FX responsibility',{exact:true}).click();
  await panel.locator('.os-person textarea').fill('Buyer confirmed that they approve FX purchases.');
  await panel.getByText('I confirmed FX responsibility',{exact:true}).click();
  await panel.getByText('FX decision-maker on file',{exact:true}).waitFor();
  assert.equal((await state()).leads.find(l=>l.company==='Fictional Held').contacts[0].roleStatus,'decision_maker');
  await page.reload();
  await page.locator('.focus-card').waitFor();
  assert.equal(await summary.count(),0);
  await page.evaluate(()=>{
   const rows=JSON.parse(localStorage.getItem('fictional-feed'));
   rows[0][1].items[0].fact='New information about a change of role.';
   localStorage.setItem('fictional-feed',JSON.stringify(rows));
  });
  await page.reload();
  await summary.waitFor();
  assert.match(await page.locator('.focus-card').innerText(),/Fictional Eligible/);
  assert.deepEqual((await state()).activities,before.activities);
  // The only other call is paused. The last completed call is still reachable.
  await page.getByRole('button',{name:/^Connected \/ Log/}).click();
  const dialog=page.getByRole('dialog',{name:'Log outcome'});
  await dialog.getByLabel('Call notes (optional)',{exact:true}).fill('Fictional buyer discussed payments');
  await dialog.getByRole('button',{name:'Save & Stay',exact:true}).click();
  const notes=page.getByLabel('Saved call notes',{exact:true});
  await notes.waitFor();
  const logged=await state();
  await page.getByRole('button',{name:'Return to current recommended task',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:/^Connected \/ Log/}).count(),0);
  await page.getByRole('button',{name:'Previous task',exact:true}).click();
  await notes.waitFor();
  assert.equal(await notes.inputValue(),'Fictional buyer discussed payments');
  assert.deepEqual(await state(),logged);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: scoped research pause, evidence review, FX authority, unchanged outcomes and renewed hold on changed source.');
 }finally{await page.close();await vite.close()}
}
(async()=>{const browser=await chromium.launch();try{await exercise(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
