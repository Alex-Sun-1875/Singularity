import type {GameEvent,Point} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyActiveGeometry,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../combat/data/EnemyCombat';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {THUNDER_COLORS} from '../../../../../combat/runtime/SkillEnergyStrokes';
import {FEEDBACK_PALETTE} from '../../../../../shared/ui/FeedbackPalette';
import {BridgeWardenGround} from './BridgeWardenGround';

const HEAL=FEEDBACK_PALETTE['state.success'];
type WardenWaterCue={ownerId:string;geometry:EnemyResolvedGeometry;at:number}&(
 {kind:'sweep';reverse:boolean}|
 {kind:'lane';reach:number;opacity:number}|
 {kind:'wave';inner:number});

export class BridgeWardenEffects implements BossVisuals {
 private readonly wardenWater=new Map<string,WardenWaterCue>();
 readonly surface:BridgeWardenGround;
 constructor(private readonly context:BossVisualContext){this.surface=new BridgeWardenGround(context);}

 active(e:EnemyState,step:EnemyAttackStep,progress:number){
  this.wardenActive(e,step,progress);
  return true;
 }

 release(e:EnemyState,step:EnemyAttackStep,event:GameEvent,g:EnemyResolvedGeometry|undefined,from:Point,angle:number){
  if(step.bossCue==='sweep'&&g?.kind==='fan')this.wardenWater.set(`${event.castId}:${event.stepIndex}`,{
   kind:'sweep',ownerId:e.id,geometry:g,at:this.context.now(),reverse:step.id==='return-sweep',
  });
  if(step.projectile)this.context.host.burst('spark',local(from,angle,.24,.59),.78,this.context.reducedMotion()?1:3,.40,THUNDER_COLORS.core);
  return true;
 }

 healed(e:EnemyState){this.context.host.burst('heal',local(e,e.angle,-.20,.31),.42,this.context.reducedMotion()?1:4,.67,HEAL);}
 projectile(p:ProjectileState,length:number){
  if(p.enemyElement!=='lightning')return false;
  this.surface.wardenArcBolt(p,p.angle,.71,Math.min(1.25,length),Math.max(.37,(p.enemyRadius??.24)*1.68));
  return true;
 }
 clear(){this.wardenWater.clear();}

 private wardenActive(e:EnemyState,step:EnemyAttackStep,progress:number){
  const c=e.combat!,g=c.geometry[0];
  if(!g||step.projectile||step.bossCue==='sweep'||step.bossCue==='heal')return;
  const key=`${c.castId}:${c.stepIndex}`,visible=(p:Point)=>this.context.visible(g,p);
  const front=enemyActiveGeometry(g,step,c.stepElapsed);
  if(step.bossCue==='rush'){
   const reach=Math.min(2.25,dist(e,c.origin));
   if(reach<=.10)return;
   const origin=local(e,g.angle,0,-reach);
   const lane={...g,...origin,length:reach,width:front.radius>0?2*front.radius:g.width};
   const opacity=step.id==='shield-push'?.87:.72;
   this.surface.wardenWetLane(lane,reach,opacity,p=>this.context.visible(e,p));
   this.wardenWater.set(key,{kind:'lane',ownerId:e.id,geometry:lane,at:this.context.now(),reach,opacity:opacity*.78});
   return;
  }
  if(step.bossCue==='fault'){
   this.surface.wardenWetLane(g,front.length,.78,visible);
   this.context.ground.releaseLane('wardenSurge',g,front.length,progress,visible,.52);
   this.wardenWater.set(key,{kind:'lane',ownerId:e.id,geometry:{...g},at:this.context.now(),reach:front.length,opacity:.66});
   return;
  }
  if(front.kind==='ring'&&(step.bossCue==='shockwave'||step.bossCue==='vent')){
   const inner=g.kind==='ring'?g.innerRadius:0;
   if(inner>0&&progress<.57){
    const splash={...g,kind:'rectangle' as const,width:1.48,length:inner};
    this.surface.wardenWetLane(splash,inner,.68*(1-progress/.57),visible);
   }
   this.surface.wardenWave(front,inner,progress,visible);
   this.wardenWater.set(key,{kind:'wave',ownerId:e.id,geometry:front,at:this.context.now(),inner});
  }
 }

 update(game:GameSession){
  for(const [key,cue] of this.wardenWater){
   const owner=game.state.enemies.find(e=>e.id===cue.ownerId);
   const age=this.context.now()-cue.at,lifetime=cue.kind==='sweep'?.61:.52;
   if(!owner||owner.bossReturning||age<0||age>=lifetime){this.wardenWater.delete(key);continue;}
   const g=cue.geometry,visible=(p:Point)=>this.context.visible(g,p);
   if(dist(g,game.state.player)>18)continue;
   if(cue.kind==='sweep')this.surface.wardenSweep(g,age,cue.reverse,visible);
   else if(age>0){
    const fade=(1-age/lifetime)**1.6;
    if(cue.kind==='wave')this.surface.wardenWaveWake(g,cue.inner,.37*fade,visible);
    else this.surface.wardenWetLane(g,cue.reach,cue.opacity*fade,visible);
   }
  }
 }

}
