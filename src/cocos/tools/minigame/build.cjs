// Shared Creator export, version allocation and local verification for native minigames.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {project,root,versionParts,compareVersions}=require('./config.cjs');

function parseOptions(target){
 const keys=new Set(['mode','profile','editor','python','previous-version','editor-user-data',...target.values]);
 const flags=new Set(['check','help',...target.flags]);
 const args=process.argv.slice(2),options={mode:'test'};
 for(let i=0;i<args.length;i++){
  const key=args[i].startsWith('--')?args[i].slice(2):'';
  if(flags.has(key))options[key]=true;
  else if(keys.has(key)&&args[i+1]&&!args[i+1].startsWith('--'))options[key]=args[++i];
  else throw new Error('Unknown or incomplete argument: '+args[i]+'; use --help.');
 }
 if(options.mode==='dev'||options.profile==='dev')throw new Error('dev has been removed. Use --mode test for quick verification.');
 options.profile=options.profile||(['test','release'].includes(options.mode)?options.mode:'test');
 require('../build-profile.cjs').profileFor(options.profile);
 if(['test','release'].includes(options.mode)&&options.mode!==options.profile)throw new Error('Build mode and gameplay profile must agree.');
 return options;
}
module.exports=function buildGame(target){
 let options;
 try{
  options=parseOptions(target);
  if(options.help){console.log(target.help);return;}
  target.validateOptions(options);
 }catch(error){console.error(error.message);process.exitCode=1;return;}
 const outRoot=path.join(root,'src/out',target.platform);
 const configScript=path.join(target.directory,'config.cjs');
 const resourceScript=path.join(target.directory,'prepare.py');
 const loadConfig=require(configScript).loadConfig;
const node=process.execPath,temp=path.join(project,'temp');
let locked=false,lockFd,logs,preparedProfile=false,environment={...process.env,npm_config_offline:'true'};
const lock=path.join(temp,'taptap-build.lock');
function acquire(){
 fs.mkdirSync(temp,{recursive:true});
 try{lockFd=fs.openSync(lock,'wx');}
 catch(error){
  if(error.code!=='EEXIST')throw error;
  const pid=Number(fs.readFileSync(lock,'utf8'));
  if(!Number.isSafeInteger(pid)||pid<=0)throw new Error('Inspect the existing build lock: '+lock);
  try{process.kill(pid,0);throw new Error('Another Creator export is running (PID '+pid+').');}
  catch(state){if(state.code!=='ESRCH')throw state;}
  fs.unlinkSync(lock);lockFd=fs.openSync(lock,'wx');
 }
 fs.writeFileSync(lockFd,String(process.pid));locked=true;
}
function release(){if(locked){fs.closeSync(lockFd);fs.unlinkSync(lock);locked=false;}}
function tool(name){return path.join(__dirname,'..',name);}
function probe(command,argv){const r=spawnSync(command,argv,{cwd:root,env:environment,encoding:'utf8',windowsHide:true});return r.status===0?r.stdout.trim():null;}
function pythonPath(){
 const candidates=options.python||process.env.MINIGAME_PYTHON||target.python?[options.python||process.env.MINIGAME_PYTHON||target.python]:[
  'python3','python',path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3'),
 ];
 for(const candidate of candidates){const executable=probe(candidate,['-c','import sys, PIL; print(sys.executable)']);if(executable)return executable;}
 throw new Error('Python 3 with Pillow is required. Pass --python <installed executable>; no dependencies are downloaded.');
}
function editorPath(){
 const explicit=options.editor||process.env.COCOS_CREATOR;
 const candidates=explicit?[explicit]:[
  process.platform==='darwin'?'/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator':undefined,
  process.platform==='win32'?'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\CocosCreator.exe':undefined,
 ].filter(Boolean);
 const editor=candidates.find(candidate=>fs.existsSync(candidate)&&fs.statSync(candidate).isFile());
 if(!editor)throw new Error('Cocos Creator 3.8.8 is required. Pass --editor <installed executable>.');
 return path.resolve(editor);
}
function snapshot(){
 const files={};
 function visit(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())visit(file);else if(entry.name.endsWith('.ts'))files[path.relative(root,file).split(path.sep).join('/')]=createHash('sha256').update(fs.readFileSync(file)).digest('hex');}}
 visit(path.join(project,'assets/scripts'));return files;
}
function save(file,value){fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');}
function run(label,command,argv,{cwd=root,stdout,stderr,accepted=[0]}={}){
 console.log(label);
 const log=stdout||path.join(logs,'steps.log'),errors=stderr||log;
 const out=fs.openSync(log,stdout?'w':'a'),err=errors===log?out:fs.openSync(errors,'w');
 if(!stdout)fs.writeSync(out,'\n'+label+'\n');
 return new Promise((resolve,reject)=>{
  const child=spawn(command,argv,{cwd,env:environment,stdio:['ignore',out,err],windowsHide:true});
  child.on('error',reject);
  child.on('close',code=>{
   fs.closeSync(out);if(err!==out)fs.closeSync(err);
   if(accepted===null||accepted.includes(code))resolve(code);
   else{console.error(fs.readFileSync(errors,'utf8').split(/\r?\n/).slice(-25).join('\n'));reject(new Error(label+' failed (exit '+code+'); '+errors));}
  });
 });
}
async function main(){
 require('../game-data/generate.cjs').run();
 const preview=options.mode==='preview',editor=editorPath(),python=pythonPath();
 for(const name of ['typescript/bin/tsc','tsx/cli'])require.resolve(name,{paths:[project]});
 target.preflight?.(preview);
 const oldVersion=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
 const parts=versionParts(oldVersion);if(!preview)parts[2]++;
 const next=parts.join('.'),candidate=loadConfig(next);
 if(!/^[A-Za-z][A-Za-z0-9_-]*$/.test(candidate.projectName))throw new Error('English projectName must use ASCII letters, digits, underscores or hyphens for package filenames.');
 target.checkIdentity?.(options,candidate);
 if(options['previous-version']&&compareVersions(next,options['previous-version'])<=0)throw new Error('Version must exceed --previous-version.');
 const validation=probe(node,[configScript,'--json','--mode',options.mode,'--profile',options.profile]);
 if(!validation)throw new Error('Build configuration validation failed.');
 const platformArgs=['--platform',target.platform];
 if(options.profile==='release'&&!probe(node,[tool('release-notes.cjs'),'--check-baseline',...platformArgs]))throw new Error('Published release baseline is unavailable.');
 const delivery=path.join(outRoot,next);
 if(!preview&&fs.existsSync(delivery))throw new Error('Version directory already exists: '+delivery);
 if(!preview)target.checkDelivery?.(next);
 const name=target.outputName(options,next);
 if(options.check){console.log(JSON.stringify({editor,python,platform:target.platform,mode:options.mode,profile:options.profile,nextVersion:next,output:preview?path.join(project,'build',name):path.join(delivery,candidate.projectName+'_'+next+'.zip'),uploads:false},null,2));return;}
 acquire();
 // Tests using the project's existing `python` command share the selected interpreter.
 const aliases=path.join(temp,'minigame-tools');fs.mkdirSync(aliases,{recursive:true});
 if(process.platform!=='win32'){const alias=path.join(aliases,'python');if(fs.readdirSync(aliases).includes('python'))fs.unlinkSync(alias);fs.symlinkSync(python,alias);}
 const pathKey=Object.keys(environment).find(key=>key.toLowerCase()==='path')||'PATH';
 environment[pathKey]=[aliases,path.dirname(python),environment[pathKey]||''].join(path.delimiter);
 logs=path.join(temp,target.platform+'-checks');fs.mkdirSync(logs,{recursive:true});
 await run('Check TypeScript',node,[require.resolve('typescript/bin/tsc',{paths:[project]}),'--noEmit'],{cwd:project,stdout:path.join(logs,'types.log')});
 await run('Check core TypeScript',node,[require.resolve('typescript/bin/tsc',{paths:[project]}),'-p','tsconfig.core.json','--noEmit'],{cwd:project,stdout:path.join(logs,'core.log')});
 const tests=fs.readdirSync(path.join(project,'tests')).filter(file=>file.endsWith('.test.ts')).sort().map(file=>path.join(project,'tests',file));
 await run('Run existing tests',node,[require.resolve('tsx/cli',{paths:[project]}),'--test',...tests],{cwd:project,stdout:path.join(logs,'tests.log')});
 const allocation=[configScript,'--prepare','--json','--mode',options.mode,'--profile',options.profile];
 if(!preview)allocation.push('--version','patch');
 if(options['previous-version'])allocation.push('--previous-version',options['previous-version']);
 if(JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version!==oldVersion)throw new Error('Version changed during checks; start again before allocating a package.');
 preparedProfile=true;
 const allocated=spawnSync(node,allocation,{cwd:root,env:environment,encoding:'utf8',windowsHide:true});
 if(allocated.status!==0)throw new Error(allocated.stderr||'Release configuration preparation failed.');
 const releaseInfo=JSON.parse(allocated.stdout);if(releaseInfo.version!==next)throw new Error('Version changed during preflight; inspect the allocated version.');
 if(!preview){
  fs.mkdirSync(outRoot,{recursive:true});fs.mkdirSync(delivery,{recursive:false});const previousLogs=logs;logs=path.join(delivery,'logs');fs.mkdirSync(logs);
  for(const file of ['types.log','core.log','tests.log'])fs.copyFileSync(path.join(previousLogs,file),path.join(logs,file));
 }
 const state={platform:target.platform,version:next,mode:options.guest?'guest-test':options.mode,profile:options.profile,status:'building',startedAt:new Date().toISOString(),uploaded:false,platformVerified:false};
 const stateFile=path.join(logs,'build.json');save(stateFile,state);
 save(path.join(logs,'release.json'),releaseInfo);
 console.log('Version: '+next+'; output: '+(preview?path.join(project,'build',name):delivery));
 try{
  await run('Prepare navigation WASM',node,[tool('prepare-navigation-wasm.cjs'),'--prepare']);
  await run('Prepare resources',python,[resourceScript,'--platform',preview?'web-mobile':'wechatgame','--output-name',name,'--mode',options.mode,'--profile',options.profile,...target.resourceArgs(options)]);
  await run('Verify mesh caches',python,[tool('refresh-morph-build-cache.py'),'--project',project]);
  // Preparation can regenerate the route and texture registries. Freeze the
  // scripts Creator will actually compile after those writes have completed.
  const before=snapshot();save(path.join(logs,'source-before.json'),before);
  const notesDirectory=path.join(temp,'release-notes-'+name);
  if(options.profile==='release')await run('Prepare release update log',node,[tool('release-notes.cjs'),'--prepare','--version',next,'--output',notesDirectory,...platformArgs]);
  const creatorProject=target.createProject?target.createProject():project;
  const creatorOut=path.join(logs,'creator.log'),creatorErr=path.join(logs,'creator-error.log'),creatorArgs=['--project',creatorProject,'--build','configPath='+path.join(temp,'build-'+name+'.json')];
  if(options['editor-user-data'])creatorArgs.unshift('--user-data-dir='+path.resolve(options['editor-user-data']));
  for(let attempt=1;attempt<=2;attempt++){
   const code=await run('Export Cocos (attempt '+attempt+')',editor,creatorArgs,{stdout:creatorOut,stderr:creatorErr,accepted:null});
   const stdout=fs.readFileSync(creatorOut,'utf8'),all=stdout+fs.readFileSync(creatorErr,'utf8');
   if([0,36].includes(code)&&stdout.includes('build Task ('+name+') Finished')){
    if(/Script .* attached to .* is missing or invalid|Missing class:/.test(all))throw new Error('Cocos exported a missing script component; inspect '+creatorErr);
    break;
   }
   if(attempt===1&&/UNKNOWN: unknown error, open.*[\\/]settings[\\/]v2[\\/]packages[\\/]engine\.json/.test(all)){
    fs.copyFileSync(creatorOut,creatorOut+'.attempt1');fs.copyFileSync(creatorErr,creatorErr+'.attempt1');continue;
   }
   throw new Error('Creator did not finish this build; inspect '+creatorOut);
  }
  const build=path.join(creatorProject,'build',name);
  const {patchMinigameBuild,patchBuild}=require('../fix-webgl-mip.cjs');
  save(path.join(logs,'webgl-mip-fix.json'),preview?patchBuild(build,false):patchMinigameBuild(build));
  await run('Check compiled gameplay profile',node,[tool('build-profile.cjs'),'--verify-build',build,'--profile',options.profile]);
  if(options.profile==='release'){
   await run('Check release source snapshot',node,[tool('release-notes.cjs'),'--verify-source',notesDirectory,...platformArgs]);
   for(const file of ['RELEASE_NOTES.md','source-manifest.json','release-changes.json'])fs.copyFileSync(path.join(notesDirectory,file),path.join(target.notesOutsideProject?delivery:build,file));
  }
  if(!preview)require('../startup-posters.cjs').installStartupPosters(build,options.profile);
  await run('Check renderer/startup',node,[tool('render-policy.cjs'),'--build',build]);
  await run('Check exported WASM',node,[tool('prepare-navigation-wasm.cjs'),'--build',build]);
  const notices=path.join(project,'build-templates/web-desktop/THIRD_PARTY_NOTICES.txt');if(fs.existsSync(notices))fs.copyFileSync(notices,path.join(build,'THIRD_PARTY_NOTICES.txt'));
  if(preview){
   const index=path.join(build,'index.html');fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('<head>','<head><script>globalThis.__SINGULARITY_BUNDLE_PREVIEW__=true;</script>'));
   await run('Copy preview branding',node,[tool('copy-branding.cjs'),build,options.profile]);
   if(options.profile==='test')await run('Embed Web test tools',node,[tool('web-test/embed.cjs'),build]);
  }else{
   await run('Verify native ASTC textures',python,[tool('minigame/texture-audit.py'),build,'--platform',target.platform,'--report',path.join(logs,'native-textures.json')]);
   await target.package({run,node,python,build,name,delivery,outRoot,version:next,options,releaseInfo});
  }
  await run('Check final release configuration',node,[configScript,'--check','--mode',options.mode,'--profile',options.profile]);
  const after=snapshot();save(path.join(logs,'source-after.json'),after);
  const changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(file=>before[file]!==after[file]);
  if(changed.length)throw new Error('Source changed during export; do not deliver this build: '+changed.join(', '));
  state.status='complete';state.finishedAt=new Date().toISOString();state.sourceScripts=Object.keys(after).length;
  if(!preview){const settings=JSON.parse(fs.readFileSync(path.join(delivery,target.report),'utf8'));state.package=settings.packageFilename;state.sha256=settings.packageSha256;console.log('ZIP: '+state.package+'\nSize: '+(settings[target.zipSize]/1e6).toFixed(2)+' MB\nSHA-256: '+state.sha256);}
  else console.log('Preview: '+build);
  if(!preview)target.finish?.({delivery,version:next,options});
  save(stateFile,state);
 }catch(error){state.status='failed';state.error=error.message;save(stateFile,state);throw error;}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>{
 try{
  if(preparedProfile&&options.profile!=='test'){
   const restored=spawnSync(node,[configScript,'--prepare','--json','--mode','preview','--profile','test'],{cwd:root,env:environment,encoding:'utf8',windowsHide:true});
   if(restored.status!==0){console.error('Could not restore normal test gameplay configuration: '+restored.stderr);process.exitCode=1;}
  }
 }finally{try{if(locked&&!process.exitCode)target.cleanup?.();}finally{release();}}
});
};
