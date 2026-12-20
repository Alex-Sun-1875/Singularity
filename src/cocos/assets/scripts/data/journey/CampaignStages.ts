import type {GameState} from '../../core/GameSession';
import type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';
import {escortSteps} from '../chapters/chapter-01/EggRoad';
export type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';

export const CAMPAIGN_STAGES:CampaignStage[]=escortSteps.map(({area,id,label,story})=>({
 id,chapter:1,name:label,story,area,experience:0,targetTotalXp:0,
 actions:[{kind:'action',area,objectId:id,flag:id}],
}));
export const CAMPAIGN_STAGE_GROUPS=[CAMPAIGN_STAGES];
export const CAMPAIGN_STAGE_XP_TARGETS:Record<string,number>=Object.fromEntries(CAMPAIGN_STAGES.map(s=>[s.id,s.targetTotalXp]));
export const campaignStageBudget=(s:CampaignStage)=>({target:s.targetTotalXp,completion:s.experience});
type State=Pick<GameState,'receipts'|'flags'>;
export const campaignStageKey=(id:string)=>'journey:stage:'+id;
export const campaignStageExperience=(stage:CampaignStage)=>stage.experience;
export function campaignStageActions(s:State,stage:CampaignStage){return stage.actions;}
export function campaignStageActionDone(s:State,value:CampaignStageAction){return !!value.flag&&s.flags[value.flag]===true;}
export function campaignStageSatisfied(s:State,stage:CampaignStage){return stage.actions.every(value=>campaignStageActionDone(s,value));}
export function campaignStageDone(s:State,stage:CampaignStage){return s.receipts[campaignStageKey(stage.id)]===true;}
export function nextCampaignStage(s:State,chapter?:number){return CAMPAIGN_STAGES.find(stage=>(chapter===undefined||stage.chapter===chapter)&&!campaignStageDone(s,stage));}
export function campaignChapterReady(s:Pick<GameState,'receipts'|'progression'>,chapter:number){return chapter===1;}
export function nextCampaignStageAction(s:State,stage:CampaignStage){return campaignStageActions(s,stage).find(value=>!campaignStageActionDone(s,value));}
export function validateCampaignStages(s:GameState){
 let chapter=0,gap=false;
 for(const stage of CAMPAIGN_STAGES){
  if(stage.chapter!==chapter){chapter=stage.chapter;gap=false;}
  const key=campaignStageKey(stage.id),record=s.receipts[key],xp=s.progression.xpReceipts[key];
  if(record===undefined){gap=true;if(xp!==undefined)throw new Error('阶段经验缺少实际完成凭证');continue;}
  // The registry registers this exact completion amount; keep the content
  // validator below it in the dependency graph rather than importing it back.
  const expected=campaignStageExperience(stage);
  if(record!==true||gap||!campaignStageSatisfied(s,stage)||(expected?xp!==expected:xp!==undefined))throw new Error('无效的章节行动阶段凭证');
 }
}
