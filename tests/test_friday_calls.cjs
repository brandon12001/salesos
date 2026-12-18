const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const os=require('node:os'), cp=require('node:child_process'), vm=require('node:vm');
const date='2026-12-04', now=new Date(date+'T10:00:00Z');
class FixedDate extends Date {constructor(...args){super(...(args.length?args:[+now]))}static now(){return +now}}
const box={module:{exports:{}},Date:FixedDate,console};vm.runInNewContext(fs.readFileSync('public/legacy/core.js','utf8'),box);
const core=box.module.exports;global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-friday-'));
try {
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/fridayCalls.ts']);
 const {fridayDate,fridayCalls,currentFridayCall,prepareFridayCall}=require(path.join(dir,'lib/fridayCalls.js'));
 const {setWorkQueue,queueStamp,recordQueueEvidence}=require(path.join(dir,'lib/workQueues.js'));
 const {minuteKpi}=require(path.join(dir,'lib/callLogImport.js'));
 for(const [at,day] of [['2026-12-03T23:59:59Z',''],['2026-12-04T00:00:00Z',date],['2026-12-04T23:59:59Z',date],['2026-12-05T00:00:00Z',''],['2026-07-09T22:59:59Z',''],['2026-07-09T23:00:00Z','2026-07-10'],['2026-07-10T23:00:00Z','']]) assert.equal(fridayDate(new Date(at)),day);
 const s=core.newState();s.settings.intelligenceMode=2;s.settings.reserveAutoActivate=0;
 let n=200;
 const lead=(company,extra={})=>core.createLead(s,{company:'Fictional '+company,contact:company+' Person',title:'Finance Director',mobile:'07700900'+n++,email:company.replaceAll(' ','').toLowerCase()+'@example.invalid',crmClearance:'cleared',crmCheckedAt:date,readiness:1,...extra});
 function small(l){recordQueueEvidence(s,l.id,{category:'small_business',evidence:'',observedAt:date,attested:false,contactId:''},queueStamp(s,l),now);}
 function attempt(l,day,outcome='no_answer',method=l.contacts[0].methods[0],contact=l.contacts[0]){
  const t=core.addTask(s,l,'call','Fictional earlier call',day,{contactId:contact.id,methodId:method?.id,origin:'followup'});t.status='completed';t.completedAt=day+'T10:00:00Z';
  s.activities.push({id:core.uid(),leadId:l.id,taskId:t.id,contactId:contact.id,at:t.completedAt,type:'Call',callOutcome:outcome,outcome:outcome==='no_answer'?'No answer':'Answered — No Conversation',notes:'',xp:0});
 }
 const misses=lead('Small missed'),other=lead('Other missed'),fresh=lead('Fresh'),picked=lead('Picked up'),late=lead('Future'),recent=lead('Yesterday'),registry=lead('Log'),dnc=lead('Hold'),shared=lead('Shared',{mobile:other.contacts[0].methods[0].value});
 const filing=lead('Small filing',{companyNumber:'12345678',notes:'Filed accounts for a small company made up to 31 March 2026. https://find-and-update.company-information.service.gov.uk/company/12345678/filing-history/1234/document'});
 const wrongFile=lead('Different entity',{companyNumber:'87654321',notes:filing.notes});
 [misses,fresh,late,recent,registry,dnc].forEach(small);
 for(const l of [misses,other,picked,recent])attempt(l,'2026-11-23');
 attempt(other,'2026-12-01');attempt(picked,'2026-12-01','answered_no_conversation');attempt(recent,'2026-12-03');
 s.tasks.find(t=>t.leadId===late.id&&t.status==='pending').dueAt='2026-12-07';
 dnc.contacts[0].methods[0].doNotCall=true;
 s.meta.callLogImports={version:1,records:[{number:registry.contacts[0].methods[0].value,date:date,time:'09:20',key:'1'}]};
 const promised=lead('Promise');small(promised);core.scheduleCallback(s,promised,'2026-12-08','11:00','Fictional promise');
 const research=lead('Research hold');small(research);s.meta.commercialSuitability={version:1,records:{[research.id]:{researchHold:true}},events:[]};
 const opted=lead('Suppressed');small(opted);core.addSuppression(s,opted,opted.contacts[0],'contact');
 const single=lead('Just one miss');
 attempt(single,'2026-11-18');
 const tied=lead('Earlier repeated misses');
 attempt(tied,'2026-11-17');attempt(tied,'2026-11-18');
 attempt(misses,'2026-11-25');attempt(other,'2026-11-26');
 attempt(picked,'2026-11-17');
 const brief=lead('Small with previous pickup');small(brief);
 attempt(brief,'2026-11-16','answered_no_conversation');
 attempt(brief,'2026-11-19');
 attempt(brief,'2026-11-23');
 const spoken=lead('Prior conversation');small(spoken);
 spoken.contacts[0].lastMeaningfulAt='2026-11-18T12:00:00Z';
 const opportunity=lead('Open opportunity'),retry=lead('Buyer requested retry');
 for (const [l,origin] of [[opportunity,'opportunity'],[retry,'callback_retry']]) {
  attempt(l,'2026-11-18');attempt(l,'2026-11-19');
  s.tasks.find(t=>t.leadId===l.id&&t.status==='pending').origin=origin;
 }
 setWorkQueue(s,'best');s.meta.industryFocus={enabled:true,category:'different'};
 const old=JSON.stringify(s),rows=fridayCalls(s,now),ids=rows.map(x=>x.lead.id);
 assert.equal(rows[0].phone,core.phoneDial(other.contacts[0].methods[0].value));assert.equal(rows[0].misses,3);
 assert.equal(rows[1].lead.id,misses.id);assert.equal(rows[1].misses,2);assert.equal(rows[1].pickupFree,true);
 assert.equal(rows[2].lead.id,tied.id,'small businesses win ties even when another number was tried longer ago');
 assert.equal(rows.at(-1).lead.id,brief.id);assert.equal(rows.at(-1).pickupFree,false);
 assert.ok(ids.includes(fresh.id)&&ids.includes(filing.id));assert.equal(rows.find(r=>r.lead.id===filing.id).small,'Small-company filing');
 for(const l of [picked,late,recent,registry,dnc,promised,research,opted,wrongFile,spoken,opportunity,retry,single])assert.ok(!ids.includes(l.id),'excluded '+l.company);
 assert.equal(rows.filter(r=>r.phone===core.phoneDial(shared.contacts[0].methods[0].value)).length,1);
 assert.equal(JSON.stringify(s),old);assert.equal(currentFridayCall(s,rows[0],now).phone,rows[0].phone);assert.equal(JSON.stringify(s),old);
 assert.throws(()=>prepareFridayCall(s,rows[0],new Date('2026-12-05T00:02:00Z')),/Fridays/);
 const stale=structuredClone(s);stale.leads.find(l=>l.id===rows[0].lead.id).crmClearance='hold';assert.throws(()=>prepareFridayCall(stale,rows[0],now),/changed/);
 // A supplemental dial can be logged against a real number without completing its due email.
 const pending=s.tasks.find(t=>t.leadId===misses.id&&t.status==='pending');
 pending.type='email';pending.methodId=misses.contacts[0].methods.find(m=>m.kind==='email').id;
 const origEmail={...pending},supp=fridayCalls(s,now).find(r=>r.lead.id===misses.id),before=minuteKpi(s,now);
 const stored=prepareFridayCall(s,supp,now);assert.equal(core.logCall(s,stored,{outcome:'no_answer'}).ok,true);
 assert.equal(minuteKpi(s,now).calls,before.calls+1);assert.equal(minuteKpi(s,now).totalSeconds,before.totalSeconds+60);
 assert.deepEqual({...pending},origEmail);assert.equal(s.tasks.filter(t=>t.leadId===misses.id&&t.status==='pending').length,1);
 assert.throws(()=>prepareFridayCall(s,supp,now),/changed/);assert.equal(s.meta.workQueues.selected,'best');
 // An answer on a landline isn't a pickup on the person's mobile. An unidentified number isn't proof of a miss.
 const multi=lead('Multiple');const c=multi.contacts[0];c.methods.push(core.method('phone','02079460011'));
 attempt(multi,'2026-11-17','no_answer',c.methods[0]);
 attempt(multi,'2026-11-19','no_answer',c.methods[0]);attempt(multi,'2026-11-20','answered_no_conversation',c.methods.at(-1));
 assert.ok(fridayCalls(s,now).some(r=>r.lead.id===multi.id&&r.pickupFree&&r.method.kind==='mobile'));
 const unknown=lead('Unattributed');unknown.contacts[0].methods.push(core.method('phone','02079460012'));attempt(unknown,'2026-11-17','no_answer',null);
 assert.ok(!fridayCalls(s,now).some(r=>r.lead.id===unknown.id));
 const reserve=lead('Reserve',{opportunityScore:85,researchRationale:'Fictional research.',researchDate:date});small(reserve);reserve.leadPool='reserve';s.tasks=s.tasks.filter(t=>t.leadId!==reserve.id);
 const reserved=fridayCalls(s,now).find(r=>r.lead.id===reserve.id);assert.ok(reserved?.reserve);assert.equal(reserve.leadPool,'reserve');prepareFridayCall(s,reserved,now);assert.equal(reserve.leadPool,'active');
 console.log('PASS: London Friday boundaries, small-company sourcing, exact unanswered numbers, guarded calls, normal KPI credit, reserve and protected work');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
