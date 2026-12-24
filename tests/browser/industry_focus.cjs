const assert=require('node:assert/strict');
module.exports=async function({a,saved,state,restore,nav,core}){
 function fixture(mode=2,promise=false){
  const s=core.newState();s.settings={...s.settings,intelligenceMode:mode,intelligenceWorkStart:0,intelligenceWorkEnd:1440,intelligenceWorkDays:127};
  const rec=core.createLead(s,{company:'Fictional Industry Recruiter Ltd',sector:'Technology Recruitment',contact:'Fictional Recruiter',title:'FD',mobile:'07700900121',email:'rec@example.invalid',crmClearance:'cleared',crmCheckedAt:core.today()});
  const mach=core.createLead(s,{company:'Fictional Industry Machines Ltd',sector:'Industrial Machinery',contact:'Fictional Engineer',title:'FD',mobile:'07700900122',email:'machine@example.invalid',crmClearance:'cleared',crmCheckedAt:core.today()});
  // This scenario needs an already-due promise, even when CI runs before 08:00.
  if(promise)core.scheduleCallback(s,mach,core.addDays(core.today(),-1),'08:00','Explicit fictional promised callback',mach.contacts[0].id);
  core.createLead(s,{company:'Fictional Reserve Recruiter Ltd',sector:'Executive Search',contact:'Reserve Fictional',title:'FD',mobile:'07700900123',leadPool:'reserve',researchDate:core.today(),researchRationale:'Verified fictional staffing',opportunityScore:91,crmClearance:'cleared',crmCheckedAt:core.today(),crmNote:'Manually checked'});
  core.createLead(s,{company:'Fictional Reserve Machinery Ltd',sector:'Machinery distribution',contact:'Reserve Fictional',title:'FD',mobile:'07700900124',leadPool:'reserve',researchDate:core.today(),researchRationale:'Verified fictional machinery',opportunityScore:90,crmClearance:'cleared',crmCheckedAt:core.today(),crmNote:'Manually checked'});
  return s;
 }
 await restore(a,fixture());
 await nav(a,'Focus Mode');
 assert.equal(await a.getByRole('switch',{name:'Industry Focus'}).isChecked(),false,'industry is opt-in');
 const initial=await state(a);
 await a.getByRole('switch',{name:'Industry Focus'}).check();await saved(a);
 await a.locator('.focus-card .focus-who').getByText('Fictional Industry Recruiter Ltd').waitFor();
 assert.deepEqual((await state(a)).tasks,initial.tasks,'selection does not rewrite outreach tasks');
 await a.getByLabel('Focus industry').selectOption('machinery');await saved(a);
 await a.locator('.focus-card .focus-who').getByText('Fictional Industry Machines Ltd').waitFor();
 await nav(a,'Lead Reserve');
 assert.equal(await a.getByLabel('Reserve industry filter').inputValue(),'machinery','reserve opens in Focus industry');
 assert.equal(await a.locator('tbody tr').filter({hasText:'Fictional Reserve Recruiter Ltd'}).count(),0,'other sectors hidden from filtered queue');
 await a.getByRole('button',{name:'Activate top 5',exact:true}).click();await saved(a);
 let s=await state(a);
 assert.equal(s.leads.find(l=>l.company==='Fictional Reserve Machinery Ltd').leadPool,'active');
 assert.equal(s.leads.find(l=>l.company==='Fictional Reserve Recruiter Ltd').leadPool,'reserve');
 await nav(a,'Focus Mode');
 await a.getByRole('switch',{name:'Industry Focus'}).uncheck();await saved(a);
 assert.equal((await state(a)).meta.industryFocus.enabled,false);
 await restore(a,fixture(1,true));await nav(a,'Focus Mode');
 await a.getByRole('switch',{name:'Industry Focus'}).check();await saved(a);
 await a.locator('.focus-card .focus-who').getByText('Fictional Industry Machines Ltd').waitFor();
 await a.getByText('Protected commitment outside today\'s focus').waitFor();
 const session=fixture();session.settings.coldCallMode=1;session.settings.kpiFirstMode=0;
 for(const [company,research,phone] of [
  ['Fictional Island Trips','Bespoke travel','07700900125'],
  ['Fictional Ski Tours','School and educational group travel','07700900126'],
  ['Fictional Seafood','Other / Needs Classification','07700900127'],
 ]){
  core.createLead(session,{company,standardisedIndustry:research,sector:company.endsWith('Seafood')?'Seafood importing':'Unknown',contact:'Example Buyer',title:'CFO',mobile:phone,crmClearance:'cleared',crmCheckedAt:core.today()});
 }
 await restore(a,session);await nav(a,'Focus Mode');
 const picker=a.getByLabel('Focus industry'),who=a.locator('.focus-who');
 assert.equal(await picker.inputValue(),'all');
 assert.match(await picker.locator('option[value=travel]').innerText(),/2 calls due/);
 await picker.selectOption('travel');await saved(a);
 await a.locator('.industry-pitch>summary').click();
 await a.getByText('When a customer books a trip, do you settle directly with any overseas suppliers?').waitFor();
 const first=await who.innerText();assert.match(first,/Fictional (Island Trips|Ski Tours)/);
 await a.getByRole('button',{name:'Next task',exact:true}).click();
 const second=await who.innerText();assert.match(second,/Fictional (Island Trips|Ski Tours)/);assert.notEqual(first,second);
 await a.getByRole('button',{name:'Previous task'}).click();assert.equal(await who.innerText(),first);
 await picker.selectOption('food-drink');await saved(a);
 await who.getByText('Fictional Seafood').waitFor();
 assert.ok(await a.getByRole('button',{name:'Previous task'}).isDisabled(),'previous sector history stays out of this calling session');
 await a.reload();await saved(a);
 assert.equal(await picker.inputValue(),'food-drink');await who.getByText('Fictional Seafood').waitFor();
 assert.equal(await a.getByRole('region',{name:'Company business summary'}).count(),1,'sector switches render one company summary');
 await a.getByRole('button',{name:/^No answer/}).click();await saved(a);
 await a.getByText('No calls due in Food & Drink',{exact:true}).waitFor();
 assert.equal((await state(a)).activities.filter(x=>x.type==='Call').length,1);
 await picker.selectOption('travel');await saved(a);await who.getByText(/Fictional (Island Trips|Ski Tours)/).waitFor();
 await nav(a,'Prospects');await a.getByLabel('Filter prospects by industry').selectOption('travel');
 assert.equal(await a.locator('tbody tr').filter({hasText:'Fictional Seafood'}).count(),0);
 assert.equal(await a.locator('tbody tr').filter({hasText:/Fictional (Island Trips|Ski Tours)/}).count(),2);
 const desktop=a.viewportSize();
 await a.setViewportSize({width:320,height:844});
 const largerType=await a.addStyleTag({content:'.filters select{font-size:18px}'});
 const fits=await a.getByLabel('Filter prospects by industry').evaluate(select=>{
  const box=select.getBoundingClientRect(),parent=select.parentElement.getBoundingClientRect();
  return box.right<=parent.right+1&&document.documentElement.scrollWidth<=innerWidth;
 });
 assert.ok(fits,'long industry options fit the mobile prospect list at larger text sizes');
 await largerType.evaluate(el=>el.remove());await a.setViewportSize(desktop);
 console.log('PASS: ready sectors, pitch prompts, scoped Next/Previous, exhausted sessions, protected promises, filtered activation, prospect lists and cloud persistence');
};
