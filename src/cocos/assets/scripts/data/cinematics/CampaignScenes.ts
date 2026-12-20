import {CHAPTER_1_SCENES} from '../chapters/chapter-01/Cinematics';
export type {CampaignBeat,CampaignCue,CampaignScene} from '../../cinematics/common/CinematicTypes';
export {CAMPAIGN_BATTLES,campaignBattle} from '../campaign/CampaignBattles';
export const CAMPAIGN_SCENES=CHAPTER_1_SCENES;
export const campaignScene=(id:string)=>CAMPAIGN_SCENES.find(s=>s.id===id);
