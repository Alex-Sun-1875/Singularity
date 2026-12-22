#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path');
const {project,root}=require('../minigame/config.cjs');
const {resourceServer}=require('./resource-server.cjs');
const temp=path.join(project,'temp');
const workspace=path.join(temp,'wechat-creator');
const marker=path.join(workspace,'.singularity-wechat-build');
let ownsWorkspace=false;
function removeGenerated(file){
 const parent=fs.realpathSync(path.dirname(file)),scratch=fs.realpathSync(workspace);
 if(parent!==scratch&&!parent.startsWith(scratch+path.sep))throw new Error('Unexpected scratch path: '+file);
 const stat=fs.lstatSync(file,{throwIfNoEntry:false});
 if(!stat)return;
 if(stat.isSymbolicLink())fs.unlinkSync(file);
 else fs.rmSync(file,{recursive:stat.isDirectory(),force:true,maxRetries:3,retryDelay:300});
}
function syncInput(source,destination){
 const stat=fs.lstatSync(source),previous=fs.lstatSync(destination,{throwIfNoEntry:false});
 if(stat.isSymbolicLink())throw new Error('Unexpected link in Creator project inputs: '+source);
 if(previous&&(previous.isSymbolicLink()||previous.isDirectory()!==stat.isDirectory()))removeGenerated(destination);
 if(stat.isDirectory()){
  fs.mkdirSync(destination,{recursive:true});
  const names=new Set(fs.readdirSync(source));
  for(const old of fs.readdirSync(destination))if(!names.has(old))removeGenerated(path.join(destination,old));
  for(const name of names)syncInput(path.join(source,name),path.join(destination,name));
  return;
 }
 let input=fs.readFileSync(source);
 if(source===path.join(project,'settings/v2/packages/builder.json')){
  // Creator's per-platform preset takes priority over the CLI bundle flags.
  const settings=JSON.parse(input.toString('utf8'));
  settings.bundleConfig.custom.default.configs.miniGame.overwriteSettings.wechatgame={compressionType:'merge_dep',isRemote:true};
  // The two channels share source UUIDs. Restore each scenery preset's
  // original 4x4 settings only in the isolated WeChat Creator project.
  const {taptapScenery}=require('../../release/shared/texture-compression.json');
  const presets=settings.textureCompressConfig.userPreset;
  for(const [base,variant] of Object.entries(taptapScenery.presets))
   presets[variant].options.miniGame=presets[base].options.miniGame;
  input=Buffer.from(JSON.stringify(settings,null,2)+'\n');
 }
 if(fs.existsSync(destination)&&fs.statSync(destination).size===input.length&&input.equals(fs.readFileSync(destination)))return;
 fs.writeFileSync(destination,input);
}
function createWechatProject(){
 // Preserve native import/texture caches in this fixed-path private project.
 // Creator keys its compression entries by absolute path, mtime and options.
 if(!fs.existsSync(workspace)){
  fs.mkdirSync(workspace);
  fs.writeFileSync(marker,'Singularity WeChat Creator cache v1\n',{flag:'wx'});
 }
 if(fs.lstatSync(workspace).isSymbolicLink()||fs.realpathSync(path.dirname(workspace))!==fs.realpathSync(temp)||
    !fs.existsSync(marker)||fs.readFileSync(marker,'utf8')!=='Singularity WeChat Creator cache v1\n')
  throw new Error('Unrecognized WeChat cache directory: '+workspace);
 ownsWorkspace=true;
 for(const name of ['assets','settings','build-templates','package.json','tsconfig.json'])
  syncInput(path.join(project,name),path.join(workspace,name));
 // Seed only a newly initialized cache with the project's verified import data.
 for(const name of ['library','temp/asset-db']){
  const source=path.join(project,name),dest=path.join(workspace,name);
  if(!fs.existsSync(dest)&&fs.existsSync(source)){
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   fs.cpSync(source,dest,{recursive:true,preserveTimestamps:true,mode:fs.constants.COPYFILE_FICLONE});
  }
 }
 const modules=path.join(workspace,'node_modules'),installed=fs.realpathSync(path.join(project,'node_modules'));
 if(!fs.lstatSync(modules,{throwIfNoEntry:false}))fs.symlinkSync(installed,modules,process.platform==='win32'?'junction':'dir');
 if(fs.realpathSync(modules)!==installed)throw new Error('Unexpected dependencies in WeChat Creator cache');
 cleanupExport();
 return workspace;
}
function cleanupExport(){
 const built=path.join(workspace,'build/wechatgame');
 if(ownsWorkspace&&fs.existsSync(built))removeGenerated(built);
}
require('../minigame/build.cjs')({
 platform:'wechat', directory:__dirname, report:'report.json', zipSize:'deliveryZipBytes', notesOutsideProject:true,
 values:['app-id','resource-url'], flags:[], python:process.env.WECHAT_PYTHON,
 help:'npm run pack:wechat [-- --mode test|release --app-id wx... --resource-url <URL> --check]\nTest defaults to DevTools at http://127.0.0.1:8765/. For same-subnet device testing use e.g. http://192.168.1.10:8765/. Release requires a registered AppID and public HTTPS domain.',
 validateOptions(options){
  const identity=require('../../release/wechat/project.json');
  const appId=options['app-id']||process.env.WECHAT_APP_ID||identity.appId;
  options['app-id']=appId;
  const explicitServer=options['resource-url']||process.env.WECHAT_RESOURCE_URL||identity.resourceUrl;
  options['resource-url']=resourceServer(options.mode,explicitServer,appId).url;
 },
 outputName(){return 'wechatgame';},
 resourceArgs(options){
  const args=['--wechat-server',options['resource-url']];
  if(options['app-id'])args.push('--wechat-app-id',options['app-id']);
  return args;
 },
 createProject:createWechatProject, cleanup:cleanupExport,
 async package({run,python,build,delivery,version,options,releaseInfo}){
  const args=[path.join(__dirname,'report.py'),build,'--delivery',delivery,'--version',version,'--profile',options.profile,
   '--project-name',releaseInfo.projectName,'--resource-url',options['resource-url']];
  if(options['app-id'])args.push('--app-id',options['app-id']);
  await run('Prepare WeChat DevTools project and CDN resources',python,args);
 },
 finish({delivery,version,options}){
  if(options.profile!=='release')return;
  const folder=path.join(root,'docs/releases/wechat');
  fs.mkdirSync(folder,{recursive:true});
  fs.copyFileSync(path.join(delivery,'RELEASE_NOTES.md'),path.join(folder,version+'.md'),fs.constants.COPYFILE_EXCL);
 }
});
