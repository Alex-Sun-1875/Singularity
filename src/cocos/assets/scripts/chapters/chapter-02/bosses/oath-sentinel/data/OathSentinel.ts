import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {combatText} from '../../../../../combat/locales';
import {add,closeFollowUp,fan,lane,pressureImpact,pressureLines,retime,ring,setBossRangedAttack,setBossRangedPressure,setBossRotations,step,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';

export function configureOathSentinel(sentinel:EnemyCombatProfile){
 sentinel.bossReleaseMaterial='silverEdge';
 sentinel.name='断誓锁卫';
 sentinel.bossAppearance={flatAsset:'elite-06/oath-sentinel',skeletalAsset:'raider-shield'};
 setBossRotations(sentinel,'standard',4.2,[
  ['oath-pair','three-blades','oath-cut','oath-pair'],
  ['three-blades','oath-pair','oath-cut'],
  ['oath-pair','three-blades','oath-cut'],
 ]);
 const combo=sentinel.attacks['three-blades'];
 combo.label=combatText('boss.oathTriple');
 combo.cooldown=5.1;
 Object.assign(combo.steps[0],{windup:.46,lock:.34,active:.20,bossCue:'sweep',bossPoseVariant:0});
 Object.assign(combo.steps[1],{windup:.38,lock:.33,active:.19,bossCue:'sweep',bossPoseVariant:1,
  geometry:[fan(2.85,125)],bossFollowUp:closeFollowUp(3.2),extendOffscreenWindup:false});
 Object.assign(combo.steps[2],{windup:.42,lock:.35,active:.22,bossCue:'fault',bossPoseVariant:2,
  bossFollowUp:closeFollowUp(5.3)});
 add(sentinel,'oath-short','boss.oathShort',[{...combo.steps[0],baseDamage:13}],2.8,.53,{cooldown:2.1,interruptible:true});
 add(sentinel,'oath-pair','boss.oathPair',[{...combo.steps[0],baseDamage:13},{...combo.steps[1],baseDamage:13}],2.8,.74,{cooldown:4.6,interruptible:true});
 useCloseCadence(combo,0,1);
 useCloseCadence(sentinel.attacks['oath-short'],0);
 useCloseCadence(sentinel.attacks['oath-pair'],0,1);
 const pursuit=sentinel.attacks['oath-cut'];
 pursuit.label='锁刃追斩';
 retime(pursuit,.80,.48,.96);
 pursuit.cooldown=4.2;
 pursuit.maxRange=14;
 Object.assign(pursuit.steps[0],{bossCue:'fault',bossPoseVariant:2,active:.26,geometry:[lane(14.5,1.15)]});
 setBossRangedAttack(sentinel,pursuit);
 setBossRangedPressure(sentinel,'oath-cut-crossing','boss.oathCutCrossing',
  pressureLines('oath-crossing',14,1.5,[-12,12],'arcane'),
  pressureImpact('oath-seal',1.8,'arcane'),
  {...pressureLines('oath-pierce',14,1.65,[0],'arcane'),bossLeadSeconds:.94});
 const arc=(id:string,angleOffsetDegrees:number)=>step(id,.96,.79,14,{
  ...ring(14.6,1.3),gapAngleDegrees:340,gapDirectionDegrees:180,angleOffsetDegrees,
 },'shockwave',{element:'arcane',active:.5,waveThicknessMetres:1.6});
 setBossRangedPressure(sentinel,'oath-shear','boss.oathShear',
  arc('oath-shear-left',-8),
  {...arc('oath-shear-right',16),keepLockedAim:true},
  {...pressureLines('oath-thrust',14,1.65,[0],'arcane'),bossLeadSeconds:.94});
 stageBossCombo(sentinel.attacks['three-blades']);
 useBossKit(sentinel,'oath-cut-crossing','oath-shear');
}
