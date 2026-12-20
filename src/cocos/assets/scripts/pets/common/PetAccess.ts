import type {GameState} from '../../core/GameSession';
import {JOURNEY_CHAPTERS,chapterForArea,playableArea} from '../../data/journey/ChapterJourney';
import {PET_POLICY} from '../../data/pets/Pets';

export const PET_CHAPTER_ENTRY_RECEIPT='pet:chapter-entry';
interface ChapterEntry {v:1;chapter:number;area:string;at:number}
export interface PetAccess {available:boolean;released:boolean;unlocked:boolean;requiredChapter:number;reason:string}
const CLOSED_ACCESS:Readonly<PetAccess>=Object.freeze({available:false,released:false,unlocked:false,requiredChapter:PET_POLICY.unlockChapter,reason:'宠物系统尚未开放。'});
const LOCKED_ACCESS:Readonly<PetAccess>=Object.freeze({available:false,released:true,unlocked:false,requiredChapter:PET_POLICY.unlockChapter,reason:'进入第一章地图后即可结伴。'});
const OPEN_ACCESS:Readonly<PetAccess>=Object.freeze({available:true,released:true,unlocked:true,requiredChapter:PET_POLICY.unlockChapter,reason:''});
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;

/** Content publication and a real released chapter are independent requirements. */
export function petReleaseReady():boolean {return PET_POLICY.enabled&&JOURNEY_CHAPTERS.some(chapter=>chapter.id===PET_POLICY.unlockChapter&&chapter.available);}
// Reuse only the decoded receipt. Visit evidence is checked against the current save on every read.
const decoded=new WeakMap<GameState,{raw:string;entry:ChapterEntry}>();
function decodeEntry(raw:string):ChapterEntry|null {
 let entry:unknown;
 try{entry=JSON.parse(raw);}catch{return null;}
 if(!object(entry)||Object.keys(entry).sort().join()!=='area,at,chapter,v'||entry.v!==1)return null;
 const {area,at,chapter}=entry;
 if(typeof chapter!=='number'||!Number.isSafeInteger(chapter)||chapter<PET_POLICY.unlockChapter||
    typeof area!=='string'||!area||area.length>100||typeof at!=='number'||!Number.isFinite(at)||at<0)return null;
 // Do not discard evidence of a real visit when a chapter closes later.
 if(!JOURNEY_CHAPTERS.some(def=>def.id===chapter)||chapterForArea(area)!==chapter)return null;
 return {v:1,area,at,chapter};
}
function chapterEntry(s:GameState):ChapterEntry|null {
 const raw=s.receipts[PET_CHAPTER_ENTRY_RECEIPT];
 if(typeof raw!=='string')return null;
 const cached=decoded.get(s);
 const visit=cached?.raw===raw?cached.entry:decodeEntry(raw);
 if(!visit||visit.at>s.time||s.flags['visited:'+visit.area]!==true)return null;
 if(cached?.raw!==raw)decoded.set(s,{raw,entry:visit});
 const current=visit.area===s.area&&Array.isArray(s.enemies),saved=Object.prototype.hasOwnProperty.call(s.encounters,visit.area)&&Array.isArray(s.encounters[visit.area]);
 return current||saved?visit:null;
}
export function petAccess(s:GameState):Readonly<PetAccess> {
 const unlocked=chapterEntry(s)!==null;if(!petReleaseReady())return unlocked?{...CLOSED_ACCESS,unlocked:true}:CLOSED_ACCESS;return unlocked?OPEN_ACCESS:LOCKED_ACCESS;
}
/** Frequent simulation queries remain allocation-free on the closed path. */
export function petAvailable(s:GameState):boolean {return petReleaseReady()&&chapterEntry(s)!==null;}
/** After map entry, or when restoring an older save with verified arrival evidence. The
 * caller cannot supply a level, chapter number, area or completion flag. */
export function recordPetChapterEntry(s:GameState):boolean {
 if(s.receipts[PET_CHAPTER_ENTRY_RECEIPT]!==undefined)return false;
 const chapter=chapterForArea(s.area);if(chapter<PET_POLICY.unlockChapter||!playableArea(s.area)||!JOURNEY_CHAPTERS.some(definition=>definition.id===chapter&&definition.available)||s.flags['visited:'+s.area]!==true||!Object.prototype.hasOwnProperty.call(s.encounters,s.area)||!Array.isArray(s.encounters[s.area])||!Number.isFinite(s.time)||s.time<0)return false;
 const entry:ChapterEntry={v:1,chapter,area:s.area,at:s.time};s.receipts[PET_CHAPTER_ENTRY_RECEIPT]=JSON.stringify(entry);return true;
}
/** The entry is a cross-checked receipt, never an independent unlock boolean. */
export function validatePetAccess(s:GameState):void {if(s.receipts[PET_CHAPTER_ENTRY_RECEIPT]!==undefined&&!chapterEntry(s))throw new Error('无效的宠物章节进入凭证');}
