const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),os=require('node:os'),path=require('node:path');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-weekly-learning-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/weeklyLearning.ts','src/lib/intelligence/actions.ts'],{stdio:'inherit'});
 const {questions,learningReport,focusQuestion,recordDiscussion,changeLearning}=require(path.join(dir,'lib/weeklyLearning.js'));
 const {evaluate}=require(path.join(dir,'lib/intelligence/engine.js'));
 const {prepareAction}=require(path.join(dir,'lib/intelligence/actions.js'));
 const start=new Date('2026-03-25T09:00:00Z'),last=new Date('2026-03-31T22:59:59Z'),end=new Date('2026-03-31T23:00:00Z');
 const summary=(s,now=start)=>learningReport(s,now);
 const change=(s,kind,now=start,question='flow')=>changeLearning(s,summary(s,now).stamp,{kind,question},now);
 const copy=s=>JSON.parse(JSON.stringify(s));
 const restore=s=>core.normalize(copy(s));
 const task=(s,l,c=l.contacts[0])=>core.addTask(s,l,'call','Fictional dial','2026-03-25',{contactId:c.id,origin:'sequence'});
 function pair(s){
  const n=s.leads.length+1;
  const l=core.buildLead({id:'company-'+n,company:'Fictional '+n,contact:'Example buyer',mobile:'07700900123',readiness:1,crmClearance:'cleared',crmCheckedAt:'2026-03-25'});
  s.leads.push(l);
  return {l,t:task(s,l)};
 }
 function trial(){
  const s=core.newState();
  change(s,'start');
  // Fix the random seed only in this fictional workspace for repeatable groups.
  s.meta.weeklyLearning.trial.id='52683fa9-2623-4f05-9278-d61cae81aa51';
  return s;
 }
 function submit(s,p,outcome,interested=false,now=start,override={}){
  const {l,t}=p,before=copy(s),preview=before.tasks.find(x=>x.id===t.id);
  const ticket=focusQuestion(s,l,t,now).ticket;
  assert.ok(ticket,'must be offered on this routine call');
  const actual=override.actual||t;
  const r=core.logCall(s,actual,{outcome,notes:'Private example note',reason:'Test reason',
   callbackDate:['callback','meeting_booked'].includes(outcome)?'2026-04-06':''});
  assert.equal(r.ok,true);
  const a=s.activities.slice(before.activities.length).find(a=>a.taskId===actual.id&&a.type==='Call');
  a.at=actual.completedAt=now.toISOString();
  const count=s.activities.length;
  const log=()=>recordDiscussion(s,before,preview,actual,{...ticket,...override.ticket},interested,now);
  log();log();
  assert.equal(s.activities.length,count,'recording never invents an activity');
  return {a,ticket};
 }
 const total=(r,key)=>r.usual[key]+r.test[key];
 {
  const s=core.newState(),{l,t}=pair(s),initial=summary(s);
  assert.equal(initial.report,null);
  assert.equal(initial.baseline,null);
  assert.equal(initial.until,'2026-03-31');
  assert.deepEqual(focusQuestion(s,l,t,start),{});
  assert.throws(()=>change(s,'start',start,'unknown'));
  assert.equal(s.meta.weeklyLearning,undefined);
  change(s,'start');
  assert.throws(()=>changeLearning(s,initial.stamp,{kind:'finish'},start));
  assert.throws(()=>change(s,'start'));
  assert.throws(()=>change(s,'adopt'));
  assert.throws(()=>change(s,'extend'));
  assert.throws(()=>change(s,'reset'));
  const second=core.addContact(s,l,{name:'Example colleague'}),next=task(s,l,second);
  const before=JSON.stringify(s),offer=focusQuestion(s,l,t,start);
  assert.ok(['usual','test'].includes(offer.ticket.arm));
  assert.equal(offer.text,offer.ticket.arm==='test'?questions.flow.text:undefined);
  assert.equal(focusQuestion(s,l,next,start).ticket.arm,offer.ticket.arm);
  assert.deepEqual(focusQuestion(s,l,t,last),offer);
  recordDiscussion(s,copy(s),t,t,offer.ticket,true,start);
  assert.equal(JSON.stringify(s),before,'looking at a task or opening a dialog cannot enrol a company');
  assert.equal(summary(s,last).report.running,true);
  assert.equal(summary(s,end).report.running,false,'London midnight across the spring clock change');
  assert.deepEqual(focusQuestion(s,l,t,end),{});
  assert.deepEqual(summary(restore(s)),summary(s));
  change(s,'extend',end);
  assert.equal(summary(s,end).report.end,'2026-04-07');
  assert.equal(summary(s,end).report.weeks,2);
  assert.deepEqual(focusQuestion(s,l,t,end),offer);
  submit(s,{l,t},'connected',true,end);
  change(s,'finish',end);
  const stopped=summary(s,end);
  assert.equal(stopped.report,null);
  assert.equal(stopped.history[0].stopped,true);
  assert.equal(stopped.history[0].adopted,false);
  assert.equal(total(stopped.history[0],'companies'),1);
  assert.equal(stopped.baseline,null);
  assert.doesNotMatch(JSON.stringify(s.meta.weeklyLearning),/Private|company-|samples/);
 }
 {
  const s=trial(),{l,t}=pair(s);
  for(const props of [{type:'email'},{type:'callback'},{origin:'callback_retry'},{origin:'manual'},{isCommitment:true},{dueTime:'12:00'},{fridayCallDate:'2026-03-27'},{contactId:null},{status:'completed'},{demo:true}]){
   assert.deepEqual(focusQuestion(s,l,{...t,...props},start),{});
  }
  for(const props of [{stage:'Discovery Complete'},{status:'Negative Nurture'},{leadPool:'reserve'},{lastMeaningfulAt:'2026-03-24'},{readiness:3},{synthetic:true}]){
   assert.deepEqual(focusQuestion(s,{...l,...props},t,start),{});
  }
  const booked=core.addTask(s,l,'meeting','Fictional meeting','2026-03-30');
  assert.deepEqual(focusQuestion(s,l,t,start),{});
  booked.status='cancelled';
  assert.ok(focusQuestion(s,l,t,start).ticket);
  l.companyNumber=pair(s).l.companyNumber='01234567';
  assert.deepEqual(focusQuestion(s,l,t,start),{});
 }
 {
  const s=trial();
  for(const code of ['no_answer','gatekeeper','answered_no_conversation','wrong_person','bad_number'])submit(s,pair(s),code,true);
  submit(s,pair(s),'connected',true,start,{ticket:{id:'expired'}});
  submit(s,pair(s),'connected',true,start,{ticket:{contact:'wrong'}});
  assert.equal(total(summary(s).report,'companies'),0);
  const regular=pair(s),old=summary(s).stamp;
  submit(s,regular,'connected');
  assert.throws(()=>changeLearning(s,old,{kind:'finish'},start),'a new conversation invalidates the prior review');
  submit(s,pair(s),'disqualified');
  const {a}=submit(s,pair(s),'connected',true);
  submit(s,pair(s),'meeting_booked',true);
  submit(s,pair(s),'callback',true);
  const row=summary(s).report;
  assert.equal(total(row,'companies'),5,'one sample per substantive conversation, including a rejection');
  assert.equal(total(row,'positive'),2,'only explicit interest or a booking');
  assert.equal(total(row,'booked'),1);
  assert.equal(total(row,'callbacks'),1);
  assert.equal(row.winner,null);
  assert.equal(summary(s,end).report.enough,false);
  assert.throws(()=>change(s,'adopt',end));
  assert.equal(focusQuestion(s,regular.l,task(s,regular.l),start).ticket,undefined);
  assert.deepEqual(summary(restore(s)),summary(s));
  assert.doesNotMatch(JSON.stringify(s.meta.weeklyLearning),/Private example note|07700900123|Example buyer/);
  a.contactId='changed';
  assert.equal(summary(s).report.excluded,1);
  assert.equal(total(summary(s).report,'positive'),1);
  s.activities=s.activities.filter(x=>x.id!==a.id);
  assert.equal(summary(s).report.excluded,1);
 }
 {
  const s=trial(),minimum=summary(s).minimum,arms={test:[],usual:[]};
  for(let i=0;i<minimum*15&&Math.min(arms.test.length,arms.usual.length)<minimum;i++){
   const p=pair(s);
   arms[focusQuestion(s,p.l,p.t,start).ticket.arm].push(p);
  }
  for(const group of Object.values(arms))assert.ok(group.length>=minimum);
  for(let i=0;i<minimum;i++){
   submit(s,arms.test[i],i%2?'connected':'meeting_booked',i%2===1);
   if(i+1<minimum)submit(s,arms.usual[i],'connected');
  }
  assert.equal(summary(s,end).report.winner,null,'one small arm blocks even an extreme difference');
  submit(s,arms.usual[minimum-1],'connected');
  assert.equal(summary(s,last).report.winner,null,'no early winner');
  assert.throws(()=>change(s,'adopt',last));
  const closed=summary(s,end);
  assert.equal(closed.report.enough,true);
  assert.equal(closed.report.winner,'test');
  assert.equal(closed.baseline,null,'a result cannot change default wording');
  assert.throws(()=>change(s,'extend',end));
  change(s,'adopt',end);
  const saved=restore(s),view=summary(saved,end);
  assert.equal(view.report,null);
  assert.equal(view.history[0].adopted,true);
  assert.equal(view.history[0].stopped,false);
  assert.equal(view.baseline,'flow');
  const {l,t}=pair(saved);
  assert.deepEqual(focusQuestion(saved,l,t,end),{text:questions.flow.text});
  assert.throws(()=>change(saved,'start',end,'flow'));
  change(saved,'reset',end);
  assert.deepEqual(focusQuestion(saved,l,t,end),{});
  assert.equal(summary(saved,end).history.length,1);
 }
 {
  const s=trial(),{l}=pair(s);
  s.tasks=[];
  s.settings.intelligenceWorkStart=0;
  s.settings.intelligenceWorkEnd=1440;
  const rec=evaluate(s,start).recommendations.find(r=>r.generated&&r.task.type==='call');
  assert.ok(rec);
  const before=copy(s),offer=focusQuestion(s,l,rec.task,start),saved=prepareAction(s,rec,start);
  assert.notEqual(rec.task.id,saved.id);
  assert.equal(core.logCall(s,saved,{outcome:'connected'}).ok,true);
  s.activities.find(a=>a.taskId===saved.id&&a.type==='Call').at=saved.completedAt=start.toISOString();
  recordDiscussion(s,before,rec.task,saved,offer.ticket,true,start);
  assert.equal(total(summary(s).report,'companies'),1,'a virtual intelligence preview can create its real task');
 }
 {
  const s=trial(),p=pair(s);
  submit(s,p,'connected',true,start,{actual:task(s,p.l)});
  assert.equal(total(summary(s).report,'companies'),0,'cannot submit a different saved task with the same buyer');
 }
 {
  const base=trial(),{l,t}=pair(base);
  const trialData=base.meta.weeklyLearning.trial;
  const score={companies:1,positive:0,booked:0,callbacks:0};
  const summaryRow={question:'flow',baseline:null,start:'2026-01-01',end:'2026-01-07',usual:score,test:score,adopted:false,stopped:false};
  for(const invalid of [null,{version:2},{default:'unknown'},{history:[null]},{trial:{}},
   {history:[{...summaryRow,usual:{...score,positive:2}}]},
   {history:[{...summaryRow,test:{...score,booked:1}}]},
   {trial:{...trialData,samples:[null]}},
   {trial:{...trialData,periods:[...trialData.periods,...trialData.periods]}},

   {trial:{...base.meta.weeklyLearning.trial,periods:[{start:start.toISOString(),end:'2026-03-24'}]}}]){
   const s=copy(base);
   s.meta.weeklyLearning=invalid===null?null:{...s.meta.weeklyLearning,...invalid};
   const before=JSON.stringify(s);
   assert.equal(summary(s),null,'invalid data must disable the experiment');
   assert.deepEqual(focusQuestion(s,l,t,start),{});
   assert.throws(()=>changeLearning(s,'',{kind:'start',question:'next'},start));
   assert.equal(JSON.stringify(s),before);
  }
 }
 {
  const s=trial(),p=pair(s),early=new Date(+start-60000);
  assert.equal(summary(s,early).report.running,true);
  assert.throws(()=>change(s,'extend',early));
  assert.throws(()=>change(s,'finish',early));
  assert.deepEqual(focusQuestion(s,p.l,p.t,early),{});
  const {a}=submit(s,p,'connected',true);
  assert.equal(total(summary(s).report,'companies'),1);
  s.activities.push({...a});
  assert.equal(total(summary(s).report,'companies'),0);
  s.activities.pop();s.tasks.push({...p.t});
  assert.equal(total(summary(s).report,'companies'),0);
  s.tasks.pop();p.l.contacts.length=0;
  assert.equal(total(summary(s).report,'companies'),0);
 }
 console.log('Weekly learning synthetic checks passed');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
