const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),os=require('node:os'),path=require('node:path');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-recovery-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/salesManager.ts'],{stdio:'inherit'});
 const {recoveryReviews}=require(path.join(dir,'lib/salesManager.js'));
 const {recordQueueEvidence,queueStamp}=require(path.join(dir,'lib/workQueues.js'));
 const now=new Date('2026-12-23T10:00:00'),day='2026-12-23';
 const rows=(s,t=now)=>{
  const before=JSON.stringify(s),result=recoveryReviews(s,t);
  assert.equal(JSON.stringify(s),before);
  assert.equal(new Set(result.map(r=>r.lead.id)).size,result.length);
  return result;
 };
 const state=()=>{const s=core.newState();Object.assign(s.settings,{coldCallMode:1,intelligenceMode:2});s.meta.workQueues={version:1,selected:'best',records:{},events:[]};return s};
 const add=(s,company='Fictional Ltd')=>{
  const l=core.createLead(s,{company,contact:'Fictional FD',mobile:'07700900123',readiness:1,crmClearance:'cleared',crmCheckedAt:day});
  s.tasks=s.tasks.filter(t=>t.leadId!==l.id);return l;
 };
 const note=(s,l,notes,date='2026-12-21',outcome='Meaningful conversation',type='Call',contactId=l.contacts[0].id)=>core.log(s,l,type,outcome,notes,0,{contactId,at:date+'T09:00:00'});
 const task=(s,l,type='call',due=day,extra={})=>core.addTask(s,l,type,'Fictional task',due,{contactId:l.contacts[0].id,origin:'sequence',...extra});
 {
  const s=state(),l=add(s);
  Object.assign(l,{researchRationale:'Payment delayed',notes:'Application submitted',opportunityScore:100,readiness:7});
  note(s,l,'Asked for a comparison','2026-12-20','Sent','Email');
  note(s,l,'First payment pending','2026-12-20','No answer');
  note(s,l,'Remove me','2027-01-01');
  task(s,l);
  assert.equal(rows(s).length,0,'research, raw scores, future evidence and misses cannot create opportunities');
  note(s,l,'Email bounced.');
  note(s,l,'Sent another email','2026-12-22','Sent','Task');
  assert.match(rows(s)[0].title,/bounced/);
  note(s,l,'Wants a quote','2026-12-23');
  assert.equal(rows(s)[0].section,'revenue');
  note(s,l,'Do not contact','2026-12-20');
  assert.match(rows(s)[0].title,/restriction/,'a newer pricing clue never removes a reported stop');
  l.contacts[0].optedOut=true;
  assert.equal(rows(s)[0].section,'caution');
  for(const status of ['Closed Lost','Disqualified','Take Me Off the List','Negative Nurture']){l.status=status;assert.equal(rows(s).length,0)}
  l.status='Active';l.stage='First Trade';assert.equal(rows(s).length,0);
 }
 {
  const s=state(),l=add(s);l.leadPool='reserve';
  note(s,l,'First payment delayed.');
  for(const date of ['2026-12-22','2026-12-23'])note(s,l,'',date,'No answer');
  note(s,l,'Checking the paperwork','2026-12-23','Note','Note');
  const r=rows(s)[0];assert.match(r.block,/reserve/);assert.match(r.title,/payment/);assert.equal(r.source.text,'First payment delayed.');
  assert.equal(r.opportunity,false);
  l.leadPool='active';l.crmClearance='hold';
  assert.match(rows(s)[0].block,/hold/);
  l.crmClearance='cleared';task(s,l,'email','2027-01-01');
  assert.match(rows(s)[0].title,/payment/,'future cold work does not hide a payment');
  note(s,l,'Call back in February','2026-12-23');
  assert.equal(rows(s)[0].section,'caution');
 }
 {
  const s=state(),l=add(s);
  const promise=task(s,l,'callback','2027-01-05',{isCommitment:true,dueTime:'10:00',origin:'commitment'});
  assert.equal(rows(s).length,0,'valid future arrangement does not prompt early contact');
  l.crmCheckedAt='2026-12-01';assert.match(rows(s)[0].reason,/expire/);
  l.crmCheckedAt='2026-11-01';assert.match(rows(s)[0].block,/Salesforce/);
  task(s,l,'email');assert.match(rows(s)[0].title,/competing/);
  const later=task(s,l,'meeting','2027-01-07',{isCommitment:true});
  assert.deepEqual(rows(s)[0].commitments.map(t=>t.id),[promise.id,later.id]);
  promise.dueAt=day;
  assert.match(rows(s)[0].reason,/today/);
  assert.match(rows(s,new Date('2026-12-23T10:01:00'))[0].reason,/passed/);
  promise.status='completed';later.dueAt='2026-12-20';
  assert.match(rows(s)[0].action,/meeting happened/);
  l.contacts[0].optedOut=true;assert.equal(rows(s)[0].section,'caution');
 }
 {
  const s=state(),l=add(s);
  const meeting=task(s,l,'meeting','2027-01-04',{origin:'stage',dueTime:'17:20'});
  note(s,l,'Buyer cancelled the meeting.','2026-12-22','Note','Note');
  assert.match(rows(s)[0].title,/meeting status/);
  s.activities=[];meeting.dueAt=day;
  task(s,l,'email');
  assert.match(rows(s)[0].title,/competing/);
  const untimed=task(s,l,'callback',day,{origin:'commitment'});
  assert.equal(rows(s)[0].task.id,untimed.id);
  note(s,l,'Please remove me.','2026-12-22','Answered — No Conversation');
  assert.match(rows(s)[0].title,/restriction/);
 }
 {
  const s=state(),l=add(s);
  core.logCall(s,task(s,l),{outcome:'wrong_person',referredName:'Fictional Director'});
  const repair=s.tasks.find(t=>t.origin==='repair');
  repair.createdAt='2026-12-22T17:00:00Z';
  assert.match(rows(s)[0].title,/referral/);
  assert.match(rows(s)[0].excerpt,/Fictional Director/);
  repair.status='completed';
  assert.equal(rows(s).length,0);
  l.contacts[0].roleStatus='unknown';
  const deal=task(s,l,'deal');deal.status='completed';
  const event=note(s,l,'Awaiting a signature.','2026-12-22','Deal action completed','Task');
  event.taskId=deal.id;
  assert.match(rows(s)[0].title,/application/);
 }
 {
  const s=state(),l=add(s);l.crmCheckedAt='2026-11-01';
  recordQueueEvidence(s,l.id,{category:'opportunity',evidence:'Buyer asked to evaluate terms',contactId:l.contacts[0].id,observedAt:'2026-12-09',attested:true},queueStamp(s,l),now);
  const r=rows(s)[0];assert.match(r.block,/Salesforce/);assert.match(r.reason,/No next action/);assert.equal(r.opportunity,true);
  l.crmCheckedAt=day;const saved=task(s,l,'deal','2027-01-05',{origin:'opportunity'});
  assert.equal(rows(s).length,0);
  saved.dueAt='2026-12-02';assert.match(rows(s)[0].reason,/progression/);
  const b=add(s,'Fictional Onboarding');b.stage='Onboarding';
  const c=add(s,'Fictional Account');c.stage='Account Open';
  const d=add(s,'Fictional Deadline');task(s,d,'meeting',day);
  const e=add(s,'Fictional Stop');note(s,e,'Please remove me.');
  assert.deepEqual(rows(s).map(r=>r.section),['caution','schedule','revenue','revenue','followup']);
  assert.equal(rows(s)[1].lead.id,d.id);
  s.settings.intelligenceMode=1;
  assert.equal(rows(s).length,5);
  console.log('PASS: read-only recovery across cold filters, reserve, holds, expiry, competing tasks, real commitments, opt-outs and missed attempts');
 }
}finally{fs.rmSync(dir,{recursive:true,force:true})}
