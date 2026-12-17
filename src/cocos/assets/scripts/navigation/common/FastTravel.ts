import {INN,INN_ARRIVAL,WAYPOINT_ARRIVALS} from '../../data/world/Travel';
export {INN,INN_ARRIVAL};
import type {AreaDef,Point} from '../../core/Contracts';
import {chapterForArea,playableArea} from '../../data/journey/ChapterJourney';

export type Waypoint={id:string;name:string;area:string;point:Point};
/** One authored safe arrival per location. Ordinary exits never become destinations. */
export function authoredWaypoint(area:AreaDef):Waypoint|undefined {
 if(!playableArea(area.id))return;
 const checkpoint=area.objects.find(object=>object.action==='checkpoint');
 const point=WAYPOINT_ARRIVALS[area.id]??checkpoint??area.spawn;
 return {id:area.id,name:area.name,area:area.id,point:{x:point.x,z:point.z}};
}
export function waypointUnlocked(flags:Record<string,boolean>,area:AreaDef):boolean {
 return playableArea(area.id)&&(area.id===INN||!!flags[`visited:${area.id}`]&&!!flags[`waypoint:${area.id}`]);
}
export function chapterWaypoints(flags:Record<string,boolean>,areas:Record<string,AreaDef>,chapter:number):Waypoint[]{
 return Object.values(areas).filter(a=>chapterForArea(a.id)===chapter&&waypointUnlocked(flags,a))
  .sort((a,b)=>Number(b.id===INN)-Number(a.id===INN)||Number(a.kind==='interior')-Number(b.kind==='interior')||a.id.localeCompare(b.id))
  .map(a=>authoredWaypoint(a)!);
}
