const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-paths-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--jsx','react-jsx','--strict','--noUnusedLocals','--noUnusedParameters','--skipLibCheck','--outDir',dir,'--rootDir','src','src/components/PathLearning.tsx'],{stdio:'inherit'});
 const {pathLearning}=require(path.join(dir,'lib/pathLearning.js'));
 const now=new Date('2026-12-24T12:00:00Z'),first='2026-11-01T10:00:00Z',day2='2026-11-02T10:00:00Z',
  day4='2026-11-04T10:00:00Z',day8='2026-11-08T00:00:00Z';
 function report(s,at=now){
  const before=JSON.stringify(s),r=pathLearning(s,at);
  assert.equal(JSON.stringify(s),before);
  assert.equal(r.roles.reduce((n,g)=>n+g.companies,0),r.total.companies);
  assert.equal(r.industries.reduce((n,g)=>n+g.companies,0),r.total.companies);
  assert.equal(r.rows.reduce((n,g)=>n+g.companies,0),r.later.companies);
  return r;
 }
 function company(s,fields={}){
  const lead=core.buildLead({company:'Fictional '+s.leads.length,contact:'Fictional Buyer',title:'Finance Director',...fields});
  s.leads.push(lead);
  return lead;
 }
 function task(s,l,type,at,fields={}){
  const t=core.addTask(s,l,type,'Fictional action',at.slice(0,10),{origin:'sequence',contactId:l.contacts[0].id});
  return Object.assign(t,{createdAt:at,status:'completed',completedAt:at},fields);
 }
 function dial(s,l,at=first,outcome='No answer',activity={},fields={}){
  const t=task(s,l,'call',at,fields);
  return core.log(s,l,'Call',outcome,'',0,{taskId:t.id,contactId:t.contactId,at,...activity});
 }
 function send(s,l,at=day2,type='email',outcome=type==='email'?'Email sent (manually confirmed)':'Completed (manually confirmed)',fields={}){
  const t=task(s,l,type,at,fields);
  return core.log(s,l,'Task',outcome,'',0,{taskId:t.id,at});
 }
 const advance=(s,l,at,oldStage,newStage)=>core.log(s,l,'Pipeline','Stage change','',0,{at,oldStage,newStage});
 const counts=g=>[g.companies,g.conversations,g.bookings,g.trades];
 {
  const s=core.newState();
  assert.deepEqual(report(s).rows,[]);
  const a=company(s),b=company(s),c=company(s);
  a.industryCategory='media';b.sector='Film production';
  const miss=dial(s,a);
  s.activities.push({...miss});
  send(s,a,'2026-11-01T11:00:00Z','email','Opened draft');
  const email=send(s,a,day2,'email','Email sent (mail merge manually confirmed)');
  s.activities.push({...email,id:'repeated-confirmation'});
  send(s,a,day4,'linkedin_connect');
  dial(s,a,'2026-11-06T10:00:00Z');
  const colleague=core.addContact(s,a,{name:'Fictional Colleague',title:'Chief Executive Officer'});
  dial(s,a,day8,'Meeting booked',{contactId:colleague.id});
  advance(s,a,day8,'Prospecting','Meeting Booked');
  advance(s,a,'2026-11-10T11:00:00Z','Account Open','First Trade');
  advance(s,a,'2026-11-12T11:00:00Z','Account Open','First Trade');
  a.primaryContactId=colleague.id;
  dial(s,b,first,'No answer',{contactId:null});
  send(s,b,day2,'linkedin_message');send(s,b,day4);
  dial(s,b,day8,'Callback requested');
  advance(s,b,day8,'Onboarding','Meeting Booked');
  b.stage='First Trade';
  dial(s,c);send(s,c,day2,'linkedin_message','Opened profile');send(s,c,day4,'email',undefined,{status:'pending'});
  dial(s,c,day8,'Meaningful conversation');
  send(s,c,'2026-11-09T09:00:00Z');
  s.activities.reverse();
  const r=report(s);
  assert.deepEqual(counts(r.total),[3,2,1,1]);
  assert.deepEqual(counts(r.later),[3,2,1,1]);
  const by=Object.fromEntries(r.rows.map(g=>[g.label,counts(g)]));
  assert.deepEqual(by,{'Email → LinkedIn':[1,1,1,1],'LinkedIn → Email':[1,0,0,0],'No follow-up logged':[1,1,0,0]});
  assert.deepEqual(r.roles.map(g=>[g.label,g.companies]),[['FD',2],['Unknown',1]]);
  assert.deepEqual(r.industries.map(g=>[g.label,...counts(g)]),[['Media & Publishing',2,1,1,1],['Unclassified',1,1,0,0]]);
  c.industryCategory='recruitment';
  assert.ok(report(s).industries.some(g=>g.label==='Recruitment & Staffing'&&g.conversations===1));
  c.industryCategory='';
  assert.equal(r.suggestion,null);
  s.activities.reverse();assert.deepEqual(report(s),r);
 }
 {
  const s=core.newState(),a=company(s),b=company(s),c=company(s),d=company(s),e=company(s);
  for(const l of s.leads)dial(s,l);
  dial(s,a,day2,'Positive response — interested');send(s,a,day4);
  advance(s,a,day8,'Account Open','First Trade');
  advance(s,b,day2,'Prospecting','Meeting Booked');send(s,b,day4);
  task(s,c,'callback',day2,{status:'pending',origin:'commitment'});send(s,c,day4);
  s.meta.workQueues={version:1,events:[{leadId:d.id,contactId:d.contacts[0].id,category:'opportunity',
   attested:true,evidence:'Requested a quote',at:day8,observedAt:'2026-11-02'}]};
  send(s,d,day4);
  send(s,e,day2);dial(s,e,day4);dial(s,e,day8,'Negative nurture');
  const r=report(s);
  assert.deepEqual(counts(r.total),[5,1,1,1]);
  assert.deepEqual(counts(r.early),[5,1,1,0]);
  assert.equal(r.earlyStops,4);
  assert.deepEqual(counts(r.later),[1,0,0,0]);
  assert.equal(r.rows[0].label,'Email → Call');
 }
 {
  const s=core.newState(),a=company(s),b=company(s),c=company(s),d=company(s);
  advance(s,a,'2026-10-15T00:00:00Z','Prospecting','Discovery Complete');dial(s,a);
  send(s,b,first);dial(s,b,day2);
  const rollback=company(s);
  advance(s,rollback,'2026-10-15T00:00:00Z','First Trade','Prospecting');
  dial(s,rollback);advance(s,rollback,day8,'Account Open','First Trade');
  dial(s,company(s),'2026-11-01T11:00:00'); // No time zone
  const undated=company(s);dial(s,undated);advance(s,undated,'2026-11-01','Prospecting','Meeting Booked');
  dial(s,c);send(s,c,first);
  dial(s,d);send(s,d,day2);send(s,d,day2,'linkedin_connect');
  for(const fields of [{type:'callback'},{origin:'callback_retry'},{isCommitment:true},{origin:'opportunity'},
    {origin:'manual'},{origin:'repair_followup'},{dedupeKey:'retry:a:b'},{fridayCallDate:'2026-11-01'},
    {status:'cancelled'},{status:'pending'},{leadId:'foreign'},{synthetic:true}])
   dial(s,company(s),first,'No answer',{},fields);
  for(const fields of [{answered:true},{callOutcome:'connected'},{taskId:'missing'},{taskId:undefined},{synthetic:true}])
   dial(s,company(s),first,'No answer',fields);
  for(const number of ['sc123456','SC123456'])dial(s,company(s,{companyNumber:number}));
  dial(s,company(s,{email:'alex@northstar.example'}));
  dial(s,company(s),'2026-11-31T10:00:00Z');
  dial(s,company(s),'2027-01-01T10:00:00Z');
  const r=report(s);
  assert.equal(r.total.companies,1);
  assert.equal(r.later.companies,0);
  assert.equal(r.ambiguous,3);
  assert.equal(r.duplicates,2);
  assert.equal(r.unsupported,5);
  s.meta.synthetic=true;
  assert.equal(report(s).total.companies,0);
 }
 {
  const s=core.newState(),a=company(s),b=company(s);
  const clock=new Date('2026-04-12T23:01:00Z'); // 13 April London, spanning the spring clock change.
  dial(s,a,'2026-03-14T23:00:00Z');dial(s,b,'2026-03-15T00:00:00Z');
  assert.equal(report(s,new Date('2026-04-12T22:59:59Z')).total.companies,0);
  assert.equal(report(s,clock).maturing,1);
  dial(s,a,'2026-03-21T00:00:00Z','Meaningful conversation');
  advance(s,a,'2026-04-12T22:59:59Z','Prospecting','Meeting Booked');
  advance(s,a,'2026-04-12T23:00:00Z','Account Open','First Trade');
  const r=report(s,clock);
  assert.equal(r.end,'2026-03-14');
  assert.deepEqual(counts(r.later),[1,1,1,0]);
 }
 {
  const s=core.newState();
  function cohort(type,n,wins){
   for(let i=0;i<n;i++){
    const l=company(s);dial(s,l);if(type)send(s,l,day2,type);
    if(i<wins)dial(s,l,day8,'Meeting booked');
   }
  }
  cohort('email',20,19);cohort('linkedin_connect',19,0);cohort(null,25,0);
  assert.equal(report(s).suggestion,null,'No comparison with missing follow-ups or tiny groups');
  cohort('linkedin_connect',1,0);
  assert.match(report(s).suggestion,/Email recorded bookings at 19 of 20/);
  for(let i=0;i<20;i++){const l=company(s);dial(s,l);dial(s,l,day2);dial(s,l,day8,'Meeting booked')}
  assert.equal(report(s).suggestion,null,'A closely matched third group blocks suggestions');
 }
 console.log('PASS follow-up sequences, comparable UK windows, early outcomes, first contact titles and sample safeguards.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
