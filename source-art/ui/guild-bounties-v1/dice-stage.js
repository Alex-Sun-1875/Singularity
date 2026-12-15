// Displays the committed faces only. RNG, rewards and extra rolls belong to the caller.
const DiceStage=(()=>{
 const loadArt=src=>{const im=new Image();im.src=src;return im};
 const field=loadArt('../treasure-v2/assets/winches.webp');
 const veil=loadArt('../../../src/cocos/assets/resources/ui/treasure-v2/veil.png');
 const button=loadArt('../../../src/cocos/assets/resources/ui/quiet-bronze/rpg-button-gold-v3.png');
 const icons={
  ring:loadArt('lucky-ring.png'),
  sword:loadArt('../../../src/cocos/assets/resources/equipment/v3/runtime-icons/art_sword_3.png'),
  legend:loadArt('../../../src/cocos/assets/resources/equipment/v3/runtime-icons/art_sword_4.png'),
  1:loadArt('../../../src/cocos/assets/resources/equipment/gem-jewels-v1/tier-1.png'),
  2:loadArt('../../../src/cocos/assets/resources/equipment/gem-jewels-v1/tier-2.png'),
  3:loadArt('../../../src/cocos/assets/resources/equipment/gem-jewels-v1/tier-3.png'),
  4:loadArt('../../../src/cocos/assets/resources/equipment/gem-jewels-v1/tier-4.png'),
  5:loadArt('../../../src/cocos/assets/resources/equipment/gem-jewels-v1/tier-5.png')
 };
 const loaded=Promise.all([...Object.values(icons).map(i=>i.decode()),field.decode(),veil.decode(),button.decode(),document.fonts.load('16px Rpg')]);
 const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>{const f=clamp(x);return f*f*(3-2*f)};
 const cx=422,cy=181,pi=Math.PI,gold='#f5d596',ivory='#fff0cf',M=D20Motion;
 const kept=faces=>Math.max(...faces);
 const node=(tag,parent,cls)=>{const n=document.createElement(tag);n.className=cls;parent.append(n);return n};
 function bind(opts){
  const {faces,action,done,start='掷骰',prize,label='',ring=false}=opts;
  const top=kept(faces),winner=faces.indexOf(top),pair=faces.length===2;
  const lucky=ring&&pair,heading=lucky?'幸运之戒 · 好事成双':label;
  const duration=pair?M.pairSettled:M.settled;
  const screen=document.querySelector('#screen'),root=node('section',screen,'cast');
  const layer=node('canvas',root,'stage-canvas'),g=layer.getContext('2d');
  layer.width=1688;layer.height=780;
  const buffers=faces.map(()=>node('canvas',root,'stage-buffer'));
  const hit=node('button',root,'cast-action');
  const paper=document.querySelector('#panel');paper.inert=true;paper.style.visibility='hidden';
  let state='',frame=0,stopped=false;
  const type=(s,x,y,sz,col=ivory,opacity=1,spacing=0)=>{
   if(opacity<=0)return;
   g.save();g.globalAlpha*=clamp(opacity);g.fillStyle=col;g.font=sz+'px Rpg,serif';g.textAlign='center';g.textBaseline='middle';
   if(col!=='#2a180b'){g.shadowColor='#060509';g.shadowBlur=6;g.shadowOffsetY=2;}
   if(spacing)g.letterSpacing=spacing+'px';
   g.fillText(s,x+spacing*.5,y);g.restore();
  };
  function haze(x,y,r,color,amount=1){
   if(amount<=0)return;
   g.save();g.globalAlpha*=clamp(amount);
   const c=g.createRadialGradient(x,y,0,x,y,r);
   c.addColorStop(0,color);c.addColorStop(1,color.slice(0,7)+'00');
   g.fillStyle=c;g.fillRect(x-r,y-r,2*r,2*r);g.restore();
  }
  function star(x,y,r,tint,aspect=1){
   g.save();g.translate(x,y);g.scale(r*aspect,r);g.fillStyle=tint;
   g.beginPath();g.moveTo(0,-1);g.quadraticCurveTo(.1,-.1,1,0);g.quadraticCurveTo(.1,.1,0,1);
   g.quadraticCurveTo(-.1,.1,-1,0);g.quadraticCurveTo(-.1,-.1,0,-1);g.fill();g.restore();
  }
  // Mirrored, tapered brass engraving. Keep the inside of the title clear.
  function wings(y,gap){
   for(const d of [-1,1]){
    g.save();g.translate(cx+d*gap,y);g.scale(d,1);
    const grad=g.createLinearGradient(0,0,157,0);
    grad.addColorStop(0,'#eac381');grad.addColorStop(.21,'#ba884c');grad.addColorStop(1,'#a3733600');
    g.strokeStyle=grad;g.lineWidth=.85;
    g.beginPath();g.moveTo(0,0);g.lineTo(9,-4);g.lineTo(19,0);g.lineTo(9,4);g.closePath();
    g.moveTo(15,0);g.lineTo(157,0);
    for(const k of [1,-1]){
     g.moveTo(9,4*k);g.bezierCurveTo(20,k*10,32,k*2,54,0);
     g.moveTo(17,3*k);g.bezierCurveTo(20,5*k,29,2*k,32,k*.7);
     g.moveTo(69,0);g.lineTo(78,2*k);g.lineTo(87,0);
    }
    g.stroke();star(9,0,2.5,'#fff1be',1.8);star(62,0,2.5,'#bd9055');star(93,0,1.5,'#a58153');
    g.restore();
   }
  }
  // The engraved bezel belongs to the equipped item only.
  function crest(time){
   const y=36,glint=Math.sin(pi*clamp((time-M.pair-M.read)/M.select));
   wings(y,28);
   g.save();g.translate(cx,y);
   haze(0,0,44,'#ffac49',.2+.12*glint);
   const brass=g.createLinearGradient(-20,-23,17,25);
   ['#a7672a','#ffe0a0','#976134','#f3ce83','#815126'].forEach((col,i)=>brass.addColorStop(i/4,col));
   g.fillStyle='#19151a';g.strokeStyle=brass;g.lineWidth=1.05;
   g.beginPath();g.arc(0,0,26.4,0,pi*2);g.fill();g.stroke();
   g.lineWidth=.55;
   for(let i=0;i<4;i++){
    g.beginPath();g.arc(0,0,24,.09,pi/2-.09);g.stroke();
    star(0,-26.6,3.4,'#ffe8b7',.85);g.rotate(pi/2);
   }
   haze(0,-3,24,'#d49338',.25);
   g.drawImage(icons.ring,-23.5,-24,47,47);
   if(glint>0){
    const x=winner?6:-6;
    haze(x,-17,12,winner?'#aae0ff':'#ffbf4b',glint*.84);
    star(x,-18,5.5*glint,'#fff5d2');
   }
   g.restore();
  }
  // Use the front edges of the settled D20 as the mask for the moving reflection.
  function glintFace(t){
   if(t<=0||t>=1)return;
   g.save();g.beginPath();
   for(let i=0;i<6;i++)g.lineTo(74*Math.sin(i*pi/3),-74*Math.cos(i*pi/3));
   g.closePath();g.clip();g.rotate(.42);
   const x=224*t-112;
   const shine=g.createLinearGradient(x-32,0,x+32,0);
   shine.addColorStop(0,'#fffbde00');shine.addColorStop(.46,'#fffbe363');shine.addColorStop(.6,'#fffdea2b');shine.addColorStop(1,'#fff6d700');
   g.fillStyle=shine;g.fillRect(x-32,-77,64,154);g.restore();
  }
  function backlight(i,p,x){
   const tint=i?'#7ac3ff':'#ffad32';
   g.save();g.globalAlpha=p.glow;g.translate(x,cy-p.lift);g.scale(1.18,.94);
   const glow=g.createRadialGradient(0,0,32,0,0,148);
   glow.addColorStop(0,tint+'ce');glow.addColorStop(.27,tint+'77');
   glow.addColorStop(.63,tint+'23');glow.addColorStop(1,tint+'00');
   g.fillStyle=glow;g.fillRect(-148,-148,296,296);
   g.restore();
  }
  function selection(i,p,time,x){
   const light=i?'#e4f5ff':'#ffedab',tint=i?'#8dcaff':'#ffbc54';
   // Uneven sparks on the edges drift upwards. Leave the numeral clear.
   g.save();g.translate(x,cy-p.lift);
   for(let k=0;k<28;k++){
    const seed=(k*47%29)/29,life=clamp((time-M.pair-M.read-seed*380)/880);
    if(!life||life===1)continue;
    const a=Math.sin(pi*life),side=k%2?1:-1;
    const dx=side*(46+(k*13%39)+28*life),dy=70-(k*43%110)-52*life;
    g.globalAlpha=a*p.glow;star(dx,dy,k%5?1.45:3.5,light);
   }
   for(const [dx,dy,r] of [[-65,-37,5.8],[65,37,4.3],[68,-39,2.6],[-78,11,2.3]]){
    const a=p.glow*(.8+.2*Math.cos(time*.014+dx));
    g.globalAlpha=a;haze(dx*p.scale,dy*p.scale,r*3.6,tint,.82);
    star(dx*p.scale,dy*p.scale,r,light,.85);
   }
   g.restore();
   // One small glint under the winning die follows it to the reward.
   g.save();g.translate(x,cy+88+7*(1-p.move));
   const span=60*ease(p.choice/.56)*(1-.26*p.move);
   g.globalAlpha=Math.min(1,p.glow*1.6);
   const line=g.createLinearGradient(-span,0,span,0);
   line.addColorStop(0,'#efbe6900');line.addColorStop(.5,'#ffe6a8');line.addColorStop(1,'#efbe6900');
   g.fillStyle=line;g.fillRect(-span,-.6,2*span,1.2);
   haze(0,0,13,'#ffb343',.65);star(0,0,7-2*p.move,'#fff0c5');
   g.restore();
  }
  function drawDie(i,time,ready){
   const side=i?-1:1,limit=pair?M.pair:M.single;
   const motion=M.pose(time,limit,side),p=pair?M.compare(time,i===winner):{opacity:1,scale:1,offset:0,glow:0,lift:0};
   if(p.opacity===0)return;
   const x=cx-side*M.spacing*p.offset,die=buffers[i];
   if(ready||time<limit||die.dataset.settled!==String(faces[i])){
    TreasureD20.draw(die,ready?TreasureD20.still(16):TreasureD20.throwState(faces[i],0,side,motion));
    die.dataset.settled=(!ready&&motion.tumble===1&&motion.focus===1)?String(faces[i]):'';
   }
   if(p.glow>0)backlight(i,p,x);
   g.save();g.translate(x,cy-p.lift);g.scale(p.scale,p.scale);g.globalAlpha=p.opacity;
   if(i)g.filter='grayscale(1) brightness(.94) contrast(1.15) sepia(.24) hue-rotate(166deg)';
   g.drawImage(die,-238,-170,476,304);
   if(p.glow>0){g.filter='none';glintFace(p.sweep)}
   g.restore();
   if(p.glow>0)selection(i,p,time,x);
  }
  function reward(time){
   const reveal=pair?M.reveal:160;
   if(prize&&time>=duration-reveal){
    const a=ease((time-duration+reveal)/reveal),icon=icons[prize.icon];
    g.save();g.globalAlpha=a;if(pair)g.translate(0,5*(1-a));g.font='16px Rpg,serif';
    const w=g.measureText(prize.award).width,span=w+(icon?42:0);
    if(icon)g.drawImage(icon,cx-span/2,275,35,35);
    const tone={grade2:'#91bbff',grade3:'#dfb1ff',grade4:'#fddd71',grade5:'#ff9283',orange:'#ffbb70',teal:'#9ce5cd'};
    type(prize.award,cx+(icon?21:0),292,16,tone[prize.color]||gold);
    g.restore();
   }
  }
  function paint(ms){
   if(stopped)return;
   const ready=ms<0,time=ready?0:Math.min(ms,duration),end=time>=duration;
   const key=ready?'ready':end?'settled':'rolling';
   if(state!==key){
    state=key;hit.classList.toggle('active',state==='rolling');
    hit.setAttribute('aria-label',ready?start:end?action:'跳过动画');
    layer.setAttribute('aria-label',heading+'，'+(ready?'等待投掷':end?faces.join(' / ')+'，采用 '+top:'投掷中'));
   }
   g.setTransform(2,0,0,2,0,0);
   g.drawImage(field,0,0,844,390);g.drawImage(veil,0,0,844,390);
   g.fillStyle='#09070f7a';g.fillRect(0,0,844,390);
   haze(cx,35,300,'#07070c',.89);haze(cx,371,270,'#070608',.81);
   haze(cx-132,cy,210,'#ba621f',.10);haze(cx+122,cy,220,'#2861a6',.09);
   if(lucky){
    crest(time);
    type(heading,cx,79,19,ivory,1,2);
   }else if(heading){
    wings(53,heading.length*10+12);
    type(heading,cx,53,19,gold,1,2);
   }
   for(let i=0;i<faces.length;i++)drawDie(i,time,ready);
   reward(time);
   if(ready||end){
    g.drawImage(button,332,320,180,36);
    type(ready?start:action,cx,337,15,'#2a180b',1,1.2);
   }
  }
  function stop(){
   cancelAnimationFrame(frame);stopped=true;root.remove();paper.inert=false;paper.style.visibility='';
  }
  function finish(){cancelAnimationFrame(frame);paint(duration)}
  function play(speed=1){
   if(stopped)return;
   cancelAnimationFrame(frame);
   if(!speed||matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}
   // A delayed frame must not skip straight from tumbling to one die at rest.
   const pick=M.pair+M.read;
   const checkpoints=pair?[M.pair,pick+M.select/2,pick+M.select+M.center/2]:[];
   let last,ms=0;
   function tick(now){
    if(stopped||!root.isConnected)return;
    const step=(now-(last??now))*speed;last=now;
    const next=ms+step;
    ms=step>100?(checkpoints.find(t=>ms<t&&t<next)??next):next;
    paint(ms);if(ms<duration)frame=requestAnimationFrame(tick);
   }
   frame=requestAnimationFrame(tick);
  }
  hit.onclick=e=>{
   e.stopPropagation();
   if(state==='rolling')finish();
   else if(state==='ready')play(opts.speed??1);
   else if(state==='settled'){stop();done()}
  };
  layer.onclick=()=>{if(state==='ready')play(opts.speed??1)};
  return {seek:paint,finish,play,stop,canvas:layer,duration,get rolling(){return state==='rolling'}};
 }
 return {bind,kept,loaded,icons};
})();
