import {Vec3} from 'cc';
import type {GameEvent,Point} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyActiveGeometry,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../combat/data/EnemyCombat';
import {ease} from '../../../../../combat/runtime/BossGroundEffects';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {MORDRAN_AXE} from '../data/GreyCaptain';

const axes={left:'mordranAxeLeft',right:'mordranAxeRight'} as const;
const throwingHands={left:'axeThrowLeft',right:'axeThrowRight'} as const;
const axeLength=1.28;
const axeCellAspect=134/214;
const axePivotV=90/214;
const axeGripV=169/214;
const axeArcLift=.72;
const axeHitHeight=1.10;
const axeLaunchBlendSeconds=.14;
const axeSpinRate=12.2;
const waveFadeSeconds=.18;
const waveCrestV=.115;
type AxeFlight={origin:Point;launch:Vec3;aimDistance:number;hitY:number;spinStart:number;turn:number};
type AxeWave={
 shape:EnemyResolvedGeometry;
 at:number;
 ownerId:string;
 castId?:string;
 stepIndex?:number;
 step:EnemyAttackStep;
 launch?:Vec3;
};

export class GreyCaptainEffects implements BossVisuals {
 private waves:AxeWave[]=[];
 private readonly flights=new Map<string,AxeFlight>();

 constructor(private readonly context:BossVisualContext){}

 active(e:EnemyState,step:EnemyAttackStep,progress:number){
  const c=e.combat;
  if(step.id==='axe-cutoff'&&c&&dist(e,c.origin)>.08){
   const at=local(e,e.targetAngle,0,-.40);
   this.context.ground.stamp('captainDust',at,e.targetAngle,.87,1.32,.52*(1-.30*progress));
  }
  return true;
 }

 release(e:EnemyState,step:EnemyAttackStep,event:GameEvent,g:EnemyResolvedGeometry|undefined){
  const {host}=this.context;
  if(step.bossCue==='sweep'&&g?.kind==='fan'){
   this.waves.push({ownerId:e.id,shape:{...g},at:this.context.now(),step,
    castId:typeof event.castId==='string'?event.castId:e.combat?.castId,
    stepIndex:typeof event.stepIndex==='number'?event.stepIndex:e.combat?.stepIndex});
  }else if(step.id==='axe-break-harness'){
   host.burst('spark',local(e,e.targetAngle,0,.35),1.45,this.context.reducedMotion()?2:5,.42,'#d6dfeb');
  }
  return true;
 }

 private startFlight(q:ProjectileState,socket:string){
  const {camera,height,paintedPoint}=this.context;
  const {angle}=q;
  const origin=q.origin??local(q,angle,0,-q.age*q.speed);
  const target=q.target??local(origin,angle,0,MORDRAN_AXE.range);
  const aheadX=Math.sin(angle),aheadZ=Math.cos(angle);
  const right=camera?.node.right??Vec3.UNIT_X,up=camera?.node.up??Vec3.UNIT_Y;
  const across=aheadX*right.x+aheadZ*right.z,along=aheadX*up.x+aheadZ*up.z;
  const turn=across<0?1:-1;
  const spinStart=Math.atan2(along+.16*up.y,across)-Math.PI/2-turn*.28;
  const launch=new Vec3(origin.x,height(origin)+MORDRAN_AXE.height,origin.z);
  const hand=q.age<=.11&&q.enemyId?paintedPoint?.(q.enemyId,socket):undefined;
  if(hand){
   // Register the texture's grip to the open palm at its launch angle, on
   // the camera plane through the authoritative projectile origin.
   const gripToPivot=(axeGripV-axePivotV)*axeLength;
   const delta=Vec3.subtract(new Vec3(),hand,launch);
   Vec3.scaleAndAdd(launch,launch,right,Vec3.dot(delta,right)-Math.sin(spinStart)*gripToPivot);
   Vec3.scaleAndAdd(launch,launch,up,Vec3.dot(delta,up)+Math.cos(spinStart)*gripToPivot);
  }
  return {origin,launch,aimDistance:Math.max(1,dist(origin,target)),hitY:height(target)+axeHitHeight,spinStart,turn};
 }

 projectile(q:ProjectileState){
  const hand=q.enemyWeaponHand;
  if(!hand)return false;
  let flight=this.flights.get(q.id);
  if(!flight){
   flight=this.startFlight(q,throwingHands[hand]);
   this.flights.set(q.id,flight);
  }
  const {ground,camera,height}=this.context;
  const right=camera?.node.right??Vec3.UNIT_X,up=camera?.node.up??Vec3.UNIT_Y,forward=camera?.node.forward;
  const {launch,origin,hitY,aimDistance,spinStart,turn}=flight;
  const t=dist(origin,q)/aimDistance;
  const blend=1-ease(q.age/axeLaunchBlendSeconds);
  const x=q.x+(launch.x-origin.x)*blend,z=q.z+(launch.z-origin.z)*blend;
  const slope=hitY-launch.y-4*axeArcLift;
  // Continue the downhill tangent on a miss, easing it out before the
  // projected axe reaches the terrain.
  const arcY=t<=1?launch.y+(hitY-launch.y)*t+4*axeArcLift*t*(1-t):
   hitY-.44*(1-Math.exp(Math.min(-.5,slope/.44)*(t-1)));
  const y=Math.max(height({x,z})+.60,arcY);
  const spin=spinStart+turn*q.age*axeSpinRate;
  const sin=Math.sin(spin),cos=Math.cos(spin);
  const roll=.34*Math.sin(q.age*10);
  ground.stamp('captainDust',{x,z},q.angle,.52,.68,.10,false,'#44484a');
  ground.grid(axes[hand],2,2,1,false,(u,v,p)=>{
   const across=(u-.5)*axeLength*axeCellAspect,side=across*Math.cos(roll),along=(axePivotV-v)*axeLength;
   const px=side*cos-along*sin,py=side*sin+along*cos;
   const depth=across*Math.sin(roll);
   p.set(x+right.x*px+up.x*py+(forward?.x??0)*depth,
    y+right.y*px+up.y*py+(forward?.y??0)*depth,z+right.z*px+up.z*py+(forward?.z??0)*depth);
  });
  return true;
 }

