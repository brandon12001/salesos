import {useOutreach,PausedWork} from './Outreach';
import {prioritize} from '../lib/outreach';
import {callLearning,timingHint} from '../lib/callLearning';
import {focusQuestion,routineQuestion,type Ticket} from '../lib/weeklyLearning';
import {adaptivePlan,adaptiveOrder} from '../lib/adaptivePlan';
import {AdaptiveHint} from './AdaptivePlan';
import {BookCoach} from './BookCoach';
import {coreBook,coreOrder} from '../lib/coreBook';
import {NoAnswerEmailButton} from './OutlookDraft';
import type {OutlookDraft} from '../lib/outlookDraft';
import {emailMergePlan,collapseEmailTasks,collapseEmailRecommendations} from '../lib/emailMerge';
import {callbackRetryContext,repairCallContext} from '../lib/callTaskContext';
import {isColdProspectingCall} from '../lib/callPreparation';
import {researchBrief} from '../lib/researchBrief';
import {fridayDate,type FridayCall} from '../lib/fridayCalls';
import {FridayReason,useFridaySession,type FridayOptions} from './FridayMode';
import {callKpi,callableDueTasks,reserveCallCandidates,reserveActivationSlots} from '../lib/kpiFirst';
import {minuteKpi,secondsLabel,type PhoneCallRow,type ImportSelection} from '../lib/callLogImport';
import {CallLogImporter} from './CallLogImporter';
import {ConversationIndicator,PreviousCallContext} from './ConversationHistory';
import {callTaskTitle,conversationIndex,conversationView} from '../lib/conversationHistory';
import {ProspectPhoneHistory} from './ProspectPhoneHistory';
import {bestReserveSupply,type BestReserveCall} from '../lib/bestReserve';
import {BestReserveCallCard} from './BestReserveCallCard';
import {BEST_LEAD_REASONS,commercialPurpose,commercialViewAllowed,focusTaskAllowed,focusDecision,legacyActionableTasks,legacyWorkTasks,queueClassifications,queueCounts,selectedQueue,queueLabel,type QueueSelection} from '../lib/workQueues';
import {WorkQueuePicker,WorkQueueSummary} from './WorkQueues';
import {leadRestriction,taskRestriction} from '../lib/intelligence/eligibility';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {core} from '../lib/core';
import {IndustryPicker} from './IndustryPicker';
import {ManagerStrip} from './SalesManager';
import {recoveryReviews} from '../lib/salesManager';
import {industryAllowsTask,industryFocusConfig,industryLabel,industryOptions,industryReserveSupply,industryForLead,isProtectedIndustryTask} from '../lib/industryFocus';
import {salesforceStatus,SF_STATUSES} from '../lib/salesforceContacts';
import {contactFor,dialFor,emailFor,linkedInFor,latestActivity} from '../lib/helpers';
import type {Activity,Contact,State,Task,Lead} from '../types';
import {Badge,Empty,Icon,day} from './UI';
import {evaluate,selectRecommendation} from '../lib/intelligence/engine';
import type {FeedbackReason,Recommendation} from '../lib/intelligence/types';
import {PowerHour,RecommendationDetails} from './Intelligence';
import {activityContact,activityForTask,CONVERSATION_OUTCOMES,type ActivityFields} from '../lib/activityWorkflow';
import type {FocusTrail} from '../lib/focusTrail';
import {ProspectWorkspace,type PostAction} from './PostCall';
import {ResearchCard} from './DailyResearch';
import {CompanyResearch} from './CompanyResearch';
import {CompanyIdentity} from './CompanyIdentity';
import type {SaveWebsite} from '../lib/companyResearch';
import type {ExecutionFeedback} from '../lib/executionFeedback';
import type {SyncStatus} from '../lib/autosave';
export type OpenTask=(task:Task,action?:string,recommendation?:Recommendation,emailPreview?:OutlookDraft,friday?:FridayCall,ticket?:Ticket)=>void;
type Props={coreSession:boolean;stopCore:()=>void;fridayOptions?:FridayOptions;missedOffer?:ReactNode;taskDraft?:(task:Task,friday?:FridayCall)=>ReactNode;onActivateBestReserve:(preview:BestReserveCall,startCall?:boolean)=>void;onWorkQueue:(q:QueueSelection)=>void;onQueueReview:(l:Lead)=>void;onSaveDescription:(id:string,value:string,expected:string)=>string|void;onSaveWebsite:SaveWebsite;feedback:ExecutionFeedback|null;syncStatus:SyncStatus|'local';feedbackStatus:SyncStatus|'local';onSalesforceQuickAdd:(lead:Lead,contact:Contact)=>void;onSalesforceQueue:(lead:Lead,contact:Contact)=>void;syncIndicator?:ReactNode;state:State;onAction:OpenTask;onToggleMenu:()=>void;onTab:(tab:string,reviewId?:string)=>void;copy:(s:string)=>void;onFX:(l:Lead)=>void;onEvidence:(l:Lead)=>void;onFeedback:(r:Recommendation,reason:FeedbackReason)=>boolean;onStartSession:(duration:30|45|60)=>void;onEndSession:()=>void;onColdCallMode:(enabled:boolean)=>void;onRefillCalls:()=>void;onImportCallLog:(rows:PhoneCallRow[],selections:ImportSelection)=>string|void;onIndustryChange:(enabled:boolean,category:string)=>void;onIndustryReserve:()=>void;trail:FocusTrail;onRecommendedViewed:(t:Task)=>void;onPrevious:()=>void;onNext:(candidate?:Task|null)=>void;onReturnRecommended:()=>void;onRecent:(index:number)=>void;onViewTask:(task:Task)=>void;onSaveActivity:(id:string,patch:ActivityFields,expected:string)=>string|void;onTaskNote:(t:Task,notes:string)=>string|void;onReadiness:(l:Lead)=>void;onHistory:(l:Lead)=>void;onPostAction:(kind:PostAction,l:Lead,c:Contact|null,a?:Activity)=>void;draftScope?:string};
export function Focus({coreSession,stopCore,fridayOptions,missedOffer,taskDraft,onActivateBestReserve,onWorkQueue,onQueueReview,onSaveDescription,onSaveWebsite,feedback,feedbackStatus,syncStatus,onSalesforceQuickAdd,onSalesforceQueue,syncIndicator,state,onAction:performAction,onToggleMenu,onTab,copy,onFX,onEvidence,onFeedback,onStartSession,onEndSession,onColdCallMode,onRefillCalls,onImportCallLog,onIndustryChange,onIndustryReserve,trail,onRecommendedViewed,onPrevious,onNext,onReturnRecommended,onRecent,onViewTask,onSaveActivity,onTaskNote,onReadiness,onHistory,onPostAction,draftScope}:Props){
 const {policy}=useOutreach();
 const initialFeedback=useRef(feedback?.id);
 const execution=useRef<HTMLDivElement>(null),bottom=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const bar=bottom.current,root=execution.current?.closest<HTMLElement>('.shell')||execution.current;if(!bar||!root)return;
  const measure=()=>{const value=Math.ceil(bar.getBoundingClientRect().height)+'px';if(root.style.getPropertyValue('--focus-bottom-height')!==value)root.style.setProperty('--focus-bottom-height',value)};
  measure();const observer=new ResizeObserver(measure);observer.observe(bar);
  return()=>{observer.disconnect();root.style.removeProperty('--focus-bottom-height')};
 },[]);
 const enabled=state.settings.intelligenceMode===1,industry=industryFocusConfig(state);
 const [clockTick,refreshClock]=useState(0),[preference,setPreference]=useState({id:'',activityCount:0}),[callImportOpen,setCallImportOpen]=useState(false);
 // An explicit alternative applies until the next recorded activity produces a new next action.
 const setPreferredId=(id:string)=>setPreference({id,activityCount:state.activities.length});
 const preferredId=preference.activityCount===state.activities.length?preference.id:'';
 const now=useMemo(()=>new Date(),[state,clockTick]);
 const friday=useFridaySession(state,now,fridayOptions);
 const fridayCall=friday?.current;
 const inFridayMode=!!friday;
 const {kpi,minuteGoal,callable,reserveReady}=useMemo(()=>{
  const kpi=callKpi(state,now),reserveTotal=kpi.active?reserveCallCandidates(state,now,undefined,policy.route).length:0;
  return {kpi,minuteGoal:minuteKpi(state,now),callable:callableDueTasks(state,now).filter(t=>!policy.task(t)).length,reserveReady:Math.min(reserveTotal,reserveActivationSlots(state))};
 },[state,now,policy]);
 const callBlock=kpi.enabled?kpi.active:state.settings.coldCallMode===1;
 useEffect(()=>{
  const refresh=()=>refreshClock(t=>t+1);
  const timer=window.setInterval(refresh,15000);
  if(inFridayMode){
   window.addEventListener('focus',refresh);
   document.addEventListener('visibilitychange',refresh);
  }
  return ()=>{
   window.clearInterval(timer);
   window.removeEventListener('focus',refresh);
   document.removeEventListener('visibilitychange',refresh);
  };
 },[inFridayMode]);
 const classes=useMemo(()=>queueClassifications(state,now),[state,now]),workQueue=selectedQueue(state);
 const reviews=useMemo(()=>recoveryReviews(state,now,classes),[state,now,classes]);
 const book=useMemo(()=>coreSession&&!friday?coreBook(state,now,classes,reviews,policy):null,[state,now,classes,reviews,coreSession,inFridayMode,policy]);
 const plan=useMemo(()=>book?.plan||adaptivePlan(state,now,policy.feed.rows,undefined,classes),[state,now,book,policy,classes]);
 function order<T>(items:T[],get:(item:T)=>Task){
  const eligible=items.filter(row=>!policy.task(get(row)));
  const filtered=book?coreOrder(state,book,eligible,get):eligible;
  const ranked=adaptiveOrder(plan,filtered,get,!!book);
  return prioritize(ranked,get,policy.review,now);
 }
 const best=!friday&&workQueue==='best',scoped=!friday&&(industry.enabled||best||!!book);
 const reserveSupply=useMemo(()=>bestReserveSupply(state,now,classes,policy.route),[state,now,classes,policy]);
 const nextReserve=best&&!book?reserveSupply.calls[0]:undefined;
 const reserveFit=nextReserve&&classes.get(nextReserve.lead.id)?.bestFit;
 const outsideReserve=best&&!book&&industry.enabled?reserveSupply.total-reserveSupply.calls.length:0;
 // Workspace-wide email packs can include companies outside this selection.
 const mergePlan=useMemo(()=>state.settings.emailMergeMode===1&&!friday&&!scoped?emailMergePlan(state,now,policy.route):null,[state,now,inFridayMode,scoped,policy]);
 const rawLegacy=useMemo(()=>legacyActionableTasks(state,now),[state,now]);
 const legacyTasks=useMemo(()=>{
  const tasks=collapseEmailTasks(legacyWorkTasks(state,now,classes,rawLegacy),mergePlan);
  return order(tasks,t=>t);
 },[state,now,classes,rawLegacy,mergePlan,book,policy,plan]),legacy=legacyTasks[0]||null;
 const evaluation=useMemo(()=>{if(state.settings.intelligenceMode===2)return null;try{return evaluate(state,now)}catch{return null}},[state,now]);
 const decision=useMemo(()=>{
  if(!evaluation)return null;
  const d=focusDecision(state,evaluation,now,classes);
  const recommendations=collapseEmailRecommendations(d.recommendations,mergePlan);
  return {...d,recommendations:order(recommendations,r=>r.task)};
 },[state,evaluation,now,classes,mergePlan,book,policy,plan]);
 const counts=useMemo(()=>queueCounts(state,(enabled?evaluation?.recommendations.map(r=>r.task)||[]:rawLegacy).filter(t=>!policy.task(t)),classes,now),[state,enabled,evaluation,rawLegacy,classes,now,policy]);
 const recommended=decision?selectRecommendation(decision,{callBlock,preferredId}):null;
 // Keep the Friday pass independent of the saved queue and normal visit history.
 const recommendedTask=friday ? null : enabled ? recommended?.task||null : legacy;
 useEffect(()=>{if(trail.following&&recommendedTask&&recommendedTask.origin!=='email_merge')onRecommendedViewed(recommendedTask)},[trail.following,recommendedTask?.id,onRecommendedViewed]);
 const queue=enabled?decision?.recommendations.map(r=>r.task)||[]:legacyTasks;
 const sessionTaskIds=scoped?new Set(queue.map(task=>task.id)):null;
 const historyTask=(index:number)=>{const entry=trail.entries[index];return state.tasks.find(task=>task.id===entry.task.id)||entry.task};
 const inSessionHistory=(index:number)=>{
  const task=historyTask(index);
  if(task.status==='pending')return !!sessionTaskIds?.has(task.id);
  return industryAllowsTask(state,task)&&(!best||isProtectedIndustryTask(task)||!!classes.get(task.leadId||'')?.bestFit);
 };
 const visit=!friday&&!trail.following?trail.entries[trail.index]:null;
 const visitTask=visit?state.tasks.find(t=>t.id===visit.task.id)||visit.task:null;
 const selected=visitTask?.status==='pending'&&(policy.task(visitTask)||!focusTaskAllowed(visitTask)||!commercialViewAllowed(state,visitTask)||sessionTaskIds&&!sessionTaskIds.has(visitTask.id))?null:visit;
 const stored=selected?state.tasks.find(t=>t.id===selected.task.id):undefined;
 const currentSuggestion=selected?decision?.recommendations.find(r=>r.task.id===selected.task.id):null;
 const t=friday ? fridayCall?.task : selected ? (stored||currentSuggestion?.task||{...selected.task,status:'review'}) : recommendedTask;
 const review=!!t&&t.status!=='pending';
 const a=selected?.activityId?state.activities.find(a=>a.id===selected.activityId):review&&t?activityForTask(state,t):undefined;
 const l=t?.leadId?core.getLead(state,t.leadId) as Lead:null;
 const repair=l&&t&&!review?repairCallContext(state,l,t):null;
 const purpose=l&&t?commercialPurpose(state,l,t,now,classes.get(l.id)):null;
 const brief=l?researchBrief(state,l):undefined;
 const c=a?activityContact(state,a):contactFor(l,t);
 const channelHeld=(type:Task['type'])=>!!(l&&c&&((!friday&&leadRestriction(state,l,now,t||undefined))||policy.route(l.id,c.id,type,t||undefined)));
 const phone=channelHeld(t?.type==='callback'?'callback':'call')?'':dialFor(c,t),email=channelHeld('email')?'':(t?.type==='email'&&t.methodId?c?.methods.find(m=>m.id===t.methodId&&m.kind==='email'&&!m.doNotCall&&['valid','unverified'].includes(m.status))?.value||'':emailFor(c)),linkedin=channelHeld(t?.type==='linkedin_connect'?'linkedin_connect':'linkedin_message')?'':linkedInFor(c);
 const conversations=useMemo(()=>conversationIndex(state,now),[state,now]);
 const conversation=l?conversationView(conversations,l,c?.id):null;
 const taskTitle=(task:Task)=>{const lead=state.leads.find(l=>l.id===task.leadId);return callTaskTitle(task,lead?conversationView(conversations,lead,contactFor(lead,task)?.id):undefined,lead?callbackRetryContext(state,lead,task)?.title||task.title:task.title,task.status==='completed'?activityForTask(state,task):undefined)};
 const shown=friday||review?null:decision?.recommendations.find(r=>r.task.id===t?.id)||null;
 const coldResearch = l && t && brief && !review && !purpose && !repair && conversation?.summary.kind!=='spoken'
  && isColdProspectingCall(state,l,t) && (!enabled || !shown || shown.rule==='establish-relevance') ? brief : null;
 const previousCall = l && conversation && <PreviousCallContext view={conversation} lead={l} onHistory={()=>onHistory(l)}/>;
 // An empty attempt log shouldn't push the description and question behind the dial controls.
 const historyBelow = coldResearch && !conversation?.lastConversation && !conversation?.lastCall?.notes.trim() && !conversation?.lastCall?.followUpNotes.trim();
 const reason = coldResearch ? coldResearch.callContext
  : purpose?.rule==='callback-retry' ? purpose.reason : repair?.reason || (enabled && shown ? shown.reasons[0] : purpose?.reason)
  || (t?.origin==='sequence' && l?.researchRationale) || t?.description || l?.barrier || 'This task supports the next commercial step.';
 const objective = coldResearch ? coldResearch.question
  : purpose?.rule==='callback-retry' ? purpose.objective : repair?.objective || (enabled && shown ? shown.task.objective : purpose?.objective)
   || (!enabled && t?.origin==='sequence' && l?.callObjective) || t?.objective || l?.nextMilestone || 'Establish the next meaningful buyer commitment.';
 const success=(purpose?.rule==='callback-retry'?purpose.success:repair?.success)||(enabled&&shown?shown.task.successCriteria:purpose?.success||t?.successCriteria);
 // Friday eligibility includes supplemental and reserve previews. App validates
 // the exact Friday route again on copy and before committing any outcome.
 const actionable=friday ? !!fridayCall&&!policy.task(fridayCall.task) : !!t&&!review&&!policy.task(t)&&core.isEligibleTask(state,t)&&!taskRestriction(state,t,now,false,enabled)&&(!enabled||!!shown);
 // One prompt in the existing question slot. A saved call from this screen
 // is the only way to record a discussion in a weekly test.
 const routine=!inFridayMode&&actionable&&!!phone&&l&&t&&c&&c.id===t.contactId&&!purpose&&!repair&&
  conversation?.summary.kind!=='spoken'&&(!enabled||shown?.rule==='establish-relevance')&&routineQuestion(state,l,t);
 const strategy=routine&&l&&t?focusQuestion(state,l,t,now):null;
 const timing=useMemo(()=>!inFridayMode?callLearning(state,now):null,[state,now,inFridayMode]);
 const roleTip=routine&&timing&&l&&c?timingHint(timing,l.id,c.id):'';
 const copyPhone=()=>friday ? friday.copy() : copy(phone);
 const onAction=(task:Task,action:string,draft?:OutlookDraft)=>{
  if(!actionable)return;
  if(friday && action==='snooze'){friday.skip();return}
  performAction(task,action,enabled?shown||undefined:undefined,draft,fridayCall,strategy?.ticket);
 };
 const qi=queue.findIndex(task=>task.id===t?.id),next=qi>=0?queue[qi+1]||null:recommendedTask;
 const scopedHistory=scoped?trail.entries.map((_,i)=>i).filter(inSessionHistory):[];
 const previousIndex=scoped?scopedHistory.filter(i=>i<trail.index).pop():undefined;
 const nextIndex=scoped?scopedHistory.find(i=>i>trail.index):undefined;
 const hasPrevious=scoped?previousIndex!==undefined:trail.index>0;
 const hasForward=scoped?nextIndex!==undefined:trail.index<trail.entries.length-1;
 const previousTask=()=>{if(!scoped)onPrevious();else if(previousIndex!==undefined)onRecent(previousIndex)};
 const nextTask=()=>{if(!scoped)onNext(next);else if(nextIndex!==undefined)onRecent(nextIndex);else if(next)onViewTask(next)};
 // When the queue is empty there is no new visit after the last saved result.
 // Return to that result without re-opening a future or paused outreach task.
 const lastResult=!t&&trail.following?trail.entries.map((_,i)=>i)
   .filter(i=>(!scoped||inSessionHistory(i))&&historyTask(i).status==='completed').pop():undefined;
 const previous=friday ? friday.previous : lastResult!==undefined?()=>onRecent(lastResult):hasPrevious ? previousTask : undefined;
 const forward=friday ? friday.next : hasForward||next ? nextTask : undefined;
 const sector=!friday&&industry.enabled?industryOptions(state).find(option=>option.id===industry.category):undefined;
 const bestFit=l?classes.get(l.id)?.bestFit:null;
 const outsidePromise=!!(t&&isProtectedIndustryTask(t)&&(sector&&l&&industryForLead(state,l)!==sector.id||best&&!bestFit));
 const allIndustriesButton=outsideReserve>0&&<button className="btn secondary small" onClick={()=>{
  setPreferredId('');onReturnRecommended();onIndustryChange(false,industry.category);
 }}>Show all industries ({reserveSupply.total} ready in Reserve)</button>;
 const {stats,xp,supply,pending,dueCount}=useMemo(()=>({stats:core.activityToday(state),xp:core.xpStats(state),supply:core.leadSupply(state),pending:core.pending(state).length,dueCount:core.due(state).length}),[state,now]);
 const industryStats=useMemo(()=>!inFridayMode&&industry.enabled?industryReserveSupply(state,industry.category):null,[state,now,industry.enabled,industry.category,inFridayMode]);
 const last=l?latestActivity(state,l.id):null;
 useEffect(()=>{
  function shortcut(e:KeyboardEvent){
   if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||document.querySelector('[role="dialog"]'))return;
   const el=e.target as HTMLElement;
   if(['INPUT','TEXTAREA','SELECT'].includes(el?.tagName)||el?.isContentEditable)return;
   const key=e.key.toLowerCase();
   if(key==='m')onToggleMenu();
   else if(!t)return;
   else if(key==='c'&&phone)copyPhone();
   else if(!actionable)return;
   else if(key==='s')onAction(t,'snooze');
   else if(['call','callback'].includes(t.type)){
    if(key==='n')onAction(t,'no_answer');
    if(key==='g')onAction(t,'connected');
    if(key==='w')onAction(t,'wrong_person');
    if(key==='b')onAction(t,'bad_number');
   }
  }
  window.addEventListener('keydown',shortcut);
  return()=>window.removeEventListener('keydown',shortcut);
 },[t,phone,actionable,onToggleMenu,copyPhone,onAction]);
 return <div className="execution-shell" ref={execution} role={friday?'region':undefined} aria-label={friday?'Friday Mode':undefined}>
  <div className="focus-toolbar"><button className="icon-btn" aria-label="Show navigation" title="Menu (M)" onClick={onToggleMenu}><Icon name="menu"/></button><div className="focus-brand"><span className="brand-mark">ϟ</span><b>Sales<span>OS</span></b><small>FOCUS</small></div><span className="toolbar-spacer"/>{syncIndicator}
   {friday ? <>
    <label className="mini-toggle"><input type="checkbox" checked={friday.smallOnly} onChange={e=>friday.changeScope(e.target.checked)}/> Small businesses only</label>
    <button className="btn secondary small" onClick={friday.exit}>Back to Focus</button>
   </> : <><label className="mini-toggle" title="Only calls and callbacks; due promises and meetings stay protected"><input type="checkbox" role="switch" aria-label="Cold call mode" checked={callBlock} onChange={e=>{setPreferredId('');onReturnRecommended();onColdCallMode(e.target.checked)}}/> Cold call mode</label><IndustryPicker state={state} focus={industry} due={counts.callsByIndustry} reserve={best?reserveSupply:undefined} onChange={(enabled,category)=>{setPreferredId('');onReturnRecommended();onIndustryChange(enabled,category)}}/></>}<button className="btn quiet small" onClick={()=>onTab('prospects')}>Prospects</button></div>
  <div className="focus-main">
   {missedOffer}
   <div className="focus-controls">
   <WorkQueuePicker onFriday={friday ? friday.exit : fridayDate(now)?()=>onTab('friday'):undefined} showHint={false} selected={friday?'friday':workQueue} counts={counts.counts} bestCount={counts.best+counts.commitments} bestReserveCount={reserveSupply.calls.length} bestReserveTotal={reserveSupply.total} smallBusinessProspects={counts.smallBusinessProspects} commitments={counts.commitments} onChange={q=>{friday?.exit();setPreferredId('');onReturnRecommended();onWorkQueue(q)}}/>
   <nav className="focus-navigation" aria-label="Task navigation">
    {!friday&&!book&&<button className="btn secondary small" onClick={()=>onTab('core500')}>Core 500</button>}
    <button className="btn secondary small" disabled={!previous} onClick={previous} aria-label="Previous task">Previous</button>
    <button className="btn secondary small" disabled={!forward} onClick={forward} aria-label="Next task">Next</button>
    <button className="btn quiet small" onClick={friday ? friday.first : onReturnRecommended} aria-label="Return to current recommended task">Recommended task</button>
    {friday && friday.promises>0 && <button className="btn secondary small" onClick={friday.exit}
      aria-label={'Return to '+friday.promises+' due promised '+(friday.promises===1?'action':'actions')}>
      {friday.promises} <span className="promise-label">{friday.promises===1?'promise':'promises'}</span> due
    </button>}
   </nav>
   <details className="focus-session-tools"><summary>{friday && <>
    <strong aria-live="polite">{friday.count} {friday.count===1?'number':'numbers'} ready</strong> · <span>{minuteGoal.remainingSeconds?Math.ceil(minuteGoal.remainingSeconds/60)+' min to target':'100-minute target reached'}</span> · </>}
    Session details & tools{!friday && ` · ${minuteGoal.totalMinutes.toFixed(1)}/100 min`}</summary>
   <section className="kpi-first-status" aria-label="Daily outbound call and minutes KPI">
    <div className="section-between"><strong>{minuteGoal.remainingSeconds?'Daily KPI minutes':'Daily minutes target reached'}</strong><span>{minuteGoal.totalMinutes.toFixed(1)}/{kpi.target} min</span></div>
    <progress max={kpi.target} value={Math.min(kpi.target,minuteGoal.totalMinutes)} aria-label="KPI minutes completed today"/>
    <div className="kpi-minute-grid">
      <div><span>KPI time</span><strong>{minuteGoal.totalMinutes.toFixed(2)} / 100 min</strong><small>{minuteGoal.calls} min dial credit + {secondsLabel(minuteGoal.recordedSeconds)} recorded call time</small></div>
      <div><span>Dials for 100 minutes</span><strong>{minuteGoal.dialsForMinutes} more</strong><small>Assumes zero extra conversation time</small></div>
      <div><span>Minutes remaining</span><strong>{secondsLabel(minuteGoal.remainingSeconds)}</strong><small>Talk time reduces this automatically</small></div>
    </div>
    <div className="section-between"><small>{friday ? 'Small businesses and numbers with at least two calls, all unanswered. Most misses first.' : `${callable} due call tasks · Cold call mode ${callBlock?'on — turn it off for the full task queue':'off — full task queue available'}. Minute progress does not reset when you switch modes.`}</small><button type="button" className="btn secondary small" onClick={()=>setCallImportOpen(value=>!value)}>{callImportOpen?'Hide call log importer':'Paste call log'}</button></div>
   </section>
   {!friday&&<>
   {callBlock&&<p className="call-mode-note">Calls only · Due promised actions and meetings still take priority.</p>}{industry.enabled&&<div className="industry-focus-banner"><strong>{industryLabel(state,industry.category)} Focus</strong><span>Discretionary recommendations only · protected commitments from any industry remain due</span><button className="btn quiet small" onClick={onIndustryReserve}>Industry Lead Reserve</button></div>}
   <p className="hint">Opportunities → Qualified → Gold → Standard. Due commitments always stay first.</p>
   <details><summary>Recently viewed tasks</summary><select aria-label="Recently viewed tasks" value={trail.following?'':trail.index} onChange={e=>{if(e.target.value!=='')onRecent(Number(e.target.value))}}><option value="">Choose a recent task</option>{trail.entries.map((v,i)=>{const task=state.tasks.find(t=>t.id===v.task.id)||v.task;return scoped&&!inSessionHistory(i)||task.status==='pending'&&(!focusTaskAllowed(task)||!commercialViewAllowed(state,task))?null:<option key={i} value={i}>{state.leads.find(l=>l.id===v.task.leadId)?.company||'Workspace'} · {taskTitle(task)} · {state.tasks.find(t=>t.id===v.task.id)?.status||v.task.status}</option>})}</select><button className="btn quiet small" onClick={()=>onTab('history')}>Search all activity history</button></details>
   </>}
   </details>
   </div>
   {!friday&&<ManagerStrip rows={reviews} currentId={l?.id} onOpen={id=>onTab('recovery',id)}/>}
   {book&&<div className="cb-focus"><strong>Core Focus · {book.covered}/{book.members.length} attempted · {book.allThree} on all three</strong>
    <button className="text-toggle" onClick={()=>onTab('core500')}>Weekly plan</button><button className="text-toggle" onClick={stopCore}>End Core Focus</button>
   </div>}
   {best&&!book&&<section className="best-leads-context" aria-label="Best leads filter">
    <span>Buyer interest and confirmed FX come first, then reviewed £1m+ FX prospects and approved Gold leads.</span>
    {(nextReserve||t&&outsideReserve>0)&&<div>
     {nextReserve&&<strong>{reserveSupply.calls.length} call-ready in Reserve{sector?' · '+sector.label:''}</strong>}
     {t&&nextReserve&&<button className="btn secondary small" onClick={()=>{setPreferredId('');onActivateBestReserve(nextReserve)}}>Activate {nextReserve.lead.company}</button>}
     {allIndustriesButton}
    </div>}
   </section>}
   {callImportOpen&&<CallLogImporter state={state} onImport={onImportCallLog} onClose={()=>setCallImportOpen(false)}/>}
   {selected&&recommendedTask&&core.taskTier(recommendedTask)===5&&recommendedTask.id!==t?.id&&<div className="commitment-notice" role="status">Due commitment: {taskTitle(recommendedTask)}. Viewing this record has not moved it. <button className="text-toggle" onClick={onReturnRecommended}>Return to the commitment</button></div>}

   <div className="focus-card-frame">{feedback&&feedback.id!==initialFeedback.current&&(feedbackStatus==='saved'||feedbackStatus==='local')&&<span key={feedback.id} className="focus-accepted-pulse" aria-hidden="true"/>}
   {friday&&!t ? friday.empty : t?.origin==='email_merge'?<article className="focus-card" data-task-id={t.id}><span className="eyebrow">YOUR NEXT BEST ACTION</span><h1>{t.title}</h1><p>{t.description}</p><p className="hint">Promised and opportunity-specific follow-ups keep their individual timing. Downloading is preparation; only your sent confirmation completes the original email tasks.</p><button className="btn primary big" onClick={()=>onTab('emailBatch')}>Open daily email batch</button></article>:
    !t&&book?<div className="focus-card"><Empty title="No eligible Core actions due" detail="Your current Focus filters and contact restrictions apply. Review missing evidence and commitments in the weekly plan."/><button className="btn secondary" onClick={()=>onTab('core500')}>Open Core 500</button></div>:
    !t&&nextReserve&&reserveFit?<BestReserveCallCard call={nextReserve} state={state} onSaveDescription={onSaveDescription} reason={BEST_LEAD_REASONS[reserveFit]} onStart={()=>{setPreferredId('');onActivateBestReserve(nextReserve,true)}}/>:
    !t?<div className="focus-card"><Empty title={best?`No best-lead ${callBlock?'calls':'actions'} due${sector?' in '+sector.label:''}`:sector?`No ${workQueue==='recommended'?'':queueLabel(workQueue)+' '}${callBlock?'calls':'actions'} due in ${sector.label}`:workQueue!=='recommended'?`No eligible ${queueLabel(workQueue)} actions due`:callBlock?'No eligible calls due':enabled?'No eligible action due':"You're clear for now"} detail={best?(outsideReserve>0?`${outsideReserve} first ${outsideReserve===1?'call is':'calls are'} ready in other industries.`:'There are no matching active actions or call-ready reserve prospects here. Choose Recommended to see other eligible work.'):sector?`Choose another industry above or review the ${sector.label} reserve. Due promises still appear here.`:state.settings.commercialSuitabilityGate===1&&callBlock&&workQueue==='recommended'?'Unassessed FX volume does not block calls. Check scheduled dates, contact details and clearance, plus Small Business placements, reviewed Below £1m FX assessments and research holds.':workQueue!=='recommended'?'Other queues remain available. Current schedules, ownership checks and contact filters still apply.':callBlock?'Other tasks stay queued. Switch Cold call mode off to see them; call dates and safety checks stay in place.':'Review scheduled work and eligibility before adding outreach.'}/><div className="button-row center">{allIndustriesButton}{!sector&&state.settings.commercialSuitabilityGate===1&&<button className="btn secondary" onClick={()=>onTab('prospects')}>Review commercial suitability</button>}{workQueue!=='recommended'&&<button className="btn primary" onClick={()=>onWorkQueue('recommended')}>Show recommended work</button>}{!best&&kpi.active&&reserveReady>0&&<button className="btn primary" onClick={onRefillCalls}>Activate up to 25 callable reserve leads ({reserveReady} ready)</button>}{!sector&&callBlock&&<button className="btn primary" onClick={()=>onColdCallMode(false)}>Turn off Cold call mode</button>}{industry.enabled&&<><button className="btn secondary" onClick={onIndustryReserve}>View industry Lead Reserve</button>{!outsideReserve&&<button className="btn quiet" onClick={()=>onIndustryChange(false,industry.category)}>Show all industries</button>}</>}{!sector&&<><button className="btn secondary" onClick={()=>onTab('tasks')}>View all tasks</button><button className="btn secondary" onClick={()=>onTab('history')}>Activity History</button></>}{!sector&&state.leads.some(l=>l.leadPool==='reserve')&&<button className="btn secondary" onClick={()=>onTab('reserve')}>Review lead reserve</button>}</div></div>:
   <article key={t.id+':'+(review?'review':'active')} className="focus-card focus-enter" aria-label={friday?"Friday call":undefined} data-task-id={t.id}>
    <div className="focus-heading"><div><div className="eyebrow">{fridayCall?<FridayReason call={fridayCall}/>:review?'RECORDED WORK · REVIEW':'YOUR NEXT BEST ACTION'}</div><h1>{callTaskTitle(t,conversation||undefined,purpose?.rule==='callback-retry'?purpose.title:repair?.title||t.title,a)}</h1><div className="focus-who">{c?.name||'Contact not recorded'} <span>·</span> {c?.title||'Job title not recorded'} <span>·</span> {l?.company||'Workspace task'}</div></div><div className="focus-heading-right"><Badge tone={review?'green':t.isCommitment?'amber':'blue'}>{review?t.status==='completed'?'Completed · Review':'Viewed suggestion':t.isCommitment?'Promised commitment':t.type.replaceAll('_',' ')}</Badge><span className="due-note">{day(t.dueAt)}{t.dueTime?` · ${t.dueTime}`:''}</span></div></div>
    <div className="focus-loaded" role="status"><span>Now viewing · {l?.company||'Workspace task'} · {review?'Review':'Active task'}</span>{conversation&&<ConversationIndicator summary={conversation.summary}/>}</div>

    {fridayCall?.reserve&&<p className="best-lead-reason">Logging this call activates the company from Reserve.</p>}
    {best&&bestFit&&!review&&<p className="best-lead-reason">{BEST_LEAD_REASONS[bestFit]}{l?.opportunityScore!=null?' · Research score '+l.opportunityScore+'/100':''}</p>}
    {outsidePromise&&<p className="commitment-outside">Protected commitment outside today's focus</p>}
    {!historyBelow && previousCall}
    {l&&!review&&<ResearchCard state={state} key={'daily:'+l.id+':'+c?.id} lead={l} now={now} compact contactId={c?.id} question={!strategy?.text&&!!coldResearch&&!purpose&&!repair&&!t.isCommitment&&t.type==='call'&&l.stage==='Prospecting'&&!l.lastMeaningfulAt}/>}
    {l&&<CompanyIdentity showQuestion={false} compact={!!coldResearch || (review && t.type==='call')} progress={coldResearch ? success : undefined} brief={brief} key={'identity:'+l.id} state={state} lead={l} onSave={onSaveDescription}/>}

    {!review&&<section className="focus-purpose">
     {reason && (!coldResearch || (reason !== objective && reason !== l?.businessDescription?.trim())) && <div><span className="micro-label">WHY THIS MATTERS</span><p>{reason}</p></div>}
     <div><span className="micro-label">{strategy?.text?(strategy.ticket?.arm==='test'?'WEEKLY TEST':'SAVED QUESTION'):coldResearch?'ASK ON THE CALL':'YOUR OBJECTIVE'}</span><p>{strategy?.text||objective}</p>
      {strategy?.text&&objective!==strategy.text&&<details className="hint"><summary>Original question</summary>{objective}</details>}</div>
     {!coldResearch&&success&&<div><span className="micro-label">WHAT COUNTS AS PROGRESS</span><p>{success}</p></div>}
    </section>}
    {!friday&&!review&&t&&<AdaptiveHint plan={plan} task={t} roleTip={roleTip}/>}
    {book&&l&&!review&&<details className="industry-pitch">
     <summary>Sales coach · {book.byLead.get(l.id)?.why}</summary>
     <BookCoach state={state} lead={l} now={now} review={book.byLead.get(l.id)?.review}/>
    </details>}
    {historyBelow && previousCall}

    {!review&&sector?.question&&l&&t.type==='call'&&!isProtectedIndustryTask(t)&&!purpose&&!repair&&l.stage==='Prospecting'&&(l.readiness||1)<=2&&conversation?.summary.kind!=='spoken'&&
     <details className="industry-pitch"><summary>{sector.label} · pitch question</summary><p>{sector.question}</p></details>}
    {l&&classes.has(l.id)&&!(purpose?.rule==='callback-retry'&&classes.get(l.id)?.category==='standard')&&<WorkQueueSummary state={state} lead={l} classification={classes.get(l.id)!} onReview={()=>onQueueReview(l)}/>}
    {l&&<ProspectPhoneHistory state={state} lead={l}/>}
    {l&&<CompanyResearch key={'research:'+l.id} lead={l} onSave={onSaveWebsite}/>}
    {review&&a&&<p className="recorded-result" role="status">{a.type==='Call'?CONVERSATION_OUTCOMES.includes(a.outcome)?'Conversation recorded':'Call recorded':'Activity recorded'} · {a.outcome} · {syncStatus==='local'?'Saved on this browser':syncStatus==='saved'?'Saved to cloud':syncStatus==='offline'?'Queued offline · not saved to cloud':syncStatus==='error'?'Cloud save failed · local copy kept':'Saved on this device · cloud sync pending'}</p>}
    {review&&['call','callback'].includes(t.type)&&<div className="focus-primary-action"><div><span className="micro-label">{phone?'CONTACT NUMBER':'NO USABLE NUMBER'}</span><strong>{phone||'Contact Resolution needed'}</strong></div><button className="btn primary big" disabled={!phone} onClick={()=>copy(phone)}><Icon name="copy"/>Copy number</button></div>}
    {['call','callback','email'].includes(t.type)&&actionable&&taskDraft?.(t,fridayCall)}
    {t.type==='email'&&<div className="focus-primary-action"><div><span className="micro-label">EMAIL ADDRESS</span><strong>{email||'No usable email recorded'}</strong></div><button className="btn primary big" disabled={!email} onClick={()=>copy(email)}><Icon name="copy"/>Copy email</button></div>}
    {t.type.startsWith('linkedin')&&<div className="focus-primary-action"><div><span className="micro-label">LINKEDIN PROFILE</span><strong>{c?.name||'Contact not recorded'}</strong></div><button className="btn primary big" disabled={!linkedin} onClick={()=>{if(linkedin)window.open(linkedin,'_blank','noopener,noreferrer')}}>Open LinkedIn</button></div>}
    <div className="contact-channels" aria-label="Associated contact channels">
     {!['call','callback'].includes(t.type)&&<div><span>{phone||'No usable number recorded'}</span><button className="btn secondary small" disabled={!phone} onClick={()=>copy(phone)}>Copy number</button></div>}
     {t.type!=='email'&&<div><span>{email||'No usable email recorded'}</span><button className="btn secondary small" disabled={!email} onClick={()=>copy(email)}>Copy email</button></div>}
     {!t.type.startsWith('linkedin')&&<div><span>{linkedin?'LinkedIn profile':'LinkedIn not recorded'}</span><button className="btn secondary small" disabled={!linkedin} onClick={()=>{if(linkedin)window.open(linkedin,'_blank','noopener,noreferrer')}}>Open LinkedIn</button></div>}
     {l&&<button className="btn quiet small" onClick={()=>onPostAction('contact',l,c,a)}>Contact details</button>}
     {l&&c&&<div className="sf-focus-actions"><button className="btn secondary small" onClick={()=>onSalesforceQuickAdd(l,c)}>Create Lead in Salesforce</button><Badge>{SF_STATUSES[salesforceStatus(c)]}</Badge><button className="btn quiet small" disabled={salesforceStatus(c)==='needs_adding'} onClick={()=>onSalesforceQueue(l,c)}>{salesforceStatus(c)==='needs_adding'?'Queued for Salesforce':'Add to Salesforce Queue'}</button></div>}
    </div>
    {!review&&<>
    {enabled&&shown&&<p className="intelligence-state">Buyer Readiness: {l?.readiness?`${l.readiness} · ${core.READINESS[l.readiness-1]}`:'Unassessed'} · Momentum: {shown.momentum.state}</p>}
    {!actionable&&<p className="hint">This task is not currently actionable under the contact or status safeguards.</p>}
    {!['call','callback'].includes(t.type)&&<div className="focus-quick-actions"><button className="btn primary" disabled={!actionable} onClick={()=>onAction(t,'complete')}>{t.type==='email'?'I sent the email':t.type==='linkedin_connect'?'Request sent':t.type==='linkedin_message'?'Message sent':t.type==='research'?'Resolve contact':'Complete task'}</button><button className="btn quiet" disabled={!actionable} onClick={()=>onAction(t,'snooze')}>Skip / Snooze</button></div>}</>}
    {review&&l&&<ProspectWorkspace key={t.id+':'+(a?.id||'task')} state={state} task={t} lead={l} contact={c} activity={a} onSaveActivity={onSaveActivity} onTaskNote={onTaskNote} onNext={onReturnRecommended} onAction={kind=>onPostAction(kind,l,c,a)} onFX={()=>onFX(l)} onReadiness={()=>onReadiness(l)} onEvidence={()=>onEvidence(l)} onHistory={()=>onHistory(l)} draftScope={draftScope}/>}
    {!review&&enabled&&shown&&<RecommendationDetails taskLabel={taskTitle} recommendation={shown} alternatives={decision?.recommendations.filter(r=>r.id!==shown.id&&(!callBlock||['call','callback'].includes(r.task.type)))||[]} onSelect={r=>{if(onFeedback(shown,'Better action available')){onReturnRecommended();setPreferredId(r.id)}}} onFeedback={onFeedback} onEvidence={()=>l&&onEvidence(l)}/>}
    {l&&<details className="context-accordion"><summary>Prospect context, readiness & discovery <span>Show details</span></summary><div className="context-grid"><div><span className="micro-label">BUYER READINESS</span><p>{l.readiness?`${l.readiness} · ${core.READINESS[l.readiness-1]}`:'Unassessed'}</p><span className="micro-label">NEXT MILESTONE</span><p>{l.nextMilestone||'Not recorded'}</p><span className="micro-label">MAIN BARRIER</span><p>{l.barrier||'Not recorded'}</p></div><div><span className="micro-label">PIPELINE</span><p>{l.stage}</p><span className="micro-label">LAST ACTIVITY</span><p>{last?`${last.outcome}: ${last.notes}`:'No recorded context'}</p><span className="micro-label">FX REQUIREMENT</span><p>{l.fx.flows.length} flows · {l.fx.provider||'Provider unknown'}</p></div></div><div className="button-row"><button className="btn secondary small" onClick={()=>onFX(l)}>Capture FX discovery</button><button className="btn quiet small" onClick={()=>onHistory(l)}>Open prospect history</button></div></details>}
   </article>}</div>
   <PausedWork state={state}/>
   {friday&&<ManagerStrip rows={reviews} currentId={l?.id} onOpen={id=>onTab('recovery',id)}/>}
   {!friday&&<>
   {enabled&&decision&&<PowerHour taskLabel={taskTitle} state={state} now={now} onStart={onStartSession} onEnd={onEndSession}/>}
   {!enabled&&decision&&<details className="shadow-comparison"><summary>Intelligence shadow comparison · {recommended?.task.id===legacy?.id?'agrees with current selection':'different recommendation'}</summary><p>{recommended?`${recommended.company}: ${taskTitle(recommended.task)} · action priority ${recommended.priority}/100`:'No eligible Intelligence action.'}</p>{recommended&&<p>{recommended.reasons[0]}</p>}<p className="hint">Comparison only. No tasks or activities are created.</p></details>}
   {enabled&&!book&&!t&&!nextReserve&&!outsideReserve&&<div className="intelligence-empty"><p>No eligible Intelligence action is due. {decision?.blocked.length||0} safety or scheduling checks need review.</p><button className="btn secondary small" onClick={()=>onTab('settings')}>Review eligibility / evidence</button></div>}
   </>}
  </div>
  <div className="focus-bottom-stack" ref={bottom}>
   {t&&!review&&['call','callback'].includes(t.type)&&<section className="focus-call-dock" aria-label="Call outcomes" data-task-id={t.id}>
    <div className="focus-call-header">
    <div className="focus-call-identity" title={`${c?.name||'Contact not recorded'} · ${l?.company||'Workspace task'}`}><strong>{c?.name||'Contact not recorded'}</strong><span> · {l?.company||'Workspace task'}</span>{!actionable&&<small> · Not currently eligible to log</small>}{conversation&&<ConversationIndicator compact summary={conversation.summary}/>}</div>
     <div className="focus-call-number"><strong>{phone||'No usable number recorded'}</strong><button className="btn primary" disabled={!phone} onClick={copyPhone}><Icon name="copy"/>Copy number</button></div>
    </div>
    <div className="focus-call-buttons">
     <button className="btn primary" disabled={!actionable} onClick={e=>{if(e.detail<=1)onAction(t,'no_answer')}}>No answer <kbd>N</kbd></button>
     <NoAnswerEmailButton state={state} task={t} now={now} disabled={!actionable} friday={fridayCall} onClick={draft=>onAction(t,'no_answer_email',draft)}/>
     <button className="btn secondary" disabled={!actionable} onClick={()=>onAction(t,'connected')}>Connected / Log <kbd>G</kbd></button>
     <button className="btn secondary" disabled={!actionable} onClick={()=>onAction(t,'answered_no_conversation')}>Answered — No Conversation</button>
     <button className="btn secondary" disabled={!actionable} onClick={()=>onAction(t,'wrong_person')}>Wrong person <kbd>W</kbd></button>
     <button className="btn secondary" disabled={!actionable} onClick={e=>{if(e.detail<=1)onAction(t,'bad_number')}}>Bad number <kbd>B</kbd></button>
     <button className="btn quiet" disabled={!actionable} onClick={e=>{if(e.detail<=1)onAction(t,'snooze')}}>{friday?<>Skip <kbd>S</kbd></>:'Skip / Snooze'}</button>
    </div>
   </section>}
  <footer className="focus-bottom"><div><span>CALLS</span><b>{minuteGoal.calls}{kpi.enabled?'':`/${state.settings.callGoal}`}</b></div><div><span>TASKS</span><b>{stats.tasks}/{state.settings.taskGoal}</b></div><div><span>MEETINGS</span><b>{stats.meetings}</b></div><div><span>XP</span><b>{xp.total}</b></div><div><span>DUE</span><b>{dueCount}</b></div><div><span>QUEUE</span><b>{pending}</b></div>{industryStats&&<div><span>{industryLabel(state,industry.category).toUpperCase()} DUE CALLS</span><b>{counts.callsByIndustry.get(industry.category)||0}</b><small>{industryStats.eligibleCallable} callable in reserve</small></div>}<div className="bottom-supply"><span>LEAD SUPPLY</span><b>{supply.label}</b>{state.leads.some(l=>l.leadPool==='reserve')&&<button className="btn quiet small" onClick={()=>onTab('reserve')}>Reserve: {state.leads.filter(l=>l.leadPool==='reserve').length}</button>}</div></footer>
  </div>
 </div>;
}
