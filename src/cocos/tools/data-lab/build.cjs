// The only integration point is a verified HTML test export. Nothing here is a Creator asset.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {build}=require('esbuild');
const {verifyBuild}=require('../build-profile.cjs');
const {run}=require('../game-data/generate.cjs');
const project=path.resolve(__dirname,'../..'),base=path.join(project,'assets/scripts/data');
const read=file=>fs.readFileSync(file,'utf8');
const webFiles=['index.html','style.css','main.js','gems.js','gems.css','ui.js','plans.js','catalog.js','plans.css','resources.js','resources.css','dice.js','palette.js','roll.js','roll.css','roll-models.js','batch.js','batch.css'];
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
    const catalog={ ${modules.map(f=>JSON.stringify(f)+':require('+JSON.stringify('../../assets/scripts/data/'+f)+')').join(',\n')}};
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
 // Use the game's timing/pose code and the existing Web D20 renderer, without a second random draw.
 const effect=read(path.join(project,'assets/resources/ui/treasure-v2/die-gold.effect'));
 const finish=effect.match(/vec3 brightSilver\([\s\S]*?(?=\nvec4 frag\(\))/)?.[0];
 if(!finish)throw Error('Missing D20 material colours');
 const dice=await build({
  define:{D20_FINISH_GLSL:JSON.stringify(finish)},
  stdin:{resolveDir:__dirname,contents:read(path.resolve(project,'../../source-art/ui/treasure-v2/d20.js'))+
    "\nexport {TreasureD20};export {D20Motion} from '../../assets/scripts/dice/runtime/D20Motion';"},
  target:'es2020',platform:'browser',format:'esm',bundle:true,write:false,minify:true
 });
 const symbols=read(path.join(__dirname,'materials.svg'));
 const digest=crypto.createHash('sha256').update(compiled.outputFiles[0].contents).update(dice.outputFiles[0].contents).update(symbols);
 for(const file of webFiles)digest.update(read(path.join(__dirname,file)));
 // The lab uses individual img elements. Export their crops from the same regions as UiSkin.
 const {GEM_ATLAS,gemRegions}=require('tsx/cjs/api').require('../../assets/scripts/gems/runtime/GemArtwork.ts',__filename);
 const sheet=fs.readFileSync(path.join(project,'assets/resources',GEM_ATLAS+'.png'));
 digest.update(sheet).update(JSON.stringify(gemRegions));
 const art=['equipment/v3/lucky-ring.png',
  ...['health','focus'].map(kind=>'equipment/supplies-v2/'+kind+'-bottle.png'),
  ...fs.readdirSync(path.join(project,'assets/resources/ui/combat-relief')).filter(f=>/^rpg-.*\.png$/.test(f)).map(f=>'ui/combat-relief/'+f),
  ...['sword','bow','staff','offhand','chest','feet','hands','head','necklace','ring'].map(kind=>'ui/quiet-bronze/rpg-equipment-'+kind+'.png'),
  ...['coin-v2','attribute-dexterity','attribute-strength','attribute-intellect','attribute-vitality','iron-v3',
   'stat-power-v3','stat-armor-v3','stat-criticalChance-v3','forge-stage-v7','forge-limit-v7','family-thu-v3','equipment-source-v5','forge-approved-room-v7'].map(name=>'ui/quiet-bronze/rpg-'+name+'.png'),
  ...['-bronze','-silver','','-dragon','-divine'].map(tier=>'ui/treasure-v2/chest'+tier+'-closed.png')]
  .map(file=>path.join(project,'assets/resources',file));
 for(const file of art)digest.update(fs.readFileSync(file));
 const hash=digest.digest('hex').slice(0,10);
 fs.mkdirSync(dest,{recursive:true});
 for(const file of art)fs.copyFileSync(file,path.join(dest,path.basename(file)));
 const {Resvg}=require('@resvg/resvg-js');
 const image='<image width="'+sheet.readUInt32BE(16)+'" height="'+sheet.readUInt32BE(20)+'" href="data:image/png;base64,'+sheet.toString('base64')+'"/>';
 for(const [id,{rect}] of Object.entries(gemRegions)){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+rect.join(' ')+'">'+image+'</svg>';
  fs.writeFileSync(path.join(dest,path.basename(id)+'.png'),new Resvg(svg).render().asPng());
 }
 // Existing preview processes may still serve .js as text/plain on Windows.
 for(const file of webFiles)fs.writeFileSync(path.join(dest,file.replace(/\.js$/,'.mjs')),read(path.join(__dirname,file)).replaceAll('__REVISION__',hash).replace('<!--resource-symbols-->',symbols));
 fs.writeFileSync(path.join(dest,'d20.mjs'),dice.outputFiles[0].contents);
 fs.writeFileSync(path.join(dest,'rules.mjs'),compiled.outputFiles[0].contents);
 console.log('Web 数据调试 '+hash+' · '+names.length+' 张源表 · '+modules.length+' 个模块');
}
async function embed(directory){
 const output=fs.realpathSync(directory),index=path.join(output,'index.html');
 if(!fs.existsSync(index)||fs.existsSync(path.join(output,'game.js'))||fs.existsSync(path.join(output,'game.json')))throw Error('Only HTML previews accept the data lab');
 verifyBuild(output,'test');
 const html=read(index);
 if(!html.includes('<body>'))throw Error('Missing Web preview body');
 const lab=path.join(output,'data-lab');
 await compile(lab);
 const script=fs.readFileSync(path.join(__dirname,'launcher.js'));
 fs.writeFileSync(path.join(lab,'launcher.js'),script);
 const version=crypto.createHash('sha256').update(script).digest('hex').slice(0,12);
 const launcher=`<script id="sf-web-data-lab" src="./data-lab/launcher.js?v=${version}"></script>`;
 // Make the menu bridge available before Cocos imports the entry scene.
 const patched=html.replace(/(?:\r?\n)?<script id="sf-web-data-lab" src="\.\/data-lab\/launcher\.js(?:\?v=[a-f0-9]+)?"><\/script>/g,'').replace('<body>',`<body>\n${launcher}`);
 if(patched!==html)fs.writeFileSync(index,patched);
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
