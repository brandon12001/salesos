const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const core = require('./core.cjs');
global.window = {SalesCore:core};
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'salesos-commitments-'));
const now = new Date('2026-09-16T13:00:00Z');
const day = '2026-09-16';
const clone = x => JSON.parse(JSON.stringify(x));
function fixture() {
  const s=core.newState();
  const l=core.createLead(s,{company:'Fictional Harbour Tools',contact:'Arden Field',mobile:'07700900012',email:'arden@example.invalid',crmClearance:'cleared',crmCheckedAt:day,readiness:1});
  const first=s.tasks[0]; first.dueAt=day;
  const c=l.contacts[0]; let n=0;
  function event(notes, options={}) {
    const a={id:'sample-'+(++n),leadId:l.id,contactId:c.id,at:'2026-09-15T10:'+String(n).padStart(2,'0')+':00Z',type:'Call',outcome:'Meaningful conversation',notes,xp:0,...options};
    s.activities.push(a);return a;
  }
  function task(type,title,opts={}) {
    const t={...first,id:'task-'+(++n),type,title,origin:'progression',dueAt:day,dueTime:'',isCommitment:false,description:'',status:'pending',...opts};s.tasks.push(t);return t;
  }
  function plan(nextStep) {s.meta.opportunities={version:1,records:{[l.id]:{nextStep,updatedAt:day+'T08:00:00Z',barrier:''}}}}
  function person(name) {return core.addContact(s,l,{name,email:'another@example.invalid',mobile:'07700900013'});}
  return {s,l,c,first,event,task,plan,person};
}

