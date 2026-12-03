import type {EnemyAttackDef,EnemyAttackStep,EnemyCombatProfile,EnemyDamageElement,EnemyGeometry,EnemyProjectileDef} from './EnemyCombat';
import {combatText} from '../locales';
import {MAIN_STORY_BOSS_START_INTERVALS,mainStoryBoss} from '../../chapters/data/MainStoryBosses';

export const AREA_ACTIVE_SECONDS=.5;
const COMBO_GAP_SECONDS=.36;
export const BOSS_PHASE_THRESHOLDS=[.5,.25] as const;
export const BOSS_START_INTERVALS={
 standard:[2.45,2.30,2.15],
 heavy:[2.60,2.45,2.30],
 pursuit:[2.25,2.10,1.95],
} as const;
// Recovery after just the opening strike of a regular move.
export const BOSS_SINGLE_BEAT_RECOVERY=.55;
export const BOSS_CLOSE_TIMING={
 opening:[.50,.44,.34],followUp:[.38,.32,.36],
 finalThirdBeat:.46,
 short:{recovery:[.72,.66,.70],cooldown:[1,.85,.67]},
 combo:{recovery:[.96,.90,1.02],cooldown:[1,.88,.57]},
} as const;

export function useCloseCadence(attack:EnemyAttackDef,...fastSteps:number[]){
 attack.bossCadence=attack.steps.length===1?'short':'combo';
 attack.steps=attack.steps.map((beat,index)=>fastSteps.includes(index)?{...beat,bossFastTell:true}:beat);
}

export const closeFollowUp=(maxRange:number,maxTurnDegrees=42)=>({
 maxRange,maxAngleDegrees:125,maxTurnDegrees,
});
export const step=(id:string,windup:number,lock:number,baseDamage:number,geometry:EnemyGeometry,bossCue:EnemyAttackStep['bossCue'],extra:Partial<EnemyAttackStep>={}):EnemyAttackStep=>({
 id,windup,lock,baseDamage,geometry:[geometry],bossCue,active:baseDamage>0?AREA_ACTIVE_SECONDS:.18,element:'physical',
 maxHitsPerTarget:1,requiresLineOfSight:true,requiresSameLayer:true,targetTracking:'untilFinalLock',...extra,
});
export const fan=(radiusMetres:number,angleDegrees:number):EnemyGeometry=>({kind:'fan',origin:'caster',radiusMetres,angleDegrees});
export const lane=(lengthMetres:number,widthMetres:number):EnemyGeometry=>({kind:'rectangle',origin:'caster',lengthMetres,widthMetres});
export const ring=(radiusMetres:number,innerRadiusMetres:number):EnemyGeometry=>({kind:'ring',origin:'caster',radiusMetres,innerRadiusMetres});
export const target=(radiusMetres:number):EnemyGeometry=>({kind:'circle',origin:'lockedTarget',radiusMetres});

export const followWith=(phase:EnemyAttackStep,gap=COMBO_GAP_SECONDS):EnemyAttackStep=>({
 ...phase,windup:gap,lock:Math.min(gap,phase.lock),extendOffscreenWindup:false,
});

export const chargeStep=(id:string,windup:number,lock:number,damage:number,length:number,width:number,travel:number,stagger:number,extra:Partial<EnemyAttackStep>={})=>
 step(id,windup,lock,damage,lane(length,width),'rush',{
  active:travel,bossContactWidth:width,selfMove:{mode:'charge',distance:length,duration:travel,collisionStops:true,collisionStaggerSeconds:stagger},...extra,
 });

export function add(profile:EnemyCombatProfile,id:string,label:Parameters<typeof combatText>[0],steps:EnemyAttackStep[],maxRange:number,recovery:number,extra:Partial<EnemyAttackDef>={}){
 profile.attacks[id]={id,label:combatText(label),steps,minRange:0,maxRange,recovery,pose:'attack_sword',legacyKind:'swing',interruptible:false,...extra};
}

export const BOSS_RANGED_DISTANCE=6.5;
export const BOSS_PRESSURE_DISTANCE=5.5;
// Inside normal bow range the opening can cover the gap beyond the melee kit.
export const BOSS_PRESSURE_MIN_RANGE=3.2;
export const BOSS_PURSUIT_SPEED_BONUS=[.55,.80,1.05] as const;

export function setBossRangedAttack(profile:EnemyCombatProfile,attack:EnemyAttackDef){
 profile.bossTactics!.rangedAttackId=attack.id;
}

