import {Vec3} from 'cc';
import type {GameEvent,Point} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyActiveGeometry,enemyCompletedBossStep,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../data/combat/EnemyCombat';
import {sector} from '../../../../../combat/runtime/BossGroundEffects';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {HRAG_ID,HRAG_LEFT_CLAW,HRAG_MOVES,isHragClawStep} from '../../../../../data/chapters/chapter-01/bosses/hrag/Hrag';

const launchStyles:Readonly<Partial<Record<string,{wake:number;width:number;landing:number;life:number}>>>={
 [HRAG_MOVES.hunt]:{wake:1.85,width:.79,landing:1.26,life:.42},
};
type Style=NonNullable<typeof launchStyles[string]>;
type Travel={ownerId:string;castId:string;step:number;from:Point;angle:number;style:Style;bias:number};
type Mark={ownerId:string;at:Point;angle:number;start:number;life:number;size:number;kind:'mouth'|'land'};
type Sweep={ownerId:string;castId:string;step:EnemyAttackStep;geometry:EnemyResolvedGeometry;start:number;front:EnemyResolvedGeometry};
type ClawAsh={ownerId:string;front:EnemyResolvedGeometry;originRadius:number;fromLeft:boolean;endsAt:number;sampledAt:number};
const snapshot=({x,z}:Point):Point=>({x,z});
const EMBER='#f79038';
const ASH_LIFE=.56;
const CLAW_ASH_LIFE=.12;
const FIREBALL_HEIGHT=1.12;
const COMET_COLUMNS=18;
const COMET_HEAD_COLUMNS=5;
const COMET_NOSE=.32;
const COMET_SHOULDER=.35;
const COMET_HALF_HEIGHT=.34;

export class HragEffects implements BossVisuals {
 readonly projectileTrailMetres=2.55;
 private readonly travel=new Map<string,Travel>();
 private readonly marks=new Map<string,Mark>();
 private readonly sweeps=new Map<string,Sweep>();
 private readonly clawAsh=new Map<string,ClawAsh>();
 constructor(private readonly context:BossVisualContext){}

 release(e:EnemyState,step:EnemyAttackStep,event:GameEvent,shape:EnemyResolvedGeometry|undefined,from:Point,angle:number){
  const move=String(event.moveId),stepIndex=Number(event.stepIndex??0),castId=String(event.castId);
  const key=`${castId}:${stepIndex}`,style=launchStyles[move];
  const claw=isHragClawStep(step.id);
  if(claw){
   if(shape){
    const launch=local(shape,shape.angle,0,shape.innerRadius);
    if(this.context.visible(from,launch))this.context.host.burst('ember',launch,.29,this.context.reducedMotion()?2:6,.99,EMBER);
   }
   return true;
  }
  if(move===HRAG_MOVES.turn){
   if(shape){
    this.sweeps.set(key,{ownerId:e.id,castId,step,geometry:shape,start:this.context.now(),front:enemyActiveGeometry(shape,step,0)});
    if(this.context.visible(from,shape))this.context.host.burst('ember',shape,.10,this.context.reducedMotion()?2:5,.72,EMBER);
   }
   return true;
  }
  if(move===HRAG_MOVES.fireball&&shape){
   if(this.context.visible(from,shape))this.context.host.burst('ember',shape,FIREBALL_HEIGHT,this.context.reducedMotion()?1:4,.62,EMBER);
   return true;
  }
  if(style&&step.selfMove?.mode==='charge'){
   this.travel.set(key,{ownerId:e.id,castId,step:stepIndex,from:snapshot(from),angle,style,
    bias:move===HRAG_MOVES.hunt?(stepIndex%2===0?-.32:.32):0});
   return true;
  }
  if(move!==HRAG_MOVES.bite)return false;
  const mouth=local(from,angle,stepIndex%2===1?-.18:0,1.05);
  this.marks.set(key,{ownerId:e.id,at:mouth,angle,start:this.context.now(),
   life:.23,size:.76,kind:'mouth'});
  if(this.context.visible(from,mouth))this.context.host.burst('ember',mouth,.78,this.context.reducedMotion()?1:3,.64,EMBER);
  return true;
 }

