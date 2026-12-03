import type {State} from '../types';
import {WorkspaceSaveError,type CachedWorkspace,type WorkspaceStore} from './autosave';
import {accountCheckpoint,checkpointEncoding,workspaceDatabase} from './workspaceCheckpoint';
import {gzipSync,gunzipSync,strToU8,strFromU8} from 'fflate';
export function accountKey(userId:string){return 'salesos.account.v1.'+userId}
const cacheEncoding='salesos-gzip-v1';
export function decodeAccountCache(raw:string):CachedWorkspace{
 const stored=JSON.parse(raw);
 if(stored?.encoding!==cacheEncoding)return stored as CachedWorkspace;
 if(typeof stored.data!=='string'||!Number.isSafeInteger(stored.bytes)||stored.bytes<1||stored.bytes>64*1024*1024)throw new Error('Invalid compressed account cache.');
 const packed=Uint8Array.from(atob(stored.data),char=>char.charCodeAt(0));
 const bytes=gunzipSync(packed,{out:new Uint8Array(stored.bytes)});
 if(bytes.length!==stored.bytes)throw new Error('Incomplete account cache.');
 return JSON.parse(strFromU8(bytes)) as CachedWorkspace;
}
function compressAccountCache(json:string){
 const bytes=strToU8(json);if(bytes.length>64*1024*1024)throw new Error('Account cache is too large.');
 const packed=gzipSync(bytes,{level:1,mtime:0});
 let binary='';for(let i=0;i<packed.length;i+=32768)binary+=String.fromCharCode(...packed.subarray(i,i+32768));
 return JSON.stringify({encoding:cacheEncoding,bytes:bytes.length,data:btoa(binary)});
}
function quotaExceeded(error:unknown){return error instanceof DOMException&&(error.name==='QuotaExceededError'||error.name==='NS_ERROR_DOM_QUOTA_REACHED')}
export function workspaceStore(storage:Pick<Storage,'getItem'|'setItem'>,userId:string):WorkspaceStore{
 const key=accountKey(userId);
 const checkpoint=accountCheckpoint(storage,key,userId);
 let compressed=false;
 let preparing:Promise<void>|undefined;
 let refreshBaseline=false;
 return {
  read:()=>{
   const raw=storage.getItem(key);if(!raw)return null;
   const stored=JSON.parse(raw);
   if(stored?.encoding===checkpointEncoding)return checkpoint.read(stored);
   compressed=stored?.encoding===cacheEncoding;
   return compressed?decodeAccountCache(raw):stored as CachedWorkspace;
  },
  prepare:cache=>{
   if(!preparing){
    preparing=checkpoint.prepare(cache,refreshBaseline).finally(()=>{preparing=undefined});
    refreshBaseline=false;
   }
   return preparing;
  },
  idle:()=>preparing??Promise.resolve(),
  write:cache=>{
   if(cache.userId!==userId)throw new Error('Account mismatch.');
   try{
    if(checkpoint.active){
     try{if(checkpoint.write(cache))return}
     catch(error){if(!quotaExceeded(error))throw error}
     // A large import can have a smaller full gzip representation than a change set.
     storage.setItem(key,compressAccountCache(JSON.stringify(cache)));
     checkpoint.useFullCache();compressed=true;refreshBaseline=true;return;
    }
    const json=JSON.stringify(cache);
    if(!compressed){
     try{storage.setItem(key,json);return}
     catch(error){if(!quotaExceeded(error))throw error}
    }
    try{storage.setItem(key,compressAccountCache(json));if(!compressed)refreshBaseline=true;compressed=true;return}
    catch(error){if(!quotaExceeded(error)||!checkpoint.write(cache))throw error}
   }catch(error){
    if(quotaExceeded(error)||error instanceof DOMException&&error.name==='SecurityError')throw new WorkspaceSaveError();
    throw error;
   }
  },
  recover:async document=>{
   const record={at:new Date().toISOString(),document};
   try{storage.setItem(key+'.recovery',JSON.stringify(record))}
   catch{
    try{await workspaceDatabase('readwrite',store=>store.put(record,key+'.recovery'))}
    catch{throw new Error('Could not store a browser recovery copy. Your local changes are still intact and the cloud has not been overwritten. Keep your downloaded JSON backup and leave this tab open before retrying.')}
   }
  }
 };
}
export function hasRecords(state:State){return state.leads.length>0||state.tasks.length>0||state.activities.length>0}
