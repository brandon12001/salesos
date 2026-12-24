const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-working-book-'));
try{
 const build=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/workingBook.ts','src/lib/callableTopUp.ts','src/lib/workspaceSafety.ts','src/lib/emailMode.ts'],{encoding:'utf8'});
 if(build.status)throw Error(build.stdout||build.stderr);
 const {workingBook,restoreHidden}=require(path.join(dir,'lib/workingBook.js'));
 const {callableTopUpPlan}=require(path.join(dir,'lib/callableTopUp.js'));
 const {protectCloudReplacement}=require(path.join(dir,'lib/workspaceSafety.js'));
 const {emailModeQueue}=require(path.join(dir,'lib/emailMode.js'));
 const {emailMergeData}=require(path.join(dir,'lib/emailMerge.js'));
 const s=core.newState(),today=core.today();
 assert.equal(workingBook(s),s);
 const insert=(company,number)=>core.createLead(s,{company,contact:'Fictional Person '+number,title:'Finance Director',companyNumber:number,email:number+'@example.invalid',mobile:'07700900130',crmClearance:'cleared',crmCheckedAt:today});
 const active=insert('Synthetic Orchards','11111111'),lost=insert('Synthetic Works Ltd','22222222'),last=insert('Synthetic Citrus','33333333');
 const banked=insert('Synthetic Equipment','44444444');
 s.tasks=s.tasks.filter(t=>t.leadId!==banked.id);
 banked.leadPool='reserve';
 banked.opportunityScore=99;
 s.suppression.push({scope:'contact',company:'synthetic works ltd',email:'other@example.invalid'});
 core.scheduleCallback(s,lost,core.businessAdd(today,3),'09:45','Fictional callback',lost.contacts[0].id);
 for(const l of [active,lost,last]){
  s.activities.push({id:'act'+l.id,leadId:l.id,at:new Date().toISOString(),notes:'Historical '+l.id,type:'Call',outcome:'No answer'});
  s.readinessHistory.push({id:'readiness'+l.id,leadId:l.id});
  s.milestoneHistory.push({id:'milestone'+l.id,leadId:l.id});
 }
 s.activities.push({id:'global',leadId:null,at:new Date().toISOString(),type:'System',outcome:'Setup'});
 s.meta.salesforceBook={archived:{[lost.id]:{reason:'Returned'},[banked.id]:{reason:'Returned'}}};
 s.meta.emailMode={version:1,followUpDate:core.businessAdd(today,5),rows:[
  {rank:1,company:active.company,hold:true},
  {rank:2,company:'Former name',opened:{leadId:lost.id,to:'held@example.invalid'}},
  {rank:3,company:'Other label',matchName:'Synthetic Works Limited'},
  {rank:4,company:banked.company},
  {rank:5,company:last.company,hold:true}
 ]};
 const row=l=>({leadId:l.id,taskId:l.id+'t',contactId:l.contacts[0].id,methodId:'method',email:l.id+'@example.invalid',company:l.company,name:l.contacts[0].name,body:'Sample',status:'pending',stamp:'example'});
 const batch=(id,leads)=>({id,date:today,createdAt:'test',exportedAt:'',closedAt:'',subject:'Sample',sender:'Test',rows:leads.map(row)});
 s.meta.emailMerge={version:1,subject:'Sample',sender:'Test',batches:[batch('hidden',[lost]),batch('mixed',[active,lost,last])]};
 const full=structuredClone(s),original=structuredClone(full),view=workingBook(full);
 assert.deepEqual(view.leads.map(l=>l.id),[active.id,last.id]);
 for(const key of ['tasks','activities','readinessHistory','milestoneHistory'])assert.ok(view[key].every(r=>r.leadId!==lost.id));
 assert.ok(view.activities.some(a=>a.id==='global'));
 assert.deepEqual(view.suppression,full.suppression);
 assert.deepEqual(emailModeQueue(view,new Date()).map(r=>r.entry.rank),[1,5]);
 assert.deepEqual(emailMergeData(view).batches.map(b=>b.rows.map(r=>r.leadId)),[[active.id,last.id]]);
 assert.ok(!callableTopUpPlan(view,new Date()).ready.some(r=>r.leadId===banked.id));
 assert.deepEqual(restoreHidden(full,structuredClone(view)),original);
 const draft=structuredClone(view);
 draft.leads[0].notes='Edited visible company';
 draft.activities.push({id:'new',leadId:last.id});
 draft.meta.emailMode.rows[1].holdReason='Visible change';
 draft.meta.emailMerge.batches[0].rows[0].status='sent';
 draft.meta.emailMerge.batches[0].rows[1].status='skipped';
 draft.meta.emailMerge.batches[0].closedAt='today';
 const saved=restoreHidden(full,draft);
 assert.deepEqual(full,original);
 assert.deepEqual(saved.leads.map(l=>l.id),original.leads.map(l=>l.id));
 assert.equal(saved.leads[0].notes,'Edited visible company');
 assert.deepEqual(saved.activities.slice(0,-1),original.activities);
 assert.equal(saved.activities.at(-1).id,'new');
 assert.deepEqual(saved.leads[1],original.leads[1]);
 assert.deepEqual(saved.tasks,original.tasks);
 assert.deepEqual(saved.meta.emailMode.rows.slice(1,4),original.meta.emailMode.rows.slice(1,4));
 assert.equal(saved.meta.emailMode.rows[4].holdReason,'Visible change');
 assert.deepEqual(saved.meta.emailMerge.batches[0],original.meta.emailMerge.batches[0]);
 assert.equal(saved.meta.emailMerge.batches[1].closedAt,'');
 assert.deepEqual(saved.meta.emailMerge.batches[1].rows.map(r=>r.status),['sent','pending','skipped']);
 assert.doesNotThrow(()=>protectCloudReplacement(original,saved));
 assert.equal(core.checkInvariants(saved).length,0);
 const reloaded=core.normalize(JSON.parse(JSON.stringify(saved)));
 assert.equal(workingBook(reloaded).leads.length,2);
 delete reloaded.meta.salesforceBook.archived[lost.id];
 assert.ok(workingBook(reloaded).tasks.some(t=>t.leadId===lost.id&&t.isCommitment));
 assert.ok(workingBook(reloaded).meta.emailMode.rows.some(r=>r.opened?.leadId===lost.id));
 const stale=structuredClone(view);
 stale.tasks.push({id:'reopened',leadId:lost.id});
 assert.throws(()=>restoreHidden(full,stale),/Graveyard/);
 for(const item of [{company:'Synthetic Works Limited'},{company:'Renamed alias',companyNumber:'22222222'}]){
  const copy=structuredClone(view);
  copy.leads.push({id:'new-id',...item});
  assert.throws(()=>restoreHidden(full,copy),/duplicate/);
 }
 console.log('PASS: Graveyard isolation, commitment and suppression retention, email queues, edits, restore, duplicate guards');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
