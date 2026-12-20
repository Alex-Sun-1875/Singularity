import type {AreaDef} from '../../core/Contracts';
import {chapterStoryText} from '../../journey/locales/ChapterStoryText';
import {BORDER_AREAS} from '../chapters/chapter-01/Areas';
import {visits1} from '../chapters/chapter-01/Visits';
import {escortSteps} from '../chapters/chapter-01/EggRoad';

export interface JourneyChapter {
 id:number; name:string; available:boolean; level:number; endLevel:number;
 story:string; boss:string; bossName:string; arena:string;
}
export const PLAYABLE_CHAPTERS:JourneyChapter[]=[{
 id:1,name:chapterStoryText('chapter1.name'),available:true,level:1,endLevel:10,
 story:chapterStoryText('chapter1.story'),boss:'',bossName:'',arena:escortSteps[escortSteps.length-1].area,
}];
export const JOURNEY_CHAPTERS=PLAYABLE_CHAPTERS;
export function journeyChapterDisplay({id,name,available,story}:JourneyChapter){
 return {id,name,title:chapterStoryText('chapter.title',{chapter:id,name}),story,available};
}
const playable=new Set(Object.keys(BORDER_AREAS).concat(Object.keys(visits1)));
export function playableArea(id:string){return playable.has(id);}
export function playableExits(area:AreaDef){return playableArea(area.id)?area.exits.filter(exit=>playableArea(exit.to)):[];}
export function chapterForArea(id:string):number{return playableArea(id)?1:0;}
export interface JourneyTask {id:string;chapter:number;area:string;name:string;story:string;goal:'observe'|'clear'|'hunt'|'encounter';encounterId?:string;kills?:number;experience:number;gold:number;iron:number}
export const JOURNEY_TASKS:JourneyTask[]=[];
export const journeyTaskKey=(id:string)=>`journey:task:${id}`;
export const journeyBossKey=(chapter:number)=>`journey:boss:${chapter}`;
