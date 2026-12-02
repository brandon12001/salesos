const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const at='2026-11-18T11:00:00Z';
class FixedDate extends Date{constructor(...a){super(...(a.length?a:[at]))}static now(){return Date.parse(at)}}
let n=0;const box={module:{exports:{}},Date:FixedDate,crypto:{randomUUID:()=>`industry-fixture-${++n}`}};
vm.runInNewContext(fs.readFileSync('public/legacy/core.js','utf8'),box);
const core=box.module.exports;
const out=fs.mkdtempSync(path.join(os.tmpdir(),'industry-focus-'));
const res=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',out,'--rootDir','src','src/lib/industryFocus.ts','src/lib/intelligence/engine.ts','src/lib/workQueues.ts'],{encoding:'utf8'});
if(res.status)throw Error(res.stdout||res.stderr);
global.window={SalesCore:core};
const mod=require(path.join(out,'lib/industryFocus.js'));
const {evaluate,selectRecommendation}=require(path.join(out,'lib/intelligence/engine.js'));
const today=core.today();
function state(){const s=core.newState();s.settings.intelligenceWorkStart=0;s.settings.intelligenceWorkEnd=1440;return s}
function lead(s,company,sector,more={}){const l=core.createLead(s,{company,sector,contact:'Alex Example',title:'FD',mobile:'07700900123',email:'alex@example.invalid',crmClearance:'cleared',crmCheckedAt:today,...more});for(const t of s.tasks.filter(t=>t.leadId===l.id))t.dueAt=today;return l}
{
 const s=state(),rec=lead(s,'Fictional Recruiter','Technology recruitment'),mach=lead(s,'Fictional Machine Co','Industrial machinery');
 assert.equal(mod.inferredIndustry(rec.sector),'recruitment');
 assert.equal(mod.inferredIndustry(mach.sector),'machinery');
 assert.equal(mod.inferredIndustry('Advanced business services'),'unclassified');
 assert.equal(mod.inferredIndustry('Film production'),'media');
 assert.equal(mod.inferredIndustry('Metal fabrication'),'manufacturing');
 assert.equal(mod.industryLegacyNext(s,false).id,core.nextTask(s).id,'disabled filter preserves legacy selection');
 const off=evaluate(s,new Date(at)),offFiltered=mod.filterIndustryDecision(s,off);
 assert.equal(offFiltered,off,'disabled filter preserves intelligence decision object');
 mod.setIndustryFocus(s,{enabled:true,category:'recruitment'});
 assert.equal(mod.industryAllowsTask(s,{id:'global-review',leadId:null,type:'leadgen',isCommitment:false}),false,'global discretionary work does not interrupt focused prospecting');
 const chosen=mod.industryLegacyNext(s,false);
 assert.equal(chosen.leadId,rec.id,'legacy selection scoped to recruitment');
 const d=mod.filterIndustryDecision(s,evaluate(s,new Date(at)));
 assert.ok(d.recommendations.length>0,'recruitment suggestions exist');
 assert.ok(d.recommendations.every(r=>r.leadId===rec.id),'intelligence excludes out-of-focus industry');
 assert.equal(selectRecommendation(d,{callBlock:true}).leadId,rec.id);
 const promise=core.addTask(s,mach,'callback','Promised machinery callback',today,{origin:'commitment',isCommitment:true,dueTime:'09:00',contactId:mach.contacts[0].id});
 assert.equal(mod.industryLegacyNext(s,true).id,promise.id,'legacy respects out-of-industry promise');
 const dd=mod.filterIndustryDecision(s,evaluate(s,new Date(at)));
 assert.equal(selectRecommendation(dd,{callBlock:true}).leadId,mach.id,'intelligence respects out-of-industry promise');
 assert.equal(mod.industryAllowsTask(s,promise),true);
 const discretionary=s.tasks.find(t=>t.leadId===mach.id&&!mod.isProtectedIndustryTask(t));
 assert.ok(discretionary&&!mod.industryAllowsTask(s,discretionary));
 const restored=core.normalize(JSON.parse(JSON.stringify(s)));
 assert.equal(mod.industryFocusConfig(restored).category,'recruitment','settings survive backup/restore');
 mod.setLeadIndustry(s,mach.id,'recruitment');
 assert.equal(mod.industryForLead(s,mach),'recruitment');
 assert.equal(mod.industryForLead(core.normalize(JSON.parse(JSON.stringify(s))),core.normalize(JSON.parse(JSON.stringify(s))).leads.find(l=>l.id===mach.id)),'recruitment','manual category survives core normalization');
 const id=mod.addIndustryCategory(s,'Marine surveying');
 mod.setLeadIndustry(s,rec.id,id);
 assert.equal(mod.industryForLead(s,rec),id);
 assert.equal(mod.industryLabel(s,id),'Marine surveying');
 assert.throws(()=>mod.addIndustryCategory(s,'Marine surveying'),/exists/);
 mod.setLeadIndustry(s,rec.id,'');
 assert.equal(mod.industryForLead(s,rec),'recruitment','clear override returns to sector');
 console.log('PASS: default-off parity, industry matching, manual overrides, both engines, protected callbacks, JSON persistence');
}
{
 const s=state();
 const rec=lead(s,'Fictional Reserve Recruiter','Executive Search',{leadPool:'reserve',opportunityScore:90,researchDate:today,researchRationale:'Verified recruitment business',crmNote:'Manual check'});
 const mach=lead(s,'Fictional Reserve Manufacturer','Machinery distribution',{leadPool:'reserve',opportunityScore:70,researchDate:today,researchRationale:'Verified machinery business',crmNote:'Manual check'});
 const held=lead(s,'Fictional Held Recruiter','Recruitment',{leadPool:'reserve',opportunityScore:99,researchDate:today,researchRationale:'Verified company',crmClearance:'hold',crmNote:'Owned elsewhere'});
 assert.equal(mod.industryReserveSupply(s,'recruitment').eligible,1,'held prospect excluded from available industry reserve');
 assert.equal(mod.industryReserveSupply(s,'recruitment').eligibleCallable,1);
 assert.equal(mod.industryReserveSupply(s,'machinery').eligible,1);
 assert.equal(core.activateReserve(s,[held.id],{minScore:60}).activated,0,'filter cannot bypass Salesforce Hold');
 assert.equal(core.activateReserve(s,[mach.id],{minScore:60}).activated,1);
 assert.equal(core.activateReserve(s,[rec.id],{minScore:60}).activated,1);
 console.log('PASS: industry reserve supply, callable distinction, existing CRM safety');
}
{
 const s=state(),l=lead(s,'Fictional Travel Software Recruitment Plc','Unknown');
 const inputs=[
  ['Healthcare Recruitment','Medical devices','recruitment'],['Bespoke travel','Physical goods','travel'],
  ['Other / Needs Classification','Asian grocery importer and wholesaler','food-drink'],['Publishing software','Publishing','software'],
  ['Wholesale & Distribution','Computer components distribution','electronics'],['Industrial Equipment & Manufacturing','Metal fabrication','machinery'],
  ['Other / Needs Classification','Aircraft parts distributor','aerospace'],['Medical device manufacturing','Manufacturing','healthcare'],
  ['','Staffing software','software'],['','Technology recruitment','recruitment'],['Manufacturing','Metal fabrication','manufacturing'],
  ['','Aircraft component manufacturing','aerospace'],['Marketing & Advertising','Technology clients','marketing'],
  ['Translation & Language Services','','languages'],['Wholesale & Distribution','Physical goods','wholesale'],
  ['Other / Needs Classification','Physical goods','unclassified'],['','Unknown','unclassified'],
  ['','Travel software','software'],['Travel insurance','','finance'],['','Food packaging','packaging'],
  ['','Education','other'],['','Charities','other']
 ];
 for(const [research,sector,expected] of inputs){
  l.standardisedIndustry=research;l.sector=sector;
  assert.equal(mod.industryForLead(s,l),expected,research+' / '+sector);
 }
 l.standardisedIndustry='Bespoke travel';
 mod.setLeadIndustry(s,l.id,'other');assert.equal(mod.industryForLead(s,l),'other');
 mod.setLeadIndustry(s,l.id,'');assert.equal(mod.industryForLead(s,l),'travel');
 s.meta.industryFocus={enabled:true,category:'custom:travel-tourism',customCategories:['Travel & Tourism','Marine surveying']};
 l.industryCategory='custom:travel-tourism';
 const restored=core.normalize(JSON.parse(JSON.stringify(s)));
 assert.equal(mod.industryFocusConfig(restored).category,'travel');
 assert.equal(mod.industryForLead(restored,restored.leads[0]),'travel');
 assert.equal(mod.industryOptions(restored).filter(o=>o.label==='Travel & Tourism').length,1);
 assert.ok(mod.industryOptions(restored).some(o=>o.id==='custom:marine-surveying'));
 assert.throws(()=>mod.addIndustryCategory(s,'Travel and Tourism'),/exists/);
 console.log('PASS: specific and broad research labels, ambiguous evidence, preserved manual and legacy custom sector choices');
}
{
 const q=require(path.join(out,'lib/workQueues.js')),k=require(path.join(out,'lib/kpiFirst.js')),now=new Date(at);
 for(const mode of [2,1]){
  const s=state();s.settings.intelligenceMode=mode;s.settings.coldCallMode=1;
  const trip=lead(s,'Example Travel','Holiday operator'),fish=lead(s,'Example Foods','Seafood processing');
  const future=lead(s,'Example Future','Tailor-made travel'),blocked=lead(s,'Example Held','Bespoke travel');
  for(const t of s.tasks){if(t.leadId===future.id)t.dueAt='2027-01-01'}
  blocked.crmClearance='hold';
  const src=()=>mode===1?evaluate(s,now).recommendations.map(r=>r.task):q.legacyActionableTasks(s,now);
  const view=()=>mode===1?q.focusDecision(s,evaluate(s,now),now).recommendations.map(r=>r.task):q.legacyWorkTasks(s,now);
  function counts(){return q.queueCounts(s,src(),q.queueClassifications(s,now),now)}
  assert.deepEqual([...counts().callsByIndustry].sort(),[['food-drink',1],['travel',1]]);
  mod.setIndustryFocus(s,{enabled:true,category:'travel'});
  assert.deepEqual(Array.from(view(),t=>t.leadId),[trip.id]);
  assert.deepEqual([...counts().callsByIndustry].sort(),[['food-drink',1],['travel',1]],'picker shows other sectors before switching');
  q.setWorkQueue(s,'gold');assert.equal(counts().callsByIndustry.size,0,'availability honours the selected work queue');
  q.setWorkQueue(s,'recommended');mod.setIndustryFocus(s,{category:'aerospace'});
  assert.equal(view().length,0,'empty industry never falls through to unrelated work');
  const callback=core.scheduleCallback(s,fish,today,'09:00','Promised fictional call',fish.contacts[0].id);
  assert.equal(view()[0].id,callback.id,'promise pre-empts an empty sector');
  const n=counts();assert.equal(n.commitments,1);assert.equal(n.callsByIndustry.has('aerospace'),false,'outside promise is never counted as a call in the selected sector');
  mod.setIndustryFocus(s,{category:'food-drink'});assert.equal(n.callsByIndustry.get('food-drink'),view().length,'count matches the calls actually offered by this engine');
 }
 const s=state();s.settings.kpiFirstMode=1;
 const reserve=(label,sector)=>lead(s,label,sector,{leadPool:'reserve',opportunityScore:85,researchDate:today,researchRationale:'Fictional sourcing research',crmNote:'Manual check'});
 const hotel=reserve('Fictional Hotels','Tour operator'),food=reserve('Fictional Kitchens','Food distribution');
 mod.setIndustryFocus(s,{enabled:true,category:'travel'});
 assert.deepEqual(Array.from(k.reserveCallCandidates(s,now),l=>l.id),[hotel.id]);
 assert.equal(k.replenishCallSupply(s,now,true).activated,1);
 assert.equal(food.leadPool,'reserve','calling-session refill cannot activate an unrelated industry');
 console.log('PASS: queue-aware counts, future and held exclusion, exhausted industries, protected callbacks and scoped refill');
}
