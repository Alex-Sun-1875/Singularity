import type {GameState} from '../../core/GameSession';
import {JOURNEY_TASKS,journeyBossKey,journeyTaskKey} from '../../journey/data/ChapterJourney';
import {highlandBlueprintCount,trailComplete} from '../../treasure/common/TreasureRules';
import {TREASURE_TRAILS} from '../../treasure/data/TreasureCatalog';
import {ACHIEVEMENTS,type AchievementId} from '../data/AchievementCatalog';

export type AchievementProgress = Partial<Record<AchievementId,number>>;

/** Saved evidence also supplies progress when loading a pre-achievement journey. */
export function achievementProgress(state:GameState):AchievementProgress {
 let chests=0,hunts=0;
 for(const chest of Object.values(state.treasure?.chests??{}))if(chest.opened)chests++;
 for(const key in state.receipts)if(key.startsWith('journey:hunt:'))hunts+=Number(state.receipts[key]);
 const current:Record<AchievementId,number>={
  FirstJourneyTask:Number(JOURNEY_TASKS.some(task=>state.receipts[journeyTaskKey(task.id)]===true)),
  FirstTreasureChest:chests,
  FiveTreasureChests:chests,
  FieldHunter:hunts,
  GreyCaptainDefeated:Number(state.receipts[journeyBossKey(1)]===true),
  BridgeWardenDefeated:Number(state.receipts[journeyBossKey(2)]===true),
  TreasureTrailCompleted:Number(TREASURE_TRAILS.some(trail=>!trail.mainStory&&!trail.blueprint&&
   state.treasure?.chests[trail.chest]?.opened&&trailComplete(state,trail.id))),
  HomewardBlueprintSet:highlandBlueprintCount(state),
 };
 const best:AchievementProgress={};
 for(const {id,target} of ACHIEVEMENTS){
  const progress=Math.max(state.achievements?.[id]??0,Math.min(target,current[id]));
  if(progress>0)best[id]=progress;
 }
 return best;
}

export function completedAchievements(progress:AchievementProgress):AchievementId[] {
 return ACHIEVEMENTS.filter(({id,target})=>progress[id]===target).map(({id})=>id);
}

export function validateAchievementProgress(value:unknown):void {
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('无效的成就记录');
 for(const [id,progress] of Object.entries(value)){
  const definition=ACHIEVEMENTS.find(entry=>entry.id===id);
  if(!definition||!Number.isSafeInteger(progress)||progress<1||progress>definition.target)throw new Error('无效的成就记录');
 }
}
