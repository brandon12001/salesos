const assert=require('node:assert/strict');
const core=require('../core.cjs');

// Exercise the real browser outbox and revision handling. Hold the first confirmation's
// cloud receipt so a test can never pass just because the test server was quick.
module.exports=async function handoff(page,url){
 const s=core.newState(),rows=[];
 s.meta.outlookEmail={version:1,bcc:'archive@fictional.example'};
 for(const name of ['First','Second','Third']){
  const company='Fictional '+name;
  s.leads.push(core.buildLead({company,contact:name+' Example',title:'CFO',email:name.toLowerCase()+'@fictional.example',crmClearance:'cleared',crmCheckedAt:core.today()}));
  rows.push({rank:rows.length+1,company,subject:'Purchases in Italy',body:'Would you be open to a chat in January?',fact:'Imports from Italy',source:'Fictional'});
 }
 s.meta.emailMode={version:1,rows,followUpDate:'2027-01-04'};
 let remote={revision:1,payload:s,updated_at:new Date().toISOString()},release;
 const paused=new Promise(resolve=>{release=resolve});
 await page.route('**/src/lib/cloud.ts*',route=>route.fulfill({contentType:'application/javascript',body:`
  export const cloudUrl=location.origin,cloudKey='fictional';
  export const cloud={from(table){
    if(table!=='salesos_daily_research')throw Error('Unexpected table: '+table);
    return {
      select(){return this},eq(){return this},order(){return this},
      async range(){return {data:[],error:null}}
    };
  },auth:{
    onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
    getSession:async()=>({data:{session:{user:{id:'example'},access_token:'fictional'}}})
  }};
  export function cloudUser(){} export function pushSnapshot(){} export function pullSnapshot(){}
 `}));
 await page.route('**/rest/v1/**',async route=>{
  const request=route.request();
  if(request.method()==='GET')return route.fulfill({json:[remote]});
  const {document,expected_revision}=request.postDataJSON();
  if(expected_revision!==remote.revision)return route.fulfill({status:409,json:{code:'40001'}});
  if(document.meta.emailMode.rows[0].sentAt&&!document.meta.emailMode.rows[1].opened)await paused;
  remote={revision:remote.revision+1,payload:document,updated_at:new Date().toISOString()};
  await route.fulfill({json:{revision:remote.revision,updated_at:remote.updated_at}});
 });
 const button=name=>page.getByRole('button',{name,exact:true});
 const link=page.getByRole('link',{name:'Open in Outlook'}),confirm=button('Confirm sent & next');
 const cached=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('salesos.account.v1.example')));
 try{
  await page.goto(url);
  await page.evaluate(()=>document.addEventListener('click',event=>{
   if(event.target.closest('a[href^="mailto:"]'))event.preventDefault();
  }));
  await button('Show navigation').click();await button('Email Mode').click();
  await link.click();await button('Saved to cloud').waitFor();
  const receipt=page.waitForRequest('**/rest/v1/rpc/salesos_save_workspace');
  await confirm.click();await receipt;
  assert.ok(await link.isVisible(),'Next draft must be clickable before the confirmation sync finishes');
  assert.match(await link.getAttribute('href'),/^mailto:second@fictional.example/);
  assert.equal(remote.payload.meta.emailMode.rows[0].sentAt,undefined);
  assert.ok((await cached()).document.meta.emailMode.rows[0].sentAt);
  await link.click();
  const local=await cached();
  assert.ok(local.dirty);
  assert.equal(local.document.meta.emailMode.rows[1].opened.to,'second@fictional.example');
  assert.equal(local.document.activities.filter(a=>a.emailRecipient).length,1);
  assert.ok(await confirm.isDisabled());
  await button('Ready (1)').click();
  assert.equal(await link.count(),0,'The handoff must not unlock a third draft');
  release();await button('Saved to cloud').waitFor();
  assert.ok(remote.payload.meta.emailMode.rows[0].sentAt);
  assert.equal(remote.payload.meta.emailMode.rows[1].opened.to,'second@fictional.example');
  await link.waitFor();
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await link.waitFor({state:'hidden'});
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await button('Saved to cloud').waitFor();
  assert.equal(remote.payload.activities.filter(a=>a.emailRecipient).length,1);
 }finally{release()}
};
