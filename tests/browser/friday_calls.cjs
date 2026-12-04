// Exercise this day-specific UI with an isolated clock and a fictional browser-local workspace.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function exercise(browser) {
  process.env.VITE_SUPABASE_URL='';
  const {createServer}=await import('vite');
  const vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
  await vite.listen();const url='http://127.0.0.1:'+vite.httpServer.address().port;
  const page=await browser.newPage({timezoneId:'Europe/London',viewport:{width:390,height:844}});
  try {
    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date('2026-12-03T11:00:00Z'));await page.goto(url);
    const entry=page.getByRole('button',{name:'Friday Mode',exact:true});
    await entry.waitFor();assert.ok(await entry.isDisabled());
    await page.clock.setFixedTime(new Date('2026-12-04T10:15:00Z'));
    await page.evaluate(()=>{
      const c=window.SalesCore,s=c.newState(),day=c.today(),before='2026-11-24';
      Object.assign(s.settings,{coldCallMode:0,kpiFirstMode:0,intelligenceMode:2,reserveAutoActivate:0});
      s.meta.workQueues={version:1,selected:'best',records:{},events:[]};
      function add(company,num,tag,misses) {
        const l=c.createLead(s,{company,contact:'Fictional Finance Director',title:'Finance Director',mobile:'07700900'+num,crmClearance:'cleared',crmCheckedAt:day,readiness:1,businessDescription:'Equipment importer'});
        if(tag)s.meta.workQueues.records[l.id]={category:'small_business',at:before+'T12:00:00Z',observedAt:before,contactId:'',evidence:'',interestBaseline:'',fxBaseline:'',researchBaseline:'',attested:false};
        const person=l.contacts[0];
        for(let i=0;i<misses;i++){
          const when='2026-11-'+(20+i)+'T15:00:00Z';
          const t=c.addTask(s,l,'call','Fictional earlier dial',when.slice(0,10),{origin:'followup',contactId:person.id,methodId:person.methods[0].id});
          t.status='completed';t.completedAt=when;
          s.activities.push({id:c.uid(),leadId:l.id,contactId:person.id,taskId:t.id,at:when,type:'Call',callOutcome:'no_answer',outcome:'No answer',notes:'',xp:0});
        }
        return l;
      }
      add('Fictional Small Metals',301,true,2);add('Fictional Other Traders',302,false,3);add('Fictional New Parts',303,true,0);
      const hold=add('Fictional Promised',304,true,4);c.scheduleCallback(s,hold,day,'09:00','Fictional due promise');
      localStorage.setItem(c.KEY,JSON.stringify(s));
    });
    await page.reload();await entry.click();
    const mode=page.getByRole('region',{name:'Friday Mode'}),card=mode.getByRole('article',{name:'Friday call'});
    const document=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
    const before=await document();
    await card.getByRole('heading',{name:'Fictional Small Metals'}).waitFor();
    await mode.getByText('3 numbers ready',{exact:true}).waitFor();
    await mode.getByRole('button',{name:/due promised action/}).waitFor();
    await card.getByRole('button',{name:/Copy number/}).click();assert.deepEqual(await document(),before);
    await mode.getByLabel('Small businesses only').check();await mode.getByText('2 numbers ready',{exact:true}).waitFor();
    await mode.getByLabel('Small businesses only').uncheck();
    await page.setViewportSize({width:320,height:720});assert.ok(await page.evaluate(()=>window.innerWidth>=window.document.documentElement.scrollWidth));
    await card.getByRole('button',{name:/No answer/}).click();await card.getByRole('heading',{name:'Fictional Other Traders'}).waitFor();
    let after=await document();assert.equal(after.activities.filter(a=>a.type==='Call').length,before.activities.filter(a=>a.type==='Call').length+1);
    assert.equal(after.meta.workQueues.selected,'best');await mode.getByText('99 min to target',{exact:true}).waitFor();
    await page.reload();await card.getByRole('heading',{name:'Fictional Other Traders'}).waitFor();
    const preSkip=await document();await page.keyboard.press('s');await card.getByRole('heading',{name:'Fictional New Parts'}).waitFor();assert.deepEqual(await document(),preSkip);
    await page.keyboard.press('g');const dialog=page.getByRole('dialog');await dialog.locator('select').first().selectOption('callback');
    await dialog.getByLabel('Callback date',{exact:true}).fill('2026-12-07');await dialog.getByRole('button',{name:/Save & Next/}).click();
    await dialog.waitFor({state:'hidden'});await mode.getByText('0 numbers ready',{exact:true}).waitFor();
    assert.ok((await document()).tasks.some(t=>t.type==='callback'&&t.dueAt==='2026-12-07'));
    await mode.getByRole('button',{name:'Show 1 skipped number again'}).click();await card.getByRole('heading',{name:'Fictional Other Traders'}).waitFor();
    await page.clock.setFixedTime(new Date('2026-12-05T00:01:00Z'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await entry.waitFor();assert.ok(await entry.isDisabled());assert.equal((await document()).meta.workQueues.selected,'best');
    console.log('PASS: Friday-only entry/expiry, mobile layout, real-number order, scope, copy, single dial credit, fast next call, skip, reload and saved callback');
  } finally {await page.close();await vite.close()}
}
module.exports=exercise;
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await exercise(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
