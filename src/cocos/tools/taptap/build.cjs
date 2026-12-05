#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path');
const {project,root}=require('../minigame/config.cjs');
const legacyPath=version=>path.join(root,'src/out',version);
require('../minigame/build.cjs')({
 platform:'taptap', directory:__dirname, report:'upload-settings.json', zipSize:'uploadZipBytes',
 values:['app-id','output-name'], flags:['guest'], python:process.env.TAPTAP_PYTHON,
 help:'npm run pack:taptap [-- --mode dev|test|release|audit|preview --guest --check]\nOutput: src/out/taptap/<version>/SwordAndFire_<version>.zip; src/out/<version> remains a compatible directory link.',
 validateOptions(options){
  if(!['dev','test','release','audit','preview'].includes(options.mode))throw new Error('Invalid --mode.');
  if(options.mode==='audit'&&options.profile!=='test'||options.mode==='preview'&&options.profile==='release')throw new Error('Audit uses test gameplay; Web preview cannot be release.');
  if(options.guest&&options.mode!=='test')throw new Error('--guest requires --mode test.');
  if(options.mode==='audit'&&options['app-id'])throw new Error('Audit builds cannot bind an AppID.');
  if(options['output-name']&&!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(options['output-name']))throw new Error('Invalid intermediate output name.');
 },
 checkIdentity(options,config){
  if(options['app-id']&&options['app-id']!==config.miniAppId)throw new Error('AppID must match release/taptap/project.json.');
 },
 preflight(preview){
  if(preview)return;
  for(const dependency of ['terser','@babel/core','@babel/preset-env','esprima'])
   require.resolve(dependency,{paths:[path.join(project,'extensions/taptap-minigame-tools/converter')]});
 },
 outputName(options){return options['output-name']||(options.mode==='preview'?'taptap-preview':'taptap');},
 resourceArgs(){return [];},
 checkDelivery(version){if(fs.lstatSync(legacyPath(version),{throwIfNoEntry:false}))throw new Error('Existing compatible output path: '+legacyPath(version));},
 async package({run,node,python,build,name,delivery,outRoot,version,options,releaseInfo}){
  const converted=path.join(project,'build',name+'-package');
  const conversion=[path.join(__dirname,'convert.cjs'),'--source',build,'--target',converted,'--version',version,'--profile',options.profile];
  if(options.mode==='audit')conversion.push('--audit-only');else conversion.push('--app-id',releaseInfo.miniAppId);
  if(options.mode==='test')conversion.push('--test-package');if(options.guest)conversion.push('--guest-test');
  await run('Run official TapTap conversion',node,conversion);
  await run('Check ZIP, identity, subpackages and sizes',python,[path.join(__dirname,'report.py'),converted,'--output',outRoot]);
  const sealed=JSON.parse(fs.readFileSync(path.join(delivery,'upload-settings.json'),'utf8'));
  await run('Verify textures in converted ZIP',python,[path.join(__dirname,'../minigame/texture-audit.py'),sealed.packageFilename,'--report',path.join(delivery,'checks/final-textures.json')]);
 },
 finish({version,delivery}){
  fs.symlinkSync(process.platform==='win32'?delivery:path.relative(path.dirname(legacyPath(version)),delivery),legacyPath(version),process.platform==='win32'?'junction':'dir');
 }
});
