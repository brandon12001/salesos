import {useMemo,useState} from 'react';
import type {State} from '../types';
import {changeLearning,learningReport,questions,type Change,type Question,type SaveLearning} from '../lib/weeklyLearning';
import {weeklyCoach} from '../lib/weeklyCoach';
import {WeeklyCoach} from './WeeklyCoach';
import {CallLearning} from './CallLearning';
import {PathLearning} from './PathLearning';
import {RevenueIntelligence} from './RevenueIntelligence';
import './WeeklyReview.css';

type Props={state:State;now:Date;save:SaveLearning};
const panels={coach:'Coach',timing:'Call times',paths:'Follow-ups',profile:'Companies',test:'Weekly test'};
const date=(day:string)=>new Date(day+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/London'});
const title=(key:Question|null)=>key?questions[key].title:'Usual question';
const choices=Object.keys(questions) as Question[];

function Experiment({state,now,save}:Props){
 const view=useMemo(()=>learningReport(state,now),[state,now]);
 const drill=useMemo(()=>weeklyCoach(state,now).drill,[state,now]);
 const [chosen,choose]=useState<Question|null>(null),[error,fail]=useState(''),[message,notify]=useState('');
 if(!view)return <section className="learn-panel"><p role="alert">This saved test format is unavailable. Your data is unchanged.</p></section>;
 const {baseline,minimum,report:r,history,stamp}=view;
 const options=choices.filter(key=>key!==baseline);
 const suggested=drill&&drill.count>=2&&drill.key!=='notes'&&drill.key!==baseline?drill.key:null;
 const question=chosen&&options.includes(chosen)?chosen:suggested||options.find(k=>k!==history[0]?.question)||options[0];
 const apply=(change:Change)=>{
  try{
   save(s=>changeLearning(s,stamp,change,new Date()));
   choose(null);fail('');
   notify(({start:'Test started.',adopt:'Question saved for routine calls.',reset:'Original questions restored.',
    finish:'Results added to past tests.',extend:'Test extended for seven more days.'})[change.kind]);
  }catch(e){notify('');fail((e as Error).message)}
 };
 const score=(n:number,d:number)=>n+' / '+d+(d>=minimum?' · '+Math.round(100*n/d)+'%':'');
 return <section className="learn-panel" aria-label="Weekly question test">
  <div className="learn-heading"><div>
   <span className="learn-kicker">{r?r.running?'In progress · through '+date(r.end):'Ready to review · ended '+date(r.end):'One question · 7 days'}</span>
   <h2>{r?title(r.question)+' vs '+title(baseline).toLowerCase():'Which question gets buyers interested?'}</h2>
  </div>{!r&&<select aria-label="Question to test" value={question} onChange={e=>choose(e.target.value as Question)}>
   {options.map(key=><option key={key} value={key}>{title(key)}</option>)}</select>}</div>
  {!r&&suggested===question&&drill&&<p>{drill.label} in {drill.count} of {drill.checked} recent records checked. Try asking about it directly.</p>}
  <p className="learn-hint">“{questions[r?.question||question].text}”</p>
  {baseline&&<p>Saved question · “{questions[baseline].text}”</p>}
  {!r?<>
   <p>Through {date(view.until)}, Focus will show this question for roughly half of eligible cold prospects. The rest keep {baseline?'your saved question':'their usual questions'}.</p>
   <p>Compare how often a conversation leads to explicit interest or a booked meeting. Log the outcome as usual.</p>
   <div className="cb-buttons"><button className="btn primary" onClick={()=>apply({kind:'start',question})}>Start 7-day test</button>
    {baseline&&<button className="btn secondary" onClick={()=>apply({kind:'reset'})}>Restore original questions</button>}</div>
  </>:<>
   <div className="learn-scores">{(['usual','test'] as const).map(key=>{
    const row=r[key];
    return <div key={key}><strong>{title(key==='test'?r.question:baseline)}</strong>
     <b>{score(row.positive,row.companies)}</b><small>Interested or booked / discussions</small>
     <small>{row.booked} booked · {row.callbacks} callbacks requested</small>
     <progress aria-label={key+' sample'} value={Math.min(minimum,row.companies)} max={minimum}/>
     <small>{row.companies<minimum?(minimum-row.companies)+' more to compare':'Minimum sample reached'}</small>
    </div>;
   })}</div>
   <p>{r.running?'Keep logging outcomes. Review after '+date(r.end)+'.':r.winner==='test'?'More discussions led to interest or a booking with the new prompt. You can keep it for eligible calls.':
    r.winner==='usual'?'Your usual approach performed better. Keep it.':r.enough?'Too close to choose. Keep your usual approach or extend the test.':
    'Too few discussions to choose. Extend the test to include more companies.'}</p>
   {r.excluded>0&&<p>{r.excluded} saved results left out because records are hidden, ambiguous or changed.</p>}
   <div className="cb-buttons">
    {r.winner==='test'&&<button className="btn primary" onClick={()=>apply({kind:'adopt'})}>Keep new question</button>}
    {!r.running&&!r.winner&&<button className="btn primary" onClick={()=>apply({kind:'extend'})}>Extend 7 days</button>}
    <button className="btn secondary" onClick={()=>apply({kind:'finish'})}>{r.running?'Stop and save results':'Finish without changing questions'}</button>
   </div>
  </>}
  {error&&<p role="alert">{error}</p>}{message&&<small role="status">{message}</small>}
  <details className="learn-note"><summary>What counts and when to keep a change</summary>
   <p>Only routine cold calls in Focus qualify. Friday Mode, buyer commitments and existing opportunities keep their own objectives. The test never changes who you call or when.</p>
   <p>Each company stays in one randomly assigned group. Only its first logged discussion during the test counts, including a rejection. Missed calls, gatekeepers and brief pickups stay out. A callback alone is separate from interest. A booking can still await acceptance.</p>
   <p>The comparison measures the question offered on screen. We can’t tell which words you actually used. A suggestion needs at least {minimum} companies per group, three positive outcomes on the leading side and separate 95% Wilson intervals after the test ends. Treat the result as a guide.</p>
   <p>Each round includes today and the next six days, using London time. Extending keeps earlier results. A new question only becomes the default if you save it.</p>
  </details>
  {history.length>0&&<details className="learn-note"><summary>Past tests · {history.length}</summary>
   {history.map((h,i)=><p key={i}>{h.start} – {h.end} · {title(h.question)} {score(h.test.positive,h.test.companies)} vs {title(h.baseline)} {score(h.usual.positive,h.usual.companies)} · {h.stopped?'Stopped early':h.adopted?'New question kept':'No change'}</p>)}
  </details>}
 </section>;
}

export default function WeeklyReview(props:Props){
 const {state,now}=props;
 const [panel,open]=useState('coach');
 const trial=useMemo(()=>learningReport(state,now)?.report,[state,now]);
 return <div className="learn" role="region" aria-label="Weekly review">
  <div className="learn-menu">{Object.entries(panels).map(([id,label])=>
   <button type="button" key={id} aria-pressed={panel===id} onClick={()=>open(id)}>{label}
    {id==='test'&&trial&&<small>{trial.running?' · Running':' · Results ready'}</small>}</button>)}</div>
  {panel==='coach'?<WeeklyCoach state={state} now={now}/>:panel==='timing'?<CallLearning state={state} now={now}/>:
   panel==='paths'?<PathLearning state={state} now={now}/>:panel==='profile'?<RevenueIntelligence state={state} now={now} initial="hedging"/>:
    <Experiment {...props}/>}
 </div>;
}
