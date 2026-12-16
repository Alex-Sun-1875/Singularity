import {Vec3} from 'cc';
import type {Point,GameEvent} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyGuardContactAge,enemyHurtRadius,enemyProfile,enemyStepGuard,GUARD_BRACE_SECONDS,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../data/combat/EnemyCombat';
import {sampleBossAction} from '../../../../../actors/runtime/BossActionPresentation';
import {ease,unit} from '../../../../../combat/runtime/BossGroundEffects';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {GARETH_CHARGE,GARETH_CHARGE_THROW_INDEX,GARETH_GUARD,GARETH_ID,GARETH_JAVELIN,GARETH_RETURN_CUT,GARETH_RIPOSTE,GARETH_SABRE,GARETH_SPEAR,GARETH_STOMP} from '../../../../../data/chapters/chapter-03/bosses/sunken-harbor-knight/Gareth';

type ChargeTrail={origin:Point;last:Point;angle:number;castId:string;hoof:number};
type HoofPrint={at:Point;angle:number;start:number;flip:boolean;brake:boolean};
const FIRST_HOOF=.28,HOOF_STRIDE=1.02;
const DUST_LIFE=.28;

export class GarethEffects implements BossVisuals {
 private readonly trails=new Map<string,ChargeTrail>();
 private readonly spearGrips=new Map<string,Vec3>();
 private readonly sabreTips=new Map<string,Vec3>();
 private dust:HoofPrint[]=[];

 constructor(private readonly context:BossVisualContext){}

 active(_enemy:EnemyState,step:EnemyAttackStep){
  return !!step.waveTravel||step.id===GARETH_JAVELIN||step.id===GARETH_CHARGE||step.id===GARETH_GUARD;
 }
 release(enemy:EnemyState,step:EnemyAttackStep,event:GameEvent,_geometry:EnemyResolvedGeometry|undefined,from:Point,angle:number){
  if(step.id===GARETH_CHARGE&&typeof event.castId==='string'){
   this.trails.set(enemy.id,{origin:from,last:from,angle,castId:event.castId,hoof:0});
   return true;
  }
  return !!step.waveTravel||step.id===GARETH_JAVELIN||step.id===GARETH_GUARD;
 }

 private breaker(wave:GameSession['enemyWaves'][number],enemy:EnemyState,key:string){
  const {ground,height,visible}=this.context,front=wave.front;
  const thickness=front.radius-front.innerRadius;
  if(thickness<.018)return;
  const reverse=wave.stepId===GARETH_RETURN_CUT,stomp=wave.stepId===GARETH_STOMP;
  const arc=front.angleDegrees*Math.PI/180,progress=wave.elapsed/wave.duration;
  const opacity=Math.min(1,.55+thickness/.30)*(1-.92*ease((progress-.64)/.36));
  if(stomp){
   const lift=.60*Math.sin(Math.PI*progress);
   ground.grid('garethBreaker',24,5,opacity,false,(u,v,p)=>{
    const at=local(front,front.angle+arc*(u-.5),0,front.radius-thickness*v);
    p.set(at.x,height(at)+.06+lift*(1-v),at.z);
   },'#ffffff',p=>visible(front,p));
   return;
  }
  const offset=new Vec3();
  if(wave.elapsed<.085){
   const tip=this.sabreTips.get(key)??this.context.paintedPoint?.(enemy.id,reverse?'sabreReturnTip':'sabreTip');
   if(tip){
    this.sabreTips.set(key,tip);
    const center=local(front,front.angle,0,front.radius);
    offset.set(tip).subtract(new Vec3(center.x,height(center)+.68,center.z)).multiplyScalar(1-ease(wave.elapsed/.085));
   }
  }
  // The original crescent runs diagonally across a square. Register its
  // long axis to the fan and its narrow silver edge to the damage front.
  const span=(reverse?-1:1)*arc;
  const along=(u:number,v:number)=>(u-.22694)*.58281+(v-.56445)*.76534;
  ground.grid('garethSabreWave',16,6,opacity,false,(u,v,p)=>{
   const stroke=(-(u-.22694)*2.73160+(v-.56445)*2.08015)*.46;
   const yaw=front.angle+span*(unit(.5+along(u,v))-.5);
   const at=local(front,yaw,0,front.radius-thickness*unit(.25+stroke));
   p.set(at.x+offset.x,height(at)+.68+.24*stroke+offset.y,at.z+offset.z);
  },'#ffffff',p=>visible(front,p),{coverage:(_p,u,v)=>ease((.5-Math.abs(along(u,v)))/.12)});
  if(!this.context.reducedMotion()){
   ground.grid('steelSlash',16,3,opacity*.93,false,(u,v,p)=>{
    const at=local(front,front.angle+span*(u-.5),0,front.radius-thickness*v);
    p.set(at.x+offset.x,height(at)+.85+.35*(.5-u)-.25*v+offset.y,at.z+offset.z);
   },'#ffffff',p=>visible(front,p),{frame:progress<.28?0:progress<.72?1:2});
  }
 }

