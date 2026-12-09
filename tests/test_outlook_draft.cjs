const assert=require('node:assert/strict'), fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-outlook-'));
try{
  cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/outlookDraft.ts']);
  const m=require(path.join(dir,'lib/outlookDraft.js')), today=core.today(), draft=(x)=>m.buildOutlookDraft(x.s,{callId:x.call.id},new Date());
  function fixture(missed=true){
    const s=core.newState();Object.assign(s.settings,{kpiFirstMode:1,coldCallMode:1,intelligenceMode:2});
    const l=core.createLead(s,{company:'Fictional Example',contact:'Jamie North',title:'Finance Director',email:'jamie+test@fictional.example',mobile:'07700900132',sector:'Recruitment',crmClearance:'cleared',crmCheckedAt:today});
    const t=s.tasks.find(t=>t.type==='call');if(missed)core.logCall(s,t,{outcome:'no_answer'});
    const call=s.activities.find(a=>a.taskId===t.id),c=l.contacts[0];
    return {s,l,c,t,call};
  }
  const x=fixture(),plain=structuredClone(x.s);
  let d=draft(x),url=new URL(m.outlookLink(d));
  assert.equal(decodeURIComponent(url.pathname),x.c.methods.find(m=>m.kind==='email').value);
  assert.match(d.body,/Hi Jamie,/);assert.match(d.body,/payroll/);
  assert.ok(d.body.endsWith('\n\nKind regards,'),'the work Outlook signature supplies the sender name');
  assert.deepEqual(structuredClone(x.s),plain,'opening and preparing make no changes');
  m.setOutlookBcc(x.s,'archive+test@fictional.example');
  d=draft(x);url=new URL(m.outlookLink({...d,subject:'R&D + FX',body:'Hi Jamie,\n\n£ & 5%?\nRegards'}));
  assert.equal(url.searchParams.get('bcc'),'archive+test@fictional.example');assert.equal(url.searchParams.get('subject'),'R&D + FX');assert.equal(url.searchParams.get('body'),'Hi Jamie,\r\n\r\n£ & 5%?\r\nRegards');
  for(const bad of ['a@b.c?bcc=you@z.io','a@b.io\r\nCc: b@x.y','a@b.io,other@x.test','a@b.io;other@x.test','bad','a@b.io\n'])assert.equal(m.outlookLink({...d,to:bad}),'');
  assert.throws(()=>m.setOutlookBcc(x.s,'a@b.c,foo@b.c'));assert.equal(m.outlookLink({...d,subject:'Hi\r\nBcc: a@b.c'}),'');
  const after=x.s.tasks.find(t=>t.type==='email');assert.equal(after.dueAt,core.businessAdd(today,1));
  const completed=m.confirmMissedEmail(x.s,x.call.id,d.stamp,d.subject,new Date());assert.equal(after.status,'completed');
  assert.equal(completed.emailRecipient,d.to);assert.equal(completed.sourceCallId,x.call.id);assert.equal(draft(x),null);
  assert.throws(()=>m.confirmMissedEmail(x.s,x.call.id,d.stamp,d.subject,new Date()));assert.equal(x.s.activities.filter(a=>a.sourceCallId).length,1);
  assert.equal(x.l.readiness,null);assert.equal(x.l.stage,'Prospecting');assert.equal(draft({...x,s:core.normalize(structuredClone(x.s))}),null);
  const confirmations=[
    x=>{x.c.optedOut=true},x=>{x.l.crmClearance='hold'},x=>{x.l.status='Disqualified'},x=>{x.l.leadPool='reserve'},x=>{x.call.contactId=null},
    x=>{x.l.crmCheckedAt='2000-01-01'},x=>{x.c.active=false},x=>{x.s.suppression.push({scope:'company',company:'fictional example'})},
    x=>{x.call.callOutcome='bad_number'},x=>{x.call.at='2001-01-01'},x=>{x.c.methods.find(m=>m.kind==='email').status='invalid'},
    x=>{core.scheduleCallback(x.s,x.l,core.businessAdd(today,5),'14:00','Buyer requested a later call',x.c.id)},
    x=>{core.snoozeTask(x.s,x.s.tasks.find(t=>t.type==='email'),core.businessAdd(today,3))},
    x=>{x.s.intelligence={version:1,events:[],commercial:{},timing:{[x.l.id]:{notBefore:core.businessAdd(today,3)}}}},
  ];
  for(const change of confirmations){const f=fixture(),was=draft(f);change(f);assert.equal(draft(f),null,String(change));assert.throws(()=>m.confirmMissedEmail(f.s,f.call.id,was.stamp,was.subject,new Date()))}
  const f=fixture(),other=core.addContact(f.s,f.l,{name:'Alex Other',email:'alex@fictional.example',mobile:'07700900342'});
  const email=f.s.tasks.find(t=>t.type==='email');email.contactId=other.id;email.methodId=other.methods.find(m=>m.kind==='email').id;
  const first=draft(f);m.confirmMissedEmail(f.s,f.call.id,first.stamp,first.subject,new Date());
  assert.equal(email.status,'pending','another contact’s work must stay pending');
  const g=fixture(),prior={...g.call,id:'fictional-conversation',at:new Date(Date.now()-86400000).toISOString(),callOutcome:'connected',outcome:'Meaningful conversation',notes:'Discussed overseas payroll.',followUpNotes:'Requested a comparison.'};
  g.s.activities.unshift(prior);let warm=draft(g);assert.ok(warm.needsWording);assert.equal(m.outlookLink(warm),'');
  assert.ok(warm.brief.includes('Requested a comparison.'));assert.ok(!warm.brief.includes('@'));
  const source={callId:g.call.id};m.saveConversationWording(g.s,source,warm.stamp,{subject:'Comparing payroll costs',body:'You mentioned the gap before payroll.'},new Date());
  warm=draft(g);assert.ok(!warm.needsWording);assert.ok(warm.body.includes('You mentioned'));assert.ok(!warm.body.includes('Discussed overseas payroll.'));
  prior.notes='Revised buyer instructions';assert.ok(draft(g).needsWording,'stale warm copy cannot be opened');
  const h=fixture(),old=draft(h);
  h.s.meta.outlookEmail={version:1,bcc:'',companies:{[h.l.id]:{evidence:m.evidenceKey([h.l.company,h.l.businessDescription||'',h.l.sector||'',h.l.standardisedIndustry||'']),subject:'A researched question',body:'If your overseas invoices are paid later, when do you convert?'}}};
  assert.equal(draft(h).subject,'A researched question');assert.throws(()=>m.confirmMissedEmail(h.s,h.call.id,old.stamp,old.subject,new Date()));
  h.l.businessDescription='New research';assert.equal(draft(h).subject,old.subject);
  const p=fixture(false),evidence=m.evidenceKey([p.l.company,p.l.businessDescription||'',p.l.sector||'',p.l.standardisedIndustry||'']);
  p.s.meta.outlookEmail={version:1,bcc:'archive@fictional.example',companies:{[p.l.id]:{evidence,subject:'Your next supplier payment',body:'I noticed your overseas suppliers. Would a quote be useful?',missedCallBody:'I just tried to call you after seeing your overseas suppliers. Would a quote be useful?',sources:[{url:'https://fictional.example/suppliers',title:'Supplier overview',fact:'Overseas suppliers are listed.'},{url:'javascript:alert(1)',title:'Unsafe link'}],researchNote:'Invoice currencies still need confirmation.'}}};
  const untouched=structuredClone(p.s),preview=m.buildOutlookDraft(p.s,{taskId:p.t.id},new Date());
  assert.equal(preview.context,'call_preview');assert.match(preview.body,/I noticed/);assert.doesNotMatch(preview.body,/just tried/);
  assert.equal(preview.sources.length,1);assert.equal(preview.researchNote,'Invoice currencies still need confirmation.');
  assert.equal(new URL(m.outlookLink(preview)).searchParams.get('bcc'),'archive@fictional.example');assert.deepEqual(structuredClone(p.s),untouched);
  const future=structuredClone(p.s);future.tasks.find(t=>t.id===p.t.id).dueAt=core.businessAdd(today,1);assert.equal(m.buildOutlookDraft(future,{taskId:p.t.id},new Date()),null);
  p.s.meta.outlookEmail.contacts={[p.c.id]:{leadId:p.l.id,evidence,hold:true}};assert.equal(m.buildOutlookDraft(p.s,{taskId:p.t.id},new Date()),null,'a researched cold-contact hold must block company fallback');
  p.s.meta.outlookEmail.contacts[p.c.id].evidence='stale';assert.ok(m.buildOutlookDraft(p.s,{taskId:p.t.id},new Date()),'an obsolete hold does not apply to unrelated new evidence');
  delete p.s.meta.outlookEmail.contacts[p.c.id];
  core.logCall(p.s,p.t,{outcome:'no_answer'});p.call=p.s.activities.find(a=>a.taskId===p.t.id);
  const missed=draft(p);assert.equal(missed.context,'missed_call');assert.match(missed.body,/I just tried to call you/);assert.ok(missed.body.endsWith('\n\nKind regards,'));
  p.s.meta.outlookEmail.contacts[p.c.id]={leadId:p.l.id,evidence,hold:true};assert.equal(draft(p),null,'the same cold-contact hold applies after the missed call');
  console.log('PASS: Outlook fields and encoding, signature-free close, truthful pre-call/missed-call copy, source review, cold-contact holds, source contact, one-time confirmation, promises, consent and stale evidence.');
}finally{fs.rmSync(dir,{recursive:true,force:true});delete global.window}
