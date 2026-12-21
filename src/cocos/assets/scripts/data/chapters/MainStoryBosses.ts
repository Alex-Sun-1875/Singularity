import type {EnemySpawn} from '../../core/Contracts';

export const NAILOS_TRAIL_OPEN='border:nailos-trail';
export const MILL_LIGHTS='border:mill-lights';
export const HARBOR_ORDERS='highland:harbor-orders';
export const HRAG_HUNT_OPEN='highland:hrag-hunt-open';

export const MAIN_STORY_CASTS_PER_MINUTE=24;
const storyStartInterval=60/MAIN_STORY_CASTS_PER_MINUTE;
export const MAIN_STORY_BOSS_START_INTERVALS=[storyStartInterval,storyStartInterval,storyStartInterval] as const;
export const MAIN_STORY_BOSS_TIMING={
 minimumRecovery:1.40,recoveryFootwork:.18,
 turnRate:3,followUpTurnRate:2.1,startAngleDegrees:30,
 firstWindup:.58,firstLock:.36,followUpLock:.22,maximumLead:.30,
} as const;

// Each encounter uses the same maximum health throughout its life cycle.
// Apply impact at contact so in-flight projectiles remain valid across saves.
export const MAIN_STORY_BOSSES={
 nailos:{id:'BOSS_NAILOS',area:'U1-11',spawn:'u111-nailos',level:6,chapter:1,final:false,firstClearExperience:480,
  maxHp:10000,firstChallengeImpact:.19,rematchImpact:.2942973,
  damage:1.03,phaseDamage:{opening:1.05,second:1.20,final:1.43}},
 mordran:{id:'BOSS_R1',area:'S10',spawn:'s10-captain',level:10,chapter:1,final:true,
  maxHp:12200,firstChallengeImpact:.215,rematchImpact:.5252445,
  damage:1.23,phaseDamage:{opening:1.14,second:1.33,final:1.53}},
 gareth:{id:'BOSS_GARETH',area:'H18',spawn:'campaign-H18-BOSS_GARETH-1',level:17,chapter:2,final:false,
  maxHp:19800,firstChallengeImpact:.328779,rematchImpact:.7658145,
  damage:1.16,phaseDamage:{opening:1.16,second:1.38,final:1.62}},
 hrag:{id:'BEAST_HRAG',area:'H19',spawn:'h19-hrag',level:20,chapter:2,final:true,firstClearExperience:4500,
  maxHp:27000,firstChallengeImpact:.2237301,rematchImpact:.6134535,
  damage:1.06,phaseDamage:{opening:1.04,second:1.29,final:1.50}},
 sails:{id:'BEAST_SAILS',area:'U2-05',spawn:'u205-sails',level:26,chapter:3,final:false,firstClearExperience:8670,
  maxHp:30200,firstChallengeImpact:.97,rematchImpact:2.86,
  damage:1.06,phaseDamage:{opening:1.04,second:1.23,final:1.48}},
 ash:{id:'BOSS_R3',area:'B10',spawn:'campaign-B10-BOSS_R3-1',level:30,chapter:3,final:true,
  maxHp:31200,firstChallengeImpact:.25,rematchImpact:.62,
  damage:1.08,phaseDamage:{opening:1.04,second:1.26,final:1.46}},
} as const;

export const BORDER_FOREMAN={id:'ELITE_01',area:'S13',spawn:'campaign-S13-ELITE_01-1',level:8} as const;

// B10 retains its authored three guards. Its bridge gates the whole encounter.
export const MAIN_STORY_BOSS_PACKS=[
 storyPack(MAIN_STORY_BOSSES.nailos,[],0,15),
 storyPack(BORDER_FOREMAN,['egg-road-mine'],0,15),
 storyPack(MAIN_STORY_BOSSES.mordran,[],0,5),
 storyPack(MAIN_STORY_BOSSES.gareth,[HARBOR_ORDERS],0,15),
 storyPack(MAIN_STORY_BOSSES.hrag,['m4_bridge_reward',HRAG_HUNT_OPEN],0,15),
 // The northeast channel of the streamed sanctuary, away from the stair guards.
 storyPack(MAIN_STORY_BOSSES.sails,['m5_archive','core_plans_known'],94,-42),
];

function storyPack(boss:{id:string;area:string;spawn:string;level:number},requires:string[],x:number,z:number){
 const enemy:EnemySpawn={id:boss.spawn,kind:'captain',bossId:boss.id,templateId:boss.id,contentId:boss.id,level:boss.level,x,z};
 return {area:boss.area,requires,enemies:[enemy]};
}

export const mainStoryBoss=(id:string|undefined)=>Object.values(MAIN_STORY_BOSSES).find(boss=>boss.id===id);
export const isMainStoryBossRematch=(enemy:{bossId?:string;respawnCount?:number})=>(enemy.respawnCount??0)>0&&mainStoryBoss(enemy.bossId)!==undefined;
export const mainStoryBossExperience=(boss:{area:string;spawn:string})=>`enemy:${boss.area}:${boss.spawn}`;

export const BRIDGE_WARDEN_ID='BOSS_R2';
