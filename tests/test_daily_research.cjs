const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'daily-research-'));
try{
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/dailyResearch.ts'],{stdio:'inherit'});
 const {profile,readFindings}=require(path.join(dir,'lib/dailyResearch.js'));
 const now=new Date('2026-12-23T12:00:00Z'),date='2026-12-23';
 const s=core.newState(),lead=core.buildLead({company:'Example Fictional',companyNumber:'12345678',contact:'Example Buyer',title:'Finance Director',crmClearance:'cleared',mobile:'07700900111'});
 s.leads.push(lead);
 const contact=lead.contacts[0],contactId=contact.id;
 const brief={kind:'brief',date,fact:'The business buys testing equipment.',url:'https://fictional.example/test',question:'How is it invoiced?'};
 const registry={...brief,kind:'registry',url:'https://find-and-update.company-information.service.gov.uk/company/12345678',fact:'Entity requires review.',review:true};
 const role={...brief,kind:'role',contactId,fact:'Finance Director'};
 const office={...registry,kind:'office',contactId,fact:'Director',review:false,url:registry.url+'/officers'};
 const warning={...brief,kind:'warning',contactId,fact:'Check the role before outreach.'};
 const row={lead_id:lead.id,company:lead.company,company_number:'12345678',checked_on:date,items:[brief,role,office,registry,warning]};
 const before=JSON.stringify({s,row}),result=profile(s,lead,row,now);
 assert.equal(result.alert,registry);assert.ok(result.hasAlert&&result.companyFresh);
 assert.equal(result.people[0].authority,false);assert.equal(result.people[0].role,role);assert.equal(result.people[0].office,office);
 assert.equal(result.people[0].target,'FD');assert.equal(result.people[0].warning,warning);
 assert.equal(JSON.stringify({s,row}),before);
 for(const edit of [{company:'Different'},{lead_id:'other'},{company_number:'87654321'},{checked_on:'2026-12-24'},{items:null}]){
  assert.deepEqual(readFindings(lead,{...row,...edit},now),[]);
 }
 for(const item of [null,{...role,contactId:undefined},{...brief,date:'2026-11-31'},{...brief,date:'2026-12-24'},{...brief,question:{}},{...registry,url:brief.url},{...brief,url:'javascript:alert(1)'},{...brief,url:'https://other:bad@fictional.example/'},{...office,url:registry.url}]){
  assert.deepEqual(readFindings(lead,{...row,items:[item]},now),[]);
 }
 const old={...brief,date:'2026-11-23'};
 assert.equal(profile(s,lead,{...row,items:[old]},now).companyFresh,false);
 assert.equal(profile(s,lead,{...row,items:[old,brief]},now).brief,brief);
 assert.equal(profile(s,lead,{...row,items:[{...warning,contactId:'other'}]},now).hasAlert,false);
 for(const c of [{...contact,optedOut:true},{...contact,active:false},{...contact,roleStatus:'not_responsible'},{...contact,roleStatus:'left_company'}]){
  assert.equal(profile(s,{...lead,contacts:[c]},row,now).people.length,0);
 }
 assert.equal(profile(s,{...lead,crmClearance:'hold'},row,now).people.length,0);
 assert.equal(profile(s,{...lead,status:'Take Me Off the List'},row,now).brief,undefined);
 assert.equal(profile(s,{...lead,status:'Disqualified'},row,now).registry,undefined);
 assert.equal(profile(s,lead,undefined,now).companyFresh,false);
 console.log('Daily research verified: read only, scoped, sourced, dated, suppression and role safe.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
