import type {CampaignEnemyDef} from '../../../../../campaign/data/Campaign';
import type {CampaignEventDef} from '../../../../../campaign/data/CampaignEvents';
import type {AreaDef,EnemySpawn} from '../../../../../core/Contracts';
import {createBeastCombatProfile} from '../../../../../combat/data/BeastCombatProfile';
import {add,chargeStep,closeFollowUp,encounter,fan,lane,setBossRangedPressure,setBossRotations,step,useBossKit,useCloseCadence} from '../../../../../combat/data/BossEncounterRules';
import {combatText} from '../../../../../combat/locales';
import {MAIN_STORY_BOSSES} from '../../../../data/MainStoryBosses';

const {id:HRAG_ID,area:mill,spawn:spawnId,level}=MAIN_STORY_BOSSES.hrag;
export {HRAG_ID};
export const HRAG_TRAIL_OPEN='hrag:trail-open';
const spawn:EnemySpawn={id:spawnId,kind:'captain',bossId:HRAG_ID,templateId:HRAG_ID,level,x:-8,z:53};
export const HRAG_TRAIL_PACK={area:mill,requires:[HRAG_TRAIL_OPEN],enemies:[spawn]};

export const HRAG_TRAIL:CampaignEventDef={
 id:'hrag-trail',area:mill,label:combatText('boss.hragTrail'),description:combatText('boss.hragTrailDescription'),
 at:{x:-8,z:39},
 choices:[{id:'follow-hrag',label:combatText('boss.hragTrailFollow'),text:combatText('boss.hragTrailSeen'),sets:[HRAG_TRAIL_OPEN]}],
};

export const HRAG_ENEMY:CampaignEnemyDef={
 id:HRAG_ID,name:combatText('boss.hragName'),region:'R1',hp:192,baseHp:192,baseDamage:16,
 level,arena:mill,mandatory:true,firstClearExperience:260,
};

export function installHragEncounter(areas:Record<string,AreaDef>){
 areas[mill].enemies.push({...spawn});
}

export const HRAG_MOVES={
 pounce:'hrag-pounce',turn:'hrag-turn',bite:'hrag-bite',fireball:'hrag-vault',hunt:'hrag-hunt',
} as const;
export const HRAG_POUNCE_BITE='landing-bite';

export function createHragProfile(){
 const {pounce,turn,bite,fireball,hunt}=HRAG_MOVES;
 const wolf=createBeastCombatProfile(HRAG_ID,HRAG_ENEMY.name,[],2.8,{
  hurtRadius:.82,solidBody:true,attackSlotCost:2,
  movement:{speed:2.8,turnRate:7,preferredRange:1.9,awarenessRange:16,damagedAwarenessRange:24},
  source:{catalog:'docs/design/campaign-boss-roster-v2.md',catalogSha256:'',
   description:'Optional mill encounter. Prototype timing and geometry for the five Hrag moves.',adapterTuning:[]},
 });
 wolf.bossAppearance={flatAsset:'hrag/whole-body',skeletalAsset:HRAG_ID,flatLowBody:true,flatAirborne:.20,flatLandingAt:.90,fireSprites:true,
  flatTransitions:{charge:'attack_sword_step0',chargeRecover:'attack_sword_pounce_recover'}};
 const leap=chargeStep('low-pounce',.89,.34,17,8.42,1.78,.56,.85,{bossPoseVariant:0});
 add(wolf,pounce,'boss.hragPounce',[
  {...leap,selfMove:{...leap.selfMove!,stopShortOfTarget:1.08,easeTravel:true}},
  // Give the landing contact's hurt window time to clear before the jaw closes.
  step(HRAG_POUNCE_BITE,.50,.24,14,fan(2.58,94),undefined,{
   active:.20,bossPoseVariant:3,bossFollowUp:{...closeFollowUp(2.72,58),maxAngleDegrees:85},extendOffscreenWindup:false,
  }),
 ],9.5,.86,{minRange:2.6,cooldown:3.4,legacyKind:'charge'});
 add(wolf,bite,'boss.hragBite',[
  step('bite',.64,.40,20,fan(2.7,84),undefined,{active:.19}),
  step('snap-back',.45,.40,15,fan(2.55,100),undefined,{
   active:.18,bossFollowUp:{...closeFollowUp(3.1),minPhase:1},extendOffscreenWindup:false,
  }),
  step('close-jaw',.46,.46,17,fan(2.8,90),undefined,{
   active:.18,bossFollowUp:{...closeFollowUp(3.1),minPhase:2},extendOffscreenWindup:false,
  }),
 ],2.65,.65,{cooldown:1.8});
 useCloseCadence(wolf.attacks[bite],0,1,2);
 add(wolf,turn,'boss.hragTurn',[
  step('ash-sweep',.95,.35,17,{...fan(4.2,150),offsetZ:.82},undefined,{
   active:.42,element:'fire',waveThicknessMetres:.85,bossPoseVariant:1,extendOffscreenWindup:false,
  }),
 ],4.85,.85,{cooldown:6.0});
 const shot=step('fireball',1.08,.80,20,{...lane(14,.88),offsetZ:1.28},'volley',{
  active:.22,element:'fire',bossPoseVariant:2,
  projectile:{kind:'spell',speed:13.5,range:14,radius:.44,count:1,spreadDegrees:0,element:'fire',
   collidesWithWalls:true,homing:{turnRadiansPerSecond:Math.PI}},
 });
 add(wolf,fireball,'boss.hragFireball',[shot],12,1.08,{minRange:5.5,cooldown:4.5,legacyKind:'shot'});
 add(wolf,hunt,'boss.hragHunt',[
  chargeStep('first-pounce',.79,.51,16,4.4,1.75,.33,.85,{bossPoseVariant:0}),
  chargeStep('second-pounce',.56,.38,19,4.8,1.9,.36,.85,{
   bossPoseVariant:0,bossFollowUp:{maxRange:6,maxTurnDegrees:72},extendOffscreenWindup:false,
  }),
 ],6.0,1.02,{minRange:2.8,cooldown:6.0,legacyKind:'charge',bossSignature:true});
 useCloseCadence(wolf.attacks[hunt]);
 const first=[bite,pounce,fireball],second=[turn,pounce,bite,fireball],final=[hunt,turn,bite,pounce,fireball];
 encounter(wolf,34,1,'#aaa99d',first,second,turn);
 setBossRotations(wolf,'pursuit',4.8,[first,second,final]);
 wolf.bossEncounter!.finalPhase={threshold:.25,cycle:final,opener:hunt};
 useBossKit(wolf,fireball);
 setBossRangedPressure(wolf,fireball,'boss.hragFireball',shot,{...shot,id:'second-fireball',baseDamage:16},
  {...shot,id:'third-fireball',baseDamage:18});
 return wolf;
}