/** Alternate with the original ranged move. Each additional phase unlocks one beat. */
export function setBossRangedPressure(profile:EnemyCombatProfile,id:string,label:Parameters<typeof combatText>[0],
 opening:EnemyAttackStep,followUp:EnemyAttackStep,finisher:EnemyAttackStep,alternate?:EnemyAttackStep){
 const tactics=profile.bossTactics!;
 const primary=profile.attacks[tactics.rangedAttackId!];
 const reach=primary.maxRange;
 const beats=(alternate?[opening,followUp,finisher,alternate]:[opening,followUp,finisher]).map((beat,index):EnemyAttackStep=>({
  ...beat,bossPoseVariant:beat.bossPoseVariant??(index<2?index as 0|1:2),
  bossFollowUp:index===0?undefined:{
   minRange:3.6,maxRange:reach+.5,minPhase:index===1?1:2,
   otherwise:index===2&&alternate?'skip':undefined,...beat.bossFollowUp,
  },
 }));
 profile.attacks[id]={
  id,label:combatText(label),pose:primary.pose,legacyKind:primary.legacyKind,steps:beats,
  minRange:BOSS_PRESSURE_MIN_RANGE,maxRange:reach,recovery:1.08,cooldown:4.5,interruptible:true,
 };
 tactics.rangedPressureId=id;
}

export function pressureLines(id:string,reach:number,width:number,angles:readonly number[]=[0],element:EnemyDamageElement='physical',bossBrush?:EnemyAttackStep['bossBrush']){
 const line=lane(reach+.6,width);
 return step(id,.91,.76,angles.length===1?15:13,line,'fault',{
  active:.38,element,bossBrush,geometry:angles.map(angleOffsetDegrees=>({...line,angleOffsetDegrees})),
 });
}

export function pressureVolley(id:string,reach:number,speed:number,spreadDegrees:number,element:EnemyDamageElement,kind:EnemyProjectileDef['kind']='spell'){
 const radius=.30,range=reach+1.25;
 return step(id,.89,.76,13,lane(range,radius*2),'volley',{
  active:.22,element,projectile:{kind,speed,range,radius,count:3,spreadDegrees,element,collidesWithWalls:true,homing:false},
 });
}

export function pressureImpact(id:string,radius:number,element:EnemyDamageElement,sideOffset=0,lingerSeconds=0){
 const area=target(radius);
 return step(id,.94,.78,14,area,'vent',{
  active:.40,element,bossFireWall:element==='fire'?true:undefined,
  geometry:sideOffset?[{...area,offsetX:-sideOffset},{...area,offsetX:sideOffset}]:[area],
  zone:lingerSeconds?{duration:lingerSeconds,tickInterval:.65,tickBaseDamage:8,maxTicks:1,maxActivePerOwner:1,element,blocksMovement:false}:undefined,
 });
}

export function pressureRush(id:string,damage:number,distance:number,width:number){
 return chargeStep(id,.85,.85,damage,distance,width,.54,1.45,{
  bossFollowUp:{maxRange:distance+.55},bossEndsChain:true,
 });
}

export function addBossShot(profile:EnemyCombatProfile,id:string,label:Parameters<typeof combatText>[0],
 options:{reach:number;speed:number;damage:number;element:EnemyDamageElement;radius:number;poseVariant?:0|1|2}){
 const {reach,speed,damage,element,radius,poseVariant}=options;
 const range=reach+1.25;
 const shot=step('shot',.82,.44,damage,lane(range,radius*2),'volley',{
  active:.18,element,bossPoseVariant:poseVariant,
  projectile:{kind:'spell',speed,range,radius,count:1,spreadDegrees:0,element,collidesWithWalls:true,homing:false},
 });
 add(profile,id,label,[shot],reach,.92,{minRange:BOSS_RANGED_DISTANCE,cooldown:4.4,legacyKind:'shot',interruptible:true});
 setBossRangedAttack(profile,profile.attacks[id]);
}

export function setBossTurnTiming(profile:EnemyCombatProfile){
 profile.policy.idleBetweenMoves=0;
 profile.policy.offscreenTellSeconds=.76;
 profile.movement.speed*=1.18;
 profile.movement.turnRate=Math.max(7,profile.movement.turnRate);
}

/** Named encounters without a physical arena still use the same phase scheduler. */
export function setBossRotations(profile:EnemyCombatProfile,timing:keyof typeof BOSS_START_INTERVALS,signatureGap:number,
 [first,second,final]:[string[],string[],string[]]){
 profile.cycle=first;
 profile.halfHealth={...profile.halfHealth,threshold:BOSS_PHASE_THRESHOLDS[0],once:true};
 profile.bossTactics={signatureGap,startIntervals:BOSS_START_INTERVALS[timing],secondPhaseCycle:second,finalPhaseCycle:final};
 setBossTurnTiming(profile);
}