 active(e:EnemyState,step:EnemyAttackStep,progress:number){
  const c=e.combat!,style=launchStyles[c.moveId];
  const key=`${c.castId}:${c.stepIndex}`;
  // A released claw paints from the advancing hit band in update, even after
  // the next step starts or the wolf is already recovering.
  if(isHragClawStep(step.id))return true;
  if(c.moveId===HRAG_MOVES.turn){
   const geometry=c.geometry[0];
   if(geometry){
    const front=enemyActiveGeometry(geometry,step,c.stepElapsed),track=this.sweeps.get(key);
    if(track)track.front=front;
    else this.sweeps.set(key,{ownerId:e.id,castId:c.castId,step,geometry,start:this.context.now()-c.stepElapsed,front});
   }
   return true;
  }
  if(!style||step.selfMove?.mode!=='charge')return c.moveId===HRAG_MOVES.bite||c.moveId===HRAG_MOVES.fireball;
  if(!this.travel.has(key))this.travel.set(key,{ownerId:e.id,castId:c.castId,step:c.stepIndex,from:snapshot(c.origin),
   angle:e.angle,style,bias:c.moveId===HRAG_MOVES.hunt?(c.stepIndex%2===0?-.32:.32):0});
  const travel=this.travel.get(key)!;
  const length=Math.min(style.wake,dist(e,travel.from));
  if(length>.08){
   const angle=Math.atan2(e.x-travel.from.x,e.z-travel.from.z);
   const wake=local(e,angle,travel.bias*.25,-length*.53);
   if(this.context.visible(e,wake))this.context.host.fireRibbon?.(`hrag-wake:${key}`,wake,
    style.width,length,angle,this.context.now(),.76*(1-.45*progress),e);
  }
  return true;
 }

 private paintClawWake(front:EnemyResolvedGeometry,originRadius:number,opacity:number,fromLeft:boolean){
  const edge=front.innerRadius+.42*(front.radius-front.innerRadius);
  const depth=Math.min(1.20,edge-originRadius);
  if(depth<.09)return;
  const {start,arc}=sector(front);
  this.context.ground.grid('hragSweepAsh',22,3,opacity,fromLeft,(u,v,p)=>{
   const at=local(front,start+arc*u,0,edge-depth*v);
   p.set(at.x,this.context.height(at)+.065,at.z);
  },'#cdb8a6',p=>this.context.visible(front,p),{
   coverage:(_p,u,v)=>Math.min(1,8*u,8*(1-u))*(1-v)**1.5,
  });
 }

 private paintClawWave(front:EnemyResolvedGeometry,originRadius:number,elapsed:number,duration:number,fromLeft:boolean){
  const depth=front.radius-front.innerRadius;
  if(depth<.025)return;
  const progress=Math.min(1,elapsed/duration);
  const settling=Math.max(0,(progress-.65)/.35);
  const fade=1-.48*settling*settling;
  this.paintClawWake(front,originRadius,.48*fade,fromLeft);
  const {start,arc}=sector(front);
  const opacity=Math.min(1,.32+depth/.36)*fade;
  const turn=Math.min(1,elapsed/.13);
  const sweep=fromLeft?turn:1-turn;
  const columns=Math.max(24,Math.min(36,Math.ceil(arc*front.radius/.46)));
  this.context.ground.grid('hragSweepFront',columns,5,opacity,fromLeft,(u,v,p)=>{
   const radius=front.radius-depth*v;
   const at=local(front,start+arc*u,0,radius);
   const crown=Math.sin(Math.PI*u)**.85*(.92+.08*Math.sin(u*37));
   const lift=(.64-.22*progress)*Math.sin(Math.PI*v)*crown;
   p.set(at.x,this.context.height(at)+.095+lift,at.z);
  },'#ffffff',p=>this.context.visible(front,p),{
   sampleV:[.08,1],
   // The fire follows the striking paw across the advancing front.
   coverage:(_p,u,v)=>{
    const accent=(1-.65*turn)*Math.max(0,1-Math.abs(u-sweep)*1.8);
    return (.73+.27*accent)*Math.min(1,u*10,(1-u)*10)*(1-.54*v);
   },
  });
 }

 projectile(p:ProjectileState,_length:number,path:readonly Point[]){
  if(p.enemyMoveId!==HRAG_MOVES.fireball)return false;
  this.paintComet(p,path);
  return true;
 }

