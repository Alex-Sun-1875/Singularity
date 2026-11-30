import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {SIDE_BOSS_BRIDGE} from '../../../data/SideBosses';
import {add,AREA_ACTIVE_SECONDS,BOSS_START_INTERVALS,closeFollowUp,encounter,fan,finalPhase,lane,pressureImpact,pressureLines,pressureRush,retime,rush,setBossRangedAttack,setBossRangedPressure,step,target,useCloseCadence,useBossKit} from '../../../../../combat/data/BossEncounterRules';
import {copySideBossCharge,createSideBossProfile} from '../../../../../combat/data/SideBossTemplate';

export function createRoadblockWarlord(template:EnemyCombatProfile){
 const bridge=createSideBossProfile(SIDE_BOSS_BRIDGE,template);
 bridge.bossReleaseMaterial='fissure';
 bridge.bossAppearance={flatAsset:'captain/roadblock-full',skeletalAsset:'captain'};
 bridge.bossTactics={signatureGap:4.0,startIntervals:BOSS_START_INTERVALS.standard};
 bridge.attacks.charge=copySideBossCharge(template.attacks.charge,'charge',bridge.attacks.charge.label,6.5);
 bridge.attacks.sweep.interruptible=true;
 bridge.attacks.short.interruptible=false;
 bridge.source.adapterTuning.push('Front shield retains its authored arc. Shield rush: 1.05s anticipation / final 0.35s lock, 6.5m straight movement and 6s cooldown; collision exposes 1.8s stagger. Sweep remains interruptible; the separately telegraphed half-health follow-up is committed.');
 bridge.movement.speed=2.25;bridge.movement.preferredRange=1.8;
 bridge.attacks.sweep.steps[0].bossCue='sweep';
 bridge.attacks.sweep.steps[0].active=.22;
 bridge.attacks.short.steps[0].bossCue='sweep';
 bridge.attacks.sweep.cooldown=2.0;
 bridge.attacks.short.cooldown=2.0;
 retime(bridge.attacks.sweep,.49,.30,.55);
 retime(bridge.attacks.short,.45,.30,.53);
 rush(bridge.attacks.charge,{windup:.65,lock:.40,travel:.54,recovery:.74,cooldown:4.0});
 bridge.attacks.charge.maxRange=6.8;
 add(bridge,'barricade-counter','boss.bridgeCounter',[
  step('shield-bash',.50,.42,15,fan(3.05,90),'sweep',{bossBrush:'shield',active:.18}),
  step('hammer-line',.34,.34,20,lane(8.2,2.5),'fault',{bossBrush:'counter',extendOffscreenWindup:false}),
  step('finishing-sweep',.40,.40,13,fan(3.6,125),'sweep',{
   active:.23,extendOffscreenWindup:false,bossFollowUp:{maxAngleDegrees:100,otherwise:'skip'},bossEndsChain:true,
  }),
  step('shield-backstep',.40,.34,0,{kind:'none',origin:'caster'},'reposition',{
   active:.02,bossWindupMove:{mode:'back',distance:1.1},keepLockedAim:true,bossFollowUp:{minAngleDegrees:100},
  }),
 ],3.37,1.04,{cooldown:8.0,bossSignature:true});
 add(bridge,'barricade-impact','boss.bridgeImpact',[
  step('impact',.78,.67,22,target(3.25),'vent',{waveThicknessMetres:2}),
 ],14,.94,{minRange:3,cooldown:4.3,bossMaxConsecutive:2});
 setBossRangedAttack(bridge,bridge.attacks['barricade-impact']);
 setBossRangedPressure(bridge,'roadblock-breakthrough','boss.roadblockBreakthrough',
  pressureImpact('roadblock-mark',1.95,'physical'),
  pressureLines('roadblock-break',14,1.6,[-12,12]),
  pressureRush('roadblock-chase',17,8.1,2.05),
  {...pressureImpact('roadblock-intercept',2.15,'physical'),bossLeadSeconds:.90});
 add(bridge,'shield-turn-sweep','boss.bridgeTurnSweep',[
  bridge.attacks.charge.steps[0],
  step('turn-sweep',.40,.40,14,fan(3.2,110),'sweep',{active:.23,bossFollowUp:{maxRange:3.4},extendOffscreenWindup:false}),
 ],6.6,.76,{minRange:3,cooldown:5.4});
 add(bridge,'bash-return-sweep','boss.bridgeBashSweep',[
  step('shield-bash',.46,.37,13,fan(2.8,100),'sweep',{active:.18,bossBrush:'shield'}),
  step('hammer-return',.38,.33,13,fan(3.1,120),'sweep',{
   active:.22,bossFollowUp:closeFollowUp(3.35),extendOffscreenWindup:false,
  }),
  step('closing-bash',.38,.33,10,fan(2.4,95),'sweep',{
   active:.18,bossBrush:'shield',bossFollowUp:{...closeFollowUp(2.65,35),minPhase:2},extendOffscreenWindup:false,
  }),
 ],3.1,.72,{cooldown:4.6,interruptible:true});
 add(bridge,'guard-hammer-pair','boss.roadblockHammerPair',[
  step('guard-cut',.46,.36,13,fan(2.85,105),'sweep',{active:.20,bossPoseVariant:1}),
  step('hammer-cut',.37,.33,12,fan(3.25,120),'sweep',{
   active:.20,bossPoseVariant:2,bossFollowUp:closeFollowUp(3.5,45),extendOffscreenWindup:false,
  }),
 ],3.14,.72,{cooldown:4.8,interruptible:true});
 useCloseCadence(bridge.attacks.sweep,0);
 useCloseCadence(bridge.attacks.short,0);
 useCloseCadence(bridge.attacks['bash-return-sweep'],0,1,2);
 useCloseCadence(bridge.attacks['guard-hammer-pair'],0,1);
 bridge.recoveryDamageMultiplier=1.4;
 encounter(bridge,22,1.2,'#d6ab67',['bash-return-sweep','shield-turn-sweep','bash-return-sweep'],
  ['barricade-counter','shield-turn-sweep','bash-return-sweep'],'barricade-counter');
 bridge.bossEncounter!.tone=[1.22,1.09,.89];

 finalPhase(bridge,'boss.bridgeFinal',bridge.attacks.charge.steps[0],bridge.attacks['barricade-counter'].steps[1],6.7,{minRange:3,cooldown:8.0});
 bridge.bossEncounter!.finalPhase!.cycle=['bash-return-sweep','shield-turn-sweep','barricade-counter'];
 useBossKit(bridge,'roadblock-breakthrough');
 return bridge;
}
