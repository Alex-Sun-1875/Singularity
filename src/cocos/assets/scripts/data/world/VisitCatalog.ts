import {visits1} from '../chapters/chapter-01/Visits';
import {visits2} from '../chapters/chapter-02/Visits';
import {visits3} from '../chapters/chapter-03/Visits';
import {CHAPTER_THREE_OPEN} from '../progression/CampaignProgression';
import {visits6} from './CrownVisits';
import type {ExpeditionRoom} from './ExpeditionAreas';

export interface Visit {
 parent:string; name:string; style:Exclude<ExpeditionRoom['room'][0],'crown-hall'|'crown-vault'>;
 /** Walkable doorstep in parent coordinates, separate from the regional travel sigil. */
 landing:[number,number];
 /** Fireplace/table/bed, etc. in layout order. A blank leaves that prop decorative. */
 notes:string[];
 resident?:{label:string;model:string;response:string}&({merchant:string;reply?:never}|{merchant?:never;reply:string});
}
export const VISITS:Readonly<Record<string,Visit>>={...visits1,...visits2,...(CHAPTER_THREE_OPEN?visits3:{}),...visits6};
export function visitFor(id:string):Visit|undefined{return Object.prototype.hasOwnProperty.call(VISITS,id)?VISITS[id]:undefined;}
export function visitParent(id:string){
 const room=visitFor(id);
 return room&&(visitFor(room.parent)?.parent??room.parent);
}
