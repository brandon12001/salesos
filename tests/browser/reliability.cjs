// Run only against tests/browser/stack.cjs. Never point this suite at production.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {isDeepStrictEqual}=require('node:util');
const core=require('../core.cjs');const {poll,jwt}=require('./stack.cjs');
const {gunzipSync,strFromU8}=require('fflate');
const origin='http://127.0.0.1:5273',api='http://127.0.0.1:55421',mail='http://127.0.0.1:55424';
const artifacts=path.resolve('.test-artifacts');fs.mkdirSync(artifacts,{recursive:true});
const errors=[],lastFixtureEmail=new Map();let browser;
async function context(){const c=await browser.newContext({permissions:['clipboard-read','clipboard-write'],viewport:{width:1440,height:1000}});await c.route('**/api/lead-research',async route=>{if(route.request().postDataJSON()?.mode==='budget-status')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({budget:{configured:true,remaining:100,allocated:0,revision:0,stopOn:'2099-01-01',expired:false,granted:0}})});if(route.request().postDataJSON()?.mode==='lusha-status')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({configured:false,remaining:null,searchCredits:1,maxPhoneCredits:5})});return route.fallback()});await c.route('**/*',route=>{const u=new URL(route.request().url());if(u.protocol.startsWith('http')&&u.hostname!=='127.0.0.1')throw Error('External network forbidden in reliability suite');return route.fallback()});return c}
async function page(c){const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));return p}
async function saved(p){await p.getByRole('button',{name:'Saved to cloud',exact:true}).waitFor({timeout:25000})}
async function signin(p,box){
 const prior=await fetch(mail+'/api/v1/mailbox/'+box).then(r=>r.json());const known=new Set(prior.map(m=>m.id));
 await p.goto(origin);await p.getByLabel('Sign-in email').fill(box+'@salesos.example');
 // The local Auth fixture intentionally limits repeated email requests to 1s.
 // Faster CI browsers can reopen the same account sooner; respect that policy.
 const remaining=1200-(Date.now()-(lastFixtureEmail.get(box)||0));if(remaining>0)await new Promise(r=>setTimeout(r,remaining));
 const response=p.waitForResponse(r=>r.url().startsWith(api+'/auth/v1/otp')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'Email sign-in link',exact:true}).click();const otp=await response;
 assert.equal(otp.status(),200,'Local fixture sign-in request must succeed');lastFixtureEmail.set(box,Date.now());
 await p.getByRole('status').filter({hasText:'Check your email'}).waitFor();
 const message=await poll(async()=>{const messages=await fetch(mail+'/api/v1/mailbox/'+box).then(r=>r.json());return messages.find(m=>!known.has(m.id))});
 const data=await fetch(mail+'/api/v1/mailbox/'+box+'/'+message.id).then(r=>r.json());
 const link=data.body.text.match(/http:\/\/127\.0\.0\.1:55421\/auth\/v1\/verify[^\s<>]+/)[0].replaceAll('&amp;','&');
 // Disposable local-mail fixture; never return or log its sign-in token.
 await p.goto(link);await saved(p);
}
async function nav(p,name){if(await p.locator('.shell.is-collapsed').count()){if(await p.getByRole('button',{name:'Show navigation',exact:true}).count())await p.getByRole('button',{name:'Show navigation',exact:true}).click();else await p.locator('.manage-toolbar .icon-btn').click()}await p.locator('nav').getByRole('button',{name:new RegExp('^'+name)}).click()}
async function cache(p){
 const stored=await p.evaluate(async()=>{
  const key=Object.keys(localStorage).find(k=>k.startsWith('salesos.account.v1.')&&!k.endsWith('.recovery'));
  if(!key)return null;
  const row=JSON.parse(localStorage.getItem(key));
  if(row.encoding!=='salesos-checkpoint-v1')return row;
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('salesos-recovery-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  const baseline=await new Promise((resolve,reject)=>{const r=db.transaction('workspaces').objectStore('workspaces').get(key+'.checkpoint.'+row.slot);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  db.close();
  if(baseline.token!==row.token)throw Error('Fictional account baseline mismatch');
  for(const [path,...value] of row.changes){
   const parent=path.slice(0,-1).reduce((obj,k)=>obj[k],baseline.document),field=path.at(-1);
   if(value.length)parent[field]=value[0];else delete parent[field];
  }
  return {version:1,userId:row.userId,revision:row.revision,dirty:row.dirty,document:baseline.document};
 });
 return stored?.encoding==='salesos-gzip-v1'?JSON.parse(strFromU8(gunzipSync(Buffer.from(stored.data,'base64')))):stored;
}
async function state(p){return (await cache(p)).document}
async function openNew(p,name){await nav(p,'Prospects');await p.getByRole('button',{name:'New prospect',exact:true}).click();const d=p.getByRole('dialog');await d.getByLabel('Company *',{exact:true}).fill(name);await d.getByLabel('Contact name',{exact:true}).fill('Fictional CFO');await d.getByLabel('Mobile',{exact:true}).fill('07700900111');await d.getByLabel('Email',{exact:true}).fill('fictional@salesos.example');return d}
async function add(p,name){const d=await openNew(p,name);await d.getByRole('button',{name:'Save prospect',exact:true}).click();await d.waitFor({state:'hidden'});await saved(p)}
async function restore(p,document,{allowCallSupply=false}={}){
 const expected=JSON.parse(JSON.stringify(core.normalize(document)));
 await nav(p,'Settings');p.once('dialog',d=>d.accept());await p.locator('input[type=file][accept=".json,application/json"]').setInputFiles({name:'fictional-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(document))});
 // FileReader/import is asynchronous: the previous fixture may still say Saved.
 // Confirm this exact document and its drained outbox, then check the visible acknowledgement.
 await poll(async()=>{try{const current=await cache(p);const observed=allowCallSupply?{...current.document,tasks:current.document.tasks.filter(t=>!t.dedupeKey?.startsWith('call-supply:'))}:current.document;return !current.dirty&&isDeepStrictEqual(observed,expected)}catch{return false}});
 await saved(p);
}
function calling(name,phone='07700900123'){const s=core.newState();core.createLead(s,{crmClearance:'cleared',crmCheckedAt:core.today(),company:name,contact:'Fictional CFO',title:'CFO',mobile:phone,email:'fictional@salesos.example',readiness:1});return s}
async function recoveryDownload(p,button,file){const pending=p.waitForEvent('download');await p.getByRole('button',{name:button,exact:true}).click();const d=await pending;await d.saveAs(path.join(artifacts,file));return JSON.parse(fs.readFileSync(path.join(artifacts,file),'utf8'))}
(async()=>{try{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 const c1=await context(),a=await page(c1);await signin(a,'reliability-a');await restore(a,core.newState());await add(a,'Fictional Persistent Ltd');const original=await state(a);await a.reload();await saved(a);assert.deepEqual(await state(a),original);
 await nav(a,'Settings');await a.getByRole('button',{name:'Sign out of SalesOS',exact:true}).click();await a.getByRole('heading',{name:'Sign in to SalesOS',exact:true}).waitFor();await signin(a,'reliability-a');assert.deepEqual(await state(a),original);
 const duplicate=await page(c1);await duplicate.goto(origin);await duplicate.getByRole('heading',{name:'Workspace open in another tab',exact:true}).waitFor();await duplicate.close();await saved(a);
 await a.getByRole('button',{name:'Show navigation',exact:true}).focus();await a.keyboard.press('Shift+Tab');assert.equal(await a.evaluate(()=>Boolean(document.activeElement.closest('.sidebar'))),false,'closed navigation must not capture keyboard focus');
 console.log('PASS: local real Auth + Postgres save, refresh, sign-out/sign-in');
 const c2=await context(),b=await page(c2);await signin(b,'reliability-a');assert.deepEqual(await state(b),original);
 const c3=await context(),other=await page(c3);await signin(other,'reliability-b');await restore(other,core.newState());assert.equal((await state(other)).leads.length,0,'another account must not see account A');
 const accountA=(await cache(a)).userId;
 const isolation=await other.evaluate(async({api,id,key})=>{const authStorageKey=Object.keys(localStorage).find(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'));const session=JSON.parse(localStorage.getItem(authStorageKey));const r=await fetch(api+'/rest/v1/salesos_workspaces?select=revision&user_id=eq.'+id,{headers:{Authorization:'Bearer '+session.access_token,apikey:key}});return {status:r.status,rows:await r.json()}},{api,id:accountA,key:jwt('anon')});assert.equal(isolation.status,200);assert.deepEqual(isolation.rows,[]);
 console.log('PASS: independent browser contexts share account; second account isolated by REST/RLS');
 // Hold a form in B while A saves; B's stale save must conflict, never overwrite.
 const form=await openNew(b,'Fictional Competing Edit Ltd');await add(a,'Fictional Winning Edit Ltd');await form.getByRole('button',{name:'Save prospect',exact:true}).click();await b.getByRole('heading',{name:'Newer cloud changes found'}).waitFor();assert.ok((await state(b)).leads.some(l=>l.company==='Fictional Competing Edit Ltd'));
 const conflictLocal=await state(b),cloudWinner=await state(a);
 // If both browser stores fail, downloads remain usable and neither version is replaced.
 await b.evaluate(()=>{window.recoveryOriginalSetItem=Storage.prototype.setItem;window.recoveryOriginalDB=window.indexedDB;Storage.prototype.setItem=function(k,v){if(k.endsWith('.recovery'))throw new DOMException('Fictional full storage','QuotaExceededError');return window.recoveryOriginalSetItem.call(this,k,v)};Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){throw new DOMException('Fictional blocked database','SecurityError')}}})});
 const blockedRecovery=await recoveryDownload(b,'Back up my changes and load cloud version','blocked-conflict-recovery.json');
 await b.getByRole('alert').filter({hasText:'Could not store a browser recovery copy'}).waitFor();
 assert.deepEqual(blockedRecovery,conflictLocal);assert.deepEqual(await state(b),conflictLocal);assert.deepEqual(await state(a),cloudWinner);
 await b.evaluate(()=>{Storage.prototype.setItem=window.recoveryOriginalSetItem;Object.defineProperty(window,'indexedDB',{configurable:true,value:window.recoveryOriginalDB});delete window.recoveryOriginalSetItem;delete window.recoveryOriginalDB;
  // Fill actual localStorage to within 512 characters of its browser quota.
  let low=0,high=6*1024*1024;while(low+1<high){const n=Math.floor((low+high)/2);try{localStorage.setItem('fictional-quota-filler','x'.repeat(n));low=n}catch{high=n}}
  localStorage.setItem('fictional-quota-filler','x'.repeat(Math.max(0,low-512)));
 });
 const recovered=await recoveryDownload(b,'Back up my changes and load cloud version','conflict-recovery.json');assert.deepEqual(recovered,conflictLocal);await saved(b);assert.ok((await state(b)).leads.some(l=>l.company==='Fictional Winning Edit Ltd'));assert.ok(!(await state(b)).leads.some(l=>l.company==='Fictional Competing Edit Ltd'));
 const durableRecovery=await b.evaluate(async()=>{const key=Object.keys(localStorage).find(k=>k.startsWith('salesos.account.v1.')&&!k.endsWith('.recovery'));return new Promise((resolve,reject)=>{const request=indexedDB.open('salesos-recovery-v1',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result;const read=db.transaction('workspaces').objectStore('workspaces').get(key+'.recovery');read.onerror=()=>reject(read.error);read.onsuccess=()=>{db.close();resolve(read.result)}}})});
 assert.deepEqual(durableRecovery.document,conflictLocal);await b.evaluate(()=>localStorage.removeItem('fictional-quota-filler'));
 await a.reload();await saved(a);assert.ok(!(await state(a)).leads.some(l=>l.company==='Fictional Competing Edit Ltd'));
 console.log('PASS: competing edits pause; full localStorage falls back to committed IndexedDB recovery; both-store failure keeps local/cloud intact; JSON exports and cloud winner preserved');
 await require('./account_cache.cjs')({other,saved,state,cache,restore,nav,openNew,core,calling,recoveryDownload,signin,context,page});
 await c1.setOffline(true);const offline=await openNew(a,'Fictional Offline Ltd');await offline.getByRole('button',{name:'Save prospect',exact:true}).click();await a.getByRole('button',{name:'Offline · changes queued',exact:true}).waitFor();assert.equal((await cache(a)).dirty,true);await c1.setOffline(false);await saved(a);await a.reload();await saved(a);assert.ok((await state(a)).leads.some(l=>l.company==='Fictional Offline Ltd'));
 await c1.route(api+'/rest/v1/rpc/salesos_save_workspace',r=>r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Fictional service outage'})}));const failed=await openNew(a,'Fictional Failed Save Ltd');await failed.getByRole('button',{name:'Save prospect',exact:true}).click();await a.getByRole('button',{name:'Save pending',exact:true}).waitFor();assert.equal((await cache(a)).dirty,true);await c1.unroute(api+'/rest/v1/rpc/salesos_save_workspace');await nav(a,'Settings');await a.getByRole('button',{name:'Check connection',exact:true}).click();await saved(a);assert.ok((await state(a)).leads.some(l=>l.company==='Fictional Failed Save Ltd'));
 console.log('PASS: actual browser disconnection queues/retries; HTTP save failure visible and recoverable');
 // UI must keep the entered form when durable local storage fails.
 await a.evaluate(()=>{window.testOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('salesos.account.v1.'))throw Error('Fictional quota exceeded');return window.testOriginalSetItem.call(this,k,v)}});
 const quota=await openNew(a,'Fictional Quota Draft Ltd');await quota.getByRole('button',{name:'Save prospect',exact:true}).click();assert.equal(await quota.count(),1,'failed save must keep the entered form open');assert.equal(await quota.getByLabel('Company *',{exact:true}).inputValue(),'Fictional Quota Draft Ltd');assert.ok(!(await state(a)).leads.some(l=>l.company==='Fictional Quota Draft Ltd'));
 await a.evaluate(()=>{Storage.prototype.setItem=window.testOriginalSetItem;delete window.testOriginalSetItem});await quota.getByRole('button',{name:'Save prospect',exact:true}).click();await saved(a);
 // Contact and method drafts must survive the same failed durable write.
 await nav(a,'Prospects');await a.getByText('Fictional Quota Draft Ltd',{exact:true}).click();const drawer=a.getByRole('dialog',{name:'Prospect details'});await drawer.getByRole('button',{name:'contacts',exact:true}).click();
 const contactPanel=drawer.locator('.panel').filter({hasText:'Add contact'});await contactPanel.getByLabel('Name',{exact:true}).fill('Fictional Second CFO');await contactPanel.getByLabel('Mobile',{exact:true}).fill('07700900888');await drawer.getByLabel('Value',{exact:true}).fill('07700900999');
 await a.evaluate(()=>{window.testOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('salesos.account.v1.'))throw Error('Fictional quota exceeded');return window.testOriginalSetItem.call(this,k,v)}});
 await contactPanel.getByRole('button',{name:'Add contact',exact:true}).click();assert.equal(await contactPanel.getByLabel('Name',{exact:true}).inputValue(),'Fictional Second CFO');await drawer.getByRole('button',{name:'Save contact method',exact:true}).click();assert.equal(await drawer.getByLabel('Value',{exact:true}).inputValue(),'07700900999');assert.equal((await state(a)).leads.find(l=>l.company==='Fictional Quota Draft Ltd').contacts.length,1);
 await a.evaluate(()=>{Storage.prototype.setItem=window.testOriginalSetItem;delete window.testOriginalSetItem});await contactPanel.getByRole('button',{name:'Add contact',exact:true}).click();await drawer.getByRole('button',{name:'Save contact method',exact:true}).click();await drawer.getByRole('button',{name:'Close',exact:true}).click();await saved(a);assert.equal((await state(a)).leads.find(l=>l.company==='Fictional Quota Draft Ltd').contacts.length,2);
 console.log('PASS: quota failure preserves form and prevents false save');
 // Focus: copy does not complete outreach; no-answer is one click and generates cadence.
 await restore(a,calling('Fictional No Answer Ltd'));await a.getByRole('button',{name:'Copy number',exact:true}).click();assert.equal(await a.evaluate(()=>navigator.clipboard.readText()),'+447700900123');assert.equal(core.activityToday(await state(a)).calls,0);assert.equal(core.activityToday(await state(a)).tasks,0);
 await a.getByRole('button',{name:/^No answer/}).click();await saved(a);let s=await state(a);assert.equal(s.leads[0].readiness,1);assert.equal(s.activities.filter(x=>x.type==='Call').length,1);assert.equal(s.tasks.filter(t=>t.status==='pending').length,1);assert.equal(s.tasks.find(t=>t.status==='pending').type,'email');assert.equal(await a.getByRole('dialog').count(),0);
 await restore(a,calling('Fictional Connected Ltd'));await a.getByRole('button',{name:/Connected \/ Log/}).click();await a.getByRole('dialog').getByLabel('Call notes (optional)',{exact:true}).fill('Fictional buyer discussed an FX need');await a.getByRole('button',{name:/Save & Next/}).click();await saved(a);s=await state(a);assert.equal(s.leads[0].sequenceState,'paused');assert.equal(s.tasks.filter(t=>t.status==='pending'&&t.type==='deal').length,1);assert.equal(s.leads[0].readiness,1);
 await restore(a,calling('Fictional Hidden Readiness Ltd'));await a.getByRole('button',{name:/Connected \/ Log/}).click();await a.getByRole('button',{name:'Show Buyer Readiness & milestones',exact:true}).click();const stale=a.getByRole('dialog');await stale.locator('.panel.inset select').selectOption('5');await stale.getByLabel(/What evidence supports the change/).fill('Fictional old selection');await stale.locator('select').first().selectOption('no_answer');await a.getByRole('button',{name:/Save & Next/}).click();await saved(a);assert.equal((await state(a)).leads[0].readiness,1);assert.equal((await state(a)).readinessHistory.length,0);
 await restore(a,calling('Fictional Wrong Person Ltd'));await a.getByRole('button',{name:/^Wrong person/}).click();await a.getByRole('button',{name:/Save & Next/}).click();await saved(a);s=await state(a);assert.equal(s.leads[0].status,'Active');assert.equal(s.leads[0].contacts[0].roleStatus,'not_responsible');assert.equal(core.pending(s).filter(t=>t.type==='research').length,1);
 const bad=calling('Fictional Invalid Number Ltd');core.addMethod(bad,bad.leads[0],bad.leads[0].contacts[0],'phone','02079460001');await restore(a,bad);await a.getByRole('button',{name:/^Bad number/}).click();await saved(a);s=await state(a);assert.equal(s.leads[0].contacts[0].methods.find(m=>m.kind==='mobile').status,'invalid');assert.equal(core.pending(s).length,1);assert.equal(core.pending(s)[0].type,'call');await a.getByRole('button',{name:/^Bad number/}).click();await saved(a);s=await state(a);assert.equal(core.pending(s).filter(t=>t.type==='call').length,0);assert.equal(core.pending(s).filter(t=>t.type==='research').length,1);
 const promised=calling('Fictional Protected Promise Ltd');const promise=core.scheduleCallback(promised,promised.leads[0],core.addDays(core.today(),1),'10:30','Fictional future promise');
 await restore(a,promised);
 await a.locator('.os-pauses summary').waitFor();
 assert.equal(await a.getByRole('button',{name:/Connected \/ Log/}).count(),0,'no routine call before the promised callback');
 assert.equal((await state(a)).tasks.find(t=>t.id===promise.id).status,'pending');
 const person=promised.leads[0].contacts[0];
 const todayCall=core.addTask(promised,promised.leads[0],'call','Agreed preparation call',core.today(),{contactId:person.id,methodId:core.anyPhone(person).id,origin:'commitment',isCommitment:true});
 await restore(a,promised);
 await a.locator('.focus-card[data-task-id="'+todayCall.id+'"]').waitFor();
 await a.getByRole('button',{name:/Connected \/ Log/}).click();await a.getByRole('button',{name:/Save & Next/}).click();await saved(a);assert.equal((await state(a)).tasks.find(t=>t.id===promise.id).status,'pending');
 const email=core.newState();email.sequence=[{type:'email',title:'Fictional manual email',delay:0}];core.createLead(email,{crmClearance:'cleared',crmCheckedAt:core.today(),company:'Fictional Email Ltd',contact:'Test',email:'fictional@salesos.example'});await restore(a,email);await a.getByRole('button',{name:'Copy email',exact:true}).click();assert.equal(core.activityToday(await state(a)).tasks,0);await a.getByRole('button',{name:/I sent the email/}).click();await saved(a);assert.equal(core.activityToday(await state(a)).tasks,1);
 console.log('PASS: Focus copy/No Answer/Connected/Wrong Person/Invalid Number, protected promise, manual email confirmation');
 // Five fictional reserve entries must remain passive through active task outcomes.
 const reserve=calling('Fictional Active Supply Ltd');for(let i=0;i<5;i++)core.createLead(reserve,{company:'Fictional Reserve '+i,contact:'Test',mobile:'07700900200',leadPool:'reserve',opportunityScore:90-i,researchDate:core.today(),researchRationale:'Fictional evidence',crmClearance:i===0?'hold':'unknown',crmCheckedAt:core.today(),crmNote:'Fictional check',crmLastActivityAt:i===0?core.addCalendarMonths(core.today(),-4):''});
 await restore(a,reserve);await a.getByRole('button',{name:/^No answer/}).click();await saved(a);s=await state(a);assert.equal(s.leads.filter(l=>l.leadPool==='reserve').length,5);assert.ok(!s.tasks.some(t=>t.status==='pending'&&s.leads.find(l=>l.id===t.leadId)?.leadPool==='reserve'));assert.equal(s.settings.reserveAutoActivate,0);
 await nav(a,'Lead Reserve');assert.ok(await a.getByRole('button',{name:'Activate top 5',exact:true}).isDisabled());await nav(a,'Dupe Queue');const row=a.locator('tbody tr').filter({has:a.getByText('Fictional Reserve 0',{exact:true})});assert.match(await row.innerText(),/Review due/);await row.getByRole('button',{name:'Recheck CRM',exact:true}).click();let d=a.getByRole('dialog');await d.locator('textarea').fill('Fictional fresh ownership/activity check');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Save CRM review'}).click();await row.getByRole('button',{name:'Log reclaim request'}).click();d=a.getByRole('dialog');await d.locator('textarea').fill('Fictional request submitted #TEST');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Save submitted request'}).click();await saved(a);assert.equal((await state(a)).leads.find(l=>l.company==='Fictional Reserve 0').crmClearance,'hold');await row.getByRole('button',{name:'Record decision'}).click();d=a.getByRole('dialog');await d.locator('select').selectOption('approved');await d.locator('textarea').fill('Fictional manager approval #TEST');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Save decision'}).click();await saved(a);s=await state(a);const released=s.leads.find(l=>l.company==='Fictional Reserve 0');assert.equal(released.crmClearance,'cleared');assert.equal(released.leadPool,'reserve');assert.equal(released.opportunityScore,90);assert.equal(released.crmLastActivityAt,reserve.leads[1].crmLastActivityAt);assert.ok(!s.tasks.some(t=>t.leadId===released.id&&t.status==='pending'));
 console.log('PASS: five reserve entries passive, auto-off, unknown/hold activation blocked, dated reclaim and explicit approval');
 await nav(a,'Settings');const exported=await recoveryDownload(a,'Export full JSON backup','full-backup.json');assert.deepEqual(exported,await state(a));await restore(other,exported);assert.deepEqual(await state(other),JSON.parse(JSON.stringify(core.normalize(exported))));
 console.log('PASS: full JSON export and restore into a separate fictional account');
 await require('./intelligence.cjs')({a,b,other,saved,state,restore,nav,core,artifacts,openNew,add,recoveryDownload});
 await require('./focus_workflow.cjs')({a,b,other,saved,state,restore,nav,core,artifacts});
 await require('./salesforce_lead_urls.cjs')({a,saved,state,restore,nav,core,artifacts});
 await require('./salesforce_contacts.cjs')({a,b,other,saved,state,restore,nav,core,artifacts,signin,recoveryDownload});
 await require('./research_feedback.cjs')({a,b,saved,state,restore,nav,core,artifacts,recoveryDownload});
 await require('./industry_focus.cjs')({a,saved,state,restore,nav,core});
 await require('./best_leads.cjs')({a,saved,state,restore,nav,core});
 await require('./company_enrichment.cjs')({a,saved,state,restore,nav,core});
 await require('./call_preparation.cjs')({a,b,other,saved,state,restore,nav,core,artifacts,recoveryDownload,signin});
 await require('./work_queues.cjs')({a,b,other,saved,state,restore,nav,core,artifacts,recoveryDownload,signin});
 await require('./commercial_suitability.cjs')({a,b,saved,state,restore,nav,core,artifacts,recoveryDownload});
 await require('./call_labels.cjs')({a,b,saved,state,restore,nav,core,artifacts});
 await require('./conversation_history.cjs')({a,b,saved,state,restore,nav,core,artifacts});
 await require('./call_controls.cjs')({a,saved,state,restore,nav,core,artifacts});
 await require('./contact_rotation.cjs')({a,saved,state,restore,nav,core});
 await require('./cold_call.cjs')({a,other,saved,state,restore,nav,core,artifacts});
 await require('./pre_search.cjs')({a,saved,state,restore,nav,core});
 await require('./company_context.cjs')({a,saved,state,restore,nav,core});
 await require('./hmrc_first.cjs')({a,saved,state,restore,nav,core});
 await require('./search_budget.cjs')({a,saved,state,restore,nav,core});
 await require('./focus_contact_repair.cjs')({a,saved,state,restore,nav,core});
 await require('./opportunities.cjs')({a,saved,state,restore,nav,core});
 await require('./opportunity_map.cjs')({a,saved,state,restore,nav,core,artifacts});
 await require('./email_merge.cjs')({a,b,saved,state,restore,nav,core,artifacts,recoveryDownload});
 await require('./callback_retry.cjs')({a,saved,state,restore,nav,core});
 await require('./lusha_intake.cjs')({a,saved,state,restore,nav,core});
 await require('./active_call_supply.cjs')({a,saved,state,restore,nav,core});
 await require('./performance.cjs')({a,saved,state,restore,nav,core,artifacts});
 await restore(a,calling('Fictional Mobile Layout With A Long Company Name Ltd'));
 const timings=[];for(const width of [320,390,768,1440]){await a.setViewportSize({width,height:844});await nav(a,'Focus Mode');const overflow=await a.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth}));assert.ok(overflow.width<=overflow.viewport,`Focus overflows at ${width}: ${overflow.width}`);await a.screenshot({path:path.join(artifacts,'focus-'+width+'.png'),fullPage:true,animations:'disabled'});const start=Date.now();await nav(a,'Prospects');await a.getByRole('heading',{name:'Prospects',exact:true}).waitFor();timings.push(Date.now()-start);await nav(a,'Focus Mode')}
 assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: 320/390/768/1440px Focus layout; navigation samples ms '+timings.join(','));
 await c1.close();await c2.close();await c3.close();console.log('BROWSER RELIABILITY PASS');
}catch(e){if(browser){for(const c of browser.contexts()){for(const p of c.pages()){await p.screenshot({path:path.join(artifacts,'failure-'+c.pages().indexOf(p)+'-'+browser.contexts().indexOf(c)+'.png'),fullPage:true}).catch(()=>{})}}}console.error(e);process.exitCode=1}finally{await browser?.close()}})();
