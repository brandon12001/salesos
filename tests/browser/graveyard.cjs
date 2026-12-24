const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function run(browser){
 const {createServer}=await import('vite');
 const vite=await createServer({server:{host:'127.0.0.1',port:0},envDir:false,logLevel:'error'});
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({viewport:{width:1272,height:780},timezoneId:'Europe/London'});
 const errors=[],unexpected=[];
 const button=(name)=>page.getByRole('button',{name,exact:typeof name==='string'});
 const view=async name=>{await button('Show navigation').click();await page.locator('aside').getByRole('button',{name,exact:true}).click()};
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
 try{
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.route('**/*',r=>{if(r.request().url().startsWith(url+'/'))return r.continue();unexpected.push(r.request().url());return r.abort()});
  await page.goto(url);await page.locator('.shell').waitFor();
  await page.evaluate(()=>{
   const c=window.SalesCore,s=c.newState();
   Object.assign(s.settings,{intelligenceMode:1,coldCallMode:1,kpiFirstMode:0,reserveAutoActivate:0});
   for(const n of [1,2,3])c.createLead(s,{company:'Fictional Importer '+n,contact:'Buyer '+n,notes:'Test history '+n,mobile:'0770090012'+n,title:'CEO',crmClearance:'cleared',crmCheckedAt:c.today(),readiness:1});
   localStorage.setItem(c.KEY,JSON.stringify(s));
  });
  await page.reload();await view('Salesforce & Graveyard');
  const original=await state();
  const make=n=>'00Q'+String(n).padStart(15,'0')+'\tFictional Importer '+n+'\tBuyer '+n+'\tProspect';
  const apply=async ns=>{
   await button('Paste My Leads').click();
   await page.getByRole('spinbutton').fill(String(ns.length));
   await page.locator('textarea').fill(['Lead ID\tCompany\tName\tLead Status',...ns.map(make)].join('\n'));
   await button('Preview changes').click();await button('Apply to SalesOS').click();
  };
  // Salesforce copies IDs inside links. An inert clipboard table must work even
  // when the plain text contains no IDs and includes a misleading image.
  await button('Paste My Leads').click();
  await page.getByRole('spinbutton').fill('3');
  await page.locator('textarea').evaluate(input=>{
   const data=new DataTransfer();
   data.setData('text/html','<table><tr><th>Sort by: Company Sorted: None</th><th>Name</th><th>Lead Status</th></tr>'+
    [1,2,3].map(i=>'<tr><td><a href="/lightning/r/00Q'+String(i).padStart(15,'0')+'/view">Fictional Importer '+i+'</a></td><td>Buyer '+i+'</td><td>Prospect</td></tr>').join('')+'</table><img src="https://example.invalid/test">');
   input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  });
  await button('Preview changes').click();await button('Apply to SalesOS').click();
  await apply([1,2]);
  const id=original.leads[2].id;
  const archived=await state();assert.deepEqual(archived.leads,original.leads);assert.deepEqual(archived.tasks,original.tasks);
  assert.equal(archived.meta.salesforceBook.returned.length,1);
  assert.ok(archived.meta.salesforceBook.archived[id]);
  await page.reload();await view('Prospects');await page.locator('main').getByText('Fictional Importer 1',{exact:true}).first().waitFor();
  assert.equal(await page.locator('main').getByText('Fictional Importer 3',{exact:true}).count(),0);
  await view('Salesforce & Graveyard');await button(/^Graveyard/).click();
  await page.getByText(/Notes and history/).first().click();
  await page.getByText('Test history 3',{exact:true}).first().waitFor();
  await button('Restore in SalesOS').click();
  const restored=await state();assert.deepEqual(restored.leads,original.leads);assert.deepEqual(restored.activities,original.activities);
  assert.equal(Object.keys(restored.meta.salesforceBook.archived).length,0);
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('PASS: paste, preview, removal, reload, prospect isolation, retained history, restore and no external requests.');
 }catch(e){console.error(errors,await page.locator('main').innerText().then(s=>s.slice(0,420)).catch(()=>''));throw e}
 finally{await page.close();await vite.close()}
}
if(require.main===module)(async()=>{const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});try{await run(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
module.exports=run;
