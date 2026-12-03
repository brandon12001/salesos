const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const at='2026-11-23T10:00:00Z';class FixedDate extends Date{constructor(...args){super(...(args.length?args:[at]))}static now(){return Date.parse(at)}}let id=0;const box={module:{exports:{}},console,Date:FixedDate,crypto:{randomUUID:()=>`fiction-${++id}`}};vm.runInNewContext(fs.readFileSync('public/legacy/core.js','utf8'),box);const core=box.module.exports;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'queue-tests-')),compile=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/workQueues.ts','src/lib/bestReserve.ts','src/lib/commercialSuitability.ts','src/lib/intelligence/engine.ts','src/lib/intelligence/session.ts','src/lib/activityWorkflow.ts'],{encoding:'utf8'});if(compile.status)throw Error(compile.stdout||compile.stderr);global.window={SalesCore:core};
const q=require(path.join(dir,'lib/workQueues.js')),{evaluate,selectRecommendation}=require(path.join(dir,'lib/intelligence/engine.js')),{planSession}=require(path.join(dir,'lib/intelligence/session.js')),{assertPendingAction}=require(path.join(dir,'lib/activityWorkflow.js'));
const now=new Date(at),date='2026-11-23',clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){const s=core.newState();s.settings={...s.settings,intelligenceMode:2,intelligenceWorkDays:127,intelligenceWorkStart:0,intelligenceWorkEnd:1440,reserveAutoActivate:0};return s}
function lead(s,name='Fictional Queue Ltd',extra={}){return core.createLead(s,{company:name,contact:'Fictional Finance Director',title:'Finance Director',mobile:'07700900123',email:'buyer@fictional.example',readiness:1,crmClearance:'cleared',crmCheckedAt:date,businessDescription:'Imports precision machinery for UK factories.',researchRationale:'Accounts describe imports from German suppliers; invoice denomination must be qualified.',researchSources:'https://fictional.example/accounts',researchDate:date,callObjective:'Are machinery purchases invoiced in euros or sterling?',opportunityScore:95,...extra})}
const classify=(s,l)=>q.classifyWork(s,l,now).category;
function record(s,l,category,evidence='Fictional evidence supporting the working category'){q.recordQueueEvidence(s,l.id,{category,evidence,contactId:l.contacts[0].id,observedAt:date,attested:true},q.queueStamp(s,l),now)}
function conversation(s,l){l.contacts[0].roleStatus='decision_maker';s.activities.push({id:core.uid(),leadId:l.id,contactId:l.contacts[0].id,type:'Call',outcome:'Meaningful conversation',at,notes:'Fictional buyer conversation',xp:5})}
function flow(s,l){s.intelligence??={version:1,commercial:{},timing:{},events:[]};s.intelligence.commercial[l.id]={impact:{status:'confirmed',value:'Recurring supplier FX has a material procurement impact, confirmed by the buyer',observedAt:date,at}};l.fx.flows=[{id:'flow',pair:'GBP/EUR',direction:'buy',amount:500000,currency:'GBP',period:'annual',confidence:'confirmed'}];l.fx.updatedAt=at}
try{
 const s=fixture(),standard=lead(s,'Fictional Standard Ltd'),gold=lead(s,'Fictional Gold Ltd'),qualified=lead(s,'Fictional Qualified Ltd'),opportunity=lead(s,'Fictional Opportunity Ltd');
 assert.equal(classify(s,standard),'standard','score alone never establishes Gold');record(s,gold,'gold');conversation(s,qualified);flow(s,qualified);conversation(s,opportunity);core.setReadiness(s,opportunity,3,'Buyer requested a comparison and agreed to discuss the result');
 assert.deepEqual([standard,gold,qualified,opportunity].map(l=>classify(s,l)),['standard','gold','qualified','opportunity']);
 const before=clone(s),ordered=q.legacyWorkTasks(s,now);assert.deepEqual(clone(ordered.map(t=>t.leadId)),[opportunity.id,qualified.id,gold.id,standard.id]);assert.deepEqual(clone(s),before);
 const call=core.scheduleCallback(s,standard,date,'09:00','Promised call',standard.contacts[0].id);q.setWorkQueue(s,'gold');assert.deepEqual(clone(q.legacyWorkTasks(s,now).map(t=>t.id)),[call.id,s.tasks.find(t=>t.leadId===gold.id).id]);s.settings.coldCallMode=1;s.meta.industryFocus={enabled:true,category:'machinery',customCategories:[]};assert.equal(q.legacyWorkTasks(s,now)[0].id,call.id);
 console.log('PASS: evidenced category precedence, explicit Gold, pure ranking, selected filters and global protected callbacks');
 {
  const rotations=fixture();
  const ordinary=lead(rotations,'Fictional existing priority');
  record(rotations,ordinary,'gold');
  const account=lead(rotations,'Fictional multi-contact account',{mobile:'07700900124',contact:'First Executive'});
  const colleague=core.addContact(rotations,account,{name:'Second Executive',title:'Chief Financial Officer',mobile:'07700900125'});
  const first=rotations.tasks.find(t=>t.leadId===account.id&&t.type==='call');
  assert.ok(!core.logCall(rotations,first,{outcome:'no_answer'}).error);
  const handoff=rotations.tasks.find(t=>t.origin==='contact_rotation'&&t.contactId===colleague.id);
  assert.ok(handoff,'one no-answer creates a named colleague call');
  const duePromise=core.scheduleCallback(rotations,ordinary,date,'09:00','Fictional agreed callback',ordinary.primaryContactId);
  for(const mode of [0,1,2]){
   rotations.settings.intelligenceMode=mode;
   const focus=()=>mode===1?q.focusDecision(rotations,evaluate(rotations,now),now).recommendations.map(r=>r.task):q.legacyWorkTasks(rotations,now);
   q.setWorkQueue(rotations,'recommended');
   assert.deepEqual(clone(focus().slice(0,2).map(t=>t.id)),[duePromise.id,handoff.id]);
   q.setWorkQueue(rotations,'gold');
   assert.ok(!focus().some(t=>t.id===handoff.id),'a continuation follows the selected account filter');
  }
  q.setWorkQueue(rotations,'recommended');
  duePromise.status='completed';
  const decision=q.focusDecision(rotations,evaluate(rotations,now),now);
  const pinned=decision.recommendations.find(r=>r.leadId===ordinary.id);
  const selected=selectRecommendation(decision,{callBlock:true});
  assert.equal(selected.task.id,handoff.id,'default recommendation follows the handoff');
  assert.equal(selectRecommendation(decision,{callBlock:true,preferredId:pinned.id}).id,pinned.id,'an explicitly chosen eligible alternative still opens');
  assert.equal(selected.task.methodId,colleague.methods[0].id);
  assert.equal(selected.task.objective,handoff.objective);
  assert.equal(planSession(rotations,now,new Date(+now+30*60000)).actions[0].recommendation.task.id,handoff.id);
  core.scheduleCallback(rotations,account,core.businessAdd(date,2),'10:00','Speak to the original contact on Wednesday',account.primaryContactId);
  assert.ok(!q.legacyWorkTasks(rotations,now).some(t=>t.id===handoff.id));
  assert.ok(!evaluate(rotations,now).recommendations.some(r=>r.task.id===handoff.id),'a new promise on the same account pauses the handoff immediately');
  console.log('PASS: a missed call brings up the next named colleague in Focus after due promises, within the selected queue and on their own number');
 }
 const untouched=fixture(),u=lead(untouched);u.readiness=7;u.readinessEvidence='An untraced value';u.readinessUpdatedAt=at;flow(untouched,u);u.stage='Meeting Booked';u.notes='Very interested!';u.estimatedRevenue=1000000;assert.equal(classify(untouched,u),'standard','stage, notes, volume without conversation and score are not buyer evidence');conversation(untouched,u);assert.equal(classify(untouched,u),'qualified');u.fx.flows[0].confidence='estimate';assert.equal(classify(untouched,u),'standard');
 const weak=fixture(),w=lead(weak);record(weak,w,'gold');const preserved=clone(weak);conversation(weak,w);flow(weak,w);assert.equal(classify(weak,w),'qualified');core.setReadiness(weak,w,3,'Buyer is interested in discussing a provider comparison');assert.equal(classify(weak,w),'opportunity');assert.equal(q.queueEvents(weak,w.id)[0].category,'gold');assert.deepEqual(clone(w.researchRationale),preserved.leads[0].researchRationale);assert.equal(w.readiness,3);
 record(weak,w,'standard','Prior interest was misclassified: generic marketing permission only');assert.equal(classify(weak,w),'standard');w.notes+=' ordinary note';w.fx.provider='Updated provider spelling';w.fx.updatedAt='2026-11-23T09:00:00Z';assert.equal(classify(weak,w),'standard');core.setReadiness(weak,w,4,'New buyer confirmation of an FX issue and interest in evaluation');assert.equal(classify(weak,w),'opportunity');record(weak,w,'opportunity');core.setReadiness(weak,w,2,'Buyer no longer evaluating now');assert.equal(classify(weak,w),'opportunity','review interest explicitly instead of a blind downgrade');w.status='Negative Nurture';assert.equal(q.legacyWorkTasks(weak,now).length,0);assert.equal(classify(weak,w),'opportunity','lifecycle gating does not erase evidence');
 const unqualified=fixture(),uq=lead(unqualified);conversation(unqualified,uq);flow(unqualified,uq);delete unqualified.intelligence.commercial[uq.id];assert.equal(classify(unqualified,uq),'standard','a volume figure alone does not establish meaningful commercial impact');record(unqualified,uq,'qualified','Buyer explicitly confirmed meaningful recurring international payroll.');assert.equal(classify(unqualified,uq),'qualified');
 console.log('PASS: no interest from notes/stages/dials, automatic promotions from confirmed evidence, retained Gold history and reasoned corrections without blind downgrades');
 const guards=fixture(),g=lead(guards);for(const change of [{crmClearance:'hold'},{crmClearance:'unknown'},{crmCheckedAt:'2026-09-01'},{crmCheckedAt:'2026-11-24'},{leadPool:'reserve'},{status:'Take Me Off the List'},{stage:'First Trade'}]){const draft=clone(guards);Object.assign(draft.leads[0],change);assert.equal(q.legacyWorkTasks(draft,now).length,0);assert.throws(()=>assertPendingAction(draft,draft.tasks[0],now));}
 const future=clone(guards);future.tasks[0].dueAt='2026-11-24';assert.equal(q.legacyWorkTasks(future,now).length,0);assert.throws(()=>assertPendingAction(future,future.tasks[0],now),/scheduled for later/);
 const invalid=clone(guards);invalid.leads[0].contacts[0].methods[0].status='invalid';assert.equal(q.legacyWorkTasks(invalid,now).length,0);
 const reserve=lead(guards,'Fictional Reserve Gold Ltd',{leadPool:'reserve'}),protectedBefore=clone(guards);record(guards,reserve,'gold');assert.deepEqual(clone(guards.leads),protectedBefore.leads);assert.deepEqual(clone(guards.tasks),protectedBefore.tasks);assert.deepEqual(clone(guards.activities),protectedBefore.activities);assert.deepEqual(clone(guards.settings),protectedBefore.settings);assert.equal(guards.leads[1].leadPool,'reserve');
 console.log('PASS: clearance/hold/opt-out/channel/future gates apply in legacy selection and action transactions; Gold never activates reserve or changes readiness/history/FX');
 const stale=q.queueStamp(guards,g),prior=clone(guards);g.companyDomain='changed.example';const changed=clone(guards);assert.throws(()=>q.recordQueueEvidence(guards,g.id,{category:'qualified',contactId:g.contacts[0].id,evidence:'Confirmed recurring supplier payments',observedAt:date,attested:true},stale,now),/changed/);assert.deepEqual(clone(guards),changed);g.companyDomain=prior.leads[0].companyDomain;
 const input={category:'opportunity',contactId:g.contacts[0].id,observedAt:date,evidence:'Buyer requested an evaluation',attested:true};for(const bad of [{attested:false},{evidence:''},{observedAt:'2026-11-24'},{contactId:'missing'},{category:'not-a-queue'}])assert.throws(()=>q.recordQueueEvidence(guards,g.id,{...input,...bad},q.queueStamp(guards,g),now));
 const noSources=fixture(),no=lead(noSources);no.researchSources='';assert.ok(q.goldGaps(noSources,no,now).length);assert.throws(()=>record(noSources,no,'gold'),/source/);no.researchSources='https://fictional.example';record(noSources,no,'gold');no.researchRationale+=' New material claim';assert.equal(classify(noSources,no),'standard');assert.match(q.classifyWork(noSources,no,now).review,/changed/);record(noSources,no,'gold');assert.equal(q.classifyWork(noSources,no,new Date('2027-03-01T10:00:00Z')).category,'standard');
 const blank=fixture(),bl=lead(blank);blank.meta.callPreparation={version:1,companies:{[bl.id]:{fxClue:'',question:'Who handles overseas invoices?',hypothesis:'',internationalEvidence:'',sources:'',sourceDate:''}}};assert.throws(()=>record(blank,bl,'gold'),/specific/);assert.equal(bl.researchRationale.includes('Accounts'),true);
 console.log('PASS: stale/future/empty/malformed evidence rejection, explicit Gold attestation, blank-clue/research freshness gates and invalidation without destroying original evidence');
 // Routine contact repair must never become Focus work, regardless of mode.
 const repairs=fixture(),broken=lead(repairs,'Fictional Contact Repair Ltd',{mobile:'',email:''}),callable=lead(repairs,'Fictional Callable Ltd');
 const repair=repairs.tasks.find(t=>t.leadId===broken.id&&t.type==='research');assert.ok(repair);
 const repairBaseline=clone(repairs);
 for(const mode of [0,1,2])for(const cold of [0,1]){
  repairs.settings.intelligenceMode=mode;repairs.settings.coldCallMode=cold;
  assert.ok(q.legacyWorkTasks(repairs,now).every(t=>t.type!=='research'));
  const filtered=q.focusDecision(repairs,evaluate(repairs,now),now);
  assert.ok(filtered.recommendations.every(r=>r.task.type!=='research'),'stored and virtual contact-repair suggestions stay out of Focus');
  assert.equal(q.queueCounts(repairs,core.due(repairs,now),q.queueClassifications(repairs,now),now).total,1);
  assert.ok(planSession(repairs,now,new Date(+now+45*60000)).actions.every(a=>a.recommendation.task.type!=='research'));
 }
 assert.deepEqual(clone(repairs.tasks),repairBaseline.tasks);assert.deepEqual(clone(repairs.activities),repairBaseline.activities);assert.deepEqual(clone(repairs.leads),repairBaseline.leads);
 assert.equal(core.pending(repairs).some(t=>t.id===repair.id),true,'repair remains available outside Focus');
 const alternative=core.addTask(repairs,callable,'call','Fictional alternative number',date,{origin:'repair',contactId:callable.contacts[0].id});assert.ok(q.legacyWorkTasks(repairs,now).some(t=>t.id===alternative.id),'real alternative-number calls remain available');
 const virtualRepair=fixture();lead(virtualRepair,'Fictional Missing Route Ltd',{mobile:'',email:''});virtualRepair.tasks=[];assert.ok(evaluate(virtualRepair,now).recommendations.some(r=>r.task.type==='research'));assert.equal(q.focusDecision(virtualRepair,evaluate(virtualRepair,now),now).recommendations.length,0);
 const promised=core.scheduleCallback(repairs,callable,date,'09:00','Actual promised callback',callable.contacts[0].id);
 assert.equal(q.legacyWorkTasks(repairs,now)[0].id,promised.id);
 const promisedResearch={...repair,isCommitment:true};assert.equal(q.focusTaskAllowed(promisedResearch),true,'explicit promises are not hidden by a routine-admin filter');
 console.log('PASS: Focus hides routine stored/virtual research in all modes and Cold Call settings; task/history/contact data and protected promises are preserved');
 const roundtrip=core.normalize(clone(guards));assert.deepEqual(clone(roundtrip.meta.workQueues),clone(guards.meta.workQueues));assert.equal(core.STAGES.length,7);assert.equal(core.READINESS.length,8);roundtrip.meta.workQueues={version:2,records:{},events:[]};assert.throws(()=>q.setWorkQueue(roundtrip,'gold'),/not supported/);
 const engine=fixture(),eg=lead(engine,'Fictional Engine Gold Ltd'),eo=lead(engine,'Fictional Engine Opportunity Ltd');record(engine,eg,'gold');record(engine,eo,'opportunity');engine.settings.intelligenceMode=1;const base=evaluate(engine,now),d=q.focusDecision(engine,base,now);assert.equal(d.recommendations[0].leadId,eo.id);q.setWorkQueue(engine,'gold');assert.ok(q.focusDecision(engine,base,now).recommendations.every(r=>r.leadId===eg.id));const end=new Date(+now+45*60000);assert.ok(planSession(engine,now,end).actions.every(a=>a.recommendation.leadId===eg.id));
 const promise=core.scheduleCallback(engine,eo,date,'09:00','Actual promise',eo.contacts[0].id);const dc=q.focusDecision(engine,evaluate(engine,now),now);assert.equal(dc.recommendations[0].task.id,promise.id);const counts=q.queueCounts(engine,evaluate(engine,now).recommendations.map(r=>r.task),q.queueClassifications(engine,now),now);assert.equal(counts.commitments,1);assert.equal(counts.counts.gold,1);assert.equal(counts.counts.opportunity,0,'generic outreach waits for the recorded promise');assert.equal(planSession(engine,now,end).actions[0].recommendation.task.id,promise.id);
 assert.match(q.commercialPurpose(engine,eo,engine.tasks.find(t=>t.leadId===eo.id),now).objective,/next step the buyer/);assert.equal(q.commercialPurpose(engine,eo,promise,now),null);
 console.log('PASS: compatible metadata/JSON, independent seven stages/eight readiness, Intelligence and Power Hour share queue precedence/filtering and honest due-action/commitment counts');

 const {bestReserveSupply,activateBestReserve}=require(path.join(dir,'lib/bestReserve.js'));
 const {commercialStamp,saveCommercialSuitability}=require(path.join(dir,'lib/commercialSuitability.js'));
 function assessment(state,company,extra={}){
  saveCommercialSuitability(state,company.id,{classification:'likely',basis:'cross_border_operations',annualFxGBP:'',
   evidence:'Fictional overseas supplier invoices',source:'https://fictional.example/research',sourceDate:date,
   financialReportingDate:'',reason:'Reviewed recurring overseas purchases and scale',attested:true,researchHold:false,
   priority:0,override:'none',overrideReason:'',...extra},commercialStamp(state,company),now);
 }
 const best=fixture(),cold=lead(best,'Fictional high score only',{opportunityScore:100}),
  likely=lead(best,'Fictional likely',{opportunityScore:72}),higher=lead(best,'Fictional higher likely',{opportunityScore:90}),
  proven=lead(best,'Fictional confirmed scale',{opportunityScore:65}),approved=lead(best,'Fictional approved Gold'),
  buyer=lead(best,'Fictional interested buyer'),fx=lead(best,'Fictional buyer-confirmed flows'),
  paused=lead(best,'Fictional research hold');
 assessment(best,likely);assessment(best,higher);
 assessment(best,proven,{classification:'confirmed',basis:'actual_fx',annualFxGBP:'1200000'});
 assessment(best,paused,{researchHold:true});
 record(best,approved,'gold');record(best,fx,'qualified');record(best,buyer,'opportunity');
 const bTask=core.scheduleCallback(best,cold,date,'09:00','Existing promise',cold.contacts[0].id);
 const beforeChoosing=clone(best);
 q.setWorkQueue(best,'best');assert.equal(q.selectedQueue(core.normalize(clone(best))),'best');
 for(const key of ['leads','tasks','activities','readinessHistory','settings'])assert.deepEqual(clone(best[key]),beforeChoosing[key]);
 const sequence=[buyer.id,fx.id,proven.id,higher.id,likely.id,approved.id];
 for(const mode of [0,1,2]){
  best.settings.intelligenceMode=mode;
  const all=mode===1?q.focusDecision(best,evaluate(best,now),now).recommendations.map(r=>r.task):q.legacyWorkTasks(best,now);
  assert.equal(all[0].id,bTask.id);
  assert.deepEqual(clone(all.filter(t=>t.id!==bTask.id).map(t=>t.leadId)),sequence);
  const counts=q.queueCounts(best,all,q.queueClassifications(best,now),now);assert.equal(counts.best,6);assert.equal(counts.commitments,1);
 }
 {
 const bank=fixture();q.setWorkQueue(bank,'best');
 function reserved(company,value,extra={}){
  const row=lead(bank,company,{leadPool:'reserve',opportunityScore:value,sector:'Industrial machinery',...extra});assessment(bank,row);return row;
 }
 const first=reserved('Fictional bank first',92),second=reserved('Fictional bank second',78);
 reserved('Fictional email only',99,{mobile:''});reserved('Fictional unnamed contact',99,{contact:''});
 reserved('Fictional other sector',97,{sector:'Executive recruitment'});reserved('Fictional owned',99,{crmClearance:'hold'});
 const invalid=reserved('Fictional malformed phone',99,{mobile:'abc'});assert.ok(invalid.contacts.length);
 const suppressed=reserved('Fictional suppressed route',99);suppressed.contacts[0].optedOut=true;
 const low=reserved('Fictional below score',30);assert.ok(low);
 bank.meta.industryFocus={enabled:true,category:'machinery',customCategories:[]};
 const unchanged=clone(bank),supply=bestReserveSupply(bank,now),preview=supply.calls[0];
 assert.deepEqual(clone(supply.calls.map(c=>c.lead.id)),[first.id,second.id]);
 assert.equal(supply.total,3);assert.equal(supply.byIndustry.get('recruitment'),1);
 assert.equal(preview.contact.id,first.contacts[0].id);
 assert.equal(preview.phone,core.phoneDial(first.contacts[0].methods.find(m=>m.id===preview.methodId).value));
 assert.deepEqual(clone(bank),unchanged,'preview and scoring never activate a company');
 const custom=clone(bank);custom.sequence=[{type:'email',title:'Email first',delay:0}];assert.equal(bestReserveSupply(custom,now).total,0);
 const stale=clone(bank);stale.leads.find(l=>l.id===first.id).crmClearance='hold';assert.throws(()=>activateBestReserve(stale,preview,now,true),/changed/);
 const changedRoute=clone(bank);changedRoute.leads.find(l=>l.id===first.id).contacts[0].methods.find(m=>m.id===preview.methodId).value='07700900678';
 assert.throws(()=>activateBestReserve(changedRoute,preview,now,true),/changed/);
 assert.equal(changedRoute.leads.find(l=>l.id===first.id).leadPool,'reserve');
 const committed=clone(bank),active=lead(committed,'Fictional Callback Ltd');core.scheduleCallback(committed,active,date,'09:00','Existing promise',active.contacts[0].id);
 assert.throws(()=>activateBestReserve(committed,preview,now,true),/promised action/);
 const started=activateBestReserve(bank,preview,now,true);
 assert.equal(started.company,first.company);assert.equal(started.phone,preview.phone);
 assert.ok(bank.tasks.includes(started.task));assert.equal(started.task.contactId,preview.contact.id);
 assert.throws(()=>activateBestReserve(bank,preview,now,true),/changed/);
 assert.deepEqual(clone(bestReserveSupply(bank,now).calls.map(c=>c.lead.id)),[second.id]);
 assert.equal(q.legacyWorkTasks(bank,now)[0].leadId,first.id);
 assert.equal(bank.activities.filter(a=>a.type==='Call').length,0);assert.equal(bank.settings.reserveAutoActivate,0);
 console.log('PASS: Best leads ranks evidenced interest, qualified FX, reviewed annual FX and Gold across engines; explicit scoped activation rechecks the actual first call');
 }
}finally{fs.rmSync(dir,{recursive:true,force:true});delete global.window}
