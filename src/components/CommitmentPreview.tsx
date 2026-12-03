import {useEffect, useMemo, useState, type FormEvent} from 'react';
import type {State} from '../types';
import {cloud, cloudUrl} from '../lib/cloud';
import {workspaceRemote} from '../lib/workspaceRemote';
import {parseBackup, restoreLocal} from '../lib/storage';
import {exampleWorkspace} from '../lib/commitments/example';
import {commitmentQueue, filterCommitments} from '../lib/commitments/queue';
import {filters, type Filter, type Proposal, type Timing} from '../lib/commitments/model';
import {useCloudAuth} from './CloudWorkspace';
import './CommitmentPreview.css';

type View = 'focus' | 'opportunities';
const date = (value: string) => new Date(value.length===10?value+'T12:00:00':value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const url = new URLSearchParams(window.location.search);
function when(t?: Timing) {
  if (!t) return 'Not recorded';
  const dates=t.start?[date(t.start),t.end&&t.end!==t.start?date(t.end):'',t.time].filter(Boolean).join(' · '):'';
  if (/^\d{4}-\d{2}-\d{2}(?: |$)/.test(t.label)) return dates||t.label;
  if (/mid[- ]\d{4}|christmas|new year/i.test(t.label)) return t.label;
  return dates ? t.label+' ('+dates+')' : t.label;
}

function ActionCard({r,state}:{r:Proposal;state:State}) {
  const saved=r.current,person=state.leads.find(l=>l.id===r.leadId)?.contacts.find(c=>c.id===saved?.contactId);
  return <article className="bc-card" aria-label={'Action for '+r.company}>
    <header><div><span className="bc-status">{r.status}</span><h2>{r.company}</h2></div><span>{r.contact.name}</span></header>
    <div className="bc-compare">
      <section><h3>Current saved task</h3><strong>{saved?.title||'No pending task'}</strong>
        {saved&&<p>{person?.name||'No assigned contact'} · {date(saved.dueAt)} {saved.dueTime}</p>}</section>
      <section><h3>Proposed action</h3><strong>{r.title}</strong><p>{r.status==='Recorded'?'Milestone complete':r.owner==='You'?'You owe the next move':(r.owner==='Buyer'?r.contact.name:r.owner)+' owes the next move'}</p></section>
    </div>
    <dl className="bc-facts">
      <div><dt>Source or person who agreed</dt><dd>{r.madeBy}</dd></div>
      <div><dt>Recipient</dt><dd>{r.recipient}</dd></div><div><dt>Channel</dt><dd>{r.channel}</dd></div>
      <div><dt>Buyer timing</dt><dd>{when(r.buyerWindow)}</dd></div>
      <div><dt>Your reminder</dt><dd>{r.review?when(r.review):'No review date set'}</dd></div>
      {r.appointment&&<div><dt>Protected appointment</dt><dd>{date(r.appointment.dueAt)} {r.appointment.dueTime}</dd></div>}
    </dl>
    {r.quote&&<div className="bc-quote"><strong>Pricing details</strong><dl className="bc-facts">
      <div><dt>Direction</dt><dd>{r.quote.direction||'Confirm direction'}</dd></div>
      <div><dt>Amount</dt><dd>{r.quote.amount||'Confirm amount'}</dd></div>
      <div><dt>Value date</dt><dd>{r.quote.valueDate||'Confirm value date'}</dd></div></dl></div>}
    {r.conflict&&<p className="bc-warning"><strong>Appointment needs review</strong> {r.conflict}</p>}
    {r.restriction&&<p className="bc-warning"><strong>Outreach restriction</strong> {r.restriction}</p>}
    {r.issue&&<p>{r.issue}</p>}
    <h3>Supporting evidence</h3>
    {r.evidence.map((e,i)=><blockquote key={i}><p>{e.words}</p><cite>{e.source}{e.at&&' · '+date(e.at)}{e.editedAt&&' · Edited '+date(e.editedAt)}</cite><details><summary>Source reference</summary><code>{e.id}</code></details></blockquote>)}
  </article>;
}

export function CommitmentBoard({state,initialView,source}:{state:State;initialView:View;source:string}) {
  const [view,setView]=useState(initialView),[filter,setFilter]=useState<Filter>('All actions'),[best,setBest]=useState(false);
  const [selected,select]=useState(''),[search,setSearch]=useState(''),[clock,setClock]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setClock(new Date()),60000);return()=>clearInterval(timer)},[]);
  const rows=useMemo(()=>commitmentQueue(state,clock),[state,clock]);
  const applicable=useMemo(()=>filterCommitments(rows,filter,best).filter(r=>view==='focus'||r.opportunity),[rows,filter,best,view]);
  const visible=applicable.filter(r=>[r.company,r.contact.name].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const index=Math.max(0,visible.findIndex(r=>r.key===selected));
  const row=visible[index];
  function changeView(next: View) {
    setView(next);
    const updated=new URL(window.location.href);updated.searchParams.set('view',next);
    window.history.replaceState(null,'',updated);
  }
  return <main className="bc-shell">
    <header className="bc-top"><strong>SalesOS</strong><span>Read-only preview</span><small>{source}</small><a href="?preview=commitments&amp;source=backup">Open a backup</a></header>
    <div className="bc-body"><nav className="bc-tabs" aria-label="Preview views">{(['focus','opportunities'] as const).map(v=><button type="button" key={v} aria-pressed={view===v} onClick={()=>changeView(v)}>{v==='focus'?'Focus Mode':'Opportunities'}</button>)}</nav>
    <h1>{view==='focus'?'Next buyer commitments':'Opportunity commitments'}</h1>
    <div className="bc-tools"><label>Work type<select value={filter} onChange={e=>{setFilter(e.target.value as Filter);select('')}}>{filters.map(f=><option key={f}>{f}</option>)}</select></label>
      <label>Find a company or contact<input type="search" value={search} onChange={e=>{setSearch(e.target.value);select('')}}/></label>
      <label className="bc-check"><input type="checkbox" checked={best} onChange={e=>{setBest(e.target.checked);select('')}}/> Best Leads</label>
    </div>
    {row ? <><div className="bc-nav"><span aria-live="polite">{index+1} of {visible.length} actions</span><button disabled={!index} onClick={()=>select(visible[index-1].key)}>Previous</button><button disabled={index+1===visible.length} onClick={()=>select(visible[index+1].key)}>Next</button></div>
      <ActionCard r={row} state={state}/>
      {view==='opportunities'&&<section className="bc-list"><h2>Opportunity actions</h2>{visible.map(a=><button key={a.key} aria-pressed={row.key===a.key} onClick={()=>select(a.key)}><strong>{a.company}</strong><span>{a.title}</span><small>{a.status}</small></button>)}</section>}
    </>:<p role="status">No {view==='opportunities'?'opportunity ':''}actions match this view.</p>}</div>
  </main>;
}

