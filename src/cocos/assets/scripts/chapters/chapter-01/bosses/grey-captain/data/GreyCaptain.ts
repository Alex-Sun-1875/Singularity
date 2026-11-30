import type {BossWeaponHand,EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {add,BOSS_PHASE_THRESHOLDS,BOSS_START_INTERVALS,closeFollowUp,encounter,fan,lane,step,useCloseCadence,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export const MORDRAN_SWEEP='sweep';
export const MORDRAN_CUTOFF='charge';
export const MORDRAN_THROW='mordran-axe-throw';
export const MORDRAN_CLEAVE='mordran-axe-crash';
export const MORDRAN_RAGE='mordran-rage';
export const MORDRAN_AXE={speed:23,range:12,radius:.37,height:2.06} as const;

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
 captain.bossAppearance={flatAsset:'captain/grey-full',skeletalAsset:'captain'};
 captain.bossTactics={signatureGap:4.8,startIntervals:BOSS_START_INTERVALS.pursuit};
 captain.bossThrownWeapons=true;
 captain.movement.speed=2.86;
 captain.movement.preferredRange=2.10;
 captain.movement.awarenessRange=17;
 captain.recoveryDamageMultiplier=1.45;

 add(captain,MORDRAN_SWEEP,'boss.mordranAxes',[
  step('axe-low',.49,.24,14,fan(2.64,116),'sweep',{
   active:.13,bossFlatPose:'axe_low',bossRequiredWeapons:'either',extendOffscreenWindup:false,
  }),
  step('axe-diagonal',.40,.21,15,fan(3.02,132),'sweep',{
   active:.15,bossFlatPose:'axe_diagonal',bossRequiredWeapons:'both',bossFollowUp:closeFollowUp(3.23),
   extendOffscreenWindup:false,
  }),
  step('axe-return',.40,.21,12,fan(2.56,112),'sweep',{
   active:.13,bossFlatPose:'axe_return',bossRequiredWeapons:'both',
   bossFollowUp:{...closeFollowUp(2.68),minPhase:2,maxAngleDegrees:88},extendOffscreenWindup:false,
  }),
 ],3.02,.75,{cooldown:.75,interruptible:true,bossFinalRecovery:1.02});
 useCloseCadence(captain.attacks[MORDRAN_SWEEP],0,1,2);

 const cleaveLeft=step('axe-wide-left',.63,.32,12,fan(3.48,128),'sweep',{
  active:.23,sweepArc:'clockwise',bossFlatPose:'axe_wide_left',bossRequiredWeapons:'both',
  bossWindupMove:{mode:'forward',distance:.57,start:.35},extendOffscreenWindup:false,
 });
 const cleaveRight=step('axe-wide-right',.34,.18,11,fan(3.82,142),'sweep',{
  active:.24,sweepArc:'counterclockwise',bossFlatPose:'axe_wide_right',bossRequiredWeapons:'both',
  bossFollowUp:{...closeFollowUp(3.9,40),maxAngleDegrees:112},extendOffscreenWindup:false,
 });
 add(captain,MORDRAN_CUTOFF,'boss.mordranCutoff',[
  step('axe-cutoff',.52,.19,17,lane(7.45,1.47),'rush',{
   active:.44,bossFlatPose:'axe_cutoff',extendOffscreenWindup:false,
   bossWindupMove:{mode:'side',distance:1.08,start:.075},
   bossContactWidth:1.47,bossSweptContact:true,
   selfMove:{mode:'charge',distance:7.45,duration:.44,collisionStops:true,easeTravel:true,stopShortOfTarget:.68},
  }),
  {...cleaveLeft,windup:.51,bossFlatPose:'axe_wide_follow',bossFollowUp:{...closeFollowUp(2.50,36),minPhase:1,maxAngleDegrees:78}},
  cleaveRight,
 ],8,1.05,{minRange:3.42,cooldown:3.35,legacyKind:'charge',bossFinalRecovery:1.06});
 add(captain,MORDRAN_CLEAVE,'boss.mordranAxeCleave',[cleaveLeft,cleaveRight],3.78,1.55,{cooldown:2.10,interruptible:true,bossFinalRecovery:1.36});

 const toss=(hand:BossWeaponHand)=>step('axe-'+hand,hand==='left'?.76:.49,.24,16,
  {...lane(MORDRAN_AXE.range,.74),offsetX:hand==='left'?-.49:.49,offsetZ:.51,aimFromOffset:true},'volley',{
   active:.20,bossThrowWeapon:hand,bossRequiredWeapons:hand,bossFlatPose:'axe_throw_'+hand,
   extendOffscreenWindup:false,projectile:{kind:'spell',speed:MORDRAN_AXE.speed,range:MORDRAN_AXE.range,radius:MORDRAN_AXE.radius,
    count:1,spreadDegrees:0,element:'physical',collidesWithWalls:true,homing:false,trackLaunch:true},
  });
 add(captain,MORDRAN_THROW,'boss.mordranAxeThrow',[
  toss('left'),{...toss('right'),bossFollowUp:{minPhase:2,minRange:5.7,maxRange:12.3,maxAngleDegrees:103}},
 ],12,.76,{minRange:6.7,cooldown:2.4,legacyKind:'shot',interruptible:true});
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
}
