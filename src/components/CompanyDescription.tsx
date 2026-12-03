import type {Lead} from '../types';
import {companyDescriptionParts} from '../lib/companyDescription';

export function CompanyDescription({lead, headlineOnly=false}: {lead: Lead; headlineOnly?: boolean}) {
  const {headline, details} = companyDescriptionParts(lead.businessDescription, lead.standardisedIndustry);
  if (!headline && !details) {
    return <p className="company-identity-description is-missing">No company description added yet.</p>;
  }
  return <>
    {headline && <p className="company-identity-description"><strong>{headline}</strong></p>}
    {!headline && headlineOnly && <p className="company-identity-description is-missing">{lead.sector?.length && lead.sector.length <= 55 ? lead.sector : 'Company type unconfirmed'}</p>}
    {details && !headlineOnly && <p className="company-identity-detail">{details}</p>}
  </>;
}
