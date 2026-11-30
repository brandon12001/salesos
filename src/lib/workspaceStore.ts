import type {State} from '../types';
import type {CachedWorkspace,WorkspaceStore} from './autosave';
export function accountKey(userId:string){return 'salesos.account.v1.'+userId}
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
 return {
  read:()=>{const raw=storage.getItem(key);return raw?JSON.parse(raw) as CachedWorkspace:null},
  write:cache=>{if(cache.userId!==userId)throw new Error('Account mismatch.');storage.setItem(key,JSON.stringify(cache))},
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
