import type {ChapterTwoActionId} from '../chapters/chapter-02/ChapterTwoEncounters';
import {EARLY_SIDE_EVENTS,EARLY_EXPLORATION_EVENTS,EARLY_EXISTING_SIDE_EVENTS} from './EarlyChapterContent';
/** Physical actions and their persistent outcomes. Walking into a region never pays a quest. */
export interface CampaignChoiceDef {id:string;label:string;text:string;sets:string[];retry?:boolean}
export interface CampaignEventDef {
 id:string;area:string;label:string;description:string;requires?:string[];requiresAny?:string[];
 descriptionFor?:(flags:Readonly<Record<string,boolean>>)=>string|undefined;
 at?:{x:number;z:number};actor?:string;actorModel?:string;
 clearEncounter?:boolean;sets?:string[];gold?:number;iron?:number;runes?:number;cores?:number;
 items?:string[];requiredLevel?:number;experienceEvent?:string;experience?:number;
 choices?:CampaignChoiceDef[];peacefulResolution?:boolean;choiceItems?:string[];optional?:boolean;
 confirmLabel?:string;completionText?:string;prerequisiteHints?:Record<string,string>;
 /** Short actionable reminder for the compact quest HUD; full prose stays in the journal. */
 objectiveHint?:string;
 chapterTwoAction?:ChapterTwoActionId;
 /** Exact, content-owned proof requirements for reversible early-chapter actions. */
 requiresReceipts?:Record<string,string|number|boolean>;defeatIds?:string[];
}
export const CAMPAIGN_EVENT_LIST:CampaignEventDef[]=[
 ...EARLY_SIDE_EVENTS,...EARLY_EXPLORATION_EVENTS,...EARLY_EXISTING_SIDE_EVENTS,
];
export const CAMPAIGN_EVENTS:Record<string,CampaignEventDef>=Object.fromEntries(CAMPAIGN_EVENT_LIST.map(def=>[def.id,def]));
