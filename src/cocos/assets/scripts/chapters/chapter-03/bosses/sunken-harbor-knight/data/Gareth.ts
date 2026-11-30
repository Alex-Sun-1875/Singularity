import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,BOSS_PRESSURE_DISTANCE,encounter,fan,followWith,lane,setBossRotations,step,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';
import {MAIN_STORY_BOSSES} from '../../../../data/MainStoryBosses';

export const GARETH_ID=MAIN_STORY_BOSSES.gareth.id;
export const GARETH_JAVELIN='gareth-javelin';
export const GARETH_CHARGE='gareth-charge';
export const GARETH_SHORT_CHARGE='gareth-short-charge';
export const GARETH_SABRE='gareth-sabre';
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
 profile.bossAppearance={flatAsset:GARETH_FLAT_ASSET,skeletalAsset:GARETH_ID};
 const javelinRange=14,javelinSpeed=28;
 const projectile=step(GARETH_JAVELIN,.92,.26,23,{...lane(javelinRange,.64),offsetZ:GARETH_SPEAR.tipOffset},'volley',{
  active:javelinRange/javelinSpeed,extendOffscreenWindup:false,
  projectile:{kind:'spell',speed:javelinSpeed,previousSpeed:[17,22],range:javelinRange,radius:.32,count:1,spreadDegrees:0,element:'physical',
   collidesWithWalls:true,homing:false,trackLaunch:true},
 });
 const javelinFollow=followWith(projectile,.76);
 const javelinWindow={minRange:BOSS_PRESSURE_DISTANCE,maxRange:javelinRange,maxAngleDegrees:100};
 add(profile,GARETH_JAVELIN,'boss.garethJavelin',[
  projectile,{...javelinFollow,bossFollowUp:{...javelinWindow,minPhase:1}},
  {...javelinFollow,bossFollowUp:{...javelinWindow,minPhase:2}},
 ],javelinRange,.84,{minRange:BOSS_PRESSURE_DISTANCE,cooldown:1.55,legacyKind:'shot',pose:'spell'});
 const chargeTravelSeconds=.60;
 const charge=step(GARETH_CHARGE,.80,.10,24,{...lane(8,1.94),offsetZ:.64},'rush',{
  active:chargeTravelSeconds,extendOffscreenWindup:false,bossContactWidth:1.94,bossSweptContact:true,
  selfMove:{mode:'charge',distance:8,duration:chargeTravelSeconds,collisionStops:true,allowStationary:true,easeTravel:true,stopShortOfTarget:.95},
 });
 const sabreWindupSeconds=.32;
 const sabre=step(GARETH_SABRE,sabreWindupSeconds,.15,20,{
  ...fan(2.40,76),innerRadiusMetres:.23,offsetZ:1.0,offsetX:-.22,aimFromOffset:true,
 },'sweep',{active:.33,waveThicknessMetres:.52,bossPoseVariant:0,extendOffscreenWindup:false});
 const chargeCut=step(GARETH_SABRE,sabreWindupSeconds,.16,sabre.baseDamage,{...sabre.geometry[0],offsetZ:.28},'sweep',{
  active:sabre.active,waveThicknessMetres:sabre.waveThicknessMetres,bossPoseVariant:2,extendOffscreenWindup:false,
  bossFollowUp:{minPhase:1,maxRange:2.65,signedAngleDegrees:[-74,10]},
 });
 const sabreReach=3.4;
 add(profile,GARETH_CHARGE,'boss.garethCharge',[charge,chargeCut],8,.64,{minRange:sabreReach,cooldown:3,legacyKind:'charge',pose:'attack_sword'});
 const shortTravelSeconds=.24;
 const shortCharge=step(GARETH_CHARGE,.34,.12,16,{...lane(1.65,1.72),offsetZ:.58},'rush',{
  active:shortTravelSeconds,extendOffscreenWindup:false,bossContactWidth:1.72,bossSweptContact:true,
  bossWindupMove:{mode:'back',distance:.52,start:.13},
  selfMove:{mode:'charge',distance:1.65,duration:shortTravelSeconds,collisionStops:true,allowStationary:true,easeTravel:true,stopShortOfTarget:1.35},
 });
 const shortCut={...chargeCut,bossFollowUp:{minPhase:1 as const,maxRange:2.55,maxAngleDegrees:70}};
 add(profile,GARETH_SHORT_CHARGE,'boss.garethShortCharge',[shortCharge,shortCut],sabreReach,.62,{
  minRange:.85,cooldown:3,legacyKind:'charge',pose:'attack_sword',bossFinalRecovery:.80,
 });
 useCloseCadence(profile.attacks[GARETH_SHORT_CHARGE]);
 add(profile,GARETH_SABRE,'boss.garethSabre',[sabre],sabreReach,.60,{cooldown:.54,legacyKind:'swing'});
 useCloseCadence(profile.attacks[GARETH_SABRE]);
 const guard=step(GARETH_GUARD,.36,.12,0,{kind:'none',origin:'caster'},undefined,{
  active:.65,bossPoseVariant:1,extendOffscreenWindup:false,
  guard:{arcDegrees:120,damageMultiplier:.40},
 });
 add(profile,GARETH_GUARD,'boss.garethGuard',[guard],12,.50,{cooldown:8.3});
 const rotation=[GARETH_SABRE,GARETH_SHORT_CHARGE,GARETH_CHARGE,GARETH_JAVELIN];
 const guardedRotation=[...rotation,GARETH_GUARD];
 encounter(profile,25,1,'#a4a6a7',rotation,guardedRotation,GARETH_JAVELIN);
 setBossRotations(profile,'standard',4.8,[rotation,guardedRotation,guardedRotation]);
 profile.bossTactics!.startIntervals=[1.36,1.12,1.15];
 useBossKit(profile,GARETH_JAVELIN,GARETH_CHARGE);
 return profile;
}
