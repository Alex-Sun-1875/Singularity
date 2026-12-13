import type {BossWeaponHand,EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {add,BOSS_PHASE_THRESHOLDS,BOSS_START_INTERVALS,closeFollowUp,encounter,fan,lane,setBossImpact,step,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export const MORDRAN_SWEEP='sweep';
export const MORDRAN_CUTOFF='charge';
export const MORDRAN_THROW='mordran-axe-throw';
export const MORDRAN_CLEAVE='mordran-axe-crash';
export const MORDRAN_RAGE='mordran-rage';
export const MORDRAN_AXE={speed:25,range:18,radius:.37,height:2.06} as const;

/** Side encounters inherit the old captain's charge before Mordran is configured. */
export function prepareGreyCaptainTemplate(captain:EnemyCombatProfile){
 captain.route='profile';
 captain.recoveryDamageMultiplier=1.25;
 captain.staggerDamageMultiplier=1.35;
 captain.attacks.charge.interruptible=false;
 captain.attacks.short.interruptible=false;
 captain.source.adapterTuning.push('Early-chapter counterattack: recovery takes 25% more damage and stagger takes 35% more. Sweep remains interruptible; the original visibly anticipated straight charge and half-health follow-up are committed.');
}

export function configureGreyCaptain(captain:EnemyCombatProfile){
 // The weight transfer is painted into each pose. Keep boot registration
 // active without bending the helmets, metal hafts and blades with the torso.
 captain.bossAppearance={flatAsset:'captain/grey-full',skeletalAsset:'captain',
  flatHeadroom:{topMetres:4.78,captionLiftMetres:.85,nearMetres:5.5,fadeMetres:4},
  flatMotion:{reach:0,brace:0,twist:0}};
 captain.bossTactics={signatureGap:4.2,startIntervals:BOSS_START_INTERVALS.standard};
 captain.bossThrownWeapons=true;
 captain.movement.speed=2.86;
 captain.movement.preferredRange=2.10;
 captain.movement.awarenessRange=17;
 captain.recoveryDamageMultiplier=1.79;

 add(captain,MORDRAN_SWEEP,'boss.mordranAxes',[
  step('axe-low',.54,.31,12,fan(2.64,116),'sweep',{
   active:.15,sweepArc:'clockwise',bossFlatPose:'axe_low',bossRequiredWeapons:'either',extendOffscreenWindup:false,
  }),
  step('axe-diagonal',.24,.145,9,fan(3.02,132),'sweep',{
   active:.15,sweepArc:'counterclockwise',bossFlatPose:'axe_diagonal',bossRequiredWeapons:'both',
   bossFollowUp:{...closeFollowUp(3.23,36),maxAngleDegrees:95,allowHitDuringPreviousStepProtection:true},
   extendOffscreenWindup:false,
  }),
  step('axe-return',.36,.205,7,fan(2.56,112),'sweep',{
   active:.13,sweepArc:'clockwise',bossFlatPose:'axe_low',bossRequiredWeapons:'both',
   bossFollowUp:{...closeFollowUp(2.68),minPhase:2,maxAngleDegrees:76,allowHitDuringPreviousStepProtection:true},extendOffscreenWindup:false,
  }),
 ],3.02,1.04,{cooldown:.68,interruptible:true,bossRecoveryByPhase:[1.04,.98,1.02]});

 const cleaveLeft=step('axe-wide-left',.60,.30,11,fan(3.48,128),'sweep',{
  active:.21,sweepArc:'clockwise',bossFlatPose:'axe_wide_left',bossRequiredWeapons:'both',
  bossWindupMove:{mode:'forward',distance:.64,start:.08,duration:.24},extendOffscreenWindup:false,
 });
 const cleaveRight=step('axe-wide-right',.24,.155,9,fan(3.82,142),'sweep',{
  active:.20,sweepArc:'counterclockwise',bossFlatPose:'axe_wide_right',bossRequiredWeapons:'both',
  bossFollowUp:{...closeFollowUp(3.9,40),maxAngleDegrees:102,allowHitDuringPreviousStepProtection:true},extendOffscreenWindup:false,
 });
 const throwMinRange=5.15;
 const toss=(hand:BossWeaponHand)=>step('axe-'+hand,hand==='left'?.76:.35,hand==='left'?.35:.16,hand==='left'?16:10,
  {...lane(MORDRAN_AXE.range,.74),offsetX:hand==='left'?-.49:.49,offsetZ:.51,aimFromOffset:true},'volley',{
   active:.13,bossThrowWeapon:hand,bossRequiredWeapons:hand,bossFlatPose:'axe_throw_'+hand,bossLeadSeconds:hand==='left'?.69:.62,
   bossImpactMultiplier:hand==='left'?.37:.45,
   extendOffscreenWindup:false,projectile:{kind:'spell',speed:MORDRAN_AXE.speed,range:MORDRAN_AXE.range,radius:MORDRAN_AXE.radius,
    count:1,spreadDegrees:0,element:'physical',collidesWithWalls:true,homing:false,trackLaunch:true},
  });
 add(captain,MORDRAN_CUTOFF,'boss.mordranCutoff',[
  step('axe-cutoff',.65,.29,14,lane(15.8,1.76),'rush',{
   active:.47,bossLeadSeconds:.74,bossFlatPose:'axe_cutoff',extendOffscreenWindup:false,
   bossWindupMove:{mode:'side',distance:1.08,start:.075},
   bossContactWidth:1.76,bossSweptContact:true,
   selfMove:{mode:'charge',distance:15.8,duration:.47,collisionStops:true,easeTravel:true,stopShortOfTarget:.68},
  }),
  {...cleaveLeft,windup:.33,lock:.19,baseDamage:8,bossWindupMove:undefined,
   bossFollowUp:{...closeFollowUp(3.5,42),minPhase:1,maxAngleDegrees:82,otherwise:'skip',allowHitDuringPreviousStepProtection:true}},
  {...cleaveRight,baseDamage:8,bossEndsChain:true,bossFollowUp:{...closeFollowUp(3.5,42),minPhase:1,maxAngleDegrees:82,otherwise:'skip',allowHitDuringPreviousStepProtection:true}},
  // Only a runner still in front of his planted foot gets the parting throw.
  {...toss('left'),id:'cutoff-parting-axe',windup:.54,lock:.25,baseDamage:12,bossLeadSeconds:.58,bossImpactMultiplier:.45,
   bossFollowUp:{minPhase:1,minRange:4.15,maxRange:12.75,maxAngleDegrees:54}},
 ],12.35,.96,{minRange:3.42,cooldown:2.54,legacyKind:'charge',bossFinalRecovery:.93});

 // The broad paired cuts lift two ridges of dust beyond the blades. At the
 // end of the pose the released ridges keep traveling on their own clocks.
 add(captain,MORDRAN_CLEAVE,'boss.mordranAxeCleave',[
  {...cleaveLeft,sweepArc:undefined,waveThicknessMetres:.84,waveTravel:{radiusMetres:6.50,duration:.52}},
  {...cleaveRight,sweepArc:undefined,waveThicknessMetres:.94,waveTravel:{radiusMetres:7.10,duration:.57}},
 ],3.78,.90,{cooldown:1.18,interruptible:true,bossRecoveryByPhase:[1.00,.98,1.05]});

 add(captain,MORDRAN_THROW,'boss.mordranAxeThrow',[
  toss('left'),{...toss('right'),bossFollowUp:{minRange:throwMinRange,maxRange:15.6,maxAngleDegrees:66,maxTurnDegrees:36}},
 ],15.15,.59,{minRange:throwMinRange,cooldown:.99,bossOpeningRecovery:.47,legacyKind:'shot',interruptible:true,bossRecoveryByPhase:[.79,.62,.55]});
 add(captain,MORDRAN_RAGE,'boss.mordranRage',[
  step('axe-break-harness',.57,.16,0,{kind:'none',origin:'caster'},'reposition',{
   active:.25,bossFlatPose:'axe_rage',bossWindupMove:{mode:'forward',distance:.52,start:.14},
   bossRage:{duration:4.8,maximum:7,hitExtension:.55,poiseScale:.78},
  }),
 ],22,.58,{cooldown:60,interruptible:true});

 const rotation=[MORDRAN_SWEEP,MORDRAN_CUTOFF,MORDRAN_CLEAVE,MORDRAN_SWEEP,MORDRAN_THROW];
 encounter(captain,22,1.37,'#b8cde0',rotation,[MORDRAN_CUTOFF,MORDRAN_SWEEP,MORDRAN_CLEAVE,MORDRAN_THROW],MORDRAN_THROW);
 delete captain.halfHealth!.queuedAttackId;
 captain.bossEncounter!.finalPhase={threshold:BOSS_PHASE_THRESHOLDS[1],opener:MORDRAN_RAGE,
  cycle:[MORDRAN_SWEEP,MORDRAN_CUTOFF,MORDRAN_CLEAVE,MORDRAN_SWEEP,MORDRAN_THROW]};
 useBossKit(captain,MORDRAN_THROW,MORDRAN_THROW);
 setBossImpact(captain,3.23,{[MORDRAN_THROW]:3.70,[MORDRAN_SWEEP]:1.87,[MORDRAN_CLEAVE]:1.20});
 captain.bossTactics!.rangedDistance=throwMinRange;
 captain.bossTactics!.retreatInterceptId=MORDRAN_CUTOFF;
}
