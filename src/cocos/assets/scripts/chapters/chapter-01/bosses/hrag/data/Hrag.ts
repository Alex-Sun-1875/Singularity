import type {CampaignEnemyDef} from '../../../../../campaign/data/Campaign';
import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,chargeStep,closeFollowUp,encounter,fan,lane,setBossImpact,setBossRotations,step,useBossKit} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';
import {MAIN_STORY_BOSSES} from '../../../../data/MainStoryBosses';

const {id:HRAG_ID,area,level,firstClearExperience}=MAIN_STORY_BOSSES.hrag;
export {HRAG_ID};

export const HRAG_ENEMY:CampaignEnemyDef={
 id:HRAG_ID,name:combatText('boss.hragName'),region:'R2',hp:3800,baseHp:3800,baseDamage:16,
 level,arena:area,mandatory:true,firstClearExperience,
};

export const HRAG_MOVES={
 claw:'hrag-pounce',turn:'hrag-turn',bite:'hrag-bite',fireball:'hrag-vault',hunt:'hrag-hunt',
} as const;
export const HRAG_RIGHT_CLAW='low-pounce',HRAG_LEFT_CLAW='landing-bite';
export const isHragClawStep=(id:string)=>id===HRAG_RIGHT_CLAW||id===HRAG_LEFT_CLAW;