 private guardBlade(enemy:EnemyState){
  const painted=this.context.paintedPoint?.(enemy.id,'guardBlade'),camera=this.context.camera;
  if(painted&&camera)return painted.subtract(camera.node.forward.clone().multiplyScalar(.38));
 }

 arrowIntercept(enemy:EnemyState,p:ProjectileState){
  const step=enemyStepGuard(enemy,p.angle);
  if(step?.id!==GARETH_GUARD||!this.context.visible(p,enemy))return;
  const sin=Math.sin(p.angle),cos=Math.cos(p.angle),dx=enemy.x-p.x,dz=enemy.z-p.z;
  const side=dx*cos-dz*sin,radius=enemyHurtRadius(enemy)+(p.skillId?(p.width??.3)/2:.15);
  const chord=radius*radius-side*side;
  if(chord<=0)return;
  const distance=dx*sin+dz*cos-Math.sqrt(chord);
  if(distance<0||distance>p.remaining)return;
  const travel=distance/p.speed,startsIn=enemy.phase==='windup'?enemy.phaseTime:0;
  const endsIn=enemy.phase==='windup'?startsIn+step.active:enemy.phaseTime;
  if(travel<startsIn||travel>endsIn)return;
  const blade=this.guardBlade(enemy);
  if(blade)return {blade,distance};
 }

 private guardContact(enemy:EnemyState,age:number){
  const {camera,ground}=this.context,blade=this.guardBlade(enemy);
  if(!camera||!blade)return;
  const {right,up}=camera.node,t=age/GUARD_BRACE_SECONDS;
  const draw=(cell:'garethGuardSparks'|'garethGuardGlint',pivotX:number,pivotY:number,size:number,opacity:number)=>{
   ground.grid(cell,2,2,opacity,false,(u,v,p)=>{
    const x=(u-pivotX/256)*size,y=(pivotY/256-v)*size;
    p.set(blade.x+right.x*x+up.x*y,blade.y+right.y*x+up.y*y,blade.z+right.z*x+up.z*y);
   });
  };
  draw('garethGuardSparks',48,134,.79+.26*t,1-t**.82);
  draw('garethGuardGlint',123,136,.69,1-ease(age/.16));
 }

 update(game:GameSession){
  const now=this.context.now();
  for(const id of this.spearGrips.keys())if(!game.state.projectiles.some(p=>p.id===id))this.spearGrips.delete(id);
  const activeSabres=new Set<string>();
  for(const wave of game.enemyWaves){
   if(wave.stepId!==GARETH_SABRE&&wave.stepId!==GARETH_RETURN_CUT&&wave.stepId!==GARETH_STOMP&&wave.stepId!==GARETH_RIPOSTE)continue;
   const enemy=game.state.enemies.find(owner=>owner.id===wave.ownerId&&owner.bossId===GARETH_ID&&owner.hp>0&&!owner.bossReturning);
   if(!enemy||dist(wave.front,game.state.player)>18)continue;
   const key=`${wave.castId}:${wave.stepIndex}`;
   activeSabres.add(key);
   this.breaker(wave,enemy,key);
  }
  for(const key of this.sabreTips.keys())if(!activeSabres.has(key))this.sabreTips.delete(key);
  for(const enemy of game.state.enemies){
   if(enemy.bossId!==GARETH_ID||enemy.hp<=0||enemy.bossReturning)continue;
   this.aimSpear(enemy);
   const guardAge=enemyGuardContactAge(enemy,now);
   if(guardAge!==undefined&&guardAge<GUARD_BRACE_SECONDS)this.guardContact(enemy,guardAge);
  }
  for(const [id,trail] of this.trails){
   const enemy=game.state.enemies.find(e=>e.id===id);
   if(!enemy||enemy.hp<=0||enemy.bossReturning||enemy.combat?.castId!==trail.castId){this.trails.delete(id);continue;}
   const distance=dist(trail.origin,enemy),stopping=enemy.phase!=='active';
   while(distance>=FIRST_HOOF+trail.hoof*HOOF_STRIDE){
    const step=trail.hoof++,flip=step%2===1;
    const hoof=local(trail.origin,trail.angle,flip?.26:-.26,FIRST_HOOF+step*HOOF_STRIDE-.66);
    if(this.context.visible(trail.last,hoof))this.dust.push({at:hoof,angle:trail.angle,start:now,flip,brake:false});
   }
   if(stopping){
    if(distance>.12&&!this.context.reducedMotion())for(const side of [-1,1]){
     const at=local(enemy,trail.angle,side*.34,.26);
     if(this.context.visible(enemy,at))this.dust.push({at,angle:trail.angle+side*.45,start:now,flip:side<0,brake:true});
    }
    this.trails.delete(id);
   }else trail.last={x:enemy.x,z:enemy.z};
  }
  this.dust=this.dust.filter(puff=>now-puff.start<DUST_LIFE);
  for(const {at,angle,start,flip,brake} of this.dust){
   const t=Math.max(0,(now-start)/DUST_LIFE),size=(brake?1.02:.78)*(1+.58*t);
   this.context.ground.grid('garethHoof',4,2,(brake?1:.78)*(1-t)**1.35,flip,(u,v,p)=>{
    const splash=local(at,angle,(u-.5)*size,(brake?1:-1)*t*size*.32);
    const rise=(1-v)*size*(brake?.52:.34);
    p.set(splash.x,this.context.height(splash)+.04+rise,splash.z);
   });
  }
 }

