const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const core=require('./core.cjs');global.window={SalesCore:core};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-book-quality-'));
try{
 const built=cp.spawnSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/bookQuality.ts','src/lib/workQueues.ts'],{encoding:'utf8'});
 if(built.status)throw Error(built.stdout||built.stderr);
 const {bookQuality,validFxPair}=require(path.join(dir,'lib/bookQuality.js'));
 const {queueClassifications,recordQueueEvidence,queueStamp}=require(path.join(dir,'lib/workQueues.js'));
 const {saveCommercialSuitability,commercialStamp}=require(path.join(dir,'lib/commercialSuitability.js'));
 for(const pair of ['USD/GBP',' cad / eur ','CNH/GBP']) assert.equal(validFxPair(pair),true,pair);
 for(const pair of ['GBP/GBP','usd/USD','ABC/XYZ','GBP/XYZ','XYZ/GBP','GBP/XXX','GBP/USD/EUR','GBP','','$ / £',null,undefined])
  assert.equal(validFxPair(pair),false,String(pair));
 const s=core.newState(),today=core.today(),now=new Date(today+'T12:00:00');
 s.settings.commercialSuitabilityGate=1;
 const lead=fields=>{const l=core.buildLead({company:'Fictional company '+s.leads.length,...fields});s.leads.push(l);return l};
 const assess=(l,params={})=>saveCommercialSuitability(s,l.id,{classification:'likely',basis:'cross_border_operations',annualFxGBP:'',evidence:'Invoices in a foreign currency',source:'https://fictional.example/report',sourceDate:today,financialReportingDate:'',reason:'Review of international invoices',attested:true,researchHold:false,priority:0,override:'none',overrideReason:'',...params},commercialStamp(s,l),now);
 const weak=lead({opportunityScore:99,stage:'Meeting Booked',readiness:7,countriesMentioned:'Unknown',currenciesConfirmed:'Unknown',businessDescription:'N/A',researchSources:'javascript:alert(1)'});
 const labels=lead({countriesMentioned:'Spain',currenciesConfirmed:'EUR; GBP',potentialCurrencyPairs:'EUR/GBP'});
 const flow={currency:'USD',amount:25000,period:'monthly',confidence:'confirmed',direction:'sell',pair:'USD/GBP'};
 const actual=lead({fx:{flows:[flow],provider:'Example Bank',paymentTiming:'Monthly',products:['Forwards']},leadPool:'reserve',crmClearance:'hold'});
 const invalid=lead({fx:{flows:[{...flow,confidence:'estimate'},{...flow,amount:0},{...flow,amount:Infinity},{...flow,currency:'unknown'}],products:['Spot']}});
 const invalidPairs=['GBP/GBP','ABC/XYZ'].map(pair=>lead({fx:{flows:[{...flow,pair}]}}));
 const qualified=lead({contact:'Fictional controller'});
 recordQueueEvidence(s,qualified.id,{category:'qualified',contactId:qualified.contacts[0].id,evidence:'Buyer confirmed recurring supplier payments in euros',observedAt:today,attested:true},queueStamp(s,qualified),now);
 const likely=lead({crmClearance:'cleared',crmCheckedAt:core.addDays(today,-31)});assess(likely);
 const below=lead();assess(below,{basis:'actual_fx',annualFxGBP:'100000',classification:'below'});
 const annual=lead();assess(annual,{basis:'actual_fx',annualFxGBP:'1200000',classification:'confirmed'});
 const hold=lead();assess(hold,{researchHold:true});
 const traced=lead({contact:'Interested Buyer',crmClearance:'cleared',crmCheckedAt:core.addDays(today,-30)});
 recordQueueEvidence(s,traced.id,{category:'opportunity',contactId:traced.contacts[0].id,evidence:'Buyer requested a comparison',observedAt:today,attested:true},queueStamp(s,traced),now);
 const international=lead({internationalActivityEvidence:'Ships goods to named EU clients.',descriptionSources:'Reported at https://fictional.example/sales',businessDescription:'Exports office supplies.'});
 const unsourced=lead({internationalActivityEvidence:international.internationalActivityEvidence,descriptionSources:'No link recorded.'});
 const fake=lead({internationalActivityEvidence:'No international evidence.',researchSources:'https://my:password@fictional.example/'});
 const weakClaims=['No cross-border activity found','UK operations only. No foreign exposure.','No verified international activity',
  'Worldwide brand','International business','International activity','Overseas','No evidence of exports to Europe.',
  'Possible overseas sales','Did not import or export','No reported overseas sales','Could be exporting goods to Canada.',
  'Check for overseas suppliers','International sales?','https://fictional.example/exports'];
 const vague=weakClaims.map(internationalActivityEvidence=>lead({internationalActivityEvidence,researchSources:'https://fictional.example/',countriesMentioned:'UK; Canada'}));
 const sales=lead({internationalActivityEvidence:'Sales in Italy. Payment currency unknown.',countriesMentioned:'UK; Italy',researchSources:'https://fictional.example/report'});
 const exported=lead({internationalActivityEvidence:'Exports components to Brazil.',descriptionSources:'https://fictional.example/exports'});
 const country=lead({internationalActivityEvidence:'Country research · Canada\nRelationship: Overseas subsidiary\nSource finding: Owns a Canadian subsidiary.\nSource: https://fictional.example/accounts'});
 const hypothesis=lead({internationalActivityEvidence:'Country research · Canada\nRelationship: Overseas subsidiary\nSource finding: No Canadian subsidiary found.\nCommercial hypothesis: Overseas sales\nSource: https://fictional.example/accounts'});
 const borrowed=lead({internationalActivityEvidence:'European sales.'});
 const prep=lead();
 s.meta.callPreparation={version:1,companies:{[prep.id]:{fxClue:'',question:'',hypothesis:'',internationalEvidence:'Suppliers overseas.',sources:'https://fictional.example/trade',sourceDate:today,hedging:{status:'group',evidence:'Parent uses forwards.',source:'Company accounts',date:today}}}};
 s.meta.callPreparation.companies[borrowed.id]={...s.meta.callPreparation.companies[prep.id],internationalEvidence:''};
 const a=lead({company:'Fictional A',companyNumber:'SC123456'}),b=lead({company:'Another trading name',companyNumber:'sc 123456'});
 const c=lead({company:'Fictional C Limited',companyDomain:'fictional.example',companyNumber:'00123456'}),d=lead({company:'Fictional C Ltd',companyDomain:'https://www.fictional.example/about'});
 const e=lead({company:'Fictional E',companyDomain:'fictional.example',companyNumber:'00123457'}),f=lead({company:'Fictional E',companyDomain:'fictional.example',companyNumber:'00123458'});
 const phone=core.method('mobile','07700900123','valid'),email=core.method('email','buyer@fictional.example'),profile=core.method('linkedin','https://www.linkedin.com/in/fictional-person/','valid');
 const person={name:'A Contact',linkedinConnected:true,methods:[phone,email,profile]};
 const reachable=lead({contacts:[person],crmClearance:'cleared',crmCheckedAt:core.addDays(today,1)});
 const unsafe=lead({contacts:[{...person,active:false},{...person,optedOut:true},{...person,roleStatus:'left_company'},{...person,roleStatus:'not_responsible'},
  {name:'Bad methods',linkedinConnected:true,methods:[{...phone,doNotCall:true},{...email,status:'invalid'},{...profile,status:'blocked'},core.method('phone','123'),core.method('email','invalid'),core.method('linkedin','https://evil.example/in/fictional-person')]}]});
 const restriction=lead({contacts:[{...person,methods:[{...email,value:'removed@fictional.example'},profile,phone]}]});
 s.suppression.push({scope:'contact',company:'other',email:'removed@fictional.example'});
 const optout=lead({status:'Take Me Off the List',contacts:[person]});
 const nurture=lead({status:'Negative Nurture'}),done=lead({stage:'First Trade'}),closed=lead({status:'Closed Lost'});
 const before=JSON.stringify(s);
 const result=bookQuality(s,now,queueClassifications(s,now));
 const q=l=>result.get(l.id);
 assert.equal(result.size,s.leads.length);
 for(const [rank,...rows] of [[1,traced],[2,actual,annual,qualified],[3,likely],[4,international,prep,sales,exported,country],[5,weak,labels,invalid,unsourced,fake,reachable,...invalidPairs,...vague,hypothesis,borrowed],[6,nurture,hold],[7,below,closed,done,optout]]){
  for(const row of rows){
   assert.equal(q(row).rank,rank,row.company);
   assert.equal(q(row).excluded,rank>=6);
   assert.ok(q(row).tier && q(row).reason && q(row).gap);
  }
 }
 for(const key of ['countries','currency','description','source']) assert.equal(q(weak)[key],false);
 for(const row of [...vague,hypothesis]) assert.equal(q(row).international,false,row.internationalActivityEvidence);
 assert.ok(q(unsourced).international && !q(unsourced).source);
 assert.ok(q(borrowed).international && q(borrowed).source);
 const classes=queueClassifications(s,now);
 for(const row of invalidPairs){
  assert.equal(q(row).confirmedFX,false);
  // Focus can infer qualification from a flow without checking the supplied pair.
  classes.set(row.id,{...classes.get(row.id),category:'qualified',bestFit:'qualified'});
 }
 const inferred=bookQuality(s,now,classes);
 for(const row of invalidPairs) assert.equal(inferred.get(row.id).rank,5);
 assert.ok(q(labels).currency && q(labels).countries && !q(labels).confirmedFX);
 assert.ok(q(actual).confirmedFX && q(actual).provider && q(actual).paymentTiming && q(actual).hedging && q(actual).reserve);
 assert.ok(!q(invalid).confirmedFX && !q(invalid).hedging && !q(annual).confirmedFX);
 assert.equal(q(prep).hedgeStatus,'Group reported');assert.ok(!q(prep).hedging);
 assert.equal(q(international).source,true);assert.equal(q(fake).source,false);
 assert.deepEqual([actual,likely,traced,reachable].map(l=>q(l).crm),['hold','expired','cleared','unknown']);
 assert.deepEqual([a,b,c,d,e,f].map(l=>q(l).duplicate),[true,true,true,true,false,false]);
 assert.ok(q(a).companyNumber && !q(d).companyNumber);
 for(const key of ['phone','email','linkedin','linkedinConnected']){
  assert.equal(q(reachable)[key],true);
  for(const row of [unsafe,optout,restriction]) assert.equal(q(row)[key],false,key);
 }
 assert.ok(q(reachable).phoneVerified && !q(reachable).emailVerified && q(reachable).linkedinVerified);
 assert.ok(q(optout).suppressed && !q(restriction).suppressed);
 assert.deepEqual(JSON.stringify(s),before);
 console.log('Book quality checks passed');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
