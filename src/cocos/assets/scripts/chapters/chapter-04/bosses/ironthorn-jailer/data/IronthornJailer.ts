import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addBossShot,addCloseMove,fan,pressureLines,pressureRush,pressureVolley,retime,rush,setBossRangedPressure,setBossRotations,step,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureIronthornJailer(jailer:EnemyCombatProfile){
 jailer.bossReleaseMaterial='ironShards';
 setBossRotations(jailer,'heavy',4.4,[
  ['hammer-double','spike-rush','jailer-twin-return'],
  ['hammer-double','jailer-twin-return','spike-rush'],
  ['hammer-double','jailer-twin-return','spike-rush','key-chain'],
 ]);
 const rushMove=jailer.attacks['spike-rush'];
 rush(rushMove,{windup:.76,lock:.45,travel:.40,recovery:1.04,cooldown:4.9});
 const hammer=jailer.attacks['hammer-double'];
 hammer.maxRange=2.8;hammer.cooldown=4.4;
 const first=step('first',.46,.34,18,fan(2.72,108),'sweep',{active:.18,bossBrush:'hammer'});
 const second=step('second',.40,.34,14,fan(2.9,123),'sweep',{active:.19,bossBrush:'hammer',bossPoseVariant:1});
 hammer.steps=[first,{...second,bossFollowUp:{maxRange:3.15},extendOffscreenWindup:false}];
 useCloseCadence(hammer,0,1);
 addCloseMove(jailer,'jailer-check','boss.jailerCheck',2.65,2.1,[{...first,baseDamage:16}]);
 addCloseMove(jailer,'jailer-backhand','boss.jailerBackhand',2.7,4.4,[second,{...first,baseDamage:13}]);
 addCloseMove(jailer,'jailer-twin-return','boss.jailerReturn',2.7,4.6,[
  {...second,baseDamage:12},{...first,baseDamage:12},{...second,id:'final-hammer',baseDamage:10,bossPoseVariant:2},
 ]);
 const chain=jailer.attacks['key-chain'];chain.cooldown=6.6;chain.bossSignature=true;retime(chain,.94,.5,1.08);
 addBossShot(jailer,'jailer-iron-wave','boss.jailerShot',{reach:14,speed:14,damage:15,element:'physical',radius:.38});
 setBossRangedPressure(jailer,'jailer-iron-barrage','boss.ironBarrage',
  pressureVolley('jailer-spikes',14,14,25,'physical'),
  pressureLines('jailer-iron-lanes',14,1.55,[-12,12]),
  pressureRush('jailer-intercept',17,7.9,2.15),
  {...pressureLines('jailer-heavy-lane',14,1.8),bossLeadSeconds:.95});
 stageBossCombo(jailer.attacks['jailer-twin-return']);
 useBossKit(jailer,'jailer-iron-barrage');
}
