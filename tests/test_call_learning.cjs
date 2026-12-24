const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-call-learning-'));
try{
  cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--jsx','react-jsx','--strict','--noUnusedLocals','--noUnusedParameters','--skipLibCheck','--outDir',dir,'--rootDir','src','src/components/CallLearning.tsx'],{stdio:'inherit'});
  const {callLearning,timingHint}=require(path.join(dir,'lib/callLearning.js'));
  const today='2026-12-24',now=new Date(today+'T12:00:00Z'),morning='2026-12-01T10:00:00Z',late='2026-12-02T15:00:00Z';
  function report(state,date=now){
    const before=JSON.stringify(state),result=callLearning(state,date);
    assert.equal(JSON.stringify(state),before,'Learning must not change the workspace');
    return result;
  }
  function add(s,title='Finance Director',extra={}){
    const lead=core.buildLead({company:'Fictional '+s.leads.length,contact:'Fictional Buyer',title,mobile:'07700900123',
      crmClearance:'cleared',crmCheckedAt:today,...extra});
    s.leads.push(lead);
    return lead;
  }
  function call(s,l,at=morning,outcome='No answer',extra={},task={}){
    const t=core.addTask(s,l,'call','Test call',at.slice(0,10),{origin:'sequence',contactId:l.contacts[0].id});
    Object.assign(t,{status:'completed',completedAt:at},task);
    return core.log(s,l,'Call',outcome,'',0,{taskId:t.id,contactId:t.contactId,at,...extra});
  }
  function cohort(s,role,at,count,meaningful=0){
    for(let i=0;i<count;i++)call(s,add(s,role),at,i<meaningful?'Meaningful conversation':'No answer');
  }
  {
    const s=core.newState();
    assert.deepEqual(report(s).rows,[]);
    for(const outcome of ['No answer','Gatekeeper','Answered — No Conversation','Wrong person / not responsible',
      'Meaningful conversation','Positive response — interested','Meeting booked','Negative nurture','Callback requested',
      'Take Me Off the List','Disqualified','Closed lost','Bad or invalid number','Contact left company','Unclear']){
      call(s,add(s),morning,outcome);
    }
    call(s,add(s),morning,'No answer',{answered:true});
    call(s,add(s),morning,'Meeting booked',{answered:false});
    call(s,add(s),morning,'Meaningful conversation',{callOutcome:'no_answer'});
    call(s,add(s),morning,'',{durationMins:30,notes:'Meeting booked'});
    const result=report(s);
    assert.equal(result.rows[0].role,'FD');
    assert.deepEqual(result.rows[0].bands[0],{label:'Before noon',known:12,unknown:7,pickedUp:11,meaningful:3});
    assert.equal(result.rows[0].hint,'');
  }
  {
    const s=core.newState();
    for(const ignore of [{type:'callback'},{isCommitment:true},{origin:'callback_retry'},{dueTime:'10:00'},
      {origin:'opportunity'},{origin:'manual'},{origin:'contact_rotation'},{origin:'repair_followup'},
      {dedupeKey:'retry:a:b'},{sourceActivityIds:['prior']},{fridayCallDate:'2026-12-04'},{dedupeKey:'friday:a'},
      {type:'email'},{status:'pending'},{status:'cancelled'},{synthetic:true},{leadId:'foreign'}]){
      call(s,add(s),morning,'Meeting booked',{},ignore);
    }
    for(const extra of [{taskId:undefined},{id:''},{synthetic:true},{type:'Task'},{phoneCallLocalTime:'2026-12-04 11:59'}]){
      call(s,add(s),morning,'Meeting booked',extra);
    }
    for(const at of ['2026-12-01','2026-12-01T12:30:00','2026-11-31T08:32:00Z','2026-12-24T08:20:00Z','2027-01-05T10:00:00Z','2026-09-24T22:59:59Z']){
      call(s,add(s),at);
    }
    for(let i=0;i<2;i++)call(s,add(s,'CFO',{companyNumber:'01234567'}));
    call(s,add(s,'FD',{email:'alex@northstar.example'}));
    assert.equal(report(s).companies,0);
    call(s,add(s),'2026-09-24T23:00:00Z'); // First day in London, still yesterday in UTC.
    call(s,add(s),'2026-10-15T11:00:00Z'); // Noon BST.
    call(s,add(s),'2026-11-15T11:00:00Z'); // Eleven GMT.
    call(s,add(s),'2026-11-15T15:04:00Z','No answer',{phoneCallLocalTime:'2026-11-15 14:59'});
    call(s,add(s),'2026-12-23T23:59:59Z');
    const r=report(s);
    assert.equal(r.start,'2026-09-25');assert.equal(r.end,'2026-12-23');
    assert.deepEqual(r.rows[0].bands.map(b=>b.known),[2,2,1]);
    s.meta.demo=true;
    assert.equal(report(s).companies,0);
  }
  {
    const s=core.newState(),l=add(s);
    for(let i=0;i<50;i++)call(s,l,late,'Meeting booked');
    const a=call(s,l,morning);
    s.activities.push({...a});
    call(s,add(s),morning,'Unrecognised');
    call(s,s.leads[1],late,'Meaningful conversation');
    s.activities.reverse();
    const r=report(s);
    assert.equal(r.companies,2);
    assert.deepEqual(r.rows[0].bands.map(b=>[b.known,b.unknown,b.meaningful]),[[1,1,0],[0,0,0],[0,0,0]]);
    const unknown=add(s,'Assistant to the CFO');
    call(s,unknown,morning,'No answer',{roleAtCall:'decision_maker'});
    call(s,add(s),morning,'No answer',{contactId:null});
    call(s,add(s),morning,'No answer',{contactId:l.contacts[0].id});
    call(s,add(s,'Head of Finance'),morning,'No answer',{contactId:undefined});
    const changed=add(s,'CEO');
    core.addContact(s,changed,{name:'Other Fictional Buyer',title:'Chief Financial Officer'});
    call(s,changed,morning,'No answer',{contactId:changed.contacts[1].id});
    assert.deepEqual(report(s).rows.map(row=>[row.role,row.companies]),[['FD',2],['CFO',1],['Head of Finance',1],[null,3]]);
  }
  {
    const s=core.newState(),first=call(s,add(s),morning,'Meaningful conversation');
    const second=call(s,add(s),morning,'No answer');
    s.activities.push({...first,id:core.uid(),outcome:'No answer',at:late});
    call(s,add(s,'CEO'),morning,'Meeting booked',{id:second.id});
    for(const order of [s.activities,s.activities.slice().reverse()]){
      s.activities=order;
      const r=report(s);
      assert.equal(r.companies,3);
      assert.equal(r.rows.length,1);
      assert.equal(r.rows[0].role,null);
      assert.equal(r.rows[0].bands[0].unknown,3);
      assert.equal(r.rows[0].bands[0].known,0);
    }
  }
  {
    const s=core.newState(),target=add(s,'C.F.O.'),colleague=add(s,'CEO');
    cohort(s,'Chief Financial Officer',morning,19,15);
    cohort(s,'CEO',morning,25,25);
    cohort(s,'CFO',late,20,1);
    assert.ok(report(s).rows.every(row=>!row.hint),'Never pool roles or recommend a band below 20');
    call(s,add(s,'CFO'));
    const r=report(s),hint=timingHint(r,target.id,target.contacts[0].id);
    assert.match(hint,/CFO.*before noon.*15\/20.*1\/20/);
    assert.equal(timingHint(r,colleague.id,colleague.contacts[0].id),'');
    assert.equal(timingHint(r,target.id,colleague.contacts[0].id),'');
    assert.equal(timingHint(r,'missing',target.contacts[0].id),'');
    const optOut=add(s,'CFO'),promise=add(s,'CFO'),held=add(s,'CFO',{crmClearance:'hold'});
    optOut.contacts[0].optedOut=true;
    core.addTask(s,promise,'callback','Promised follow-up',today,{isCommitment:true});
    const next=report(s);
    for(const lead of [promise,optOut,held])assert.equal(timingHint(next,lead.id,lead.contacts[0].id),'');
    assert.equal(timingHint(next,target.id,target.contacts[0].id),hint);
    cohort(s,'CFO','2026-12-03T14:00:00Z',20,13);
    assert.ok(report(s).rows.every(row=>!row.hint),'A close third band prevents selecting a winner');
  }
  {
    const s=core.newState();
    cohort(s,'MD',morning,20,7);
    cohort(s,'MD',late,20,3);
    assert.equal(report(s).rows[0].hint,'','Overlapping intervals give no recommendation');
    cohort(s,'MD',morning,20,19);
    assert.ok(report(s).rows[0].hint);
    for(let i=0;i<12;i++)call(s,add(s,'MD'),late,'Unknown result');
    assert.equal(report(s).rows[0].hint,'','Unclear outcomes could explain the lead');
    const pickups=core.newState();
    for(let i=0;i<20;i++)call(pickups,add(pickups,'MD'),morning,'Gatekeeper');
    cohort(pickups,'MD',late,20);
    assert.equal(report(pickups).rows[0].hint,'','Pickups alone never trigger a timing hint');
  }
  console.log('Call timing tests passed');
} finally {fs.rmSync(dir,{recursive:true,force:true})}
