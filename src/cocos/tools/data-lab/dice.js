import {diceRoles,dieFinish} from './palette.mjs?v=__REVISION__';

// A throw is immutable. Drawing, skipping and resizing only affect presentation.
export function dice(die,skipButton,onReveal,legend=false){
 const roles=diceRoles(legend);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let engine,frame,serial=0,faces=[],dice=[],rolling=false,chosen=0;
 function status(active){
  rolling=active;
  skipButton.hidden=!active;
  die.disabled=!active;
  die.setAttribute('aria-label',active?'跳过动画':'已掷出 '+faces.join('、')+' 点');
  die.classList.toggle('rolling',active);
 }
 function draw(elapsed,final){
  const {TreasureD20:d20,D20Motion:motion}=engine;
  const pair=faces.length>1,limit=pair?motion.pair:motion.single;
  for(const [i,canvas] of dice.entries()){
   const side=i===faces.length-1?-1:1;
   const pose=final||elapsed>=limit?d20.still(faces[i]):d20.throwState(faces[i],elapsed,side,motion.pose(elapsed,limit,side));
   const finish=dieFinish(roles[i]);
   if(canvas.parentElement.dataset.finish!==finish)canvas.parentElement.dataset.finish=finish;
   d20.draw(canvas,pose,finish);
   if(final)canvas.dataset.settled=d20.front(pose.q);
   if(!pair)continue;
   const p=motion.compare(elapsed,chosen===i),layer=canvas.parentElement;
   layer.style.opacity=p.opacity;
   if(faces.length===3){
    const shift=(i-1)*29*p.offset,rise=(i===1?-14:8)*p.offset-p.lift*.27;
    layer.style.transform='translate('+shift+'%,'+rise+'%) scale('+p.scale*(.62+.38*p.move)+')';
   }else{
    layer.style.transform='translate('+(-side*23*p.offset)+'%,'+(-p.lift*.33)+'%) scale('+p.scale*(.85+.15*p.move)+')';
   }
   layer.style.setProperty('--glow',p.glow);
   layer.style.setProperty('--sweep',p.sweep);
   if(chosen===i)die.closest('.roll-report').style.setProperty('--flash',Math.sin(p.choice*Math.PI));
  }
 }
 function fallback(error){
  die.textContent=Math.max(...faces)+' 点';
  dice=[];
  console.warn('掷骰画面加载失败，已保留点数',error);
 }
 function finish(){
  cancelAnimationFrame(frame);
  if(!engine)return;
  try{draw(engine.D20Motion.pairSettled,true);}catch(error){fallback(error);}
  if(rolling){status(false);onReveal();}
 }
 async function play(scores,animate){
  cancelAnimationFrame(frame);
  const token=++serial;
  faces=scores;
  chosen=scores.indexOf(Math.max(...scores));
  die.replaceChildren();
  die.classList.toggle('pair',scores.length>1);
  dice=scores.map((_,i)=>{
   const layer=document.createElement('span'),canvas=document.createElement('canvas');
   layer.dataset.die=roles[i];
   canvas.style.setProperty('--die-filter','var(--die-'+roles[i]+')');
   layer.setAttribute('aria-hidden','true');
   layer.append(canvas);
   die.append(layer);
   return canvas;
  });
  status(true);
  let skip=!animate||reduced.matches;
  const stop=()=>{if(rolling){skip=true;finish();}};
  die.onclick=skipButton.onclick=stop;
  try{
   engine??=await import('./d20.mjs?v=__REVISION__');
  }catch(error){
   if(token!==serial)return;
   fallback(error);status(false);onReveal();return;
  }
  if(token!==serial)return;
  if(skip)return finish();
  const motion=engine.D20Motion,end=faces.length>1?motion.pairSettled:motion.single;
  let last=performance.now(),elapsed=0;
  function tick(now){
   if(token!==serial||!rolling)return;
   // Preserve the side-by-side read and selection phases even on slow frames.
   elapsed+=Math.max(0,Math.min(100,now-last));
   last=now;
   if(elapsed>=end||reduced.matches)return finish();
   try{draw(elapsed,false);}catch(error){fallback(error);status(false);onReveal();return;}
   frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
 }
 function repaint(){if(!rolling&&dice.length&&die.clientWidth)finish();}
 const observer=new ResizeObserver(repaint);
 document.addEventListener('dicepalettechange',repaint);
 observer.observe(die);
 return {play,dispose(){serial++;cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('dicepalettechange',repaint);}};
}
