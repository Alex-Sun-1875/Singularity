import type {AreaDef,ExitDef,Point} from '../../core/Contracts';
import {withinDoorOpening} from '../../navigation/common/InteractionApproach';

export const TOWN_FLOOR_RISE=.22;
export function doorOpening(area:string,exit:string){
 const main=exit==='door-town-'+area.slice(-1)+'-'+area;
 return {main,head:main?2.64:2.42};
}

// Both the mesh and the walker use the room's coordinate frame. The street
// and room travel triggers are deliberately offset, so neither is a step edge.
export const innSill={width:2.52,depth:.82,rise:.18};
export function innSteps(room:AreaDef,exit:ExitDef){
 const {direction:n}=exit.doorway!,{main}=doorOpening(room.id,exit.id);
 const wall=((n.x?room.width:room.depth)-.9)/2;
 return Array.from({length:main?3:2},(_,i)=>({
  center:wall+.2+i*.39,width:(main?3.87:3.05)+i*.29,depth:.405,
  top:TOWN_FLOOR_RISE+innSill.rise-i*.12
 }));
}

// Other shop treads are centered boxes mounted relative to the door sill.
export const shopSteps=[
 {name:'StoneOuterTread',center:1,y:.026,width:3.4,height:.075,depth:.55,color:'#b9ac96'},
 {name:'StoneThreshold',center:.59,y:.078,width:3.17,height:.12,depth:.54,color:'#d1c1a2'},
 {name:'StoneDoorsill',center:.04,y:.11,width:2.93,height:.14,depth:.68,color:'#baac96'},
] as const;

/** Visual support only. Keep navigation, camera and the painted court on their raw terrain. */
export function townFooting(area:AreaDef,rooms:Readonly<Record<string,AreaDef>>){
 const street=area.id==='S01',base=street?0:TOWN_FLOOR_RISE,reach=.28;
 const sites=street?area.buildings.filter(b=>b.enter):[{x:0,z:0,enter:area.id}];
 const entrances=sites.flatMap(site=>{
  const room=rooms[site.enter!];
  return room.exits.filter(e=>e.doorway).map(exit=>{
   const {threshold:t,direction:n}=exit.doorway!;
   const offset=t.x*n.x+t.z*n.z;
   // Traverse each stack from bottom to top. The inn's outer steps are
   // part of the street mesh and its sill is part of the room mesh.
   const steps=room.id==='S01-T1'?
    [...innSteps(room,exit).reverse().map(s=>({...s,center:s.center-offset})),
     {center:0,width:innSill.width,depth:innSill.depth,top:TOWN_FLOOR_RISE+innSill.rise}]:
    shopSteps.map(s=>({...s,top:TOWN_FLOOR_RISE+s.y+s.height/2}));
   return {x:site.x+t.x,z:site.z+t.z,n,steps};
  });
 });
 return (p:Point,ground:number)=>{
  let y=ground+base;
  for(const door of entrances){
   const x=p.x-door.x,z=p.z-door.z,{n,steps}=door;
   const across=Math.abs(x*n.z-z*n.x);
   if(across>steps[0].width/2+reach)continue;
   const along=x*n.x+z*n.z;
   for(const step of steps){
    if(step.top<=y)continue;
    // Blend over the leading foot's reach, reaching the full tread height
    // at its edge. Side approaches and backing down use the same profile.
    const gap=Math.max(across-step.width/2,Math.abs(along-step.center)-step.depth/2);
    if(gap>=reach)continue;
    const u=Math.min(1,1-gap/reach);
    y+=(step.top-y)*u*u*(3-2*u);
   }
  }
  return y-base;
 };
}

/** At walking speed, touching a door from the side or backing away must keep
 * the walker in the same room. The reciprocal gate faces the opposite way. */
export function crossedDoor(exits:readonly ExitDef[],fromX:number,fromZ:number,after:Point):ExitDef|undefined{
 const dx=after.x-fromX,dz=after.z-fromZ;
 if(!dx&&!dz)return;
 for(const exit of exits){
  const door=exit.doorway;if(!door)continue;
  const {threshold:t,direction:n}=door,advance=dx*n.x+dz*n.z;
  const beyond=(after.x-t.x)*n.x+(after.z-t.z)*n.z;
  if(advance<=0||beyond<0||beyond>advance+.045)continue;
  if(withinDoorOpening(door,after))return exit;
 }
}
