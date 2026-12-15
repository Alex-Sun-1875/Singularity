import type {Point} from '../../core/Contracts';
import type {CinematicMessageKey} from '../locales/zh-CN';
export type CampaignCue='dusk'|'beacon'|'alarm'|'crown'|'furnace'|'command'|'bells'|'quiet';

// A subtitle can identify a person in the scene, a boss, or a source such as
// a recording, letter, transmitted order or environmental event.
export const CAMPAIGN_SPEAKERS = {
 'speaker.raphael':'player', 'field.raphael':'player', 'early.raphael':'player',
 'speaker.mira':'mira', 'early.mira':'mira',
 'speaker.evelyn':'evelyn', 'speaker.evelyn-corridor':'evelyn', 'early.evelyn':'evelyn',
 'speaker.lorn':'lorn', 'early.nightqi':'nightqi', 'field.nightqi':'nightqi',
 'early.orin':'npc-orin', 'field.orin':'npc-orin', 'early.eina':'npc-eina',
 'early.bren':'npc-bren', 'field.bren':'npc-bren',
 'early.tarek':'npc-tarek', 'field.tarek':'npc-tarek', 'early.ida':'npc-ida',
 'early.luen':'npc-luen', 'early.ryn':'npc-ryn', 'field.milo':'npc-milo',
 'speaker.watchman':'npc-ferry-watchman', 'speaker.mill-watchman':'npc-mill-watchman',
 'speaker.survivor':'npc-hunting-survivor', 'speaker.scout':'npc-highland-scout',
 'speaker.artisan':'npc-workshop-mechanic',
 'speaker.ash':'boss', 'speaker.captain':'boss', 'speaker.warden':'boss', 'speaker.gareth':'boss',
 'speaker.adrian':null, 'speaker.mira-notes':null, 'speaker.old-command':null,
 'speaker.record':null, 'speaker.mountains':null, 'speaker.deep-guards':null,
 'speaker.bells':null, 'field.record':null, 'early.core':null,
} as const satisfies Partial<Record<CinematicMessageKey,string|null>>;
type Speaker=keyof typeof CAMPAIGN_SPEAKERS;
export interface CampaignBeat {speaker:Speaker;text:CinematicMessageKey;seconds:number;focus?:Point;lookAtEvent?:string;cue?:CampaignCue;turnArmy?:boolean}
export interface CampaignScene {id:string;chapter:1|2|3;area:string;title:CinematicMessageKey;focusActor?:string;at?:Point;radius?:number;trigger:'approach'|'victory'|'task';task?:string;boss?:string;witnesses?:readonly string[];beats:CampaignBeat[]}
export const beat=(speaker:Speaker,text:CinematicMessageKey,seconds=5,extra:Partial<CampaignBeat>={}):CampaignBeat=>({speaker,text,seconds,...extra});
export function campaignCastModels(scene:CampaignScene):string[]{
 const models=new Set(scene.witnesses);
 for(const beat of scene.beats){
  const model=CAMPAIGN_SPEAKERS[beat.speaker];
  if(model&&model!=='player'&&model!=='boss')models.add(model);
 }
 return Array.from(models);
}
