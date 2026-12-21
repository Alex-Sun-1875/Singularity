import type {AreaDef} from '../../core/Contracts';
import {CHAPTER_1_SCENES} from '../chapters/chapter-01/Cinematics';
import {CHAPTER_THREE_OPEN} from '../progression/CampaignProgression';
import {CHAPTER_3_SCENES} from '../chapters/chapter-03/Cinematics';
import {CHAPTER_2_SCENES} from '../chapters/chapter-02/Cinematics';
import {FIELD_QUEST_SCENES} from './FieldQuestScenes';
import {EARLY_CHAPTER_SCENES} from './EarlyChapterScenes';
export type {CampaignBeat,CampaignCue,CampaignScene} from '../../cinematics/common/CinematicTypes';
export {CAMPAIGN_BATTLES,campaignBattle} from '../campaign/CampaignBattles';
export const CAMPAIGN_SCENES=[...CHAPTER_1_SCENES,...CHAPTER_2_SCENES,...(CHAPTER_THREE_OPEN?CHAPTER_3_SCENES:[]),...FIELD_QUEST_SCENES.filter(s=>s.chapter===2),...EARLY_CHAPTER_SCENES.filter(s=>s.chapter===2)];
export const campaignScene=(id:string)=>CAMPAIGN_SCENES.find(s=>s.id===id);
export function installCampaignScenes(areas:Record<string,AreaDef>){
 for(const id of ['H01']){const area=areas[id];area.objects.push({id:'campaign-hunt:'+id,action:'hunting_guide',label:'出发狩猎 · 怪物与战役',description:'镇内安全，怪物在野外；打开猎区路线。',x:area.spawn.x+(area.kind==='interior'?2.2:3),z:area.kind==='interior'?-area.depth/2+1.9:area.spawn.z,radius:1.35});}
}
