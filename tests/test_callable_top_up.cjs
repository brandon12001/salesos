const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const at='2026-11-23T10:00:00Z';
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[at]))}static now(){return Date.parse(at)}}
let idx=0;const sandbox={module:{exports:{}},console,Date:FixedDate,crypto:{randomUUID:()=>`fiction-${++idx}`}};
vm.runInNewContext(fs.readFileSync('public/legacy/core.js','utf8'),sandbox);
const core=sandbox.module.exports;global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-callable-top-up-'));
const compiled=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/callableTopUp.ts'],{encoding:'utf8'});
if(compiled.status)throw Error(compiled.stdout||compiled.stderr);
const top=require(path.join(dir,"lib/callableTopUp.js"));
const now=new Date(at),day=at.slice(0,10);
function add(s,i,extra={}){
 return core.createLead(s,{company:'Fictional '+i+' Ltd',contact:'Fictional Contact',title:'Finance Director',
 mobile:'077009'+String(i).padStart(5,'0'),crmClearance:'cleared',crmCheckedAt:day,
 researchRationale:'Fictional recurring supplier flow',researchDate:day,opportunityScore:85,readiness:1,...extra});
}
try {
 const s=core.newState();
 for(let i=1;i<=299;i++)add(s,i);
 const wrong=add(s,301,{title:'Finance Manager'});
 const bad=add(s,302);bad.contacts[0].methods[0].status='invalid';
 const blocked=add(s,303);blocked.contacts[0].methods[0].doNotCall=true;
 add(s,304,{status:'Negative Nurture'});add(s,305,{status:'Disqualified'});
 const excluded=add(s,306);excluded.contacts[0].roleStatus='not_responsible';
 const promised=add(s,307);
 const commitment=core.addTask(s,promised,'callback','Buyer agreed',day,{isCommitment:true});
 const held=add(s,310,{leadPool:'reserve',crmClearance:'hold'});
 const stale=add(s,311,{leadPool:'reserve',crmCheckedAt:'2026-10-01'});
 const dupe=add(s,312,{leadPool:'reserve',mobile:'07700900001',opportunityScore:99});
 const good=add(s,313,{leadPool:'reserve'});
 const more=add(s,314,{leadPool:'reserve'});
 // Older preferred contact exists but only the eligible FD may get the first call.
 const badPreferred=core.addContact(s,good,{name:'Fictional junior',title:'Assistant',mobile:'07700900315'});
 good.primaryContactId=badPreferred.id;
 assert.equal(top.callableTopUpPlan(s,now).count,299);
 assert.equal(top.topUpCallableProspects(s,now),0);
 s.settings.callableTopUp=1;
 const pause=(id,_contact,_type,t)=>id===more.id||id===good.id&&t?.methodId?'Review exact first call':'';
 assert.equal(top.topUpCallableProspects(s,now,pause),0,'check assigned senior route before activation');
 assert.equal(good.leadPool,'reserve');
 assert.equal(more.leadPool,'reserve');
 const juniorOnly=(_id,contact)=>contact===badPreferred.id?'Junior contact paused':'';
 assert.equal(top.callableTopUpPlan(s,now,juniorOnly).ready[0].route.contactId,good.contacts.find(c=>c.title==='Finance Director').id);
 assert.equal(top.topUpCallableProspects(s,now,juniorOnly),1);
 assert.equal(top.callableTopUpPlan(s,now).count,300);
 const added=s.tasks.find(t=>t.leadId===good.id&&t.status==='pending'&&t.type==='call');
 assert.equal(added.contactId,good.contacts.find(c=>c.title==='Finance Director').id);
 assert.equal(commitment.status,'pending');
 assert.equal(top.topUpCallableProspects(s,now),0);
 for(const l of [held,stale,dupe,more])assert.equal(l.leadPool,'reserve');
 const first=s.leads[0],firstCall=s.tasks.find(t=>t.leadId===first.id&&t.type==='call');
 core.logCall(s,firstCall,{outcome:'bad_number'});
 assert.equal(top.callableTopUpPlan(s,now).count,299);
 const loggedCalls=s.activities.filter(a=>a.type==='Call').length;
 assert.equal(top.topUpCallableProspects(s,now),1);
 assert.equal(more.leadPool,'active');
 assert.equal(top.callableTopUpPlan(s,now).count,300);
 assert.equal(s.activities.filter(a=>a.type==='Call').length,loggedCalls);
 core.changeStatus(s,s.leads[1],'Disqualified','Fictional disqualification');
 const plan=top.callableTopUpPlan(s,now);
 // A reserve phone which duplicates a still-valid route on a disqualified row
 // is not used to inflate the remaining count if it is on an active person.
 assert.equal(plan.count,299);
 assert.equal(top.topUpCallableProspects(s,now),0);
 assert.equal(commitment.status,'pending');
 assert.equal(wrong.status,'Active');
 assert.deepEqual(Array.from(core.checkInvariants(s)),[]);
 console.log('PASS: callable stock cap, replacement, holds, bad routes, dedupe, exact title, shortage and promises');
} finally {fs.rmSync(dir,{recursive:true,force:true});}