 private paintComet(p:ProjectileState,path:readonly Point[]){
  const camera=this.context.camera?.node,view=camera?.forward??Vec3.UNIT_Y;
  const forward=new Vec3(Math.sin(p.angle),0,Math.cos(p.angle));
  forward.subtract(view.clone().multiplyScalar(Vec3.dot(forward,view))).normalize();
  const side=Vec3.cross(new Vec3(),forward,view).normalize();
  const head=new Vec3(p.x,this.context.height(p)+FIREBALL_HEIGHT,p.z);
  const centers:Vec3[]=[];
  // Keep the nose and shoulders on one plane. Only the tail follows the curved history.
  for(let i=0;i<=COMET_HEAD_COLUMNS;i++){
   const offset=COMET_NOSE-(COMET_NOSE+COMET_SHOULDER)*i/COMET_HEAD_COLUMNS;
   centers.push(head.clone().add(forward.clone().multiplyScalar(offset)));
  }
  const shoulder=centers[COMET_HEAD_COLUMNS];
  const travel=[0];
  for(let i=1;i<path.length;i++)travel.push(travel[i-1]+dist(path[i-1],path[i]));
  const length=Math.max(0,travel[travel.length-1]-COMET_SHOULDER);
  let segment=1;
  const sample=(depth:number)=>{
   while(segment<path.length-1&&travel[segment]<depth)segment++;
   const head=path[segment-1],tail=path[segment];
   const t=(depth-travel[segment-1])/(travel[segment]-travel[segment-1]);
   const x=head.x+(tail.x-head.x)*t,z=head.z+(tail.z-head.z)*t;
   return new Vec3(x,this.context.height({x,z})+FIREBALL_HEIGHT,z);
  };
  const tailColumns=COMET_COLUMNS-COMET_HEAD_COLUMNS;
  const join=length>0?Vec3.subtract(new Vec3(),shoulder,sample(COMET_SHOULDER)):Vec3.ZERO;
  for(let i=1;i<=tailColumns;i++){
   const distance=i*length/tailColumns;
   const center=length>0?sample(COMET_SHOULDER+distance):shoulder.clone();
   // Dissolve the screen-space shoulder alignment into the actual flight path.
   center.add(join.clone().multiplyScalar(1-Math.min(1,distance/.48)));
   centers.push(center);
  }
  const sides=centers.map((_,i)=>{
   if(i<=COMET_HEAD_COLUMNS||length<=0)return side;
   const next=centers[Math.min(COMET_COLUMNS,i+1)],previous=centers[i-1];
   const tangent=Vec3.subtract(new Vec3(),next,previous);
   return tangent.lengthSqr()>1e-6?Vec3.cross(new Vec3(),view,tangent).normalize():side;
  });
  this.context.ground.grid('hragFireball',COMET_COLUMNS,2,1,true,(u,v,out)=>{
   const index=Math.round(u*COMET_COLUMNS),center=centers[index],side=sides[index];
   const offset=(1-2*v)*COMET_HALF_HEIGHT;
   out.set(center.x+side.x*offset,center.y+side.y*offset,center.z+side.z*offset);
  });
 }

 private paintSweep(front:EnemyResolvedGeometry,flare:number,ash:number){
  if(front.radius<.08)return;
  const {start,arc}=sector(front);
  const visible=(p:Point)=>this.context.visible(front,p);
  this.context.ground.grid('hragSweepAsh',24,5,ash,false,(u,v,p)=>{
   const yaw=start+arc*u,r=front.radius*(1-.96*v);
   const x=front.x+Math.sin(yaw)*r,z=front.z+Math.cos(yaw)*r;
   p.set(x,this.context.height({x,z})+.090,z);
  },'#967e68',visible,{coverage:(_p,u,v)=>Math.min(1,8*u,8*(1-u))*(1-v*v)**.55});
  const contactDepth=front.radius-front.innerRadius;
  this.context.ground.grid('hragSweepFront',30,10,flare,false,(u,v,p)=>{
   const yaw=start+arc*u;
   const fold=(1+Math.sin(u*43)+.42*Math.sin(u*91))*.075;
   const wakeDepth=1.45+.26*Math.sin(u*18)+.18*Math.sin(u*41);
   // The hot crest sits on the hit band; the smoke and dragged sparks stretch back across the grass.
   const depth=contactDepth*Math.min(1,v/.45)+wakeDepth*Math.max(0,(v-.45)/.55);
   const r=Math.max(0,front.radius-depth-fold*(1-v));
   const x=front.x+Math.sin(yaw)*r,z=front.z+Math.cos(yaw)*r;
   const lift=.13*Math.sin(Math.PI*v)*Math.max(0,1-v/.79);
   p.set(x,this.context.height({x,z})+.104+lift,z);
  },'#ffffff',visible);
 }

