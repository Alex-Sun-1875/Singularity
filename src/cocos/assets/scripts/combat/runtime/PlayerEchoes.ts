import {Camera,Color,Material,Mesh,MeshRenderer,Node,Vec4,gfx,utils} from 'cc';
import type {GameState} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {actionReleaseAt} from '../../actors/runtime/PlayerActionPresentation';
import {combatSegmentInterval} from '../common/CombatActionTiming';
import {type EchoCount,echoInterval} from '../common/CombatEchoes';
import {WARRIOR_ULTIMATE,WARRIOR_ULTIMATE_CONTACT,WARRIOR_ULTIMATE_OUTER,WARRIOR_ULTIMATE_INNER,warriorUltimateContactRange,warriorUltimateWaveDelay} from '../common/WarriorUltimate';
import {WHIRLWIND,whirlwindPose} from '../common/WhirlwindSkill';
import {VfxAssets} from '../../shared/assets/VfxAssets';

type SwordPattern='basic'|'cross'|'spin'|'rush'|'assault';
type SwordBeat={actionId:string;beat:number;origin:Point;angle:number;strikeAt:number;released:boolean;waves:number;formation:EchoCount;pattern:SwordPattern;reduced:boolean;rushClearance?:number;takeoff?:Point;aim?:Point;impact?:Point;victim?:string;preferredVictim?:string};
type SwordActor={beat:SwordBeat;move:number;slot:number;hitAt?:number};
type Echo={node:Node;renderer:MeshRenderer;material:Material;uv:Vec4;start:number;opacity:number;bowRow?:number;sword?:SwordActor;nextSword?:SwordActor};
type Trace=Point&{id:string;emitted:number};
export type SwordEchoFrame={key:string;point:Point;angle:number;move:number;age:number;opacity:number};
const lifetime=.29;
const swordSize=2.82,sole=.19;
const rushReach=warriorUltimateContactRange(),rushScale=.78;
const rushSpeed=WARRIOR_ULTIMATE.travel.contactAdvance/WARRIOR_ULTIMATE_CONTACT.endAge;
// All three bodies share a moving line. A fixed stride survives missing or unbound waves.
const rushStride=1.65,rushFinishSpeed=2.45*rushSpeed;
const rushFade=Math.min(.065,rushStride/rushFinishSpeed);
// Convex outlines of the union of non-transparent pixels in the 96px cells of each v1 atlas.
// Keep filtering padding in the projection so even a sword tip has a little air around it.
const swordOutline=[[2,44],[7,33],[8,31],[15,23],[47,11],[48,11],[89,21],[92,48],[93,68],[93,76],[52,87],[49,87],[31,85],[21,83],[8,79],[2,74]];
const thrustOutline=[[6,44],[11,35],[22,28],[36,24],[52,23],[53,23],[68,26],[80,32],[88,40],[89,49],[84,58],[80,61],[73,65],[69,67],[52,72],[44,72],[39,71],[26,67],[15,61],[8,53]];
function poseFront(outline:number[][],size:number,foot:number,nx:number,ny:number){
 let front=-Infinity;
 for(const [x,y] of outline)front=Math.max(front,nx*((x+.5)/96-.5)+ny*(1-foot-(y+.5)/96));
 return size*rushScale*(front+(Math.abs(nx)+Math.abs(ny))*1.5/96);
}
// Conservative extents of the whole crescent, including its narrowing wake.
const rushBladeSections=WARRIOR_ULTIMATE_OUTER.map((a,i)=>{
 const b=WARRIOR_ULTIMATE_INNER[i],m=WARRIOR_ULTIMATE.mesh;
 const w=Math.pow(Math.sin(Math.PI*i/(WARRIOR_ULTIMATE_OUTER.length-1)),m.wakeEnvelopeExponent);
 return {back:Math.min(a[1],b[1])-w*m.wakeLength*.76,
  low:WARRIOR_ULTIMATE.planeLift+Math.min(a[0],b[0])-w*m.wakeHeightAmplitude,
  high:WARRIOR_ULTIMATE.planeLift+Math.max(a[0],b[0])+w*m.wakeHeightAmplitude,side:w*(.085+m.wakeSideAmplitude)};
});
const rushAxes=[0,-25,25,-50,50,-65,65].map(deg=>[Math.cos(deg*Math.PI/180),Math.sin(deg*Math.PI/180)]);
const capacity=3;
const lead=.095;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>{const q=clamp(t);return q*q*(3-2*q);};

