const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),os=require('node:os'),path=require('node:path');
const core=require('./core.cjs'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-weekly-coach-'));
try{
 fs.symlinkSync(path.resolve('node_modules'),path.join(dir,'node_modules'),'junction');
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--jsx','react-jsx','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/components/WeeklyCoach.tsx'],{stdio:'inherit'});
 const {weeklyCoach}=require(path.join(dir,'lib/weeklyCoach.js'));
 const {WeeklyCoach}=require(path.join(dir,'components/WeeklyCoach.js'));
 const now=new Date('2026-12-24T10:00:00Z'),at='2026-12-23T10:00:00Z';
 function fixture(){
  const state=core.newState();
  const lead=()=>core.createLead(state,{company:'Fictional Paper '+(state.leads.length+1),contact:'Fictional Director',mobile:'07700900123',crmClearance:'cleared',crmCheckedAt:'2026-12-23'});
  const call=(l,text='',props={})=>{
   const a={id:'a'+state.activities.length,leadId:l.id,contactId:l.contacts[0].id,at,type:'Call',outcome:'Meaningful conversation',notes:text,...props};
   state.activities.push(a);
   return a;
  };
  const promise=(l,props={})=>{
   const t={id:'t'+state.tasks.length,leadId:l.id,contactId:l.contacts[0].id,type:'callback',isCommitment:true,status:'pending',
    dueAt:'2027-01-04',createdAt:'2026-12-23T10:00:02Z',...props};
   state.tasks.push(t);
   return t;
  };
  const read=(time=now)=>{
   const before=JSON.stringify(state),result=weeklyCoach(state,time);
   assert.equal(JSON.stringify(state),before,'read-only');
   return result;
  };
  const render=()=>renderToStaticMarkup(React.createElement(WeeklyCoach,{state,now}));
  return {state,lead,call,promise,read,render};
 }
 {
  const {lead,call,read,render}=fixture();
  const l=lead();
  for(const outcome of ['No answer','Answered — No Conversation','Wrong person / not responsible','Gatekeeper','Bad or invalid number']){
   call(l,'meeting booked',{outcome,answered:true,durationMins:12});
  }
  for(const props of [{answered:false},{type:'Note'},{type:'Opportunity'},{at:'2026-12-17T23:59:59Z'},{at:'2026-12-24T11:00:00Z'},{at:'invalid'},{contactId:null},{callOutcome:'no_answer'},{taskId:'missing'}])call(l,'ignored',props);
  l.lastMeaningfulAt=at;
  assert.equal(read().companies,0);
  assert.match(render(),/No eligible conversations/);
 }
 {
  const {state,lead,call,read,render}=fixture();
  for(let n=0;n<4;n++){
   const l=lead();
   call(l,'old call',{at:'2026-12-22T10:00:00Z'});
   const a=call(l,'Wants a quote. <b>Sample</b>',{callOutcome:'connected'});
   state.activities.push({...a});
   call(l,'later miss',{outcome:'No answer',at:'2026-12-24T09:00:00Z'});
  }
  const result=read();
  assert.equal(result.companies,4);
  assert.equal(result.drill.key,'next');
  assert.equal(result.drill.count,4);
  assert.match(result.drill.question,/compare rates/);
  assert.equal(result.examples.length,3);
  state.activities.reverse();
  assert.deepEqual(read(),result);
  const html=render();
  assert.match(html,/4 of 4 checked/);
  assert.match(html,/&lt;b&gt;Sample/);
  assert.doesNotMatch(html,/old call|later miss|Review note with on-device AI/);
 }
 {
  const {lead,call,promise,read}=fixture(),l=lead();
  call(l,'No provider review');
  for(const props of [{status:'cancelled'},{contactId:'other'},{type:'deal',origin:'progression',isCommitment:false},
   {dueAt:'2027-02-31'},{dueTime:'29:89'},{createdAt:'2026-12-20T12:00:00Z'},{createdAt:'2027-01-01T10:00:00Z'}])promise(l,props);
  assert.equal(read().drill.key,'next');
  promise(l);
  assert.equal(read().drill.key,'authority','job title alone cannot settle authority');
  const m=lead();
  call(m,'Meeting agreed',{outcome:'Meeting booked'});
  promise(m,{type:'deal',origin:'stage',contactId:null});
  const result=read();
  assert.equal(result.companies,2);
  assert.equal(result.drill.checked,1);
  assert.equal(result.counts.find(c=>c.key==='next').count,0);
 }
 {
  const {lead,call,promise,read}=fixture(),l=lead();
  const a=call(l,'',{roleAtCall:'decision_maker'});
  promise(l);
  assert.equal(read().drill.key,'notes');
  a.followUpNotes='They like the provider';
  assert.equal(read().drill.key,'flow');
  l.fx.flows=[{pair:'GBP/GBP',direction:'buy',confidence:'confirmed'},{pair:'EUR/GBP',direction:'buy',confidence:'estimated'}];
  assert.equal(read().drill.key,'flow');
  a.followUpNotes='They buy EUR for invoices';
  assert.equal(read().drill.key,'timing');
  a.followUpNotes+=' monthly';
  assert.equal(read().drill,null);
  a.followUpNotes='They like the provider';
  l.fx.flows[1].confidence='confirmed';
  l.fx.paymentTiming='End of month';
  assert.equal(read().drill,null);
 }
 {
  const {state,lead,call,read}=fixture();
  for(const options of [{stage:'First Trade'},{leadPool:'reserve'},{crmClearance:'hold'},{status:'Negative Nurture'},{status:'Closed Lost'},{demo:true}]){
   call(Object.assign(lead(),options),'hidden');
  }
  for(const text of ['Please do not call','Call me in January','Not interested','Email bounced'])call(lead(),text);
  const opted=lead();call(opted,'restricted');opted.contacts[0].optedOut=true;
  const blocked=lead();call(blocked,'suppressed');
  state.suppression.push({company:blocked.company.toLowerCase(),scope:'company'});
  const rejected=lead();call(rejected,'former interest');call(rejected,'',{outcome:'Closed lost',at:'2026-12-23T11:00:00Z'});
  const later=lead();call(later,'former interest');call(later,'No more calls',{type:'Note',at:'2026-12-23T11:00:00Z'});
  assert.equal(read().companies,0);
 }
 {
  const {lead,call,read}=fixture();
  call(lead(),'inside',{at:'2026-10-21T23:00:00Z'});
  call(lead(),'outside',{at:'2026-10-21T22:59:59Z'});
  const result=read(new Date('2026-10-28T20:00:00Z'));
  assert.equal(result.start,'2026-10-22');
  assert.equal(result.companies,1);
  assert.equal(result.examples[0].text,'inside');
 }
 {
  const {state,lead,call}=fixture();
  call(lead(),'Earlier note',{at:'2026-12-10T10:00:00Z'});
  assert.equal(weeklyCoach(state,now).companies,0);
  assert.equal(weeklyCoach(state,now,30).companies,1);
 }
 console.log('Weekly coach synthetic checks passed');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
