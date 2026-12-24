// This is an inert clipboard reader. Never insert the source HTML into the page,
// open its links, or make a request to Salesforce.
export function pastedLeads(html:string):string|null{
 if(!html||html.length>18000000)return null;
 const template=document.createElement('template');
 template.innerHTML=html;
 const fields=['Lead ID','Company','Name','Lead Status','Email','Phone','Mobile','Title','Registration','Last Activity'];
 const clean=(s:string)=>s.trim().replace(/\s+/g,' ');
 const out=[fields.join('\t')];
 for(const t of template.content.querySelectorAll('table')){
  const rows=Array.from(t.rows);
  const keys=(r:HTMLTableRowElement)=>Array.from(r.cells,c=>clean(c.textContent||'').replace(/^sort by:\s*/i,'').replace(/sorted:?.*|show .*column actions/i,'').trim().toLowerCase());
  const head=rows.find(r=>keys(r).includes('company')&&keys(r).includes('lead status'));
  if(!head)continue;
  const cols=keys(head);
  for(const row of rows.slice(rows.indexOf(head)+1)){
   const col=(key:string)=>clean(row.cells[cols.indexOf(key)]?.textContent||'');
   const company=col('company'),status=col('lead status');
   if(!company&&!status)continue;
   const ids=new Set(Array.from(row.querySelectorAll('a[href]')).map(a=>a.getAttribute('href')?.match(/(?:^|\/)(00Q[a-zA-Z0-9]{15})(?:\/|$|[?#])/s)?.[1]).filter(Boolean));
   const id=col('lead id')||[...ids][0];
   if(ids.size>1||!id||ids.size&&!ids.has(id))throw Error('Missing or conflicting lead links. Copy the complete My Leads table with headers.');
   const name=col('name')||[col('first name'),col('last name')].filter(Boolean).join(' ');
   const value=(key:string)=>/^n\/a$|^[-—]$/i.test(col(key))?'':col(key);
   out.push([id,company,name===company?'':name,status,value('email'),value('phone'),value('mobile'),value('title')||value('position'),value('company registration number'),value('last activity')].join('\t'));
  }
 }
 return out.length>1?out.join('\n'):null;
}
