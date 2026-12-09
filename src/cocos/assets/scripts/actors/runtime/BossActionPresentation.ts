import type {EnemyState} from '../../core/GameSession';
import {enemyCompletedBossStep,enemyMoveRecovery} from '../../combat/common/EnemyCombat';
import type {BossAppearance,EnemyAttackDef,EnemyAttackStep,EnemyCombatProfile} from '../../combat/data/EnemyCombat';

type BossBeat='prepare'|'contact'|'follow'|'travel'|'handoff'|'recover';
export type BossActionSample={
 moveId:string;castId:string;stepIndex:number;beat:BossBeat;progress:number;effort:number;
 strike:number;
 step:EnemyAttackStep;pose:EnemyAttackDef['pose'];
};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const settleEffort=.25;

/** Sample the simulation's current step and remaining time, including when
 * more than one simulation tick elapsed between rendered frames. */
export function sampleBossAction(enemy:EnemyState,profile:EnemyCombatProfile):BossActionSample|undefined{
 const c=enemy.combat,phase=enemy.phase;
 if(!c||enemy.hp<=0||enemy.bossReturning||!['windup','active','recovery'].includes(phase))return;
 const completed=enemyCompletedBossStep(c);
 const attack=profile.attacks[phase==='recovery'?completed?.moveId??'':c.moveId];
 const stepIndex=phase==='recovery'?completed?.stepIndex??c.stepIndex:c.stepIndex;
 const step=attack?.steps[stepIndex];
 if(!step||!profile.bossEncounter&&!step.bossCue)return;
 const sample=(beat:BossBeat,progress:number,effort:number,poseStep=step,strike=0,poseIndex=stepIndex):BossActionSample=>({
  moveId:attack.id,castId:c.castId,stepIndex:poseIndex,beat,progress,effort,strike,step:poseStep,pose:attack.pose,
 });
 if(phase==='recovery'){
  if(!completed)return;
  const progress=smooth(1-enemy.phaseTime/enemyMoveRecovery(c,attack,profile));
  return sample('recover',progress,mix(settleEffort,0,progress));
 }
 const elapsed=c.stepElapsed,duration=elapsed+enemy.phaseTime;
 if(phase==='windup'){
  const previous=completed?.moveId===attack.id&&completed.stepIndex<c.stepIndex?attack.steps[completed.stepIndex]:undefined;
  const handoff=previous?Math.min(.055,duration*.14):0;
  if(previous&&completed&&elapsed<handoff)return sample('handoff',elapsed/handoff,mix(settleEffort,0,smooth(elapsed/handoff)),previous,0,completed.stepIndex);
  const progress=clamp((elapsed-handoff)/Math.max(.001,duration-handoff));
  // The feet take weight before release. Uncoil toward the contact pose over
  // the last third of the tell, with matching effort at the active boundary.
  const load=progress<.51?-smooth(progress/.51):mix(-1,.6,smooth((progress-.51)/.49));
  const travel=step.bossWindupMove;
  if(travel&&elapsed>(travel.start??0)+.025&&enemy.phaseTime>.075){
   const remaining=Math.hypot(enemy.x-c.origin.x,enemy.z-c.origin.z);
   const distance=Math.max(0,travel.distance-remaining);
   if(remaining>.08&&distance>.03)return sample('travel',distance,load);
  }
  return sample('prepare',progress,load);
 }
 // The first active sample is the release pose. Let the body finish the same
 // stroke as the wave/projectile spawns, then settle into the next action.
 const strike=Math.min(.075,duration*.32);
 const finish=Math.min(.085,duration*.33);
 const active=clamp(elapsed/Math.max(.001,duration));
 const effort=elapsed<strike?mix(.6,1,smooth(elapsed/strike)):
  mix(1,settleEffort,smooth((elapsed-strike)/Math.max(.001,duration-strike)));
 const move=step.selfMove;
 if(move?.mode==='visibleReposition'&&!profile.movement.stationary&&elapsed>=strike&&elapsed<move.duration-.07){
  const travel=Math.hypot(enemy.x-c.origin.x,enemy.z-c.origin.z);
  if(travel>.08)return sample('travel',travel,effort,step,active);
 }
 // A shield rush or leap stays in its driven pose until it brakes. A miss
 // and a hit follow the same motion trajectory.
 const followAt=move?.mode==='charge'?Math.max(finish,duration*.70):finish;
 const settledAt=move?.mode==='charge'?duration*.91:Math.min(.27,duration*.72);
 if(elapsed<=followAt)return sample('contact',0,effort,step,active);
 return sample('follow',smooth((elapsed-followAt)/Math.max(.001,settledAt-followAt)),effort,step,active);
}

