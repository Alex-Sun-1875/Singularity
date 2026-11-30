import {Vec3} from 'cc';
import type {GameEvent,Point} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import type {EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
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
  const {camera,ground,height,visible}=this.context,{shape,step}=wave;
  const travel=1-(1-Math.min(1,age/(step.active+.065)))**2;
  const end=local(shape,shape.angle,0,shape.radius-.22);
  const x=launch.x+(end.x-launch.x)*travel,z=launch.z+(end.z-launch.z)*travel;
  const y=launch.y+(height(end)+1.10-launch.y)*travel;
  const sin=Math.sin(shape.angle),cos=Math.cos(shape.angle);
  const maxSpan=Math.min(4.9,2*shape.radius*Math.sin(shape.angleDegrees*Math.PI/360)*.91);
  const span=maxSpan*(.47+.53*travel),depth=.57+.49*travel;
  const up=camera?.node.up;
  // Tilt the trailing brush away from the view ray so the crescent keeps
  // a visible cross-section when the locked attack points along the camera.
  const backLift=up&&(up.x*sin+up.z*cos)>.06?-.72:.72;
  const fadeStart=step.active*.98;
  const opacity=.98*(1-ease((age-fadeStart)/(step.active-fadeStart+waveFadeSeconds)));
  ground.grid('mordranAxeWave',10,3,opacity,false,(u,v,p)=>{
   const across=u-.5,back=(v-waveCrestV)*depth+across*across*.90;
   p.set(x+cos*across*span-sin*back,y+(v-waveCrestV)*backLift,z-sin*across*span-cos*back);
  },'#ffffff',p=>visible(shape,p));
 }

 update(game:GameSession){
  const {enemies,projectiles,time}=game.state;
  for(const id of this.flights.keys()){
   if(!projectiles.some(projectile=>projectile.id===id))this.flights.delete(id);
  }
  this.waves=this.waves.filter(wave=>{
   const age=time-wave.at;
   if(age>=wave.step.active+waveFadeSeconds)return false;
   const owner=enemies.find(enemy=>enemy.id===wave.ownerId);
   if(!owner||owner.hp<=0||owner.bossReturning)return false;
   wave.launch??=this.launchPoint(wave,owner);
   this.drawWave(wave,wave.launch,Math.max(0,age));
   return true;
  });
 }
 clear(){this.waves=[];this.flights.clear();}
}
