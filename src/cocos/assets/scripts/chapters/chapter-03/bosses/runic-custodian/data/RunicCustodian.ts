import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addCloseMove,fan,lane,pressureImpact,pressureLines,retime,setBossRangedAttack,setBossRangedPressure,setBossRotations,step,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureRunicCustodian(custodian:EnemyCombatProfile){
 custodian.bossReleaseMaterial='runes';
 setBossRotations(custodian,'standard',4.3,[
  ['script-pair','tablet-seals','script-return'],
  ['script-pair','open-core','script-return','tablet-seals'],
  ['script-pair','script-return','open-core','tablet-seals'],
 ]);
 const wave=step('brush',.47,.35,15,fan(2.8,109),'sweep',{element:'arcane',active:.19});
 const etch=step('etch',.44,.34,13,lane(2.98,1.45),'fault',{element:'arcane',active:.18});
 addCloseMove(custodian,'script-check','boss.custodianCheck',2.73,2.0,[wave]);
 addCloseMove(custodian,'script-pair','boss.custodianPair',2.75,4.2,[wave,etch]);
 addCloseMove(custodian,'script-return','boss.custodianReturn',2.75,4.4,[etch,{...wave,id:'return-brush',baseDamage:13}]);
 const mirrors=custodian.attacks['double-mirrors'];mirrors.minRange=5;mirrors.cooldown=5.2;retime(mirrors,.86,.48,1.0);
 for(const beam of mirrors.steps.slice(1))beam.windup=.52;
 const seals=custodian.attacks['tablet-seals'];seals.minRange=4.5;seals.cooldown=3.4;retime(seals,.92,.49,.96);
 const core=custodian.attacks['open-core'];core.cooldown=4.7;retime(core,1.0,.5,1.02);
 setBossRangedAttack(custodian,core);
 setBossRangedPressure(custodian,'custodian-mirror-crossbeam','boss.mirrorCrossbeam',
  pressureLines('custodian-split-beam',18,1.45,[-10,10],'arcane'),
  pressureImpact('custodian-tablet-mark',1.9,'arcane'),
  {...pressureLines('custodian-center-beam',18,1.75,[0],'arcane'),bossLeadSeconds:.98});
 stageBossCombo(custodian.attacks['script-return']);
 useBossKit(custodian,'open-core','custodian-mirror-crossbeam');
}
