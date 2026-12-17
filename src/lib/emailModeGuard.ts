import type {State} from '../types';
// Keep draft handoffs exclusive across the two existing email workflows.
// A confirmed send also remains in normal Activity History.
export function protectedEmailOpen(s:State,leadId:string,to:string){
 const data=s.meta.emailMode as {version?:number;rows?:Array<{opened?:{leadId:string;to:string};sentAt?:string}>}|undefined;
 return data?.version===1&&Array.isArray(data.rows)&&data.rows.some(r=>r.opened&&!r.sentAt&&(r.opened.leadId===leadId||r.opened.to.toLowerCase()===to.toLowerCase()));
}
