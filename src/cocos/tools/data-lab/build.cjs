// The only integration point is a verified HTML test export. Nothing here is a Creator asset.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {build}=require('esbuild');
const {verifyBuild}=require('../build-profile.cjs');
const {run}=require('../game-data/generate.cjs');
const project=path.resolve(__dirname,'../..'),base=path.join(project,'assets/scripts/data');
const read=file=>fs.readFileSync(file,'utf8');
const webFiles=['index.html','style.css','main.js'];
function list(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(item=>{
  const file=path.join(dir,item.name);
  return item.isDirectory()?list(file):[file];
 }).sort();
}
async function compile(dest){
 const tables=run();
 const modules=list(base).filter(f=>f.endsWith('.ts')).map(f=>path.relative(base,f).replaceAll('\\','/').slice(0,-3))
  .filter(f=>!f.startsWith('redemption/'));
 const names=Object.keys(tables);
 const compiled=await build({
  stdin:{resolveDir:__dirname,contents:`
    const calc=require('./calculators.js');
    const catalog={ 'campaign/StoryRevisions':{STORY_REVISIONS:require('../../assets/scripts/data/campaign/StoryRevisions.json')},${modules.map(f=>JSON.stringify(f)+':require('+JSON.stringify('../../assets/scripts/data/'+f)+')').join(',\n')}};
    module.exports={...calc,catalog,schema:require('../game-data/schema.json'),validate:require('../game-data/validate.cjs')};
  `},
  target:'es2020',platform:'browser',format:'iife',bundle:true,write:false,globalName:'rules',minify:true,
  // Each sandbox rebuilds derived indices from its own tables. No access to the game's module cache.
  banner:{js:'export const baseline='+JSON.stringify(tables)+';\nexport function createRules(tableValues){'},
  footer:{js:'return rules;}'},
  plugins:[{name:'preview-table-input',setup(plugin){
   plugin.onLoad({filter:/[/\\]tables[/\\]Balance\.ts$/},()=>({
    contents:names.map(n=>'export const '+n.toUpperCase()+'_ROWS=tableValues.'+n+';').join('\n')
   }));
  }}]
 });
 const digest=crypto.createHash('sha256').update(compiled.outputFiles[0].contents);
 for(const file of webFiles)digest.update(read(path.join(__dirname,file)));
 const hash=digest.digest('hex').slice(0,10);
 fs.mkdirSync(dest,{recursive:true});
 for(const file of webFiles)fs.writeFileSync(path.join(dest,file),read(path.join(__dirname,file)).replaceAll('__REVISION__',hash));
 fs.writeFileSync(path.join(dest,'rules.js'),compiled.outputFiles[0].contents);
 console.log('Web 数据调试 '+hash+' · '+names.length+' 张源表 · '+modules.length+' 个模块');
}
async function embed(directory){
 const output=fs.realpathSync(directory),index=path.join(output,'index.html');
 if(!fs.existsSync(index)||fs.existsSync(path.join(output,'game.js'))||fs.existsSync(path.join(output,'game.json')))throw Error('Only HTML previews accept the data lab');
 verifyBuild(output,'test');
 const html=read(index);
 if(!html.includes('</body>'))throw Error('Missing Web preview body');
 const lab=path.join(output,'data-lab');
 await compile(lab);
 fs.copyFileSync(path.join(__dirname,'launcher.js'),path.join(lab,'launcher.js'));
 if(!html.includes('id="sf-web-data-lab"'))fs.writeFileSync(index,html.replace('</body>','<script id="sf-web-data-lab" src="./data-lab/launcher.js"></script>\n</body>'));
}
async function main(){
 if(process.argv[2]==='--embed')return embed(process.argv[3]);
 const site=path.join(project,'temp','data-lab-site');
 await compile(site);
 if(process.argv[2]==='--serve'){
  const result=spawnSync(process.platform==='win32'?'python':'python3',[path.join(project,'tools/serve-web.py'),'--port','7470','--directory',site],{stdio:'inherit'});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;
 }
}
module.exports={compile,embed};
if(require.main===module)main().catch(err=>{console.error(err);process.exitCode=1});
