const assert=require('node:assert/strict');

module.exports=async({a,state,saved,restore,nav,core,context,page,signin,mailbox})=>{
  const fixture=core.newState(),today=core.today();
  const l=core.createLead(fixture,{company:'Fictional Tide Dial Ltd',contact:'Avery Prism',mobile:'07700900111',email:'avery@example.invalid',crmClearance:'cleared',crmCheckedAt:today});
  const task=fixture.tasks[0];
  const result=core.logCall(fixture,task,{outcome:'connected',notes:'Could you quote this now? Buy EUR 64,000 for value tomorrow.'});
  assert.ok(result.ok);
  core.setReadiness(fixture,l,3,'Buyer asked to evaluate a transaction.');
  await restore(a,fixture);await nav(a,'Focus Mode');
  const before=await state(a);
  const base=new URL(a.url()).origin, writes=[], reads=[];
  function observe(req) {
    const url=new URL(req.url());
    if (!url.pathname.startsWith('/rest/v1/')) return;
    if (req.method()==='GET') reads.push(url.pathname);else if(req.method()!=='OPTIONS') writes.push(url.pathname);
  }
  a.on('request',observe);
  try {
    const separate=await context();
    try {
      const signedOut=await page(separate);
      signedOut.on('request',observe);
      await signin(signedOut,mailbox,true);
      await signedOut.getByRole('article',{name:'Action for Fictional Tide Dial Ltd'}).waitFor();
      assert.ok(signedOut.url().includes('preview=commitments'));
    } finally {await separate.close()}
    await a.getByRole('link',{name:'Buyer commitments',exact:true}).click();
    const title=a.getByRole('heading',{name:'Next buyer commitments'});
    await title.waitFor();
    const card=a.getByRole('article',{name:'Action for Fictional Tide Dial Ltd'});
    await card.getByText('Respond to the price request',{exact:true}).waitFor();
    assert.ok((await card.innerText()).includes('Progress agreed buyer milestone'));
    assert.ok((await card.innerText()).includes('EUR 64,000'));
    await a.getByLabel('Best Leads').check();
    await a.getByLabel('Work type').selectOption('Quote requests');
    const first=await card.innerText();
    await a.getByRole('button',{name:'Opportunities',exact:true}).click();
    assert.equal(await card.innerText(),first);
    await a.getByLabel('Work type').selectOption('Onboarding');
    await a.getByText('No opportunity actions match this view.').waitFor();
    await a.reload();await a.getByRole('heading',{name:'Opportunity commitments',exact:true}).waitFor();
    await card.getByText('Respond to the price request',{exact:true}).waitFor();
    assert.ok(reads.includes('/rest/v1/salesos_workspaces'));
    const count=reads.length;
    await a.goto(base+'/?preview=commitments&demo=1');
    await a.getByText('Fictional sample',{exact:true}).waitFor();
    await a.getByLabel('Work type').selectOption('Requested emails');
    for (const width of [320,390,1280]) {
      await a.setViewportSize({width,height:800});
      assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'preview fits '+width);
    }
    await a.getByRole('button',{name:'Opportunities',exact:true}).click();
    assert.equal(reads.length,count,'fictional sample must not fetch live workspace content');
    await a.getByRole('link',{name:'Open a backup'}).click();
    await a.getByLabel('Open a JSON backup').setInputFiles({name:'fictional.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
    await a.getByText('Backup opened in this tab',{exact:true}).waitFor();
    assert.equal(reads.length,count,'backup must remain local to this tab');
    assert.deepEqual(writes,[],'preview must not call workspace mutation endpoints');
    assert.deepEqual(await state(a),before);
  } finally {
    a.off('request',observe);await a.setViewportSize({width:1280,height:800});
  }
  await a.goto(base);await saved(a);await nav(a,'Opportunities');
  await a.getByRole('link',{name:'Preview buyer commitments'}).click();
  await a.getByRole('heading',{name:'Opportunity commitments'}).waitFor();
  await a.goto(base);await saved(a);
  console.log('PASS: logged call to saved task, both commitment previews, coherent filters, reload, fictional sample, mobile sizing and read-only workspace traffic');
};
