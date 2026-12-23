const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),os=require('node:os'),path=require('node:path');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-book-coach-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/bookCoach.ts'],{stdio:'inherit'});
 const {bookCoach}=require(path.join(dir,'lib/bookCoach.js'));
 const {recoveryReviews}=require(path.join(dir,'lib/salesManager.js'));
 const {recordQueueEvidence,queueStamp,setWorkQueue}=require(path.join(dir,'lib/workQueues.js'));
 const now=new Date('2026-12-23T10:00:00'),day='2026-12-23';
 function fixture(){
  const s=core.newState(),l=core.createLead(s,{company:'Fictional Ltd',contact:'Fictional FD',mobile:'07700900123',readiness:1,crmClearance:'cleared',crmCheckedAt:day});
  s.tasks=[];
  const add=(type,date,time)=>core.addTask(s,l,type,'Private task',date,{contactId:l.contacts[0].id,origin:'sequence',dueTime:time});
  const t=add('call',day,'');
  const note=(text,date='2026-12-21',outcome='Meaningful conversation',type='Call')=>core.log(s,l,type,outcome,text,0,{contactId:l.contacts[0].id,at:date+'T09:00:00'});
  function read(){
   const before=JSON.stringify(s);
   const coach=bookCoach(s,l,recoveryReviews(s,now).find(r=>r.lead.id===l.id),now);
   assert.equal(JSON.stringify(s),before);
   assert.doesNotMatch(coach.handover,/Private|Fictional|07700900123|@|85000|secret/i);
   return coach;
  }
  return {s,l,t,add,note,read};
 }
 {
  const {l,read}=fixture();
  const defaultQuestion=read().question;
  const flow={confidence:'confirmed',amount:85000,currency:'GBP',period:'annual'};
  l.fx.flows=['GBP/GBP','ABC/XYZ','ABC/GBP','GBP/XYZ','GBP/',''].map(pair=>({...flow,pair}));
  l.fx.flows.push({...flow,amount:Infinity,pair:'USD/GBP'});
  assert.equal(read().question,defaultQuestion);
  l.fx.flows.push({...flow,pair:' eur / Gbp '});
  assert.match(read().question,/EUR\/GBP/);
 }
 {
  const {s,l,read,add}=fixture();
  recordQueueEvidence(s,l.id,{category:'small_business',contactId:'',observedAt:day,evidence:'',attested:false},queueStamp(s,l),now);
  assert.equal(read().internal,true);
  assert.match(read().warning,/Small Business/);
  setWorkQueue(s,'small_business');
  assert.equal(read().internal,true);
  add('callback','2026-12-28','11:15');
  assert.match(read().handover,/Callback · 2026-12-28 11:15/);
 }
 {
  const {s,l,read}=fixture();
  const record={researchHold:true,reason:'Private @secret'};
  s.meta.commercialSuitability={version:1,records:{[l.id]:record},events:[]};
  assert.equal(read().internal,true);
  assert.match(read().warning,/research hold/);
  l.fx.flows=[{confidence:'confirmed',amount:85000,pair:'ABC/XYZ'}];
  assert.equal(read().internal,true);
  record.override='allow';
  assert.equal(read().internal,true);
  record.overrideReason='Private review completed';
  assert.equal(read().internal,false);
  record.override='exclude';
  assert.equal(read().internal,true);
 }
 {
  const {l,read}=fixture();
  l.currenciesConfirmed='GBP; USD';
  assert.match(read().question,/USD/);
  l.fx.products=['Forwards'];
  assert.match(read().question,/hedge/);
  assert.doesNotMatch(read().handover,/USD/);
 }
 {
  const {l,read,note}=fixture();
  l.fx.flows=[{confidence:'estimated',amount:85000,pair:'CAD/GBP'}];
  assert.equal(read().internal,false);
  assert.doesNotMatch(read().question,/CAD/);
  l.fx.flows[0].confidence='confirmed';
  assert.match(read().question,/CAD\/GBP/);
  l.barrier='Private issue @secret';
  note('Asked for a quote of 85000. Private @secret.');
  note('Stop calling','2026-12-22','No answer');
  note('First payment','2026-12-22','Sent','Email');
  note('No contact','2026-12-24');
  const coach=read();
  assert.match(coach.question,/price/);
  assert.match(coach.handover,/Blocker recorded/);
  assert.match(coach.context,/1 unanswered call/);
  assert.equal(coach.note.at,'2026-12-21');
  assert.match(coach.note.text,/Asked for a quote/);
  note('Do not call again','2026-12-22');
  assert.equal(read().internal,true);
  assert.match(read().warning,/restriction/);
 }
 {
  const {read,add,l}=fixture();
  const cb=add('callback','2026-12-28','11:15');
  assert.match(read().handover,/Callback · 2026-12-28 11:15/);
  assert.equal(read().internal,true);
  cb.dueAt='2026-12-22';
  assert.match(read().warning,/missed/);
  cb.dueTime='09:30 secret';
  assert.match(read().handover,/Check date/);
  cb.dueTime='';cb.type='meeting';
  assert.match(read().objective,/meeting outcome/);
  l.crmClearance='hold';
  assert.match(read().handover,/Ownership on hold/);
 }
 for(const [props,reason] of [[{leadPool:'reserve'},/reserve/],[{crmCheckedAt:'2025-12-23'},/clearance/],[{status:'Take Me Off the List'},/restriction/],[{status:'Negative Nurture'},/active prospecting/],[{stage:'First Trade'},/complete/]]){
  const {l,read}=fixture();
  Object.assign(l,props);assert.equal(read().internal,true);assert.match(read().warning,reason);
 }
 {
  const {l,read,s}=fixture();
  l.contacts[0].methods[0].doNotCall=true;
  assert.equal(read().internal,true);
  l.contacts[0].optedOut=true;
  assert.match(read().warning,/restricted/);
  s.tasks=[];l.stage='Account Open';
  assert.match(read().handover,/No pending task/);
  assert.match(read().question,/settlement/);
  l.stage='Onboarding';
  assert.match(read().question,/application/);
 }
 for(const [text,pattern] of [['Please call back next quarter',/window/],['Email bounced',/address/],['Not interested',/declined/],['Referred to finance',/controls FX/],['Meeting pending',/attendee/],['Application sent',/application/],['First payment pending',/settlement/]]){
  const {note,read}=fixture();
  note(text,day,'Saved','Note');
  const coach=read();
  assert.equal(coach.internal,true);
  assert.match(coach.question,pattern);
 }
 console.log('Book coach checks passed.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
