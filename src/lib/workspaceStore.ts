import type {State} from '../types';
import type {CachedWorkspace,WorkspaceStore} from './autosave';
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
// Recovery must not require room for another complete copy in localStorage.
// Wait for the IndexedDB transaction to commit before replacing the live cache.
function recoverInDatabase(key:string,record:unknown):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(new Error('Browser recovery storage is unavailable.'));return}
  const request=globalThis.indexedDB.open('salesos-recovery-v1',1);
  let blocked=false;
  request.onupgradeneeded=()=>{request.result.createObjectStore('workspaces')};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>{blocked=true;reject(new Error('Browser recovery storage is busy. Close other SalesOS tabs and retry.'))};
  request.onsuccess=()=>{
   const db=request.result;
   if(blocked){db.close();return}
   db.onversionchange=()=>db.close();
   try{
    const transaction=db.transaction('workspaces','readwrite');
    transaction.oncomplete=()=>{db.close();resolve()};
    transaction.onabort=()=>{db.close();reject(transaction.error??new Error('Browser recovery was interrupted.'))};
    transaction.objectStore('workspaces').put(record,key);
   }catch(error){db.close();reject(error)}
  };
 });
}
export function workspaceStore(storage:Pick<Storage,'getItem'|'setItem'>,userId:string):WorkspaceStore{
 const key=accountKey(userId);
 let compressed=false;
 return {
  read:()=>{const raw=storage.getItem(key);if(!raw)return null;const cache=decodeAccountCache(raw);compressed=JSON.parse(raw)?.encoding===cacheEncoding;return cache},
  write:cache=>{
   if(cache.userId!==userId)throw new Error('Account mismatch.');
   const json=JSON.stringify(cache);
   if(!compressed){
    try{storage.setItem(key,json);return}
    catch(error){if(!quotaExceeded(error))throw error}
   }
   // setItem replaces this same key atomically; never delete the existing outbox.
   try{storage.setItem(key,compressAccountCache(json));compressed=true}
   catch{throw new Error('Browser storage is full or unavailable. The browser update has not been saved; your previous browser copy is intact. Keep this tab open and download a JSON backup before retrying.')}
  },
  recover:async document=>{
   const record={at:new Date().toISOString(),document};
   try{storage.setItem(key+'.recovery',JSON.stringify(record))}
   catch{
    try{await recoverInDatabase(key+'.recovery',record)}
    catch{throw new Error('Could not store a browser recovery copy. Your local changes are still intact and the cloud has not been overwritten. Keep your downloaded JSON backup and leave this tab open before retrying.')}
   }
  }
 };
}
export function hasRecords(state:State){return state.leads.length>0||state.tasks.length>0||state.activities.length>0}
