import {CAMPAIGN_MAX_LEVEL,combatBudgetLevel,PLAYER_MAX_XP} from './CampaignProgression';
/** Online idle has a sub-budget within the shared daily combat allowance. */
export const HUNT_EXPERIENCE_POLICY={
 dailyCap:1000,
 utcOffsetHours:8,
 rates:[100,75,50,25] as readonly number[],
} as const;
export function materialBoostThreshold(level:number){
 return level<=5?1000:level<=10?1500:level<=15?3000:level<=20?6000:6000+Math.floor((level-20)/10)*1500;
}
// A fresh character can earn enough combat XP to finish in a single day.
// Idle hunting alone is still limited by its separate degrading allowance.
export function dailyCombatExperienceCap(level:number){return level>=CAMPAIGN_MAX_LEVEL?0:PLAYER_MAX_XP;}
/** Per-kill rewards stay independent of the XP needed to level up. */
export function huntingKillExperience(enemyLevel:number,playerLevel:number,elite=false){
 const level=Math.max(1,Math.min(CAMPAIGN_MAX_LEVEL-1,Math.floor(enemyLevel))),effective=Math.min(level,playerLevel+2);
 // Higher level patrols also return to earlier fields. Keep a useful reward
 // there without making the starter packs the fastest source.
 const base=effective<=4?effective+1:Math.floor(2*(5+combatBudgetLevel(effective)));
 const difference=Math.max(0,playerLevel-level-4);
 const rate=Math.max(45,100-12*difference);
 return Math.max(1,Math.floor(base*rate/100))*(elite?4:1);
}
