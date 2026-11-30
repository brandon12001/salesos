const assert=require('node:assert/strict');
module.exports=async function({other,saved,state,cache,restore,nav,openNew,core,calling,recoveryDownload,signin}){
 const fixture=calling('Fictional Cache Capacity Ltd');
 fixture.meta.cacheArchive='Fictional history archive — Café £ € 中文 👋; preserve every note and next action.\n'.repeat(30000);
 core.scheduleCallback(fixture,fixture.leads[0],core.businessAdd(core.today(),2),'11:30','Fictional promised callback');
 await restore(other,fixture);const baseline=await state(other);
 assert.ok(JSON.stringify(baseline).length>2000000);
 await other.evaluate(()=>{
  let low=0,high=6*1024*1024;while(low+1<high){const n=Math.floor((low+high)/2);try{localStorage.setItem('fictional-primary-quota-filler','x'.repeat(n));low=n}catch{high=n}}
  localStorage.setItem('fictional-primary-quota-filler','x'.repeat(Math.max(0,low-256)));
 });
 await other.context().setOffline(true);
 const draft=await openNew(other,'Fictional Offline Compressed Save Ltd');await draft.getByRole('button',{name:'Save prospect',exact:true}).click();await draft.waitFor({state:'hidden'});
 await other.getByRole('button',{name:'Offline · changes queued',exact:true}).waitFor();
 const queued=await cache(other);assert.equal(queued.dirty,true);assert.equal(queued.document.meta.cacheArchive,baseline.meta.cacheArchive);assert.deepEqual(queued.document.activities.slice(0,baseline.activities.length),baseline.activities);assert.deepEqual(queued.document.activities.slice(baseline.activities.length).map(a=>a.outcome),['Prospect created']);assert.ok(queued.document.tasks.some(t=>t.isCommitment&&t.description==='Fictional promised callback'));
 const encoding=await other.evaluate(()=>{const key=Object.keys(localStorage).find(k=>k.startsWith('salesos.account.v1.')&&!k.endsWith('.recovery'));return JSON.parse(localStorage.getItem(key)).encoding});assert.equal(encoding,'salesos-gzip-v1');
 await other.context().setOffline(false);await saved(other);const synced=await state(other);await other.reload();await saved(other);assert.deepEqual(await state(other),synced);
 await nav(other,'Settings');const backup=await recoveryDownload(other,'Export full JSON backup','compressed-account-backup.json');assert.deepEqual(backup,synced);assert.equal(backup.version,3);
 await other.getByRole('button',{name:'Sign out of SalesOS',exact:true}).click();await other.getByRole('heading',{name:'Sign in to SalesOS',exact:true}).waitFor();await signin(other,'reliability-b');assert.deepEqual(await state(other),synced);
 // Even the compressed path must preserve the entered form if storage is unavailable.
 const beforeFailure=await state(other);
 await other.evaluate(()=>{window.cacheOriginalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('salesos.account.v1.')&&!k.endsWith('.recovery'))throw new DOMException('Fictional full storage','QuotaExceededError');return window.cacheOriginalSet.call(this,k,v)}});
 const failed=await openNew(other,'Fictional Compressed Failure Draft Ltd');await failed.getByRole('button',{name:'Save prospect',exact:true}).click();await other.locator('.toast').filter({hasText:'The browser update has not been saved'}).waitFor();assert.equal(await failed.getByLabel('Company *',{exact:true}).inputValue(),'Fictional Compressed Failure Draft Ltd');assert.deepEqual(await state(other),beforeFailure);
 await other.evaluate(()=>{Storage.prototype.setItem=window.cacheOriginalSet;delete window.cacheOriginalSet;localStorage.removeItem('fictional-primary-quota-filler')});await failed.getByRole('button',{name:'Cancel',exact:true}).click();
 await restore(other,core.newState());
 console.log('PASS: actual main-cache quota with 2MB+ Unicode snapshot, lossless synchronous compression, offline queue/reconnect, reload/sign-in, standard JSON export, promises/history intact and failing compressed save retains draft');
};
