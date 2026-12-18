// Exercise this day-specific UI with an isolated clock and a fictional browser-local workspace.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function exercise(browser) {
  process.env.VITE_SUPABASE_URL='';
  const {createServer}=await import('vite');
  const vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
  await vite.listen();const url='http://127.0.0.1:'+vite.httpServer.address().port;
  const page=await browser.newPage({permissions:['clipboard-read','clipboard-write'],timezoneId:'Europe/London',viewport:{width:390,height:844}});
  try {
    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date('2026-12-03T11:00:00Z'));await page.goto(url);
    const entry=page.getByRole('button',{name:'Friday Mode',exact:true});
    await entry.waitFor();assert.ok(await entry.isDisabled());
    await page.clock.setFixedTime(new Date('2026-12-04T10:15:00Z'));
    await page.evaluate(()=>{
      const c=window.SalesCore,s=c.newState(),day=c.today(),before='2026-11-24';
      Object.assign(s.settings,{coldCallMode:0,kpiFirstMode:0,intelligenceMode:2,reserveAutoActivate:0});
      s.meta.outlookEmail={version:1,bcc:'archive@fictional.example'};
      s.meta.workQueues={version:1,selected:'best',records:{},events:[]};
      function add(company,num,tag,misses) {
        const l=c.createLead(s,{company,contact:'Fictional Finance Director',title:'Finance Director',email:'test'+num+'@fictional.example',mobile:'07700900'+num,crmClearance:'cleared',crmCheckedAt:day,readiness:1,businessDescription:'Equipment importer'});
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
      const small=add('Fictional Small Metals',301,true,2);
      small.countriesMentioned='Italy; Spain; France; Germany; Poland; Netherlands';
      small.businessDescription='Makes metal fasteners for factories in the UK and ships spare parts to Europe.';
      small.internationalActivityEvidence='A distributor in Italy supplies their steel. Invoice currency is unknown.';
      const other=add('Fictional Other Traders',302,false,3);
      other.countriesMentioned='United States; Canada';
      other.businessDescription='Equipment importer\nSells Canadian workshop tools to UK retailers.';
      other.currenciesConfirmed='CAD; GBP';
      s.meta.callPreparation={version:1,companies:{[other.id]:{
        fxClue:'It pays Canadian suppliers in dollars and sells in sterling.',
        question:'How do you set your prices when the Canadian dollar moves?',
        hypothesis:'',internationalEvidence:'',sources:'Fictional test report',sourceDate:before
      }}};
      // A due email provides a supplemental Friday call without a saved call task.
      const email=s.tasks.find(t=>t.leadId===other.id && t.status==='pending');
      email.type='email';
      email.methodId=other.contacts[0].methods.find(m=>m.kind==='email').id;
      const sparse=add('Fictional New Parts',303,true,0);
      sparse.businessDescription='';
      sparse.sector='Industrial parts';
      add('Fictional Ordinary First Call',305,false,0);
      add('Fictional Single Miss',306,false,1);
      const hold=add('Fictional Promised',304,true,4);c.scheduleCallback(s,hold,day,'09:00','Fictional due promise');
      localStorage.setItem(c.KEY,JSON.stringify(s));
    });
    await page.reload();await entry.click();
    const mode=page.getByRole('region',{name:'Friday Mode'}),card=mode.getByRole('article',{name:'Friday call'});
    const document=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(window.SalesCore.KEY)));
    const dock=mode.getByRole('region',{name:'Call outcomes'});
    const company=name=>card.locator('.focus-who').filter({hasText:name}).waitFor();
    const preview=card.getByRole('region',{name:'Prepared call email'}).getByRole('link',{name:'Open in Outlook'});
    const recipient=async link=>decodeURIComponent(new URL(await link.getAttribute('href')).pathname);
    const before=await document();
    await company('Fictional Other Traders');
    assert.equal(await entry.getAttribute('aria-pressed'),'true');
    await mode.getByText('3 numbers ready',{exact:true}).waitFor();
    await mode.getByRole('button',{name:/due promised action/}).waitFor();
    await card.getByRole('heading',{name:/Retry call/}).waitFor();
    await card.getByText(/3 unanswered calls/).waitFor();
    await card.getByRole('region',{name:'Previous call context'}).waitFor();
    await card.getByRole('region',{name:'Company business summary'}).waitFor();
    await card.getByText('Hedging evidence',{exact:true}).first().waitFor();
    const countries=card.locator('.call-countries');
    const purpose=card.locator('.focus-purpose');
    await card.getByText('Equipment importer',{exact:true}).waitFor();
    await card.getByText('Sells Canadian workshop tools to UK retailers.',{exact:true}).waitFor();
    await purpose.getByText('WHY THIS MATTERS',{exact:true}).waitFor();
    await purpose.getByText('It pays Canadian suppliers in dollars and sells in sterling.',{exact:true}).waitFor();
    await purpose.getByText('How do you set your prices when the Canadian dollar moves?',{exact:true}).waitFor();
    await countries.getByText('United States · Canada',{exact:true}).waitFor();
    assert.equal(await card.locator('.research-review').evaluate(el=>el.open),false);
    await card.getByText('ASK ON THE CALL',{exact:true}).waitFor();
    await card.getByText('Research in brief',{exact:true}).click();
    await card.getByText('FX takeaway',{exact:true}).waitFor();
    await card.getByText('Research in brief',{exact:true}).click();
    await card.getByRole('button',{name:'Contact details'}).waitFor();
    await mode.locator('.focus-bottom').waitFor();
    assert.equal(await recipient(preview),'test302@fictional.example');
    for(const name of [/Connected \/ Log/,/Answered — No Conversation/,/Wrong person/,/Bad number/,/Skip/]){
      assert.ok(await dock.getByRole('button',{name}).isEnabled());
    }
    await dock.getByRole('button',{name:'Copy number'}).click();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'+447700900302');
    await mode.getByRole('button',{name:'Next task'}).click();
    await company('Fictional Small Metals');
    await card.getByText('Makes metal fasteners for factories in the UK and ships spare parts to Europe.',{exact:true}).waitFor();
    await purpose.getByText('A distributor in Italy supplies their steel. Invoice currency is unknown.',{exact:true}).waitFor();
    await countries.getByText('+2 more',{exact:true}).click();
    assert.match(await countries.innerText(),/Poland · Netherlands/);
    assert.equal(await recipient(preview),'test301@fictional.example');
    await mode.getByRole('button',{name:'Previous task'}).click();
    await company('Fictional Other Traders');
    await countries.getByText('United States · Canada',{exact:true}).waitFor();
    await mode.getByLabel('Small businesses only').check();
    await mode.getByText('2 numbers ready',{exact:true}).waitFor();
    await company('Fictional Small Metals');
    await mode.getByLabel('Small businesses only').uncheck();
    await company('Fictional Other Traders');
    assert.deepEqual(await document(),before);
    for(const viewport of [{width:1366,height:768},{width:320,height:720}]){
      await page.setViewportSize(viewport);
      await page.evaluate(()=>window.scrollTo(0,0));
      assert.ok(await page.evaluate(()=>window.innerWidth>=window.document.documentElement.scrollWidth));
      assert.ok(await dock.evaluate(el=>el.getBoundingClientRect().bottom<=window.innerHeight && getComputedStyle(el.parentElement).position==='fixed'));
      if(viewport.width===1366){
        const info=await purpose.boundingBox(),bar=await dock.boundingBox();
        assert.ok(info.y>=0 && info.y+info.height<=bar.y,'Call question and context must fit above the controls');
      }
    }
    await page.evaluate(()=>{
      window.handoffs=[];
      document.addEventListener('click',event=>{
        const link=event.target.closest('a[href^="mailto:"]');
        if(link){event.preventDefault();window.handoffs.push(link.href)}
      },true);
    });
    await dock.getByRole('button',{name:'Log no answer + open email'}).click();
    await company('Fictional Small Metals');
    const missed=mode.getByRole('region',{name:'Email after no answer'});
    const link=missed.getByRole('link',{name:'Open in Outlook'});
    assert.equal(await recipient(link),'test302@fictional.example');
    assert.deepEqual(await page.evaluate(()=>window.handoffs),[await link.getAttribute('href')]);
    assert.equal(await recipient(preview),'test301@fictional.example');
    const after=await document();
    assert.equal(after.activities.filter(a=>a.type==='Call').length,before.activities.filter(a=>a.type==='Call').length+1);
    assert.equal(after.activities.filter(a=>a.sourceCallId).length,0);
    assert.equal(after.meta.workQueues.selected,'best');
    await mode.getByText('99 min to target',{exact:true}).waitFor();
    await missed.getByRole('button',{name:'Dismiss'}).click();
    await page.reload();await company('Fictional Small Metals');
    const preSkip=await document();
    await page.keyboard.press('s');await company('Fictional New Parts');
    await card.getByText('Industry · Industrial parts',{exact:true}).waitFor();
    await card.getByText('No company description added yet.',{exact:true}).waitFor();
    assert.equal(await purpose.getByText('WHY THIS MATTERS',{exact:true}).count(),0);
    await countries.getByText('None recorded',{exact:true}).waitFor();
    assert.deepEqual(await document(),preSkip);
    await page.keyboard.press('g');const dialog=page.getByRole('dialog');await dialog.locator('select').first().selectOption('callback');
    await dialog.getByLabel('Callback date',{exact:true}).fill('2026-12-07');await dialog.getByRole('button',{name:/Save & Next/}).click();
    await dialog.waitFor({state:'hidden'});await mode.getByText('0 numbers ready',{exact:true}).waitFor();
    assert.ok((await document()).tasks.some(t=>t.type==='callback'&&t.dueAt==='2026-12-07'));
    await mode.getByRole('button',{name:'Show 1 skipped number again'}).click();await company('Fictional Small Metals');
    await dock.getByRole('button',{name:/^No answer/}).click();
    await mode.getByText('0 numbers ready',{exact:true}).waitFor();
    assert.equal(await dock.count(),0);
    assert.equal(await card.count(),0);
    await mode.getByRole('button',{name:'Back to Focus'}).click();
    await mode.waitFor({state:'hidden'});
    assert.equal(await entry.getAttribute('aria-pressed'),'false');
    await entry.click();await mode.getByText('0 numbers ready',{exact:true}).waitFor();
    // The intelligence queue can disagree with the Friday pick. Neither its
    // recommended task nor an active commercial filter should override this pass.
    await page.evaluate(s=>{
      s.settings.intelligenceMode=1;
      s.settings.commercialSuitabilityGate=1;
      localStorage.setItem(window.SalesCore.KEY,JSON.stringify(s));
    },before);
    await page.reload();await company('Fictional Other Traders');
    await mode.getByLabel('Small businesses only').check();
    await company('Fictional Small Metals');
    await dock.getByRole('button',{name:/^Skip/}).click();
    await company('Fictional New Parts');
    await page.keyboard.press('n');
    await mode.getByText('0 numbers ready',{exact:true}).waitFor();
    assert.equal((await document()).activities.filter(a=>a.type==='Call').length,before.activities.filter(a=>a.type==='Call').length+1);
    await mode.getByRole('button',{name:'Include other unanswered numbers'}).click();
    await company('Fictional Other Traders');
    await page.clock.setFixedTime(new Date('2026-12-05T00:01:00Z'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await mode.waitFor({state:'hidden'});await entry.waitFor();assert.ok(await entry.isDisabled());assert.equal((await document()).meta.workQueues.selected,'best');
    console.log('PASS: Friday-only entry/expiry, shared Focus research, dock, navigation, responsive layout, exact-number order, email handoff, scope, copy, single dial credit, fast next call, skip, reload and saved callback');
  } finally {await page.close();await vite.close()}
}
module.exports=exercise;
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await exercise(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
