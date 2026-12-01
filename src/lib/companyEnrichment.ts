import type {Lead,State} from '../types';
import {parseCSV} from './importer';
import {core} from './core';
import {appendResearch,countrySections,mergeCountryFinding,mergeCountryNames,recordedCountries} from './countryEvidence';

// Strictly company-level enrichment: never creates contacts, tasks or CRM/FX facts.
// All data comes from an explicitly selected local CSV. No external service receives it.
export type EnrichmentOptions={replaceResearchCopy:boolean};
type EnrichmentField= 'businessDescription'|'standardisedIndustry'|'countriesMentioned'|'currenciesConfirmed'|'potentialCurrencyPairs'|'internationalActivityEvidence'|'descriptionVerification'|'researchReviewFlag'|'descriptionSources'|'researchRationale'|'callObjective'|'researchHypothesis';
export type EnrichmentPatch=Partial<Pick<Lead,EnrichmentField>>;
export type EnrichmentUpdate={id:string;expected:string;fields:EnrichmentPatch};
export type EnrichmentIssue={company:string;reason:string};
export type EnrichmentSample={company:string;before:string;after:string;industry:string};
export type EnrichmentPlan={countryOnly?:boolean;totalRows:number;companies:number;matched:number;changed:number;unchanged:number;unmatched:number;ambiguous:number;conflicts:number;manualDescriptionsProtected:number;updates:EnrichmentUpdate[];issues:EnrichmentIssue[];samples:EnrichmentSample[]};

