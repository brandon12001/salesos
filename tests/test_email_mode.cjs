const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-email-mode-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/emailMode.ts']);
 const m=require(path.join(dir,'lib/emailMode.js')),o=require(path.join(dir,'lib/outlookDraft.js')),g=require(path.join(dir,'lib/emailModeGuard.js')),now=new Date(),today=core.today();
 const pack=JSON.stringify({version:1,rows:[{rank:1,company:'Fictional Pumps',fact:'Imports from Italy',source:'Fictional evidence',subject:'Italian supplier payments',body:'I saw you buy pumps from Italy.\n\nWould you be open to a chat in January?'},{rank:2,company:'Fictional Missing',fact:'Exports to France',source:'Fictional evidence',subject:'France',body:'I saw you export to France. Would you be open to talking in January?'}]});
 function fixture(){
  const s=core.newState();const l=core.createLead(s,{company:'Fictional Pumps',contact:'Jamie North',title:'Finance Director',email:'jamie@fictional.example',mobile:'07700900132',crmClearance:'cleared',crmCheckedAt:today});
  core.createLead(s,{company:'Fictional Missing',contact:'Maya North',title:'Finance Director',crmClearance:'cleared',crmCheckedAt:today});
  s.tasks=[];o.setOutlookBcc(s,'archive@fictional.example');m.importEmailModePack(s,pack);return {s,l};
 }
 const {s,l}=fixture();let q=m.emailModeQueue(s,now);assert.equal(q[0].status,'ready');assert.equal(q[1].status,'missing');assert.match(q[0].draft.body,/Hi Jamie,.*Italy/s);assert.ok(q[0].draft.body.endsWith('Kind regards,'));
 assert.equal(new URL(o.outlookLink(q[0].draft)).searchParams.get('bcc'),'archive@fictional.example');
 assert.throws(()=>m.confirmEmailModeSent(s,'Fictional Pumps',now));
 const initial=structuredClone(s);m.emailModeQueue(s,now);assert.deepEqual(structuredClone(s),initial);
 const date=core.businessAdd(today,10);m.setEmailModeDate(s,date,now);
 m.openEmailModeDraft(s,'Fictional Pumps',q[0].draft,now);
 assert.equal(s.activities.length,initial.activities.length);assert.equal(m.emailModeQueue(s,now)[0].status,'opened');assert.ok(g.protectedEmailOpen(s,l.id,q[0].draft.to));
 assert.throws(()=>m.openEmailModeDraft(s,'Fictional Pumps',q[0].draft,now));
 const reload=core.normalize(JSON.parse(JSON.stringify(s)));assert.equal(m.emailModeQueue(reload,now)[0].status,'opened');
 m.confirmEmailModeSent(s,'Fictional Pumps',now);assert.equal(m.emailModeQueue(s,now)[0].status,'sent');assert.equal(s.activities.filter(a=>a.emailRecipient).length,1);
 assert.equal(s.tasks.find(t=>t.type==='call').dueAt,date);assert.equal(l.stage,'Prospecting');assert.equal(l.readiness,null);assert.equal(core.checkInvariants(s).length,0);
 assert.throws(()=>m.confirmEmailModeSent(s,'Fictional Pumps',now));m.importEmailModePack(s,pack);assert.equal(m.emailModeQueue(s,now)[0].status,'sent');
 for(const change of [x=>x.l.crmClearance='hold',x=>x.l.contacts[0].optedOut=true,x=>x.l.leadPool='reserve',x=>x.l.stage='Meeting Booked',x=>x.l.crmCheckedAt='2000-01-01',x=>core.scheduleCallback(x.s,x.l,core.businessAdd(today,5),'12:00','Buyer promise',x.l.contacts[0].id)]){
  const f=fixture();change(f);assert.notEqual(m.emailModeQueue(f.s,now)[0].status,'ready');
 }
 const personal=fixture();personal.l.contacts[0].methods.find(m=>m.kind==='email').value='example@gmail.com';
 assert.equal(m.emailModeQueue(personal.s,now)[0].status,'missing');
 const held=fixture(),heldPack=JSON.parse(pack);Object.assign(heldPack.rows[0],{hold:true,holdReason:'Confirm entity first.'});m.importEmailModePack(held.s,JSON.stringify(heldPack));
 assert.equal(m.emailModeQueue(held.s,now)[0].reason,'Confirm entity first.');
 const decline=fixture();decline.s.activities.push({id:'brief',type:'Call',at:now.toISOString(),callOutcome:'answered_no_conversation',answerReason:'Declined to speak',leadId:decline.l.id,contactId:decline.l.contacts[0].id});
 assert.equal(m.emailModeQueue(decline.s,now)[0].status,'held');
 const due=fixture(),alt=core.addContact(due.s,due.l,{name:'Alex Test',title:'CFO',email:'alex@fictional.example'});
 core.addTask(due.s,due.l,'email','Due email',today,{contactId:due.l.contacts[0].id,origin:'followup'});
 assert.equal(m.emailModeQueue(due.s,now)[0].draft.to,'jamie@fictional.example');
 const r=fixture();q=m.emailModeQueue(r.s,now);m.openEmailModeDraft(r.s,'Fictional Pumps',q[0].draft,now);m.resetEmailModeDraft(r.s,'Fictional Pumps');assert.equal(m.emailModeQueue(r.s,now)[0].status,'ready');
 const dup=fixture();dup.s.activities.push({id:'fake',leadId:dup.l.id,at:now.toISOString(),type:'Task',outcome:'Email sent',notes:'',xp:0,emailRecipient:'jamie@fictional.example'});assert.equal(m.emailModeQueue(dup.s,now)[0].status,'held');
 assert.throws(()=>m.parseEmailModePack(JSON.stringify({version:1,rows:[...JSON.parse(pack).rows,...JSON.parse(pack).rows]})));
 if(process.env.EMAIL_MODE_PRIVATE_PACK)console.log('Private import validation:',m.parseEmailModePack(fs.readFileSync(process.env.EMAIL_MODE_PRIVATE_PACK,'utf8')).length,'rows');
 console.log('EMAIL MODE PASS: private import, BCC, ranked eligibility, opening/reset, confirmation, duplicate checks, persistence, follow-up, commitments and no stage/readiness change');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
