import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {BORDER_FOREMAN,mainStoryBossExperience,MAIN_STORY_BOSSES} from '../chapters/MainStoryBosses';

/** Shared eight-chapter design budgets. Future phases are planning data only:
 * these records never unlock a map, pay XP or claim an unfinished quest exists.
 */
export const CAMPAIGN_MAX_LEVEL=80;
export const HIGHLAND_ERRAND_XP=3600;
export const CAMPAIGN_RULE_RECEIPTS=['campaign:egg-road:v3'] as const;
export const secondChapterMainExperience=(amount:number)=>amount-Math.round(amount*.075);
export const reducedStoryExperience=(amount:number)=>Math.floor(amount/2);
// Sum of the per-source story cuts in the current chapter-two route.
const SECOND_CHAPTER_STORY_XP_REDUCTION=6459;
// Index is the current level. The opening four upgrades still cost 1,080 XP.
// From level five the curve includes hunting, first clears and optional routes.
const LEVEL_COSTS=[
 0,100,180,310,490,
 1920,3000,4000,4800,5400,
 6000,8000,9500,10500,11500,
 12500,13500,14500,15500,16500,
 17400,18200,19200,20200,21200,
 22200,24800,27400,30000,32600,
] as const;
export const xpToNext=(level:number)=>level>=CAMPAIGN_MAX_LEVEL?0:LEVEL_COSTS[level]??(LEVEL_COSTS[29]+150*(level-29));
export function cumulativeXp(level:number){let n=0;for(let l=1;l<level;l++)n+=xpToNext(l);return n;}
export const CAMPAIGN_TOTAL_EXPERIENCE=cumulativeXp(CAMPAIGN_MAX_LEVEL);
/** A content-production target, never an elapsed-time or login requirement. */
export const CAMPAIGN_PACING={calendarDays:90,activeDays:77,minutesPerActiveDay:[60,120] as const,
 chapterEndDays:[6,15,26,38,50,63,77,90] as const,chapterActiveDays:[5,8,9,10,10,11,12,12] as const,
 typicalExplorationShare:.3,
 status:'design-target-not-ninety-day-playtest',calendarGate:false,missedDaysLoseRewards:false,
} as const;
export const CAMPAIGN_CONTENT_MINUTES=[[360,480],[600,840],[720,960],[780,1020],[840,1080],[900,1140],[960,1200],[960,1200]] as const;
// Levels to prepare for individual story beats. Only the task guide uses
// these recommendations. A player can keep exploring or pursue another goal.
export const STAGE_RECOMMENDED_LEVELS:Readonly<Record<string,number>>={
 'egg-road-sluice':6,'egg-road-mine':7,'egg-road-quarry':8,'egg-road-oil':9,'egg-road-beacon':9,'egg-road-gate':10,
 'c2-front':11,'c2-stop':12,'c2-quarry':14,'c2-evidence':14,'c2-post':15,'c2-command':16,
 'c2-gareth':17,'c2-oath':18,'c2-pressure':19,'c2-interlock':20,'c2-hrag':20,
 'c3-wind':20,'c3-roll':21,'c3-bells':22,'c3-descent':23,'c3-gate':24,'c3-archive':24,
 'c3-mirrors':25,'c3-reeds':26,'c3-seals':27,'c3-crane':29,'c3-ash':30,
};
const boundedLevel=(level:number)=>Math.min(CAMPAIGN_MAX_LEVEL,Math.max(1,Math.floor(level)));
export const attributePointBudget=(level:number)=>4*(boundedLevel(level)-1);
export const skillPointBudget=(level:number,secondChapter:boolean)=>Math.min(19,boundedLevel(level)-1)+Math.floor(Math.max(0,boundedLevel(level)-20)/2)+(secondChapter?2:0);
/** Player-facing levels describe the eight-chapter journey. Combat keeps the
 * established level-40 endgame scale, with gradual growth between checkpoints. */
export const COMBAT_BUDGET_ANCHORS=[[1,1],[20,20],[30,24],[40,28],[50,32],[60,35],[70,38],[80,40]] as const;
export function combatBudgetLevel(level:number):number {
 const value=Math.min(CAMPAIGN_MAX_LEVEL,Math.max(1,level));
 for(let i=1;i<COMBAT_BUDGET_ANCHORS.length;i++){
  const [end,budget]=COMBAT_BUDGET_ANCHORS[i],[start,previous]=COMBAT_BUDGET_ANCHORS[i-1];
  if(value<=end)return previous+(budget-previous)*(value-start)/(end-start);
 }
 return 40;
}

