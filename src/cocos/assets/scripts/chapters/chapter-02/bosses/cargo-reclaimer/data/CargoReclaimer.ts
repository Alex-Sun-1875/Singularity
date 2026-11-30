import type {EnemyAttackDef,EnemyAttackStep,EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {SIDE_BOSS_FORGE} from '../../../data/SideBosses';
import {sideBossCombatText} from '../../../../../combat/locales/SideBossCombatText';
import {add,addBossShot,AREA_ACTIVE_SECONDS,BOSS_START_INTERVALS,closeFollowUp,encounter,fan,finalPhase,followWith,pressureImpact,pressureVolley,retime,rush,setBossRangedPressure,step,useCloseCadence,useBossKit} from '../../../../../combat/data/BossEncounterRules';
import {copySideBossCharge,createSideBossProfile} from '../../../../../combat/data/SideBossTemplate';

export function createCargoReclaimer(template:EnemyCombatProfile,charge:EnemyAttackDef){
 const forge=createSideBossProfile(SIDE_BOSS_FORGE,template);
 forge.bossReleaseMaterial='slag';
 forge.bossAppearance={flatAsset:'elite-05/reclaimer-full',skeletalAsset:'raider-shield',
  flatPoseAliases:{spell:'attack_sword'},fireField:true};
 forge.bossTactics={signatureGap:4.6,startIntervals:BOSS_START_INTERVALS.heavy};
 forge.attacks['double-hammer'].interruptible=true;
 forge.attacks['overload-hammer'].interruptible=false;
 forge.attacks['reclaim-rush']=copySideBossCharge(charge,'reclaim-rush',sideBossCombatText('cargoRush'),7.5);
 forge.attacks['double-hammer'].steps[0].bossCue='vent';
 forge.attacks['overload-hammer'].steps[0].bossCue='vent';
 retime(forge.attacks['double-hammer'],.65,.45,.62);
 forge.attacks['double-hammer'].cooldown=2.3;
 retime(forge.attacks['overload-hammer'],.77,.50,.75);
 rush(forge.attacks['reclaim-rush'],{windup:.65,lock:.41,travel:.56,recovery:.76,cooldown:4.4});
 forge.attacks['reclaim-rush'].maxRange=7.8;
 const ventRadius=3.2;
 const vent=step('vent',.76,.66,12,{kind:'circle',origin:'caster',radiusMetres:ventRadius},
  'vent',{element:'fire',active:.44,bossBrush:'furnace'});
 const ventReach=ventRadius+.32;
 add(forge,'furnace-vent','boss.forgeVent',[vent],ventReach,.72,{cooldown:3.8,pose:'spell'});
 const crush=step('crush',.45,.34,14,fan(2.7,105),'sweep',{active:.20,bossPoseVariant:0});
 add(forge,'forge-short-crush','boss.forgeShortCrush',[crush],3,.53,{cooldown:2.3,interruptible:true});
 add(forge,'forge-hammer-pair','boss.forgeHammerPair',[
  crush,
  step('return-crush',.40,.37,13,fan(2.9,130),'sweep',{
   active:.20,bossPoseVariant:1,bossFollowUp:closeFollowUp(3.2),extendOffscreenWindup:false,
  }),
  step('closing-crush',.36,.31,11,fan(2.72,100),'sweep',{
   active:.18,bossPoseVariant:2,bossFollowUp:{...closeFollowUp(3),minPhase:2},extendOffscreenWindup:false,
  }),
 ],3,.74,{cooldown:4.8,interruptible:true});
 add(forge,'forge-crush-vent','boss.forgeCrushVent',[
  crush,
  followWith({...vent,bossPoseVariant:2,bossFollowUp:{maxRange:ventReach,escape:true}},.52),
 ],3,.74,{cooldown:5.2,interruptible:true});
 useCloseCadence(forge.attacks['forge-short-crush'],0);
 useCloseCadence(forge.attacks['forge-hammer-pair'],0,1,2);
 useCloseCadence(forge.attacks['forge-crush-vent'],0);
 const wave=(id:string,radiusMetres:number,bossPoseVariant:0|1|2):EnemyAttackStep=>({
  ...vent,id,bossPoseVariant,windup:.68,lock:.60,active:AREA_ACTIVE_SECONDS,waveThicknessMetres:2,bossFireWall:true,
  geometry:[{kind:'circle',origin:'caster',radiusMetres}],
 });
 add(forge,'furnace-overload','boss.forgeOverload',[
  wave('vent',4.8,0),followWith(wave('second-vent',5.2,1)),followWith(wave('third-vent',5.6,2)),
 ],5.12,1.10,{cooldown:8.0,pose:'spell',bossSignature:true});
 encounter(forge,24,1.13,'#ffc076',['forge-hammer-pair','forge-crush-vent','forge-hammer-pair'],
  ['forge-crush-vent','forge-hammer-pair','furnace-overload'],'furnace-overload');
 forge.bossEncounter!.tone=[1.2,1.03,.86];
 addBossShot(forge,'slag-shot','boss.forgeSlagShot',{reach:14,speed:14.5,damage:15,element:'fire',radius:.38,poseVariant:2});
 setBossRangedPressure(forge,'slag-spill','boss.slagSpill',
  pressureImpact('slag-pool',1.95,'fire',0,2.1),
  pressureVolley('slag-fan',14,14.5,27,'fire'),
  {...pressureImpact('slag-splatter',1.5,'fire',2.25),bossLeadSeconds:.70});

 const followVent={...vent,windup:.42,lock:.42,bossFollowUp:{escape:true} as const};
 finalPhase(forge,'boss.forgeFinal',forge.attacks['reclaim-rush'].steps[0],followVent,7.8,{minRange:3.2,cooldown:6.2,bossSignature:undefined,recovery:.92});
 forge.bossEncounter!.finalPhase!.cycle=['forge-hammer-pair','forge-crush-vent','furnace-overload'];
 useBossKit(forge,'slag-spill');
 return forge;
}
