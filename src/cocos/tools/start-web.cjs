// Keep the PowerShell preview on Windows. macOS uses the existing native Creator Web preview command.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const project=path.resolve(__dirname,'..'),args=process.argv.slice(2);
function run(command,argv){
 const result=spawnSync(command,argv,{cwd:project,stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}
function newer(dir,stamp){
 return fs.readdirSync(dir,{withFileTypes:true}).some(item=>{
  const file=path.join(dir,item.name);
  return item.isDirectory()?newer(file,stamp):fs.statSync(file).mtimeMs>stamp;
 });
}
async function main(){
 if(process.platform==='win32')return run('pwsh',['-NoProfile','-File',path.join(project,'Run-Concept2D.ps1'),...args]);
 let port=7469,rebuild=false;
 while(args.length){
  const flag=args.shift().toLowerCase();
  if(flag==='-port'||flag==='--port')port=Number(args.shift());
  else if(flag==='-build'||flag==='--build')rebuild=true;
  else if(flag!=='-profile'||args.shift()!=='test')throw Error('Unknown preview option: '+flag);
 }
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');
 const target=path.join(project,'build/concept-2d'),index=path.join(target,'index.html');
 require('./game-data/generate.cjs').run();
 if(!rebuild&&fs.existsSync(index)){
  const stamp=fs.statSync(index).mtimeMs;
  rebuild=['assets','settings','build-templates'].some(dir=>newer(path.join(project,dir),stamp))||
   !fs.existsSync(path.join(target,'data-lab/launcher.js'));
  if(!rebuild)try{require('./build-profile.cjs').verifyBuild(target,'test');}catch{rebuild=true;}
 }else rebuild=true;
 if(rebuild)run(process.execPath,[path.join(__dirname,'taptap/build.cjs'),'--mode','preview','--output-name','concept-2d']);
 else await require('./web-test/embed.cjs').embed(target);
 console.log('Web 测试 http://127.0.0.1:'+port+'/?view=2d&player=3d');
 run('python3',[path.join(__dirname,'serve-web.py'),'--port',String(port),'--directory',target]);
}
main().catch(err=>{console.error(err);process.exitCode=1;});