 update(game:GameSession){
  if(!game.enemyWaves.length&&!this.clawAsh.size&&!this.travel.size&&!this.marks.size&&!this.sweeps.size)return;
  const time=this.context.now();
  const wolves=game.state.enemies.filter(e=>e.bossId===HRAG_ID);
  for(const wave of game.enemyWaves){
   const wolf=wolves.find(e=>e.id===wave.ownerId);
   if(!wolf||wolf.hp<=0||wolf.bossReturning)continue;
   const {front,elapsed,duration}=wave,fromLeft=wave.stepId===HRAG_LEFT_CLAW;
   if(dist(front,game.state.player)>18)continue;
   this.paintClawWave(front,wave.geometry.innerRadius,elapsed,duration,fromLeft);
   this.clawAsh.set(`${wave.castId}:${wave.stepIndex}`,{ownerId:wave.ownerId,front,originRadius:wave.geometry.innerRadius,
    fromLeft,endsAt:wave.startedAt+duration,sampledAt:time});
  }
  for(const [key,ash] of this.clawAsh){
   if(ash.sampledAt===time)continue;
   const age=time-ash.endsAt,wolf=wolves.find(e=>e.id===ash.ownerId);
   if(!wolf||wolf.hp<=0||wolf.bossReturning||age<0||age>=CLAW_ASH_LIFE){
    this.clawAsh.delete(key);
    continue;
   }
   if(dist(ash.front,game.state.player)<=18)
    this.paintClawWake(ash.front,ash.originRadius,.38*(1-age/CLAW_ASH_LIFE)**1.4,ash.fromLeft);
  }
  for(const [key,sweep] of this.sweeps){
   const wolf=wolves.find(e=>e.id===sweep.ownerId),c=wolf?.combat;
   const active=c?.castId===sweep.castId&&wolf?.phase==='active';
   const age=Math.max(0,time-sweep.start-sweep.step.active);
   if(!wolf||wolf.hp<=0||wolf.bossReturning||age>=ASH_LIFE){
    this.sweeps.delete(key);
    continue;
   }
   const completed=c?.castId===sweep.castId?enemyCompletedBossStep(c):undefined;
   const finished=completed?.moveId===HRAG_MOVES.turn;
   if(finished)sweep.front=enemyActiveGeometry(sweep.geometry,sweep.step,sweep.step.active);
   const fade=Math.max(0,1-age/.13);
   if(dist(sweep.front,game.state.player)<=18&&this.context.visible(wolf,game.state.player))
    this.paintSweep(sweep.front,active?1:finished?fade**1.5:0,.78*(1-age/ASH_LIFE)**1.35);
  }
  for(const [key,track] of this.travel){
   const wolf=wolves.find(e=>e.id===track.ownerId);
   if(wolf?.phase==='active'&&wolf.combat?.castId===track.castId&&wolf.combat.stepIndex===track.step)continue;
   this.travel.delete(key);
   if(!wolf||wolf.hp<=0||wolf.bossReturning||dist(wolf,track.from)<.16)continue;
   const at=local(wolf,track.angle,track.bias,.40);
   this.marks.set(key,{ownerId:wolf.id,at,angle:track.angle,start:time,life:track.style.life,
    size:track.style.landing,kind:'land'});
   if(this.context.visible(wolf,at))this.context.host.burst('ember',at,.12,this.context.reducedMotion()?1:4,.8,EMBER);
  }
  for(const [key,mark] of this.marks){
   const age=time-mark.start,progress=age/mark.life;
   if(progress>=1||age<0||!wolves.some(e=>e.id===mark.ownerId&&!e.bossReturning)){
    this.marks.delete(key);
    continue;
   }
   if(dist(mark.at,game.state.player)>18||!this.context.visible(mark.at,game.state.player))continue;
   const fade=(1-progress)**1.35;
   if(mark.kind==='mouth'){
    this.context.host.fireSprite?.(`hrag-jaw:${key}`,mark.at,.81,mark.size,.32,2,.70*fade);
   }else{
    const size=mark.size*(.88+progress*.22);
    this.context.ground.stamp('hragWick',local(mark.at,mark.angle,-.34,0),mark.angle,size*.71,size,.78*fade,true);
    this.context.ground.stamp('hragWick',local(mark.at,mark.angle,.34,.10),mark.angle,size*.71,size,.72*fade);
   }
  }
 }

 clear(){this.travel.clear();this.marks.clear();this.sweeps.clear();this.clawAsh.clear();}
}
