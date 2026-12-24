import type {Lead,State,Task} from '../types';
import {bookCoverage,touch,type BookCoverage} from './bookCoverage';
import {bookQuality,type BookQuality} from './bookQuality';
import {queueClassifications,type FocusClassification} from './workQueues';
import {readFindings,type ResearchRow} from './dailyResearch';
import {commercialSuitability} from './commercialSuitability';
import {ukCallDate} from './callLogImport';
import {MIN_SAMPLE} from './intelligence/analytics';
import {DAY,dateAge,isDue,protectedTask,validDate} from './intelligence/evidence';
import {core} from './core';
import {researchChecks,reviewLog,verified,type Decision} from './outreachReview';

type Channel='call'|'email'|'linkedin';
type Rank={score:number;why:string;details:string[]};
type Attempt={at:number;window:number};
type History={
  spoken:number;reply:number;misses:Map<string,Attempt[]>;
  last:Partial<Record<Channel,number>>;
};
type Choice={score:number;group:string;why:string;details:string[]};
type FirstDial=Attempt & {conversation:boolean};
const londonHour=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'});
const band=(hour:number)=>hour<12?0:hour<15?1:2;
const period=['before noon','from noon to 3 pm','from 3 pm onwards'];
const routine=(t:Task)=>!protectedTask(t)&&!t.dueTime&&!t.fridayCallDate&&
  ['sequence','followup','intelligence'].includes(t.origin)&&
  ['call','email','linkedin_connect','linkedin_message'].includes(t.type);

function compareTimes(calls:Map<string,FirstDial>,window:number){
  // Each company contributes only its first routine call in the observation period.
  // Separate cohorts avoid letting frequent retries dominate the comparison.
  let here=0,hereSpoken=0,otherSpoken=0;
  for(const dial of calls.values()){
    if(dial.window===window){here++;hereSpoken+=Number(dial.conversation)}
    else otherSpoken+=Number(dial.conversation);
  }
  const other=calls.size-here;
  const samples=here+' companies '+period[window]+' London time and '+other+' at other times';
  const rule='First routine call per company over the last 90 days.';
  if(Math.min(here,other)<MIN_SAMPLE){
    return {effect:0,detail:'No time preference. '+samples+'. At least '+MIN_SAMPLE+' in each group are needed. '+rule};
  }
  const delta=hereSpoken*other-otherSpoken*here;
  // Descriptive and deliberately weak. Do not schedule or claim an optimal time.
  const effect=Math.abs(delta)*10<here*other?0:delta>0?2:-2;
  const detail='Meaningful conversations or agreed follow-ups '+period[window]+' London time · '+hereSpoken+'/'+here+
    ' companies, versus '+otherSpoken+'/'+other+' at other times. '+rule+
    (effect?' Small ordering adjustment only.':' Less than 10 percentage points apart. No time preference.');
  return {effect,detail};
}

function history(s:State,now:Date,facts:ReadonlyMap<string,BookQuality>){
  const tasks=new Map(s.tasks.map(t=>[t.id,t])),leads=new Map(s.leads.map(l=>[l.id,l]));
  const contacts=new Map<string,History>(),seen=new Set<string>(),completed=new Set<string>();
  const first=new Map<string,FirstDial>();
  const window=band(Number(londonHour.format(now))),today=ukCallDate(now);
  for(const a of s.activities){
    if(!a.leadId||!a.id||seen.has(a.id)||a.taskId&&completed.has(a.taskId))continue;
    const lead=leads.get(a.leadId),at=Date.parse(a.at);
    if(!lead||!Number.isFinite(at)||at>+now||at<+now-90*DAY)continue;
    const t=a.taskId?tasks.get(a.taskId):undefined;
    const event=touch(a,t);
    if(!event)continue;
    seen.add(a.id);if(a.taskId)completed.add(a.taskId);
    let h=contacts.get(lead.id);
    if(!h){h={spoken:0,reply:0,misses:new Map(),last:{}};contacts.set(lead.id,h)}
    h.last[event.channel]=Math.max(h.last[event.channel]||0,at);
    if(event.channel!=='call'||!event.code)continue;
    const conversation=['connected','positive_response','callback','meeting_booked'].includes(event.code);
    const negative=['negative_nurture','closed_lost','disqualified','optout'].includes(event.code);
    if(((conversation||negative)&&a.answered===false)||(event.code==='no_answer'&&a.answered===true))continue;
    const contactId=a.contactId===undefined?t?.contactId:a.contactId;
    const known=!!contactId&&lead.contacts.some(c=>c.id===contactId);
    // A later refusal cancels any recency benefit from an earlier discussion.
    if(conversation||negative){
      h.reply=Math.max(h.reply,at);
      if(conversation&&known)h.spoken=Math.max(h.spoken,at);
    }
    if(!conversation&&!negative&&!['gatekeeper','answered_no_conversation','no_answer'].includes(event.code))continue;
    const date=new Date(at),local=a.phoneCallLocalTime;
    const hour=local&&/^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$/.test(local)&&local.slice(0,10)===ukCallDate(date)
      ?Number(local.slice(11,13)):Number(londonHour.format(date));
    const dial={at,window:band(hour),conversation};
    if(t&&!facts.get(lead.id)?.duplicate&&routine(t)&&t.type==='call'&&!t.dedupeKey?.startsWith('retry:')&&t.status==='completed'&&
      (first.get(lead.id)?.at??Infinity)>at&&ukCallDate(date)<today)first.set(lead.id,dial);
    if(known&&event.code==='no_answer'&&at>+now-30*DAY){
      const misses=h.misses.get(contactId)||[];
      misses.push(dial);h.misses.set(contactId,misses);
    }
  }
  // Any buyer-confirmed contact resets the company approach. Never combine
  // different people's failed dials or treat a changed number as a new person.
  for(const [id,h] of contacts){
    const last=Date.parse(leads.get(id)!.lastMeaningfulAt);
    const cutoff=Math.max(h.reply,last<=+now?last:0);
    for(const [person,events] of h.misses)h.misses.set(person,events.filter(x=>x.at>cutoff));
  }
  return {contacts,window,timing:compareTimes(first,window)};
}

