import {CHAINWELL_ARCHER,CHAINWELL_MAGE} from '../../chapters/chapter-02/bosses/chainwell-warden/data/ChainwellTriad';
import type {EnemySpawn} from '../../core/Contracts';
import {CAMPAIGN_PHASES,CAMPAIGN_MAX_LEVEL,combatBudgetLevel} from '../../progression/data/CampaignProgression';
import type {DefenseRatings} from './CombatBalance';
import {BRIDGE_WARDEN_ID,mainStoryBoss} from '../../chapters/data/MainStoryBosses';

/** Fixed authored-content budgets. Never depend on player level or equipment. */
export const ENEMY_DURABILITY={base:80,perLevel:30,quadratic:1.25,light:.85,heavy:1.25,elite:3,firstBoss:CAMPAIGN_PHASES[0].bossDurabilityMultiplier,mainBoss:CAMPAIGN_PHASES[1].bossDurabilityMultiplier,beastBoss:12,waveVeteran:1.2} as const;
type EnemyBudget=Pick<EnemySpawn,'kind'|'bossId'|'templateId'|'level'>&{respawnCount?:number};
const BOSS_DEFENSE:Readonly<Record<string,DefenseRatings>>={
 BEAST_SAILS:{armor:55,fire:38,lightning:0,arcane:43},
 BEAST_HRAG:{armor:54,fire:51,lightning:22,arcane:32},
 BOSS_R1:{armor:51,fire:14,lightning:6,arcane:28},
 BOSS_GARETH:{armor:44,fire:72,lightning:47,arcane:28},
 BOSS_NAILOS:{armor:32,fire:13,lightning:12,arcane:14},
 BOSS_R3:{armor:58,fire:20,lightning:18,arcane:34},
 BOSS_R2:{armor:68,fire:37,lightning:41,arcane:35},
 SIDE_C2_FORGE:{armor:63,fire:40,lightning:24,arcane:29},
 [CHAINWELL_ARCHER]:{armor:28,fire:16,lightning:21,arcane:24},
 [CHAINWELL_MAGE]:{armor:19,fire:35,lightning:32,arcane:44},
 SIDE_C2_ORDERS:{armor:59,fire:31,lightning:29,arcane:44},
 SIDE_C2_BRIDGE:{armor:70,fire:30,lightning:31,arcane:32},
 BEAST_RIDGEBREAKER:{armor:62,fire:36,lightning:32,arcane:26},
};
const REMATCH_BOSS_DEFENSE:Readonly<Partial<Record<string,DefenseRatings>>>={
 BOSS_NAILOS:{...BOSS_DEFENSE.BOSS_NAILOS,armor:39,fire:13,lightning:9},
 BOSS_R1:{...BOSS_DEFENSE.BOSS_R1,armor:61,fire:24,lightning:4},
 BOSS_GARETH:{...BOSS_DEFENSE.BOSS_GARETH,armor:47,fire:90,lightning:45},
 BOSS_R3:{...BOSS_DEFENSE.BOSS_R3,armor:67,fire:72,lightning:32},
 BEAST_SAILS:{...BOSS_DEFENSE.BEAST_SAILS,armor:65,fire:78,lightning:23},
 BEAST_HRAG:{...BOSS_DEFENSE.BEAST_HRAG,armor:64,fire:70,lightning:17},
};
const REMATCH_SWORD_ARMOR:Readonly<Partial<Record<string,number>>>={
 BOSS_NAILOS:48,
 BEAST_HRAG:50,
};
export const bossDefense=(e:Pick<EnemySpawn,'bossId'|'templateId'>):DefenseRatings|undefined=>BOSS_DEFENSE[e.bossId??e.templateId??''];
const UNARMORED:DefenseRatings={armor:0,fire:0,lightning:0,arcane:0};
export function enemyDefense(e:EnemyBudget,swordPhysical=false):DefenseRatings{
 const id=e.bossId??e.templateId??'';
 const rematch=(e.respawnCount??0)>0?REMATCH_BOSS_DEFENSE[id]:undefined;
 if(rematch){
  const armor=swordPhysical?REMATCH_SWORD_ARMOR[id]:undefined;
  return armor===undefined?rematch:{...rematch,armor};
 }
 const boss=bossDefense(e);
 if(boss)return boss;
 if(!e.templateId)return UNARMORED;
 const armor=e.kind==='shield'?10:e.kind==='captain'?8:e.kind==='archer'?2:4;
 return {armor,fire:0,lightning:0,arcane:0};
}
export const BOSS_INCOMING={opening:1.22,second:1.34,final:1.48} as const;
export const BOSS_DEFENSE_OPENING={recovery:.38,stagger:.22} as const;
const contentLevel=(level=1)=>Math.max(1,Math.min(CAMPAIGN_MAX_LEVEL,level));
export function ordinaryEnemyHealth(level=1):number {const n=combatBudgetLevel(contentLevel(level))-1;return ENEMY_DURABILITY.base+ENEMY_DURABILITY.perLevel*n+ENEMY_DURABILITY.quadratic*n*n;}
function enemyHealthMultiplier(e:EnemyBudget):number {
 const id=e.bossId??e.templateId??'';
 if(id===BRIDGE_WARDEN_ID)return 5;
 if(id.startsWith('SIDE_C2_')||id===CHAINWELL_ARCHER||id===CHAINWELL_MAGE){
  const budget=Math.max(ENEMY_DURABILITY.beastBoss,(11000+300*Math.max(0,combatBudgetLevel(contentLevel(e.level))-12))/ordinaryEnemyHealth(e.level));
  const share=id==='SIDE_C2_ORDERS'?.44:id===CHAINWELL_ARCHER?.29:id===CHAINWELL_MAGE?.27:1;
  return budget*share;
 }
 if(/^BOSS_R[1-8]$/.test(id))return CAMPAIGN_PHASES[Number(id.slice(6))-1].bossDurabilityMultiplier;
 if(id.startsWith('ELITE_')||id.includes('ALPHA'))return ENEMY_DURABILITY.elite;
 if(e.bossId)return id==='BEAST_RIDGEBREAKER'?ENEMY_DURABILITY.beastBoss:ENEMY_DURABILITY.mainBoss;
 if(e.kind==='archer'||/SPITTER|SPIDER|SCARAB/.test(id))return ENEMY_DURABILITY.light;
 if(id==='BEAST_QUARRY_MAW')return 1.19;
 if(e.kind==='shield'||/IRON_HIDE|CINDER_CRAWLER/.test(id))return ENEMY_DURABILITY.heavy;
 return 1;
}
export const enemyContentHealth=(e:EnemyBudget)=>mainStoryBoss(e.bossId??e.templateId)?.maxHp??Math.round(ordinaryEnemyHealth(e.level)*enemyHealthMultiplier(e));
/** A veteran is a stronger member, not a second source of level growth. Other
 * reinforcements keep their ordinary archetype budget and attack damage. */
export function campaignWaveHealth(fullHp:number,_level:number,_kind:EnemySpawn['kind'],veteran:boolean,_filler:boolean):number {
 return Math.round(fullHp*(veteran?ENEMY_DURABILITY.waveVeteran:1));
}
/** Baseline damage rises with content level; the authored move's relative
 * strength, anticipation, hit count and element remain meaningful. */
export function enemyDamageMultiplier(e:Pick<EnemySpawn,'bossId'|'level'>):number {
 const n=combatBudgetLevel(contentLevel(e.level))-1,boss=mainStoryBoss(e.bossId);
 return (14+.75*n)/12*(boss?.damage??1);
}
