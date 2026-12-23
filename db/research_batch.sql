-- Parameterized statement for the trusted research worker. No client execute grants.
-- $1 = expected bigint revision, $2 = ISO London date, $3 = reviewed JSON array.
with ws as materialized (
 select user_id,payload from public.salesos_workspaces
 where revision = $1::bigint and (select count(*) from public.salesos_workspaces)=1
 for share
), incoming as materialized (
 select * from jsonb_to_recordset($3::jsonb)
 as i(id text,company text,num text,people_checked boolean,items jsonb,expected timestamptz)
), entities as materialized (
 select user_id,j,false as candidate from ws,jsonb_array_elements(payload->'leads')j
 union all
 select user_id,j,true from ws,jsonb_array_elements(payload#>'{meta,leadFactory,candidates}')j
), suppressions as materialized (
 select s from ws,jsonb_array_elements(payload->'suppression')s
), accepted as materialized (
 select e.user_id,i.* from entities e join incoming i on i.id=e.j->>'id'
 left join public.salesos_daily_research prev on prev.user_id=e.user_id and prev.lead_id=i.id
 where i.company=e.j->>'company' and coalesce(i.num,'')=coalesce(e.j->>'companyNumber','')
 and (e.candidate or e.j->>'status' in ('Active','Negative Nurture'))
 and not exists(select 1 from suppressions where s->>'scope'='company' and s->>'company'=lower(trim(i.company)))
 and prev.updated_at is not distinct from i.expected
 and (prev.lead_id is null or (prev.company=i.company and prev.company_number=coalesce(i.num,'') and prev.checked_on<=$2::date))
 and (not coalesce(i.people_checked,false) or
   (not e.candidate and e.j->>'status'='Active' and e.j->>'crmClearance' is distinct from 'hold'))
 and jsonb_typeof(i.items)='array'
 and not exists (
  select 1 from jsonb_array_elements(i.items) f where
   coalesce(f->>'kind','') not in ('registry','brief','office','role','warning')
   or coalesce(f->>'date','')<>to_char($2::date,'YYYY-MM-DD')
   or length(trim(coalesce(f->>'fact',''))) not between 1 and 360
   or length(coalesce(f->>'question',''))>200
   or coalesce(f->>'url','') !~ '^https://[a-zA-Z0-9.-]+(/|$)'
   or (f->>'kind' in ('office','role') and not (f ? 'contactId'))
   or (f ? 'contactId' and (not coalesce(i.people_checked,false) or not exists(
    select 1 from jsonb_array_elements(e.j->'contacts')c
    where c->>'id'=f->>'contactId' and c->>'active'='true' and c->>'optedOut'='false'
    and c->>'roleStatus' not in ('left_company','not_responsible')
    and not exists(select 1 from suppressions where
      (s->>'company'=lower(trim(i.company)) and s->>'contact'=lower(trim(c->>'name')))
      or exists(select 1 from jsonb_array_elements(c->'methods')m where
       (m->>'kind'='email' and lower(trim(m->>'value'))=nullif(s->>'email',''))
       or (m->>'kind' in ('mobile','phone') and right(regexp_replace(m->>'value','\D','','g'),10)
        =right(nullif(regexp_replace(s->>'phone','\D','','g'),''),10))))
   )))
 )
), saved as (
 insert into public.salesos_daily_research as d(user_id,lead_id,company,company_number,checked_on,people_checked_on,items)
 select user_id,id,company,coalesce(num,''),$2::date,case when people_checked then $2::date end,items
 from accepted where (select count(*) from accepted)=(select count(*) from incoming)
 on conflict (user_id,lead_id) do update set
 checked_on=excluded.checked_on,people_checked_on=coalesce(excluded.people_checked_on,d.people_checked_on),
 updated_at=now(),items=excluded.items||coalesce((
   select jsonb_agg(f order by ord) from jsonb_array_elements(d.items) with ordinality as old(f,ord)
   where not exists (select 1 from jsonb_array_elements(excluded.items) n where n-'date'=f-'date')
 ),'[]'::jsonb)
 where d.updated_at=(select i.expected from incoming i where i.id=d.lead_id)
 returning lead_id
)
select (select count(*) from incoming) submitted,(select count(*) from accepted) eligible,count(*) saved from saved;
