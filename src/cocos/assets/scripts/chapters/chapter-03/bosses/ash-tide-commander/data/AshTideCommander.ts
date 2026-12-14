import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {add,AREA_ACTIVE_SECONDS,closeFollowUp,fan,lane,pressureImpact,pressureLines,retime,setBossRangedAttack,setBossRangedPressure,setBossRotations,step,target,useCloseCadence,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureAshTideCommander(ash:EnemyCombatProfile){
 ash.bossReleaseMaterial='flameWave';
 ash.bossAppearance={flatAsset:'boss-r3/ash-full',skeletalAsset:'captain',fireField:true,
  flatMotion:{reach:.048,brace:.043,twist:.038}};
 setBossRotations(ash,'pursuit',4.2,[
  ['flame-cleave','flame-blade-pair','flame-cleave'],
  ['retreating-flame','flame-blade-pair','flame-cleave'],
  ['flame-blade-pair','double-fire-seal','flame-cleave','retreating-flame'],
 ]);
 ash.halfHealth!.queuedAttackId='retreating-flame';
 const fireSeal=ash.attacks['fire-seal'];
 Object.assign(fireSeal.steps[0],{geometry:[target(1.9)],bossCue:'vent',active:AREA_ACTIVE_SECONDS,waveThicknessMetres:1.2,bossFireWall:true,bossFireMark:true});
 retime(fireSeal,.78,.46,.94);
 Object.assign(fireSeal,{minRange:6,maxRange:14,cooldown:4.3,bossMaxConsecutive:2});
 setBossRangedAttack(ash,fireSeal);
 setBossRangedPressure(ash,'ash-tide-lines','boss.ashTideLines',
  pressureLines('ash-tide-lanes',14,1.45,[-10,10],'fire'),
  pressureImpact('ash-coal-bed',1.85,'fire',0,1.8),
  {...pressureLines('ash-tide-recall',14,1.75,[0],'fire'),bossLeadSeconds:.94});
 // Fire lines use the same left hand as the seal. The trailing strikes
 // gather from the previous extended palm without returning to guard.
 ash.attacks['ash-tide-lines'].steps.forEach((beat,index)=>{
  beat.bossFlatPose=index?'ash_chain':'spell';
 });
 const flameCleave=ash.attacks['flame-cleave'];
 Object.assign(flameCleave.steps[0],{bossCue:'sweep',active:.22});
 retime(flameCleave,.52,.38,.66);
 flameCleave.cooldown=2.0;
 add(ash,'flame-blade-pair','boss.ashBladePair',[
  step('cut',.46,.35,14,fan(3.1,105),'sweep',{active:.19,element:'fire',bossPoseVariant:0}),
  step('return-cut',.38,.33,13,fan(3.3,125),'sweep',{
   active:.20,element:'fire',bossPoseVariant:1,bossFlatPose:'ash_return',bossFollowUp:closeFollowUp(3.6),extendOffscreenWindup:false,
  }),
 ],3.42,.74,{cooldown:4.4,interruptible:true});
 add(ash,'flame-turn-cut','boss.ashTurnCut',[
  step('turn-cut',.44,.34,12,fan(2.7,95),'sweep',{active:.18,element:'fire',bossPoseVariant:1}),
  step('reverse-cut',.38,.33,12,fan(3.0,115),'sweep',{
   active:.20,element:'fire',bossPoseVariant:2,bossFlatPose:'ash_return',bossFollowUp:closeFollowUp(3.25),extendOffscreenWindup:false,
  }),
 ],3.42,.74,{cooldown:4.4,interruptible:true});
 const returnCut=ash.attacks['flame-turn-cut'].steps[1];
 flameCleave.steps.push({...returnCut,bossFollowUp:{...returnCut.bossFollowUp,minPhase:2}});
 useCloseCadence(flameCleave,0,1);
 useCloseCadence(ash.attacks['flame-blade-pair'],0,1);
 useCloseCadence(ash.attacks['flame-turn-cut'],0,1);
 add(ash,'cinder-step','boss.ashStep',[
  step('side-retreat',.48,.35,0,{kind:'none',origin:'caster'},'reposition',{
   active:.02,bossWindupMove:{mode:'side',distance:2},
  }),
 ],12,.54,{minRange:3,cooldown:2.8,interruptible:true});
 add(ash,'retreating-flame','boss.ashRetreatingFlame',[
  step('cleave',.54,.43,18,fan(3.6,110),'sweep',{element:'fire',active:.22}),
  step('flame-strip',.48,.40,14,{...lane(6.8,2),origin:'lockedTarget'},'fault',{
   bossWindupMove:{mode:'side',distance:2},bossFlatPose:'ash_strip',element:'fire',bossFollowUp:{maxRange:9,escape:true},extendOffscreenWindup:false,
  }),
 ],3.92,.96,{cooldown:8.2,bossSignature:true,interruptible:true});
 const mark=fireSeal.steps[0];
 add(ash,'double-fire-seal','boss.ashDoubleSeal',[
  {...mark,id:'first-mark'},
  {...mark,id:'second-mark',bossFlatPose:'ash_mark',windup:.48,lock:.48,extendOffscreenWindup:false,
   geometry:[{...target(1.9),offsetX:2.1}],bossWindupMove:{mode:'side',distance:1.6},bossFollowUp:{minRange:4,maxRange:12,escape:true}},
 ],12,.78,{minRange:6,cooldown:5.8,pose:'spell',interruptible:true,bossMaxConsecutive:2});
 useBossKit(ash,'ash-tide-lines');
}
