const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-clarity-'));
const args=['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/companyEnrichment.ts','src/lib/companyDescription.ts','src/lib/industryFocus.ts','src/lib/countryResearchList.ts'];
const compilation=cp.spawnSync(process.execPath,args,{encoding:'utf8'});
if(compilation.status!==0)throw Error(compilation.stdout||compilation.stderr);
const {planCompanyEnrichment,applyCompanyEnrichment,descriptionStamp,saveManualBusinessDescription}=require(path.join(dir,'lib/companyEnrichment.js'));
const {industryForLead}=require(path.join(dir,'lib/industryFocus.js'));
const {importLusha,parseCSV}=require(path.join(dir,'lib/importer.js'));
const {missingCountryList,countryResearchPrompt}=require(path.join(dir,'lib/countryResearchList.js'));
const {companyDescriptionParts}=require(path.join(dir,'lib/companyDescription.js'));
{
 const headline='Industrial control equipment supplier';
 const details='Supplies control units to workshops in the UK and Ireland.';
 assert.deepEqual(companyDescriptionParts(headline+'\r\n'+details+'\nExports spare parts.'),{headline,details:details+'\nExports spare parts.'});
 assert.deepEqual(companyDescriptionParts(headline+' — '+details),{headline,details});
 assert.deepEqual(companyDescriptionParts(headline+' supplying equipment to manufacturers in the UK and Ireland.'),{headline,details:'supplying equipment to manufacturers in the UK and Ireland.'});
 assert.deepEqual(companyDescriptionParts(headline+'. FY2025 sales were £12.5m.'),{headline:headline+'.',details:'FY2025 sales were £12.5m.'});
 assert.deepEqual(companyDescriptionParts(headline),{headline,details:''});
 const prose='The company works with a variety of public and private sector customers across a number of markets.';
 assert.deepEqual(companyDescriptionParts(prose,'Engineering services'),{headline:'Engineering services',details:prose});
 assert.deepEqual(companyDescriptionParts(prose,'Other / Needs Classification'),{headline:'',details:prose});
 assert.deepEqual(companyDescriptionParts('','Technology'),{headline:'',details:''});
}
function state(machinePool='active'){
 const s=core.newState();
 const recruit=core.createLead(s,{company:'Fictional Penta Recruitment Ltd',sector:'International recruitment',companyNumber:'00001234',companyDomain:'fictional-penta.example',contact:'Alex Example',mobile:'07700900121',email:'alex@example.invalid',opportunityScore:92,researchDate:'2026-11-15',researchRationale:'Original detailed recruiter research',researchSources:'Original source',crmClearance:'cleared',crmCheckedAt:core.today(),callObjective:'Original call objective',readiness:3,readinessEvidence:'Test buyer confirmed a need'});
 const machine=core.createLead(s,{company:'Fictional Doyle Machinery Ltd',leadPool:machinePool,sector:'Machinery',companyNumber:'00008765',companyDomain:'fictional-machines.example',contact:'Morgan Example',mobile:'07700900122',crmClearance:'hold',crmNote:'Colleague owns the company',opportunityScore:66,researchRationale:'Old machinery note'});
 core.addTask(s,recruit,'callback','Promise to buyer',core.today(),{isCommitment:true,contactId:recruit.contacts[0].id});
 core.log(s,recruit,'Call','Meaningful conversation','Test only',7);
 return {s,recruit,machine};
}
const headers=['Company Name','Company Number','Company Domain','Full Name','Business Description','Standardised Industry','Countries Mentioned','Currencies Confirmed','Potential Currency Pairs','International Activity Evidence','Description Verification','Research Review Flag','Research Sources','Research Rationale','Original Call Objective','Original Research Hypothesis','Opportunity Score','CRM Clearance'].join(',');
const recruiter=['Fictional Penta Recruitment Ltd','00001234','fictional-penta.example','Alex Example','Provides technology recruitment to businesses in Germany and the UK.','Recruitment & Staffing','UK; Germany','','GBP/EUR','Germany office described; invoice currency unverified','Previous sector research (not rechecked)','Verify website','https://example.invalid/recruitment','Recruits in Germany; ask about EUR invoicing','Who handles EUR contractor payments?','FX settlement is unconfirmed','0','Hold'];
const machinery=['Fictional Doyle Machinery Ltd','00008765','fictional-machines.example','Morgan Example','Imports and distributes industrial machinery and spare parts.','Machinery & Equipment Distribution','Germany','','GBP/EUR','German supplier is recorded; invoice currency not confirmed','Website reviewed 2026-11-18','','https://example.invalid/machinery','Uses German equipment suppliers; ask about currency','Are machines invoiced in EUR or GBP?','Supplier invoices unknown','100','Cleared'];
const newOne=['Fictional Unknown GmbH','','new.example','New Example','Sells industrial equipment to factories.','Machinery & Equipment Distribution','Germany','','','No verified FX activity','Unverified','','','','','','',''];
function csvRow(row){return row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')}
{
 const {s,recruit,machine}=state('reserve');
 recruit.company='Fictional "Staffing", Ltd';
 recruit.companyDomain='https://fictional-penta.example/private?session=test-only';
 recruit.countriesMentioned=' No countries mentioned ';
 delete machine.countriesMentioned;
 const known=core.createLead(s,{company:'Fictional Known Ltd'});known.countriesMentioned='India';
 const suppressed=core.createLead(s,{company:'Fictional Suppressed Ltd'});
 s.suppression.push({scope:'company',company:core.companyKey(suppressed.company)});
 const snapshot=JSON.stringify(s);
 const {companies,optedOut}=missingCountryList(s);
 assert.equal(companies.length,2);assert.deepEqual(optedOut,[suppressed.company]);
 const prompt=countryResearchPrompt(companies);
 const rows=parseCSV(prompt.split('Companies to research (CSV):\n')[1]);
 assert.deepEqual(rows.slice(1),[[recruit.company,'00001234','fictional-penta.example'],[machine.company,'00008765','fictional-machines.example']]);
 for(const privateValue of ['Alex Example','07700900121','alex@example.invalid',recruit.id,'Original buyer question','session=test-only','Fictional Known Ltd',suppressed.company])assert.ok(!prompt.includes(privateValue));
 assert.equal(JSON.stringify(s),snapshot,'opening and copying must be read-only');
 const header=prompt.split('\n').find(line=>line.startsWith('Company,Company Number,Company Domain,countriesMentioned,'));
 const finding=[recruit.company,'00001234','fictional-penta.example','Spain','Overseas office',recruit.company,'Company announcement','2026-12-01','Opened a Spanish office.','https://fictional-penta.example/news','2025-06','Who pays the office?'];
 const unknown=[machine.company,'00008765','fictional-machines.example','No countries mentioned'];
 const result=[header,csvRow(finding),csvRow(unknown)].join('\n');
 const plan=planCompanyEnrichment(s,result);
 assert.equal(plan.countryOnly,true);assert.equal(plan.changed,1);assert.equal(plan.conflicts,0);
 applyCompanyEnrichment(s,plan);
 assert.equal(recruit.countriesMentioned,'Spain');assert.equal(planCompanyEnrichment(s,result).changed,0);
 assert.deepEqual(missingCountryList(s).companies.map(c=>c.company),[machine.company]);
 assert.equal(countryResearchPrompt([]),'');
}
const csv=[headers,csvRow(recruiter),csvRow(recruiter),csvRow(machinery),csvRow(newOne)].join('\n');
{
 const {s,recruit,machine}=state();
 const snapshot={tasks:structuredClone(s.tasks),activities:structuredClone(s.activities),contacts:structuredClone(s.leads.map(l=>l.contacts)),lead:structuredClone(recruit),held:structuredClone(machine),settings:structuredClone(s.settings)};
 const plan=planCompanyEnrichment(s,csv,{replaceResearchCopy:false});
 assert.equal(plan.totalRows,4);assert.equal(plan.companies,3);assert.equal(plan.matched,2);assert.equal(plan.changed,2);assert.equal(plan.unmatched,1);assert.equal(plan.conflicts,0);
 assert.equal(plan.samples[0].after,recruiter[4]);
 assert.equal(recruit.businessDescription,'','preview must be pure');
 assert.equal(applyCompanyEnrichment(s,plan),2);
 assert.equal(recruit.businessDescription,recruiter[4]);
 assert.equal(machine.businessDescription,machinery[4]);
 assert.equal(recruit.countriesMentioned,'UK; Germany');
 assert.equal(recruit.potentialCurrencyPairs,'GBP/EUR');
 assert.equal(recruit.currenciesConfirmed||'','','do not invent confirmed currencies');
 assert.equal(recruit.researchRationale,snapshot.lead.researchRationale,'research copy remains intact by default');
 assert.equal(recruit.callObjective,snapshot.lead.callObjective);
 assert.equal(industryForLead(s,recruit),'recruitment');
 assert.equal(industryForLead(s,machine),'machinery');
 assert.equal(machine.crmClearance,'hold','CSV Cleared must not release holds');
 assert.equal(recruit.crmClearance,snapshot.lead.crmClearance,'CSV Hold must not change clearance');
 assert.equal(recruit.opportunityScore,92,'CSV score ignored');
 assert.equal(recruit.researchDate,snapshot.lead.researchDate);
 assert.equal(JSON.stringify(s.tasks),JSON.stringify(snapshot.tasks));
 assert.equal(JSON.stringify(s.activities),JSON.stringify(snapshot.activities));
 assert.equal(JSON.stringify(s.leads.map(l=>l.contacts)),JSON.stringify(snapshot.contacts));
 assert.equal(JSON.stringify(s.settings),JSON.stringify(snapshot.settings));
 assert.equal(s.leads.length,2,'enrichment never creates new companies');
 assert.equal(planCompanyEnrichment(s,csv,{replaceResearchCopy:false}).changed,0,'repeat import idempotent');
 const normalized=core.normalize(JSON.parse(JSON.stringify(s)));
 assert.equal(normalized.leads[0].businessDescription,recruiter[4]);
 assert.equal(normalized.leads[0].standardisedIndustry,'Recruitment & Staffing');
 console.log('PASS: multi-contact idempotent company-only import, saved descriptions, conservative currency geography, Industry Focus, no sales changes');
}
{
 const {s,recruit}=state();const plan=planCompanyEnrichment(s,csv,{replaceResearchCopy:true});
 assert.equal(applyCompanyEnrichment(s,plan),2);
 assert.equal(recruit.researchRationale,recruiter[13]);
 assert.equal(recruit.callObjective,recruiter[14]);
 assert.equal(recruit.researchHypothesis,recruiter[15]);
 assert.equal(recruit.opportunityScore,92);
 assert.equal(recruit.researchDate,'2026-11-15');
 console.log('PASS: opt-in research copy replacement without rescoring or changing CRM');
}
{
 const {s,recruit}=state();
 const expected=descriptionStamp(recruit);
 saveManualBusinessDescription(s,recruit.id,'Personally checked recruitment company profile.',expected);
 assert.throws(()=>saveManualBusinessDescription(s,recruit.id,'Stale manual edit',expected),/changed/);
 const plan=planCompanyEnrichment(s,csv,{replaceResearchCopy:false});
 assert.equal(plan.manualDescriptionsProtected,1);
 applyCompanyEnrichment(s,plan);
 assert.equal(recruit.businessDescription,'Personally checked recruitment company profile.');
 assert.match(recruit.descriptionVerification,/Manually edited/,'CSV must not claim it verified a manual rewrite');
 assert.equal(recruit.descriptionSources,'','old sources should not be falsely attached to new text');
 assert.equal(recruit.standardisedIndustry,'Recruitment & Staffing','other fields can still be enriched');
 assert.equal(industryForLead(s,recruit),'recruitment');
 console.log('PASS: user descriptions protected from CSV reimports');
}
{
 const {s,recruit,machine}=state();
 const plan=planCompanyEnrichment(s,csv,{replaceResearchCopy:false});
 recruit.researchRationale='Concurrent research change';
 assert.throws(()=>applyCompanyEnrichment(s,plan),/changed since preview/);
 assert.equal(machine.businessDescription,'','conflicted transaction changes nothing');
 const badReg=csv.replace('"00001234"','"99999999"');
 assert.equal(planCompanyEnrichment(s,badReg).conflicts,1,'identity conflict reported, not merged');
 const badDomain=csv.replace('"fictional-penta.example"','"other-subsidiary.example"').replace('"00001234"','""');
 assert.ok(planCompanyEnrichment(s,badDomain).conflicts>=1,'name-only domain disagreement blocked');
 // Synthetic duplicate store record: normal UI correctly prevents creating this collision.
 s.leads.push({...structuredClone(recruit),id:'fictional-duplicate-company',companyNumber:'88888888'});
 assert.equal(planCompanyEnrichment(s,csv).ambiguous,1,'duplicate company name blocked');
 assert.throws(()=>importLusha(s,csv),/Business Clarity CSV/,'regular importer refuses this file');
 console.log('PASS: stale snapshot atomic rejection, legal ID/domain collisions, ambiguity and safe importer route');
}
{
 const {s,recruit,machine}=state();
 recruit.countriesMentioned='UK';recruit.internationalActivityEvidence='Prior buyer evidence';recruit.descriptionSources='Prior source';
 const head=['Company','Countries Mentioned','Relationship Type','Evidence Entity','Evidence Strength','Review Date','International Activity Evidence','Research Sources','Activity Date','Commercial Hypothesis','Company Number','Currencies Confirmed','CRM Clearance'];
 const office=[recruit.company,'United Kingdom; France','Announced expansion','Fictional Group plc','Company announcement','2026-11-01','The group announced a Paris office.','https://example.invalid/announcement','','Ask whether the UK company will fund it.',recruit.companyNumber,'EUR','hold'];
 const history=[recruit.company,'Germany','Historical assignment','Fictional Search brand; contracting entity unspecified','Trade press','2026-11-01','The brand advertised a role in Berlin.','https://example.invalid/history','2024','','','',''];
 const partner=[machine.company,'Canada','Manufacturer location','Fictional Canadian Partner Ltd','Manufacturer website','2026-11-01','The partner manufactures in Canada.','https://partner.example/about','','',machine.companyNumber,'CAD','cleared'];
 const file=(...rows)=>[head,...rows].map(csvRow).join('\n');
 const all=file(office,history,office,partner);
 const original=JSON.parse(JSON.stringify(s));
 const eligible=core.pending(s).map(t=>t.id),focus=core.nextTask(s)?.id;
 const plan=planCompanyEnrichment(s,all,{replaceResearchCopy:true});
 assert.equal(plan.changed,2);assert.equal(plan.countryOnly,true);
 applyCompanyEnrichment(s,plan);
 assert.equal(recruit.countriesMentioned,'UK; France; Germany');
 assert.equal(machine.countriesMentioned,'Canada');
 assert.match(recruit.internationalActivityEvidence,/Evidence entity: Fictional Group plc/);
 assert.match(recruit.internationalActivityEvidence,/Evidence strength: Company announcement/);
 assert.match(recruit.internationalActivityEvidence,/Reviewed: 2026-11-01/);
 assert.match(recruit.internationalActivityEvidence,/Activity date: 2024/);
 assert.match(recruit.internationalActivityEvidence,/Commercial hypothesis: Ask whether/);
 assert.equal(recruit.internationalActivityEvidence.split('The group announced a Paris office.').length,2);
 assert.equal(planCompanyEnrichment(s,all).changed,0);
 assert.equal(planCompanyEnrichment(core.normalize(JSON.parse(JSON.stringify(s))),all).changed,0);
 assert.deepEqual(core.pending(s).map(t=>t.id),eligible);assert.equal(core.nextTask(s)?.id,focus);
 const protectedState=JSON.parse(JSON.stringify(s));
 for(const snapshot of [original,protectedState])for(const lead of snapshot.leads)for(const key of ['countriesMentioned','internationalActivityEvidence','descriptionSources'])delete lead[key];
 assert.deepEqual(protectedState,original);
 const {mergeCountryFinding,countrySections,findingLines}=require(path.join(dir,'lib/countryEvidence.js'));
 const earlier='Country evidence — supplied review 2026-11-01. Verification label supplied: public source. Relationship: Announced expansion. Evidence: The group announced a Paris office. FX status: Undisclosed.';
 const claim={countries:'France',relationship:office[2],entity:office[3],strength:office[4],date:office[5],fact:office[6],sources:office[7],activityDate:'',hypothesis:office[9]};
 const labelled=mergeCountryFinding(earlier,claim);
 assert.ok(labelled.startsWith(earlier));assert.equal(mergeCountryFinding(labelled,claim),labelled);
 assert.equal(countrySections(labelled).findings.length,1);
 for(const label of ['Countries: France','Evidence entity: Fictional Group plc','FX status: Undisclosed.','Source: '+office[7]])assert.ok(findingLines(labelled,'').includes(label));
 assert.throws(()=>importLusha(s,all),/country research CSV/);
 const conflict=[...history];conflict[10]=machine.companyNumber;
 assert.equal(planCompanyEnrichment(s,file(office,conflict)).conflicts,1);
 const noEntity=[...history];noEntity[3]='';assert.equal(planCompanyEnrichment(s,file(noEntity)).changed,0);
 const revised=[...office];revised[6]='The first round of hiring was announced.';
 const stale=planCompanyEnrichment(s,file(revised));recruit.status='Take Me Off the List';
 assert.throws(()=>applyCompanyEnrichment(s,stale),/restrictions changed/);
 assert.equal(planCompanyEnrichment(s,file(revised)).changed,0);
 recruit.status='Active';
 applyCompanyEnrichment(s,planCompanyEnrichment(s,csv));
 assert.match(recruit.internationalActivityEvidence,/Evidence entity: Fictional Group plc/);
 assert.equal(recruit.countriesMentioned,'UK; France; Germany');
 console.log('PASS: scoped country findings, hypotheses and dates; legacy CSV and backup round-trip; sales state, eligibility, holds and confirmed FX preserved');
}
