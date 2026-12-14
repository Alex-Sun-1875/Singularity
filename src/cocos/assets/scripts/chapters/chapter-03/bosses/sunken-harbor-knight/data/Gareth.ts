import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,encounter,fan,followWith,lane,setBossImpact,setBossRotations,step,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';
import {MAIN_STORY_BOSSES} from '../../../../data/MainStoryBosses';

export const GARETH_ID=MAIN_STORY_BOSSES.gareth.id;
export const GARETH_JAVELIN='gareth-javelin';
export const GARETH_CHARGE='gareth-charge';
export const GARETH_CHARGE_THROW_INDEX=2;
export const GARETH_SHORT_CHARGE='gareth-short-charge';
export const GARETH_SABRE='gareth-sabre';
export const GARETH_RETURN_CUT='gareth-sabre-return';
export const GARETH_STOMP='gareth-stomp';
export const GARETH_RIPOSTE='gareth-riposte';
export const GARETH_GUARD='gareth-guard';
export const GARETH_FLAT_ASSET='gareth/whole-body';

export const GARETH_SPEAR={
 tipOffset:1.93,
 gripHeight:2.65,
 gripFraction:.59,
 hitHeight:1.1,
 length:2.34,
 width:.10,
 radius:.48,
};

export function createGarethProfile(){
 const javelinMinRange=4.35,javelinRange=14.5,javelinFlightRange=19.2,javelinSpeed=28;
 const canter=5.6;
 const profile=createBeastCombatProfile(GARETH_ID,combatText('boss.garethName'),[],canter,{
  body:'human',hurtRadius:1.05,solidBody:true,attackSlotCost:2,
  movement:{speed:canter,turnRate:9,preferredRange:2.4,awarenessRange:17,damagedAwarenessRange:22},
  source:{catalog:'docs/design/campaign-boss-roster-v2.md',catalogSha256:'',
   description:'Sentinel of the old ferry. Beacon lances, breaking waves and a contact-triggered riposte.',adapterTuning:[]},
 });
 profile.recoveryDamageMultiplier=1.45;
 profile.bossAppearance={flatAsset:GARETH_FLAT_ASSET,skeletalAsset:GARETH_ID,
  flatMotion:{reach:.047,brace:.044,twist:.070}};
 const projectile=step(GARETH_JAVELIN,.74,.40,32,{...lane(javelinFlightRange,GARETH_SPEAR.radius*2),offsetZ:GARETH_SPEAR.tipOffset},'volley',{
  active:.29,bossLeadSeconds:.54,extendOffscreenWindup:false,bossImpactMultiplier:.64,
  projectile:{kind:'spell',speed:javelinSpeed,range:javelinFlightRange,radius:GARETH_SPEAR.radius,count:1,spreadDegrees:0,element:'physical',
   collidesWithWalls:true,homing:false,trackLaunch:true},
 });
 const javelinWindow={minRange:javelinMinRange,maxRange:javelinRange,maxAngleDegrees:76,maxTurnDegrees:62};
 const nextThrow=(windup:number,minPhase:0|1|2,baseDamage:number)=>({
  ...followWith(projectile,windup),lock:.34,baseDamage,bossLeadSeconds:.50,bossFlatPose:'gareth_javelin_reload',bossImpactMultiplier:.14,
  bossFollowUp:{...javelinWindow,minPhase},
 });
 add(profile,GARETH_JAVELIN,'boss.garethJavelin',[
  // Step across the current between aims. The last lance holds the new line.
  projectile,{...nextThrow(.42,0,29),bossWindupMove:{mode:'side',distance:.82,duration:.30}},
  {...nextThrow(.45,1,33),bossWindupMove:{mode:'side',distance:.92,duration:.30},bossFlatPose:'gareth_cross_current'},
  nextThrow(.41,2,37),
 ],javelinRange,.57,{minRange:javelinMinRange,cooldown:.78,bossOpeningWindup:.48,bossOpeningRecovery:.26,legacyKind:'shot',pose:'spell'});
 // Reserve travel beyond the cast gate for a retreating target. For shorter runs
 // the locked stop point limits how far the horse actually moves.
 const chargeTravelSeconds=.50,chargeStartRange=14,chargeTravelRange=18.4;
 const charge=step(GARETH_CHARGE,.64,.36,24,{...lane(chargeTravelRange,1.94),offsetZ:.64},'rush',{
  active:chargeTravelSeconds,bossLeadSeconds:.88,extendOffscreenWindup:false,bossContactWidth:1.94,bossSweptContact:true,
  selfMove:{mode:'charge',distance:chargeTravelRange,duration:chargeTravelSeconds,collisionStops:true,easeTravel:true,stopShortOfTarget:.95},
 });
 const sabreReach=3.8;
 const sabre=step(GARETH_SABRE,.50,.24,11,{
  ...fan(2.80,88),innerRadiusMetres:.23,offsetZ:1.0,offsetX:-.22,aimFromOffset:true,
 },'sweep',{active:.16,waveThicknessMetres:.52,waveTravel:{radiusMetres:5.15,duration:.40},sweepArc:'clockwise',
  bossWindupMove:{mode:'forward',distance:.54,duration:.34,stopDistance:1.72},bossFlatPose:'attack_sword_step0',
  bossPoseVariant:0,extendOffscreenWindup:false});
 // The returning cut starts in the downstroke's loaded finish. A flank or
 // break in sight ends the chain while a wave already released keeps moving.
 const returnCut=step(GARETH_RETURN_CUT,.23,.13,6,{
  ...sabre.geometry[0],radiusMetres:2.55,angleDegrees:96,offsetX:-.12,offsetZ:.92,
 },'sweep',{active:.18,waveThicknessMetres:.54,waveTravel:{radiusMetres:4.8,duration:.38},sweepArc:'counterclockwise',
  bossFlatPose:'gareth_sabre_return',extendOffscreenWindup:false,
  bossFollowUp:{maxRange:3.55,maxAngleDegrees:49,maxTurnDegrees:31,allowHitDuringPreviousStepProtection:true},
 });
 const chargeCut=step(GARETH_SABRE,.30,.16,11,{...sabre.geometry[0],offsetZ:.28},'sweep',{
  active:.20,waveThicknessMetres:.52,waveTravel:{radiusMetres:4.65,duration:.38},sweepArc:'clockwise',bossPoseVariant:2,extendOffscreenWindup:false,
  bossFollowUp:{minPhase:1,maxRange:3.05,signedAngleDegrees:[-80,20],allowHitDuringPreviousStepProtection:true},
 });
 const throwAfterCharge={...followWith(projectile,.54),bossFlatPose:'gareth_charge_throw',bossImpactMultiplier:.14,
  bossFollowUp:{...javelinWindow,minRange:4,minPhase:0 as const,maxAngleDegrees:90}};
 add(profile,GARETH_CHARGE,'boss.garethCharge',[
  charge,{...chargeCut,bossFollowUp:{...chargeCut.bossFollowUp!,otherwise:'skip'}},throwAfterCharge,
 ],chargeStartRange,.81,{minRange:sabreReach,cooldown:3,legacyKind:'charge',pose:'attack_sword',bossFinalRecovery:.86});
 const shortTravelSeconds=.19;
 const shortCharge=step(GARETH_CHARGE,.49,.24,9,{...lane(2.25,1.72),offsetZ:.58},'rush',{
  active:shortTravelSeconds,extendOffscreenWindup:false,bossContactWidth:1.72,bossSweptContact:true,bossFlatPose:'gareth_short_charge',
  bossWindupMove:{mode:'back',distance:.52,start:.13,duration:.30},
  selfMove:{mode:'charge',distance:2.25,duration:shortTravelSeconds,collisionStops:true,easeTravel:true,stopShortOfTarget:1.35},
 });
 // A braking horse can rear and drop both forehooves. Only the advancing
 // front hits. There is clear space behind the mount and beyond its reach.
 const stomp=step(GARETH_STOMP,.34,.19,8,{
  ...fan(2.12,138),innerRadiusMetres:.10,offsetZ:.35,
 },'shockwave',{active:.19,waveThicknessMetres:.62,waveTravel:{radiusMetres:3.65,duration:.39},
  bossFlatPose:'gareth_hoof',extendOffscreenWindup:false,
  bossFollowUp:{maxRange:2.55,maxAngleDegrees:70,maxTurnDegrees:34,allowHitDuringPreviousStepProtection:true}});
 add(profile,GARETH_SHORT_CHARGE,'boss.garethShortCharge',[shortCharge,stomp],sabreReach,1.10,{
  minRange:.85,cooldown:3,legacyKind:'charge',pose:'attack_sword',bossRecoveryByPhase:[1.10,1.04,1.00],
 });
 useCloseCadence(profile.attacks[GARETH_SHORT_CHARGE]);
 const lastStomp={...stomp,bossFlatPose:'gareth_hoof_after_cut',windup:.44,baseDamage:6,
  bossFollowUp:{...stomp.bossFollowUp,minPhase:2 as const,requiresPreviousHit:true as const,maxRange:2.45}};
 add(profile,GARETH_SABRE,'boss.garethSabre',[sabre,returnCut,lastStomp],sabreReach,1.02,{
  cooldown:.40,legacyKind:'swing',bossOpeningWindup:.46,bossOpeningRecovery:.36,bossRecoveryByPhase:[1.02,.98,.94],
 });
 useCloseCadence(profile.attacks[GARETH_SABRE]);
 const guard=step(GARETH_GUARD,.36,.12,0,{kind:'none',origin:'caster'},undefined,{
  active:.65,bossPoseVariant:1,extendOffscreenWindup:false,
  guard:{arcDegrees:120,damageMultiplier:.40},
 });
 // Holding fire or striking from the flank leaves the guard empty. A caught
 // blow opens exactly one answer, selected at the end of the guard.
 const riposte=step(GARETH_RIPOSTE,.39,.23,9,{...fan(2.85,64),innerRadiusMetres:.18,offsetZ:.50},'sweep',{
  active:.19,waveThicknessMetres:.54,waveTravel:{radiusMetres:5.3,duration:.42},sweepArc:'clockwise',
  bossFlatPose:'gareth_parry_cut',extendOffscreenWindup:false,
  bossFollowUp:{requiresGuardContact:true,maxRange:4.7,maxAngleDegrees:61,maxTurnDegrees:35,otherwise:'skip'},
 });
 const answer={...followWith(projectile,.55),bossFlatPose:'gareth_parry_throw',baseDamage:15,bossImpactMultiplier:.4,
  bossFollowUp:{requiresGuardContact:true as const,minRange:4.7,maxRange:12,maxAngleDegrees:61,maxTurnDegrees:35}};
 add(profile,GARETH_GUARD,'boss.garethGuard',[guard,riposte,answer],12,.50,{minRange:2.65,cooldown:8.3});
 const rotation=[GARETH_SABRE,GARETH_SHORT_CHARGE,GARETH_CHARGE,GARETH_JAVELIN];
 const guardedRotation=[...rotation,GARETH_GUARD];
 encounter(profile,25,1,'#59d9c3',rotation,guardedRotation,GARETH_JAVELIN);
 setBossRotations(profile,'standard',4.8,[rotation,guardedRotation,guardedRotation]);
 useBossKit(profile,GARETH_JAVELIN,GARETH_CHARGE);
 setBossImpact(profile,2.31,{[GARETH_SHORT_CHARGE]:1.19,[GARETH_JAVELIN]:1.23,[GARETH_CHARGE]:1.34});
 profile.bossTactics!.rangedDistance=javelinMinRange;
 profile.bossTactics!.pressureAfterRanged=true;
 profile.bossTactics!.holdOpeningRange=true;
 profile.bossTactics!.retreatInterceptId=GARETH_CHARGE;
 return profile;
}
