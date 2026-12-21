// Shared by Creator's Windows test preview and the cross-platform build.
const fs=require('node:fs'),path=require('node:path');
const {posters,installStartupPosters}=require('./startup-posters.cjs');
const {loadConfig}=require('./taptap-config.cjs');
const project=path.resolve(__dirname,'..'),output=path.resolve(process.argv[2]||'');
const buildRoot=fs.realpathSync(path.join(project,'build'))+path.sep;
if(!output.startsWith(buildRoot)||!fs.existsSync(output)||!fs.realpathSync(output).startsWith(buildRoot))throw new Error('Branding output must be an existing project Web build directory.');
const branding=loadConfig().branding;
const destination=path.join(output,'branding');fs.mkdirSync(destination,{recursive:true});
installStartupPosters(output,process.argv[3]||'test');
for(const name of posters){
 fs.copyFileSync(path.join(project,'build-templates/wechatgame',name+'.jpg'),path.join(destination,name+'.jpg'));
}
for(const [key,name]of [['favicon','favicon.png'],['webIcon','icon-192.png']]){
 const source=path.resolve(project,branding[key]);if(!source.startsWith(project+path.sep))throw new Error('Brand asset must remain inside the Cocos project.');
 fs.copyFileSync(source,path.join(destination,name));
}
console.log('Web game icons copied: '+destination);
