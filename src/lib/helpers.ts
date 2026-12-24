import type {Lead,Task,Contact,Method} from '../types';
import {core} from './core';
import {usableMethod} from './intelligence/eligibility';
export function contactFor(lead:Lead|null|undefined,task?:Task|null):Contact|null{
  if(!lead)return null;
  if(task?.contactId)return core.getContact(lead,task.contactId);
  return core.preferredContact(lead,task?.type==='callback'?'call':task?.type||'call')||lead.contacts[0]||null;
}
export function phoneMethodFor(contact:Contact|null,task?:Task|null):Method|null{
  if(!contact)return null;
  const exact=task?.methodId&&['call','callback'].includes(task.type);
  const method=exact?contact.methods.find(x=>x.id===task.methodId):core.anyPhone(contact);
  return method&&['mobile','phone'].includes(method.kind)&&usableMethod(method)?method:null;
}
export function dialFor(contact:Contact|null,task?:Task|null):string{
  const m=phoneMethodFor(contact,task);
  return m?core.phoneDial(m.value):'';
}
export function emailFor(contact:Contact|null){return contact?core.bestMethod(contact,'email')?.value||'':''}
export function linkedInFor(contact:Contact|null){let v=contact?core.bestMethod(contact,'linkedin')?.value||'':'';return /^https:\/\/(www\.)?linkedin\.com\//i.test(v)?v:''}
export function latestActivity(state:any,leadId:string){return [...state.activities].reverse().find(a=>a.leadId===leadId&&a.notes&&a.type!=='Company')||null}