/** Sword poses animate on the combat clock. Both types share three renderers. */
export class PlayerEchoes {
 private readonly echoes:Echo[]=[];
 private readonly color=new Color(255,255,255);
 private movementMesh?:Mesh;
 private swordMesh?:Mesh;
 private assaultMesh?:Mesh;
 private trace?:Trace;
 private rushId?:string;
 private latestBeat?:SwordBeat;

 constructor(private readonly parent:Node,private readonly camera:Camera,
  private readonly height:(point:Point)=>number,private readonly canPlace:(from:Point,to:Point)=>boolean){}

 update(state:GameState,reducedMotion:boolean,drawSword:(frame:SwordEchoFrame)=>void){
  const rush=state.combat.casts.find(c=>c.skillId==='WAR_05'&&c.ultimateWaves);
  if(rush?.ultimateWaves&&this.rushId!==rush.id){
   this.rushId=rush.id;
   const {origin,angle,startedAt}=rush.ultimateWaves;
   this.armSword(rush.id,origin,angle,2,startedAt,'rush',reducedMotion,rush.echoCount,rush.ultimateWaves.count);
  }
  this.prepareSword(state,reducedMotion);
  const now=state.time,limit=reducedMotion?1:state.action?.echoCount??capacity;
  for(let i=0;i<this.echoes.length;i++){
   const echo=this.echoes[i];
   if(i>=limit){echo.sword=undefined;echo.nextSword=undefined;echo.node.active=false;continue;}
   if(echo.nextSword&&(!echo.sword||state.time>=echo.nextSword.beat.strikeAt+echo.nextSword.slot*echoInterval-lead&&state.time>=echo.sword.beat.strikeAt+echo.sword.slot*echoInterval+.035)){
    echo.sword=echo.nextSword;echo.start=echo.sword.beat.strikeAt;echo.nextSword=undefined;
   }
   if(echo.sword){this.drawSword(echo,echo.sword,state,drawSword);continue;}
   if(!echo.node.active)continue;
   const age=(now-echo.start)/lifetime;
   if(age>=1){echo.node.active=false;continue;}
   if(echo.bowRow!==undefined&&age>.30){echo.uv.w=0;echo.material.setProperty('tilingOffset',echo.uv);echo.bowRow=undefined;}
   this.color.a=Math.round(255*echo.opacity*(1-age)*(1-age));
   echo.material.setProperty('mainColor',this.color);
   echo.node.setWorldRotation(this.camera.node.worldRotation);
  }
  const action=state.action,bow=action?.skillId==='BOW_07';
  if(!action||!bow&&action.kind!=='dash'){this.trace=undefined;return;}
  const point=state.player;
  const cast=state.combat.casts.find(c=>c.id===action.id);
  const start=cast?.from??point;
  if(this.trace?.id!==action.id)this.trace={id:action.id,x:start.x,z:start.z,emitted:0};
  const trace=this.trace;
  if(bow){
   if(!action.emitted){trace.x=point.x;trace.z=point.z;return;}
   if(action.elapsed>(action.releaseAt??0)+(cast?.rank.moveSeconds??.2)+.04)return;
  }
  const count=reducedMotion?1:action.echoCount??1;
  const reach=bow?(cast?.rank.moveMetres??2.5):(cast?.rank.castRangeMetres??2.8);
  const travel=Math.hypot(point.x-start.x,point.z-start.z);
  if(trace.emitted>=count||travel<([.22,reach*.48,reach*.88][trace.emitted]))return;
  const sample=trace.emitted===0?start:point;
  if(!this.canPlace(start,sample))return;
  const row=bow?2:trace.emitted===0?0:1;
  const opacity=reducedMotion ? .4 : trace.emitted===0 ? .74 : .63;
  const echo=this.echoes[trace.emitted]??this.allocate();
  if(echo){
   echo.sword=undefined;echo.nextSword=undefined;
   echo.start=now;echo.opacity=opacity;echo.node.name='MovementEcho';echo.node.setScale(1,1,1);
   echo.renderer.mesh=this.movementMesh??=this.makeQuad(1.86,.125);
   echo.material.setProperty('mainTexture',VfxAssets.playerEchoTexture(false));
   echo.bowRow=bow?2:undefined;this.place(echo,sample,action.angle,row,4,opacity);
  }
  trace.x=point.x;trace.z=point.z;trace.emitted++;
 }

