import type {AreaDef,Point} from '../../core/Contracts';
import {interiorPlan} from './ExpeditionAreas';
import {riverObstacles} from '../chapters/chapter-03/RiverFields';
import {VISITS} from './VisitCatalog';

// Author the approach on the same half-metre grid as the painted walls. A
// marker must also be reachable on the integer grid used by auto navigation.
function stance(room:AreaDef,x:number,z:number):Point{
 const clear=(u:number,v:number)=>!room.obstacles.some(b=>Math.abs(u-b.x)<b.width/2+.72&&Math.abs(v-b.z)<b.depth/2+.72);
 for(let r=0;r<9;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
  if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
  const u=(Math.round(2*x)+i)/2,v=(Math.round(2*z)+j)/2;
  if(clear(u,v)&&clear(Math.round(u),Math.round(v))&&[...room.objects,...room.exits].every(o=>Math.hypot(o.x-u,o.z-v)>2.1))return {x:u,z:v};
 }
 throw new Error('No walkable approach in '+room.id);
}

export function installVisits(areas:Record<string,AreaDef>,visits=VISITS){
 for(const [id,{parent,name,style,notes,resident,landing}] of Object.entries(visits)){
  const field=areas[parent];
  if(!field)continue;
  const plan=interiorPlan({site:id,room:style==='bell-hall'||style==='bell-crypt'?[style,name]:[style,name,notes[0],notes[1],notes[2]]});
  const room:AreaDef=areas[id]={id,name,subtitle:field.name,kind:'interior',palette:field.palette,atlas:{...field.atlas},
   width:plan.width,depth:plan.depth,spawn:{x:0,z:0},recommendedLevel:field.recommendedLevel,campaignRegion:field.campaignRegion,
   exits:[],objects:[],enemies:[],buildings:[],obstacles:riverObstacles(plan)};
  // Survey transforms can put an outer edge a few ulps beyond the map.
  for(const wall of room.obstacles){
   wall.width=Math.min(wall.width,room.width-2*Math.abs(wall.x));
   wall.depth=Math.min(wall.depth,room.depth-2*Math.abs(wall.z));
  }
  const [,x,z]=plan.sites.out,door=stance(room,x,z),outside={x:landing[0],z:landing[1]};
  room.spawn=stance(room,x,z-2.35);
  // Reuse the exact surveyed landing for the return trip.
  field.exits.push({id:'door-visit-'+id,to:id,visit:'enter',label:'进入'+name,...outside,entry:{...room.spawn}});
  room.exits.push({id:'door-return-'+id,to:parent,visit:'leave',label:'返回'+field.name,...door,entry:outside});
  for(const [key,[label,u,v,description]] of Object.entries(plan.sites)){
   if(key==='out'||key==='down'||!description)continue;
   room.objects.push({id:id+'-'+key,label,action:'inspect',description:name+' · '+description,...stance(room,u,v)});
  }
  if(resident){
   const {label,model,response,merchant}=resident,actor='resident-'+id;
   const point=stance(room,style==='bell-hall'?2:2.75,0);
   // Leave the arrival point free for the hero, including auto-navigation.
   const staffPosition=[[1.16,-.35],[-1.16,-.35],[.8,.85],[-.8,.85],[0,-1.15]]
    .map(([x,z])=>({x:point.x+x,z:point.z+z})).find(p=>
     room.obstacles.every(b=>Math.abs(p.x-b.x)>b.width/2+.38||Math.abs(p.z-b.z)>b.depth/2+.38)
     &&room.objects.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>1.5));
   room.objects.push({id:actor,label,actor,actorModel:model,npcId:actor,description:response,
    action:merchant?'merchant':'resident',merchant,staffPosition,...point});
  }
 }
}