 clear(){this.trails.clear();this.spearGrips.clear();this.sabreTips.clear();this.dust=[];}

 private spearTarget(target:Point){
  return new Vec3(target.x,this.context.height(target)+GARETH_SPEAR.hitHeight,target.z);
 }

 private drawSpear(grip:Vec3,direction:Vec3,travelled?:number){
  const {ground,camera}=this.context,{length,width,gripFraction}=GARETH_SPEAR;
  const side=camera?Vec3.cross(new Vec3(),direction,camera.node.forward):new Vec3(direction.z,0,-direction.x);
  if(side.lengthSqr()<1e-8)side.set(1,0,0);
  side.normalize();
  const point=(along:number,across:number,p:Vec3)=>{
   p.set(grip.x+direction.x*along+side.x*across,grip.y+direction.y*along+side.y*across,grip.z+direction.z*along+side.z*across);
  };
  // The pressure front is at (0.95, 0.50) in the painted cell. Pin it just
  // ahead of the metal point while the two wakes unfurl along the shaft.
  if(travelled!==undefined){
   const reduced=this.context.reducedMotion();
   const spread=reduced?0:ease(travelled/1.6);
   const crest=(1-gripFraction)*length+.21;
   const reach=length+.62+.48*spread,span=GARETH_SPEAR.radius*(2.14+.28*spread);
   ground.grid('garethSpearWake',16,3,reduced?.65:1,false,(u,v,p)=>{
    const behind=(.95-u)*reach;
    const taper=.45+.55*ease(behind/1.15);
    point(crest-behind,(.5-v)*span*taper,p);
   });
   // A broken, slightly uneven pair of inner streaks keeps the shaft readable.
   if(!reduced)for(const sign of [-1,1]){
    const trail=reach*(1+sign*.07);
    ground.grid('garethSpearStream',12,3,.91,false,(u,v,p)=>{
     const behind=(1-u)*trail;
     const taper=ease(behind/1.18);
     const bend=.10+.05*Math.sin(2*Math.PI*(u+sign*.055));
     point(crest-behind,sign*(.03+taper*(bend+.32*(.46-v))),p);
    },'#cce2ff');
   }
  }
  ground.grid('garethSpear',2,2,1,false,(u,v,p)=>point((u-gripFraction)*length,(v-.5)*width,p));
 }

 private aimSpear(enemy:EnemyState){
  const combat=enemy.combat;
  if(enemy.phase!=='windup'||!combat)return;
  const profile=enemyProfile(enemy),motion=profile&&sampleBossAction(enemy,profile);
  if(!motion||motion.step.id!==GARETH_JAVELIN||motion.beat==='handoff')return;
  // A sidestep keeps its aim. Only the raised gauntlet has a grip socket.
  const hand=this.paintedGrip(enemy.id,'spearGrip');
  if(!hand)return;
  this.drawSpear(hand,this.spearTarget(combat.target).subtract(hand).normalize());
 }

 private paintedGrip(id:string,name:string){
  const hand=this.context.paintedPoint?.(id,name);
  const forward=this.context.camera?.node.forward;
  return hand&&forward?hand.subtract(forward.clone().multiplyScalar(.20)):hand;
 }

 projectile(projectile:ProjectileState){
  if(projectile.enemyMoveId!==GARETH_JAVELIN&&
   !(projectile.enemyMoveId===GARETH_CHARGE&&projectile.enemyStepIndex===GARETH_CHARGE_THROW_INDEX)&&
   !(projectile.enemyMoveId===GARETH_GUARD&&projectile.enemyStepIndex===2))return false;
  const {origin,target,angle}=projectile;
  const {ground}=this.context;
  const {gripHeight,gripFraction,length,width,tipOffset}=GARETH_SPEAR;
  if(!origin||!target){
   ground.releaseFlight('garethSpear',projectile,angle,gripHeight,length,width,1,.999);
   return true;
  }
  let launch=this.spearGrips.get(projectile.id);
  if(!launch){
   const at=local(origin,angle,0,-tipOffset);
   launch=(projectile.enemyId&&this.paintedGrip(projectile.enemyId,'spearRelease'))||
    new Vec3(at.x,this.context.height(at)+gripHeight,at.z);
   this.spearGrips.set(projectile.id,launch);
  }
  const grip=launch.clone();
  const line=this.spearTarget(target).subtract(grip),direction=line.clone().normalize();
  // Move the rendered tip from the animated hand to the same locked target
  // the gameplay ray reaches. Extend that straight path on an evaded shot.
  const travel=dist(origin,projectile)/Math.max(.01,dist(origin,target));
  const travelled=(line.length()-(1-gripFraction)*length)*travel;
  grip.add(direction.clone().multiplyScalar(travelled));
  this.drawSpear(grip,direction,travelled);
  return true;
 }
}
