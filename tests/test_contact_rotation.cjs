const C=require('./core.cjs'), assert=require('node:assert/strict');
function fixture(){
  const s=C.newState();
  const lead=C.createLead(s,{company:'Fictional Rotation Ltd',contact:'First Person',title:'Group FD',mobile:'07700900100',
    email:'first@example.invalid',crmClearance:'cleared',crmCheckedAt:C.today()});
  const first=lead.contacts[0],task=s.tasks.find(t=>t.leadId===lead.id);
  const add=(name,title,mobile)=>C.addContact(s,lead,{name,title,mobile});
  return {s,lead,first,task,add};
}
const pending=s=>s.tasks.filter(t=>t.status==='pending');
const handoff=s=>pending(s).find(t=>t.origin==='contact_rotation');
function miss(s,t){assert.ok(C.logCall(s,t,{outcome:'no_answer'}).ok)}
{
  const {s,lead,first,task,add}=fixture();
  const md=add('Managing Person','Managing Director','07700900200'),cfo=add('Finance Person','C.F.O.','07700900300');
  add('Commercial Person','Commercial Director','07700900400');
  const before=s.activities.length;
  miss(s,task);
  const second=handoff(s);assert.equal(second.contactId,cfo.id);assert.equal(second.methodId,cfo.methods[0].id);
  assert.equal(second.dueAt,C.today());assert.equal(second.isCommitment,false);assert.equal(second.rotationAt,s.activities.at(-1).at);
  assert.equal(s.activities.length,before+1);assert.equal(pending(s).length,1);assert.ok(C.isEligibleTask(s,second));
  assert.equal(C.logCall(s,task,{outcome:'no_answer'}).error,'Task no longer pending.');
  const restored=C.normalize(JSON.parse(JSON.stringify(s)));
  miss(restored,C.getTask(restored,second.id));
  const third=handoff(restored);assert.equal(third.contactId,md.id);
  miss(restored,third);
  assert.equal(handoff(restored),undefined);assert.equal(pending(restored).length,1);
  assert.equal(pending(restored)[0].type,'email');assert.equal(pending(restored)[0].dueAt,C.businessAdd(C.today(),1));
  assert.equal(pending(restored)[0].contactId,first.id);assert.equal(restored.activities.filter(a=>a.type==='Call').length,3);
  assert.equal(lead.stage,'Prospecting');assert.equal(lead.readiness,null);
}
{
  const {s,lead,task,add}=fixture();
  const blocked=add('Suppressed Person','MD','07700900201');
  s.suppression.push({scope:'contact',company:C.companyKey(lead.company),contact:blocked.name.toLowerCase()});
  add('Stale Person','CEO','07700900202').roleStatus='left_company';
  add('Invalid Person','CFO','07700900203').methods[0].status='invalid';
  add('DNC Person','FD','07700900208').methods[0].doNotCall=true;
  add('Wrong Person','Group CEO','07700900204');add('Broken Route','FD','555');
  add('Desk Copy','MD','+44 7700 900100');
  const c=add('Other Route','Head of Finance','+44 7700 900100');
  const direct=C.addMethod(s,lead,c,'phone','02079460111');
  miss(s,task);assert.equal(handoff(s).contactId,c.id);assert.equal(handoff(s).methodId,direct.id);
  C.scheduleCallback(s,lead,C.businessAdd(C.today(),2),'09:00','Agreed follow-up',lead.primaryContactId);
  assert.match(C.rotationTaskReason(s,lead,handoff(s)),/agreed/);
  assert.equal(C.isEligibleTask(s,handoff(s)),false);assert.ok(C.logCall(s,handoff(s),{outcome:'no_answer'}).error);
}
for(const setup of [
  (_,l)=>{l.crmClearance='hold'},(_,l)=>{l.crmCheckedAt=C.addDays(C.today(),-31)},(_,l)=>{l.leadPool='reserve'},
  (s,l)=>{C.addSuppression(s,l,null,'company','Fictional opt-out')},
  (s,l)=>{s.settings.commercialSuitabilityGate=1;s.meta.commercialSuitability={version:1,records:{[l.id]:{classification:'below'}}}},
  (s,l)=>{s.intelligence={version:1,timing:{[l.id]:{notBefore:C.addDays(C.today(),1)}}}},
  (s,l)=>{C.addRepair(s,l,'Referred to a named colleague. Find their details.')},
  (s,l)=>{C.addTask(s,l,'meeting','Agreed meeting',C.addDays(C.today(),2),{isCommitment:true})},
  (_,l)=>{l.lastMeaningfulAt=new Date().toISOString()},
  (_,l)=>{l.fx.flows.push({confidence:'confirmed',amount:1000000})}
]){
  const {s,lead,task,add}=fixture();add('Alternative','CEO','07700900601');setup(s,lead);
  if(task.status==='pending')miss(s,task);
  assert.equal(handoff(s),undefined);
}
{
  const {s,lead,task,add}=fixture();const second=add('Second','MD','07700900222');
  const existing=C.addTask(s,lead,'call','Call second',C.businessAdd(C.today(),2),{origin:'followup',contactId:second.id,methodId:second.methods[0].id});
  const independent=C.addTask(s,lead,'email','Independent email',C.businessAdd(C.today(),5),{origin:'followup',contactId:lead.primaryContactId});
  existing.dedupeKey='call-supply:'+independent.id;
  const original=JSON.stringify(independent);miss(s,task);
  assert.equal(existing.dedupeKey,'rotation:'+task.id+':'+second.id);
  assert.equal(handoff(s).id,existing.id);assert.equal(pending(s).filter(t=>t.type==='call').length,1);
  assert.equal(JSON.stringify(independent),original);
  assert.ok(C.logCall(s,handoff(s),{outcome:'callback',callbackDate:C.businessAdd(C.today(),2)}).ok);
  const promise=pending(s).find(t=>t.isCommitment);assert.equal(promise.contactId,second.id);assert.equal(handoff(s),undefined);
  miss(s,promise);assert.equal(handoff(s),undefined);assert.equal(pending(s).find(t=>t.origin==='callback_retry').contactId,second.id);
}
{
  const {s,task,add}=fixture();add('Second','MD','07700900222');
  s.meta.callLogImports={version:1,records:[{date:C.today(),number:'+44 7700 900222'}]};
  miss(s,task);assert.equal(handoff(s),undefined);assert.equal(pending(s)[0].type,'email');
}
{
  const {s,lead,task,add}=fixture();add('Second','MD','07700900222');
  const existing=C.addTask(s,lead,'call','Call second',C.today(),{origin:'followup',contactId:lead.contacts[1].id});
  C.snoozeTask(s,existing,C.businessAdd(C.today(),4));const date=existing.dueAt;
  miss(s,task);assert.equal(handoff(s),undefined);assert.equal(existing.dueAt,date);
}
for(const outcome of ['gatekeeper','answered_no_conversation','wrong_person','bad_number','connected']){
  const {s,task,add}=fixture();add('Second','MD','07700900222');
  assert.ok(C.logCall(s,task,{outcome}).ok);assert.equal(handoff(s),undefined);
}
console.log('CONTACT ROTATION PASS: immediate named handoff, restored full pass, bounded cadence, route restrictions and commitment priority');
