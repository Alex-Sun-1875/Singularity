import type {GameState} from '../../core/GameSession';
import {campaignChapterReady} from '../../data/journey/CampaignStages';
import type {KeyValueStore} from '../../persistence/common/SaveStore';

export const STARTUP_CHAPTER_KEY='sword-fire.startup-chapter';

// Main-story access survives visits to an earlier map. Level alone is insufficient.
export function startupChapter(state:Pick<GameState,'receipts'|'progression'>):1|2|3 {
 return campaignChapterReady(state,3)?3:campaignChapterReady(state,2)?2:1;
}

/** One cosmetic preference for the journey offered by Continue in this build. */
export class StartupChapterPreference {
 private saved?:number;
 remember(storage:KeyValueStore,state?:Pick<GameState,'receipts'|'progression'>):void {
  const chapter=state?startupChapter(state):1;
  if(this.saved===chapter)return;
  try{
   storage.setItem(STARTUP_CHAPTER_KEY,String(chapter));
   this.saved=chapter;
  }catch{/* An optional poster must never change the outcome of a save. */}
 }
}
