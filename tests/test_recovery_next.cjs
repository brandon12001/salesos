const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-next-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/salesManager.ts'],{stdio:'inherit'});
 const {recoveryReviews,recoveryHold,recoveryPriority}=require(path.join(dir,'lib/salesManager.js'));
 const {buyerSignal,buyerWillRespond}=require(path.join(dir,'lib/buyerSignals.js'));
 const now=new Date('2026-12-24T11:00:00'),today='2026-12-24';
 function setup(){
  const s=core.newState(),l=core.createLead(s,{company:'Example Recycling Ltd',contact:'Example Director',mobile:'07700900121',email:'example@fictional.example',crmClearance:'cleared',crmCheckedAt:today});
  const id=l.contacts[0].id;
  s.tasks=[];
  const add=(type='call',date=today,opts={})=>core.addTask(s,l,type,'Example follow-up',date,{origin:'sequence',contactId:id,...opts});
  const note=(text,at='2026-12-20',outcome='Meaningful conversation',type='Call',contactId=id)=>core.log(s,l,type,outcome,text,0,{contactId,at:at+'T10:00:00'});
  const plan=(when=now,full=true)=>{
   const before=JSON.stringify(s),rows=recoveryReviews(s,when,undefined,full);
   assert.equal(JSON.stringify(s),before,'read-only');
   assert.ok(rows.length<=1,'one row per company');
   return rows[0];
  };
  return {s,l,id,note,add,plan};
 }
 {
  const {add,note,plan}=setup();
  const a=add('deal','2026-12-11',{origin:'progression'}),b=add('deal',today,{origin:'stage',dueTime:'09:30'});
  add('deal',today,{origin:'manual'});
  add('deal','2026-12-20').status='completed';
  const cold=add('email');
  note('Agreed to a rate comp on their next trade.');
  note('Left a voicemail','2026-12-22','No answer');
  const row=plan();
  assert.equal(row.section,'revenue');
  assert.deepEqual(row.overdueDeals.map(t=>t.id),[a.id,b.id]);
  assert.equal(row.missingNext,false);
  assert.equal(recoveryPriority(row,a,now),1);
  assert.ok(recoveryHold(row,cold));
  assert.equal(recoveryHold(row,b),'');
  const booked=add('callback','2026-12-29',{origin:'commitment',isCommitment:true});
  assert.equal(plan().task.id,booked.id);
  assert.deepEqual(plan().overdueDeals.map(t=>t.id),[a.id,b.id]);
  assert.equal(recoveryPriority(plan(),booked,now),5);
  assert.equal(recoveryPriority(plan(),a,now),2);
 }
 {
  const {note,add,plan}=setup();
  note("He said he'd call back in five minutes.",'2026-12-19','Callback requested');
  const call=add('callback','2026-12-19',{origin:'commitment',isCommitment:true});
  note('Opened an email draft','2026-12-22','Draft','Note');
  const row=plan();
  assert.equal(row.inbound,true);
  assert.equal(row.overdueCommitments[0].id,call.id);
  assert.match(recoveryHold(row,call),/respond/);
  assert.equal(recoveryPriority(row,call,now),5);
  assert.ok(recoveryHold(row,add('email')));
  assert.equal(recoveryHold(row,add('review')),'');
  assert.equal(buyerSignal("Said he’s call back in 5 mins").kind,'wait');
  assert.ok(buyerWillRespond('She will call me later.'));
  assert.equal(buyerWillRespond('He asked me to call him back.'),false);
  assert.equal(buyerWillRespond('I will call her back.'),false);
 }
 {
  const {note,add,plan}=setup();
  note('Agreed to a call in January.');
  const call=add('callback','2027-01-04',{createdAt:'',origin:'commitment',isCommitment:true,dueTime:'10:00'});
  call.createdAt='2026-12-20T11:00:00';
  const cold=add('email');
  assert.ok(recoveryHold(plan(),cold));
  const jan=new Date('2027-01-04T10:00:00');
  assert.equal(recoveryHold(plan(jan),call),'');
  assert.equal(recoveryPriority(plan(jan),call,jan),0);
  assert.equal(plan(jan).overdueCommitments.length,0);
  note('Asked for a callback in February.','2026-12-23','Callback requested');
  assert.ok(recoveryHold(plan(jan),call));
  assert.equal(plan(jan).section,'caution');
 }
 {
  const {add,note,plan}=setup();
  note('Call me back on 4th January 2027 at 2:30pm.','2026-12-20','Callback requested');
  const call=add('callback','2027-01-04',{origin:'commitment',isCommitment:true,dueTime:'14:30'});
  call.createdAt='2026-12-20T11:00:00';
  const jan=new Date('2027-01-04T14:30:00');
  assert.equal(recoveryPriority(plan(jan),call,jan),0);
  assert.ok(recoveryHold(plan(jan),{...call,dueTime:'13:30'}));
  assert.ok(recoveryHold(plan(jan),{...call,dueAt:'2027-01-02'}));
  assert.ok(recoveryHold(plan(jan),{...call,dueAt:'2028-01-04'}));
 }
 {
  const {s,l,add,plan}=setup();
  const future=add('callback','2027-01-06',{origin:'commitment',isCommitment:true});
  assert.equal(plan(now,false),undefined);
  assert.ok(recoveryHold(plan(),{...future,isCommitment:false,origin:'sequence',type:'call'}));
  future.status='completed';
  s.intelligence={version:1,commercial:{},events:[],timing:{[l.id]:{notBefore:'2027-01-01',notAfter:'2027-01-15'}}};
  const email=add('email');
  assert.match(recoveryHold(plan(),email),/window/);
  assert.equal(recoveryHold(plan(new Date('2027-01-10T12:00:00')),email),'');
  assert.ok(recoveryHold(plan(new Date('2027-01-18T12:00:00')),email));
 }
 {
  const {add,note,plan}=setup();
  note('Reviewed how they pay suppliers.');
  add('research');
  add('call');
  assert.equal(plan().missingNext,true);
  assert.equal(plan().opportunity,false);
  const specific=add('email',today,{origin:'opportunity'});
  assert.equal(plan().missingNext,false);
  assert.equal(recoveryPriority(plan(),specific,now),2);
 }
 {
  const {add,note,plan}=setup();
  note('Email bounced.');
  note('Asked for a quote','2026-12-21','Saved note','Note');
  const call=add('call'),mail=add('email');
  assert.equal(recoveryHold(plan(),call),'');
  assert.ok(recoveryHold(plan(),mail));
  assert.equal(recoveryHold(plan(),{...mail,contactId:'other'}),'');
  note('Please remove us.','2026-12-22');
  assert.ok(recoveryHold(plan(),{...call,contactId:'other'}));
 }
 {
  const {add,note,plan}=setup();
  note('Agreed to a call in January.');
  note('Email bounced.','2026-12-21');
  const call=add('call'),mail=add('email');
  const row=plan();
  assert.deepEqual(row.instructions.map(x=>x.signal.kind),['bounce','wait']);
  assert.match(recoveryHold(row,call),/timing/);
  assert.match(recoveryHold(row,mail),/bounced/);
  assert.equal(recoveryHold(row,{...call,contactId:'other'}),'');
  note('Wants a quote.','2026-12-22');
  assert.match(recoveryHold(plan(),call),/timing/);
  note('Asked me to call back.','2026-12-23','Callback requested');
  const promise=add('callback',today,{origin:'commitment',isCommitment:true});
  promise.createdAt='2026-12-23T11:00:00';
  assert.equal(recoveryHold(plan(),promise),'','new direct callback replaces old timing');
  assert.ok(plan().instructions.some(x=>x.signal.kind==='bounce'),'a new callback does not fix the address');
  assert.ok(recoveryHold(plan(),mail));
 }
 {
  const {add,note,plan}=setup();
  note('Email bounced. He said he would call me back in January.');
  const call=add('call'),mail=add('email');
  assert.equal(plan().inbound,true);
  assert.match(recoveryHold(plan(),call),/respond/);
  assert.match(recoveryHold(plan(),mail),/bounced/);
  note('Asked me to call back.','2026-12-21','Callback requested','Call','other');
  note('Asked me to call back.','2026-12-22','Saved note','Note');
  assert.match(recoveryHold(plan(),call),/respond|timing/);
  assert.ok(plan().instructions.some(x=>buyerWillRespond(x.source.text)),'other contacts and administrative notes cannot clear timing');
  note('Asked me to call back.','2026-12-23','Callback requested');
  assert.equal(plan().inbound,false);
  const promise=add('callback',today,{origin:'commitment',isCommitment:true});
  promise.createdAt='2026-12-23T11:00:00';
  assert.equal(recoveryHold(plan(),promise),'');
 }
 {
  const {add,note,plan}=setup();
  note('Email bounced.');
  note('Asked for a quote.','2026-12-21');
  assert.equal(plan().section,'revenue');
  assert.match(recoveryHold(plan(),add('email',today,{origin:'manual'})),/bounced/);
 }
 {
  const {add,note,plan}=setup();
  add('meeting','2027-01-05',{origin:'commitment',isCommitment:true});
  note('Meeting invite sent.');
  assert.equal(plan(now,false).title,'Check the meeting status');
  note('Internal colleague accepted the invite.','2026-12-21');
  assert.equal(plan(now,false).title,'Check the meeting status');
  note('The buyer accepted the invite.','2026-12-22');
  assert.equal(plan(now,false),undefined);
 }
 for(const message of ['Referred to treasury.','Asked for a quote.']){
  const {add,note,plan}=setup();
  note(message);
  const row=plan();
  for(const origin of ['intelligence','email_mode']){
   for(const type of ['email','call','linkedin_connect','linkedin_message']){
    const t=add(type,today,{origin});
    assert.ok(recoveryHold(row,t),'generated '+type+' must wait for '+message);
    assert.equal(recoveryPriority(row,t,now),5);
   }
  }
  assert.equal(recoveryHold(row,add('review',today,{origin:'intelligence'})),'');
  assert.equal(recoveryHold(row,add('callback',today,{origin:'commitment',isCommitment:true})), '');
 }
 {
  const {add,plan}=setup();
  const review=add('deal',today,{origin:'progression'});
  assert.equal(recoveryPriority(plan(),review,now),3);
  assert.equal(recoveryPriority(undefined,add('call'),now),4);
  review.status='cancelled';
  assert.equal(plan(),undefined);
 }
 {
  const {s,l,add,note,plan}=setup();
  note('Buyer interested in a comparison.');
  s.meta.workQueues={version:1,selected:'recommended',events:[],records:{[l.id]:{category:'opportunity',contactId:l.contacts[0].id,
   attested:true,evidence:'Buyer requested a price comparison.',observedAt:'2026-12-21',at:'2026-12-21T11:00:00Z',interestBaseline:'',researchBaseline:'',fxBaseline:''}}};
  const call=add(),mail=add('email'),row=plan();
  assert.ok(row.opportunity);assert.equal(recoveryHold(row,call),'');assert.ok(recoveryPriority(row,call,now)<4);
  assert.ok(recoveryHold(row,mail));assert.ok(recoveryHold(row,{...call,contactId:'other'}));
  add('deal','2026-12-28',{origin:'opportunity'});
  assert.ok(recoveryHold(plan(),call));
 }
 console.log('PASS: overdue reviews, distinct callback direction, dates, scope, missing steps, protected timing and recovery ordering.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
