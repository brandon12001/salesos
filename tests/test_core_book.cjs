const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-book-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/coreBook.ts'],{stdio:'inherit'});
 const {coreBook,coreOrder}=require(path.join(dir,'lib/coreBook.js'));
 const {legacyWorkTasks}=require(path.join(dir,'lib/workQueues.js'));
 const day='2026-12-23',now=new Date(day+'T12:00:00Z');
 const add=(s,i,changes={})=>{
  const l=core.buildLead({company:'Fictional company '+i,contact:'Fictional Director',title:'Finance Director',mobile:'07700900123',
   email:'test'+i+'@fictional.example',crmClearance:'cleared',crmCheckedAt:day,leadPool:'active',
   internationalActivityEvidence:'Ships goods to named EU clients.',descriptionSources:'https://fictional.example/source',...changes});
  s.leads.push(l);return l;
 };
 const task=(s,l,type='call',date=day,opts={})=>core.addTask(s,l,type,'Fictional action',date,{origin:'sequence',contactId:l.contacts[0].id,...opts});
 const plan=s=>{const before=JSON.stringify(s),book=coreBook(s,now);assert.equal(JSON.stringify(s),before);return book};
 const order=(s,tasks)=>coreOrder(s,plan(s),tasks,t=>t).map(t=>t.id);
 {
  const s=core.newState();
  for(let i=0;i<521;i++)add(s,i);
  add(s,'weak',{opportunityScore:100,internationalActivityEvidence:''});
  add(s,'hold',{crmClearance:'hold'});
  add(s,'duplicate-A',{companyNumber:'SC000062'});add(s,'duplicate-B',{companyNumber:'SC000062'});
  const fx=add(s,'ZZ strong',{fx:{flows:[{confidence:'confirmed',period:'monthly',currency:'USD',amount:220000,pair:'USD/GBP'}]}});
  const b=plan(s);
  assert.equal(b.members.length,500);assert.ok(b.byLead.get(fx.id).member);
  assert.ok(!b.members.some(r=>r.quality.duplicate||r.quality.crm==='hold'||r.quality.rank===5));
  assert.equal(b.missingTouches,1500);
 }
 {
  const s=core.newState(),a=add(s,'A'),b=add(s,'B'),c=add(s,'C'),d=add(s,'D',{leadPool:'reserve'}),e=add(s,'E',{crmCheckedAt:'2026-10-01'});
  const ta=task(s,a),tb=task(s,b),tc=task(s,c),td={...ta,id:"reserve-virtual",leadId:d.id,contactId:d.contacts[0].id},te=task(s,e);
  const email=task(s,b,'email');
  const done=task(s,b,'call','2026-12-21',{origin:'manual'});done.status='completed';
  core.log(s,b,'Call','No answer','',0,{taskId:done.id,callOutcome:'no_answer',at:'2026-12-21T09:00:00Z'});
  const promised=task(s,c,'callback','2026-12-28',{origin:'commitment',isCommitment:true});
  const work=[tb,tc,td,te,email,ta],first=plan(s);
  assert.equal(first.covered,1);assert.equal(first.members.length,4);assert.equal(first.channels.calls,1);
  assert.deepEqual(order(s,work),[ta.id,email.id,tb.id]);
  assert.deepEqual(order(s,[tb]),[tb.id],'no extra tasks created or silently injected');
  promised.dueAt=day;
  assert.deepEqual(order(s,work.concat(promised)),[promised.id,ta.id,email.id,tb.id]);
  a.contacts[0].methods[0].doNotCall=true;
  core.log(s,b,'Call','Meaningful conversation','Please remove me.',0,{at:'2026-12-22T15:00:00Z'});
  assert.deepEqual(order(s,work.concat(promised)),[promised.id]);
  c.contacts[0].optedOut=true;assert.deepEqual(order(s,[promised]),[]);
 }
 {
  const s=core.newState(),n=add(s,'Nurture',{status:'Negative Nurture'}),small=add(s,'Small');
  s.meta.workQueues={version:1,selected:'recommended',events:[],records:{[small.id]:{category:'small_business',contactId:'',attested:false,
   evidence:'',observedAt:day,at:day+'T09:00:00Z',interestBaseline:'',researchBaseline:'',fxBaseline:''}}};
  const calls=[n,small].map(l=>task(s,l,'callback',day,{origin:'commitment',isCommitment:true}));
  assert.equal(plan(s).members.length,0);
  assert.deepEqual(Array.from(order(s,legacyWorkTasks(s,now))).sort(),calls.map(t=>t.id).sort());
  const l=add(s,'LinkedIn',{linkedin:'https://www.linkedin.com/in/fictional-test/'});
  const connect=task(s,l,'linkedin_connect');
  assert.deepEqual(order(s,[connect]),[connect.id]);
  const old=task(s,l,'linkedin_connect','2026-11-02');old.status='completed';
  assert.deepEqual(order(s,[connect]),[]);
 }
 console.log('PASS: Core 500 cap, priority and cross-channel gaps, future protection, restricted routes, preserved promises and no mutation.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