 swordStrike(actionId:string,origin:Point,angle:number,beat:number,time:number,pattern:SwordPattern,reducedMotion:boolean,formation:EchoCount){
  const cue=this.armSword(actionId,origin,angle,beat,time,pattern,reducedMotion,formation);
  if(cue.released)return;
  cue.origin={...origin};cue.angle=angle;cue.strikeAt=time;cue.released=true;
 }

 private prepareSword(state:GameState,reducedMotion:boolean){
  const a=state.action;
  if(!a)return;
  const point=state.player,release=actionReleaseAt(a);
  if(a.kind==='sword'){
   const remaining=release-a.elapsed,beat=(a.comboStage??1)-1;
   if(remaining<=0&&remaining>-.13){
    this.swordStrike(a.id,point,a.angle,beat,state.time+remaining,'basic',reducedMotion,a.echoCount??1);
   }else if(remaining>0&&remaining<=lead)this.armSword(a.id,point,a.angle,beat,state.time+remaining,'basic',reducedMotion,a.echoCount??1);
   return;
  }
  if(a.skillId==='WAR_02'){
   const cast=state.combat.casts.find(c=>c.id===a.id);
   if(cast?.rush&&cast.nextSegment===0&&(cast.released||release-a.elapsed<=.15)){
    const landing=release-a.elapsed+(cast.released?0:cast.rush.duration);
    const cue=this.armSword(a.id,point,a.angle,0,state.time+Math.max(0,landing),'assault',reducedMotion,cast.echoCount);
    cue.takeoff??={...cast.from};cue.aim??={...cast.to};
   }
   return;
  }
  if(a.skillId!=='WAR_01'&&a.skillId!=='WAR_04')return;
  const cast=state.combat.casts.find(c=>c.id===a.id);
  if(!cast||cast.nextSegment>=cast.rank.authoredDamageHits)return;
  const remaining=(cast.releaseTime??state.time+release-a.elapsed)+cast.nextSegment*combatSegmentInterval(a.skillId,cast.rank)-state.time;
  if(remaining>0&&remaining<=lead)this.armSword(a.id,point,a.angle,cast.nextSegment,state.time+remaining,a.skillId==='WAR_04'?'spin':'cross',reducedMotion,cast.echoCount);
 }

