// Country research is additive company text. Legacy clients and JSON backups retain it.
const heading = 'Country research · ';
const legacyHeading = 'Country evidence — supplied review ';
const clean = (text: string) => text.trim().replace(/\s+/g, ' ');

export function recordedCountries(value?: string | null) {
 const text = value?.trim() || '';
 return /^(?:no countries mentioned\.?|not recorded|unknown|none|n\/a|[-–—])$/i.test(text) ? '' : text;
}

export function mergeCountryNames(existing: string, incoming: string) {
 if (!recordedCountries(incoming)) return existing;
 const base = recordedCountries(existing) ? existing : '';
 const aliases: Record<string,string> = {uk:'unitedkingdom',us:'unitedstates',usa:'unitedstates',unitedstatesofamerica:'unitedstates',uae:'unitedarabemirates'};
 const key = (name: string) => {
  const normalized = name.toLowerCase().replace(/[.\s]/g,'');
  return Object.hasOwn(aliases,normalized) ? aliases[normalized] : normalized;
 };
 const names = (value: string) => value.split(/[;\n]/).map(clean).filter(Boolean);
 const seen = new Set(names(base).map(key));
 const added = names(incoming).filter(name => {
  if (seen.has(key(name))) return false;
  seen.add(key(name));
  return true;
 });
 if (!added.length) return existing;
 return base + (base && !base.trimEnd().endsWith(';') ? '; ' : base ? ' ' : '') + added.join('; ');
}

export function appendResearch(existing: string, block: string) {
 if (!block || existing.split(/\n\s*\n/).includes(block)) return existing;
 return existing ? existing + '\n\n' + block : block;
}

export function countrySections(text: string) {
 const context: string[] = [], findings: string[] = [];
 for (const block of text.split(/\n\s*\n/)) {
  if (block.startsWith(heading) || block.startsWith(legacyHeading)) findings.push(block);
  else if (block) context.push(block);
 }
 return {context:context.join('\n\n'), findings};
}

export function findingLines(block: string, sources: string): string[] {
 if (!block.startsWith(legacyHeading)) return block.split('\n');
 const [original,...attribution]=block.split('\nEvidence entity: ');
 const m = /^Country evidence — supplied review (\d{4}-\d\d-\d\d)\. Verification label supplied: (.*?)\. Relationship: (.*?)\. Evidence: ([\s\S]*?) FX status: ([\s\S]*)$/.exec(original);
 if (!m) return [block];
 const prefix='Country research ('+m[1]+'; '+m[3]+'): ';
 const references=sources.split(/\n\s*\n/).filter(s=>s.startsWith(prefix)).flatMap(s=>s.slice(prefix.length).split(/;\s*(?=https?:\/\/)/));
 const labels=attribution.length?('Evidence entity: '+attribution[0]).split('\n'):['Evidence entity: Legal entity not recorded separately in this earlier research.','Evidence strength: '+m[2]];
 return [...new Set(['Relationship: '+m[3],...labels,'Reviewed: '+m[1],'Source finding: '+m[4],'FX status: '+m[5],...references.map(ref=>'Source: '+ref)])];
}

export type CountryClaim = {
 countries:string; relationship:string; entity:string; strength:string; date:string;
 fact:string; sources:string; activityDate:string; hypothesis:string;
};

export function mergeCountryFinding(existing:string,claim: CountryClaim) {
 const labels = ['Evidence entity: '+clean(claim.entity), 'Evidence strength: '+clean(claim.strength)];
 if (claim.activityDate) labels.push('Activity date: '+clean(claim.activityDate));
 if (claim.hypothesis) labels.push('Commercial hypothesis: '+clean(claim.hypothesis));
 for (const source of claim.sources.split(/;\s*(?=https?:\/\/)|\n/).map(clean).filter(Boolean)) labels.push('Source: '+source);
 // An earlier audited import may already contain this exact dated finding. Keep its text and FX caveat.
 const match=existing.split(/\n\s*\n/).find(b=>b.startsWith(legacyHeading+claim.date+'. ')&&b.includes('. Relationship: '+claim.relationship+'. Evidence: '+claim.fact+' FX status: '));
 const attribution='\n'+[labels[0],'Countries: '+clean(claim.countries),...labels.slice(1)].join('\n');
 if(match?.endsWith(attribution))return existing;
 if(match&&!match.includes('\nEvidence entity: '))return existing.replace(match,()=>match+attribution);
 const lines=[heading+clean(claim.countries),'Relationship: '+clean(claim.relationship),'Reviewed: '+claim.date,'Source finding: '+clean(claim.fact),...labels];
 return appendResearch(existing,lines.join('\n'));
}
