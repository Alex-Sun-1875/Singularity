import {Vec3} from 'cc';
import type {Point,GameEvent} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyGuardContactAge,enemyHurtRadius,enemyProfile,enemyStepGuard,GUARD_BRACE_SECONDS,GUARD_CONTACT_SECONDS,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../combat/data/EnemyCombat';
import {sampleBossAction} from '../../../../../actors/runtime/BossActionPresentation';
import {ease,unit} from '../../../../../combat/runtime/BossGroundEffects';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {GARETH_CHARGE,GARETH_CHARGE_THROW_INDEX,GARETH_GUARD,GARETH_ID,GARETH_JAVELIN,GARETH_RETURN_CUT,GARETH_SABRE,GARETH_SABRE_ART,GARETH_SPEAR} from '../data/Gareth';

type ChargeTrail={origin:Point;last:Point;angle:number;castId:string;hoof:number};
type HoofPrint={at:Point;angle:number;start:number;flip:boolean;brake:boolean};
const FIRST_HOOF=.28,HOOF_STRIDE=1.02;
const DUST_LIFE=.42;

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

 private sabreWave(wave:GameSession['enemyWaves'][number],enemy:EnemyState,key:string){
  const {camera,ground,height,visible}=this.context,front=wave.front;
  const thickness=front.radius-front.innerRadius;
  if(!camera||thickness<.018)return;
  const reverse=wave.stepId===GARETH_RETURN_CUT;
  const {right,up}=camera.node;
  let blade=this.sabreTips.get(key);
  if(!blade){
   const {contactTip,origin,unitsPerPixel}=GARETH_SABRE_ART;
   const flip=Math.sign(Math.sin(enemy.angle)*right.x+Math.cos(enemy.angle)*right.z)||1;
   blade=this.context.paintedPoint?.(enemy.id,reverse?'sabreReturnTip':'sabreTip')??new Vec3(enemy.x,height(enemy),enemy.z)
    .add(right.clone().multiplyScalar((contactTip[0]-origin[0])*unitsPerPixel*flip*(reverse?-1:1)))
    .add(up.clone().multiplyScalar((origin[1]-contactTip[1])*unitsPerPixel));
   this.sabreTips.set(key,blade);
  }
  const center=local(front,front.angle,0,front.radius),elapsed=wave.elapsed;
  const alignment=1-ease(elapsed/.14);
  const offset=blade.clone().subtract(new Vec3(center.x,height(center)+.68,center.z)).multiplyScalar(alignment);
  const arc=front.angleDegrees*Math.PI/180,progress=elapsed/wave.duration;
  const opacity=Math.min(1,.55+thickness/.30)*(1-.90*ease((progress-.72)/.28));
  ground.grid('garethSabreWave',16,6,opacity,reverse,(u,v,p)=>{
   // Register the narrow feathered steel edge to the advancing fan rather
   // than painting a billboard across the line of sight at the front's midpoint.
   const du=u-.22694,dv=v-.56445;
   const spread=du*.58281+dv*.76534,stroke=(-du*2.73160+dv*2.08015)*.46;
   const yaw=front.angle+(reverse?-1:1)*arc*Math.max(-.5,Math.min(.5,spread));
   const radius=front.radius-thickness*unit(.25+stroke);
   const at=local(front,yaw,0,radius);
   p.set(at.x+offset.x,height(at)+.68+.24*stroke+offset.y,at.z+offset.z);
  },'#ffffff',p=>visible(front,p),{coverage:(_p,u,v)=>{
   const spread=(u-.22694)*.58281+(v-.56445)*.76534;
   return ease((.5-Math.abs(spread))/.12);
  }});
  // A fine crest leaves the painted tip with the same displacement as the
  // existing travelling wave. Do not emit a second fan at the rider.
  if(!this.context.reducedMotion())ground.grid('steelSlash',16,3,opacity*.93,false,(u,v,p)=>{
   const yaw=front.angle+(reverse?-1:1)*arc*(u-.5);
   const r=front.radius-thickness*v;
   const at=local(front,yaw,0,r);
   p.set(at.x+offset.x,height(at)+.85+.35*(.5-u)-.25*v+offset.y,at.z+offset.z);
  },'#ffffff',p=>visible(front,p),{frame:progress<.28?0:progress<.72?1:2});
 }

 private guardBlade(enemy:EnemyState,braced=false){
  const {camera,height}=this.context;
  if(!camera)return;
  const {right,up,forward}=camera.node,{origin,unitsPerPixel}=GARETH_SABRE_ART;
  const painted=this.context.paintedPoint?.(enemy.id,braced?'guardBrace':'guardBlade');
  if(painted)return painted.subtract(forward.clone().multiplyScalar(.58));
  // Original front diagonal from the approved full-body atlas.
  const x=((braced?293:299)-origin[0])*unitsPerPixel,y=(origin[1]-129)*unitsPerPixel,depth=.58;
  return new Vec3(enemy.x+right.x*x+up.x*y-forward.x*depth,height(enemy)+right.y*x+up.y*y-forward.y*depth,enemy.z+right.z*x+up.z*y-forward.z*depth);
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
  const {camera,ground}=this.context,blade=this.guardBlade(enemy,age>=GUARD_CONTACT_SECONDS);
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
   if(wave.stepId!==GARETH_SABRE&&wave.stepId!==GARETH_RETURN_CUT)continue;
   const enemy=game.state.enemies.find(owner=>owner.id===wave.ownerId&&owner.bossId===GARETH_ID&&owner.hp>0&&!owner.bossReturning);
   if(!enemy||dist(wave.front,game.state.player)>18)continue;
   const key=`${wave.castId}:${wave.stepIndex}`;
   activeSabres.add(key);
   this.sabreWave(wave,enemy,key);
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
    const at=local(enemy,trail.angle,0,.27);
    if(distance>.12&&this.context.visible(enemy,at))this.dust.push({at,angle:trail.angle,start:now,flip:false,brake:true});
    this.trails.delete(id);
   }else trail.last={x:enemy.x,z:enemy.z};
  }
  this.dust=this.dust.filter(puff=>now-puff.start<DUST_LIFE);
  for(const {at,angle,start,flip,brake} of this.dust){
   const t=Math.max(0,(now-start)/DUST_LIFE),size=(brake?1.30:.94)*(1+.45*t);
   this.context.ground.stamp('garethHoof',at,angle+Math.PI/2,size,size*.78,.95*(1-t)**1.45,flip);
  }
 }

 clear(){this.trails.clear();this.spearGrips.clear();this.sabreTips.clear();this.dust=[];}

 private spearHand(at:Point,px:number,py:number){
  const {camera,height}=this.context;
  const hand=new Vec3(at.x,height(at)+GARETH_SPEAR.gripHeight,at.z);
  if(!camera)return hand;
  const {right,up,forward}=camera.node,{origin}=GARETH_SPEAR,unit=GARETH_SABRE_ART.unitsPerPixel;
  hand.set(at.x,height(at),at.z);
  hand.add(right.clone().multiplyScalar((px-origin[0])*unit));
  hand.add(up.clone().multiplyScalar((origin[1]-py)*unit));
  return hand.subtract(forward.clone().multiplyScalar(.20));
 }

 private spearTarget(target:Point){
  return new Vec3(target.x,this.context.height(target)+GARETH_SPEAR.hitHeight,target.z);
 }

 private drawSpear(grip:Vec3,direction:Vec3){
  const {ground,camera}=this.context,{length,width,gripFraction}=GARETH_SPEAR;
  const side=camera?Vec3.cross(new Vec3(),direction,camera.node.forward):new Vec3(direction.z,0,-direction.x);
  if(side.lengthSqr()<1e-8)side.set(1,0,0);
  side.normalize();
  ground.grid('garethSpear',2,2,1,false,(u,v,p)=>{
   const along=(u-gripFraction)*length,across=(v-.5)*width;
   p.set(grip.x+direction.x*along+side.x*across,grip.y+direction.y*along+side.y*across,grip.z+direction.z*along+side.z*across);
  });
 }

 private aimSpear(enemy:EnemyState){
  const combat=enemy.combat;
  if(enemy.phase!=='windup'||!combat)return;
  const profile=enemyProfile(enemy),motion=profile&&sampleBossAction(enemy,profile);
  if(motion?.beat!=='prepare'||motion.step.id!==GARETH_JAVELIN)return;
  const {aimHands,releaseSample}=GARETH_SPEAR;
  const isReload=motion.step.id===GARETH_JAVELIN&&motion.stepIndex>0;
  const ready=this.paintedGrip(enemy.id,'spearGrip');
  const sample=releaseSample*motion.progress;
  if(isReload&&!ready&&sample<12)return;
  const pose=aimHands.find(([start])=>start<=sample);
  // The shared idle cell already contains the horizontally carried spear.
  if(!ready&&!pose)return;
  const hand=ready??this.spearHand(enemy,pose![1],pose![2]);
  this.drawSpear(hand,this.spearTarget(combat.target).subtract(hand).normalize());
 }

 private paintedGrip(id:string,name:string){
  const hand=this.context.paintedPoint?.(id,name);
  const forward=this.context.camera?.node.forward;
  return hand&&forward?hand.subtract(forward.clone().multiplyScalar(.20)):hand;
 }

 projectile(projectile:ProjectileState){
  if(projectile.enemyMoveId!==GARETH_JAVELIN&&
   !(projectile.enemyMoveId===GARETH_CHARGE&&projectile.enemyStepIndex===GARETH_CHARGE_THROW_INDEX))return false;
  const {origin,target,angle}=projectile;
  const {ground}=this.context;
  const {gripHeight,gripFraction,length,width,tipOffset,releaseHand}=GARETH_SPEAR;
  if(!origin||!target){
   ground.releaseFlight('garethSpear',projectile,angle,gripHeight,length,width,1,.999);
   return true;
  }
  let launch=this.spearGrips.get(projectile.id);
  if(!launch){
   launch=(projectile.enemyId&&this.paintedGrip(projectile.enemyId,'spearRelease'))||
    this.spearHand(local(origin,angle,0,-tipOffset),...releaseHand);
   this.spearGrips.set(projectile.id,launch);
  }
  const grip=launch.clone();
  const line=this.spearTarget(target).subtract(grip),direction=line.clone().normalize();
  // Move the rendered tip from the animated hand to the same locked target
  // the gameplay ray reaches. Extend that straight path on an evaded shot.
  const travel=dist(origin,projectile)/Math.max(.01,dist(origin,target));
  grip.add(direction.clone().multiplyScalar((line.length()-(1-gripFraction)*length)*travel));
  this.drawSpear(grip,direction);
  return true;
 }
}