 private armSword(actionId:string,origin:Point,angle:number,beat:number,strikeAt:number,pattern:SwordPattern,reducedMotion:boolean,formation:EchoCount,waves=1){
  const previous=this.latestBeat;
  if(previous?.actionId===actionId&&previous.beat===beat)return previous;
  const cue:SwordBeat={actionId,origin:{...origin},angle,beat,strikeAt,pattern,waves,formation,reduced:reducedMotion,released:false};
  if(pattern==='rush')cue.rushClearance=this.rushClearance(angle,formation);
  if(pattern==='assault'&&previous?.actionId===actionId){
   cue.takeoff=previous.takeoff;cue.aim=previous.aim;cue.preferredVictim=previous.victim;
  }
  this.latestBeat=cue;
  const count=reducedMotion||pattern==='assault'&&beat>0?1:formation;
  for(let slot=0;slot<count;slot++){
   // Slot N reuses the same renderer for attacks and movement, even between casts.
   const echo=this.echoes[slot]??this.allocate();
   if(!echo)continue;
   let move=pattern==='cross'?[0,2,1][slot]:pattern==='spin'?(beat+slot)%3:slot;
   if(formation<3){
    if(pattern==='rush')move=slot===0?0:2;
    else if(pattern==='basic')move=(beat+(slot===0?0:2))%3;
    else if(pattern==='cross')move=slot===0?2:1;
   }
   const actor={beat:cue,move,slot};echo.bowRow=undefined;
   if(echo.sword?.beat.actionId===actionId&&pattern!=='rush')echo.nextSword=actor;
   else{echo.start=strikeAt;echo.sword=actor;echo.nextSword=undefined;}
   echo.opacity=reducedMotion?.44:pattern==='rush'?.72:pattern==='assault'&&slot>0?.80:slot===2?.65:.89;echo.node.name='SwordEcho';
   const thrust=pattern==='assault'||pattern==='rush'&&formation<3&&slot===0,scale=pattern==='rush'?rushScale:1;
   echo.node.setScale(scale,scale,1);
   echo.renderer.mesh=thrust?(this.assaultMesh??=this.makeQuad(4.4,.33)):(this.swordMesh??=this.makeQuad(swordSize,sole));
   echo.material.setProperty('mainTexture',VfxAssets.playerEchoTexture(thrust?'assault':true));
  }
  return cue;
 }

 /** Choose among confirmed victims only, once per cut. Keep the same victim on the return beat if it was hit again. */
 assaultHit(action:string,segment:number,victim:string,at:Point){
  const b=this.latestBeat;
  if(b?.pattern!=='assault'||b.actionId!==action||b.beat!==segment)return;
  const aim=b.aim??b.origin,dist=(p:Point)=>(p.x-aim.x)**2+(p.z-aim.z)**2;
  if(b.impact&&b.victim&&(b.victim===b.preferredVictim||victim!==b.preferredVictim&&
    (dist(b.impact)<dist(at)||dist(b.impact)===dist(at)&&b.victim<=victim)))return;
  b.victim=victim;b.impact={...at};
 }

 contact(action:string,slot:number,time:number){
  const e=this.echoes.find(item=>item.sword?.beat.actionId===action&&item.sword.slot===slot);
  if(e?.sword)e.sword.hitAt=time;
 }
 /** Keep the leader on the blade centreline. Any separating screen axis is sufficient
  * to clear both silhouettes. Diagonal casts need less room than the blank sprite card. */
 private rushClearance(angle:number,formation:EchoCount){
  const {right,up}=this.camera.node,s=Math.sin(angle),c=Math.cos(angle);
  const x=right.x*s+right.z*c,y=up.x*s+up.z*c,len=Math.max(.01,Math.hypot(x,y));
  let clearance=Infinity;
  for(const [cos,sin] of rushAxes){
   const nx=(x*cos-y*sin)/len,ny=(y*cos+x*sin)/len,forward=nx*x+ny*y;
   if(forward<.01)continue;
   const ky=nx*right.y+ny*up.y,side=Math.abs(nx*(right.x*c-right.z*s)+ny*(up.x*c-up.z*s));
   let tail=Infinity;
   for(const v of rushBladeSections)tail=Math.min(tail,forward*v.back+ky*(ky>=0?v.low:v.high)-side*v.side);
   const front=Math.max(formation>1?poseFront(swordOutline,swordSize,sole,nx,ny):-Infinity,
    formation<3?poseFront(thrustOutline,4.4,.33,nx,ny):-Infinity)+ky*.045;
   clearance=Math.min(clearance,(front-tail+.10)/forward);
  }
  return Math.max(0,clearance);
 }

