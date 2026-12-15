import type {GameState} from '../../core/GameSession';
import type {CombatFamily} from '../../progression/common/CombatLoadouts';
import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {CHECKPOINTS,QUICK_CONTENT} from '../../shared/QuickData';
import {CAMPAIGN_STAGES,campaignStageDone,campaignStageActions,campaignStageActionDone} from '../../journey/data/CampaignStages';

export interface Checkpoint {
 id:string;stage:string;level:number;chapter:number;name:string;before:string;goal:string;area:string;skills:number;
}
export const QUICK_TEST=BUILD_PROFILE.name==='test'&&BUILD_PROFILE.quickVerification;
export const QUICK_ID='quick:journey',ORIGIN='quick:origin',INTERVAL='quick:interval:',ROUND='quick:round:';
export function verification(s:GameState){return QUICK_TEST&&typeof s.receipts[QUICK_ID]==='string';}
export function chartId(s:GameState){return verification(s)?String(s.receipts[QUICK_ID]):String(s.seed);}
export function interval(s:GameState,id:string){
 if(!verification(s))return;
 const value=s.receipts[INTERVAL+id]??s.receipts[INTERVAL+'*'];
 return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=86400?value:undefined;
}

export interface Locator {
 version:1;revision:number;content:string;origin:string;family:CombatFamily;level:number;area:string;
 path:string[];completed:string[];branch:string;timers:Record<string,number>;
}
export function locator(s:GameState,revision:number):Locator{
 // Preserve stable action ids, in route order. A newly inserted prerequisite
 // stops recovery before its first unfinished action.
 const path:string[]=[],firstMissing=CAMPAIGN_STAGES.findIndex(d=>!campaignStageDone(s,d));
 for(const node of CHECKPOINTS){
  if(node.level>s.progression.level)continue;
  const stage=CAMPAIGN_STAGES.find(d=>d.id===node.stage);
  if(!stage){
   if(CAMPAIGN_STAGES.every(d=>campaignStageDone(s,d)))path.push(node.id);
   continue;
  }
  const actionId=node.id.split('@')[0];
  const actions=campaignStageActions(s,stage);
  const index=actions.findIndex(a=>(a.taskId||a.eventId||a.flag||a.objectId)===actionId);
  if(!campaignStageDone(s,stage)&&(index<0&&actionId!=='opening'||actions.slice(0,index<0?0:index).some(a=>!campaignStageActionDone(s,a))))continue;
  if(firstMissing>=0&&CAMPAIGN_STAGES.indexOf(stage)>firstMissing)continue;
  path.push(node.id);
 }
 const timers:Record<string,number>={};
 for(const key of Object.keys(s.receipts))if(key.startsWith(INTERVAL)){
  const id=key.slice(INTERVAL.length),value=interval(s,id);if(value!==undefined)timers[id]=value;
 }
 return {version:1,revision,content:QUICK_CONTENT,origin:String(s.receipts[ORIGIN]??''),family:s.opening.family??s.combat.family??'WAR',
  level:s.progression.level,area:s.area,path,completed:CAMPAIGN_STAGES.filter(d=>campaignStageDone(s,d)).map(d=>d.id),branch:String(s.receipts['chapter2:quarry-rescue:choice']??''),timers};
}
export function recoverNode(info:Locator){
 // A ledger run must return to the choice itself, never to the witness route.
 const choices=CHECKPOINTS.slice(0,info.branch==='ledger'?CHECKPOINTS.findIndex(n=>n.id==='highland-hunt@14')+1:undefined);
 const first=CAMPAIGN_STAGES.findIndex(stage=>!info.completed.includes(stage.id));
 return choices.reverse().find(n=>info.path.includes(n.id)&&n.level<=info.level&&
  (first<0||!!n.stage&&CAMPAIGN_STAGES.findIndex(d=>d.id===n.stage)<=first));
}