export const CHAPTER_THREE_OPEN=BUILD_PROFILE.name==='test';
export const CAMPAIGN_PHASES=[
 {chapter:1,level:1,endLevel:10,enhance:1,recommendedBossLevel:10,bossContentLevel:10,bossDurabilityMultiplier:14,released:true},
 {chapter:2,level:11,endLevel:20,enhance:2,recommendedBossLevel:MAIN_STORY_BOSSES.hrag.level,bossContentLevel:MAIN_STORY_BOSSES.hrag.level,bossDurabilityMultiplier:12,released:true},
 {chapter:3,level:21,endLevel:30,enhance:3,recommendedBossLevel:30,bossContentLevel:30,bossDurabilityMultiplier:17,released:CHAPTER_THREE_OPEN},
 {chapter:4,level:31,endLevel:40,enhance:4,recommendedBossLevel:40,bossContentLevel:40,bossDurabilityMultiplier:18,released:false},
 {chapter:5,level:41,endLevel:50,enhance:5,recommendedBossLevel:50,bossContentLevel:50,bossDurabilityMultiplier:18.5,released:false},
 {chapter:6,level:51,endLevel:60,enhance:6,recommendedBossLevel:60,bossContentLevel:60,bossDurabilityMultiplier:19,released:false},
 {chapter:7,level:61,endLevel:70,enhance:7,recommendedBossLevel:70,bossContentLevel:70,bossDurabilityMultiplier:19.5,released:false},
 {chapter:8,level:71,endLevel:80,enhance:8,recommendedBossLevel:80,bossContentLevel:80,bossDurabilityMultiplier:20,released:false},
] as const;
// Keep the character progression cap independent from the published story route.
export const PLAYER_MAX_LEVEL=BUILD_PROFILE.name==='test'?30:20;
export const PLAYER_MAX_XP=cumulativeXp(PLAYER_MAX_LEVEL);
export type CampaignPhase=typeof CAMPAIGN_PHASES[number];
export const campaignPhase=(level:number)=>CAMPAIGN_PHASES.find(p=>level<=p.endLevel)??CAMPAIGN_PHASES[7];

export const RELEASED_CHAPTER_XP_SOURCES:Record<number,{story:string[];fixedFirstClear:string[]}>={
 1:{story:['cart','bridge','tracks','birch','rope','ledger','sluice','mine','quarry','oil','beacon','gate','delivery'].map(id=>'journey:stage:egg-road-'+id),
 fixedFirstClear:[MAIN_STORY_BOSSES.nailos,BORDER_FOREMAN,MAIN_STORY_BOSSES.mordran].map(mainStoryBossExperience)},
 2:{story:['journey:task:highland-front','journey:task:highland-workers','journey:task:highland-hunt','journey:task:highland-ridge','journey:task:highland-oath','M3_XP_1','M4_XP_1','M4_XP_2'],fixedFirstClear:[
  'enemy:H03:campaign-H03-U1-1-1','enemy:H03:campaign-H03-R2-1-2',
  'enemy:H03:campaign-workshop-crawler','enemy:H03:campaign-workshop-spitter','enemy:H03:campaign-workshop-hound-a','enemy:H03:campaign-workshop-hound-b',
  mainStoryBossExperience(MAIN_STORY_BOSSES.gareth),mainStoryBossExperience(MAIN_STORY_BOSSES.hrag),'enemy:H08:campaign-H08-R2-2-2','enemy:H08:campaign-H08-R2-2-3',
 ]},
 3:{story:['journey:task:river-wind','journey:task:river-roll','journey:task:river-bells','journey:task:river-stairs','journey:task:river-reeds','journey:task:river-seals','journey:task:river-home','M5_XP_1','M5_XP_2','M6_XP_1'],fixedFirstClear:[
  'enemy:B02:campaign-B02-R3-1-1','enemy:B02:campaign-B02-R3-1-2',
  'enemy:B07:campaign-B07-R3-3-1','enemy:B07:campaign-B07-R3-1-2',
  'enemy:U2-05:campaign-U2-05-U2-2-1','enemy:U2-05:campaign-U2-05-U2-4-2',
  'enemy:B09:campaign-B09-R3-4-1','enemy:B09:campaign-B09-R3-2-2',
  'enemy:B11:campaign-B11-R3-4-1','enemy:B11:campaign-B11-R3-1-2',
  mainStoryBossExperience(MAIN_STORY_BOSSES.sails),mainStoryBossExperience(MAIN_STORY_BOSSES.ash),'enemy:B10:campaign-B10-R3-1-2','enemy:B10:campaign-B10-R3-1-3','enemy:B10:campaign-B10-R1-3-4',
 ]},
};

