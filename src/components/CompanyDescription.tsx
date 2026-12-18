import type {Lead} from '../types';
import {companyDescriptionParts} from '../lib/companyDescription';

export function CompanyDescription({lead, compact=false}: {lead: Lead; compact?: boolean}) {
  const {headline, details} = companyDescriptionParts(lead.businessDescription, lead.standardisedIndustry);
  const industry = compact && !headline && [lead.standardisedIndustry, lead.sector].find(value =>
    value?.trim() && value.length <= 72 && !/^(?:other|unknown|unclassified|needs classification|not recorded)\b/i.test(value.trim()));
  return <>
    {headline && <p className="company-identity-description"><strong>{headline}</strong></p>}
    {industry && <p className="company-identity-description">Industry · {industry}</p>}
    {details && <p className="company-identity-detail">{details}</p>}
    {!headline && !details && <p className={industry ? 'company-identity-detail' : 'company-identity-description is-missing'}>No company description added yet.</p>}
  </>;
}
