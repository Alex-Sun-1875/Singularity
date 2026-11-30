import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,encounter,fan,followWith,lane,setBossRotations,step,target,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';
import {MAIN_STORY_BOSSES} from '../../../../data/MainStoryBosses';

export const NAILOS_ID=MAIN_STORY_BOSSES.nailos.id;
export const NAILOS_ASSET='nailos/whole-body';
export const NAILOS_WING='nailos-wing';
export const NAILOS_STONE='nailos-stone';
export const NAILOS_HOOK='nailos-hook';
export const NAILOS_BARRIERS='nailos-barriers';
export const NAILOS_BURST='nailos-burst';

export function createNailosProfile(){
 const profile=createBeastCombatProfile(NAILOS_ID,combatText('boss.nailosName'),[],0,{
  hurtRadius:1.18,solidBody:true,attackSlotCost:2,
  movement:{speed:3.25,turnRate:6.8,preferredRange:2.5,awarenessRange:19,damagedAwarenessRange:24},
  source:{catalog:'docs/design/campaign-boss-roster-v2.md',catalogSha256:'',
   description:'Stone wings, ballistic slabs, a physical hook, temporary barriers and a four-part burst.',adapterTuning:[]},
 });
 profile.bossAppearance={flatAsset:NAILOS_ASSET,skeletalAsset:'captain',flatLowBody:true};

 const wingRange=4.6,wingArc=115;
 const wing=step(NAILOS_WING,.50,.27,24,{...fan(wingRange,wingArc),innerRadiusMetres:.7},'sweep',{
  active:.18,sweepArc:'clockwise',bossPoseVariant:0,extendOffscreenWindup:false,
 });
 const backWing={...followWith(wing,.42),sweepArc:'counterclockwise' as const,bossFlatPose:'wing_return',
  bossFollowUp:{minPhase:2 as const,maxRange:3.8,maxAngleDegrees:100,maxTurnDegrees:50},
 };
 add(profile,NAILOS_WING,'boss.nailosWing',[wing,backWing],wingRange,.65,{cooldown:.65,bossFinalRecovery:.96});
 useCloseCadence(profile.attacks[NAILOS_WING]);

 const stoneRange=16,stoneFlight=.36;
 const stone=step(NAILOS_STONE,.85,.31,26,target(2),'volley',{
  active:stoneFlight+.12,impactDelaySeconds:stoneFlight,extendOffscreenWindup:false,
 });
 const secondStone={...followWith(stone,.82),bossFollowUp:{minPhase:2 as const,minRange:7,maxRange:stoneRange,maxAngleDegrees:100}};
 add(profile,NAILOS_STONE,'boss.nailosStone',[stone,secondStone],stoneRange,.63,{
  minRange:7,cooldown:1.65,legacyKind:'shot',pose:'spell',bossFinalRecovery:1.02,
 });

 const hookRange=10;
 const hook=step(NAILOS_HOOK,.64,.29,15,{...lane(hookRange,.86),offsetX:.52,offsetZ:.75},'volley',{
  active:.70,bossPoseVariant:1,extendOffscreenWindup:false,
  projectile:{kind:'spell',speed:24,range:hookRange,radius:.43,count:1,spreadDegrees:0,element:'physical',
   collidesWithWalls:true,homing:false,trackLaunch:true,pullMetres:1.6},
 });
 const catchWing={...followWith(wing,.46),bossFollowUp:{minPhase:1 as const,maxRange:wingRange,
  maxAngleDegrees:90,maxTurnDegrees:55,requiresPreviousHit:true as const}};
 add(profile,NAILOS_HOOK,'boss.nailosHook',[hook,catchWing],hookRange,.76,{
  minRange:4,cooldown:3.2,legacyKind:'shot',bossFinalRecovery:1.02,
 });

 const pillars=step(NAILOS_BARRIERS,.90,.48,19,target(.65),'fault',{
  active:.16,impactDelaySeconds:0,bossPoseVariant:2,extendOffscreenWindup:false,
  geometry:[{...target(.65),offsetX:-1.60,offsetZ:.18},{...target(.65),offsetX:1.60,offsetZ:.18},{...target(.65),offsetZ:-1.75}],
  zone:{duration:2,tickInterval:1,tickBaseDamage:0,element:'physical',maxTicks:0,maxActivePerOwner:1,
   blocksMovement:true,escapeWidthMetres:2},
 });
 add(profile,NAILOS_BARRIERS,'boss.nailosBarriers',[pillars],9,.88,{minRange:3,cooldown:5.4});

 const burstRadius=6.5,burstSector=55;
 const burst=step(NAILOS_BURST,1.05,.66,30,fan(burstRadius,burstSector),'shockwave',{
  active:.55,waveThicknessMetres:1.18,bossPoseVariant:3,extendOffscreenWindup:false,
  geometry:[0,90,180,270].map(angleOffsetDegrees=>({...fan(burstRadius,burstSector),innerRadiusMetres:1.20,angleOffsetDegrees})),
 });
 add(profile,NAILOS_BURST,'boss.nailosBurst',[burst],burstRadius,1.15,{bossSignature:true,bossFinalRecovery:1.15});

 const opening=[NAILOS_WING,NAILOS_HOOK,NAILOS_STONE];
 const second=[NAILOS_WING,NAILOS_BARRIERS,NAILOS_HOOK,NAILOS_STONE];
 const final=[NAILOS_WING,NAILOS_HOOK,NAILOS_WING,NAILOS_STONE,NAILOS_BARRIERS];
 encounter(profile,25,1,'#ab9675',opening,second,NAILOS_BARRIERS);
 profile.bossEncounter!.finalPhase={threshold:.25,cycle:final,opener:NAILOS_BURST};
 setBossRotations(profile,'heavy',5.7,[opening,second,final]);
 useBossKit(profile,NAILOS_STONE,NAILOS_HOOK);
 return profile;
}
