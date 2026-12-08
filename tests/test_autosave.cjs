const assert=require('node:assert/strict');
const cp=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const core=require('./core.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-sync-'));
const compile=cp.spawnSync(process.execPath,[path.resolve('node_modules/typescript/bin/tsc'),'--target','es2022','--module','commonjs','--skipLibCheck','--outDir',tmp,'--rootDir','src','src/lib/autosave.ts','src/lib/workspaceStore.ts','src/lib/workspaceSafety.ts','src/types.ts'],{encoding:'utf8'});
if(compile.status!==0)throw Error(compile.stdout||compile.stderr);
fs.symlinkSync(path.resolve('node_modules'),path.join(tmp,'node_modules'),'dir');
const {Autosave,RevisionConflict,WorkspaceSaveError}=require(path.join(tmp,'lib/autosave.js'));
const {workspaceStore,accountKey,decodeAccountCache}=require(path.join(tmp,'lib/workspaceStore.js'));
const {protectCloudReplacement}=require(path.join(tmp,'lib/workspaceSafety.js'));
const clone=x=>structuredClone(x);
const all=[];
function memory(){const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value),data}}
function server(document=core.newState()){
 let record=document?{document:clone(document),revision:1,updatedAt:new Date().toISOString()}:null;
 const api={loads:0,writes:0,failed:false,
  load:async()=>{api.loads++;if(api.failed)throw Error('offline');return clone(record)},
  save:async(document,revision)=>{
   if(api.failed)throw Error('offline');
   if(record&&JSON.stringify(record.document)===JSON.stringify(document))return {revision:record.revision,updatedAt:record.updatedAt};
   if((record?.revision||0)!==revision)throw new RevisionConflict();
   api.writes++;record={document:clone(document),revision:revision+1,updatedAt:new Date().toISOString()};
   return {revision:record.revision,updatedAt:record.updatedAt};
  },get:()=>clone(record)};return api;
}
function engine(remote,storage=memory(),userId='account-a',guest=null){
 const instance=new Autosave({userId,empty:core.newState(),guest,remote,store:workspaceStore(storage,userId),validate:x=>{assert.equal(x.version,3);return x},delay:60000,protectReplacement:protectCloudReplacement});
 all.push(instance);return instance;
}
function edit(instance,label){const doc=clone(instance.getSnapshot().document);doc.meta.test=label;instance.change(doc);return doc}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
(async()=>{try{
 // Empty account, coalescing and exact document preservation.
 const remote=server(null),storage=memory(),a=engine(remote,storage);
 await a.start();assert.equal(a.getSnapshot().ready,true);await a.flush();assert.equal(remote.get().revision,1);
 edit(a,'first');edit(a,'second');await a.flush();assert.equal(remote.writes,2);assert.equal(remote.get().document.meta.test,'second');assert.equal(a.getSnapshot().dirty,false);
 // A second change during a request stays queued; its base revision advances safely.
 const gate=deferred(),originalSave=remote.save;
 remote.save=async(doc,revision)=>{await gate.promise;return originalSave(doc,revision)};
 edit(a,'in flight');const flight=a.flush();edit(a,'newer edit');gate.resolve();await flight;
 assert.equal(a.getSnapshot().dirty,true);assert.equal(a.getSnapshot().document.meta.test,'newer edit');
 remote.save=originalSave;await a.flush();assert.equal(remote.get().document.meta.test,'newer edit');
 // Offline edit survives a full controller restart and retries on reconnect.
 a.setOnline(false);edit(a,'offline edit');assert.equal(a.getSnapshot().status,'offline');a.stop();
 const resumed=engine(remote,storage);await resumed.start(false);assert.equal(resumed.getSnapshot().document.meta.test,'offline edit');assert.equal(resumed.getSnapshot().ready,true);
 await resumed.start(true);await resumed.flush();assert.equal(remote.get().document.meta.test,'offline edit');
 // A successful remote write with a lost response is recovered without duplication.
 const save=remote.save;remote.save=async(doc,revision)=>{await save(doc,revision);throw Error('response lost')};
 edit(resumed,'lost response');await resumed.flush();assert.equal(resumed.getSnapshot().dirty,true);
 remote.save=save;const writes=remote.writes;await resumed.reconcile();assert.equal(resumed.getSnapshot().dirty,false);assert.equal(remote.writes,writes);

 // Postgres JSONB can reorder object keys; a lost response is still acknowledged safely.
 const unordered=server(),unorderedStore=memory(),unorderedClient=engine(unordered,unorderedStore);
 await unorderedClient.start();const unorderedSave=unordered.save;
 unordered.save=async(doc,revision)=>{await unorderedSave(doc,revision);throw Error('response lost')};
 edit(unorderedClient,'jsonb order');await unorderedClient.flush();
 const unorderedLoad=unordered.load;
 unordered.load=async()=>{const record=await unorderedLoad();record.document=Object.fromEntries(Object.entries(record.document).reverse());record.document.settings=Object.fromEntries(Object.entries(record.document.settings).reverse());return record};
 await unorderedClient.reconcile();assert.equal(unorderedClient.getSnapshot().dirty,false);assert.equal(unorderedClient.getSnapshot().status,'saved');
 // Competing sessions never silently overwrite one another.
 const shared=server(),leftStore=memory(),rightStore=memory(),left=engine(shared,leftStore),right=engine(shared,rightStore);
 await left.start();await right.start();edit(left,'left');edit(right,'right');await left.flush();await right.flush();
 assert.equal(right.getSnapshot().status,'conflict');assert.equal(right.getSnapshot().document.meta.test,'right');assert.equal(shared.get().document.meta.test,'left');
 assert.throws(()=>edit(right,'cannot edit while conflicted'));
 right.stop();const reopened=engine(shared,rightStore);await reopened.start();assert.equal(reopened.getSnapshot().status,'conflict');assert.equal(reopened.getSnapshot().document.meta.test,'right');
 await reopened.useCloudVersion();assert.equal(reopened.getSnapshot().document.meta.test,'left');
 assert.equal(JSON.parse(rightStore.getItem(accountKey('account-a')+'.recovery')).document.meta.test,'right');
 // Async recovery must commit before loading/replacing anything, and failures fail closed.
 const recoveryServer=server(),recoveryStorage=memory(),recoveryGate=deferred();
 const durableStore=workspaceStore(recoveryStorage,'account-a');let recoveredDocument;
 durableStore.recover=async document=>{recoveredDocument=clone(document);await recoveryGate.promise};
 const recovering=new Autosave({userId:'account-a',empty:core.newState(),guest:null,remote:recoveryServer,store:durableStore,validate:x=>x,delay:60000});all.push(recovering);
 await recovering.start();edit(recovering,'local recovery must survive');
 const writer=engine(recoveryServer);await writer.start();edit(writer,'cloud winner');await writer.flush();await recovering.flush();
 const loadsBefore=recoveryServer.loads,localBefore=recovering.getSnapshot().document;
 const recoveryPending=recovering.useCloudVersion();await Promise.resolve();
 assert.equal(recoveryServer.loads,loadsBefore);assert.equal(recovering.getSnapshot().document,localBefore);
 recoveryGate.resolve();await recoveryPending;assert.deepEqual(recoveredDocument,localBefore);assert.equal(recovering.getSnapshot().document.meta.test,'cloud winner');
 edit(recovering,'second local edit');edit(writer,'second cloud edit');await writer.flush();await recovering.flush();
 const intactCache=recoveryStorage.getItem(accountKey('account-a')),intactCloud=recoveryServer.get();
 durableStore.recover=async()=>{throw Error('recovery unavailable')};await recovering.useCloudVersion();
 assert.equal(recovering.getSnapshot().status,'conflict');assert.equal(recoveryStorage.getItem(accountKey('account-a')),intactCache);assert.deepEqual(recoveryServer.get(),intactCloud);
 const stopRecovery=deferred();durableStore.recover=()=>stopRecovery.promise;
 const stoppedRecovery=recovering.useCloudVersion();recovering.stop();stopRecovery.resolve();await stoppedRecovery;
 assert.equal(recoveryStorage.getItem(accountKey('account-a')),intactCache);
 // A slow cloud replacement must yield to a newly edited local form and to sign-out.
 const stagingServer=server(),stagingStorage=memory(),stagingStore=workspaceStore(stagingStorage,'account-a');
 const originalWrite=stagingStore.write;
 let stageStarted=deferred(),stageFinish=deferred();
 stagingStore.write=cache=>{
  if(cache.document.meta.test==='large cloud version')throw new WorkspaceSaveError();
  originalWrite(cache);
 };
 stagingStore.replace=async(cache,isCurrent)=>{
  stageStarted.resolve();await stageFinish.promise;
  if(!isCurrent())return false;
  originalWrite(cache);return true;
 };
 const staged=new Autosave({userId:'account-a',empty:core.newState(),guest:null,remote:stagingServer,store:stagingStore,validate:x=>x,delay:60000});all.push(staged);
 await staged.start();
 const newer=clone(staged.getSnapshot().document);newer.meta.test='large cloud version';await stagingServer.save(newer,1);
 const cleanPull=staged.reconcile();await stageStarted.promise;
 const localEdit=edit(staged,'typed during cloud replacement');stageFinish.resolve();await cleanPull;
 assert.deepEqual(stagingStore.read().document,localEdit);assert.equal(stagingStore.read().dirty,true);
 await staged.flush();assert.equal(staged.getSnapshot().status,'conflict');
 stageStarted=deferred();stageFinish=deferred();
 const restoreAfterConflict=staged.useCloudVersion();await stageStarted.promise;
 const beforeStop=stagingStorage.getItem(accountKey('account-a'));staged.stop();stageFinish.resolve();await restoreAfterConflict;
 assert.equal(stagingStorage.getItem(accountKey('account-a')),beforeStop);assert.deepEqual(stagingServer.get().document,newer);
 // Clean clients pull new remote data, while a local edit during a refresh is kept.
 const fresh=engine(shared);await fresh.start();edit(left,'external update');await left.flush();await fresh.reconcile();assert.equal(fresh.getSnapshot().document.meta.test,'external update');
 const loadGate=deferred(),load=shared.load;shared.load=()=>loadGate.promise;
 const refreshing=fresh.reconcile();edit(fresh,'typed while pulling');edit(left,'another external');await left.flush();loadGate.resolve(shared.get());await refreshing;
 assert.equal(fresh.getSnapshot().status,'conflict');assert.equal(fresh.getSnapshot().document.meta.test,'typed while pulling');shared.load=load;
 // First sign-in never uploads guest records until migration is explicitly chosen.
 const guest=core.newState();const prospect=core.createLead(guest,{company:'FICTIONAL Migration',contact:'Test CFO',mobile:'07700900111'});prospect.nurtureUntil='2030-01-01';guest.suppression.push({scope:'company',company:'fictional suppressed'});
 const migrationServer=server(null),migrationStore=memory(),migration=engine(migrationServer,migrationStore,'account-a',guest);
 await migration.start();assert.equal(migration.getSnapshot().status,'migration');assert.equal(migrationServer.writes,0);
 await migration.importBrowserRecords(true);await migration.flush();assert.deepEqual(migrationServer.get().document,clone(guest));assert.equal(migration.getSnapshot().document.leads[0].nurtureUntil,'2030-01-01');
 assert.equal(JSON.parse(migrationStore.getItem(accountKey('account-a')+'.recovery')).document.leads.length,1);
 const existing=engine(shared,memory(),'account-a',guest);await existing.start();assert.equal(existing.getSnapshot().document.meta.test,'another external');assert.equal(existing.guest.leads.length,1);
 // Conflict recovery is conservative about local opt-outs and missing promises.
 const protectedLocal=clone(guest),protectedRemote=clone(guest);
 protectedLocal.suppression.push({scope:'company',company:'fictional new optout'});
 assert.throws(()=>protectCloudReplacement(protectedLocal,protectedRemote),/opt-out/);
 protectedRemote.suppression=clone(protectedLocal.suppression);
 core.scheduleCallback(protectedLocal,protectedLocal.leads[0],core.businessAdd(core.today(),1),'10:30','Promised callback');
 assert.throws(()=>protectCloudReplacement(protectedLocal,protectedRemote),/commitment/);
 protectedRemote.tasks=clone(protectedLocal.tasks);
 assert.doesNotThrow(()=>protectCloudReplacement(protectedLocal,protectedRemote));
 // Accounts have separate local caches; invalid ownership and corrupt data fail closed.
 const accounts=memory(),storeA=workspaceStore(accounts,'one'),storeB=workspaceStore(accounts,'two');
 storeA.write({version:1,userId:'one',document:guest,revision:1,dirty:true});assert.equal(storeB.read(),null);
 assert.throws(()=>storeB.write(storeA.read()));
 accounts.setItem(accountKey('broken'),'{not JSON');const broken=engine(shared,accounts,'broken');await broken.start();assert.equal(broken.getSnapshot().ready,false);assert.equal(broken.getSnapshot().status,'error');assert.equal(accounts.getItem(accountKey('broken')),'{not JSON');
 // Storage failure blocks the user action before either UI or cloud can advance.
 const quotaStore=memory(),quota=engine(shared,quotaStore);await quota.start();const before=quota.getSnapshot().document;
 quotaStore.setItem=()=>{throw Error('quota exceeded')};assert.throws(()=>edit(quota,'must not save'));assert.equal(quota.getSnapshot().document,before);
 // A main-cache quota error retries a lossless atomic compressed replacement.
 const compressedStorage=memory();let capacity=350000;
 const memorySet=compressedStorage.setItem;
 compressedStorage.setItem=(key,value)=>{const used=[...compressedStorage.data].filter(([k])=>k!==key).reduce((n,[k,v])=>n+k.length+v.length,0);if(used+key.length+value.length>capacity)throw new DOMException('Fictional full storage','QuotaExceededError');memorySet(key,value)};
 const smallCache={version:1,userId:'compressed-account',document:clone(guest),revision:7,dirty:true};
 const packedStore=workspaceStore(compressedStorage,'compressed-account');packedStore.write(smallCache);
 assert.deepEqual(packedStore.read(),smallCache);assert.equal(JSON.parse(compressedStorage.getItem(accountKey('compressed-account'))).version,1);
 const largeCache=clone(smallCache);largeCache.document.meta.storageFixture={unicode:'Café £ € 中文 👋 \\ slash \u0000',rows:Array.from({length:18000},(_,i)=>({id:'fictional-history-'+i,notes:'Fictional call notes only. Promised actions, buyer evidence and task history stay complete.',at:'2026-11-20T10:00:00Z',outcome:i%3}))};
 const storageStart=performance.now();packedStore.write(largeCache);const packedMs=performance.now()-storageStart;
 const packedRaw=compressedStorage.getItem(accountKey('compressed-account'));
 assert.equal(JSON.parse(packedRaw).encoding,'salesos-gzip-v1');assert.deepEqual(packedStore.read(),largeCache);
 assert.ok(packedRaw.length<JSON.stringify(largeCache).length/3);assert.ok(packedMs<500,'large fictional snapshot compression must stay bounded');
 const packedReload=workspaceStore(compressedStorage,'compressed-account');assert.deepEqual(packedReload.read(),largeCache);
 const updatedPacked=clone(largeCache);updatedPacked.dirty=false;updatedPacked.revision=8;packedReload.write(updatedPacked);assert.deepEqual(packedReload.read(),updatedPacked);
 assert.equal(workspaceStore(compressedStorage,'unrelated-account').read(),null);assert.throws(()=>workspaceStore(compressedStorage,'unrelated-account').write(largeCache),/Account mismatch/);
 // The real controller can restart a compressed offline outbox and drain it once.
 const compressedRemote=server(largeCache.document),controllerStorage=memory();const controllerSet=controllerStorage.setItem;
 controllerStorage.setItem=(key,value)=>{if(value.length>350000)throw new DOMException('Fictional full storage','QuotaExceededError');controllerSet(key,value)};
 const compressedController=engine(compressedRemote,controllerStorage,'compressed-controller');await compressedController.start();compressedController.setOnline(false);const compressedEdit=edit(compressedController,'compressed offline edit');compressedController.stop();
 const compressedRestart=engine(compressedRemote,controllerStorage,'compressed-controller');await compressedRestart.start(false);assert.deepEqual(compressedRestart.getSnapshot().document,compressedEdit);assert.equal(compressedRestart.getSnapshot().dirty,true);await compressedRestart.start(true);await compressedRestart.flush();assert.deepEqual(compressedRemote.get().document,compressedEdit);assert.equal(compressedRemote.writes,1);assert.equal(compressedRestart.getSnapshot().dirty,false);
 // Even compressed writes can fail: preserve the exact previous outbox and reject the action.
 const intactPacked=compressedStorage.getItem(accountKey('compressed-account'));capacity=0;
 assert.throws(()=>packedReload.write({...updatedPacked,revision:9}),/has not been saved/);assert.equal(compressedStorage.getItem(accountKey('compressed-account')),intactPacked);
 assert.throws(()=>decodeAccountCache(JSON.stringify({encoding:'salesos-gzip-v1',bytes:20,data:'invalid'})));
 compressedStorage.setItem=memorySet;compressedStorage.setItem(accountKey('corrupt-compressed'),JSON.stringify({encoding:'salesos-gzip-v1',bytes:20,data:'invalid'}));
 const corruptCompressed=engine(shared,compressedStorage,'corrupt-compressed');await corruptCompressed.start();assert.equal(corruptCompressed.getSnapshot().ready,false);assert.equal(corruptCompressed.getSnapshot().status,'error');assert.equal(JSON.parse(compressedStorage.getItem(accountKey('corrupt-compressed'))).data,'invalid');
 console.log('PASS: legacy/compressed cache, Unicode, account isolation, corrupt/failing storage preserves outbox; '+JSON.stringify({rawChars:JSON.stringify(largeCache).length,compressedChars:packedRaw.length,compressionMs:Math.round(packedMs)}));
 // Offline first use cannot create an empty replacement for unknown cloud records.
 const unknown=engine(shared);await unknown.start(false);assert.equal(unknown.getSnapshot().ready,false);assert.throws(()=>edit(unknown,'blocked'));
 // A disposed account ignores in-flight responses, preserving its durable outbox.
 const stopServer=server(),stopStore=memory(),stopped=engine(stopServer,stopStore);await stopped.start();edit(stopped,'pending sign-out');
 const stopGate=deferred(),stopSave=stopServer.save;stopServer.save=async(doc,revision)=>{await stopGate.promise;return stopSave(doc,revision)};
 const saving=stopped.flush();stopped.stop();stopGate.resolve();await saving;
 assert.equal(JSON.parse(stopStore.getItem(accountKey('account-a'))).dirty,true);
 const signedBackIn=engine(stopServer,stopStore);await signedBackIn.start();assert.equal(signedBackIn.getSnapshot().dirty,false);
 console.log('AUTOSAVE PASS: coalescing, in-flight edits, offline recovery, lost responses, two-session conflicts, explicit migration, account isolation, quota failures and sign-out safety');
}finally{for(const instance of all)instance.stop();fs.rmSync(tmp,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
