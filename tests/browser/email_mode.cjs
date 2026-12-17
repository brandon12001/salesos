const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 process.env.VITE_SUPABASE_URL='';
 const {createServer}=await import('vite'),vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});await vite.listen();
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
  const page=await browser.newPage(),url='http://127.0.0.1:'+vite.httpServer.address().port;
  await page.goto(url);await page.evaluate(()=>{
   const core=window.SalesCore,s=core.newState();s.meta.outlookEmail={version:1,bcc:'archive@fictional.example'};
   core.createLead(s,{company:'Fictional Importer',contact:'Robin Test',title:'CFO',email:'robin@fictional.example',mobile:'07700900321',crmClearance:'cleared',crmCheckedAt:core.today()});
   s.tasks=[];localStorage.setItem(core.KEY,JSON.stringify(s));
  });await page.reload();
  await page.getByRole('button',{name:'Show navigation',exact:true}).click();await page.getByRole('button',{name:'Email Mode',exact:true}).click();
  await page.locator('input[type=file]').setInputFiles({name:'pack.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,rows:[{rank:1,company:'Fictional Importer',fact:'Imports from Italy',source:'Fictional evidence',subject:'Italian suppliers',body:'I saw you import from Italy. Would you be open to a chat in January?'}]}))});
  const link=page.getByRole('link',{name:'Open in Outlook'});await link.waitFor();const href=new URL(await link.getAttribute('href'));assert.equal(href.searchParams.get('bcc'),'archive@fictional.example');assert.match(href.searchParams.get('body'),/Italy/);
  await link.evaluate(el=>el.addEventListener('click',e=>e.preventDefault(),{once:true}));await link.click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
  assert.equal((await read()).activities.filter(a=>a.emailRecipient).length,0);
  const confirm=page.getByRole('button',{name:'Confirm sent & next'});await confirm.waitFor();assert.ok(await confirm.isEnabled());
  assert.equal(await page.getByRole('checkbox',{name:/I checked Outlook/}).count(),0);
  await confirm.click();
  assert.equal((await read()).activities.filter(a=>a.emailRecipient).length,1);
  await page.getByRole('button',{name:'Sent (1)',exact:true}).click();assert.equal(await page.getByRole('link',{name:'Open in Outlook'}).count(),0);
  await page.reload();await page.getByRole('button',{name:'Show navigation',exact:true}).click();await page.getByRole('button',{name:'Email Mode',exact:true}).click();await page.getByRole('button',{name:'Sent (1)',exact:true}).waitFor();
  console.log('PASS: Email Mode browser import, exact Outlook link, no send on open, explicit confirmation, persisted progress and duplicate prevention.');
  await require('./email_handoff.cjs')(await browser.newPage(),url);
  console.log('PASS: next Outlook draft available during confirmation sync, offline guard and durable outbox.');
 }finally{await browser.close();await vite.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
