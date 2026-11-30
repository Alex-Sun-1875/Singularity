import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {addCloseMove,fan,pressureImpact,pressureVolley,retime,setBossRangedAttack,setBossRangedPressure,setBossRotations,step,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureRiftwindHunter(hunter:EnemyCombatProfile){
 hunter.bossReleaseMaterial='wind';
 setBossRotations(hunter,'pursuit',4.2,[
  ['bow-counter','bow-return','bow-counter','pin-arrow'],
  ['bow-counter','bow-return','pin-arrow'],
  ['bow-return','bow-counter','pin-arrow','bow-counter'],
 ]);
 const arrows=hunter.attacks['double-arrow'];
 arrows.minRange=6.5;arrows.recovery=.93;arrows.cooldown=3.4;
 for(const [index,beat] of arrows.steps.entries()){
  const projectile=beat.projectile!;
  beat.projectile={...projectile,speed:14,previousSpeed:projectile.speed};
  beat.windup=index?.60:.83;beat.lock=index?.38:.45;
 }
 setBossRangedAttack(hunter,arrows);
 setBossRangedPressure(hunter,'riftwind-crossfire','boss.riftwindCrossfire',
  pressureVolley('riftwind-fan',18,14,24,'physical','crossbow'),
  {...pressureImpact('riftwind-pin',1.8,'physical'),bossWindupMove:{mode:'side',distance:1.7}},
  {...pressureVolley('riftwind-crossfire',18,15,30,'physical','crossbow'),bossLeadSeconds:1.25});
 const pair=pressureVolley('riftwind-side-arrows',18,14,20,'physical','crossbow');
 const chase=pressureVolley('riftwind-pursuit-arrow',18,15,0,'physical','crossbow');
 setBossRangedPressure(hunter,'riftwind-ambush','boss.riftwindAmbush',
  {...pair,projectile:{...pair.projectile!,count:2}},
  {...pressureImpact('riftwind-ground-pin',1.8,'physical'),bossWindupMove:{mode:'side',distance:1.7},
   zone:{duration:1.8,tickInterval:.42,tickBaseDamage:0,maxTicks:1,maxActivePerOwner:1,element:'physical',
    status:{kind:'slow',percent:.23,seconds:1.1},blocksMovement:false}},
  {...chase,bossLeadSeconds:1.25,projectile:{...chase.projectile!,count:1}});
 const pin=hunter.attacks['pin-arrow'];pin.minRange=5;pin.cooldown=3.0;retime(pin,.92,.5,1.02);
 hunter.attacks['rock-reposition'].cooldown=5.8;
 const check=step('bow-check',.46,.31,14,fan(2.65,105),'sweep',{active:.17});
 const jab=step('bow-jab',.44,.32,12,fan(2.88,82),'sweep',{active:.18});
 addCloseMove(hunter,'bow-check','boss.hunterCheck',2.65,2,[check]);
 addCloseMove(hunter,'bow-counter','boss.hunterCounter',2.7,4.1,[check,jab]);
 addCloseMove(hunter,'bow-return','boss.hunterReturn',2.7,4.2,[jab,{...check,id:'bow-return'}]);
 stageBossCombo(hunter.attacks['bow-return']);
 useBossKit(hunter,'pin-arrow','riftwind-ambush');
}
