const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const at='2026-11-23T10:00:00Z';
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[at]))}static now(){return Date.parse(at)}}
let idx=0;const sandbox={module:{exports:{}},console,Date:FixedDate,crypto:{randomUUID:()=>`fiction-${++idx}`}};
vm.runInNewContext(fs.readFileSync('public/legacy/core.js','utf8'),sandbox);
const core=sandbox.module.exports;global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-kpi-first-'));
const compiled=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/kpiFirst.ts','src/lib/workQueues.ts','src/lib/outreach.ts'],{encoding:'utf8'});
if(compiled.status)throw Error(compiled.stdout||compiled.stderr);
const k=require(path.join(dir,'lib/kpiFirst.js')),q=require(path.join(dir,'lib/workQueues.js'));
const {outreachPolicy}=require(path.join(dir,'lib/outreach.js'));
const now=new Date(at),today='2026-11-23',clone=v=>JSON.parse(JSON.stringify(v));
function base(){
 const s=core.newState();s.settings.kpiFirstMode=1;s.settings.intelligenceMode=2;s.settings.coldCallMode=1;s.settings.reserveAutoActivate=0;return s;
}
function company(s,name='Fictional Active Ltd',extra={}){
 return core.createLead(s,{company:name,contact:'Fictional Decision Maker',title:'Finance Director',mobile:'07700900123',email:'fictional@example.invalid',crmClearance:'cleared',crmCheckedAt:today,opportunityScore:75,researchRationale:'Sourced overseas activity being qualified',researchDate:today,researchSources:'https://fictional.example',readiness:1,...extra});
}
function dial(s,i,date=today){s.activities.push({id:'call-'+date+'-'+i,taskId:'logged-task-'+date+'-'+i,leadId:s.leads[0]?.id||null,type:'Call',callOutcome:'no_answer',outcome:'No answer',at:date+'T09:00:00Z',xp:2,notes:''})}
try{
 const s=base(),l=company(s);assert.equal(k.outboundCallsToday(s,now),0);
 const c=l.contacts[0],email=c.methods.find(m=>m.kind==='email'),call=s.tasks.find(t=>t.type==='call');
 assert.ok(call);
 const routine=core.addTask(s,l,'email','Routine company introduction',today,{origin:'manual',contactId:c.id,methodId:email.id});
 const promise=core.addTask(s,l,'email','Agreed urgent introduction',today,{origin:'commitment',isCommitment:true,contactId:c.id,methodId:email.id});
 assert.equal(k.restrictedRoutineEmail(s,routine,now),true);
 assert.equal(k.restrictedRoutineEmail(s,promise,now),false,'explicit commitments are protected');
 assert.equal(q.legacyWorkTasks(s,now).some(t=>t.id===routine.id),false,'routine emails hidden until 100');
 assert.equal(q.legacyWorkTasks(s,now).some(t=>t.id===promise.id),true,'promised email remains visible');
 assert.equal(q.legacyWorkTasks(s,now).some(t=>t.id===call.id),true);
 for(let i=0;i<99;i++)dial(s,i);
 s.activities.push({id:'fake-preview',type:'Task',at:at,outcome:'Copied number',taskId:'preview'});
 s.activities.push({id:'inbound',type:'Call',at:at,outcome:'Incoming call'});
 assert.equal(k.outboundCallsToday(s,now),99,'views and inbound entries do not count');
 assert.equal(k.callKpi(s,now).remainingMinutes,1);
 assert.equal(k.restrictedRoutineEmail(s,routine,now),true);
 dial(s,99);
 assert.equal(k.callKpi(s,now).calls,100);
 assert.equal(k.callKpi(s,now).active,false);
 assert.equal(k.restrictedRoutineEmail(s,routine,now),false);
 assert.equal(q.legacyWorkTasks(s,now).some(t=>t.id===routine.id),true,'full queue resumes after 100 minutes');
 assert.equal(k.callKpi(s,new Date('2026-11-24T10:00:00Z')).remainingMinutes,100,'counter resets on next local day');
 const classic=clone(s);classic.settings.kpiFirstMode=0;classic.settings.coldCallMode=0;assert.equal(k.callKpi(classic,now).enabled,false);assert.equal(q.legacyWorkTasks(classic,now).some(t=>t.id===routine.id),true);
 const minutesOnly=base(),minutesLead=company(minutesOnly,'Fictional Short Call Day Ltd');
 const minutesContact=minutesLead.contacts[0],minutesEmail=minutesContact.methods.find(m=>m.kind==='email');
 const earlyEmail=core.addTask(minutesOnly,minutesLead,'email','Routine follow-up',today,{origin:'manual',contactId:minutesContact.id,methodId:minutesEmail.id});
 for(let i=0;i<40;i++){dial(minutesOnly,i);minutesOnly.activities[minutesOnly.activities.length-1].durationMins=1.5}
 assert.equal(k.callKpi(minutesOnly,now).calls,40);
 assert.equal(k.callKpi(minutesOnly,now).minutes,100);
 assert.equal(k.callKpi(minutesOnly,now).active,false,'40 calls plus 60 recorded minutes achieve the KPI');
 assert.equal(k.restrictedRoutineEmail(minutesOnly,earlyEmail,now),false,'emails unlock at 100 minutes even below 100 calls');
 assert.equal(q.legacyWorkTasks(minutesOnly,now).some(t=>t.id===earlyEmail.id),true);
 assert.equal(k.reserveCallCandidates(minutesOnly,now).length,0);
 const near=base();company(near,'Fictional Nearly Done Ltd');for(let i=0;i<39;i++){dial(near,i);near.activities[near.activities.length-1].durationMins=1.5}
 assert.equal(k.callKpi(near,now).minutes,97.5);
 assert.equal(k.callKpi(near,now).dialsForMinutes,3,'round up minimum additional dials when no more talk time');
 assert.equal(k.callKpi(near,now).active,true);
 console.log('PASS: 100-minute gate, 40-call completion, dynamic dial estimates, daily reset, protected commitments and legacy mode');
 const reserve=base(),a=company(reserve,'Fictional First Active Ltd');
 const ready=company(reserve,'Fictional Reserve Callable Ltd',{leadPool:'reserve',opportunityScore:85});
 const held=company(reserve,'Fictional Salesforce Held Ltd',{leadPool:'reserve',crmClearance:'hold'});
 const stale=company(reserve,'Fictional Stale Clearance Ltd',{leadPool:'reserve',crmCheckedAt:'2026-09-10'});
 const unscored=company(reserve,'Fictional Unscored Ltd',{leadPool:'reserve',opportunityScore:null});
 const emailOnly=company(reserve,'Fictional Email Only Ltd',{leadPool:'reserve'});
 emailOnly.contacts[0].methods=emailOnly.contacts[0].methods.filter(m=>m.kind==='email');
 const optedOut=company(reserve,'Fictional Contact Opted Out Ltd',{leadPool:'reserve'});
 optedOut.contacts[0].optedOut=true;
 const candidates=k.reserveCallCandidates(reserve,now);
 assert.equal(JSON.stringify(candidates.map(l=>l.company)),JSON.stringify(['Fictional Reserve Callable Ltd']));
 const before=clone(reserve),out=k.replenishCallSupply(reserve,now,true);
 assert.equal(out.activated,1);
 assert.equal(ready.leadPool,'active');
 assert.equal(held.leadPool,'reserve');assert.equal(stale.leadPool,'reserve');assert.equal(unscored.leadPool,'reserve');assert.equal(emailOnly.leadPool,'reserve');assert.equal(optedOut.leadPool,'reserve');
 assert.equal(k.reserveCallCandidates(reserve,now).length,0);
 assert.equal(k.replenishCallSupply(reserve,now,true).activated,0,'same reserve lead cannot be activated twice');
 assert.ok(k.callableDueTasks(reserve,now).some(t=>t.leadId===ready.id),'activation creates a callable task');
 assert.equal(k.outboundCallsToday(reserve,now),0,'reserve activation is not a dial');
 assert.equal(reserve.activities.filter(a=>a.type==='Call').length,0);
 assert.equal(held.crmClearance,before.leads.find(l=>l.id===held.id).crmClearance);
 assert.equal(reserve.settings.reserveAutoActivate,0,'no unrelated auto-replenishment setting change');
 const capped=base();capped.settings.reserveActiveCap=1;company(capped,'Fictional Cap Active Ltd');const capReserve=company(capped,'Fictional Cap Reserve Ltd',{leadPool:'reserve',opportunityScore:90});assert.equal(k.replenishCallSupply(capped,now,true).activated,0,'existing active-prospect cap cannot be bypassed');assert.equal(capReserve.leadPool,'reserve');
 console.log('PASS: bounded reserve refill; holds, stale clearance, unscored, email-only and opt-outs remain excluded; no invented dials');
 {
  const s=base(),l=company(s,'Fictional Held Primary Ltd',{leadPool:'reserve'});
  const primary=l.contacts[0],second=core.addContact(s,l,{name:'Fictional CFO',title:'CFO',mobile:'07700900456',email:'cfo@example.invalid'});
  second.roleStatus='decision_maker';
  l.primaryContactId=primary.id;
  const warning={kind:'warning',contactId:primary.id,date:today,fact:'Check current employment.',url:'https://fictional.example/people'};
  const row={lead_id:l.id,company:l.company,company_number:'',checked_on:today,people_checked_on:today,items:[warning]};
  const guard=outreachPolicy(s,{status:'ready',rows:new Map([[l.id,row]])},now).route;
  const before=clone(s);
  assert.equal(guard(l.id,second.id,'call'),'');
  assert.equal(k.reserveStepAllowed(s,l,now,guard),false,'guard exact primary even when the second person is clear');
  assert.equal(k.reserveCallCandidates(s,now,undefined,guard).length,0);
  assert.equal(k.replenishCallSupply(s,now,true,guard).activated,0);
  assert.deepEqual(clone(s),before,'guarded preview and refill leave records unchanged');
  l.primaryContactId=second.id;
  s.sequence=[{type:'email',title:'Intro',delay:0}];
  assert.equal(k.reserveStepAllowed(s,l,now,guard),true,'ordinary replenishment can start with a permitted email');
  assert.equal(k.reserveStepAllowed(s,l,now,(_l,_c,type,t)=>t?.type===type&&type==='email'?'Email paused':''),false);
  assert.equal(k.reserveCallCandidates(s,now,undefined,guard).length,0,'email-first is not a callable refill');
  s.sequence=[{type:'call',title:'Intro',delay:0}];
  const expected=k.readyReserveCall(s,l,now,guard);
  assert.equal(expected.contactId,second.id);
  assert.equal(k.replenishCallSupply(s,now,true,guard).activated,1);
  assert.equal(s.tasks[0].contactId,second.id);
  assert.equal(s.tasks[0].methodId,expected.methodId);
 }
 {
  const s=base(),held=company(s,'Fictional Restricted Ltd'),buyer=company(s,'Fictional Buyer Ltd');
  core.log(s,held,'Call','Meaningful conversation','Do not contact me again.',0,{contactId:held.contacts[0].id,at});
  const callback=core.scheduleCallback(s,buyer,today,'09:00','Agreed callback',buyer.contacts[0].id);
  const p=outreachPolicy(s,{status:'local',rows:new Map()},now);
  const before=clone(s);
  assert.deepEqual(clone(k.callableDueTasks(s,now,p.route).map(t=>t.id)),[callback.id]);
  assert.equal(k.replenishCallSupply(s,now,false,p.route).available,1,'blocked calls cannot mask a shortage');
  assert.deepEqual(clone(s),before,'held work and commitments are preserved');
 }
 console.log('PASS: exact first sequence contact and method, email-first exclusion, scoped holds and promised callback count');
 for(const intelligent of [0,1]){
  const s=base();
  Object.assign(s.settings,{reserveAutoActivate:1,reserveIntelligentRefill:intelligent,reserveSupplyFloor:1,reserveActivationBatch:1});
  const active=company(s,'Fictional Paused Active Ltd');
  const held=company(s,'Fictional Paused Reserve Ltd',{leadPool:'reserve',opportunityScore:95});
  const ready=company(s,'Fictional Eligible Reserve Ltd',{leadPool:'reserve'});
  const paused=s.tasks.find(t=>t.leadId===active.id);
  const rows=new Map([active,held].map(l=>[l.id,{lead_id:l.id,company:l.company,company_number:'',checked_on:today,
   items:[{kind:'warning',date:today,fact:'Check current employment.',contactId:l.contacts[0].id,url:'https://fictional.example/people'}]}]));
  const p=outreachPolicy(s,{status:'ready',rows},now);
  const result=core.autoReplenishReserve(s,l=>k.reserveStepAllowed(s,l,now,p.route),t=>!p.task(t));
  assert.equal(result.activated,1,'a held call cannot satisfy the floor');
  assert.equal(ready.leadPool,'active');
  assert.equal(held.leadPool,'reserve','held highest score must be skipped');
  assert.equal(paused.status,'pending');
 }
 console.log('PASS: legacy and intelligent reserve replenishment honour exact route and task holds');
 const full=base();company(full,'Fictional Complete Ltd');const high=company(full,'Fictional Waiting Reserve Ltd',{leadPool:'reserve',opportunityScore:90});for(let i=0;i<100;i++)dial(full,i);assert.equal(k.replenishCallSupply(full,now,true).activated,0,'no KPI supply activation after target');assert.equal(high.leadPool,'reserve');
 console.log('PASS: completion stops KPI replenishment and preserves acquisition states');
 const manual=base(),ml=company(manual,'Fictional Manual Calling Ltd'),mc=ml.contacts[0];const emailTask=core.addTask(manual,ml,'email','Routine manual email',today,{contactId:mc.id});const keep=core.scheduleCallback(manual,ml,today,'09:00','Protected manual callback',mc.id);const original=clone(manual);
 k.setColdCallMode(manual,false);assert.equal(k.callKpi(manual,now).active,false);assert.equal(k.restrictedRoutineEmail(manual,emailTask,now),false);assert.ok(q.legacyWorkTasks(manual,now).some(t=>t.id===emailTask.id));assert.equal(q.legacyWorkTasks(manual,now)[0].id,keep.id);assert.deepEqual(clone(manual.leads),original.leads);assert.deepEqual(clone(manual.tasks),original.tasks);assert.deepEqual(clone(manual.activities),original.activities);assert.deepEqual(clone(manual.settings),{...original.settings,kpiFirstMode:0,coldCallMode:0});
 k.setColdCallMode(manual,true);assert.equal(manual.settings.kpiFirstMode,0);assert.equal(q.legacyWorkTasks(manual,now).some(t=>t.id===emailTask.id),false);for(let i=0;i<101;i++)dial(manual,i);assert.equal(k.callKpi(manual,now).complete,true);assert.equal(manual.settings.coldCallMode,1);assert.equal(q.legacyWorkTasks(manual,now).some(t=>t.id===emailTask.id),false,'manual call focus stays on after the minute target');k.setColdCallMode(manual,false);assert.equal(k.outboundCallsToday(manual,now),101);assert.equal(manual.settings.reserveAutoActivate,0);
 console.log('PASS: explicit Cold Call Mode overrides legacy minute gate, full queue at zero minutes, calls-only beyond target, unchanged records/settings and protected promises');

}catch(error){console.error(error);process.exitCode=1}
