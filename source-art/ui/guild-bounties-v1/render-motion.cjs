// Export deterministic review clips. Chrome draws the real 3D mesh at each time.
const artWork = require('../../../tools/art-work.cjs');
const artOutput = artWork.output(__dirname);
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {launch,link,portable}=require('./render.cjs');
async function render(){
 portable('dice-review');
 const fps=30,root=fs.mkdtempSync(path.join(os.tmpdir(),'ring-dice-'));
 const movie=path.resolve(artOutput,'dice-motion.mp4'),gif=path.resolve(artOutput,'dice-motion.gif');
 const browser=await launch();
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  page.on('pageerror',e=>{throw e});
  await page.goto(link.replace('preview.html','dice.html')+'?frame');
  await page.evaluate(()=>DiceStage.loaded);
  const file=i=>path.join(root,'f'+String(i).padStart(4,'0')+'.jpg');
  let index=0;
  const throws=[],choices=[];
  const readAt=await page.evaluate(()=>D20Motion.pair);
  for(const [scene,wear] of [['boss',true],['pursuit',true],['boss',false],['bounty',true],['chest',true]]){
   const duration=await page.evaluate(async([key,wear])=>{name=key;$('#ring').checked=wear;sample();show(false);await DiceStage.loaded;return stage.duration},[scene,wear]);
   const count=Math.ceil(fps*duration/1000);
   const save=async ms=>{
    const jpg=await page.evaluate(t=>{stage.seek(t);return stage.canvas.toDataURL('image/jpeg',.977).split(',')[1]},ms);
    fs.writeFileSync(file(index++),Buffer.from(jpg,'base64'));
   };
   const hold=n=>{const still=file(index-1);for(let k=1;k<n;k++)fs.linkSync(still,file(index++))};
   await save(-1);hold(25);
   throws.push(Math.round(1000*index/fps));
   // Normal-speed close review of each side winning, including the readable pause.
   if(wear&&(scene==='boss'||scene==='pursuit')){
    choices.push('between(n,'+(index+Math.floor((readAt-320)*fps/1000))+','+(index+count+fps)+')');
   }
   for(let n=0;n<=count;n++)await save(n*1000/fps);
   hold(54);
   console.log('Rendered',scene,wear,index);
  }
  const run=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{stdio:'inherit'});
  const taps=throws.map((_,i)=>'[s'+i+']').join('');
  const audio='[1:a]asplit='+throws.length+taps+';'+throws.map((ms,i)=>'[s'+i+']adelay='+ms+':all=1[t'+i+']').join(';')+';'+throws.map((_,i)=>'[t'+i+']').join('')+'amix=inputs='+throws.length+':normalize=0,apad=whole_dur='+index/fps+'[sound]';
  run('-framerate',String(fps),'-i',path.join(root,'f%04d.jpg'),'-i',path.resolve(__dirname,'../../../src/cocos/assets/resources/audio/dice.wav'),'-filter_complex',audio,'-map','0:v','-map','[sound]','-c:a','aac','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',movie);
  const palette='scale=844:390:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle';
  run('-i',movie,'-filter_complex',"select='"+choices.join('+')+"',setpts=N/FRAME_RATE/TB,"+palette,'-loop','0',path.resolve(artOutput,'dice-choice.gif'));
  run('-i',movie,'-filter_complex','fps=20,'+palette,'-loop','0',gif);
 }finally{await browser.close();fs.rmSync(root,{recursive:true,force:true})}
}
render().catch(e=>{console.error(e);process.exitCode=1});