export function createHragProfile(){
 const {claw,turn,bite,fireball,hunt}=HRAG_MOVES;
 const wolf=createBeastCombatProfile(HRAG_ID,HRAG_ENEMY.name,[],2.8,{
  hurtRadius:.82,solidBody:true,attackSlotCost:2,
  movement:{speed:2.8,turnRate:7,preferredRange:1.9,awarenessRange:16,damagedAwarenessRange:24},
  source:{catalog:'docs/design/campaign-boss-roster-v2.md',catalogSha256:'',
   description:'Sluice finale. Five moves including a grounded alternating claw combo.',adapterTuning:[]},
 });
 wolf.recoveryDamageMultiplier=1.47;
 wolf.bossAppearance={flatAsset:'hrag/whole-body',skeletalAsset:HRAG_ID,flatLowBody:true,flatMotion:{reach:.037,brace:.047,twist:.034,lift:.20},flatAirborne:.20,flatLandingAt:.90,fireSprites:true,
  flatTransitions:{charge:'attack_sword_step0',chargeRecover:'attack_sword_pounce_recover'}};
 const waveOrigin=.80;
 const clawWave=(reach:number)=>({...fan(reach-waveOrigin,120),offsetZ:waveOrigin,innerRadiusMetres:.76});
 // The claws retain the .43-second combo while their released waves travel on.
 const rightSwipe=step(HRAG_RIGHT_CLAW,.66,.33,16,clawWave(4.35),'sweep',{
  active:.16,waveThicknessMetres:.94,waveTravel:{radiusMetres:8.70-waveOrigin,duration:.58},bossFlatPose:'claw_right',
 });
 const leftSwipe=step(HRAG_LEFT_CLAW,.13,.08,10,clawWave(3.95),'sweep',{
  active:.14,waveThicknessMetres:.84,waveTravel:{radiusMetres:7.90-waveOrigin,duration:.54},bossFlatPose:'claw_left',
  bossFollowUp:{...closeFollowUp(3.72,38),maxAngleDegrees:64,allowHitDuringPreviousStepProtection:true},extendOffscreenWindup:false,
 });
 // Leave room for the .54 m step and the leading edge of the first claw wave.
 add(wolf,claw,'boss.hragPounce',[
  {...rightSwipe,bossWindupMove:{mode:'forward',distance:.54,start:.04,duration:.24}},
  leftSwipe,
 ],4.22,1.12,{minRange:1.84,cooldown:.85,bossRecoveryByPhase:[1.12,1.04,.98]});
 // Both bites use the first heading. A sidestep past the jaw clears the return bite.
 const quickBite={active:.105,bossFollowUp:{maxRange:3.1,maxAngleDegrees:42},extendOffscreenWindup:false,keepLockedAim:true} as const;
 add(wolf,bite,'boss.hragBite',[
  step('bite',.55,.44,9,fan(2.7,66),undefined,{active:.105}),
  step('snap-back',.16,.096,6,fan(2.55,50),undefined,{...quickBite,bossEndsChain:true}),
  // Preserve the old longer sequence for saves made mid-cast.
  step('close-jaw',.195,.117,17,fan(2.8,50),undefined,{
   ...quickBite,bossFollowUp:{...quickBite.bossFollowUp,minPhase:1},
  }),
  step('counter-jaw',.16,.096,15,fan(2.55,50),undefined,{
   ...quickBite,bossFollowUp:{...quickBite.bossFollowUp,maxRange:3,minPhase:2},bossEndsChain:true,
  }),
  step('last-jaw',.16,.096,15,fan(2.55,50),undefined,{
   ...quickBite,bossFollowUp:{...quickBite.bossFollowUp,maxRange:3,minPhase:2},
  }),
 ],2.65,1.08,{cooldown:.82,bossRecoveryByPhase:[1.08,1.02,.96]});
 add(wolf,turn,'boss.hragTurn',[
  step('ash-sweep',.95,.35,12,{...fan(4.2,150),offsetZ:.82},undefined,{
   active:.42,element:'fire',waveThicknessMetres:.85,bossPoseVariant:1,extendOffscreenWindup:false,
  }),
 ],4.85,.85,{minRange:.85,cooldown:4.4});
 const shot=step('fireball',.90,.40,20,{...lane(17,.88),offsetZ:1.28},'volley',{
  active:.10,element:'fire',bossPoseVariant:2,bossLeadSeconds:.53,bossImpactMultiplier:.52,
  projectile:{kind:'spell',speed:16,previousSpeed:13.5,range:17,radius:.44,count:1,spreadDegrees:0,element:'fire',
   collidesWithWalls:true,homing:{turnRadiansPerSecond:.48}},
 });
 // Closing inside the muzzle or crossing behind a shoulder breaks the next breath.
 const breathFollow={minRange:4.6,maxRange:15,maxAngleDegrees:46};
 const followBall={...shot.projectile!,homing:{turnRadiansPerSecond:.30}};
 add(wolf,fireball,'boss.hragFireball',[
  shot,
  {...shot,id:'second-fireball',windup:.30,lock:.18,baseDamage:25,bossLeadSeconds:.64,bossImpactMultiplier:.13,
   bossFollowUp:breathFollow,projectile:{...followBall,previousBaseDamage:16},extendOffscreenWindup:false},
  {...shot,id:'third-fireball',windup:.31,lock:.186,baseDamage:28,bossLeadSeconds:.70,bossImpactMultiplier:.09,
   bossFollowUp:{...breathFollow,minPhase:1},projectile:{...followBall,previousBaseDamage:18},extendOffscreenWindup:false},
  {...shot,id:'fourth-fireball',windup:.25,lock:.155,bossImpactMultiplier:.09,
   bossFollowUp:{...breathFollow,minPhase:1},projectile:followBall,extendOffscreenWindup:false},
  {...shot,id:'fifth-fireball',windup:.25,lock:.155,baseDamage:25,bossLeadSeconds:.64,bossImpactMultiplier:.09,
   bossFollowUp:{...breathFollow,minPhase:2},projectile:followBall,extendOffscreenWindup:false},
 ],14.5,.52,{minRange:5.1,cooldown:.7,bossOpeningWindup:.58,bossOpeningRecovery:.31,bossFinalRecovery:.54,interruptible:true,legacyKind:'shot'});
 // The chest and near forepaws catch the target just ahead of the landing feet.
 const huntLeap=(id:string,windup:number,damage:number,distance:number,width:number,duration:number)=>
  chargeStep(id,windup,.32,damage,distance,width,duration,.85,{
   bossPoseVariant:0,bossSweptContact:true,geometry:[{...lane(distance,width),offsetZ:.55}],
   selfMove:{mode:'charge',distance,duration,collisionStops:true,collisionStaggerSeconds:.85,
    easeTravel:true,stopShortOfTarget:1.60},
  });
 const firstLeap=huntLeap('first-pounce',.79,17,16.2,2.0,.49);
 const secondLeap=huntLeap('second-pounce',.56,19,9.3,1.95,.38);
 add(wolf,hunt,'boss.hragHunt',[
  {...firstLeap,bossLeadSeconds:.78},
  {...secondLeap,bossLeadSeconds:.72,bossFollowUp:{minRange:3.18,maxRange:7.4,maxAngleDegrees:72,otherwise:'skip'},
   bossEndsChain:true,extendOffscreenWindup:false},
  {...rightSwipe,windup:.51,lock:.22,baseDamage:14,bossFlatPose:'pounce_claw_right',
   bossFollowUp:{...closeFollowUp(3.55,52),maxAngleDegrees:70,minPhase:1},extendOffscreenWindup:false},
  {...leftSwipe,baseDamage:9},
 ],12.2,.5,{minRange:3.35,cooldown:4.8,legacyKind:'charge',bossSignature:true});
 const first=[bite,claw,hunt,fireball,turn];
 const second=[bite,claw,hunt,bite,claw,turn,fireball];
 const final=[hunt,bite,claw,bite,claw,turn,fireball];
 encounter(wolf,34,1,'#aaa99d',first,second,turn);
 setBossRotations(wolf,'pursuit',2.6,[first,second,final]);
 wolf.bossEncounter!.finalPhase={threshold:.25,cycle:final,opener:hunt};
 useBossKit(wolf,fireball);
 setBossImpact(wolf,4.15,{[claw]:2.13,[hunt]:6.08,[fireball]:3.02});
 wolf.bossTactics!.rangedDistance=5.1;
 wolf.bossTactics!.retreatInterceptId=hunt;
 return wolf;
}
