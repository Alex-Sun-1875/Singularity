import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addBossShot,addCloseMove,fan,pressureImpact,pressureLines,pressureVolley,retime,setBossRangedPressure,setBossRotations,step,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureFurnaceColossus(colossus:EnemyCombatProfile){
 colossus.bossReleaseMaterial='pressure';
 setBossRotations(colossus,'heavy',4.8,[
  ['colossus-double','colossus-return','colossus-double'],
  ['colossus-double','pressure-ring','colossus-return','overload-hammer'],
  ['colossus-double','colossus-return','overload-hammer','pressure-ring'],
 ]);
 const swing=step('forge-swing',.48,.35,17,fan(2.75,113),'sweep',{active:.21,bossBrush:'hammer'});
 const drop=step('forge-drop',.44,.32,13,fan(2.88,93),'sweep',{active:.20,bossBrush:'hammer'});
 addCloseMove(colossus,'colossus-check','boss.colossusCheck',2.65,2.1,[swing]);
 addCloseMove(colossus,'colossus-double','boss.colossusPair',2.8,4.2,[{...swing,baseDamage:14},drop]);
 addCloseMove(colossus,'colossus-return','boss.colossusReturn',2.8,4.4,[
  {...drop,baseDamage:12},{...swing,id:'second-swing',baseDamage:12},{...drop,id:'final-drop',baseDamage:11},
 ]);
 for(const id of ['double-hammer','overload-hammer']){
  const hammer=colossus.attacks[id];hammer.cooldown=id==='double-hammer'?3.5:7.4;
  hammer.steps[0].bossCue='fault';hammer.steps[0].active=.28;
  retime(hammer,id==='double-hammer'?.72:.88,.50,id==='double-hammer'?.82:1.06);
 }
 colossus.attacks['overload-hammer'].bossSignature=true;
 const ring=colossus.attacks['pressure-ring'];ring.steps[0].bossCue='shockwave';ring.steps[0].active=.5;
 ring.cooldown=7.4;ring.bossSignature=true;retime(ring,.9,.55,1.03);
 addBossShot(colossus,'pressure-fragment','boss.colossusShot',{reach:14,speed:14.5,damage:15,element:'lightning',radius:.38});
 setBossRangedPressure(colossus,'colossus-pressure-release','boss.furnacePressure',
  pressureImpact('colossus-vent-grid',1.5,'fire',2.35),
  pressureVolley('colossus-shards',14,14.5,24,'lightning'),
  {...pressureLines('colossus-overpressure',14,1.9,[0],'lightning'),bossLeadSeconds:.95});
 stageBossCombo(colossus.attacks['colossus-return']);
 useBossKit(colossus,'colossus-pressure-release');
}
