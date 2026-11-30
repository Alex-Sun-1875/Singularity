import type {EnemyAttackDef,EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,addBossShot,AREA_ACTIVE_SECONDS,BOSS_START_INTERVALS,chargeStep,closeFollowUp,encounter,fan,finalPhase,pressureImpact,pressureRush,pressureVolley,retime,ring,rush,setBossRangedPressure,step,target,useCloseCadence,useBossKit} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';

export function createRidgebreakerProfile(name:string){
 const charge:EnemyAttackDef={id:'ridge-charge',label:'刨地冲撞',legacyKind:'charge',pose:'attack_sword',minRange:2.2,maxRange:7.4,recovery:1.9,interruptible:false,cooldown:4.5,
  steps:[step('charge',1.1,.35,22,fan(1.75,85),undefined,{active:.58,selfMove:{mode:'charge',distance:6.5,duration:.58,collisionStops:true,collisionStaggerSeconds:2}})]};
 const sweep:EnemyAttackDef={id:'ridge-sweep',label:'裂岩横扫',legacyKind:'swing',pose:'attack_sword',minRange:0,maxRange:3,recovery:1.45,interruptible:false,
  steps:[step('sweep',1,.3,18,fan(2.55,150),undefined,{active:.18})]};
 const quake:EnemyAttackDef={id:'ridge-quake',label:'踏地震波',legacyKind:'swing',pose:'attack_sword',minRange:0,maxRange:4.5,recovery:1.8,interruptible:false,cooldown:5,
  steps:[step('quake',1.35,.45,18,{kind:'ring',origin:'caster',radiusMetres:4.3,innerRadiusMetres:1.4,gapAngleDegrees:95,gapDirectionDegrees:180},undefined,{active:.22})]};
 const combo:EnemyAttackDef={id:'ridge-double',label:'前扑追击 · 重踏',legacyKind:'swing',pose:'attack_sword',minRange:0,maxRange:4.4,recovery:2.05,interruptible:false,
  steps:[step('first',.85,.3,16,fan(1.6,130),undefined,{active:.28,selfMove:{mode:'charge',distance:2.2,duration:.28,collisionStops:true,collisionStaggerSeconds:1.2}}),step('second',1.05,.6,20,target(1.65),undefined,{active:.18})]};
 return createBeastCombatProfile('BEAST_RIDGEBREAKER',name,[charge,sweep,quake,combo],2,{
  hurtRadius:.95,solidBody:true,recoveryDamageMultiplier:1.3,attackSlotCost:2,
  movement:{speed:2,turnRate:2,preferredRange:2.3,awarenessRange:17,damagedAwarenessRange:32},
  cycle:[charge.id,sweep.id,quake.id],halfHealth:{threshold:.5,once:true,queuedAttackId:combo.id,followUpAfter:{[charge.id]:combo.id}},
 });
}

function widenRing(attack:EnemyAttackDef,radius:number,innerRadius:number,windup:number,lock:number,recovery:number){
 const phase=attack.steps[0];
 Object.assign(phase,{windup,lock,active:AREA_ACTIVE_SECONDS,bossCue:'shockwave',waveThicknessMetres:2.4});
 Object.assign(phase.geometry[0],{radiusMetres:radius,innerRadiusMetres:innerRadius});
 Object.assign(attack,{maxRange:radius+.25,recovery});
}

