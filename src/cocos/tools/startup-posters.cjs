// The host paints before Cocos loads the profile and save modules. Give it
// only the display preference for this build, never access to a journey slot.
const fs=require('node:fs'),path=require('node:path');
const {profileFor}=require('./build-profile.cjs');
const posters=['white-stag','split-peaks','storm-estuary'];
function installStartupPosters(build,name){
 const profile=profileFor(name);
 const config={key:profile.storagePrefix+'sword-fire.startup-chapter',max:profile.name==='test'?3:2};
 const init='globalThis.__SINGULARITY_POSTER__ = '+JSON.stringify(config)+';';
 const entry=path.join(build,'game.js');
 if(fs.existsSync(entry)){
  const boot=fs.readFileSync(entry,'utf8').replace(/^globalThis\.__SINGULARITY_POSTER__ = .*;\r?\n/,'');
  fs.writeFileSync(entry,init+'\n'+boot);
 }else{
  const index=path.join(build,'index.html');
  const html=fs.readFileSync(index,'utf8').replace(/<script>globalThis\.__SINGULARITY_POSTER__ = [^<]+;<\/script>/g,'');
  if(!html.includes('<head>')||!html.includes('id="StartupPoster"'))throw Error('Missing Web startup poster');
  fs.writeFileSync(index,html.replace('<head>','<head><script>'+init+'</script>'));
 }
}
module.exports={posters,installStartupPosters};