 private drawSword(echo:Echo,{beat,move,slot,hitAt}:SwordActor,state:GameState,draw:(frame:SwordEchoFrame)=>void){
  if(beat.pattern==='rush'){
   const {origin,angle}=beat,life=WARRIOR_ULTIMATE.waveLife,start=WARRIOR_ULTIMATE.travel.start;
   const age=state.time-beat.strikeAt-warriorUltimateWaveDelay(beat.waves-1);
   const offset=beat.rushClearance!+slot*rushStride;
   // The leader follows the last blade until it clears. Then the whole group accelerates
   // together. Each body reaches the real endpoint and fades before the next one arrives.
   const arrive=life+(rushReach-(start+rushSpeed*life-offset))/rushFinishSpeed,fade=rushFade;
   if(age>=arrive+fade){echo.node.active=false;echo.sword=undefined;return;}
   const forward=Math.min(rushReach,start+rushSpeed*Math.min(age,life)+rushFinishSpeed*Math.max(0,age-life)-offset);
   const appear=ease((forward-.95)/.75);
   if(!appear){echo.node.active=false;return;}
   const p={x:origin.x+Math.sin(angle)*forward,z:origin.z+Math.cos(angle)*forward};
   if(!this.canPlace(origin,p)){echo.node.active=false;return;}
   // A cast straight towards the camera foreshortens the separation. Keep the main actor readable there too.
   const ground=this.height(origin),dx=p.x-state.player.x,dz=p.z-state.player.z,dy=ground-this.height(state.player);
   const {right,up}=this.camera.node;
   const horizontal=dx*right.x+dy*right.y+dz*right.z,vertical=dx*up.x+dy*up.y+dz*up.z;
   const separation=ease((Math.hypot(horizontal/.82,vertical/1.12)-.90)/.55);
   if(!separation){echo.node.active=false;return;}
   const phase=forward/rushReach;
   const opacity=echo.opacity*appear*separation*(1-ease((age-arrive)/fade));
   if(beat.formation<3&&slot===0){
    // One shadow carries a point-first thrust. In a pair the next bound wave answers with an overhead cut.
    this.placeThrust(echo,p,angle,phase<.35?1:age<=arrive+.018?2:3,opacity,ground);
    return;
   }
   const pose=hitAt!==undefined&&state.time-hitAt<.06?2:phase<.35?1:phase<.66?2:age<=arrive+.018?3:4;
   this.place(echo,p,angle,move*5+pose,15,opacity,ground);
   return;
  }
  if(beat.pattern==='assault'){
   const cast=state.combat.casts.find(c=>c.id===beat.actionId),rush=cast?.rush;
   if(!beat.released&&(!rush||state.action?.id!==beat.actionId)){echo.node.active=false;echo.sword=undefined;return;}
   const age=state.time-beat.strikeAt;
   if(age>=.24){echo.node.active=false;echo.sword=undefined;return;}
   const t=beat.released?1:clamp((rush?.elapsed??0)/(rush?.duration??1)),left=1-t;
   // Keep the reduced-motion centre path. Normal low ranks have their own entry and footwork.
   let side=0,back=1.48,close=left;
   if(!beat.reduced){
    if(beat.formation===1){side=.92;back=1.04;close=1-ease(t);}
    else if(beat.formation===2){side=slot===0?-1.48:1.48;back=slot===0?.32:1.08;close=1-ease((t-.10)/.90);}
    else if(slot>0){side=slot===1?-2:2;back=.30;}
   }
   const origin=beat.released?beat.origin:state.player,sin=Math.sin(beat.angle),cos=Math.cos(beat.angle);
   // Leave room for the weapon in front of the merged body. A blocked charge never takes a fake step back.
   const travel=beat.takeoff?Math.hypot(origin.x-beat.takeoff.x,origin.z-beat.takeoff.z):0;
   const behind=back*left+Math.min(1.15,travel*.46)*t;
   const dx=-sin*behind+cos*side*close,dz=-cos*behind-sin*side*close;
   let p={x:origin.x+dx,z:origin.z+dz};
   if(!this.canPlace(origin,p)){
    p={x:origin.x+dx*.5,z:origin.z+dz*.5};if(!this.canPlace(origin,p))p=origin;
   }
   // All paths meet at the accepted landing. Both cuts use the merged silhouette.
   if(beat.released&&slot>0){echo.node.setPosition(p.x,this.height(p)+.045,p.z);echo.node.active=false;echo.sword=undefined;return;}
   // Before contact the intended endpoint steers the lunge. An accepted hit supplies the final bearing.
   const target=beat.impact??beat.aim;
   const angle=target&&Math.hypot(target.x-p.x,target.z-p.z)>.06?Math.atan2(target.x-p.x,target.z-p.z):beat.angle;
   const ready=cast&&!cast.released?ease(1-((state.action?.releaseAt??0)-(state.action?.elapsed??0))/.15):1;
   const opacity=echo.opacity*ready*(beat.released?1-ease(age/.24):slot===0?1:1-.5*ease((t-.75)/.25));
   const wing=!beat.reduced&&beat.formation===2;
   const phase=beat.released?(age<.105?2:3):t<(wing&&slot===0?.035:.10)?0:t<(wing?(slot===0?.38:.68):.55)?1:2;
   this.placeThrust(echo,p,angle,phase,opacity,this.height(p));
   return;
  }
  const age=state.time-beat.strikeAt-slot*echoInterval,spin=beat.pattern==='spin',life=spin?.39:.31;
  if(age>=life||!beat.released&&state.action?.id!==beat.actionId){echo.node.active=false;echo.sword=undefined;return;}
  const origin=beat.released?beat.origin:state.player,progress=ease((age+lead)/(lead+.11)),facing=beat.angle;
  const sin=Math.sin(facing),cos=Math.cos(facing);
  let forward:number,lateral:number,angle=facing;
  if(spin){
   const orbit=whirlwindPose(WHIRLWIND.windup+beat.beat*WHIRLWIND.segmentSeconds+Math.max(0,age)).turn;
   const a=(beat.formation===1?-Math.PI/2:beat.formation===2?(slot===0?-Math.PI/2:Math.PI/2):[-2*Math.PI/3,0,2*Math.PI/3][slot])+orbit;
   const radius=beat.formation===1?.96:beat.formation===2?1.03+slot*.23:1.14;
   forward=Math.cos(a)*radius;lateral=Math.sin(a)*radius;angle=beat.beat<2?facing+a+Math.PI/2:facing;
  }else if(beat.pattern==='cross'){
   const cast=state.combat.casts.find(c=>c.id===beat.actionId),target=cast?.targets[0]&&state.enemies.find(e=>e.id===cast.targets[0]);
   const reach=target?Math.min(cast!.rank.castRangeMetres,Math.hypot(target.x-origin.x,target.z-origin.z)):1.75;
   forward=slot===2?.36+.48*progress:Math.max(.45,reach-.55);lateral=slot===2?-.34:(slot===0?-1:1)*(.89-.20*progress);
   if(beat.formation<3){
    forward=Math.max(.15,reach-(slot===0?1.24:1.01))+.42*progress;
    lateral=(slot===0?-1:1)*((beat.formation===1?.96:1.24)-.40*progress);
   }
   angle=target?Math.atan2(target.x-(origin.x+sin*forward+cos*lateral),target.z-(origin.z+cos*forward-sin*lateral)):facing-lateral*.7;
  }else{
   const mirror=beat.beat%2?-1:1;forward=[.12,-.35,.52][slot]+.20*progress;
   lateral=[.58,-.66,.33][slot]*mirror;angle=facing-lateral*.23;
   if(beat.formation<3){
    forward=(slot===0?-.38:-.76)+(slot===0?.67:.80)*progress;
    lateral=mirror*(slot===0?1:-1)*((beat.formation===1?.79:1.03)-.19*progress);angle=facing-lateral*.38;
   }
  }
  let point={x:origin.x+sin*forward+cos*lateral,z:origin.z+cos*forward-sin*lateral};
  if(!this.canPlace(origin,point)){
   point={x:(point.x+origin.x)/2,z:(point.z+origin.z)/2};
   if(!this.canPlace(origin,point))point=origin;
  }
  const appear=age<0?.29+.64*ease((age+lead)/lead):1;
  const opacity=echo.opacity*appear*(1-ease((age-.08)/(life-.08)));
  const pose=!beat.released||age<0?age<-.049?0:1:age<.055?2:age<.14?3:4;
  this.place(echo,point,angle,move*5+pose,15,opacity);
  // The bodies may move and turn, but the flash only follows an accepted beat.
  draw({key:`${beat.actionId}:${beat.beat}:${slot}`,point,angle,move,age:beat.released?age:Math.min(age,0)-.001,opacity});
 }

