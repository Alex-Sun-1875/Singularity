import type {CampaignEnemyDef} from '../../../../../campaign/data/Campaign';
import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,closeFollowUp,encounter,fan,lane,pressureImpact,pressureLines,ring,setBossImpact,setBossRangedPressure,setBossRotations,step,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';
import {MAIN_STORY_BOSSES} from '../../../../data/MainStoryBosses';

const {id:SAILS_ID,area,level,firstClearExperience,maxHp}=MAIN_STORY_BOSSES.sails;
export const SAILS_ENEMY:CampaignEnemyDef={
 id:SAILS_ID,name:combatText('boss.sailsName'),region:'U2',hp:maxHp,baseHp:maxHp,baseDamage:18,
 level,arena:area,mandatory:true,firstClearExperience,
};

export function createSailsProfile(){
 const profile=createBeastCombatProfile(SAILS_ID,SAILS_ENEMY.name,[],0,{
  hurtRadius:1.16,solidBody:true,attackSlotCost:2,recoveryDamageMultiplier:1.38,
  movement:{speed:2.68,turnRate:5.8,preferredRange:2.38,awarenessRange:17,damagedAwarenessRange:23},
  bossAppearance:{flatAsset:'sails/whole-body',skeletalAsset:'captain',flatLowBody:true,
   flatHeadroom:{topMetres:3.8,captionLiftMetres:.74,nearMetres:6,fadeMetres:4},
   flatMotion:{reach:.049,brace:.048,twist:.043}},
  bossReleaseMaterial:'surge',
  source:{catalog:'docs/design/campaign-boss-roster-v2.md',catalogSha256:'',
   description:'The Abyssal Tidebeast blocks the guide rope in the northeast channel.',adapterTuning:[]},
 });

 // Two parallel arms land beside the centreline. A low planted arm can
 // immediately rake across the front, but cannot track a flank or retreat.
 const lash=step('paired-arms',.65,.39,19,lane(4.8,1.35),'fault',{
  active:.25,bossFlatPose:'attack_sword',geometry:[-.63,.63].map(offsetX=>({...lane(4.8,1.35),offsetX})),
 });
 const rake=step('reef-sweep',.68,.39,17,fan(4.05,142),'sweep',{
  active:.29,bossFlatPose:'reef',sweepArc:'clockwise',
 });
 const returnRake={...rake,id:'low-return',baseDamage:13,windup:.39,lock:.25,bossFlatPose:'reef_return',
  bossFollowUp:{...closeFollowUp(4.2,44),minPhase:1 as const,allowHitDuringPreviousStepProtection:true as const}};
 const counter={...lash,id:'cross-drop',baseDamage:14,windup:.45,lock:.28,bossFlatPose:'drop_return',
  bossFollowUp:{...closeFollowUp(4.65,38),allowHitDuringPreviousStepProtection:true as const}};
 add(profile,'sails-lash','boss.sailsLash',[lash,returnRake],4.52,.98,{cooldown:1.15});
 add(profile,'sails-reef','boss.sailsSweep',[rake,counter],3.95,1.04,{cooldown:2.2});
 useCloseCadence(profile.attacks['sails-lash']);
 useCloseCadence(profile.attacks['sails-reef']);

 // Stand close to the shell or move through the moving crest. In the final
 // phase the returning arms punish staying directly in front of the mouth.
 const surge=step('bell-crest',.98,.62,21,ring(8.6,1.78),'shockwave',{
  active:.72,waveThicknessMetres:1.12,element:'lightning',bossBrush:'thunder',bossFlatPose:'tide',
 });
 add(profile,'sails-breaker','boss.sailsBreaker',[surge,{...counter,id:'tide-drop',windup:.54,
  bossFlatPose:'tide_return',bossFollowUp:{...counter.bossFollowUp,minPhase:2}}],8.6,1.16,
  {pose:'spell',bossSignature:true,cooldown:6.8});

 const pearl=step('pearl',.89,.48,17,lane(17,.72),'volley',{
  active:.24,bossFlatPose:'spell',element:'lightning',
  projectile:{kind:'spell',speed:15.4,range:17,radius:.36,count:3,spreadDegrees:32,element:'lightning',collidesWithWalls:true,homing:false},
 });
 add(profile,'sails-pearl','boss.sailsPearl',[pearl],15.5,1.02,
  {minRange:4.2,cooldown:2.6,legacyKind:'shot',pose:'spell'});
 const opening=['sails-lash','sails-reef','sails-pearl'];
 const second=['sails-reef','sails-breaker','sails-lash','sails-pearl'];
 const final=['sails-lash','sails-reef','sails-breaker','sails-reef','sails-pearl'];
 encounter(profile,24,1,'#60dbdc',opening,second,'sails-breaker');
 profile.bossEncounter!.finalPhase={threshold:.25,cycle:final,opener:'sails-breaker'};
 setBossRotations(profile,'heavy',5,[opening,second,final]);
 // Leave the central channel dry, then target the player instead of
 // replaying the same fork. Each new crest has its own lock.
 profile.bossTactics!.rangedAttackId='sails-pearl';
 setBossRangedPressure(profile,'sails-fork','boss.sailsFork',
  {...pressureLines('split',15.5,1.65,[-14,14],'lightning'),bossFlatPose:'tide'},
  {...pressureImpact('upwell',2.1,'lightning'),bossFlatPose:'gather_return',bossBrush:'thunder'},
  {...pressureLines('channel',15.5,2.15,[0],'lightning'),bossFlatPose:'gather_return'});
 useBossKit(profile,'sails-pearl','sails-fork');
 setBossImpact(profile,1.08,{'sails-breaker':1.06,'sails-pearl':1.36,'sails-fork':1.28});
 return profile;
}
