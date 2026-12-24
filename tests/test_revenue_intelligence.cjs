const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-revenue-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/revenueIntelligence.ts'],{stdio:'inherit'});
 const {revenueIntelligence}=require(path.join(dir,'lib/revenueIntelligence.js'));
 const now=new Date('2026-12-24T12:00:00Z'),first='2026-11-15T10:00:00Z';
 const report=(s,by='industry',days=30,at=now)=>{
  const before=JSON.stringify(s),summary=revenueIntelligence(s,at,days,by);
  assert.equal(JSON.stringify(s),before);
  return summary;
 };
 function company(s,id,fields={}){
  const l=core.buildLead({company:'Fictional '+id,contact:'Test Person',title:'Finance Director',...fields});
  l.industryCategory=fields.industryCategory||'media';
  s.leads.push(l);return l;
 }
 const dial=(s,l,outcome='No answer',at=first,fields={})=>core.log(s,l,'Call',outcome,'',0,{at,...fields});
 const stage=(s,l,oldStage,newStage,at=first)=>core.log(s,l,'Pipeline','Stage change','',0,{oldStage,newStage,at});
 const send=(s,l,type='email',at=first,outcome='Email sent (manually confirmed)')=>{
  const t=core.addTask(s,l,type,'Test send',at.slice(0,10),{contactId:l.contacts[0].id});
  Object.assign(t,{status:'completed',completedAt:at});
  return core.log(s,l,'Task',outcome,'',0,{taskId:t.id,at});
 };
 {
  const s=core.newState();
  assert.equal(report(s).total.companies,0);
  const l=company(s,'A'),other=company(s,'B');
  const call=dial(s,l,'Meeting booked');
  s.activities.push({...call});
  stage(s,l,'Prospecting','Meeting Booked');
  stage(s,l,'Successful Meeting','Onboarding','2026-11-16T15:00:00Z');
  stage(s,l,'Account Open','First Trade','2026-12-01T08:00:00Z');
  stage(s,l,'Account Open','First Trade','2026-12-03T08:00:00Z');
  dial(s,other,'Callback requested');dial(s,other,'Negative nurture');
  stage(s,other,'Onboarding','Meeting Booked','2026-11-16T15:00:00Z');
  s.activities.reverse();
  const {total,rows,suggestion}=report(s);
  assert.deepEqual([total.companies,total.conversations,total.bookings,total.onboarding,total.trades],[2,1,1,1,1]);
  assert.equal(rows[0].label,'Media & Publishing');
  assert.equal(suggestion,null);
  assert.equal(report(s,'industry',14).total.trades,0);
  assert.equal(report(s,'industry',90).maturing,2);
 }
 {
  const s=core.newState(),a=company(s,'a'),b=company(s,'b'),c=company(s,'c'),d=company(s,'d');
  dial(s,a);dial(s,b);dial(s,c);dial(s,d);
  const email=send(s,a,'email','2026-11-16T10:00:00Z');
  s.activities.push({...email,id:'second-record-of-same-task'});
  stage(s,a,'Prospecting','Meeting Booked','2026-11-17T12:00:00Z');
  send(s,a,'linkedin_connect','2026-11-19T12:00:00Z','Completed (manually confirmed)');
  dial(s,b,'Meaningful conversation','2026-11-22T09:00:00Z');
  send(s,c,'email','2026-11-23T10:00:00Z'); // Too late for the seven-day comparison.
  stage(s,d,'Prospecting','Meeting Booked','2026-11-15T17:00:00Z');
  send(s,d,'email','2026-11-16T10:00:00Z'); // Already progressed before second attempt.
  s.activities.reverse();
  const {rows,total,prior}=report(s,'afterMiss');
  assert.equal(prior,1);
  assert.deepEqual([total.companies,total.bookings,total.conversations],[2,1,1]);
  assert.ok(rows.some(g=>g.label==='Email'&&g.bookings===1&&g.companies===1));
  assert.ok(rows.some(g=>g.label==='Call'&&g.conversations===1&&g.companies===1));
  assert.equal(report(s,'opening').rows.length,1);
  assert.equal(report(s,'opening').rows[0].companies,4);
 }
 {
  const s=core.newState(),a=company(s,'a'),b=company(s,'b'),c=company(s,'c'),d=company(s,'d'),e=company(s,'e');
  send(s,a,'email',first,'Opened draft');send(s,a,'linkedin_message',first,'Opened profile');
  dial(s,a,'No answer',first,{callOutcome:'connected'});dial(s,a,'Snoozed');
  dial(s,b,'No answer',first,{synthetic:true});dial(s,b,'No answer','2026-11-31T10:00:00Z');
  dial(s,b,'Meeting booked','2027-01-01T00:00:00Z');dial(s,b,'No answer',first,{taskId:'missing'});
  stage(s,c,'Prospecting','Discovery Complete','2026-11-11T10:00:00Z');
  dial(s,c,'Meaningful conversation');
  dial(s,d,'Meaningful conversation');d.stage='First Trade';d.estimatedRevenue=100000;
  dial(s,e,'Meeting booked');e.contacts[0].methods=[{kind:'email',value:'alex@northstar.example'}];
  const r=report(s);
  assert.equal(r.total.companies,1);assert.equal(r.total.trades,0);assert.equal(r.total.annualEstimate,null);assert.equal(r.prior,1);
  s.meta.demo=true;assert.equal(report(s).total.companies,0);
 }
 {
  const s=core.newState(),a=company(s,'a'),b=company(s,'b');
  // A completed observation window is measured by London dates, including the clock change.
  const clock=new Date('2026-04-12T23:01:00Z');
  dial(s,a,'No answer','2026-03-29T23:00:00Z'); // 30 March local.
  dial(s,b,'No answer','2026-03-30T23:00:00Z'); // 31 March local.
  stage(s,a,'Prospecting','Meeting Booked','2026-04-12T22:59:59Z');
  stage(s,a,'Successful Meeting','Onboarding','2026-04-12T23:00:00Z');
  const r=report(s,'opening',14,clock);
  assert.deepEqual([r.end,r.total.companies,r.maturing,r.total.bookings,r.total.onboarding],['2026-03-30',1,1,1,0]);
 }
 {
  const s=core.newState(),flow={id:'flow',confidence:'confirmed',direction:'buy',pair:'GBP/EUR',currency:'EUR',amount:200000,
    period:'monthly',gbpAnnualEquivalent:'1500000',addressablePct:'50',marginBps:'10'};
  const add=(id,fields,changes={})=>{
   const lead=company(s,id,{stage:'Discovery Complete',fx:{flows:[{...flow,...fields}]},...changes});
   dial(s,lead);return lead;
  };
  const actual=add('eligible',{});actual.fx.flows.push({...flow,id:'repeat'});
  add('gbp',{currency:'GBP',amount:10000,gbpAnnualEquivalent:''});
  add('missing',{gbpAnnualEquivalent:''});add('assumed',{marginBps:''});
  add('estimate',{confidence:'estimate'});add('one-off',{period:'one-off'});
  add('invalid',{pair:'GBP/GBP'});add('blank-share',{addressablePct:''});
  add('reserve',{},{leadPool:'reserve'});add('traded',{},{stage:'First Trade'});
  add('dupe 1',{},{companyNumber:'SC123456'});add('dupe 2',{},{companyNumber:'sc123456'});
  const r=report(s);
  assert.equal(r.duplicates,2);
  assert.equal(r.total.priced,2);assert.equal(r.total.annualEstimate,810);
 }
 {
  const s=core.newState();
  for(let i=0;i<20;i++){
   dial(s,company(s,'Media '+i),'Meeting booked');
   dial(s,company(s,'Staff '+i,{industryCategory:'recruitment'}));
  }
  assert.match(report(s).suggestion,/20 of 20 companies/);
  assert.equal(report(s,'opening').suggestion,null);
  s.activities.pop();assert.equal(report(s).suggestion,null);
 }
 {
  const s=core.newState(),companies={};
  s.meta.callPreparation={version:1,companies};
  for(const [status,at] of [['yes',first],['no',first],['group',first],['natural',first],['unclear',first],
    ['yes','2026-11-15T10:01:00Z'],['no',''],['group','bad']]){
   const l=company(s,'Hedge '+s.leads.length,{fx:{products:['Forwards']}});
   companies[l.id]={fxClue:'',question:'',hypothesis:'',internationalEvidence:'',sources:'',sourceDate:'',
    importedAt:at,hedging:{status,date:'2025-01-01',evidence:'Fictional disclosure',source:'Fictional source'}};
   dial(s,l,status==='group'?'Meeting booked':'No answer');
  }
  const {rows,suggestion}=report(s,'hedging');
  assert.deepEqual(Object.fromEntries(rows.map(r=>[r.label,r.companies])),{
   Unclassified:4,'Company reported':1,'Explicitly no':1,'Group only':1,'Natural offset':1});
  assert.equal(rows.find(r=>r.label==='Group only').bookings,1);
  assert.equal(suggestion,null);
 }
 console.log('PASS revenue intelligence: equal London windows, substantive calls, dated milestones, first channels, missed calls, sample safeguards, deduplication and explicit estimates.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
