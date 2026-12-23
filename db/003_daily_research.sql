-- Independent of the autosaved document. Only the account owner can read.
-- The scheduled research worker uses scoped, revision-checked SQL, never a browser key.
create table public.salesos_daily_research (
  user_id uuid not null references public.salesos_workspaces(user_id) on delete cascade,
  lead_id text not null check (length(lead_id) between 1 and 180),
  company text not null check (length(company) between 1 and 400),
  company_number text not null default '',
  checked_on date not null,
  people_checked_on date,
  items jsonb not null default '[]'::jsonb check (
    jsonb_typeof(items)='array' and jsonb_array_length(items)<=80 and octet_length(items::text)<=64000
  ),
  updated_at timestamptz not null default now(),
  primary key (user_id,lead_id)
);
alter table public.salesos_daily_research enable row level security;
revoke all on public.salesos_daily_research from public, anon, authenticated;
grant select on public.salesos_daily_research to authenticated;
create policy "Read own daily research" on public.salesos_daily_research
  for select to authenticated using ((select auth.uid()) = user_id);