function rankCompany(s:State,lead:Lead,q:BookQuality,work:FocusClassification|undefined,
    row:ResearchRow|undefined,h:History|undefined,now:Date,decisions:Map<string,Decision>):Rank{
  if(q.duplicate||q.excluded||q.crm==='hold'){
    return {score:0,why:q.duplicate?'Check the entity first':q.crm==='hold'?'Ownership on hold':q.reason,details:[]};
  }
  // Internal ordering units only. Never write a new Opportunity Score or infer
  // volume from a subsidiary, a country, a trading currency or a contact title.
  let score=(6-q.rank)*100;
  const details:string[]=[];
  const add=(weight:number,reason:string)=>{score+=weight;details.push(reason)};
  const dated=(v:string)=>validDate(v)?dateAge(v,now):null;
  const observed=(v:string)=>validDate(v)?dated(v):
    Date.parse(v)<=+now?Math.floor((+now-Date.parse(v))/DAY):null;
  const interest=work?.category==='opportunity'&&work.evidence.trim()?observed(work.at):null;
  if(interest!==null&&interest>=0&&interest<30&&(!h?.reply||h.reply===h.spoken||Date.parse(work!.at)>h.reply))add(22,'Buyer interest recorded in the last 30 days');
  else if(h&&h.spoken&&h.reply===h.spoken&&+now-h.spoken<30*DAY)add(14,'Recent conversation recorded');
  else if(interest!==null&&interest>=30)add(-3,'Buyer interest needs a fresh check');
  if(q.confirmedAnnual)add(12,'Confirmed annual FX of £1m or more');
  else if(q.confirmedFX)add(10,'FX flow confirmed in discovery');
  else if(q.likely)add(6,'Likely £1m+ FX, volume unconfirmed');
  if(q.hedging)add(7,'Hedging evidence on file');
  if(q.confirmedAnnual||q.likely){
    const age=dated(commercialSuitability(s,lead).sourceDate);
    if(age!==null&&age>=365)add(-4,'Annual FX assessment source is over a year old');
  }
  const evidence=readFindings(lead,row,now);
  const review=evidence.some(f=>!f.contactId&&(f.kind==='warning'||f.review))&&
    researchChecks(lead,row,now).some(c=>!c.contactId&&(c.hard||!verified(decisions.get(c.stamp),now)));
  const brief=evidence.find(f=>f.kind==='brief');
  const check=brief?dated(brief.date):q.source?dated(lead.researchDate):null;
  if(review)add(-8,'Company identity needs checking');
  else if(check!==null&&check>=0){
    if(check<30){
      // A mention earns only a small research tie-break, never a qualified flow.
      const mentionsFX=brief&&/\b(?:(?:fx|exchange|currency|usd|eur|dollar|euro) (?:hedg(?:e|es|ed|ing)|forwards?)|forward (?:contracts?|cover)|foreign exchange|exchange rates?|cross-currency|currency risk)\b/i.test(brief.fact)&&
        !/\b(?:no|never|not|unknown|unconfirmed|possible|uncertain|may|might|could)\b/i.test(brief.fact);
      add(mentionsFX?7:4,mentionsFX?'FX terms in recently checked research':'Business source checked within 30 days');
    }
    else add(check<90?-2:-5,'Business research needs refreshing');
  }
  return {score,why:details[0]||q.tier,details};
}

