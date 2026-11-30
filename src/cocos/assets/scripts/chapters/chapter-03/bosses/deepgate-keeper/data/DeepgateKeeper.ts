import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addCloseMove,fan,lane,pressureImpact,pressureLines,retime,rush,setBossRangedAttack,setBossRangedPressure,setBossRotations,step,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureDeepgateKeeper(keeper:EnemyCombatProfile){
 keeper.bossReleaseMaterial='sluice';
 setBossRotations(keeper,'heavy',4.6,[
  ['keeper-pair','wheel-rush','keeper-return'],
  ['keeper-pair','wheel-rush','sluice-channels','keeper-return'],
  ['keeper-pair','keeper-return','sluice-channels','wheel-rush'],
 ]);
 rush(keeper.attacks['wheel-rush'],{windup:.77,lock:.48,travel:.5,recovery:1.02,cooldown:4.6});
 const weight=keeper.attacks.counterweight;weight.maxRange=2.8;weight.cooldown=2.1;
 const drop=step('slam',.48,.33,24,lane(3.1,1.65),'fault',{active:.2,bossBrush:'hammer'});
 const sweep=step('return',.43,.33,14,fan(2.96,128),'sweep',{active:.19});
 weight.steps=[drop];useCloseCadence(weight,0);
 addCloseMove(keeper,'keeper-pair','boss.keeperPair',2.75,4.4,[{...drop,baseDamage:14},sweep]);
 addCloseMove(keeper,'keeper-return','boss.keeperReturn',2.75,4.4,[sweep,{...drop,baseDamage:14}]);
 const channels=keeper.attacks['sluice-channels'];channels.cooldown=4.7;retime(channels,1.0,.5,1.04);
 channels.steps[1].windup=.56;
 setBossRangedAttack(keeper,channels);
 setBossRangedPressure(keeper,'keeper-sluice-crossflow','boss.sluiceCrossflow',
  pressureLines('keeper-side-sluices',16,1.5,[-12,12],'lightning'),
  pressureLines('keeper-center-sluice',16,1.7,[0],'lightning'),
  {...pressureImpact('keeper-discharge',1.95,'lightning'),bossLeadSeconds:.95});
 stageBossCombo(keeper.attacks['keeper-return']);
 useBossKit(keeper,'sluice-channels','keeper-sluice-crossflow');
}