function Snapshot({userId,initialView}:{userId?:string;initialView:View}) {
  const [data,setData]=useState<{state:State;source:string}|null>(null),[error,setError]=useState(''),[attempt,refresh]=useState(0);
  useEffect(()=>{
    let live=true;
    async function read() {
      if (!userId) return {state:restoreLocal(),source:'Saved browser workspace'};
      const saved=await workspaceRemote(userId).load();
      if (!saved) throw Error('This account has no saved SalesOS workspace.');
      return {state:saved.document,source:'Saved cloud revision '+saved.revision};
    }
    setData(null);setError('');
    void read().then(v=>{if(live)setData(v)}).catch(e=>{if(live)setError(e.message||'Could not read the workspace.')});
    return ()=>{live=false};
  },[userId,attempt]);
  if (error) return <main className="bc-body"><h1>Workspace unavailable</h1><p role="alert">{error}</p><button onClick={()=>refresh(n=>n+1)}>Retry read</button></main>;
  if (!data) return <main className="bc-body" role="status">Reading the saved workspace…</main>;
  return <CommitmentBoard state={data.state} source={data.source} initialView={initialView}/>;
}

function SampleLinks() {
  return <><a href="?preview=commitments&amp;demo=1">Try with fictional records</a><a href="?preview=commitments&amp;source=backup">Preview a saved JSON backup</a></>;
}

