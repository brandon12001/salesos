const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),vm=require('node:vm');
const at='2026-11-30T09:00:00Z';class FixedDate extends Date{constructor(...a){super(...(a.length?a:[at]))}static now(){return Date.parse(at)}}let n=0;const sandbox={module:{exports:{}},console,Date:FixedDate,crypto:{randomUUID:()=>`fiction-supply-${++n}`}};vm.runInNewContext(fs.readFileSync('public/legacy/core.js','utf8'),sandbox);const core=sandbox.module.exports;global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-active-supply-')),build=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--rootDir','.','--outDir',dir,'src/lib/activeCallSupply.ts','src/lib/workQueues.ts','src/lib/activityWorkflow.ts'],{encoding:'utf8'});if(build.status)throw Error(build.stdout||build.stderr);
const lib=require(path.join(dir,'src/lib/activeCallSupply.js')),queues=require(path.join(dir,'src/lib/workQueues.js')),elig=require(path.join(dir,'src/lib/intelligence/eligibility.js')),workflow=require(path.join(dir,'src/lib/activityWorkflow.js')),now=new Date(at),date='2026-11-30',clone=v=>JSON.parse(JSON.stringify(v));let seq=0;
function base(){const s=core.newState();Object.assign(s.settings,{coldCallMode:1,kpiFirstMode:0,commercialSuitabilityGate:1,callGoal:100,reserveAutoActivate:0});return s}
function prospect(s,waiting=true){const id=++seq,l=core.createLead(s,{company:'Fictional Supply '+id,sector:'Recruitment & Staffing',contact:'Fictional FD '+id,mobile:'077009'+String(id).padStart(5,'0'),email:'fictional'+id+'@example.invalid',crmClearance:'cleared',crmCheckedAt:date,readiness:1});const call=s.tasks.find(t=>t.leadId===l.id);if(waiting){call.status='completed';call.completedAt='2026-11-25T10:00:00Z';s.activities.push({id:core.uid(),type:'Call',leadId:l.id,contactId:l.contacts[0].id,taskId:call.id,outcome:'No answer',callOutcome:'no_answer',at:'2026-11-25T10:00:00Z',notes:'Fictional history',xp:2});l.sequenceIndex=1;core.addTask(s,l,'email','Fictional routine email','2026-11-26',{origin:'sequence',stepIndex:1,contactId:l.contacts[0].id,methodId:l.contacts[0].methods.find(m=>m.kind==='email').id})}return l}
try{
 const s=base();for(let i=0;i<20;i++)prospect(s,false);for(let i=0;i<100;i++)prospect(s);
 const original=clone(s),plan=lib.activeCallSupplyPlan(s,now);assert.equal(plan.available,20);assert.equal(plan.add.length,80);assert.deepEqual(clone(s),original,'planning is read-only');
 const r=lib.replenishActiveCallSupply(s,now);assert.equal(r.added,80);assert.equal(queues.legacyWorkTasks(s,now).filter(t=>['call','callback'].includes(t.type)).length,100);assert.deepEqual(clone(s.leads),original.leads);assert.deepEqual(clone(s.activities),original.activities);assert.deepEqual(clone(s.settings),original.settings);assert.deepEqual(clone(s.tasks.filter(t=>!lib.isSupplyCall(t))),original.tasks);assert.equal(lib.replenishActiveCallSupply(s,now).added,0);assert.equal(lib.replenishActiveCallSupply(core.normalize(clone(s)),now).added,0);assert.equal(core.checkInvariants(s).length,0);
 const generated=s.tasks.find(lib.isSupplyCall),source=s.tasks.find(t=>t.id===generated.dedupeKey.slice('call-supply:'.length));lib.assertSupplyCallCurrent(s,generated,now);workflow.assertPendingAction(s,generated,now);const oldEmail=clone(source),oldReadiness=clone(s.readinessHistory);core.logCall(s,generated,{outcome:'no_answer'});lib.replenishActiveCallSupply(s,now);assert.deepEqual(clone(source),oldEmail,'call does not mark email sent or change cadence');assert.deepEqual(clone(s.readinessHistory),oldReadiness);assert.equal(s.activities.filter(a=>a.type==='Call'&&Date.parse(a.at)===Date.parse(at)).length,1);assert.equal(s.tasks.filter(t=>t.leadId===generated.leadId&&t.status==='pending'&&t.type==='call').length,0,'preserved email is next action; no parallel call retry chain');
 console.log('PASS: 20 calls + 80 existing routine-work supplements reach 100, preserve emails/history/readiness/reserve/settings, reload idempotence and actual No Answer accounting');
 for(const change of [
  (s,l,t)=>l.crmClearance='hold',(s,l,t)=>l.crmCheckedAt='2026-01-01',(s,l,t)=>l.leadPool='reserve',(s,l,t)=>l.status='Take Me Off the List',(s,l,t)=>l.readiness=3,(s,l,t)=>l.lastMeaningfulAt='2026-11-25T10:00:00Z',(s,l,t)=>l.sequenceState='paused',
  (s,l,t)=>t.isCommitment=true,(s,l,t)=>t.dueTime='10:00',(s,l,t)=>t.dueAt='2026-12-01',(s,l,t)=>t.origin='post_call',
  (s,l,t)=>l.contacts[0].optedOut=true,(s,l,t)=>l.contacts[0].methods.find(m=>m.kind==='mobile').status='invalid',
  (s,l,t)=>core.scheduleCallback(s,l,'2027-01-07','10:00','Fictional agreed future call',l.contacts[0].id),
  (s,l,t)=>core.addTask(s,l,'call','Fictional future call','2026-12-04'),
  (s,l,t)=>core.addTask(s,l,'review','Fictional thoughtful review',date),
  (s,l,t)=>s.activities.find(a=>a.type==='Call').at='2026-11-27T10:00:00Z',
  (s,l,t)=>s.activities.find(a=>a.type==='Call').outcome='Callback requested',
  (s,l,t)=>{s.activities.find(a=>a.type==='Call').outcome='Answered — No Conversation';s.activities.find(a=>a.type==='Call').answerReason='Declined to speak'},
  (s,l,t)=>{for(let j=0;j<2;j++)s.activities.push({...s.activities.find(a=>a.type==='Call'),id:core.uid()})},
  (s,l,t)=>s.activities.splice(s.activities.findIndex(a=>a.type==='Call'),1),
 ]){const test=base(),l=prospect(test),t=test.tasks.find(t=>t.type==='email');change(test,l,t);assert.equal(lib.activeCallSupplyPlan(test,now).add.length,0,String(change))}
 console.log('PASS: warm outcomes, future promises/calls, timed/manual work, two-business-day cadence, three-attempt cap, status/hold/clearance/contact restrictions and never-called people stay excluded');
 {
  const s=base();s.settings.callGoal=2;
  const held=prospect(s,false),buyer=prospect(s,false),waiting=prospect(s);
  const callback=core.scheduleCallback(s,buyer,date,'08:30','Fictional callback',buyer.contacts[0].id);
  const check=(lead,_contact,_type,t)=>lead===held.id||lead===buyer.id&&t?.id!==callback.id?'Check first':'';
  const before=clone(s.tasks);
  const plan=lib.activeCallSupplyPlan(s,now,check);
  assert.equal(plan.available,1);
  assert.deepEqual(clone(plan.add.map(c=>c.lead.id)),[waiting.id]);
  assert.equal(lib.replenishActiveCallSupply(s,now,check).added,1);
  assert.deepEqual(clone(s.tasks.slice(0,before.length)),before);
  const pending=clone(s.tasks),pause=()=> 'Pending review';
  const refill=lib.replenishActiveCallSupply(s,now,pause);
  assert.equal(refill.available,0,'paused supplemental should not count as available');
  assert.equal(refill.cancelled,0,'a temporary hold should not cancel supplemental tasks');
  assert.deepEqual(clone(s.tasks),pending);
 }
 console.log('PASS: scoped supply counts, held supplements left pending and the exact callback protected');
 const duplicate=base(),a=prospect(duplicate),b=prospect(duplicate);b.contacts[0].methods.find(m=>m.kind==='mobile').value=a.contacts[0].methods.find(m=>m.kind==='mobile').value;assert.equal(lib.replenishActiveCallSupply(duplicate,now).added,1,'shared number only once');
 const stale=base(),l=prospect(stale);lib.replenishActiveCallSupply(stale,now);const t=stale.tasks.find(lib.isSupplyCall);core.scheduleCallback(stale,l,'2027-01-07','09:00','Fictional promise',l.contacts[0].id);assert.throws(()=>lib.assertSupplyCallCurrent(stale,t,now),/no longer appropriate/);lib.replenishActiveCallSupply(stale,now);assert.equal(t.status,'cancelled');assert.equal(stale.tasks.find(t=>t.type==='callback').dueAt,'2027-01-07');
 const filters=base();prospect(filters);lib.replenishActiveCallSupply(filters,now);filters.meta.workQueues={version:1,selected:'gold',records:{},events:[]};assert.equal(lib.activeCallSupplyPlan(filters,now).stale.length,0,'view filter does not cancel calls');filters.settings.coldCallMode=0;assert.equal(lib.replenishActiveCallSupply(filters,now).added,0);
 const best=base(),fit=prospect(best),out=prospect(best);
 best.meta.commercialSuitability={version:1,events:[],records:{[fit.id]:{classification:'likely',basis:'cross_border_operations',attested:true,
  sourceDate:date,source:'https://example.invalid',reason:'Fictional recurring overseas payments',evidence:'Supplier invoices'}}};
 queues.setWorkQueue(best,'best');
 assert.deepEqual(clone(lib.activeCallSupplyPlan(best,now).add.map(c=>c.lead.id)),[fit.id]);
 lib.replenishActiveCallSupply(best,now);assert.equal(lib.activeCallSupplyPlan(best,now).available,1);
 assert.ok(best.tasks.some(t=>t.leadId===out.id&&t.type==='email'&&t.status==='pending'));
 const target=base();prospect(target);for(let j=0;j<100;j++)target.activities.push({id:core.uid(),type:'Call',outcome:'No answer',callOutcome:'no_answer',taskId:'fictional-kpi-'+j,leadId:null,at,notes:'Fictional KPI-only dial',xp:0});assert.equal(lib.activeCallSupplyPlan(target,now).add.length,0,'completed dial target stops filling');
 for(const outcome of ['connected','callback','wrong_person','bad_number','optout','answered_no_conversation']){const test=base(),l=prospect(test);lib.replenishActiveCallSupply(test,now);const t=test.tasks.find(lib.isSupplyCall);core.logCall(test,t,{outcome,callbackDate:outcome==='callback'?'2027-01-07':'',reason:outcome==='optout'?'Fictional opt-out':outcome==='answered_no_conversation'?'Declined to speak':'',optoutScope:'contact'});lib.replenishActiveCallSupply(test,now);assert.equal(test.tasks.filter(t=>lib.isSupplyCall(t)&&t.status==='pending').length,0,outcome);assert.equal(test.readinessHistory.length,0);if(outcome==='callback')assert.equal(test.tasks.find(t=>t.type==='callback').dueAt,'2027-01-07')}
 const done=base();prospect(done);lib.replenishActiveCallSupply(done,now);const prepared=done.tasks.find(lib.isSupplyCall);done.tasks.find(t=>t.id===prepared.dedupeKey.slice('call-supply:'.length)).status='completed';assert.throws(()=>lib.assertSupplyCallCurrent(done,prepared,now));lib.replenishActiveCallSupply(done,now);assert.equal(prepared.status,'cancelled');
 const industry=base();prospect(industry);industry.meta.industryFocus={enabled:true,category:'machinery',customCategories:[]};assert.equal(lib.replenishActiveCallSupply(industry,now).added,0);industry.meta.industryFocus.enabled=false;assert.equal(lib.replenishActiveCallSupply(industry,now).added,1);
 const imported=base(),called=prospect(imported);imported.meta.callLogImports={version:1,records:[{key:'fictional-import',date,time:'08:30',number:called.contacts[0].methods.find(m=>m.kind==='mobile').value,durationSeconds:0,hasDuration:false,importedAt:at}]};assert.equal(lib.activeCallSupplyPlan(imported,now).add.length,0);
 console.log('PASS: actual connected/callback/wrong-person/invalid/opt-out/declined outcomes cannot resurrect cold work; completed sources, industry filters and imported same-day phone calls are rechecked');
 const begin=performance.now();for(let j=0;j<5;j++)lib.activeCallSupplyPlan(s,now);assert.ok(performance.now()-begin<1000,'bounded planning remains inexpensive');
 console.log('PASS: shared-number dedupe, stale action guard, future promise preservation, filters/toggle preservation and 100 actual dials stop refill');
}finally{delete global.window;fs.rmSync(dir,{recursive:true,force:true})}