 private placeThrust(echo:Echo,point:Point,angle:number,phase:number,opacity:number,ground:number){
  const {right,up}=this.camera.node,dx=Math.sin(angle),dz=Math.cos(angle);
  const horizontal=dx*right.x+dz*right.z,towardCamera=-(dx*up.x+dz*up.z)/Math.max(.001,Math.hypot(up.x,up.z));
  const column=(16+Math.round(8*Math.atan2(towardCamera,horizontal)/Math.PI))%16;
  this.placeTile(echo,point,column,16,phase,4,opacity,ground);
 }

 private place(echo:Echo,point:Point,angle:number,row:number,rows:number,opacity:number,ground=this.height(point)){
  const {right,up}=this.camera.node,dx=Math.sin(angle),dz=Math.cos(angle);
  const screen=Math.atan2(dx*right.x+dz*right.z,dx*up.x+dz*up.z);
  // Atlas columns start at screen-down, then right, up and left.
  const column=(4+Math.round(2-screen/(Math.PI/2)))%4;
  this.placeTile(echo,point,column,4,row,rows,opacity,ground);
 }

 private placeTile(echo:Echo,point:Point,column:number,cols:number,row:number,rows:number,opacity:number,ground:number){
  echo.material.setProperty('tilingOffset',echo.uv.set(1/cols,1/rows,column/cols,row/rows));
  this.color.a=Math.round(255*opacity);echo.material.setProperty('mainColor',this.color);
  echo.node.setPosition(point.x,ground+.045,point.z);
  echo.node.setWorldRotation(this.camera.node.worldRotation);echo.node.active=true;
 }