export function adaptivePlan(s:State,now:Date,sources?:ReadonlyMap<string,ResearchRow>,
    quality?:ReadonlyMap<string,BookQuality>,classes?:ReadonlyMap<string,FocusClassification>,coverage?:BookCoverage){
  const work=classes||queueClassifications(s,now);
  const facts=quality||bookQuality(s,now,new Map(work));
  const week=(coverage||bookCoverage(s,now)).current.byLead;
  const {contacts,window,timing}=history(s,now,facts);
  const byLead=new Map<string,Rank>();
  const fixed=new Set<string>(),decisions=new Map<string,Decision>();
  for(const d of reviewLog(s).checks)if(d?.stamp&&!decisions.has(d.stamp))decisions.set(d.stamp,d);
  for(const task of s.tasks){
    if(task.leadId&&task.status==='pending'&&(protectedTask(task)||task.type==='deal'||
      task.origin==='opportunity'||task.origin==='callback_retry'))fixed.add(task.leadId);
  }
  for(const lead of s.leads){
    const q=facts.get(lead.id);
    if(!q)continue;
    const rank=rankCompany(s,lead,q,work.get(lead.id),sources?.get(lead.id),contacts.get(lead.id),now,decisions);
    byLead.set(lead.id,rank);
    if(q.excluded||q.reserve||q.crm!=='cleared'||q.duplicate||q.rank===1||lead.stage!=='Prospecting'||
       work.get(lead.id)?.category==='qualified')fixed.add(lead.id);
  }
  function choice(t:Task,coreSession=false):Choice|null{
    const id=t.leadId;
    if(!id||fixed.has(id)||!routine(t)||!isDue(t,now)||t.sourceActivityIds?.length||
      (t.dedupeKey?.startsWith('retry:')&&core.callbackSource(s,t)))return null;
    const rank=byLead.get(id);
    if(!rank)return null;
    const channel:Channel=t.type==='call'?'call':t.type==='email'?'email':'linkedin';
    const h=contacts.get(id),current=week.get(id);
    const person=t.contactId;
    const misses=person?h?.misses.get(person)||[]:[];
    const same=misses.filter(x=>x.window===window).length;
    const last=h?.last[channel],used=!!current?.[channel],recent=!!last&&+now-last<3*DAY;
    // Preserve the existing commercial and weekly tiers. Only rank the tasks
    // passed by the caller's safety checks, preferred mode and cadence.
    const slot=coreSession?(!current?'untouched':used?'repeat':'gap'):'focus';
    const group=(work.get(id)?.category||'standard')+'|'+slot;
    let score=rank.score;
    const details:string[]=[];
    if(channel==='call'){
      if(misses.length>=3){score-=28;details.push(misses.length+' unanswered calls to this person in 30 days. Review the approach')}
      else if(same>=2){score-=12;details.push('Two missed calls in this time window. Vary the timing')}
      if(timing.effect)score+=timing.effect;
    }else if(misses.length>=3&&!recent&&!used){
      score+=8;details.push(misses.length+' unanswered calls. A different channel is due');
    }
    if(recent||used){
      score-=recent?10:6;
      details.push(recent?'Same channel logged within three days':'Same channel logged this week');
    }else if(current){
      score+=3;details.push('No use of this channel logged this week');
    }
    if(channel==='call'&&timing.effect)details.push(timing.effect>0?'More conversations in this time window':'Fewer conversations in this time window');
    return {score,group,why:details[0]||(rank.details.length?rank.why:!current?'No touch logged this week':rank.why),details};
  }
  return {byLead,choice,reason:(t:Task)=>choice(t)?.why||'',timing};
}
export type AdaptivePlan=ReturnType<typeof adaptivePlan>;

// Sort contiguous routine runs. Manual actions, rotations, callbacks, meetings,
// buyer work and fixed times remain in their original positions and order.
export function adaptiveOrder<T>(plan:AdaptivePlan,items:readonly T[],get:(item:T)=>Task,coreSession=false):T[]{
  const result:T[]=[],run:{item:T;score:number}[]=[];
  function flush(){
    run.sort((a,b)=>b.score-a.score);
    for(const member of run)result.push(member.item);
    run.length=0;
  }
  let group='';
  for(const item of items){
    const choice=plan.choice(get(item),coreSession);
    if(!choice||group!==choice.group)flush();
    if(!choice){result.push(item);continue}
    group=choice.group;run.push({item,score:choice.score});
  }
  flush();
  return result;
}
