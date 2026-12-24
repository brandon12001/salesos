const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-outreach-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/outreach.ts','src/lib/emailMode.ts','src/lib/bestReserve.ts'],{stdio:'inherit'});
 const lib=n=>require(path.join(dir,'lib',n+'.js'));
 const {outreachPolicy,prioritize,contactOptions}=lib('outreach');
 const {decideCheck,recordOwner,ownerStamp}=lib('outreachReview');
 const m=lib('emailMerge'),em=lib('emailMode'),od=lib('outlookDraft');
 const now=new Date(),date=core.today(),url='https://fictional.example/evidence';
 function fixture(){
  const s=core.newState();
  Object.assign(s.settings,{intelligenceMode:2,intelligenceWorkDays:127,intelligenceWorkStart:0,intelligenceWorkEnd:1440,kpiFirstMode:0,coldCallMode:0,emailMergeMode:1,reserveAutoActivate:0});
  const l=core.createLead(s,{company:'Example Pumps Ltd',contact:'Test Buyer',companyNumber:'12345678',title:'Finance Director',email:'buyer@fictional.example',mobile:'07700900132',crmClearance:'cleared',crmCheckedAt:date,readiness:1});
  const c=l.contacts[0];
  s.tasks=[];
  const t=core.addTask(s,l,'email','Email',date,{origin:'sequence',stepIndex:1,contactId:c.id});
  const row={lead_id:l.id,company:l.company,company_number:l.companyNumber,checked_on:date,people_checked_on:date,items:[]};
  const feed={status:'ready',rows:new Map([[l.id,row]])};
  const plan=()=>outreachPolicy(s,feed,now);
  const flag={kind:'role',fact:'Director of a different unit',review:true,date,contactId:c.id,url};
  return {s,l,c,t,row,feed,plan,flag};
 }
 {
  const {s,l,c,t,row,feed,plan,flag}=fixture();
  const b=core.addContact(s,l,{name:'Example Director',title:'CFO',mobile:'07700900131',email:'other@fictional.example'});
  row.items=[flag];
  const before=JSON.stringify(s),p=plan(),check=p.checks.get(l.id)[0];
  for(const type of ['call','callback','email','linkedin_connect','linkedin_message']){
   assert.ok(p.task({...t,type,methodId:null,isCommitment:true}));
   assert.equal(p.task({...t,type,methodId:null,contactId:b.id}),'');
  }
  assert.equal(p.task({...t,type:'deal'}),'');
  assert.equal(contactOptions(s,l,p)[0].contact.id,b.id);
  assert.equal(JSON.stringify(s),before);
  assert.throws(()=>decideCheck(s,row,check,'verified','ok',now));
  decideCheck(s,row,check,'pause','A temporary role change was reported.',now);
  assert.ok(plan().task(t));
  decideCheck(s,row,check,'verified','Verified title directly with buyer on a call.',now);
  assert.equal(plan().task(t),'');
  assert.equal(outreachPolicy(core.normalize(JSON.parse(JSON.stringify(s))),feed,now).task(t),'');
  assert.ok(outreachPolicy(s,feed,new Date(+now+31*86400000)).task(t));
  row.items=[{...flag,fact:'Changed employer'}];assert.ok(plan().task(t));
  assert.throws(()=>decideCheck(s,row,check,'verified','Outdated record test',now));
  row.items=[{...flag,kind:'warning',fact:'Do not contact. The company reported a death.'}];
  assert.throws(()=>decideCheck(s,row,plan().checks.get(l.id)[0],'verified','Ignore the alert anyway',now));
  row.items=[{kind:'registry',review:true,date,fact:'Dissolved',url:'https://find-and-update.company-information.service.gov.uk/company/12345678'}];
  assert.ok(plan().route(l.id,b.id,'call'));assert.ok(plan().route(l.id,c.id,'email'));
  row.company='Different';assert.ok(plan().mismatch.has(l.id));assert.ok(plan().task(t));
  for(const status of ['loading','error'])assert.ok(outreachPolicy(s,{rows:new Map(),status},now).task(t));
 }
 {
  const {s,l,c,t,row,plan,flag}=fixture();
  const before=[l.stage,l.readiness,s.activities.length,s.tasks.length];
  const stamp=ownerStamp(l,c);recordOwner(s,l.id,c.id,stamp,true,'Buyer confirmed responsibility during our call.',now);
  assert.equal(c.roleStatus,'decision_maker');
  assert.throws(()=>recordOwner(s,l.id,c.id,stamp,false,'This is stale evidence.',now));
  recordOwner(s,l.id,c.id,ownerStamp(l,c),false,'New responsibility requires confirmation.',now);
  assert.equal(c.roleStatus,'unknown');
  assert.deepEqual([l.stage,l.readiness,s.activities.length,s.tasks.length],before);
  row.items=[flag];c.optedOut=true;
  assert.throws(()=>recordOwner(s,l.id,c.id,ownerStamp(l,c),true,'Role is still blocked.',now));
  assert.ok(plan().task(t));assert.equal(contactOptions(s,l,plan()).length,0);
 }
 {
  const {s,l,t,row,plan,flag}=fixture();
  const data=m.emailMergePlan(s,now,plan().route);
  assert.equal(data.rows.length,1);
  const batch=m.prepareEmailBatch(s,'Payments','Test',[{taskId:t.id,body:'Test'}],data.stamp,now,'checked',plan().route);
  row.items=[flag];
  assert.equal(m.emailMergePlan(s,now,plan().route).rows.length,0);
  assert.throws(()=>m.exportEmailBatch(s,batch.id,m.batchStamp(batch),now,plan().route));
  assert.equal(t.status,'pending');assert.equal(batch.exportedAt,'');
  assert.equal(m.confirmEmailBatch(s,batch.id,[t.id],m.batchStamp(batch),now,false,plan().route),1);
  assert.equal(t.status,'pending');
  s.tasks=[];
  od.setOutlookBcc(s,'archive@fictional.example');
  em.importEmailModePack(s,JSON.stringify({version:1,rows:[{rank:1,company:l.company,fact:'Sources pumps in Italy.',source:'Example',subject:'Italian pumps',body:'I saw you source pumps. Would a quote help?'}]}));
  const preview=em.emailModeQueue(s,now)[0].draft;
  assert.ok(preview);
  assert.equal(em.emailModeQueue(s,now,plan().route)[0].status,'held');
  assert.throws(()=>em.openEmailModeDraft(s,l.company,preview,now,plan().route));
 }
 {
  const {s,l,c,t,plan}=fixture();
  const future=core.scheduleCallback(s,l,core.addDays(date,40),'12:30','Promised callback',c.id);
  const p=plan();
  assert.ok(p.task(t));assert.equal(p.task(future),'');
  const due={...future,dueAt:date,dueTime:''};
  assert.equal(prioritize([t,due],x=>x,p.review,now)[0],due);
 }
 {
  const {s,l,c,t,plan}=fixture(),m=core.anyPhone(c);
  m.doNotCall=true;
  const call={...t,type:'call',methodId:m.id};
  for(const target of [call,{...call,methodId:null}]){
   assert.ok(plan().task(target));
   assert.equal(lib('helpers').dialFor(c,target),'');
   assert.equal(lib('intelligence/eligibility').channel(s,l,'call',c.id,target.methodId),null);
  }
  assert.equal(plan().task(t),'');
 }
 console.log('PASS outreach holds, scoped evidence, rechecks, named FX owners, commitment priority and changed email recipients');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