 private makeQuad(size:number,sole:number){
  const half=size/2,bottom=-size*sole,top=size+bottom;
  return utils.createMesh({positions:[-half,bottom,0,half,bottom,0,half,top,0,-half,top,0],
   uvs:[0,1,1,1,1,0,0,0],indices:[0,1,2,0,2,3]},undefined,{calculateBounds:true});
 }

 private allocate():Echo|undefined{
  if(this.echoes.length>=capacity)return;
  const node=new Node('PlayerEcho');node.layer=this.parent.layer;this.parent.addChild(node);
  const material=new Material();material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true},
   states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});
  const renderer=node.addComponent(MeshRenderer);renderer.setSharedMaterial(material,0);
  renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  const echo={node,renderer,material,uv:new Vec4(),start:0,opacity:0};this.echoes.push(echo);return echo;
 }

 clear(preserveBeat=false){this.trace=undefined;this.rushId=undefined;if(!preserveBeat||!this.latestBeat?.released)this.latestBeat=undefined;for(const echo of this.echoes){echo.node.active=false;echo.sword=undefined;echo.nextSword=undefined;}}

 destroy(){
  for(const {node,material} of this.echoes){node.active=false;node.destroy();material.destroy();}
  this.echoes.length=0;this.trace=undefined;this.latestBeat=undefined;
  this.movementMesh?.destroy();this.swordMesh?.destroy();this.assaultMesh?.destroy();this.movementMesh=this.swordMesh=this.assaultMesh=undefined;
 }
}
