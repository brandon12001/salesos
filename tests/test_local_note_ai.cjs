const assert=require('node:assert/strict'),os=require('node:os'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'salesos-local-note-'));

async function run(){
 cp.execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--target','es2022','--module','commonjs','--strict','--skipLibCheck','--outDir',dir,'--rootDir','src','src/lib/localNoteAI.ts'],{stdio:'inherit'});
 const {localAIStatus,reviewLocalNote}=require(path.join(dir,'lib/localNoteAI.js'));
 const note='Fictional buyer asked to compare €500k in February.';
 const evidence={kind:'pricing',quote:'asked to compare €500k in February',timing:'February',amount:'€500k'};
 const review=(text=note,controller=new AbortController())=>reviewLocalNote(text,controller.signal);
 assert.equal(await localAIStatus(),'unavailable');
 assert.equal(await review(),null);
 let created=0,destroyed=0,prompts=[],result=JSON.stringify(evidence),lastOptions;
 const fail=async()=>{throw Error('Mock failure')};
 function session(){
  created++;
  return {
   prompt:async(text,config)=>{prompts.push({text,config});return result},
   destroy:()=>{destroyed++}
  };
 }
 const ready=async options=>{lastOptions=options;return 'available'};
 const create=async options=>{
  assert.deepEqual(options.expectedInputs,[{type:'text',languages:['en']}]);
  assert.deepEqual(options.expectedOutputs,options.expectedInputs);
  assert.deepEqual(options.expectedInputs,lastOptions.expectedInputs);
  assert.deepEqual(options.expectedOutputs,lastOptions.expectedOutputs);
  assert.equal(options.initialPrompts[0].role,'system');
  assert(!options.initialPrompts[0].content.includes(note));
  assert(!options.signal.aborted);
  return session();
 };
 const model={create,availability:ready};
 const activation={isActive:true};
 global.window={LanguageModel:model,navigator:{userActivation:activation}};
 for(const status of ['unavailable','downloading','downloadable','unknown',null]){
  model.availability=async()=>status;
  assert.equal(await localAIStatus(),['downloading','downloadable'].includes(status)?status:'unavailable');
  assert.equal(await review(),null);
 }
 model.availability=fail;
 assert.equal(await localAIStatus(),'unavailable');
 assert.equal(await review(),null);
 model.availability=ready;
 assert.equal(await localAIStatus(),'available');
 activation.isActive=false;
 assert.equal(await review(),null);
 activation.isActive=true;
 model.availability=async()=>{activation.isActive=false;return 'available'};
 assert.equal(await review(),null);
 activation.isActive=true;
 model.availability=ready;
 const cancelled=new AbortController();cancelled.abort();
 assert.equal(await review(note,cancelled),null);
 for(const text of ['','  ',null,'x'.repeat(4001)])assert.equal(await review(text),null);
 assert.equal(created,0,'no automatic session or download');
 assert.deepEqual(await review(),evidence);
 assert.equal(destroyed,1);
 assert.deepEqual(JSON.parse(prompts[0].text),{note});
 assert.equal(prompts[0].config.responseConstraint.additionalProperties,false);
 assert(prompts[0].config.signal instanceof AbortSignal);
 const stop={kind:'stop',quote:'Please stop calling'};
 result=JSON.stringify({...stop,timing:'',amount:''});
 assert.deepEqual(await review('Please stop calling.'),stop);
 assert.equal(created,2,'no shared sessions');
 assert.equal(destroyed,2);

 for(const invalid of ['','null','[]','{}','not JSON',JSON.stringify({...evidence,kind:'none'}),
  ...[{kind:'approved'},{kind:'__proto__'},{quote:'compare £500k'},{quote:'x'},{quote:null},
   {timing:'Feb'},{timing:'March'},{amount:'€500'},{amount:500},{amount:'February'},{send:true}]
   .map(change=>JSON.stringify({...evidence,...change}))]){
  result=invalid;assert.equal(await review(),null,invalid);
 }
 result=JSON.stringify({...evidence,quote:'asked to compare',amount:'€500'});
 assert.equal(await review('Fictional buyer asked to compare €500,000 in February.'),null);
 result=JSON.stringify({...evidence,quote:'asked to compare',amount:'USD 800,000'});
 assert.equal((await review('Fictional buyer asked to compare USD 800,000 in February.')).amount,'USD 800,000');
 model.create=fail;
 assert.equal(await review(),null);
 model.create=async()=>({...session(),prompt:fail});
 assert.equal(await review(),null);
 assert.equal(destroyed,created);

 const deferred=()=>Promise.withResolvers();
 const available=deferred(),controller=new AbortController(),before=created;
 model.availability=()=>available.promise;
 const waiting=review(note,controller);controller.abort();available.resolve('available');
 assert.equal(await waiting,null);assert.equal(created,before);
 model.availability=ready;
 const opening=deferred(),release=deferred(),closing=new AbortController();
 model.create=()=>{opening.resolve();return release.promise};
 const pending=review(note,closing);await opening.promise;closing.abort();
 assert.equal(await pending,null);
 const count=prompts.length;
 release.resolve(session());await Promise.resolve();
 assert.equal(prompts.length,count,'cancelled session cannot receive a note');
 assert.equal(destroyed,created,'discard late sessions');
 const started=deferred(),cancelPrompt=new AbortController();
 model.create=async()=>({...session(),prompt:(_,opts)=>{started.resolve(opts.signal);return new Promise(()=>{})}});
 const active=review(note,cancelPrompt),local=await started.promise;cancelPrompt.abort();
 assert.equal(await active,null);assert(local.aborted);assert.equal(destroyed,created);

 const schedule=global.setTimeout;
 try{
  global.setTimeout=(fn,ms)=>schedule(fn,Math.min(ms,5));
  assert.equal(await review(),null,'bound even a stuck browser prompt');
  assert.equal(destroyed,created);
  model.availability=()=>new Promise(()=>{});
  assert.equal(await localAIStatus(),'unavailable');
 }finally{global.setTimeout=schedule}
 console.log('Local note AI passed · simulated browser only · activation, availability, exact quotes, isolation, timeout and cancellation');
}
run().finally(()=>{delete global.window;fs.rmSync(dir,{recursive:true,force:true})}).catch(error=>{console.error(error);process.exitCode=1});
