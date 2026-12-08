const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
module.exports=async function({other,saved,state,cache,restore,nav,openNew,core,calling,recoveryDownload,signin,context,page}){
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
 const rejected=await recoveryDownload(other,'Download unsaved change','fictional-unsaved-change.json');
 assert.ok(rejected.leads.some(l=>l.company==='Fictional Compressed Failure Draft Ltd'));
 assert.deepEqual(rejected.activities.slice(0,beforeFailure.activities.length),beforeFailure.activities);
 await other.getByRole('button',{name:'Dismiss backup',exact:true}).click();
 await other.evaluate(()=>{Storage.prototype.setItem=window.cacheOriginalSet;delete window.cacheOriginalSet;localStorage.removeItem('fictional-primary-quota-filler')});await failed.getByRole('button',{name:'Cancel',exact:true}).click();
 // Reproduce Bad number when even the existing gzip entry fills the browser quota.
 const call=calling('Fictional Quota Call Ltd');
 call.meta.cacheArchive='Fictional archived history £ with Unicode and an untouched commitment. '.repeat(80000);
 const promised=core.createLead(call,{company:'Fictional Protected Callback Ltd',contact:'Fictional Director',mobile:'07700900222',crmClearance:'cleared',crmCheckedAt:core.today()});
 core.scheduleCallback(call,promised,core.businessAdd(core.today(),4),'14:00','Preserve this promise');
 await restore(other,call);await other.reload();await saved(other);
 const original=await state(other),oldCalls=original.activities.filter(a=>a.type==='Call').length;
 const target=original.leads.find(l=>l.company==='Fictional Quota Call Ltd');
 const current=await other.evaluate(()=>{
  const key=Object.keys(localStorage).find(k=>k.startsWith('salesos.account.v1.')&&!k.endsWith('.recovery'));
  let low=0,high=6*1024*1024;
  while(low+1<high){const size=Math.floor((low+high)/2);try{localStorage.setItem('fictional-full-store','x'.repeat(size));low=size}catch{high=size}}
  return {key,encoding:JSON.parse(localStorage.getItem(key)).encoding};
 });
 assert.equal(current.encoding,'salesos-gzip-v1');
 await other.context().setOffline(true);
 await other.locator('.focus-call-actions, .focus-call-buttons').getByRole('button',{name:/^Bad number/}).first().click();
 await other.getByRole('button',{name:'Offline · changes queued',exact:true}).waitFor();
 const queuedCall=await cache(other);
 assert.equal(await other.evaluate(key=>JSON.parse(localStorage.getItem(key)).encoding,current.key),'salesos-checkpoint-v1');
 assert.equal(queuedCall.document.activities.filter(a=>a.type==='Call').length,oldCalls+1);
 const logged=queuedCall.document.activities.find(a=>a.leadId===target.id&&a.outcome==='Bad or invalid number');
 assert.ok(logged);assert.equal(queuedCall.document.leads.find(l=>l.id===target.id).contacts[0].methods.find(m=>m.kind==='mobile').status,'invalid');
 assert.equal(queuedCall.document.tasks.filter(t=>t.leadId===target.id&&t.status==='pending'&&t.type==='call').length,0);
 assert.equal(queuedCall.document.meta.cacheArchive,original.meta.cacheArchive);
 assert.deepEqual(queuedCall.document.tasks.filter(t=>t.isCommitment),original.tasks.filter(t=>t.isCommitment));
 // The shell is served locally for the reload while the cloud API remains disconnected.
 await other.route('**/rest/v1/**',route=>route.abort());
 await other.addInitScript(()=>{if(sessionStorage.getItem('fictional-offline'))Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false})});
 await other.evaluate(()=>sessionStorage.setItem('fictional-offline','1'));
 await other.context().setOffline(false);await other.reload();
 await other.getByRole('button',{name:'Offline · changes queued',exact:true}).waitFor();
 await nav(other,'Settings');assert.deepEqual(await recoveryDownload(other,'Export full JSON backup','fictional-offline-bad-number.json'),queuedCall.document);
 await other.unroute('**/rest/v1/**');await other.evaluate(()=>{sessionStorage.removeItem('fictional-offline');delete navigator.onLine;window.dispatchEvent(new Event('online'))});
 await saved(other);const acknowledged=await cache(other);
 assert.equal(acknowledged.revision,queuedCall.revision+1);assert.deepEqual(acknowledged.document,queuedCall.document);
 const fresh=await context();const observer=await page(fresh);await signin(observer,'reliability-b');
 assert.deepEqual(await state(observer),acknowledged.document);
 // A subsequent offline edit on the fallback path must respect another device's save.
 await other.context().setOffline(true);
 const collision=await openNew(other,'Fictional Offline Competing Edit Ltd');
 await collision.getByRole('button',{name:'Save prospect',exact:true}).click();await collision.waitFor({state:'hidden'});
 const losingDraft=await state(other);
 const winner=await openNew(observer,'Fictional Cloud Winner Ltd');await winner.getByRole('button',{name:'Save prospect',exact:true}).click();await saved(observer);
 const changed=await state(observer);
 // Neither the change set nor the full compressed cloud copy fits the losing browser.
 changed.meta.fictionalEvidence=randomBytes(128*1024).toString('hex');
 await restore(observer,changed);
 const winning=await cache(observer),winningDoc=winning.document;
 await other.context().setOffline(false);await other.getByRole('heading',{name:'Newer cloud changes found'}).waitFor();
 assert.deepEqual(await recoveryDownload(other,'Download my local changes','fictional-checkpoint-conflict.json'),losingDraft);
 // Even a failure at the final pointer switch must leave the previous slot readable.
 const originalMarker=await other.evaluate(key=>{
  const before=localStorage.getItem(key);
  window.testAccountWrite=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k===key&&JSON.parse(v).encoding==='salesos-checkpoint-v1'&&JSON.parse(v).changes.length===0)
    throw new DOMException('Fictional blocked pointer','QuotaExceededError');
   return window.testAccountWrite.call(this,k,v);
  };
  return before;
 },current.key);
 assert.deepEqual(await recoveryDownload(other,'Back up my changes and load cloud version','fictional-blocked-switch.json'),losingDraft);
 await other.getByRole('alert').filter({hasText:'could not open the cloud copy in this browser'}).waitFor();
 assert.equal(await other.evaluate(key=>localStorage.getItem(key),current.key),originalMarker);
 assert.deepEqual(await state(other),losingDraft);assert.deepEqual(await cache(observer),winning);
 await other.evaluate(()=>{Storage.prototype.setItem=window.testAccountWrite;delete window.testAccountWrite});
 assert.deepEqual(await recoveryDownload(other,'Back up my changes and load cloud version','fictional-checkpoint-recovered.json'),losingDraft);
 await saved(other);assert.deepEqual(await cache(other),winning);
 const marker=await other.evaluate(key=>JSON.parse(localStorage.getItem(key)),current.key);
 assert.equal(marker.encoding,'salesos-checkpoint-v1');assert.notEqual(marker.slot,JSON.parse(originalMarker).slot);
 assert.deepEqual(marker.changes,[]);assert.equal(marker.dirty,false);
 await other.reload();await saved(other);assert.deepEqual(await cache(other),winning);
 await observer.reload();await saved(observer);assert.deepEqual(await cache(observer),winning);
 const localBackup=await other.evaluate(async key=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('salesos-recovery-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  try{return await new Promise((resolve,reject)=>{const r=db.transaction('workspaces').objectStore('workspaces').get(key+'.recovery');r.onsuccess=()=>resolve(r.result.document);r.onerror=()=>reject(r.error)})}
  finally{db.close()}
 },current.key);
 assert.deepEqual(localBackup,losingDraft);assert.deepEqual(winningDoc.tasks.filter(t=>t.isCommitment),losingDraft.tasks.filter(t=>t.isCommitment));
 await fresh.close();
 await other.evaluate(()=>localStorage.removeItem('fictional-full-store'));
 await restore(other,core.newState());
 console.log('PASS: Bad number with real exhausted gzip quota, exact once, offline restart/export, second browser, protected callback and guarded conflict recovery');
 console.log('PASS: divergent cloud recovery at full quota, injected pointer failure, exact local backup, clean cloud revision across reload and a second browser');
 console.log('PASS: actual main-cache quota with 2MB+ Unicode snapshot, lossless synchronous compression, offline queue/reconnect, reload/sign-in, standard JSON export, promises/history intact and failing compressed save retains draft');
};
