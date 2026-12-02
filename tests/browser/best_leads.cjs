const assert=require('node:assert/strict');

module.exports=async function({a,saved,state,restore,nav,core}){
 const s=core.newState(),today=core.today();
 Object.assign(s.settings,{intelligenceMode:2,coldCallMode:1,kpiFirstMode:0,reserveAutoActivate:0,
  intelligenceWorkStart:0,intelligenceWorkEnd:1440,intelligenceWorkDays:127});
 function company(name,phone,score,leadPool='active'){
  return core.createLead(s,{company:name,contact:'Example Finance Director',title:'Finance Director',mobile:phone,
   email:'buyer@example.invalid',sector:'Industrial machinery',crmCheckedAt:today,crmClearance:'cleared',
   researchDate:today,researchRationale:'Reviewed fictional supplier payment evidence.',opportunityScore:score,leadPool});
 }
 const ordinary=company('Fictional Score Only','07700900170',99);
 const fit=company('Fictional Reviewed Machinery','07700900171',82);
 const bank=company('Fictional Reserve Imports','07700900172',89,'reserve');
 const inactive=company('Fictional Email Only','',96,'reserve');
 const assessment={classification:'likely',basis:'cross_border_operations',source:'https://example.invalid/fictional',
  sourceDate:today,reason:'Reviewed recurring overseas purchasing at scale.',evidence:'Fictional overseas invoices.',attested:true};
 s.meta.commercialSuitability={version:1,events:[],records:Object.fromEntries([fit,bank,inactive].map(l=>[l.id,assessment]))};
 await restore(a,s);await nav(a,'Focus Mode');
 const button=a.getByRole('button',{name:/^Best leads:/}),who=a.locator('.focus-card .focus-who');
 assert.equal(await button.getAttribute('aria-pressed'),'false');
 const before=await state(a);
 await button.click();await saved(a);await who.getByText(fit.company).waitFor();
 await a.getByText('Likely £1m+ annual FX · Research score 82/100',{exact:true}).waitFor();
 await a.getByText('1 call-ready in Reserve',{exact:true}).waitFor();
 const chosen=await state(a);
 for(const key of ['leads','activities','tasks','settings'])assert.deepEqual(chosen[key],before[key]);
 await a.reload();await saved(a);await who.getByText(fit.company).waitFor();
 assert.equal(await button.getAttribute('aria-pressed'),'true');
 await a.getByRole('button',{name:/^No answer/}).click();await saved(a);
 const readyCard=a.getByRole('article',{name:'Ready first call'});
 await readyCard.getByRole('heading',{name:'Call '+bank.company,exact:true}).waitFor();
 assert.equal(await a.getByText('No best-lead calls due',{exact:true}).count(),0);
 assert.equal((await state(a)).leads.find(l=>l.id===bank.id).leadPool,'reserve');
 await readyCard.getByRole('button',{name:'Start call & copy number'}).click();await saved(a);
 await who.getByText(bank.company).waitFor();
 const activated=await state(a);
 const copied=await a.evaluate(()=>navigator.clipboard.readText());
 assert.equal(copied,core.phoneDial('07700900172'));
 assert.equal(activated.leads.find(l=>l.id===bank.id).leadPool,'active');
 assert.equal(activated.leads.find(l=>l.id===inactive.id).leadPool,'reserve');
 assert.equal(activated.activities.filter(x=>x.type==='Call').length,1);
 assert.equal(activated.tasks.filter(t=>t.leadId===bank.id&&t.status==='pending'&&t.type==='call').length,1);
 await a.getByRole('button',{name:'Recommended',exact:true}).click();await saved(a);
 assert.equal(await button.getAttribute('aria-pressed'),'false');

 // A saved Recruitment filter can have no due call, while several companies
 // across the workspace are ready. Never change industry or activate on view.
 const scoped=JSON.parse(JSON.stringify(s)),recruit=scoped.leads.find(l=>l.id===bank.id);
 recruit.sector='International staffing';scoped.leads.find(l=>l.id===fit.id).contacts[0].optedOut=true;
 const importer=core.createLead(scoped,{company:'Fictional Global Imports',contact:'Example CFO',title:'CFO',
  mobile:'07700900178',sector:'Industrial machinery',researchDate:today,researchRationale:'Fictional imports',
  opportunityScore:96,leadPool:'reserve',crmCheckedAt:today,crmClearance:'cleared'});
 scoped.meta.commercialSuitability.records[importer.id]=assessment;
 scoped.meta.industryFocus={enabled:true,category:'recruitment',customCategories:[]};
 await restore(a,scoped);await nav(a,'Focus Mode');
 assert.match(await button.innerText(),/1 ready/);
 await button.click();await saved(a);
 await readyCard.getByRole('heading',{name:'Call '+recruit.company}).waitFor();
 const picker=a.getByLabel('Focus industry');
 assert.equal(await picker.inputValue(),'recruitment');
 assert.match(await picker.locator('option[value=machinery]').innerText(),/1 ready in Reserve/);
 assert.match(await picker.locator('option[value=all]').innerText(),/2 ready in Reserve/);
 await picker.selectOption('travel');await saved(a);
 await a.getByText('2 first calls are ready in other industries.',{exact:true}).waitFor();
 assert.equal(await readyCard.count(),0);
 await a.getByRole('button',{name:'Show all industries (2 ready in Reserve)',exact:true}).click();await saved(a);
 await readyCard.getByRole('heading',{name:'Call '+importer.company}).waitFor();
 assert.equal(await picker.inputValue(),'all');
 assert.deepEqual((await state(a)).tasks,scoped.tasks);
 assert.equal((await state(a)).leads.find(l=>l.id===recruit.id).leadPool,'reserve');

 // All sources share the filter. Individual promises survive every selection.
 const promise=core.scheduleCallback(s,ordinary,today,'00:00','Fictional promised return call',ordinary.contacts[0].id);
 await restore(a,s);await nav(a,'Focus Mode');await button.click();await saved(a);
 await a.locator('.focus-card[data-task-id="'+promise.id+'"]').waitFor();
 await a.getByText("Protected commitment outside today's focus").waitFor();
 // A workspace-wide email pack can contain lower-fit recipients. Show the matched
 // individual email even when the general workspace is configured for mail merge.
 const email=core.newState();
 Object.assign(email.settings,{intelligenceMode:2,emailMergeMode:1,kpiFirstMode:0,coldCallMode:0});
 email.sequence=[{type:'email',title:'Write to the buyer',delay:0}];
 const makeEmail=(name,address)=>core.createLead(email,{company:name,contact:'Fictional Buyer',title:'CFO',
  email:address,crmCheckedAt:today,crmClearance:'cleared'});
 const matched=makeEmail('Fictional Qualified Importer','first@example.invalid');
 makeEmail('Fictional Ordinary Importer','second@example.invalid');
 email.meta.commercialSuitability={version:1,events:[],records:{[matched.id]:assessment}};
 await restore(a,email);await nav(a,'Focus Mode');await button.click();await saved(a);
 await who.getByText(matched.company).waitFor();
 assert.equal(await a.getByRole('heading',{name:'Send daily email batch'}).count(),0);
 assert.equal(await a.getByRole('button',{name:'Next task',exact:true}).isEnabled(),false);
 console.log('PASS: Best leads selection, persistence, why a lead qualifies, safe exhaustion, named reserve activation and protected commitments');
};
