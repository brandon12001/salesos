// An immutable IndexedDB baseline plus one atomic localStorage change set represents
// the entire account outbox. This keeps the synchronous save boundary for call buttons.
import type {CachedWorkspace} from './autosave';

type Json = null | boolean | string | number | Json[] | {[key:string]:Json};
type Edit = [path:string[],value:Json] | [path:string[]];
export const checkpointEncoding='salesos-checkpoint-v1';
type Reference={encoding:typeof checkpointEncoding;slot:0|1;token:string;userId:string;revision:number;dirty:boolean;changes:Edit[]};
type Baseline={token:string;document:Json};
type StorageIO=Pick<Storage,'getItem'|'setItem'>;

function differences(before:Json,after:Json,path:string[],out:Edit[]){
 if(before===after)return;
 if(before===null||after===null||typeof before!=='object'||typeof after!=='object'||Array.isArray(before)!==Array.isArray(after)){
  out.push([path,after]);return;
 }
 if(Array.isArray(before)&&Array.isArray(after)){
  const common=Math.min(before.length,after.length);
  for(let i=0;i<common;i++)if(before[i]!==after[i])differences(before[i],after[i],[...path,String(i)],out);
  for(let i=common;i<after.length;i++)out.push([[...path,String(i)],after[i]]);
  if(after.length<before.length)out.push([[...path,'length'],after.length]);
  return;
 }
 const left=before as Record<string,Json>,right=after as Record<string,Json>;
 for(const key of Object.keys(left))if(!Object.hasOwn(right,key))out.push([[...path,key]]);
 for(const key of Object.keys(right)){
  if(Object.hasOwn(left,key)){if(left[key]!==right[key])differences(left[key],right[key],[...path,key],out)}
  else out.push([[...path,key],right[key]]);
 }
}
function restoreChanges(baseline:Json,changes:Edit[]){
 const result=structuredClone(baseline);
 for(const [path,...values] of changes){
  if(!Array.isArray(path)||!path.length)throw Error('Invalid browser checkpoint change.');
  let parent=result;
  for(const key of path.slice(0,-1)){
   if(parent===null||typeof parent!=='object'||!Object.hasOwn(parent,key))throw Error('Incomplete browser checkpoint.');
   parent=(parent as Record<string,Json>)[key];
  }
  const key=path[path.length-1];
  if(!parent||typeof parent!=='object')throw Error('Invalid browser checkpoint path.');
  if(Array.isArray(parent)&&key==='length')parent.length=Number(values[0]);
  else if(values.length)Object.defineProperty(parent,key,{value:values[0],enumerable:true,writable:true,configurable:true});
  else delete (parent as Record<string,Json>)[key];
 }
 return result as unknown as CachedWorkspace['document'];
}

export function workspaceDatabase<T>(mode:IDBTransactionMode,operation:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('salesos-recovery-v1',1);
  let blocked=false;
  request.onupgradeneeded=()=>request.result.createObjectStore('workspaces');
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>{blocked=true;reject(Error('Browser storage is busy.'))};
  request.onsuccess=()=>{
   const db=request.result;
   if(blocked){db.close();return}
   db.onversionchange=()=>db.close();
   try{
    const tx=db.transaction('workspaces',mode);
    const action=operation(tx.objectStore('workspaces'));
    tx.oncomplete=()=>{db.close();resolve(action.result)};
    tx.onabort=()=>{db.close();reject(tx.error??Error('Browser storage was interrupted.'))};
   }catch(error){db.close();reject(error)}
  };
 });
}

export function accountCheckpoint(storage:StorageIO,key:string,userId:string){
 let base:Baseline|undefined,slot:0|1=0;
 let usingCheckpoint=false,needsCompaction=false;
 const slotKey=(index:0|1)=>key+'.checkpoint.'+index;
 function encode(cache:CachedWorkspace,changes:Edit[]):string{
  return JSON.stringify({encoding:checkpointEncoding,userId,slot,token:base!.token,revision:cache.revision,dirty:cache.dirty,changes} satisfies Reference);
 }
 async function stage(cache:CachedWorkspace,activate:boolean,isCurrent:()=>boolean){
  if(!isCurrent())return false;
  const previous=storage.getItem(key);
  const nextSlot:0|1=base&&slot===0?1:0;
  const next:Baseline={token:crypto.randomUUID(),document:JSON.parse(JSON.stringify(cache.document))};
  await workspaceDatabase('readwrite',store=>store.put(next,slotKey(nextSlot)));
  if(!isCurrent())return false;
  if(storage.getItem(key)!==previous)throw Error('The local workspace changed while preparing its copy.');
  if(activate){
   const marker:Reference={encoding:checkpointEncoding,userId,slot:nextSlot,token:next.token,revision:cache.revision,dirty:cache.dirty,changes:[]};
   storage.setItem(key,JSON.stringify(marker));
  }
  // Only switch away from the old slot once the new record and its pointer are durable.
  base=next;slot=nextSlot;usingCheckpoint=activate;needsCompaction=false;
  return true;
 }
 return {
  get active(){return usingCheckpoint},
  useFullCache(){usingCheckpoint=false},
  async read(ref:Reference):Promise<CachedWorkspace>{
   if(ref.userId!==userId||(ref.slot!==0&&ref.slot!==1)||typeof ref.token!=='string'||!Array.isArray(ref.changes))throw Error('Invalid account checkpoint.');
   const saved=await workspaceDatabase<Baseline|undefined>('readonly',store=>store.get(slotKey(ref.slot)));
   if(!saved||saved.token!==ref.token)throw Error('Account checkpoint could not be recovered.');
   const document=restoreChanges(saved.document,ref.changes);
   base=saved;slot=ref.slot;usingCheckpoint=true;needsCompaction=ref.changes.length>0;
   return {version:1,userId,revision:ref.revision,dirty:ref.dirty,document};
  },
  async prepare(cache:CachedWorkspace,refresh=false){
   if(base&&!needsCompaction&&!refresh)return;
   try{
    if(globalThis.indexedDB)await stage(cache,usingCheckpoint,()=>true);
   }catch{/* Plain and compressed caches keep working if checkpoint storage is unavailable. */}
  },
  replace:(cache:CachedWorkspace,isCurrent:()=>boolean)=>stage(cache,true,isCurrent),
  write(cache:CachedWorkspace){
   if(!base)return false;
   const changes:Edit[]=[];
   differences(base.document,JSON.parse(JSON.stringify(cache.document)),[],changes);
   const encoded=encode(cache,changes);
   storage.setItem(key,encoded);
   usingCheckpoint=true;needsCompaction=encoded.length>100_000;
   return true;
  }
 };
}