function PreviewSignIn({view}:{view:View}) {
  const [email,setEmail]=useState(''),[verification,setVerification]=useState('');
  const [requested,setRequested]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!cloud||!cloudUrl||busy) return;
    setBusy(true);setError('');
    try {
      if (!requested) {
        const response=await cloud.auth.signInWithOtp({email:email.trim(),options:{
          shouldCreateUser:false,emailRedirectTo:location.origin+'/?preview=commitments&view='+view,
        }});
        if (response.error) throw response.error;
        setRequested(true);
        return;
      }
      // Redeem the emailed proof on this origin even when the Auth site's default redirect is production.
      const value=verification.trim();
      let proof: {email:string;token:string;type:'email'} | {token_hash:string;type:'email'|'magiclink'};
      if (/^\d{6,10}$/.test(value)) proof={email:email.trim(),token:value,type:'email'};
      else {
        const link=URL.canParse(value)?new URL(value):null;
        const token=link?.searchParams.get('token')||link?.searchParams.get('token_hash');
        const type=link?.searchParams.get('type');
        if (!link||link.origin!==new URL(cloudUrl).origin||link.pathname!=='/auth/v1/verify'||
          !token||(type!=='email'&&type!=='magiclink')) throw Error('Use the sign-in link or code from the SalesOS email.');
        proof={token_hash:token,type};
      }
      const response=await cloud.auth.verifyOtp(proof);
      if (response.error) throw response.error;
      setVerification('');
    } catch (e) {setError(e instanceof Error?e.message:'Sign-in failed. Request a fresh link and try again.')}
    finally {setBusy(false)}
  }
  return <main className="cloud-gate"><section className="panel stack">
    <span className="eyebrow">SalesOS · Read-only preview</span><h1>Sign in to SalesOS</h1>
    <form className="stack" onSubmit={submit}>
      {requested ? <>
        <p role="status">Check your email. Copy the SalesOS sign-in link and paste it here, or enter the email code.</p>
        <label className="field">Sign-in link or code<input type="password" autoComplete="one-time-code" value={verification} required onChange={e=>setVerification(e.target.value)}/></label>
      </> : <label className="field">Sign-in email<input type="email" autoComplete="email" value={email} required onChange={e=>setEmail(e.target.value)}/></label>}
      <button className="btn primary" disabled={busy}>{requested?'Open read-only workspace':'Email sign-in link'}</button>
      {requested&&<button type="button" className="btn secondary" disabled={busy} onClick={()=>{setRequested(false);setError('');setVerification('')}}>Request a new link</button>}
      {error&&<p role="alert">{error}</p>}
    </form><SampleLinks/>
  </section></main>;
}

function LivePreview({view}:{view:View}) {
  const auth=useCloudAuth();
  if (__COMMITMENT_PREVIEW_BUILD__&&!cloud) return <main className="bc-body"><h1>Cloud preview unavailable</h1><SampleLinks/></main>;
  if (cloud&&auth.loading) return <main className="bc-body" role="status">Opening your workspace…</main>;
  if (cloud&&!auth.session) return <PreviewSignIn view={view}/>;
  return <Snapshot key={auth.session?.user.id||'local'} userId={auth.session?.user.id} initialView={view}/>;
}

function Example({view}:{view:View}) {
  const [state]=useState(()=>exampleWorkspace(new Date()));
  return <CommitmentBoard state={state} initialView={view} source="Fictional sample"/>;
}

function BackupPreview({view}:{view:View}) {
  const [state,setState]=useState<State|null>(null),[error,setError]=useState('');
  if (state) return <CommitmentBoard state={state} source="Backup opened in this tab" initialView={view}/>;
  return <main className="bc-body"><h1>Preview a SalesOS backup</h1><p>The file stays in this tab. Closing it ends the preview.</p>
    <label>Open a JSON backup <input type="file" accept="application/json,.json" onChange={async e=>{
      const file=e.currentTarget.files?.[0];if(!file)return;
      try{setState(parseBackup(await file.text()));setError('')}catch{setError('Choose a valid SalesOS JSON backup.')}
    }}/></label>{error&&<p role="alert">{error}</p>}</main>;
}

export default function CommitmentPreview() {
  const view=url.get('view')==='opportunities'?'opportunities':'focus';
  if (url.get('source')==='backup') return <BackupPreview view={view}/>;
  if (url.get('demo')==='1') return <Example view={view}/>;
  return <LivePreview view={view}/>;
}