export function bossActionPose(motion:BossActionSample,hasClip:(pose:string)=>boolean,glides=false){
 const {step}=motion;
 // An authored attack pose can carry the weapon through its own footwork.
 if(step.bossFlatPose&&hasClip(step.bossFlatPose))return step.bossFlatPose;
 if(motion.beat==='travel'&&!glides){
  if(hasClip('run'))return 'run';
  if(hasClip('walk'))return 'walk';
 }
 const variant=step.bossPoseVariant===undefined?undefined:`attack_sword_step${step.bossPoseVariant}`;
 const casting=step.bossCue==='chains'||step.bossCue==='volley'||step.bossCue==='vent'&&step.element==='fire';
 const requested=step.bossCue==='heal'?'interact':casting?'spell':motion.pose;
 if(variant&&hasClip(variant))return variant;
 if(hasClip(requested))return requested;
 if(step.bossCue==='heal'&&hasClip('spell'))return 'spell';
 return hasClip('attack_sword')?'attack_sword':'idle';
}

/** Contact and recovery anchors come from each renderer's own source clips. */
export function bossActionFraction(motion:BossActionSample,ready:number,contact:number,settle:number,travelClip=true){
 switch(motion.beat){
  case 'prepare':{
   return mix(ready*smooth(motion.progress/.48),Math.max(ready,contact-.00001),smooth((motion.progress-.65)/.35));
  }
  case 'contact':return contact;
  case 'follow':return mix(contact,settle,motion.progress);
  case 'travel':return travelClip?motion.progress%1:ready;
  case 'handoff':return settle;
  case 'recover':return mix(settle,1,motion.progress);
 }
}

export const BOSS_GUARD_STEP_METRES=.38;

export function flatBossTransition(clips:NonNullable<BossAppearance['flatTransitions']>,enemy:EnemyState,
 motion:BossActionSample|undefined,step:EnemyAttackStep|undefined,walking:boolean,walkDistance:number){
 if(walking){
  if(clips.start&&walkDistance<BOSS_GUARD_STEP_METRES)return {clip:clips.start,progress:walkDistance/BOSS_GUARD_STEP_METRES};
  return;
 }
 if(!motion)return;
 const elapsed=enemy.combat?.stepElapsed??0,phase=enemy.phase;
 const fraction=clamp(elapsed/Math.max(.001,elapsed+enemy.phaseTime));
 if(phase==='recovery'||motion.beat==='handoff'){
  const released=motion.step;
  if(released.selfMove?.mode==='charge'&&clips.chargeRecover)
   return {clip:clips.chargeRecover,progress:motion.beat==='handoff'?0:clamp(motion.progress*1.6)};
  if(clips.chargeFollow&&released.bossCue==='shockwave'&&motion.stepIndex>0)
   return {clip:clips.chargeFollow,progress:1};
  const clip=released.bossCue==='sweep'?clips.sweep:released.bossCue==='volley'?clips.volley:undefined;
  if(clip)return {clip,progress:1};
 }
 if(step?.selfMove?.mode==='charge'){
  const progress=phase==='windup'?Math.min(.4999,fraction*.5):.5+fraction*.5;
  return {clip:clips.charge,progress};
 }
 if(clips.chargeFollow&&step?.bossCue==='shockwave'&&motion.stepIndex>0){
  const progress=phase==='windup'?Math.min(.5999,fraction*.6):.6+fraction*.4;
  return {clip:clips.chargeFollow,progress};
 }
 const clip=step?.bossCue==='sweep'?clips.sweep:step?.bossCue==='volley'?clips.volley:undefined;
 if(clip&&step){
  const hold=Math.min(.085,step.active*.50);
  const duration=elapsed+enemy.phaseTime;
  if(phase==='windup'){
   // The final .14 of the clip is the downswing. Give it time before the contact event.
   const stroke=Math.min(.175,duration*.42);
   const apex=duration-stroke;
   const prepareElapsed=motion.beat==='prepare'?duration*motion.progress:elapsed;
   const progress=prepareElapsed<apex?.36*prepareElapsed/Math.max(.001,apex):.36+.14*clamp((prepareElapsed-apex)/Math.max(.001,stroke));
   return {clip,progress:Math.min(.4999,progress)};
  }
  const follow=clamp((elapsed-hold)/Math.max(.001,duration-hold));
  return {clip,progress:.5+follow*.5};
 }
}
