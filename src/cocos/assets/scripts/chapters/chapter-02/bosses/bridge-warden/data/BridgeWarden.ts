import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {combatText} from '../../../../../combat/locales';
import {add,BOSS_START_INTERVALS,chargeStep,closeFollowUp,encounter,fan,finalPhase,followWith,lane,pressureImpact,pressureLines,pressureVolley,ring,rush,setBossRangedAttack,setBossRangedPressure,step,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';

export function configureBridgeWarden(warden:EnemyCombatProfile){
 warden.bossReleaseMaterial='wardenSurge';
 warden.bossAppearance={flatAsset:'boss-r2',skeletalAsset:'captain',steadyCamera:{nearMetres:13,deadZoneMetres:1.25},
  flatTransitions:{start:'guard_step',charge:'shield_drive',chargeFollow:'shield_plant',chargeRecover:'shield_recover',
   sweep:'hammer_sweep',volley:'arc_throw'}};
 warden.bossTactics={signatureGap:4.4,startIntervals:BOSS_START_INTERVALS.standard};
 warden.recoveryDamageMultiplier=1.25;
 warden.staggerDamageMultiplier=1.35;
 warden.attacks['shield-rush'].interruptible=false;
 warden.attacks['shield-sweep']={
  id:'shield-sweep',label:combatText('boss.wardenSweep'),legacyKind:'short',pose:'attack_sword',minRange:0,maxRange:2.1,
  recovery:.56,interruptible:true,cooldown:2.0,
  steps:[step('sweep',.50,.38,14,fan(1.8,120),'sweep',{active:.22})],
 };
 warden.source.adapterTuning.push('Five active moves: shield sweep, shield rush, arc crossfire, bridge quake and interruptible healing. Shield sweep and arc crossfire add follow-ups as the encounter advances. Recovery takes 25% and stagger 35% more damage.');
 warden.movement.speed=2;warden.movement.preferredRange=1.7;
 rush(warden.attacks['shield-rush'],{windup:.62,lock:.40,travel:.52,recovery:.70,cooldown:4.2},4.8);
 warden.attacks['shield-rush'].steps[0].selfMove!.easeTravel=true;
 const quake=step('shockwave',.36,.36,17,{...ring(7.5,2.4),gapAngleDegrees:60,gapDirectionDegrees:180},'shockwave',{
  element:'lightning',waveThicknessMetres:2.4,bossBrush:'thunder',keepLockedAim:true,extendOffscreenWindup:false,
 });
 const push=chargeStep('shield-push',.64,.50,14,3.4,1.9,.38,1.55);
 push.selfMove!.easeTravel=true;
 add(warden,'bridge-quake','boss.wardenQuake',[push,quake],5.3,1.0,{cooldown:8.4,bossSignature:true});
 const volley=step('volley',.58,.43,14,lane(15,.65),'volley',{element:'lightning',active:.18,
  projectile:{kind:'spell',speed:14,previousSpeed:8,range:15,radius:.25,count:3,spreadDegrees:42,element:'lightning',collidesWithWalls:true,homing:false},
 });
 add(warden,'arc-volley','boss.wardenVolley',[volley],13.5,.92,{minRange:1.8,cooldown:3.7,legacyKind:'shot',interruptible:true,bossMaxConsecutive:2});
 setBossRangedAttack(warden,warden.attacks['arc-volley']);
 setBossRangedPressure(warden,'bridge-arc-crossfire','boss.arcCrossfire',
  pressureVolley('arc-crossfire',13.5,13.5,24,'lightning'),
  pressureLines('bridge-ground-arc',13.5,1.55,[0],'lightning'),
  {...pressureImpact('crossfire-burst',1.75,'lightning'),bossLeadSeconds:.95});
 add(warden,'shield-volley','boss.wardenSweepVolley',[
  step('shield-sweep',.50,.41,12,fan(2.6,110),'sweep',{active:.20,bossBrush:'shield'}),
  followWith({...volley,bossFollowUp:{...closeFollowUp(7.5,55),minRange:1.8}},.42),
 ],2.6,.72,{cooldown:5.4,interruptible:true});
 add(warden,'shield-return','boss.wardenSweep',[
  step('shield-sweep',.44,.34,12,fan(2.2,105),'sweep',{active:.20,bossBrush:'shield'}),
  step('return-sweep',.38,.32,12,fan(2.6,130),'sweep',{active:.20,bossFollowUp:{...closeFollowUp(2.9),minPhase:1},extendOffscreenWindup:false}),
  step('closing-sweep',.36,.30,10,fan(2.38,110),'sweep',{
   active:.18,bossBrush:'shield',bossFollowUp:{...closeFollowUp(2.65,35),minPhase:2},extendOffscreenWindup:false,
  }),
 ],2.5,.74,{cooldown:4.7,interruptible:true});
 useCloseCadence(warden.attacks['shield-sweep'],0);
 useCloseCadence(warden.attacks['shield-return'],0,1,2);
 useCloseCadence(warden.attacks['shield-volley'],0,1);
 encounter(warden,24,1.25,'#8fc9e0',['shield-return','shield-rush','bridge-arc-crossfire'],
  ['shield-return','bridge-quake','shield-return','shield-rush','bridge-arc-crossfire'],'bridge-quake');

 const bolt={...volley,baseDamage:11,projectile:{...volley.projectile!,count:1}};
 add(warden,'split-volley','boss.wardenSplitVolley',[
  {...bolt,id:'left',bossFacingOffsetDegrees:-13},
  followWith({...bolt,id:'right',bossFacingOffsetDegrees:13},.40),
 ],9,.72,{cooldown:5.4,minRange:1.8,bossMaxConsecutive:2});
 useCloseCadence(warden.attacks['split-volley'],1);
 finalPhase(warden,'boss.wardenFinal',warden.attacks['shield-rush'].steps[0],quake,5,{cooldown:8.4});
 const arena=warden.bossEncounter!;
 arena.finalPhase!.cycle=arena.secondPhaseCycle;

 useBossKit(warden,'bridge-arc-crossfire');
}
