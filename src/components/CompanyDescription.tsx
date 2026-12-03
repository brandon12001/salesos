import type {Lead} from '../types';
import {companyDescriptionParts} from '../lib/companyDescription';

export function CompanyDescription({lead}: {lead: Lead}) {
  const {headline, details} = companyDescriptionParts(lead.businessDescription, lead.standardisedIndustry);
  if (!headline && !details) {
    return <p className="company-identity-description is-missing">No company description added yet.</p>;
  }
  return <>
    {headline && <p className="company-identity-description"><strong>{headline}</strong></p>}
    {details && <p className="company-identity-detail">{details}</p>}
  </>;
}
