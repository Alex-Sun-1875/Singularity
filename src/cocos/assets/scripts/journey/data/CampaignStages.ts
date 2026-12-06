import type {GameState} from '../../core/GameSession';
import {localizeCampaignStages} from '../locales/CampaignStageText';
import {CAMPAIGN_PHASES,usesCampaignFights,usesCampaignPatrols,usesChapterFieldRoute,usesChapterExpeditions,usesChapterDailyBalance,usesChapterStoryBalance,reducedStoryExperience,secondChapterMainExperience,type CampaignPhase} from '../../progression/data/CampaignProgression';
import {CAMPAIGN_CHAPTER_TWO_EXPERIENCE_V3,CAMPAIGN_MAIN_EXPERIENCE_V2} from '../../progression/data/LegacyCampaignExperience';

import type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';
import {CHAPTER_1_STAGES} from '../../chapters/chapter-01/data/MainStages';
import {CHAPTER_2_STAGES} from '../../chapters/chapter-02/data/MainStages';
export type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';

export const CAMPAIGN_STAGE_GROUPS=[CHAPTER_1_STAGES,CHAPTER_2_STAGES] as const;
export const CAMPAIGN_STAGES:CampaignStage[]=CAMPAIGN_STAGE_GROUPS.flat();
export const CAMPAIGN_STAGE_XP_TARGETS:Record<string,number>=Object.fromEntries(
 CAMPAIGN_STAGES.map(stage=>[stage.id,stage.targetTotalXp]),
);
// The previous route remains playable in saves that have started chapter two.
const V4_STAGE_XP:Readonly<Record<string,readonly [target:number,completion:number]>>={
 'c2-front':[11100,120],'c2-orders':[12500,220],'c2-workshop':[17700,400],'c2-stop':[20500,200],
 'c2-heat':[21100,100],'c2-quarry':[29900,300],'c2-evidence':[30300,400],'c2-post':[31600,240],
 'c2-post-return':[35300,240],'c2-command':[38200,200],'c2-oath':[52000,350],'c2-pressure':[64200,320],
};
export function campaignStageBudget(stage:CampaignStage,fieldRoute:boolean,dailyBalance=false){
 const prior=!fieldRoute?V4_STAGE_XP[stage.id]:undefined;
 if(stage.chapter===2&&dailyBalance){
  const entry=CAMPAIGN_STAGE_XP_TARGETS['c1-return'];
  return {target:entry+secondChapterMainExperience(stage.targetTotalXp-entry),completion:Math.round(stage.experience*.75)};
 }
 return {target:prior?.[0]??stage.targetTotalXp,completion:prior?.[1]??stage.experience};
}
type State=Pick<GameState,'receipts'|'flags'>;
localizeCampaignStages(CAMPAIGN_STAGES);
export const campaignStageKey=(id:string)=>'journey:stage:v2:'+id;
export function campaignStageExperience(s:State,stage:CampaignStage){
 if(stage.chapter>2)return stage.experience;
 const source=campaignStageKey(stage.id);
 if(!usesCampaignFights(s.receipts,stage.chapter))return CAMPAIGN_MAIN_EXPERIENCE_V2[source];
 if(stage.chapter===2&&!usesCampaignPatrols(s.receipts))return CAMPAIGN_CHAPTER_TWO_EXPERIENCE_V3[source];
 const completion=campaignStageBudget(stage,usesChapterFieldRoute(s.receipts),usesChapterDailyBalance(s.receipts)).completion;
 return stage.chapter===2&&usesChapterStoryBalance(s.receipts)?reducedStoryExperience(completion):completion;
}
export function campaignStageActions(s:State,stage:CampaignStage):CampaignStageAction[]{
 return stage.actions.filter(action=>(!action.field||usesChapterFieldRoute(s.receipts))&&(!action.expedition||usesChapterExpeditions(s.receipts)))
  .map(value=>value.branch==='quarry'?{kind:'event',area:s.receipts['chapter2:quarry-rescue:choice']==='ledger'?'H07':'H06',eventId:s.receipts['chapter2:quarry-rescue:choice']==='ledger'?'c2-ledger-safe':'c2-witness-safe'}:{...value});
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
  const expected=campaignStageExperience(s,stage);
  if(record!==true||gap||!campaignStageSatisfied(s,stage)||(expected?xp!==expected:xp!==undefined))throw new Error('无效的章节行动阶段凭证');
 }
}
