import type {State} from '../types';
import {core} from './core';
import {companiesHouse,websiteUrl} from './companyResearch';
import {recordedCountries} from './countryEvidence';

type ResearchCompany = {id:string; company:string; number:string; domain:string};

export function missingCountryList(state:State) {
 const companies:ResearchCompany[] = [];
 const optedOut:string[] = [];
 for (const lead of state.leads) {
  if (recordedCountries(lead.countriesMentioned)) continue;
  if (core.isSuppressed(state,lead)) {
   optedOut.push(lead.company);
   continue;
  }
  const website = websiteUrl(lead.companyDomain);
  companies.push({
   id:lead.id,
   company:lead.company,
   number:companiesHouse(lead).exact ? lead.companyNumber.trim().toUpperCase() : '',
   domain:website ? new URL(website).hostname : ''
  });
 }
 companies.sort((a,b)=>a.company.localeCompare(b.company,'en-GB') || a.number.localeCompare(b.number) || a.domain.localeCompare(b.domain));
 return {companies,optedOut:optedOut.sort((a,b)=>a.localeCompare(b,'en-GB'))};
}

export function countryResearchPrompt(companies:ResearchCompany[]) {
 if (!companies.length) return '';
 const rows = companies.map(({company,number,domain})=>
  [company,number,domain].map(value=>'"'+value.replace(/"/g,'""')+'"').join(',')
 );
 return [
  'Research the companies listed below for SalesOS. Find named countries that would help me ask a relevant commercial question on a first call.',
  'Use published sources and link directly to the page supporting each finding. Check the exact business against its supplied identifiers. Record overseas offices, subsidiaries, suppliers or manufacturers, customer markets, recruitment assignments, contractor deployments, payroll, distributors, historical activity, announced plans and related group operations. Name the entity the evidence concerns and label the relationship and strength. Distinguish domestic operations from an international link.',
  'Keep dated facts separate from commercial hypotheses. A supported international link is useful on its own. Leave FX transactions, currency, volume and direct purchasing unconfirmed unless evidenced for the exact entity. Leave countriesMentioned empty if no specific country is supported or identity is ambiguous. A region such as Europe alone is insufficient.',
  'Return a downloadable UTF-8 CSV with the following exact header:',
  'Company,Company Number,Company Domain,countriesMentioned,relationship_type,evidence_entity,evidence_strength,review_date,internationalActivityEvidence,researchSources,activity_date,commercial_hypothesis',
  'Copy the three company identifiers exactly, including leading zeroes and blanks. Use one row per distinct relationship and entity. Separate multiple countries or source URLs with a semicolon. Use YYYY-MM-DD for the actual review date, and record any historical or announcement date in activity_date. Quote CSV fields containing commas, quotes or line breaks.',
  '',
  'Companies to research (CSV):',
  'Company,Company Number,Company Domain',
  ...rows
 ].join('\n');
}
