const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {parseArgs}=require('node:util');
const {monitorBuilds}=require('./host-build.cjs');
const {plans:farmPlans,stressRespawnSeconds,farmCaseId}=require('./farm-plan.cjs');
const config=require('./cases.json');

const {values:options}=parseArgs({options:{
 help:{type:'boolean'},url:{type:'string',default:'http://127.0.0.1:7469/'},out:{type:'string'},
 serial:{type:'string',default:'emulator-5556'},profile:{type:'string',default:'regression'},
 before:{type:'string'},baseline:{type:'string'},'respawn-seconds':{type:'string'},'include-routine':{type:'boolean'},
}});
if(options.help){
 console.log('Android full suite --url URL --out DIRECTORY [--serial emulator-5556] [--profile regression|survey] [--respawn-seconds N] [--include-routine] [--before SUITE_REPORT | --baseline SUITE_REPORT]');
 process.exit(0);
}
if(!options.out||!['regression','survey'].includes(options.profile)||options.before&&options.baseline)throw Error('Use --out, profile regression or survey, and at most one reference');

const output=path.resolve(options.out),reportFile=path.join(output,'report.json');
const reference=options.before??options.baseline;
const respawnSeconds=stressRespawnSeconds(options['respawn-seconds']),includeRoutine=!!options['include-routine'];
const hunt={area:'H12',family:'BOW',control:'move'};
const huntArgs=['--area',hunt.area,'--family',hunt.family,'--control',hunt.control];
const stages=[
 {id:'h12-stress',script:'farm.cjs',profile:options.profile==='survey'?'stress-survey':'stress',
  cases:[farmCaseId({...hunt,respawnSeconds})],args:[...huntArgs,'--respawn-seconds',String(respawnSeconds)]},
 {id:'bosses',script:'run-isolated.cjs',profile:'bosses',cases:config.bossCases.map(c=>c.id)},
 {id:'encounters',script:'run-isolated.cjs',profile:options.profile,cases:config.cases.map(c=>c.id)},
 ...(includeRoutine?[{id:'h12-hunt',script:'farm.cjs',profile:'routine',cases:[farmCaseId(hunt)],args:huntArgs}]:[]),
];
const schema='android-performance-suite-v2';
if(reference){
 const prior=JSON.parse(fs.readFileSync(reference,'utf8'));
 if(prior.schema!==schema||prior.profile!==options.profile||prior.respawnSeconds!==respawnSeconds||prior.includeRoutine!==includeRoutine||
    (options.baseline&&prior.status!=='passed'))throw Error('Reference must match the Android suite profile, stress respawn interval and routine coverage');
 for(const stage of stages){
  const priorFile=path.join(path.dirname(path.resolve(reference)),stage.id,'report.json');
  if(!fs.existsSync(priorFile))throw Error(`Missing reference report for ${stage.id}`);
 }
}
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.mkdirSync(output);
const report={schema,profile:options.profile,serial:options.serial,url:options.url,respawnSeconds,includeRoutine,started:new Date().toISOString(),status:'running',groups:[],errors:[]};
const save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2));

function run(script,args){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[path.join(__dirname,script),...args],{stdio:'inherit'});
  child.once('error',reject);
  child.once('close',(code,signal)=>resolve({code,signal}));
 });
}

async function execute(){
 const host=monitorBuilds(path.resolve(__dirname,'../../temp'));
 try{
  save();
  for(const stage of stages){
   console.log(`Android suite: ${stage.id}`);
   const relativeFile=path.join(stage.id,'report.json'),dir=path.join(output,stage.id);
   const plan=stage.script==='farm.cjs'?farmPlans[stage.profile]:config.profiles[stage.profile];
   const group={id:stage.id,report:relativeFile,cases:stage.cases,seconds:plan.seconds,repeats:plan.repeats,status:'running'};
   report.groups.push(group);save();
   const args=['--backend','android','--profile',stage.profile,'--url',options.url,'--serial',options.serial,'--out',dir,...(stage.args??[])];
   if(reference)args.push(options.baseline&&stage.script!=='farm.cjs'?'--baseline':'--before',path.join(path.dirname(path.resolve(reference)),relativeFile));
   try{
    group.exit=await run(stage.script,args);
    const result=JSON.parse(fs.readFileSync(path.join(output,relativeFile),'utf8'));
    const samples=result.samples??[],build=Object.values(result.buildHashes??{}).sort();
    const expected=Array.from({length:plan.repeats},(_,round)=>stage.cases.map(id=>`${round}:${id}`)).flat().sort();
    group.coverageComplete=result.seconds===plan.seconds&&result.repeats===plan.repeats&&JSON.stringify(samples.map(s=>`${s.round}:${s.id}`).sort())===JSON.stringify(expected);
    group.summary=result.summary??{};
    group.peakPssMB=result.resources?.peakMB??null;
    group.errors=[...(result.errors??[])];
    if(!group.coverageComplete)group.errors.push('Missing or unexpected case windows');
    if(plan.stress){
     group.respawnEvents=samples.reduce((total,sample)=>total+(sample.events?.enemy_respawn??0),0);
     if(result.actualFixture?.respawnSeconds!==respawnSeconds)group.errors.push('Stress respawn interval differs from suite configuration');
    }
    if(!build.length||report.buildHashes&&JSON.stringify(build)!==JSON.stringify(report.buildHashes))group.errors.push('Missing or inconsistent Web build fingerprint');
    if(build.length)report.buildHashes??=build;
    group.status=result.status==='passed'&&group.exit.code===0&&!group.errors.length?'passed':'failed';
   }catch(error){group.status='failed';group.errors=[error.message];}
   if(group.status==='failed')report.errors.push(...(group.errors.length?group.errors:['Runner did not pass']).map(error=>`${stage.id}: ${error}`));
   save();
  }
 }finally{
  report.hostWorkload=host.stop();
  report.errors.push(...report.hostWorkload.errors);
  if(report.hostWorkload.writes.length)report.errors.push('Concurrent Creator build logs changed during the suite');
 }
}
execute().catch(error=>report.errors.push(error.message)).finally(()=>{
 report.status=report.groups.length===stages.length&&report.groups.every(group=>group.status==='passed')&&!report.errors.length?'passed':'failed';
 report.finished=new Date().toISOString();save();
 console.log(`${report.status}: ${reportFile}`);
 if(report.status!=='passed')process.exitCode=1;
});