const canonical=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function companyKey(s:string){return String(core.companyKey(s)||'').trim()}
function registration(s:string){return s.replace(/\s/g,'').toUpperCase()}
function domain(s:string){
 try {return new URL(/^https?:\/\//i.test(s.trim())?s.trim():'https://'+s.trim()).hostname.replace(/^www\./i,'').toLowerCase()}catch{return ''}
}
export const companyDomainKey=domain;
export function matchExistingCompany(s:State,item:{name:string;number:string;domain:string}):{lead:Lead}|{kind:'ambiguous'|'conflicts'|'unmatched';reason:string}{
 const number=registration(item.number),nameMatches=s.leads.filter(l=>companyKey(l.company)===companyKey(item.name));
 const regMatches=number?s.leads.filter(l=>registration(l.companyNumber||'')===number):[];
 if(regMatches.length>1||nameMatches.length>1)return {kind:'ambiguous',reason:'Several existing companies share the same identifier; manual review required'};
 const byReg=regMatches[0],byName=nameMatches[0];
 if(byReg&&byName&&byReg.id!==byName.id)return {kind:'conflicts',reason:'Registration number and company name resolve to different records'};
 if(byName&&number&&byName.companyNumber&&registration(byName.companyNumber)!==number)return {kind:'conflicts',reason:'Existing registration number does not match the CSV'};
 const lead=byReg||byName;
 if(!lead)return {kind:'unmatched',reason:'No existing company matched; nothing will be created'};
 if(!byReg&&item.domain&&lead.companyDomain&&domain(item.domain)&&domain(lead.companyDomain)&&domain(item.domain)!==domain(lead.companyDomain))return {kind:'conflicts',reason:'Company name matches but website domains differ; verify identity'};
 return {lead};
}
const columns:ReadonlyArray<readonly [string,EnrichmentField]>=[
 ['Business Description','businessDescription'],
 ['Standardised Industry','standardisedIndustry'],
 ['Countries Mentioned','countriesMentioned'],
 ['Currencies Confirmed','currenciesConfirmed'],
 ['Potential Currency Pairs','potentialCurrencyPairs'],
 ['International Activity Evidence','internationalActivityEvidence'],
 ['Description Verification','descriptionVerification'],
 ['Research Review Flag','researchReviewFlag'],
 ['Research Sources','descriptionSources'],
 ['Research Rationale','researchRationale'],
 ['Original Call Objective','callObjective'],
 ['Original Research Hypothesis','researchHypothesis']
];
const CORE_FIELDS:EnrichmentField[]=['businessDescription','standardisedIndustry','countriesMentioned','currenciesConfirmed','potentialCurrencyPairs','internationalActivityEvidence','descriptionVerification','researchReviewFlag','descriptionSources'];
const LIMITS:Partial<Record<EnrichmentField,number>>={businessDescription:500,standardisedIndustry:120,countriesMentioned:600,currenciesConfirmed:300,potentialCurrencyPairs:300,internationalActivityEvidence:1200,descriptionVerification:250,researchReviewFlag:500,descriptionSources:15000,researchRationale:2000,callObjective:1000,researchHypothesis:1500};
function rowFingerprint(record:{name:string;number:string;domain:string;fields:EnrichmentPatch}){
 return JSON.stringify([record.name,record.number,record.domain,record.fields]);
}
function leadFingerprint(l:Lead){
 return JSON.stringify([l.id,l.company,l.companyNumber,l.companyDomain,l.industryCategory,l.businessDescriptionEditedAt,...columns.map(([,key])=>l[key]||'')]);
}
function emptyPlan():EnrichmentPlan{
 return {totalRows:0,companies:0,matched:0,changed:0,unchanged:0,unmatched:0,ambiguous:0,conflicts:0,manualDescriptionsProtected:0,updates:[],issues:[],samples:[]};
}

function planCountryResearch(s:State,rows:string[][],heads:string[],nameIndex:number):EnrichmentPlan{
 const plan=emptyPlan();plan.countryOnly=true;
 const index=(...names:string[])=>heads.findIndex(h=>names.some(n=>canonical(n)===h));
 const i={countries:index('Countries Mentioned'),relationship:index('Relationship Type'),entity:index('Evidence Entity','Relevant Legal Entity'),
  strength:index('Evidence Strength','Verification Status'),date:index('Review Date'),fact:index('International Activity Evidence'),
  sources:index('Research Sources'),activityDate:index('Activity Date'),hypothesis:index('Commercial Hypothesis'),
  number:index('Company Number','Verified Company Number'),domain:index('Company Domain','Verified Domain')};
 if([i.countries,i.relationship,i.strength,i.date,i.fact,i.sources].includes(-1))throw Error('Country research needs Countries Mentioned, Relationship Type, Evidence Strength, Review Date, International Activity Evidence and Research Sources.');
 const groups=new Map<string,string[][]>();
 for(const row of rows){
  const name=companyKey(row[nameIndex]||'');if(!name)continue;
  const group=groups.get(name);if(group)group.push(row);else groups.set(name,[row]);
  plan.totalRows++;
 }
 plan.companies=groups.size;
 for(const group of groups.values()){
  const company=group[0][nameIndex].trim();
  const existing=s.leads.filter(l=>companyKey(l.company)===companyKey(company));
  if(existing.length!==1){
   const kind=existing.length?'ambiguous':'unmatched';plan[kind]++;
   plan.issues.push({company,reason:existing.length?'Several records have this company name':'No existing record has this company name'});continue;
  }
  const lead=existing[0];plan.matched++;
  let countries=lead.countriesMentioned||'', evidence=lead.internationalActivityEvidence||'', sources=lead.descriptionSources||'', issue='';
  for(const row of group){
   const get=(column:number)=>(row[column]||'').trim();
   if(!recordedCountries(get(i.countries)))continue;
   const number=get(i.number),url=get(i.domain);
   const match=matchExistingCompany(s,{name:company,number,domain:url});
   if(!('lead' in match)||match.lead.id!==lead.id||(url&&(!domain(url)||(lead.companyDomain&&domain(lead.companyDomain)!==domain(url))))){
    issue='Target company identifiers disagree. Check the prospect identity separately from the evidence entity.';break;
   }
   if(core.isSuppressed(s,lead)){issue='Company has opted out';break;}
   const claim={countries:get(i.countries),relationship:get(i.relationship),entity:get(i.entity),strength:get(i.strength),
    date:get(i.date),fact:get(i.fact),sources:get(i.sources),hypothesis:get(i.hypothesis),activityDate:get(i.activityDate)};
   if(!claim.entity||!claim.relationship||!claim.strength||!claim.fact||!claim.sources){
    issue='Add the named evidence entity, relationship, strength, source finding and citation. A named group or partner is sufficient.';break;
   }
   const date=new Date(claim.date+'T00:00:00Z');
   if(!/^\d{4}-\d\d-\d\d$/.test(claim.date)||Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==claim.date){
    issue='Use a valid review date in YYYY-MM-DD format';break;
   }
   countries=mergeCountryNames(countries,claim.countries);
   evidence=mergeCountryFinding(evidence,claim);
   const refs=claim.sources.split(/;\s*(?=https?:\/\/)|\n/).map(v=>v.trim()).filter(v=>v&&!sources.includes(v));
   if(refs.length&&!lead.businessDescriptionEditedAt)sources=appendResearch(sources,'Country research ('+claim.date+'): '+refs.join('; '));
  }
  if(issue){plan.conflicts++;plan.issues.push({company,reason:issue});continue;}
  const fields:EnrichmentPatch={};
  if(countries!==(lead.countriesMentioned||''))fields.countriesMentioned=countries;
  if(evidence!==(lead.internationalActivityEvidence||''))fields.internationalActivityEvidence=evidence;
  if(sources!==(lead.descriptionSources||''))fields.descriptionSources=sources;
  if(!Object.keys(fields).length){plan.unchanged++;continue;}
  plan.changed++;plan.updates.push({id:lead.id,expected:leadFingerprint(lead),fields});
  if(plan.samples.length<8)plan.samples.push({company,before:lead.countriesMentioned||'No countries mentioned',after:countries,industry:''});
 }
 return plan;
}
export function descriptionStamp(l:Lead){return JSON.stringify([l.businessDescription||'',l.businessDescriptionEditedAt||'',l.descriptionVerification||'',l.researchReviewFlag||''])}
export function saveManualBusinessDescription(s:State,id:string,value:string,expected:string){
 const l=s.leads.find(x=>x.id===id);
 if(!l)throw Error('Company no longer exists.');
 if(descriptionStamp(l)!==expected)throw Error('Company description changed on another device. Reopen the company and review the current text.');
 const cleaned=value.trim();
 if(cleaned.length<8||cleaned.length>500)throw Error('Write a clear business description of 8–500 characters.');
 if(cleaned===l.businessDescription)return l;
 l.businessDescription=cleaned;
 l.businessDescriptionEditedAt=new Date().toISOString();
 l.descriptionVerification='Manually edited in SalesOS; source not independently checked';
 l.descriptionSources=''; // Prior imported sources may no longer support the manually changed wording.
 l.researchReviewFlag='Verify the manually edited description against the company website';
 return l;
}
export function planCompanyEnrichment(s:State,text:string,options:EnrichmentOptions={replaceResearchCopy:false}):EnrichmentPlan {
 if(text.length>12*1024*1024)throw Error('Choose a CSV smaller than 12 MB.');
 const csv=parseCSV(text);
 if(csv.length<2)throw Error('No company data rows found.');
 if(csv.length>10001)throw Error('Import up to 10,000 rows at a time.');
 const heads=csv[0].map(canonical),col=(name:string)=>heads.indexOf(canonical(name));
 const nameIndex=col('Company Name')>=0?col('Company Name'):col('Company');
 if(nameIndex>=0&&col('Relationship Type')>=0&&col('Countries Mentioned')>=0)return planCountryResearch(s,csv.slice(1),heads,nameIndex);
 if(nameIndex<0||col('Business Description')<0||col('Standardised Industry')<0)throw Error('Company Name, Business Description and Standardised Industry columns are required. Use the business-clarity CSV, not the ordinary Lusha importer.');
 const numIndex=col('Company Number'),domainIndex=col('Company Domain');
 const pick=(row:string[],i:number)=>i>=0?String(row[i]||'').trim():'';
 const groups=new Map<string,{name:string;number:string;domain:string;fields:EnrichmentPatch;fingerprint:string;conflict:boolean}>();
 let totalRows=0;
 for(const row of csv.slice(1)){
  const name=pick(row,nameIndex);if(!name)continue;totalRows++;
  const number=registration(pick(row,numIndex)),url=pick(row,domainIndex),fields:EnrichmentPatch={};
  for(const [header,key] of columns){
   if(!CORE_FIELDS.includes(key)&&!options.replaceResearchCopy)continue;
   const val=pick(row,col(header)),max=LIMITS[key]||2000;
   if(val&&val.length>max)throw Error('Company '+name+': '+header+' is longer than '+max+' characters.');
   if(val)fields[key]=val;
  }
  const key=number?'reg:'+number:'name:'+companyKey(name);
  if(!key||key==='name:')continue;
  const entry={name,number,domain:url,fields,fingerprint:rowFingerprint({name:companyKey(name),number,domain:domain(url),fields}),conflict:false};
  const prev=groups.get(key);
  if(prev){if(prev.fingerprint!==entry.fingerprint)prev.conflict=true;}
  else groups.set(key,entry);
 }
 const plan=emptyPlan();plan.totalRows=totalRows;plan.companies=groups.size;
 for(const item of groups.values()){
  if(item.conflict){plan.conflicts++;plan.issues.push({company:item.name,reason:'Conflicting company-level values across CSV contact rows'});continue;}
  const result=matchExistingCompany(s,item);
  if('kind' in result){plan[result.kind]++;if(result.kind!=='unmatched'||plan.issues.length<100)plan.issues.push({company:item.name,reason:result.reason});continue;}
  const match=result.lead;
  plan.matched++;
  const patch:EnrichmentPatch={};
  for(const [key,val] of Object.entries(item.fields) as [EnrichmentField,string][]){
   if(!val)continue; // Missing CSV evidence must not blank existing facts or notes.
   if(match.businessDescriptionEditedAt&&['businessDescription','descriptionVerification','descriptionSources','researchReviewFlag'].includes(key)){
    if(key==='businessDescription')plan.manualDescriptionsProtected++;
    continue;
   }
   let value=val;
   if(key==='countriesMentioned')value=mergeCountryNames(match.countriesMentioned||'',val);
   if(key==='internationalActivityEvidence')for(const block of countrySections(match.internationalActivityEvidence||'').findings)value=appendResearch(value,block);
   if(key==='descriptionSources')for(const block of (match.descriptionSources||'').split(/\n\s*\n/))if(block.startsWith('Country research ('))value=appendResearch(value,block);
   if(value!==(match[key]||''))patch[key]=value;
  }
  if(!Object.keys(patch).length){plan.unchanged++;continue;}
  plan.changed++;
  plan.updates.push({id:match.id,expected:leadFingerprint(match),fields:patch});
  if(plan.samples.length<8)plan.samples.push({company:match.company,before:match.businessDescription||'Not recorded',after:patch.businessDescription||match.businessDescription||'Not recorded',industry:patch.standardisedIndustry||match.standardisedIndustry||match.sector});
 }
 return plan;
}
export function applyCompanyEnrichment(s:State,plan:EnrichmentPlan){
 // Atomic when invoked through the existing workspace commit clone. Re-check every
 // target before changing a single value; concurrent edits cannot be silently lost.
 for(const update of plan.updates){
  const l=s.leads.find(x=>x.id===update.id);
  if(!l||leadFingerprint(l)!==update.expected)throw Error('One or more company records changed since preview. Refresh the preview before importing.');
  if(plan.countryOnly&&(core.isSuppressed(s,l)||s.leads.filter(other=>companyKey(other.company)===companyKey(l.company)).length!==1))throw Error('Company identity or restrictions changed since preview. Refresh the preview before importing.');
  for(const key of Object.keys(update.fields) as EnrichmentField[]){
   if(plan.countryOnly&&!['countriesMentioned','internationalActivityEvidence','descriptionSources'].includes(key))throw Error('Unexpected country research field.');
   if(!columns.some(([,allowed])=>allowed===key))throw Error('Unexpected enrichment field.');
  }
 }
 for(const update of plan.updates){
  const l=s.leads.find(x=>x.id===update.id)!;
  Object.assign(l,update.fields);
 }
 return plan.updates.length;
}
