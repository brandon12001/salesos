const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const core=require('./core.cjs');
global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-coverage-'));
try {
  cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/bookCoverage.ts'],{stdio:'inherit'});
  const {bookCoverage}=require(path.join(dir,'lib/bookCoverage.js'));
  const now=new Date('2026-03-31T12:00:00Z'), at='2026-03-30T10:00:00Z';
  const report=(s,clock=now)=>{
    const before=JSON.stringify(s),result=bookCoverage(s,clock);
    assert.equal(JSON.stringify(s),before,'calculating coverage must not mutate the workspace');
    return result;
  };
  const add=(s,id,industryCategory='media')=>{
    const l=core.buildLead({company:'Fictional '+id+' Ltd',contact:'Test Person',mobile:'07700900110'});
    Object.assign(l,{id,industryCategory});
    s.leads.push(l);
    return l;
  };
  const log=(s,l,type,outcome,options={})=>core.log(s,l,type,outcome,'',0,{at,contactId:l.contacts[0].id,...options});
  const done=(s,l,channel,outcome,options={})=>{
    const task=core.addTask(s,l,channel,'Fictional test task','2026-03-29',{contactId:l.contacts[0].id});
    Object.assign(task,{status:'completed',completedAt:options.at||at});
    return log(s,l,['call','callback'].includes(channel)?'Call':'Task',outcome,{taskId:task.id,...options});
  };
  const stage=(s,l,oldStage,newStage,when=at)=>log(s,l,'Pipeline','Stage changed',{at:when,oldStage,newStage});
  {
    const s=core.newState(),l=add(s,'a'),other=add(s,'b');
    const a=done(s,l,'call','No answer',{callOutcome:'no_answer'});
    s.activities.push({...a},{...a,id:'duplicate-task'});
    done(s,l,'callback','Gatekeeper');
    done(s,l,'email','Email sent (manually confirmed)');
    done(s,l,'linkedin_connect','Completed (manually confirmed)');
    done(s,l,'linkedin_message','Completed (manually confirmed)');
    done(s,other,'email','Email sent (mail merge manually confirmed)',{emailBatchId:'fictional'});
    s.meta.callLogImports={version:1,records:[{leadId:l.id,activityId:a.id,date:'2026-03-30'},{leadId:other.id,date:'2026-03-30'}]};
    const {current,previous,sectors}=report(s);
    assert.deepEqual([current.companies,current.calls,current.emails,current.linkedin,current.attempts],[2,1,2,1,6]);
    assert.deepEqual([current.byLead.get(l.id).attempts,current.byLead.get(other.id).call],[5,false]);
    assert.equal(current.conversations+current.positive+previous.attempts,0);
    assert.deepEqual(sectors,[{industry:'Media & Publishing',companies:2,attempts:6,conversations:0,positive:0,meetings:0,firstTrades:0,lowSample:true}]);
  }
  {
    const s=core.newState(),l=add(s,'c'),other=add(s,'d');
    for (const outcome of ['Snoozed','Skipped to next working day','Completed','Copied address','Opened draft','Email bounced']) {
      done(s,l,'email',outcome,{emailRecipient:'test@example.invalid'});
    }
    done(s,l,'linkedin_connect','Opened profile');
    done(s,l,'linkedin_message','Completed');
    done(s,l,'manual','Completed (manually confirmed)');
    done(s,l,'call','Bad or invalid number',{callOutcome:'bad_number'});
    log(s,l,'Call','Bad or invalid number');
    log(s,l,'Call','Bad or invalid number',{callOutcome:'no_answer'});
    done(s,l,'call','No answer',{callOutcome:'meeting_booked'});
    done(s,l,'call','Meeting booked',{callOutcome:'negative_nurture'});
    done(s,l,'call',' Disqualified ',{callOutcome:'positive_response'});
    done(s,l,'call','Snoozed',{callOutcome:'connected'});
    log(s,l,'Call','Imported duration',{durationMins:2,notes:'Meaningful conversation'});
    log(s,l,'Call','No answer',{at:'2026-04-01T00:00:00Z'});
    log(s,l,'Call','No answer',{at:'invalid'});
    log(s,l,'Call','No answer',{leadId:'unknown'});
    log(s,l,'Call','Callback requested',{taskId:'missing'});
    log(s,l,'Task','Email sent (manually confirmed)');
    done(s,l,'email','Email sent (manually confirmed)',{leadId:other.id});
    done(s,l,'call','No answer');
    s.tasks.at(-1).status='pending';
    log(s,l,'Opportunity','Positive response recorded');
    stage(s,l,'Prospecting','Meeting Booked');
    s.meta.callLogImports={version:1,records:[{leadId:other.id,date:'2026-03-30'}]};
    const r=report(s);
    assert.equal(r.current.companies+r.previous.companies+r.sectors.length,0);
  }
  {
    const s=core.newState();
    const outcomes=[['negative_nurture','Negative nurture'],['closed_lost','Closed lost'],['disqualified','Disqualified']];
    for (const [code,label] of outcomes) {
      const l=add(s,code);
      done(s,l,'call',label,{callOutcome:code});
      log(s,l,'Call',label,{at:'2026-03-26T11:00:00Z'});
      s.readinessHistory.push({id:'change-'+code,leadId:l.id,at,from:1,to:3,evidence:'Unrelated update'});
    }
    done(s,add(s,'optout'),'call','Take Me Off the List',{callOutcome:'optout'});
    const r=report(s);
    assert.deepEqual([r.current.calls,r.current.conversations,r.current.positive],[4,3,0]);
    assert.deepEqual([r.previous.calls,r.previous.conversations,r.previous.positive],[3,3,0]);
    assert.deepEqual([r.sectors[0].attempts,r.sectors[0].conversations,r.sectors[0].positive],[7,3,0]);
    const later='2026-03-30T11:00:00Z';
    done(s,s.leads[0],'callback','Meaningful conversation',{callOutcome:'connected',at:later});
    assert.equal(report(s).current.positive,0,'a later conversation cannot validate an earlier gain');
    s.readinessHistory.push({id:'confirmed',leadId:s.leads[0].id,at:later,from:3,to:4,evidence:'Asked for help'});
    assert.equal(report(s).current.positive,1,'an evidenced gain at an eligible conversation counts');
  }
  {
    const s=core.newState(),l=add(s,'dst');
    // London moved forward on 29 March. These two dials straddle Monday.
    log(s,l,'Call','No answer',{at:'2026-03-29T22:59:59Z'});
    log(s,l,'Call','Callback requested',{at:'2026-03-29T23:00:00Z'});
    log(s,l,'Call','Meaningful conversation',{at:'2026-03-22T23:59:59Z'});
    log(s,l,'Call','No answer',{at:'2026-03-04T00:00:00Z'});
    log(s,l,'Call','Meeting booked',{at:'2026-03-03T23:59:59Z'});
    l.status='Take Me Off the List';
    const r=report(s);
    assert.deepEqual([r.today,r.current.start,r.current.end,r.previous.start,r.previous.end,r.sectorStart],
      ['2026-03-31','2026-03-30','2026-04-05','2026-03-23','2026-03-29','2026-03-04']);
    assert.deepEqual([r.current.attempts,r.current.conversations,r.current.positive,r.previous.attempts,r.previous.conversations],[1,1,0,1,0]);
    assert.equal(r.sectors[0].attempts,4);
    assert.equal(r.sectors[0].meetings,0);
    assert.equal(report(s,new Date('2026-03-29T22:59:59Z')).current.start,'2026-03-23');
    assert.equal(report(s,new Date('2026-03-29T23:00:00Z')).current.start,'2026-03-30');
    const autumn=report(s,new Date('2026-10-25T23:59:59Z'));
    assert.equal(autumn.current.start,'2026-10-19');
    assert.equal(report(s,new Date('2027-01-01T00:00:00Z')).current.start,'2026-12-28');
  }
  {
    const s=core.newState(),l=add(s,'meeting'),other=add(s,'second'),third=add(s,'third','unclassified');
    stage(s,l,'Account Open','First Trade','2026-03-31T09:00:00Z');
    stage(s,l,'Discovery Complete','Meeting Booked');
    done(s,l,'call','Meeting booked',{callOutcome:'meeting_booked'});
    log(s,l,'Call','Meaningful conversation');
    stage(s,other,'Discovery Complete','Meeting Booked','2026-03-30T09:59:59Z');
    stage(s,other,'Successful Meeting','Meeting Booked');
    stage(s,other,'Account Open','First Trade','2026-03-31T09:00:00Z');
    stage(s,other,'Account Open','First Trade','2026-01-01T09:00:00Z');
    stage(s,other,'Account Open','First Trade','2026-04-01T09:00:00Z');
    log(s,other,'Call','No answer');
    stage(s,third,'Prospecting','Meeting Booked');
    const r=report(s);
    assert.deepEqual([r.current.companies,r.current.conversations,r.current.positive,r.current.meetings,r.current.firstTrades],[2,1,1,1,1]);
    assert.equal(r.sectors.length,1);
    assert.equal(r.sectors[0].meetings,1);
    assert.equal(r.sectors[0].firstTrades,1);
  }
  {
    const s=core.newState(),l=add(s,'e'),other=add(s,'f'),third=add(s,'g'),fourth=add(s,'h');
    done(s,l,'email','Email sent (manually confirmed)');
    log(s,other,'Call','No answer');
    log(s,third,'Call','Meaningful conversation');
    log(s,fourth,'Call','Meaningful conversation');
    const event={leadId:l.id,contactId:l.contacts[0].id,category:'opportunity',observedAt:'2026-03-30',at,attested:true,evidence:'Requested a comparison'};
    const next={...event,leadId:other.id,contactId:other.contacts[0].id};
    s.meta.workQueues={version:1,records:{},events:[event,{...event,leadId:other.id},
      {...next,observedAt:'2026-03-28'},{...next,attested:false},{...next,observedAt:'2026-04-01'}]};
    const readiness={id:'r1',leadId:third.id,at,from:1,to:3,evidence:'Asked to review'};
    s.readinessHistory.push(readiness,{...readiness,leadId:other.id},{...readiness,leadId:fourth.id,evidence:' '});
    const {current}=report(s);
    assert.equal(current.positive,2);
    assert.equal(current.byLead.get(l.id).positive,true);
    assert.equal(current.byLead.get(third.id).positive,true);
  }
  {
    const s=core.newState();
    for (let i=0;i<20;i++) log(s,add(s,'business-'+i,'manufacturing'),'Call','No answer');
    const l=add(s,'other','unclassified');
    for(let i=0;i<25;i++) log(s,l,'Call','No answer');
    const r=report(s);
    assert.equal(r.minimumSample,20);
    assert.deepEqual(r.sectors.map(x=>[x.companies,x.attempts,x.lowSample]),[[20,20,false],[1,25,true]]);
  }
  console.log('Book coverage passed: London calendar, unique logged attempts, attribution, dated evidence and industry cohorts.');
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