try {
  cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/commitments/queue.ts','src/lib/importer.ts']);
  const {commitmentQueue,filterCommitments}=require(path.join(dir,'lib/commitments/queue.js'));
  const {importLusha}=require(path.join(dir,'lib/importer.js'));
  function replay(f) {
    const before=JSON.stringify(f.s), rows=commitmentQueue(f.s,now);
    assert.equal(JSON.stringify(f.s),before,'a preview must not write anything');
    assert.deepEqual(rows,commitmentQueue(f.s,now),'replay must be deterministic');
    assert.equal(new Set(rows.map(r=>r.key)).size,rows.length);
    return clone(rows);
  }
  const kinds=rows=>rows.map(r=>r.kind).sort();
  function run(label,fn) {fn();console.log('PASS '+label)}

  run('F01 separate recap and buyer callback window',()=>{
    const f=fixture();f.event('I promised to send a written summary. Please call me in February 2027.');
    const rows=replay(f);assert.deepEqual(kinds(rows),['callback','recap']);const cb=rows.find(r=>r.kind==='callback');
    assert.equal(cb.buyerWindow.start,'2027-02-01');assert.equal(cb.buyerWindow.end,'2027-02-28');assert.equal(cb.review,undefined);
    assert.equal(cb.status,'Upcoming');assert.equal(rows[0].madeBy,'You');assert.equal(rows[0].recipient,f.c.name);
  });
  run('F02 conditional comparison, request, issued quote, instruction and booking',()=>{
    const f=fixture(),other=f.person('Mira Dawn');
    f.event('We agreed to benchmark their next trade. Mira handles purchasing.');
    let rows=replay(f);assert.deepEqual(kinds(rows),['referral','tradeWindow']);assert.equal(rows.find(r=>r.kind==='tradeWindow').contact.id,other.id);
    f.event('Could you quote this transfer now?',{contactId:other.id});
    rows=replay(f);assert.deepEqual(kinds(rows),['price']);assert.deepEqual(rows[0].quote,{direction:'',amount:'',valueDate:''});
    f.event('Can you price this? Buy EUR 73,000 for value tomorrow.',{contactId:other.id});
    rows=replay(f);assert.equal(rows[0].quote.amount,'EUR 73,000');assert.match(rows[0].quote.direction,/buy eur/i);assert.equal(rows[0].quote.valueDate,'tomorrow');
    f.event('Our bank quoted them. The broker sent a price.',{contactId:other.id});assert.deepEqual(kinds(replay(f)),['price']);
    f.event('Lumon issued a firm quote.',{contactId:other.id});assert.deepEqual(kinds(replay(f)),['issued']);
    f.event('The buyer accepted our quote.',{contactId:other.id});assert.deepEqual(kinds(replay(f)),['instructed']);
    f.event('Lumon accepted their dealing instruction.',{contactId:other.id});assert.deepEqual(kinds(replay(f)),['booked']);
  });
  run('F03 signature and seller email with a protected slot; separately confirmed callback can coexist',()=>{
    const f=fixture();f.event('We are awaiting the signed registration form.');f.plan('Email about the signature timing.');
    const t=f.task('callback','Saved appointment',{isCommitment:true,dueAt:'2026-09-24'});
    let rows=replay(f);assert.deepEqual(kinds(rows),['appointmentReview','email','signature']);assert.equal(rows.find(r=>r.kind==='signature').owner,'Buyer');
    assert.match(rows.find(r=>r.appointment?.id===t.id).conflict,/2026-09-24/);
    f.event('Please call me on 24 September 2026 to discuss the papers.');
    rows=replay(f);assert.deepEqual(kinds(rows),['callback','email','signature']);assert.equal(rows.find(r=>r.kind==='callback').conflict,undefined);
    f.event('The buyer signed the registration form.');assert.ok(replay(f).some(r=>r.kind==='signed'));
    f.event('Registration is completed.');assert.ok(replay(f).some(r=>r.kind==='registered'));
    f.event('The account is now open.');rows=replay(f);assert.ok(rows.some(r=>r.kind==='opened'));assert.ok(!rows.some(r=>r.kind==='booked'));
  });
  run('F04 fulfilled referral email stays with the referred recipient, including edited notes',()=>{
    const f=fixture(),recipient=f.person('Rae Lake');const a=f.event('Rae handles payments. I emailed her.');
    a.editHistory=[{before:{notes:'Try the office'},after:{notes:a.notes}}];f.task('deal','Old generic step',{description:'Ask the original contact',contactId:f.c.id});
    let rows=replay(f);assert.deepEqual(kinds(rows),['thread']);assert.equal(rows[0].contact.id,recipient.id);assert.equal(rows[0].review,undefined);
    a.notes='Speak to Rae about payments.';f.event('I already emailed the referred finance contact.');rows=replay(f);assert.deepEqual(kinds(rows),['thread']);assert.equal(rows[0].contact.id,recipient.id);
  });
  run('F05 inbound callback and conflicting outbound calendar slot',()=>{
    const f=fixture();f.event("She'll ring me in 12 minutes.",{outcome:'Callback requested'});
    const t=f.task('callback','Saved outbound slot',{isCommitment:true,dueAt:'2026-09-15',dueTime:'14:45'});
    const r=replay(f);const wait=r.find(x=>x.kind==='buyerCall');assert.ok(wait&&wait.owner==='Buyer');assert.equal(wait.buyerWindow.time,'10:13');
    const conflict=r.find(x=>x.appointment?.id===t.id);assert.match(conflict.conflict,/14:45/);assert.ok(conflict.conflict.includes('ring me'));
  });
  run('F06 newer buyer window supersedes a stale seller retry',()=>{
    const f=fixture();f.event('Please call me on Tuesday.',{outcome:'Callback requested',at:'2026-09-10T09:00:00Z'});
    f.task('call','Old retry',{origin:'callback_retry'});f.event('Try again in one week or two.',{outcome:'Answered — No Conversation'});
    const [r]=replay(f);assert.equal(r.kind,'callback');assert.equal(r.buyerWindow.start,'2026-09-22');assert.equal(r.buyerWindow.end,'2026-09-29');assert.equal(replay(f).length,1);
  });
  run('F07 later email replaces SMS or phone; draft and snooze never complete delivery',()=>{
    const f=fixture();f.event('Please text me.',{outcome:'Callback requested'});f.event('Please email me instead.',{outcome:'Answered — No Conversation'});
    f.event('Drafted an email.',{type:'Task',outcome:'Email prepared'});f.task('call','Seller retry',{origin:'callback_retry',dueAt:'2026-09-30'});
    assert.deepEqual(kinds(replay(f)),['email']);f.event('',{type:'Task',outcome:'Email sent (manually confirmed)'});assert.deepEqual(kinds(replay(f)),['thread']);
  });
  run('F08 approximate buyer timing, internal reminder and conflicting exact appointment',()=>{
    const f=fixture();f.event('The buyer suggested reconnecting around mid-2027. My reminder is June 2027.');
    f.task('callback','Protected calendar slot',{dueAt:'2027-03-08',isCommitment:true});
    const [r]=replay(f);assert.equal(r.kind,'callback');assert.match(r.buyerWindow.label,/mid-2027/);
    assert.match(r.review.label,/June/);assert.match(r.conflict,/2027-03-08/);assert.equal(r.appointment.dueAt,'2027-03-08');
  });
  run('F09 requested comparison then buyer review, no invented call',()=>{
    const f=fixture();f.event('They asked for an email. I promised to send a comparison. The buyer will review and reply. No callback agreed.');
    let r=replay(f);assert.deepEqual(kinds(r),['buyerReview','email']);assert.equal(r.find(x=>x.kind==='email').channel,'Email');
    assert.match(r.find(x=>x.kind==='email').title,/comparison/);assert.equal(r.find(x=>x.kind==='buyerReview').owner,'Buyer');
    f.event('',{type:'Task',outcome:'Email sent (manually confirmed)'});r=replay(f);assert.ok(!r.some(x=>x.kind==='email'));assert.ok(r.some(x=>x.kind==='buyerReview'));
  });
  run('F10 stop-calling, ownership check, referral without consent and regenerated/imported contacts',()=>{
    const f=fixture(),recipient=f.person('Ellis Moon');f.event('He is using Lumon already. Do not call me again. Speak to Ellis in finance.');
    let r=replay(f);assert.deepEqual(kinds(r),['customerCheck','referral']);assert.equal(r.find(x=>x.kind==='referral').contact.id,recipient.id);assert.ok(r.every(x=>!x.opportunity));
    const duplicate=core.createLead(f.s,{company:'Fictional Harbour Branch',contact:'A. Field',mobile:'07700900012',crmClearance:'cleared',crmCheckedAt:day});
    importLusha(f.s,'Company,Contact,Mobile\\nFictional Harbour Branch,A. Field,07700900012'.replace('\\n','\n'));
    f.task('callback','Regenerated phone task',{leadId:duplicate.id,contactId:duplicate.primaryContactId,isCommitment:true});
    r=replay(f);assert.ok(r.filter(x=>x.channel==='Phone').every(x=>x.status==='Blocked'));
    assert.ok(r.find(x=>x.kind==='referral').channel==='Internal');
  });
  run('control: below-threshold booked meeting keeps the original attendee even when the primary changes',()=>{
    const f=fixture(),other=f.person('Noel Prism');
    f.s.meta.commercialSuitability={version:1,records:{[f.l.id]:{classification:'below',reason:'Small documented flow'}},events:[]};f.l.primaryContactId=other.id;
    f.event('Meeting accepted.',{outcome:'Meeting booked'});f.task('deal','Attend booked meeting',{dedupeKey:'stage:'+f.l.id+':Meeting Booked',isCommitment:true,contactId:null});
    const rows=replay(f);assert.deepEqual(kinds(rows),['meeting']);assert.equal(rows[0].contact.id,f.c.id);assert.equal(filterCommitments(rows,'Meetings',true).length,1);
  });
  run('control: a failed dial fulfils the original attempt; the retry belongs to the seller',()=>{
    const f=fixture();f.event('Please call me in half an hour.',{outcome:'Callback requested'});
    const t=f.task('callback','Old commitment',{status:'completed',isCommitment:true});
    f.event('',{outcome:'No answer',taskId:t.id});f.task('call','Retry earlier call',{origin:'callback_retry',dueAt:'2026-09-18'});
    const [r]=replay(f);assert.equal(r.kind,'retry');assert.equal(r.owner,'You');assert.equal(r.buyerWindow,undefined);assert.equal(r.review.start,'2026-09-18');
  });
  run('control: ordinary first cold call, review gate, CRM and warm overrides of Best Leads',()=>{
    const f=fixture();let r=replay(f);assert.deepEqual(kinds(r),['cold']);assert.equal(r[0].opportunity,false);
    f.s.meta.commercialSuitability={version:1,records:{[f.l.id]:{classification:'below'}},events:[]};assert.deepEqual(replay(f),[]);
    f.event('Could you price this now?');r=replay(f);assert.deepEqual(kinds(filterCommitments(r,'All actions',true)),['price']);
    const g=fixture();g.l.crmCheckedAt='2000-01-01';assert.equal(replay(g)[0].status,'Blocked');
  });
  run('a colleague rotation cannot displace a requested email or revive a stopped phone route',()=>{
    const f=fixture(),second=f.person('Finley Pond');
    f.event('Please email me instead.');f.task('call','Try the colleague',{origin:'contact_rotation',contactId:second.id});
    assert.deepEqual(kinds(replay(f)),['email']);
    const g=fixture();g.event('Do not phone me again.');g.task('callback','Calendar call',{isCommitment:true});
    assert.ok(replay(g).every(r=>r.channel!=='Phone'||r.status==='Blocked'));
  });
  run('a later personal reminder cannot hide a callback due to the buyer in Best Leads',()=>{
    const f=fixture();
    f.event('Please call me on 16 September. My reminder is 21 September.');
    const [row]=replay(f);
    assert.equal(row.status,'Due');assert.equal(row.buyerWindow.start,day);
    assert.equal(row.review.start,'2026-09-21');
    assert.deepEqual(kinds(filterCommitments([row],'Callbacks',true)),['callback']);
  });
  run('a reported phone opt-out cancels a discretionary dial and follows that contact through re-import',()=>{
    for (const note of ['They asked me not to call them again.','She told us to stop phoning her.','He no longer wants phone calls.','Please take me off your calling list.']) {
      const f=fixture();f.event('Call me tomorrow.');f.event(note);
      const appointment=f.task('callback','Protected callback',{isCommitment:true});
      const copy=core.createLead(f.s,{company:'Fictional Harbour Branch',contact:'A. Field',mobile:'07700900012',crmClearance:'cleared',crmCheckedAt:day});
      importLusha(f.s,'Company,Contact,Mobile\nFictional Harbour Branch,A. Field,07700900012');
      const other=core.createLead(f.s,{company:'Fictional Inland Works',contact:'Sky Finch',mobile:'07700900099',crmClearance:'cleared',crmCheckedAt:day});
      f.s.tasks.find(t=>t.leadId===other.id).dueAt=day;
      const rows=replay(f);
      const review=rows.find(r=>r.appointment?.id===appointment.id);
      assert.equal(review?.kind,'appointmentReview',note);assert.ok(review.conflict.includes(note),note);
      assert.ok(rows.filter(r=>r.contact.id===f.c.id).every(r=>r.channel!=='Phone'||r.status==='Blocked'),note);
      assert.equal(rows.find(r=>r.leadId===copy.id)?.status,'Blocked',note);
      assert.equal(rows.find(r=>r.leadId===other.id)?.status,'Due',note);
    }
    const temporary=fixture();
    temporary.event('Please do not call me today. Please call me on 18 September instead.');
    const [next]=replay(temporary);assert.equal(next.kind,'callback');assert.equal(next.status,'Upcoming');
    assert.equal(next.buyerWindow.start,'2026-09-18');assert.equal(next.restriction,undefined);
  });
  run('seller promises, attributed buyer quotes and unattributed quotes keep the right owner and timing',()=>{
    for (const note of ["I'll call back tomorrow.",'I said I would call them back tomorrow.',"We’ll phone you back tomorrow."]) {
      const f=fixture();f.event(note);const [r]=replay(f);
      assert.equal(r.kind,'callback',note);assert.equal(r.madeBy,'You');assert.equal(r.owner,'You');
      assert.equal(r.title,'Make the promised callback');assert.equal(r.review.start,day);assert.equal(r.buyerWindow,undefined);
    }
    for (const note of ['The buyer said: “I’ll call you back tomorrow.”',"She'll call me back tomorrow."]) {
      const f=fixture();f.event(note);const [r]=replay(f);
      assert.equal(r.kind,'buyerCall',note);assert.equal(r.owner,'Buyer');assert.equal(r.buyerWindow.start,day);assert.equal(r.review,undefined);
    }
    const unknown=fixture();unknown.event('“I’ll call back tomorrow.”',{outcome:'Callback requested'});
    const [r]=replay(unknown);assert.equal(r.kind,'review');assert.equal(r.madeBy,'Speaker unconfirmed');
  });
  run('a later standalone email instruction replaces an old dial while additional promises and protected slots survive',()=>{
    const f=fixture();f.event('Please call me on 18 September.');f.event('Please email me.');
    const appointment=f.task('callback','Protected callback',{isCommitment:true,dueAt:'2026-09-18'});
    const rows=replay(f);assert.deepEqual(kinds(rows),['appointmentReview','email']);
    assert.match(rows.find(r=>r.appointment?.id===appointment.id).conflict,/Please email me/);
    const together=fixture();together.event('Call me on 18 September. Email me.');
    assert.deepEqual(kinds(replay(together)),['callback','email']);
    const addition=fixture();addition.event('Please call me on 18 September.');addition.event('Please email me the invoice as well.');
    assert.deepEqual(kinds(replay(addition)),['callback','email']);
  });
  run('a later edit adds new evidence without re-dating older statements or reviving an old promise',()=>{
    const f=fixture(),a=f.event('Please call me tomorrow. I already emailed her.',{at:'2026-09-10T08:00:00Z'});
    a.editHistory=[{id:'fictional-edit',at:'2026-09-15T17:00:00Z',before:{notes:'Please call me tomorrow.'},after:{notes:a.notes}}];
    f.event('Please email me instead.',{at:'2026-09-14T08:00:00Z'});
    const [r]=replay(f);assert.deepEqual(kinds(replay(f)),['thread']);assert.equal(r.evidence[0].editedAt,'2026-09-15T17:00:00Z');
  });
  run('separate recipients, multiple promises of the same kind and ambiguous delivery',()=>{
    const f=fixture();
    f.event('I will email the product guide. I will email the invoice. Call me on 21 September. And please call me on 28 September.');
    let rows=replay(f);
    assert.equal(rows.filter(r=>r.kind==='callback').length,2);
    assert.equal(rows.filter(r=>r.kind==='email').length,2);
    f.event('',{type:'Task',outcome:'Email sent (manually confirmed)'});
    rows=replay(f);
    assert.ok(rows.filter(r=>r.kind==='email').every(r=>r.status==='Review'&&r.issue.includes('which request')));
  });
  run('duplicate events, replay, contact boundaries, research and negative evidence',()=>{
    const f=fixture();f.l.notes='Please send a quote. This is imported research.';assert.deepEqual(kinds(replay(f)),['cold']);
    const a=f.event('Please email me instead.');f.s.activities.push(clone(a));assert.deepEqual(kinds(replay(f)),['email']);
    const other=f.person('Robin Sail');f.event('Please call me tomorrow.',{contactId:other.id});assert.deepEqual(kinds(replay(f)),['callback','email']);
    f.event('No quote was issued. They have not accepted a dealing instruction.');assert.deepEqual(kinds(replay(f)),['callback','email']);
  });
} finally {fs.rmSync(dir,{recursive:true,force:true});delete global.window}