/** Tune landed attacks without changing their tells, travel or cooldowns. */
export function setBossImpact(profile:EnemyCombatProfile,ordinary:number,overrides:Readonly<Record<string,number>>){
 for(const move of Object.values(profile.attacks)){
  if(!move.saveOnly)move.bossImpactMultiplier=overrides[move.id]??ordinary;
 }
}

/** Limit new casts to the configured rotations and phase or ranged openers. */
export function useBossKit(profile:EnemyCombatProfile,rangedId:string,pressureId=rangedId){
 const tactics=profile.bossTactics!;
 const story=mainStoryBoss(profile.id);
 if(story)tactics.startIntervals=MAIN_STORY_BOSS_START_INTERVALS;
 tactics.rangedAttackId=rangedId;
 tactics.rangedPressureId=pressureId;
 const encounter=profile.bossEncounter,final=encounter?.finalPhase;
 const active=new Set([
  ...profile.cycle,...(encounter?.secondPhaseCycle??tactics.secondPhaseCycle??[]),
  ...(final?.cycle??tactics.finalPhaseCycle??[]),rangedId,pressureId,
  ...Object.values(profile.halfHealth?.followUpAfter??{}),
 ]);
 if(profile.halfHealth?.queuedAttackId)active.add(profile.halfHealth.queuedAttackId);
 if(final?.opener)active.add(final.opener);
 for(const attack of Object.values(profile.attacks)){
  if(!active.has(attack.id))attack.saveOnly=true;
 }
}

/** Keep the opening and unlock one additional close beat per phase. */
export function stageBossCombo(attack:EnemyAttackDef){
 attack.steps=attack.steps.map((beat,index)=>index===0?beat:{
  ...beat,bossFollowUp:{...beat.bossFollowUp,minPhase:index===1?1:2},
 });
}

export function addCloseMove(profile:EnemyCombatProfile,id:string,label:Parameters<typeof combatText>[0],reach:number,cooldown:number,beats:EnemyAttackStep[]){
 const steps=beats.map((beat,index):EnemyAttackStep=>index?{
  ...beat,extendOffscreenWindup:false,bossFollowUp:beat.bossFollowUp??closeFollowUp(reach+.35),bossPoseVariant:beat.bossPoseVariant??(index===1?1:2),
 }:beat);
 add(profile,id,label,steps,reach,steps.length===1?.53:.74,{cooldown,interruptible:true});
 useCloseCadence(profile.attacks[id],...steps.map((_,index)=>index));
}

export function encounter(profile:EnemyCombatProfile,arenaRadius:number,scale:number,accent:string,cycle:string[],secondPhaseCycle:string[],opener:string){
 profile.bossEncounter={arenaRadius,scale,accent,secondPhaseCycle};
 profile.cycle=cycle;
 // Keep legacy queued move IDs valid for saves. New phases use their own rotation.
 profile.halfHealth={threshold:BOSS_PHASE_THRESHOLDS[0],once:true,queuedAttackId:opener};
 setBossTurnTiming(profile);
 profile.source.adapterTuning.push('Three encounter rotations with independent windups, final locks and punish windows. Existing move IDs remain valid for saved encounters.');
}

export function rush(attack:EnemyAttackDef,timing:{windup:number;lock:number;travel:number;recovery:number;cooldown:number},distance?:number){
 const {windup,lock,travel,recovery,cooldown}=timing;
 const phase=attack.steps[0],move=phase.selfMove!;
 Object.assign(attack,{recovery,cooldown});
 if(distance!==undefined)attack.maxRange=distance+.28;
 const collisionStaggerSeconds=distance===undefined?move.collisionStaggerSeconds:1.7;
 Object.assign(phase,{windup,lock,active:travel,bossCue:'rush',
  selfMove:{...move,distance:distance??move.distance,duration:travel,collisionStaggerSeconds},
 });
}

export function retime(attack:EnemyAttackDef,windup:number,lock:number,recovery:number){
 Object.assign(attack.steps[0],{windup,lock});
 attack.recovery=recovery;
}

export function finalPhase(profile:EnemyCombatProfile,label:Parameters<typeof combatText>[0],opening:EnemyAttackStep,followUp:EnemyAttackStep,maxRange:number,extra:Partial<EnemyAttackDef>={}){
 const boss=profile.bossEncounter!;
 add(profile,'last-stand','boss.heal',[
  step('heal',1.22,0,0,{kind:'none',origin:'caster'},'heal',{selfHealFraction:.08}),
 ],18,.62,{pose:'interact',interruptible:true});
 add(profile,'final-combo',label,[opening,followWith(followUp,followUp.windup)],maxRange,1.0,{cooldown:7.0,bossSignature:true,...extra});
 boss.finalPhase={threshold:BOSS_PHASE_THRESHOLDS[1],cycle:['final-combo',...boss.secondPhaseCycle],opener:'last-stand'};
}
