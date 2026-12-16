import {visitParent} from '../world/VisitCatalog';
import type {AreaDef} from '../../core/Contracts';
import {dungeonPlan} from '../world/PalaceDungeons';
import {mercenaryText} from '../../journey/locales/MercenaryText';
import {chapterStoryText} from '../../journey/locales/ChapterStoryText';
import {CHAPTER_3,CHAPTER_3_TASKS} from '../chapters/chapter-03/Journey';
import {CAMPAIGN_PHASES,CHAPTER_THREE_OPEN} from '../progression/CampaignProgression';

import {CHAPTER_1,CHAPTER_1_TASKS} from '../chapters/chapter-01/Journey';

import {CHAPTER_2,CHAPTER_2_TASKS} from '../chapters/chapter-02/Journey';

export const JOURNEY_CHAPTERS=[
 CHAPTER_1,
 CHAPTER_2,
 CHAPTER_THREE_OPEN?CHAPTER_3:{id:3,name:'沉钟回响',available:false,level:CAMPAIGN_PHASES[2].level,endLevel:CAMPAIGN_PHASES[2].endLevel} as const,
 {id:4,name:'沉没王座',available:false,level:CAMPAIGN_PHASES[3].level,endLevel:CAMPAIGN_PHASES[3].endLevel},
 {id:5,name:'诸城烽火',available:false,level:CAMPAIGN_PHASES[4].level,endLevel:CAMPAIGN_PHASES[4].endLevel},
 {id:6,name:'黑冠围城',available:false,level:CAMPAIGN_PHASES[5].level,endLevel:CAMPAIGN_PHASES[5].endLevel},
 {id:7,name:'永夜降临',available:false,level:CAMPAIGN_PHASES[6].level,endLevel:CAMPAIGN_PHASES[6].endLevel},
 {id:8,name:'破晓之战',available:false,level:CAMPAIGN_PHASES[7].level,endLevel:CAMPAIGN_PHASES[7].endLevel},
] as const;
export type JourneyChapter=typeof JOURNEY_CHAPTERS[number];
/** Future names are planning metadata, never promises of playable chapter content. */
export function journeyChapterDisplay(chapter:JourneyChapter){
 const name=chapter.available?chapter.name:chapterStoryText('upcoming.name');
 return {id:chapter.id,name,title:chapterStoryText('chapter.title',{chapter:chapter.id,name}),story:chapter.available?chapter.story:chapterStoryText(chapter.id===3?'chapter3.story':'upcoming.story'),available:chapter.available};
}
export const PLAYABLE_CHAPTERS=JOURNEY_CHAPTERS.filter((c):c is Extract<typeof JOURNEY_CHAPTERS[number],{available:true}>=>c.available);
export function riverChapterArea(id:string){return /^(B(0[1-9]|1[0-8])|U2-0[1-9])$/.test(visitParent(id)??dungeonPlan(id)?.parent??id);}
export function playableArea(id:string){return CHAPTER_THREE_OPEN&&riverChapterArea(id)|| /^(S\d\d(?:-T[1-6])?|T[1-6]|H\d\d|U1-\d\d)$/.test(visitParent(id)??dungeonPlan(id)?.parent??id);}
/** Keep the full planning graph; only these exits participate in live play. */
export function playableExits(area:AreaDef){return playableArea(area.id)?area.exits.filter(exit=>playableArea(exit.to)):[];}
export function chapterForArea(id:string){const parent=visitParent(id)??dungeonPlan(id)?.parent??id;return riverChapterArea(id)?3:parent.startsWith('H')||/^U1-(06|07|08|09|10)$/.test(parent)?2:1;}
/** Experience is the authored distribution weight. Live rewards and previews
 * resolve through ChapterJourney.rewardView and the shared campaign registry;
 * gold/iron below are fallbacks for sources outside the registered campaign. */
export interface JourneyTask {id:string;chapter:number;area:string;name:string;story:string;goal:'observe'|'clear'|'hunt'|'encounter';encounterId?:string;kills?:number;experience:number;gold:number;iron:number}
export const JOURNEY_TASKS:JourneyTask[]=[
 ...CHAPTER_1_TASKS,
 ...CHAPTER_2_TASKS,
 ...(CHAPTER_THREE_OPEN?CHAPTER_3_TASKS:[]),
];
export const journeyTaskKey=(id:string)=>`journey:task:${id}`;
export const journeyBossKey=(chapter:number)=>`journey:boss:${chapter}`;
export function installJourney(areas:Record<string,AreaDef>){
 for(const area of Object.values(areas)){
  if(!playableArea(area.id))continue;
  const chapter=PLAYABLE_CHAPTERS.find(c=>c.id===chapterForArea(area.id))!;
  if(area.id==='S01-T1')area.objects.push({id:'journey-board:S01-T1',action:'journey_board',label:mercenaryText('sign'),description:mercenaryText('boardHelp'),x:-3.35,z:-5.12,radius:1.35});
  else area.objects.push({id:`journey-board:${area.id}`,action:'journey_board',label:'旅程 · 任务与狩猎',description:`第${chapter.id}章 ${chapter.name}。任务与狩猎均可成长，实际击败${chapter.bossName}完成本章。`,x:area.spawn.x-(area.kind==='interior'?2:3),z:area.kind==='interior'?-area.depth/2+1.9:area.spawn.z,radius:1.35});
  for(const exit of area.exits)if(!playableArea(exit.to))exit.label+=' · 后续章节尚未开放';
 }
 for(const task of JOURNEY_TASKS){
  // The chapter's first observation belongs beside its arrival encounter,
  // rather than sending a new player across the entire scene to a generic slot.
  const at=task.id==='border-traces'?{x:-8,z:24}:task.id==='highland-front'?{x:48,z:-14}:{x:-7,z:-30};
  areas[task.area].objects.push({id:`journey-task:${task.id}`,eventId:task.id,action:'journey_task',label:task.name,description:task.story,...at,radius:1.35});
 }
}
