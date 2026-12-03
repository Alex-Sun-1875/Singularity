import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addBossShot,addCloseMove,BOSS_PRESSURE_MIN_RANGE,fan,lane,pressureImpact,pressureLines,pressureVolley,ring,setBossRangedPressure,setBossRotations,step,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configurePickForeman(foreman:EnemyCombatProfile){
 foreman.bossReleaseMaterial='rubble';
 setBossRotations(foreman,'standard',4.4,[
  ['pick-and-sweep','returning-picks','rope-pull'],
  ['pick-and-sweep','returning-picks','rope-pull','pick-and-sweep'],
  ['returning-picks','pick-and-sweep','rope-pull'],
 ]);
 foreman.halfHealth!.queuedAttackId='returning-picks';
 const pick=step('pick',.48,.31,18,lane(3,1.5),'fault',{active:.19,bossBrush:'hammer'});
 const sweep=step('sweep',.46,.30,16,fan(2.8,114),'sweep',{active:.18,bossBrush:'hammer'});
 // Preserve the original IDs for existing saves.
 Object.assign(foreman.attacks['split-pick'].steps[0],pick,{id:'pick'});
 Object.assign(foreman.attacks['lamp-sweep'].steps[0],sweep,{id:'lamp'});
 for(const id of ['split-pick','lamp-sweep']){
  const move=foreman.attacks[id];Object.assign(move,{maxRange:2.8,cooldown:2});useCloseCadence(move,0);
 }
 addCloseMove(foreman,'pick-and-sweep','boss.foremanPair',2.7,4.4,[{...pick,baseDamage:13},{...sweep,baseDamage:12}]);
 addCloseMove(foreman,'lamp-return','boss.foremanReturn',2.7,4.3,[{...sweep,baseDamage:12},{...pick,baseDamage:13}]);
 addCloseMove(foreman,'returning-picks','boss.foremanTriple',2.7,4.8,[
  {...sweep,baseDamage:11},{...pick,baseDamage:11},{...sweep,id:'return-sweep',baseDamage:11},
 ]);
 foreman.attacks['rope-pull'].cooldown=6.2;
 addBossShot(foreman,'pick-shards','boss.foremanShot',{reach:14,speed:13.5,damage:14,element:'physical',radius:.33});
 foreman.attacks['pick-shards'].minRange=BOSS_PRESSURE_MIN_RANGE;
 setBossRangedPressure(foreman,'split-vein','boss.splitVein',
  pressureLines('pick-split-vein',14,1.5,[0],'physical','hammer'),
  pressureVolley('pick-shrapnel',14,13.5,28,'physical'),
  {...pressureImpact('pick-cave-in',1.55,'physical',2.15),bossLeadSeconds:.7});
 setBossRangedPressure(foreman,'quarry-collapse','boss.quarryCollapse',
  {...pressureImpact('pick-wedge',1.9,'physical'),windup:1.08,lock:.92,
   attackableAnchor:{kind:'stake',placement:'casterFront',offsetMetres:3.2,hp:12,radius:.5,directHitsOnly:true,
    reward:false,expiresWithStep:true,interruptOwner:true,interruptSeconds:1.2}},
  {...pressureImpact('pick-shelves',1.55,'physical',2.15),keepLockedAim:true},
  step('pick-rockfall',.98,.82,15,{...ring(3.7,1.38),origin:'lockedTarget'},'shockwave',{
   keepLockedAim:true,active:.48,waveThicknessMetres:1.22,bossBrush:'sand',
  }));
 stageBossCombo(foreman.attacks['returning-picks']);
 useBossKit(foreman,'pick-shards','quarry-collapse');
}