 private launchPoint(wave:AxeWave,owner:EnemyState){
  const {shape}=wave,{camera,height,paintedPoint}=this.context;
  const at=local(shape,shape.angle,0,Math.min(1.10,shape.radius*.45));
  const launch=new Vec3(at.x,height(at)+1.17,at.z);
  const onRelease=owner.phase==='active'&&owner.combat?.castId===wave.castId&&
   owner.combat?.stepIndex===wave.stepIndex;
  const blade=onRelease&&camera?paintedPoint?.(owner.id,'axeRelease'):undefined;
  if(blade&&camera){
   // The actor is already on its contact cel. Project the painted edge onto
   // the launch depth before sending the crest forward in world space.
   const {right,up}=camera.node,delta=Vec3.subtract(new Vec3(),blade,launch);
   Vec3.scaleAndAdd(launch,launch,right,Vec3.dot(delta,right));
   Vec3.scaleAndAdd(launch,launch,up,Vec3.dot(delta,up));
  }
  return launch;
 }

 private drawWave(wave:AxeWave,launch:Vec3,age:number){
  const {ground,height,visible}=this.context,{shape,step}=wave;
  const progress=Math.min(1,age/step.active);
  const front=enemyActiveGeometry(shape,step,Math.min(age,step.active));
  const sign=step.sweepArc==='counterclockwise'?-1:1;
  const span=front.angleDegrees*Math.PI/180;
  const sweep=shape.angleDegrees*Math.PI/180;
  // The front edge turns with the damaging slice. Only the receding brush
  // trails the blade, including when the opposite hand reverses direction.
  const leading=front.angle+sign*span/2;
  const ribbon=span+Math.min(.55,progress*(sweep-span));
  const fade=.98*(1-ease((age-step.active)/waveFadeSeconds));
  const handBlend=1-ease(progress/.36);
  ground.grid('mordranAxeWave',12,4,fade,sign<0,(u,v,p)=>{
   const angle=leading-sign*(1-u)*ribbon;
   const radius=shape.radius-.48*(v-waveCrestV);
   const x=shape.x+Math.sin(angle)*radius,z=shape.z+Math.cos(angle)*radius;
   const y=height({x,z})+1.10+(waveCrestV-v)*.60;
   p.set(x+(launch.x-x)*handBlend,y+(launch.y-y)*handBlend,z+(launch.z-z)*handBlend);
  },'#ffffff',p=>visible(shape,p));
 }

 private drawGatebreaker(front:EnemyResolvedGeometry,step:EnemyAttackStep,launch:Vec3,age:number){
  const {ground,height,visible}=this.context;
  const turn=step.id==='axe-wide-right';
  const thickness=front.radius-front.innerRadius;
  if(thickness<.025)return;
  const flight=age/step.waveTravel!.duration;
  const fan=front.angleDegrees*Math.PI/180;
  const fade=1-.63*ease((flight-.62)/.38);
  const handBlend=1-ease(age/.13);
  const bladeProgress=ease(age/.18);
  const lead=turn?1-bladeProgress:bladeProgress;
  // The crest leaves the release socket, settles to the floor and then follows the damage band.
  const segments=Math.max(12,Math.min(30,Math.ceil(front.radius*fan/.45)));
  ground.grid('mordranAxeWave',segments,5,fade,turn,(u,v,p)=>{
   const radius=front.radius-thickness*v;
   const at=local(front,front.angle+fan*(u-.5),0,radius);
   const crest=Math.sin(Math.PI*u)*(.94+.06*Math.cos(u*21));
   const y=height(at)+.08+(1-v)*crest*(.47-.23*flight);
   p.set(at.x+(launch.x-at.x)*handBlend,y+(launch.y-y)*handBlend,at.z+(launch.z-at.z)*handBlend);
  },'#e8e2d8',p=>visible(front,p),{
   coverage:(_p,u,v)=>{
    const bright=.58+.42*Math.max(0,1-1.7*Math.abs(u-lead));
    return Math.min(1,u*11,(1-u)*11)*(1-.48*v)*(bright+(1-bright)*bladeProgress);
   },
  });
 }

 update(game:GameSession){
  const {enemies,projectiles,time}=game.state;
  for(const id of this.flights.keys()){
   if(!projectiles.some(projectile=>projectile.id===id))this.flights.delete(id);
  }
  this.waves=this.waves.filter(wave=>{
   const age=time-wave.at;
   if(age>=(wave.step.waveTravel?.duration??wave.step.active+waveFadeSeconds))return false;
   const owner=enemies.find(enemy=>enemy.id===wave.ownerId);
   if(!owner||owner.hp<=0||owner.bossReturning)return false;
   wave.launch??=this.launchPoint(wave,owner);
   if(wave.step.waveTravel){
    const active=game.enemyWaves.find(front=>front.castId===wave.castId&&front.stepIndex===wave.stepIndex);
    if(active)this.drawGatebreaker(active.front,wave.step,wave.launch,active.elapsed);
   }else this.drawWave(wave,wave.launch,Math.max(0,age));
   return true;
  });
 }
 clear(){this.waves=[];this.flights.clear();}
}