export function configureRidgebreaker(beast:EnemyCombatProfile){
 beast.bossReleaseMaterial='sand';
 beast.bossAppearance={flatAsset:'ridgebreaker/ridge-full',skeletalAsset:'captain',flatAirborne:.28,flatLowBody:true};
 beast.bossTactics={signatureGap:3.6,startIntervals:BOSS_START_INTERVALS.pursuit};
 beast.attacks['ridge-sweep'].steps[0].bossCue='sweep';
 beast.attacks['ridge-sweep'].steps[0].active=.22;
 beast.attacks['ridge-sweep'].cooldown=1.8;
 retime(beast.attacks['ridge-sweep'],.51,.32,.62);
 rush(beast.attacks['ridge-charge'],{windup:.62,lock:.39,travel:.48,recovery:.73,cooldown:3.6});
 widenRing(beast.attacks['ridge-quake'],7.65,2.25,.75,.58,.78);
 beast.attacks['ridge-quake'].cooldown=4.2;
 const ridgeCombo=beast.attacks['ridge-double'];
 const clawPounce=chargeStep('first',.54,.43,16,4,2.1,.36,1.2,{bossBrush:'claws'});
 const aftershock=step('aftershock',.40,.40,14,{...ring(7.6,2.3),gapAngleDegrees:100,gapDirectionDegrees:180},'shockwave',{
  keepLockedAim:true,extendOffscreenWindup:false,waveThicknessMetres:2.4,
 });
 ridgeCombo.steps=[clawPounce,
  step('second',.46,.46,19,{kind:'circle',origin:'caster',radiusMetres:3.4},'vent',{
   active:.22,bossBrush:'sand',waveThicknessMetres:2,keepLockedAim:true,extendOffscreenWindup:false,
  }),aftershock];
 Object.assign(ridgeCombo,{cooldown:6.0,recovery:1.10,bossSignature:true,maxRange:5.0});
 ridgeCombo.label=combatText('boss.ridgeCombo');
 add(beast,'ridge-skirmish','boss.beastSkirmish',[
  chargeStep('pounce',.51,.40,14,3.6,1.85,.32,1.2,{bossBrush:'claws'}),
  step('rake',.38,.38,14,fan(3,105),'sweep',{active:.20,bossFollowUp:{maxRange:3.2,maxTurnDegrees:45},extendOffscreenWindup:false}),
 ],6,.72,{minRange:3,cooldown:4.3});
 add(beast,'ridge-twin-claw','boss.beastClawPair',[
  step('claw',.46,.34,14,fan(2.65,110),'sweep',{active:.19,bossBrush:'claws',bossPoseVariant:0}),
  step('rake',.38,.35,13,fan(3.05,125),'sweep',{
   active:.20,bossBrush:'claws',bossPoseVariant:1,bossFollowUp:closeFollowUp(3.3,45),extendOffscreenWindup:false,
  }),
 ],2.95,.74,{cooldown:4.3});
 add(beast,'ridge-rake-pair','boss.ridgeRakePair',[
  step('rear-rake',.45,.34,12,fan(2.95,120),'sweep',{active:.18,bossBrush:'claws',bossPoseVariant:1}),
  step('forepaw',.36,.32,13,fan(3.05,105),'sweep',{
   active:.18,bossBrush:'claws',bossPoseVariant:2,bossFollowUp:closeFollowUp(3.3,45),extendOffscreenWindup:false,
  }),
 ],3.24,.74,{cooldown:4.5});
 const closeClaws=beast.attacks['ridge-twin-claw'],forepaw=beast.attacks['ridge-rake-pair'].steps[1];
 closeClaws.steps.push({...forepaw,bossFollowUp:{...forepaw.bossFollowUp,minPhase:2}});
 useCloseCadence(beast.attacks['ridge-sweep'],0);
 useCloseCadence(closeClaws,0,1,2);
 useCloseCadence(beast.attacks['ridge-rake-pair'],0,1);
 encounter(beast,24,1.1,'#b9ba80',['ridge-twin-claw','ridge-skirmish','ridge-twin-claw'],
  ['ridge-skirmish','ridge-double','ridge-twin-claw'],'ridge-double');
 addBossShot(beast,'ridge-stone-shot','boss.ridgeStoneShot',{reach:14,speed:13.5,damage:15,element:'physical',radius:.42,poseVariant:2});
 setBossRangedPressure(beast,'ridge-hunt','boss.ridgeHunt',
  pressureVolley('ridge-scree',14,13.5,29,'physical'),
  pressureImpact('ridge-stomp',1.9,'physical'),
  {...pressureRush('ridge-pounce',17,8.4,2.0),bossBrush:'claws'},
  {...pressureImpact('ridge-landing',1.85,'physical'),bossLeadSeconds:.93});
 beast.bossEncounter!.tone=[1.02,1.13,1.04];

 finalPhase(beast,'boss.beastFinal',beast.attacks['ridge-quake'].steps[0],{...clawPounce,windup:.42,lock:.42},7.9,{cooldown:6.0});
 beast.bossEncounter!.finalPhase!.cycle=['ridge-twin-claw','ridge-skirmish','ridge-double'];
 useBossKit(beast,'ridge-hunt');
}
