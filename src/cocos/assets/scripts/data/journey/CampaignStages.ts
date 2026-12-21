import type {GameState} from '../../core/GameSession';
import {localizeCampaignStages} from '../../journey/locales/CampaignStageText';
import {CHAPTER_3_STAGES} from '../chapters/chapter-03/MainStages';
import {CHAPTER_THREE_OPEN,CAMPAIGN_PHASES,reducedStoryExperience,secondChapterMainExperience,type CampaignPhase} from '../progression/CampaignProgression';

import {boss,type CampaignStage,type CampaignStageAction} from './CampaignStageDefinition';
import {escortSteps,EGG_DELIVERY} from '../chapters/chapter-01/EggRoad';
import {CHAPTER_2_STAGES} from '../chapters/chapter-02/MainStages';
export type {CampaignStage,CampaignStageAction} from './CampaignStageDefinition';

const CHAPTER_1_STAGES:CampaignStage[]=escortSteps.map(({area,id,label,story,guard,targetXp},i)=>({
 id,chapter:1,name:guard?'击败'+guard.name:label,story,area,
 experience:targetXp-(escortSteps[i-1]?.targetXp??0)-(guard?.xp??0),targetTotalXp:targetXp,
 actions:[...(guard?[boss(area,guard.id)]:[]),{kind:'action',area,objectId:id,flag:id}],
}));

export const CAMPAIGN_STAGE_GROUPS=[CHAPTER_1_STAGES,CHAPTER_2_STAGES,...(CHAPTER_THREE_OPEN?[CHAPTER_3_STAGES]:[])] as const;
export const CAMPAIGN_STAGES:CampaignStage[]=CAMPAIGN_STAGE_GROUPS.flat();
export const CAMPAIGN_STAGE_XP_TARGETS:Record<string,number>=Object.fromEntries(
 CAMPAIGN_STAGES.map(stage=>[stage.id,stage.targetTotalXp]),
);
export function campaignStageBudget(stage:CampaignStage){
 if(stage.chapter===2){
  const entry=CAMPAIGN_STAGE_XP_TARGETS[EGG_DELIVERY];
  return {target:entry+secondChapterMainExperience(stage.targetTotalXp-entry),completion:Math.round(stage.experience*.75)};
 }
 return {target:stage.targetTotalXp,completion:stage.experience};
}
type State=Pick<GameState,'receipts'|'flags'>;
localizeCampaignStages(CAMPAIGN_STAGES.filter(stage=>stage.chapter>1));
export const campaignStageKey=(id:string)=>'journey:stage:'+id;
export function campaignStageExperience(stage:CampaignStage){
 const {completion}=campaignStageBudget(stage);
 return stage.chapter===2?reducedStoryExperience(completion):completion;
}
export function campaignStageActions(s:State,stage:CampaignStage):CampaignStageAction[]{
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
// The original escort paid its entire budget at the camp. Never grant its
// new steps again or manufacture a first-clear record for a returning player.
export const legacyEscortComplete=(s:State)=>s.receipts[campaignStageKey(EGG_DELIVERY)]===true&&!s.receipts[campaignStageKey('egg-road-birch')];
export function campaignStageDone(s:State,stage:CampaignStage){return s.receipts[campaignStageKey(stage.id)]===true||stage.chapter===1&&legacyEscortComplete(s);}
export function nextCampaignStage(s:State,chapter?:number){return CAMPAIGN_STAGES.find(stage=>(chapter===undefined||stage.chapter===chapter)&&CAMPAIGN_PHASES.some(phase=>phase.chapter===stage.chapter&&phase.released)&&!campaignStageDone(s,stage));}
export function campaignChapterReady(s:Pick<GameState,'receipts'|'progression'>,chapter:number){
 if(!CAMPAIGN_PHASES.find(phase=>phase.chapter===chapter)?.released)return false;
 if(chapter===1)return true;
 if(chapter===2)return s.progression.secondChapter&&s.receipts[campaignStageKey(EGG_DELIVERY)]===true;
 if(chapter===3&&s.receipts[campaignStageKey('c2-contact')]!==true)return false;
 const previous=CAMPAIGN_PHASES.find(phase=>phase.chapter===chapter-1);
 return !!previous?.released&&s.progression.level>=previous.endLevel&&s.receipts[`journey:boss:${previous.chapter}`]===true;
}
export function nextCampaignStageAction(s:State,stage:CampaignStage){return campaignStageActions(s,stage).find(value=>!campaignStageActionDone(s,value));}
const originalEscort=new Set(['egg-road-order','egg-road-cart','egg-road-bridge','egg-road-tracks','egg-road-rope','egg-road-gate',EGG_DELIVERY]);
export const LEGACY_ESCORT_XP=10600;
export const BORDER_RULE='campaign:border-encounters:v1';
export function validateCampaignStages(s:GameState){
 const delivered=legacyEscortComplete(s),original=delivered||!s.receipts[BORDER_RULE];
 let chapter=0,gap=false;
 for(const stage of CAMPAIGN_STAGES){
  if(stage.chapter!==chapter){chapter=stage.chapter;gap=false;}
  const key=campaignStageKey(stage.id),record=s.receipts[key],xp=s.progression.xpReceipts[key];
  if(original&&stage.chapter===1){
   if(!originalEscort.has(stage.id)){
    if(record!==undefined||xp!==undefined)throw new Error('旧护送存档含有重复的阶段奖励');
    continue;
   }
   if(xp!==(delivered&&stage.id===EGG_DELIVERY?LEGACY_ESCORT_XP:undefined))throw new Error('旧护送奖励无效');
   if(record===undefined){gap=true;continue;}
   if(gap||record!==true||!s.flags[stage.id]||!s.receipts['interaction:'+stage.area+':'+stage.id])throw new Error('旧护送进度无效');
   continue;
  }
  if(record===undefined){gap=true;if(xp!==undefined)throw new Error('阶段经验缺少实际完成凭证');continue;}
  // The registry registers this exact completion amount; keep the content
  // validator below it in the dependency graph rather than importing it back.
  const expected=campaignStageExperience(stage);
  if(record!==true||gap||!campaignStageSatisfied(s,stage)||(expected?xp!==expected:xp!==undefined))throw new Error('无效的章节行动阶段凭证');
 }
}
