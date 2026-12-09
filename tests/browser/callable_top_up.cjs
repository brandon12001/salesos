const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 process.env.VITE_SUPABASE_URL='';
 const {createServer}=await import('vite');
 const vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
 await vite.listen();
 let browser;
 try{
  browser=await chromium.launch();
  const page=await browser.newPage({timezoneId:'Europe/London'});
  await page.clock.setFixedTime(new Date('2026-12-09T10:00:00Z'));
  await page.goto('http://127.0.0.1:'+vite.httpServer.address().port);
  await page.evaluate(()=>{
   const core=window.SalesCore,s=core.newState(),day=core.today();
   const add=(company,n,fields)=>core.createLead(s,{company,contact:'Fictional Finance Director',title:'Finance Director',mobile:'07700900'+n,crmClearance:'cleared',crmCheckedAt:day,researchDate:day,researchRationale:'Fictional recurring FX flow',opportunityScore:80,...fields});
   add('Fictional Existing',431,{});
   add('Fictional Ready',432,{leadPool:'reserve'});
   add('Fictional Held',433,{leadPool:'reserve',crmClearance:'hold'});
   localStorage.setItem(core.KEY,JSON.stringify(s));
  });
  await page.reload();
  await page.getByRole('button',{name:'Show navigation'}).click();
  await page.getByRole('button',{name:/^Lead Reserve/}).click();
  await page.getByText('1 / 300 callable cold contacts.',{exact:false}).waitFor();
  await page.getByRole('checkbox',{name:'Keep up to 300 callable cold contacts active'}).check();
  await page.getByRole('button',{name:'Save activation rules'}).click();
  await page.getByText('2 / 300 callable cold contacts.',{exact:false}).waitFor();
  await page.reload();
  const doc=await page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
  assert.equal(doc.leads.find(l=>l.company==='Fictional Ready').leadPool,'active');
  assert.equal(doc.leads.find(l=>l.company==='Fictional Held').leadPool,'reserve');
  assert.equal(doc.activities.filter(a=>a.type==='Reserve'&&a.outcome==='Activated from researched reserve').length,1);
  assert.equal(doc.activities.filter(a=>a.type==='Call'||a.type==='Email').length,0);
  console.log('PASS: opt-in through Lead Reserve, automatic top-up, shortage count, and no duplicate activation after reload.');
 }finally{await browser?.close();await vite.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
