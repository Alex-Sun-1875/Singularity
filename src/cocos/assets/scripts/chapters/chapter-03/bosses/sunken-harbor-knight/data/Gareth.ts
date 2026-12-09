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
export const GARETH_GUARD='gareth-guard';
export const GARETH_FLAT_ASSET='gareth/whole-body';

export const GARETH_SABRE_ART={
 contactTip:[380,266] as const,
 origin:[264,417] as const,
 unitsPerPixel:.00846,
};

export const GARETH_SPEAR={
 size:[704,30] as const,
 tipOffset:1.93,
 gripHeight:3.42,
 gripFraction:.59,
 hitHeight:1.1,
 length:2.34,
 width:.10,
 origin:[224,378] as const,
 releaseSample:23,
 releaseHand:[337.27,74.33] as const,
 // The left fist in each packed throwing frame, indexed by source time.
 aimHands:[[22,311.33,70.38],[21,287.41,66.73],[20,265.94,63.46],
  [18,235.61,58.84],[16,239.80,59.48],[12,261.72,62.85]] as const,
};

export function createGarethProfile(){
 const profile=createBeastCombatProfile(GARETH_ID,combatText('boss.garethName'),[],0,{
  body:'human',hurtRadius:1.05,solidBody:true,attackSlotCost:2,
  movement:{speed:0,turnRate:9,preferredRange:10,awarenessRange:17,damagedAwarenessRange:22,stationary:true},
  source:{catalog:'docs/design/campaign-boss-roster-v2.md',catalogSha256:'',
   description:'Mounted sabre, javelin, charge and guard with eight full-body views.',adapterTuning:[]},
 });
 profile.recoveryDamageMultiplier=1.45;
 profile.bossAppearance={flatAsset:GARETH_FLAT_ASSET,skeletalAsset:GARETH_ID,
  flatMotion:{reach:.047,brace:.044,twist:.070}};
 const javelinMinRange=4.35,javelinRange=14,javelinFlightRange=19.2,javelinSpeed=28;
 const projectile=step(GARETH_JAVELIN,.74,.40,32,{...lane(javelinFlightRange,.64),offsetZ:GARETH_SPEAR.tipOffset},'volley',{
  active:.29,bossLeadSeconds:.54,extendOffscreenWindup:false,bossImpactMultiplier:.64,
  projectile:{kind:'spell',speed:javelinSpeed,previousSpeed:[17,22],previousBaseDamage:26,legacyStoryBaseDamage:23,range:javelinFlightRange,radius:.32,count:1,spreadDegrees:0,element:'physical',
   collidesWithWalls:true,homing:false,trackLaunch:true},
 });
 const javelinWindow={minRange:javelinMinRange,maxRange:javelinRange,maxAngleDegrees:76,maxTurnDegrees:62};
 const nextThrow=(windup:number,minPhase:0|1|2,baseDamage:number)=>({
  ...followWith(projectile,windup),lock:.34,baseDamage,bossLeadSeconds:.50,bossFlatPose:'gareth_javelin_reload',bossImpactMultiplier:.14,
  bossFollowUp:{...javelinWindow,minPhase},
 });
 add(profile,GARETH_JAVELIN,'boss.garethJavelin',[
  projectile,nextThrow(.45,0,29),nextThrow(.43,1,33),nextThrow(.41,2,37),
 ],javelinRange,.57,{minRange:javelinMinRange,cooldown:.78,bossOpeningWindup:.48,bossOpeningRecovery:.26,legacyKind:'shot',pose:'spell'});
 // Reserve travel beyond the cast gate for a retreating target. For shorter runs
 // the locked stop point limits how far the horse actually moves.
 const chargeTravelSeconds=.68,chargeStartRange=14,chargeTravelRange=18.4;
 const charge=step(GARETH_CHARGE,.76,.23,24,{...lane(chargeTravelRange,1.94),offsetZ:.64},'rush',{
  active:chargeTravelSeconds,bossLeadSeconds:.88,extendOffscreenWindup:false,bossContactWidth:1.94,bossSweptContact:true,
  selfMove:{mode:'charge',distance:chargeTravelRange,duration:chargeTravelSeconds,collisionStops:true,allowStationary:true,easeTravel:true,stopShortOfTarget:.95},
 });
 const sabreReach=3.8;
 const sabre=step(GARETH_SABRE,.50,.24,11,{
  ...fan(2.80,88),innerRadiusMetres:.23,offsetZ:1.0,offsetX:-.22,aimFromOffset:true,
 },'sweep',{active:.21,waveThicknessMetres:.52,waveTravel:{radiusMetres:5.15,duration:.51},sweepArc:'clockwise',bossPoseVariant:0,extendOffscreenWindup:false});
 // The returning cut starts in the downstroke's loaded finish. A flank or
 // break in sight ends the chain while a wave already released keeps moving.
 const returnCut=step(GARETH_RETURN_CUT,.24,.13,6,{
  ...sabre.geometry[0],radiusMetres:2.55,angleDegrees:96,offsetX:-.12,offsetZ:.92,
 },'sweep',{active:.22,waveThicknessMetres:.54,waveTravel:{radiusMetres:4.8,duration:.48},sweepArc:'counterclockwise',
  bossFlatPose:'gareth_sabre_return',extendOffscreenWindup:false,
  bossFollowUp:{maxRange:3.55,maxAngleDegrees:49,maxTurnDegrees:31,allowHitDuringPreviousStepProtection:true},
 });
 const chargeCut=step(GARETH_SABRE,.34,.16,11,{...sabre.geometry[0],offsetZ:.28},'sweep',{
  active:.28,waveThicknessMetres:.52,waveTravel:{radiusMetres:4.65,duration:.48},sweepArc:'clockwise',bossPoseVariant:2,extendOffscreenWindup:false,
  bossFollowUp:{minPhase:1,maxRange:3.05,signedAngleDegrees:[-80,20],allowHitDuringPreviousStepProtection:true},
 });
 const throwAfterCharge={...followWith(projectile,.66),bossFlatPose:'gareth_charge_throw',bossImpactMultiplier:.14,
  bossFollowUp:{...javelinWindow,minRange:4,minPhase:0 as const,maxAngleDegrees:90}};
 add(profile,GARETH_CHARGE,'boss.garethCharge',[
  charge,{...chargeCut,bossFollowUp:{...chargeCut.bossFollowUp!,otherwise:'skip'}},throwAfterCharge,
 ],chargeStartRange,.81,{minRange:sabreReach,cooldown:3,legacyKind:'charge',pose:'attack_sword',bossFinalRecovery:.86});
 const shortTravelSeconds=.24;
 const shortCharge=step(GARETH_CHARGE,.49,.24,9,{...lane(2.25,1.72),offsetZ:.58},'rush',{
  active:shortTravelSeconds,extendOffscreenWindup:false,bossContactWidth:1.72,bossSweptContact:true,bossFlatPose:'gareth_short_charge',
  bossWindupMove:{mode:'back',distance:.52,start:.13},
  selfMove:{mode:'charge',distance:2.25,duration:shortTravelSeconds,collisionStops:true,allowStationary:true,easeTravel:true,stopShortOfTarget:1.35},
 });
 const shortCut={...chargeCut,baseDamage:8,bossFollowUp:{...chargeCut.bossFollowUp,minPhase:0 as const,maxRange:2.55,maxAngleDegrees:70,signedAngleDegrees:undefined}};
 add(profile,GARETH_SHORT_CHARGE,'boss.garethShortCharge',[shortCharge,shortCut],sabreReach,1.10,{
  minRange:.85,cooldown:3,legacyKind:'charge',pose:'attack_sword',bossRecoveryByPhase:[1.10,1.04,1.00],
 });
 useCloseCadence(profile.attacks[GARETH_SHORT_CHARGE]);
 add(profile,GARETH_SABRE,'boss.garethSabre',[sabre,returnCut],sabreReach,1.02,{
  cooldown:.40,legacyKind:'swing',bossOpeningWindup:.46,bossOpeningRecovery:.36,bossRecoveryByPhase:[1.02,.98,.94],
 });
 useCloseCadence(profile.attacks[GARETH_SABRE]);
 const guard=step(GARETH_GUARD,.36,.12,0,{kind:'none',origin:'caster'},undefined,{
  active:.65,bossPoseVariant:1,extendOffscreenWindup:false,
  guard:{arcDegrees:120,damageMultiplier:.40},
 });
 add(profile,GARETH_GUARD,'boss.garethGuard',[guard],12,.50,{minRange:2.65,cooldown:8.3});
 const rotation=[GARETH_SABRE,GARETH_SHORT_CHARGE,GARETH_CHARGE,GARETH_JAVELIN];
 const guardedRotation=[...rotation,GARETH_GUARD];
 encounter(profile,25,1,'#a4a6a7',rotation,guardedRotation,GARETH_JAVELIN);
 setBossRotations(profile,'standard',4.8,[rotation,guardedRotation,guardedRotation]);
 useBossKit(profile,GARETH_JAVELIN,GARETH_CHARGE);
 setBossImpact(profile,2.31,{[GARETH_SHORT_CHARGE]:1.19,[GARETH_JAVELIN]:1.23,[GARETH_CHARGE]:1.34});
 profile.bossTactics!.rangedDistance=javelinMinRange;
 profile.bossTactics!.retreatInterceptId=GARETH_CHARGE;
 return profile;
}
