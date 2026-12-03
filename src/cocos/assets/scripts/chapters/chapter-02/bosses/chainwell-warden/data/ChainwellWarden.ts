import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {SIDE_BOSS_ORDERS} from '../../../data/SideBosses';
import {add,BOSS_START_INTERVALS,closeFollowUp,encounter,fan,finalPhase,lane,pressureImpact,pressureLines,retime,ring,setBossRangedAttack,setBossRangedPressure,step,target,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';
import {createSideBossProfile} from '../../../../../combat/data/SideBossTemplate';

export function createChainwellWarden(template:EnemyCombatProfile){
 const orders=createSideBossProfile(SIDE_BOSS_ORDERS,template);
 orders.bossReleaseMaterial='spectralChain';
 orders.bossAppearance={flatAsset:'elite-06/chainwell-full',skeletalAsset:'raider-shield',
  flatPoseAliases:{spell:'attack_sword_step2'},flatGlide:true,flatMotion:{reach:.046,brace:.044,twist:.054}};
 orders.bossTactics={signatureGap:4.8,startIntervals:BOSS_START_INTERVALS.heavy,rangedDistance:4.1};
 orders.attacks['three-blades'].interruptible=false;
 orders.attacks['oath-cut'].interruptible=true;
 orders.source.adapterTuning.push('Blade carriers transfer their previous follow-through into the next opening. The 4.1m ranged threshold covers the approach between their blades and the outer chain ring.');
 const blades=orders.attacks['three-blades'];
 Object.assign(blades.steps[0],{bossCue:'sweep',bossPoseVariant:0,sweepArc:'clockwise',windup:.52,lock:.40,active:.20,geometry:[fan(2.8,110)]});
 Object.assign(blades.steps[1],{bossCue:'sweep',bossPoseVariant:1,sweepArc:'counterclockwise',windup:.34,lock:.34,active:.18,geometry:[fan(2.8,135)],bossFollowUp:{maxRange:3.2},extendOffscreenWindup:false});
 Object.assign(blades.steps[2],{bossCue:'fault',bossPoseVariant:2,windup:.42,lock:.42,active:.24,geometry:[lane(7,1.7)],bossFollowUp:{maxRange:7.3},extendOffscreenWindup:false});
 blades.cooldown=5.8;
 blades.recovery=.72;
 orders.attacks['oath-cut'].steps[0].bossCue='fault';
 orders.attacks['oath-cut'].steps[0].active=.36;
 retime(orders.attacks['oath-cut'],.78,.48,.93);
 orders.attacks['oath-cut'].cooldown=4.2;
 orders.attacks['oath-cut'].maxRange=14;
 orders.attacks['oath-cut'].steps[0].bossPoseVariant=2;
 orders.attacks['oath-cut'].steps[0].geometry=[lane(14.6,1.8)];
 setBossRangedAttack(orders,orders.attacks['oath-cut']);
 setBossRangedPressure(orders,'chainwell-crosscut','boss.chainwellCrosscut',
  pressureLines('chain-crosscut',14,1.35,[-12,12],'arcane'),
  pressureLines('chain-recall-cut',14,1.7,[0],'arcane'),
  {...pressureImpact('chain-lock-burst',1.8,'arcane'),bossLeadSeconds:.92});
 setBossRangedPressure(orders,'chainwell-enclosure','boss.chainwellEnclosure',
  step('chain-enclosure',1.02,.82,14,{...ring(3.5,1.35),origin:'lockedTarget',offsetZ:-1.8,gapAngleDegrees:82,gapDirectionDegrees:115},'chains',{
   element:'arcane',active:.45,waveThicknessMetres:1.25,bossBrush:'chain',bossFlatPose:'chain_enclosure',
  }),
  {...pressureImpact('chain-collapse',1.75,'arcane'),bossBrush:'chain',bossFlatPose:'chain_collapse',
   keepLockedAim:true,geometry:[{...target(1.75),offsetZ:-1.8}]},
  {...pressureLines('chain-intercept',14,1.72,[0],'arcane'),bossFlatPose:'chain_intercept',bossLeadSeconds:.90});
 orders.attacks['chainwell-enclosure'].minRange=4.1;
 add(orders,'short-blade','boss.ordersShort',[step('cut',.46,.35,12,fan(2.6,110),'sweep',{active:.18,bossPoseVariant:0})],2.8,.58,{cooldown:2.0});
 add(orders,'offset-blades','boss.ordersBladePair',[
  {...blades.steps[0],baseDamage:12,bossWindupMove:{mode:'forward',distance:.76,start:.04,duration:.23}},
  {...blades.steps[1],id:'offset-cut',baseDamage:12,bossFollowUp:closeFollowUp(3.15),bossFacingOffsetDegrees:12},
 ],3.76,.72,{cooldown:4.6,interruptible:true});
 useCloseCadence(orders.attacks['short-blade'],0);
 useCloseCadence(orders.attacks['offset-blades'],0,1);
 useCloseCadence(blades,0,1);
 const chainLane=lane(7.6,1.35);
 add(orders,'command-chain','boss.ordersSeal',[
  step('chain',1.02,.70,17,chainLane,'fault',{element:'arcane',active:.32,bossFlatPose:'chain_anchor',
   geometry:[{...chainLane,angleOffsetDegrees:-25},{...chainLane,angleOffsetDegrees:25}],
   attackableAnchor:{kind:'chainLock',placement:'casterFront',offsetMetres:1.5,hp:45,radius:.45,directHitsOnly:true,reward:false,expiresWithStep:true,interruptOwner:true,interruptSeconds:1.25},
  }),
  step('recall',.56,.56,17,{...ring(8,2.5),gapAngleDegrees:72,gapDirectionDegrees:180},'chains',{
   bossWindupMove:{mode:'side',distance:2},bossFollowUp:{maxRange:8.3,maxAngleDegrees:135},
   keepLockedAim:true,extendOffscreenWindup:false,
   element:'arcane',waveThicknessMetres:2.4,bossBrush:'chain',bossFlatPose:'chain_recall',
  }),
 ],7.9,1.05,{cooldown:8.2,pose:'spell',bossSignature:true});
 encounter(orders,23,1.17,'#d6b6ed',['offset-blades','three-blades','offset-blades'],
  ['three-blades','command-chain','offset-blades'],'command-chain');
 orders.bossEncounter!.tone=[1.04,1.03,1.25];

 const flank=step('flank',.50,.30,0,{kind:'none',origin:'caster'},'reposition',{
  active:.42,selfMove:{mode:'visibleReposition',distance:2.8,duration:.42,collisionStops:true},
 });
 finalPhase(orders,'boss.ordersFinal',flank,{...orders.attacks['oath-cut'].steps[0],windup:.44,lock:.44,active:.5,geometry:[lane(12,2.3)]},8,{cooldown:8.2});
 orders.bossEncounter!.finalPhase!.cycle=['offset-blades','three-blades','command-chain'];
 orders.attacks['last-stand'].steps[0].bossPoseVariant=2;
 stageBossCombo(orders.attacks['three-blades']);
 useBossKit(orders,'chainwell-enclosure');
 return orders;
}
