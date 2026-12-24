const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-adaptive-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--lib','es2022,dom','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/adaptivePlan.ts'],{stdio:'inherit'});
 const {adaptivePlan,adaptiveOrder}=require(path.join(dir,'lib/adaptivePlan.js'));
 const date='2026-12-24',now=new Date(date+'T10:00:00Z');
 const add=(s,key,changes={})=>{
  const l=core.buildLead({company:'Fictional company '+key,contact:'Fictional Buyer',title:'CFO',mobile:'07700900123',
    email:'fictional'+key+'@fictional.example',leadPool:'active',crmClearance:'cleared',crmCheckedAt:date,
    linkedin:'https://www.linkedin.com/in/fictional-buyer/',...changes});s.leads.push(l);return l;
 };
 const task=(s,l,type='call',extra={})=>core.addTask(s,l,type,'Test',date,{origin:'sequence',contactId:l.contacts[0].id,...extra});
 const dial=(s,l,at,outcome='No answer',opts={})=>{
  const t=task(s,l,'call',opts);t.status='completed';t.completedAt=at;
  core.log(s,l,'Call',outcome,'',0,{taskId:t.id,contactId:t.contactId,at});
  return s.activities[s.activities.length-1];
 };
 const plan=(s,rows,at=now)=>{
  const before=JSON.stringify(s),p=adaptivePlan(s,at,rows);
  assert.equal(JSON.stringify(s),before,'Ranking must not edit tasks, scores, lead history or schedules');
  return p;
 };
 const order=(p,...ts)=>adaptiveOrder(p,ts,t=>t).map(t=>t.id);
 const row=(l,day,fact='Sources components in Spain.')=>({lead_id:l.id,company:l.company,company_number:'',checked_on:date,
    items:[{kind:'brief',date:day,fact,url:'https://fictional.example/source'}]});
 {
  const s=core.newState(),a=add(s,1,{opportunityScore:100}),b=add(s,2),c=add(s,3),d=add(s,4);
  const ta=task(s,a),tb=task(s,b),tc=task(s,c),td=task(s,d);
  const rows=new Map([[a.id,row(a,'2026-09-01')],[b.id,row(b,date)],[c.id,row(c,date,'Group used foreign exchange hedging in its last annual report.')]]);
  const p=plan(s,rows);
  assert.deepEqual(order(p,ta,tb,tc,td),[tc.id,tb.id,td.id,ta.id]);
  assert.match(p.reason(tc),/research/);assert.doesNotMatch(p.reason(tc),/confirmed|£1m/);
  assert.equal(c.fx.flows.length,0);
  rows.set(c.id,{...row(c,date),company:'Other company'});
  assert.deepEqual(order(plan(s,rows),tc,tb),[tb.id,tc.id]);
  rows.set(c.id,row(c,'2027-02-01'));assert.equal(plan(s,rows).byLead.get(c.id).score,p.byLead.get(d.id).score);
  const e=add(s,'actual',{fx:{flows:[{confidence:'confirmed',currency:'EUR',amount:500,period:'one-off'}]}});
  const te=task(s,e);
  assert.deepEqual(order(plan(s,rows),tb,te),[te.id,tb.id]);
  assert.doesNotMatch(plan(s,rows).reason(te),/annual|million|£1m/);
  dial(s,a,'2026-12-17T10:00:00Z','Meaningful conversation');
  assert.deepEqual(order(plan(s,rows),tb,ta),[ta.id,tb.id]);
  dial(s,a,'2026-12-18T09:00:00Z','Negative nurture');
  assert.deepEqual(order(plan(s,rows),tb,ta),[tb.id,ta.id]);
 }
 {
  const s=core.newState(),a=add(s,1),b=add(s,2),c=add(s,3);
  core.addContact(s,a,{name:'Other Fictional Buyer',title:'Finance Director',mobile:'07700900124'});
  const old=dial(s,a,'2026-12-03T09:00:00Z','No answer',{methodId:'old-number'});
  dial(s,a,'2026-12-08T13:00:00Z','No answer',{methodId:'other-number'});
  dial(s,a,'2026-12-14T16:00:00Z');
  dial(s,a,'2026-12-29T09:00:00Z'); // Future.
  dial(s,a,'2026-11-01T10:00:00Z'); // Outside the observation window.
  s.activities.push({...old,id:core.uid()}); // Same task logged twice.
  const call=task(s,a),colleague=task(s,a,'call',{contactId:a.contacts[1].id}),email=task(s,a,'email'),linked=task(s,a,'linkedin_connect');
  const fresh=task(s,b),p=plan(s);
  assert.match(p.reason(call),/3 unanswered calls/);
  assert.match(p.reason(email),/different channel/);
  assert.doesNotMatch(p.reason(colleague),/unanswered/);
  assert.deepEqual(order(p,call,fresh,linked,email),[linked.id,email.id,fresh.id,call.id]);
  assert.deepEqual(order(p,call),[call.id],'A call-only mode receives no invented email or LinkedIn work');
  const before=JSON.stringify(s);
  const list=[call,fresh].map(t=>({task:t}));
  assert.equal(adaptiveOrder(p,list,t=>t.task)[0],list[1]);
  assert.equal(JSON.stringify(s),before);
  const rotation=task(s,c,'call',{origin:'contact_rotation'});
  const callback=task(s,c,'callback',{origin:'commitment',isCommitment:true});
  const future=task(s,c,'email');future.dueAt='2027-01-01';
  for(const special of [rotation,callback,future,task(s,c,'deal'),task(s,c,'call',{origin:'callback_retry'}),task(s,c,'call',{dueTime:'09:45'}),{...task(s,c),fridayCallDate:date}]){
    assert.equal(p.reason(special),'',special.origin+' '+special.type+' '+special.dueAt+' '+special.dueTime);assert.deepEqual(order(p,call,special,email),[call.id,special.id,email.id]);
  }
  dial(s,a,'2026-12-20T09:00:00Z','Meaningful conversation');
  s.activities.reverse();
  assert.doesNotMatch(plan(s).reason(call),/unanswered/);
  assert.equal(plan(s).timing.effect,0);assert.match(plan(s).timing.detail,/At least 20/);
 }
 {
  const s=core.newState(),l=add(s,1);
  const call=task(s,l),email=task(s,l,'email'),li=task(s,l,'linkedin_connect');
  const t=task(s,l,'email');t.status='completed';
  core.log(s,l,'Task','Email sent (manually confirmed)','',0,{at:'2026-12-23T15:00:00Z',taskId:t.id});
  core.log(s,l,'Task','Draft opened','',0,{at:'2026-12-24T09:00:00Z',taskId:li.id});
  assert.deepEqual(order(plan(s),email,li,call),[li.id,call.id,email.id]);
  const promise=task(s,l,'callback',{isCommitment:true});promise.dueAt='2027-02-03';
  assert.equal(plan(s).reason(email),'');
 }
 {
  const s=core.newState(),a=add(s,1),b=add(s,2);
  dial(s,a,'2026-12-01T09:10:00Z');dial(s,a,'2026-12-08T09:25:00Z');
  const ca=task(s,a),cb=task(s,b);
  assert.deepEqual(order(plan(s),ca,cb),[cb.id,ca.id]);
  assert.deepEqual(order(plan(s,undefined,new Date(date+'T15:00:00Z')),ca,cb),[ca.id,cb.id]);
  const invalid=dial(s,b,'2026-12-03T13:00:00Z');
  invalid.callOutcome='connected'; // Conflicts with label.
  assert.doesNotMatch(plan(s).reason(cb),/conversation/);
 }
 {
  const s=core.newState(),target=add(s,1),email=task(s,target,'email'),call=task(s,target);
  for(let i=0;i<39;i++){
    const l=add(s,'cohort'+i),at='2026-11-03T'+(i<20?'10':'16')+':00:00Z';
    dial(s,l,at,i<8?'Meaningful conversation':'No answer');
    dial(s,l,'2026-11-10T16:00:00Z'); // Retries cannot bulk up the denominator.
  }
  const low=plan(s);assert.equal(low.timing.effect,0);assert.match(low.timing.detail,/19 at other times/);
  assert.deepEqual(order(low,email,call),[email.id,call.id]);
  dial(s,add(s,40),'2026-11-10T16:00:00Z');
  const p=plan(s);assert.equal(p.timing.effect,2);assert.match(p.timing.detail,/8\/20/);
  assert.deepEqual(order(p,email,call),[call.id,email.id]);
  const late=plan(s,undefined,new Date(date+'T15:30:00Z'));
  assert.equal(late.timing.effect,-2);assert.deepEqual(order(late,call,email),[email.id,call.id]);
 }
 console.log('Adaptive planning passed · dated company evidence, protected slots, multi-number misses, channel gaps and sample limits.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
