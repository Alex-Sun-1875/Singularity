import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {add,addBossShot,chargeStep,closeFollowUp,fan,pressureLines,pressureRush,pressureVolley,retime,setBossRangedPressure,setBossRotations,step,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureBlackCrownCommander(commander:EnemyCombatProfile){
 commander.bossReleaseMaterial='crown';
 commander.bossAppearance={flatAsset:'boss-r4/crown-full',skeletalAsset:'captain',
  flatPoseAliases:{interact:'attack_sword'}};
 setBossRotations(commander,'standard',4.0,[
  ['double-slash','shield-twin-cuts','double-slash'],
  ['shield-twin-cuts','double-slash','take-the-line'],
  ['double-slash','shield-twin-cuts','take-the-line'],
 ]);
 addBossShot(commander,'crown-blade-shot','boss.crownBladeShot',{reach:15,speed:15.5,damage:16,element:'arcane',radius:.35,poseVariant:1});
 setBossRangedPressure(commander,'crown-suppression','boss.crownSuppression',
  pressureLines('crown-split-cut',15,1.5,[-10,10],'arcane'),
  pressureVolley('crown-bolts',15,15,22,'physical','crossbow'),
  pressureRush('crown-advance',17,8.4,1.95),
  {...pressureLines('crown-intercept',15,1.9,[0],'arcane'),bossLeadSeconds:.95});
 const slashes=commander.attacks['double-slash'];
 slashes.maxRange=2.8;slashes.cooldown=4.8;slashes.recovery=.76;
 Object.assign(slashes.steps[0],{windup:.54,lock:.43,bossCue:'sweep',bossBrush:'shield',active:.22,geometry:[fan(2.9,105)]});
 Object.assign(slashes.steps[1],{windup:.36,lock:.36,bossCue:'sweep',active:.24,geometry:[fan(3.2,135)],bossFollowUp:{maxRange:3.3},extendOffscreenWindup:false});
 add(commander,'single-slash','boss.crownSingleSlash',[step('slash',.47,.37,16,fan(2.6,110),'sweep',{active:.18})],2.9,.60,{cooldown:2.1,interruptible:true});
 add(commander,'shield-twin-cuts','boss.crownShieldSlashes',[
  step('shield-shoulder',.46,.38,13,fan(2.75,100),'sweep',{active:.18,bossBrush:'shield'}),
  {...slashes.steps[0],id:'left-cut',baseDamage:14,bossPoseVariant:1,bossFollowUp:closeFollowUp(3.2),extendOffscreenWindup:false},
  {...slashes.steps[1],id:'return-cut',baseDamage:13,bossPoseVariant:2,bossFollowUp:closeFollowUp(3.45)},
 ],3.05,.74,{cooldown:5.5});
 useCloseCadence(commander.attacks['single-slash'],0);
 useCloseCadence(slashes,0,1);
 useCloseCadence(commander.attacks['shield-twin-cuts'],0,1,2);
 const shieldCharge=commander.attacks['shield-charge'];
 shieldCharge.steps[0].bossCue='rush';
 retime(shieldCharge,.70,.46,.94);
 shieldCharge.cooldown=4.2;
 add(commander,'take-the-line','boss.crownTakeLine',[
  step('shield-step-slash',.62,.46,18,fan(3.7,135),'sweep',{
   active:.24,bossBrush:'shield',bossWindupMove:{mode:'side',distance:1.2,start:.36},
  }),
  chargeStep('shield-press',.38,.38,21,4.8,2,.42,1.5,{extendOffscreenWindup:false}),
  step('rear-cut',.42,.42,16,fan(3.2,150),'sweep',{
   active:.24,keepLockedAim:true,bossFacingOffsetDegrees:165,extendOffscreenWindup:false,
  }),
 ],4.02,.95,{cooldown:7.8,bossSignature:true});
 const innerBolts=commander.attacks['inner-bolts'];
 innerBolts.steps[0].windup=.86;
 for(const port of innerBolts.steps.slice(1)){
  Object.assign(port,{windup:.76,lock:.76});
  if(port.projectile)port.projectile={...port.projectile,previousSpeed:port.projectile.speed,speed:14};
 }
 stageBossCombo(commander.attacks['shield-twin-cuts']);
 useBossKit(commander,'crown-suppression');
}
