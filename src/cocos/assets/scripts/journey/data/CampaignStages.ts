import type {GameState} from '../../core/GameSession';
import {localizeCampaignStages} from '../locales/CampaignStageText';
import {CHAPTER_3_STAGES,MIRROR_LEGACY_XP,MIRROR_SOURCE} from '../../chapters/chapter-03/data/MainStages';
import {CHAPTER_THREE_OPEN,CAMPAIGN_PHASES,reducedStoryExperience,secondChapterMainExperience,type CampaignPhase} from '../../progression/data/CampaignProgression';

import type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';
import {CHAPTER_1_STAGES} from '../../chapters/chapter-01/data/MainStages';
import {CHAPTER_2_STAGES} from '../../chapters/chapter-02/data/MainStages';
export type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';

export const CAMPAIGN_STAGE_GROUPS=[CHAPTER_1_STAGES,CHAPTER_2_STAGES,...(CHAPTER_THREE_OPEN?[CHAPTER_3_STAGES]:[])] as const;
export const CAMPAIGN_STAGES:CampaignStage[]=CAMPAIGN_STAGE_GROUPS.flat();
export const CAMPAIGN_STAGE_XP_TARGETS:Record<string,number>=Object.fromEntries(
 CAMPAIGN_STAGES.map(stage=>[stage.id,stage.targetTotalXp]),
);
export function campaignStageBudget(stage:CampaignStage){
 if(stage.chapter===2){
  const entry=CAMPAIGN_STAGE_XP_TARGETS['c1-return'];
  return {target:entry+secondChapterMainExperience(stage.targetTotalXp-entry),completion:Math.round(stage.experience*.75)};
 }
 return {target:stage.targetTotalXp,completion:stage.experience};
}
type State=Pick<GameState,'receipts'|'flags'>&Partial<Pick<GameState,'progression'>>;
localizeCampaignStages(CAMPAIGN_STAGES);
export const campaignStageKey=(id:string)=>'journey:stage:v2:'+id;
export function campaignStageExperience(stage:CampaignStage){
 const {completion}=campaignStageBudget(stage);
 return stage.chapter===2?reducedStoryExperience(completion):completion;
}
export function campaignStageActions(s:State,stage:CampaignStage):CampaignStageAction[]{
 // Preserve old completions without fabricating a kill, a first-clear flag or loot.
 if(stage.id==='c3-mirrors'&&s.receipts[campaignStageKey(stage.id)]===true&&s.progression?.xpReceipts[MIRROR_SOURCE]===MIRROR_LEGACY_XP)
  return stage.actions.filter(action=>action.kind!=='boss');
 return stage.actions.map(value=>value.branch==='quarry'?{kind:'event',area:s.receipts['chapter2:quarry-rescue:choice']==='ledger'?'H07':'H06',eventId:s.receipts['chapter2:quarry-rescue:choice']==='ledger'?'c2-ledger-safe':'c2-witness-safe'}:{...value});
}
export function campaignStageActionDone(s:State,value:CampaignStageAction){
 if(value.kind==='treasure'&&value.treasureReceipt){
  const record=s.receipts[value.treasureReceipt];
  return value.treasureKind==='clue'?record===true:typeof record==='string';
 }
 return value.kind==='task'?s.receipts['journey:task:'+value.taskId]===true:value.kind==='event'?s.receipts['campaign:'+value.eventId]===true:!!value.flag&&s.flags[value.flag]===true;
}
export function campaignStageSatisfied(s:State,stage:CampaignStage){return campaignStageActions(s,stage).every(value=>campaignStageActionDone(s,value));}
export function campaignStageDone(s:State,stage:CampaignStage){return s.receipts[campaignStageKey(stage.id)]===true;}
export function nextCampaignStage(s:State,chapter?:number){return CAMPAIGN_STAGES.find(stage=>(chapter===undefined||stage.chapter===chapter)&&CAMPAIGN_PHASES.some(phase=>phase.chapter===stage.chapter&&phase.released)&&!campaignStageDone(s,stage));}
export function campaignChapterReady(s:Pick<GameState,'receipts'|'progression'>,chapter:number){
 if(!CAMPAIGN_PHASES.find(phase=>phase.chapter===chapter)?.released)return false;
 if(chapter===1)return true;
 if(chapter===2)return s.progression.secondChapter;
 if(chapter===3&&s.receipts[campaignStageKey('c2-contact')]!==true)return false;
 const previous=CAMPAIGN_PHASES.find(phase=>phase.chapter===chapter-1);
 return !!previous?.released&&s.progression.level>=previous.endLevel&&s.receipts[`journey:boss:${previous.chapter}`]===true;
}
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
