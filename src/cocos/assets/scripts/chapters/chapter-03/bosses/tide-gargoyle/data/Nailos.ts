import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,encounter,fan,followWith,lane,setBossImpact,setBossRotations,step,target,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';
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
 profile.recoveryDamageMultiplier=1.40;
 profile.bossAppearance={flatAsset:NAILOS_ASSET,skeletalAsset:'captain',flatLowBody:true,
  flatHeadroom:{topMetres:4.7,captionLiftMetres:1.17,nearMetres:6,fadeMetres:4},
  flatMotion:{reach:.034,brace:.018,twist:.036}};

 const wingRange=5.55,wingArc=126;
 const wing=step(NAILOS_WING,.58,.34,20,{...fan(wingRange,wingArc),innerRadiusMetres:.72},'sweep',{
  active:.32,sweepArc:'clockwise',bossFlatPose:'attack_sword',extendOffscreenWindup:false,
 });
 const backWing={...followWith(wing,.20),baseDamage:5,
  sweepArc:'counterclockwise' as const,bossFlatPose:'wing_return',
  bossFollowUp:{minPhase:1 as const,maxRange:4.65,maxAngleDegrees:94,maxTurnDegrees:46,allowHitDuringPreviousStepProtection:true as const},
 };
 add(profile,NAILOS_WING,'boss.nailosWing',[wing,backWing],wingRange,1.06,{
  cooldown:.48,bossRecoveryByPhase:[1.06,1.02,.98],
 });
 useCloseCadence(profile.attacks[NAILOS_WING]);

 const stoneMinRange=5,stoneRange=17,stoneFlight=.38;
 const stone=step(NAILOS_STONE,.80,.45,25,target(2.28),'volley',{
  active:stoneFlight+.08,impactDelaySeconds:stoneFlight,bossLeadSeconds:.82,bossFlatPose:'spell',extendOffscreenWindup:false,bossImpactMultiplier:.54,
 });
 const secondStone={...followWith(stone,.56),baseDamage:21,bossLeadSeconds:.84,bossFlatPose:'stone_return',bossImpactMultiplier:.14,
  bossFollowUp:{minPhase:0 as const,minRange:6.2,maxRange:stoneRange,maxAngleDegrees:87}};
 const lastStone={...followWith(stone,.52),baseDamage:18,bossLeadSeconds:.79,bossFlatPose:'stone_return',bossImpactMultiplier:.14,
  bossFollowUp:{minPhase:2 as const,minRange:7,maxRange:stoneRange,maxAngleDegrees:82}};
 add(profile,NAILOS_STONE,'boss.nailosStone',[stone,secondStone,lastStone],stoneRange,.66,{
  minRange:stoneMinRange,cooldown:.70,bossOpeningWindup:.50,bossOpeningRecovery:.16,legacyKind:'shot',pose:'spell',bossFinalRecovery:.86,
 });

 // Leave the full flight at long range while a close catch can immediately lower the planted wing.
 const hookStartRange=13,hookFlightRange=18;
 const hook=step(NAILOS_HOOK,.68,.28,22,{...lane(hookFlightRange,.86),offsetX:.52,offsetZ:.75},'volley',{
  active:.81,bossLeadSeconds:.76,bossFlatPose:'hook_cast',extendOffscreenWindup:false,bossImpactMultiplier:.60,
  projectile:{kind:'spell',speed:24,range:hookFlightRange,radius:.43,count:1,spreadDegrees:0,element:'physical',
   collidesWithWalls:true,homing:false,trackLaunch:true,pullMetres:3.25},
 });
 const catchWing={...followWith(wing,.37),baseDamage:16,bossFlatPose:'wing_from_hook',
  bossFollowUp:{minPhase:1 as const,maxRange:wingRange,maxAngleDegrees:90,maxTurnDegrees:55,
   requiresPreviousHit:true as const,otherwise:'skip' as const}};
 const throwAfterHook={...followWith(stone,.61),baseDamage:21,bossFlatPose:'stone_return',bossImpactMultiplier:.14,
  bossFollowUp:{minPhase:1 as const,minRange:5.2,maxRange:stoneRange,maxAngleDegrees:88}};
 add(profile,NAILOS_HOOK,'boss.nailosHook',[hook,catchWing,throwAfterHook],hookStartRange,.72,{
  minRange:4,cooldown:1.65,bossOpeningWindup:.50,bossOpeningRecovery:.16,legacyKind:'shot',bossFinalRecovery:.90,
 });

 const pillars=step(NAILOS_BARRIERS,.90,.48,19,target(.65),'fault',{
  active:.21,impactDelaySeconds:0,bossFlatPose:'pillars',extendOffscreenWindup:false,
  geometry:[{...target(.65),offsetX:-1.60,offsetZ:.18},{...target(.65),offsetX:1.60,offsetZ:.18},{...target(.65),offsetZ:-1.75}],
  zone:{duration:2,tickInterval:1,tickBaseDamage:0,element:'physical',maxTicks:0,maxActivePerOwner:1,
   blocksMovement:true,escapeWidthMetres:2},
 });
 const stoneAfterPillars={...followWith(stone,.97),lock:.80,bossLeadSeconds:1.12,bossFlatPose:'stone_return',bossImpactMultiplier:.14,
  bossFollowUp:{minPhase:1 as const,minRange:5.2,maxRange:13,maxAngleDegrees:55,escape:true as const}};
 add(profile,NAILOS_BARRIERS,'boss.nailosBarriers',[pillars,stoneAfterPillars],12,.89,{minRange:3,cooldown:4.6});

 const burstRadius=10.8,burstSector=54;
 const burst=step(NAILOS_BURST,1.08,.73,24,fan(burstRadius,burstSector),'shockwave',{
  active:.82,waveThicknessMetres:1.18,bossFlatPose:'bell_burst',extendOffscreenWindup:false,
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
 setBossImpact(profile,1.22,{[NAILOS_STONE]:1.76,[NAILOS_HOOK]:1.76,[NAILOS_BURST]:.91});
 profile.bossTactics!.rangedDistance=stoneMinRange;
 profile.bossTactics!.retreatInterceptId=NAILOS_HOOK;
 return profile;
}
