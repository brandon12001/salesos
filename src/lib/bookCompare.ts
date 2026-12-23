import type {BookRow} from './coreBook';
import {companyIdentity} from './seniorRoles';

const normal=(v:string)=>v.trim().replace(/\s+/g,' ').toLowerCase();
const token=(v:string)=>normal(v).match(/[\p{L}\d]+/gu)?.find(word=>word.length>=5&&!['group','limited','international','global','services','industries','company','holdings','solutions','partners','capital','trading','united','enterprise'].includes(word));
type Match='No candidate'|'Check name'|'Same name'|'Multiple candidates';
type Comparison={name:string;kind:Match;rows:BookRow[]};
const insert=(map:Map<string,BookRow[]>,key:string|undefined,r:BookRow)=>{
 if(!key)return;
 const group=map.get(key);
 if(group)group.push(r);else map.set(key,[r]);
};

// One column only. A name can locate a record but never verifies legal identity.
export function compareNames(book:BookRow[],input:string){
 const lines=input.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
 if(lines.length>5000)return {error:'Compare up to 5,000 lines at a time.',results:[],repeats:0};
 if(lines.some(v=>v.length>180||/[\t@]|https?:\/\//i.test(v)))return {error:'Paste one company name per line. Leave out other columns, contacts and links.',results:[],repeats:0};
 const byName=new Map<string,BookRow[]>(),byWord=new Map<string,BookRow[]>(),seen=new Set<string>();
 const results:Comparison[]=[];
 for(const r of book){
  insert(byName,companyIdentity(r.lead.company)||normal(r.lead.company),r);
  insert(byWord,token(r.lead.company),r);
 }
 for(const name of lines){
  const clean=normal(name);
  if(seen.has(clean))continue;
  seen.add(clean);
  const candidates=byName.get(companyIdentity(name)||clean)??byWord.get(token(name)||'')??[];
  const kind:Match=!candidates.length?'No candidate':candidates.length>1?'Multiple candidates':
    normal(candidates[0].lead.company)===clean?'Same name':'Check name';
  results.push({name,kind,rows:candidates});
 }
 const rank={'No candidate':1,'Multiple candidates':2,'Check name':3,'Same name':4};
 results.sort((a,b)=>rank[a.kind]-rank[b.kind]||a.name.localeCompare(b.name));
 return {error:'',results,repeats:lines.length-results.length};
}