/** Exit includes the next chapter's entry level. Chapter two reserves part of
 * the growth for exploration or errands, with both available during play.
 * Future source allocations stay unassigned until real content is authored.
 */
export const HIGHLAND_BOSS_BONUS:Readonly<Record<string,number>>={
 [mainStoryBossExperience(MAIN_STORY_BOSSES.gareth)]:2659,
 [mainStoryBossExperience(MAIN_STORY_BOSSES.hrag)]:2873,
};
const STORY_XP:Readonly<Record<number,number>>={
 1:10600,2:secondChapterMainExperience(74200-10600)-SECOND_CHAPTER_STORY_XP_REDUCTION+Object.values(HIGHLAND_BOSS_BONUS).reduce((n,x)=>n+x,0),
 3:90000,
};
export const CAMPAIGN_CHAPTER_BUDGETS=CAMPAIGN_PHASES.map((phase,index)=>{
 const entryTotalXp=cumulativeXp(phase.chapter===3?CAMPAIGN_PHASES[1].endLevel:phase.level);
 const exitLevel=phase.chapter===2||phase.chapter===3?phase.endLevel:CAMPAIGN_PHASES[index+1]?.level??CAMPAIGN_MAX_LEVEL;
 const exitTotalXp=cumulativeXp(exitLevel),sources=RELEASED_CHAPTER_XP_SOURCES[phase.chapter],requiredXp=exitTotalXp-entryTotalXp;
 const mainXp=STORY_XP[phase.chapter]??requiredXp;
 const typicalExplorationXp=Math.round(requiredXp*CAMPAIGN_PACING.typicalExplorationShare);
 const freeCombatXp=Math.max(0,requiredXp-mainXp-typicalExplorationXp);
 const activeDays=CAMPAIGN_PACING.chapterActiveDays[index];
 return {...phase,experience:{entryTotalXp,beforeBossTotalXp:cumulativeXp(phase.recommendedBossLevel),exitLevel,exitTotalXp,
  requiredXp,requiredStoryAndFixedXp:mainXp,mainXp,typicalExplorationXp,freeCombatXp,extraExplorationXp:0,uniqueExplorationXp:typicalExplorationXp,
  mandatoryStory:{status:phase.released?'resolve-existing-source-receipts':'unallocated-planning',sourceIds:sources?.story??[]},
  fixedFirstClear:{status:phase.released?'resolve-existing-source-receipts':'unallocated-planning',sourceIds:sources?.fixedFirstClear??[]},
  optional:{requiredXp:0,availableXp:typicalExplorationXp,policy:'optional exploration adds growth; no mandatory full clear'},
  repeatCombat:{requiredXp:0,targetXp:freeCombatXp,policy:'optional hunting and re-fights; no calendar gate or mandatory daily login'},
 },pacing:{chapterEndDay:CAMPAIGN_PACING.chapterEndDays[index],activeDays,averageXpPerActiveDay:requiredXp/activeDays,
  requiredContentMinutes:CAMPAIGN_CONTENT_MINUTES[index],
  requiredContentCount:Math.ceil(CAMPAIGN_CONTENT_MINUTES[index][0]/25),contentUnitMinutes:25,
  status:phase.released?'authored-content-duration-needs-measurement':'future-content-production-target-only',
 },ttk:{reference:'same-chapter normal equipment, legal skill points, active combat',normalSeconds:[3,6] as const,eliteSeconds:[10,18] as const,
  bossSeconds:phase.chapter===1?[45,70] as const:[60,90] as const,
  bareTimeRatio:[1.5,2.5] as const,developedTimeRatio:[.65,.85] as const,
  status:phase.released?'requires-real-encounter-evidence':'future-content-target-only',
 }};
});

/** Separate source coverage from a planned target without inventing rewards. */
export function chapterExperienceCoverage(chapter:number,storyXp:number,fixedFirstClearXp:number){
 const budget=CAMPAIGN_CHAPTER_BUDGETS.find(p=>p.chapter===chapter);if(!budget)return null;
 const authoredXp=storyXp+fixedFirstClearXp,required=budget.experience.mainXp;
 return {chapter,storyXp,fixedFirstClearXp,authoredXp,requiredXp:required,shortfallXp:Math.max(0,required-authoredXp),
  optionalXpRequired:0,optionalXpAvailable:budget.experience.typicalExplorationXp,extraExplorationXp:budget.experience.extraExplorationXp,repeatCombatXpRequired:0,covered:authoredXp>=required};
}
