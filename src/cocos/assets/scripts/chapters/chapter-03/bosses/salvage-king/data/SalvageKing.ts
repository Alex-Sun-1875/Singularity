import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addCloseMove,fan,lane,pressureImpact,pressureLines,retime,setBossRangedAttack,setBossRangedPressure,setBossRotations,step,useCloseCadence,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureSalvageKing(salvager:EnemyCombatProfile){
 salvager.bossReleaseMaterial='wetRope';
 setBossRotations(salvager,'heavy',4.6,[
  ['hook','rope-return','hook','rope-return'],
  ['hook-and-rope','rope-return','anchor','hook'],
  ['hook-and-rope','rope-return','hook','anchor'],
 ]);
 const hook=salvager.attacks.hook,rope=salvager.attacks['rope-sweep'];
 Object.assign(hook,{cooldown:2,maxRange:2.8});
 Object.assign(rope,{cooldown:2.1,maxRange:2.8});
 Object.assign(hook.steps[0],step('hook',.48,.35,18,lane(3.05,1.25),'sweep',{active:.19}));
 Object.assign(rope.steps[0],step('sweep',.48,.35,20,fan(2.85,123),'sweep',{active:.21}));
 useCloseCadence(hook,0);useCloseCadence(rope,0);
 const anchor=salvager.attacks.anchor;anchor.cooldown=5.2;retime(anchor,1.0,.52,1.04);
 setBossRangedAttack(salvager,anchor);
 setBossRangedPressure(salvager,'salvage-anchor-chain','boss.salvageAnchorChain',
  pressureLines('salvage-cables',14,1.6,[-10,10]),
  pressureImpact('salvage-anchor-drop',1.95,'physical'),
  {...pressureImpact('salvage-anchor-pair',1.6,'physical',2.35),bossLeadSeconds:.70});
 const pull={...hook.steps[0],baseDamage:13},sweep={...rope.steps[0],baseDamage:13};
 addCloseMove(salvager,'hook-and-rope','boss.salvagePair',2.7,4.0,[pull,sweep]);
 addCloseMove(salvager,'rope-return','boss.salvageReturn',2.7,4.4,[sweep,{...pull,id:'return-hook'}]);
 useBossKit(salvager,'anchor','salvage-anchor-chain');
}
