import type {CampaignPhase} from '../../progression/data/CampaignProgression';

export interface CampaignStageAction {kind:'task'|'event'|'action'|'exit'|'boss'|'treasure';area:string;taskId?:string;eventId?:string;action?:string;flag?:string;bossId?:string;branch?:'quarry';field?:true;expedition?:true;objectId?:string;treasureReceipt?:string;treasureKind?:'clue'|'chest'}
export interface CampaignStage {id:string;chapter:CampaignPhase['chapter'];name:string;story:string;area:string;experience:number;targetTotalXp:number;actions:CampaignStageAction[]}

export const task=(area:string,taskId:string):CampaignStageAction=>({kind:'task',area,taskId});
export const event=(area:string,eventId:string):CampaignStageAction=>({kind:'event',area,eventId});
export const action=(area:string,action:string,flag:string):CampaignStageAction=>({kind:'action',area,action,flag});
export const boss=(area:string,bossId:string):CampaignStageAction=>({kind:'boss',area,bossId,flag:'boss_defeated:'+bossId});
export const stage=(id:string,chapter:CampaignStage['chapter'],name:string,area:string,experience:number,targetTotalXp:number,story:string,actions:CampaignStageAction[]):CampaignStage=>({id,chapter,name,area,experience,targetTotalXp,story,actions});
