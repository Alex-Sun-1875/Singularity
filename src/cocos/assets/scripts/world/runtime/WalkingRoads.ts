import type {AreaDef,Point} from '../../core/Contracts';
import {Navigation} from '../../navigation/runtime/Navigation';
import {visitFor} from '../../data/world/VisitCatalog';
import {crownStreets} from '../../data/world/RegionalArchitecture';
import {PALACE_SITES} from '../../data/world/PalaceSites';
import type {TerrainDef} from './Terrain';

const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.z-a.z);
const mix=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const cubic=(a:Point,b:Point,c:Point,d:Point,t:number)=>mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);

/** Keep a continuous horse/cart-width strip on land. A sight check alone only
 * certifies the straight shortcut between the two ends of a bend. */
function clear(path:Point[],nav:Navigation,r:number):boolean{
 for(let i=1;i<path.length;i++)if(!nav.visible(path[i-1],path[i],r))return false;
 return true;
}
function shapeLeg(a:Point,b:Point,area:AreaDef,terrain:TerrainDef,nav:Navigation,r:number):Point[]{
 const length=distance(a,b);
 if(length<(crownStreets[area.id]?17:10))return [a,b];
 const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
 const rocky=area.palette==='stone'||area.kind==='underground';
 const reach=Math.min(rocky?15:12,length*(area.kind==='town'?.21:.30));
 const seed=Math.sin((a.x+b.x)*.23+(a.z+b.z)*.17+area.id.charCodeAt(0));
 const opposite=length>45&&seed>.05;
 const handle=(t:number,offset:number)=>({x:a.x+dx*length*t-dz*offset,z:a.z+dz*length*t+dx*offset});
 const steps=Math.ceil(length/3);
 // Try the broadest turn first. Among the two shoulders, prefer the gentler
 // grade and leave room next to water, rock cuts and building foundations.
 for(const amount of [1,.58,.30]){
  let best:Point[]|undefined,bestCost=Infinity;
  for(const side of [-1,1]){
   const c=handle(.29,reach*side*amount*(1+.18*seed)),d=handle(.71,reach*side*amount*(opposite?-1:.67));
   const path=Array.from({length:steps+1},(_,i)=>cubic(a,c,d,b,i/steps));
   if(!clear(path,nav,r))continue;
   let cost=side*seed*.08,previousHeight=terrain.height(a);
   for(let i=1;i<steps;i++){
    const p=path[i],height=terrain.height(p);cost+=Math.abs(height-previousHeight);previousHeight=height;
    if(nav.blocked(p,r+2.2))cost+=1.8;
   }
   if(cost<bestCost){best=path;bestCost=cost;}
  }
  if(best)return best;
 }
 return [a,b];
}

/** Round pathfinder corners in their existing clearance. Real gate and bridge
 * ends are supplied separately by the scene as straight, short approaches. */
function walkingRoad(raw:Point[],area:AreaDef,terrain:TerrainDef,nav:Navigation,width:number):Point[]{
 if(raw.length<2)return raw;
 const shaped:Point[]=[raw[0]],radius=Math.max(.38,width*.5);
 for(let i=1;i<raw.length;i++)shaped.push(...shapeLeg(raw[i-1],raw[i],area,terrain,nav,radius).slice(1));
 const result=[shaped[0]];
 for(let i=1;i<shaped.length-1;i++){
  const a=shaped[i-1],b=shaped[i],c=shaped[i+1],ab=distance(a,b),bc=distance(b,c);
  if(ab<.01||bc<.01)continue;
  const bend=((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/(ab*bc);
  if(bend>.96){result.push(b);continue;}
  const trim=Math.min(4,ab*.38,bc*.38),entry=mix(b,a,trim/ab),exit=mix(b,c,trim/bc);
  const curve=[entry,mix(mix(entry,b,.5),mix(b,exit,.5),.5),exit];
  if(clear(curve,nav,radius))result.push(...curve);else result.push(b);
 }
 result.push(shaped[shaped.length-1]);return result;
}

/** Choose a junction on an existing street, including its middle, rather than
 * giving every door a new road from the square. Use walking distance so a
 * visually close street across a canal does not win over the proper bank. */
function roadBranch(routes:readonly Point[][],origin:Point,goal:Point,nav:Navigation):Point[]{
 const candidates:{at:Point;distance:number;route:Point[];edge:number}[]=[];
 for(const route of routes){
  let at=route[0],nearest=Infinity,edge=0;
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z;
   const t=Math.max(0,Math.min(1,((goal.x-a.x)*dx+(goal.z-a.z)*dz)/(dx*dx+dz*dz||1)));
   const p=mix(a,b,t),d=distance(p,goal);
   if(d<nearest&&!nav.blocked(p,.32)){at=p;nearest=d;edge=i;}
  }
  if(at&&Number.isFinite(nearest))candidates.push({at,distance:nearest,route,edge});
 }
 candidates.sort((a,b)=>a.distance-b.distance);
 let best:Point[]|undefined,junction:typeof candidates[number]|undefined,length=Infinity;
 for(const c of candidates){
  if(c.distance>=length)break;
  const route=nav.path(c.at,goal);if(route.length<2)continue;
  const cost=route.reduce((total,p,i)=>total+(i?distance(p,route[i-1]):0),0);
  if(cost<length){best=route;junction=c;length=cost;}
 }
 // At a junction, follow the parent street briefly before peeling away.
 // Stop short of the deck if an angled fork would cut across a wet bank.
 if(junction&&junction.distance>6&&distance(junction.route[0],junction.at)>8&&distance(junction.route[junction.route.length-1],junction.at)>4){
  const before=(back:number)=>{
   let p=junction!.at;
   for(let i=junction!.edge-1;i>=0;i--){
    const q=junction!.route[i],span=distance(p,q);
    if(span>=back)return mix(p,q,back/span);
    p=q;back-=span;
   }
   return p;
  };
  const fork=before(7),tangent=before(4.8),out=nav.path(tangent,goal);
  if(out.length>1&&nav.visible(fork,tangent,.8))return [fork,...out];
 }
 return best??nav.path(origin,goal);
}

/** Uniform spacing along the whole road, independent of tessellation. */
export function* roadSamples(route:readonly Point[],first:number,spacing:number){
 let walked=0,next=first;
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],length=distance(a,b);if(length<.001)continue;
  const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
  while(next<walked+length){
   yield {x:a.x+dx*(next-walked),z:a.z+dz*(next-walked),dx,dz,along:next};
   next+=spacing;
  }
  walked+=length;
 }
}

// These interactions happen at fixed work or evacuation sites; the other
// evidence markers keep only an approach clear of incidental clutter.
const STORY_WORKSTATIONS=new Set(['u104-finish','event-c1-table-truth','event-c1-exit-anchor','event-c1-exit-test',
 'event-h08-lower-bridge','event-m4-bridge-reward','event-c2-harbor-orders']);

// A character-sized route can graze a house corner. Reserve the entire
// painted parcel and a shoulder while laying streets, without enlarging the
// colliders used by actors. Keep open aisles inside the two accessible halls.
function streetPlanner(area:AreaDef,nav:Navigation,halfWidth:number){
 const plots=area.buildings.filter(b=>!(PALACE_SITES[area.id]?.landmark===b.name&&
  (area.id==='U1-06'||area.id==='U1-08')));
 if(!plots.length)return nav;
 // Navigation.path already reserves .32 m. The remaining margin covers the
 // broken edge of the paving and keeps carts clear of the foot of the wall.
 const pad=halfWidth+.4-.32;
 const reserved=plots.map(b=>({...b,width:b.width+2*pad,depth:b.depth+2*pad,kind:'building'}));
 return new Navigation(nav.width,nav.depth,nav.obstacles.concat(reserved),true);
}

/** Primary streets and their minor lanes form one connected local network. */
export function planWalkingRoads(area:AreaDef,terrain:TerrainDef,nav:Navigation){
 const width=area.kind==='town'?3.2:area.kind==='camp'?2.8:2.4;
 const main=streetPlanner(area,nav,width/2),lanes=streetPlanner(area,nav,.95);
 try{return layStreets(area,terrain,nav,width,main,lanes);}
 finally{
  if(main!==nav)main.dispose();
  if(lanes!==nav)lanes.dispose();
 }
}

function layStreets(area:AreaDef,terrain:TerrainDef,nav:Navigation,mainWidth:number,main:Navigation,lanes:Navigation){
 const roads:{path:Point[];width:number}[]=[],routes:Point[][]=[],access:Point[][]=[],origin=area.spawn;
 const add=(path:Point[],width:number)=>{
  if(path.length<2||!path.some(p=>distance(p,path[0])>.55))return;
  roads.push({path,width});routes.push(path);
 };
  const connect=(goal:Point,width:number)=>{
   const planner=width===mainWidth?main:lanes;
   // A fixed crossing or a historic portal can be narrower than the normal
   // street. Only there allow the existing ribbon to taper against the bank.
   const reserved=planner.blocked(goal,.32)?[]:roadBranch(routes,origin,goal,planner);
   const raw=reserved.length?reserved:roadBranch(routes,origin,goal,nav);
   if(raw.length<2)return;
   const shaped=walkingRoad(raw,area,terrain,nav,width);
   add(reserved.length&&!clear(shaped,planner,.32)?raw:shaped,width);
  };
  // A city block shares its street across multiple doorways. Keep this
  // public network independent of exits gated by the current chapter.
  const streets=crownStreets[area.id];
  if(streets){
   const spine=[origin,...streets.map(([,z,x])=>({x,z}))];
   if(clear(spine,main,.32)){
    add(spine,mainWidth);
    for(const [west,z,,east] of streets){
     const cross=[{x:west,z},{x:east,z}];
     if(clear(cross,main,.32))add(cross,mainWidth);
    }
   }
  }
  // A bridge is a fixed crossing. Grow the street from its abutments so
  // multiple destinations on the far bank share the same straight deck.
  for(const deck of terrain.bridges){
   const x=deck.axis==='x',half=(x?deck.width:deck.depth)/2+1.6;
   const ends=[-1,1].map(side=>({x:deck.x+(x?side*half:0),z:deck.z+(x?0:side*half)}));
   if(deck.id==='h18-old-landing'){
    connect(ends[0],mainWidth);add([ends[0],deck],mainWidth);
    continue;
   }
   if(!nav.visible(ends[0],ends[1],.4))continue;
   ends.sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z));
   connect(ends[0],mainWidth);add(ends,mainWidth);
  }
  // Exterior through routes take precedence over short door lanes and yards.
  for(const e of area.exits.filter(e=>!e.to.startsWith('S01-T')&&!e.visit)){
   const crossing=terrain.mineCrossing;
   if(crossing&&distance(e,crossing.deck)<.1){
    const approach={x:e.x-crossing.outward*(crossing.deck.width/2+2),z:e.z};
    connect(approach,mainWidth);
    add([approach,e],mainWidth);
   }else connect(e,mainWidth);
  }
  // Stop at the outer edge of the short, straight threshold in stonebridgePaving.
  for(const e of area.exits.filter(e=>e.to.startsWith('S01-T'))){
   const door=e.doorway;
   connect(door?{x:door.threshold.x-door.direction.x*2.2,z:door.threshold.z-door.direction.z*2.2}:e,1.9);
  }
  const quay=terrain.bridges.find(b=>b.id==='s01-south-quay');
  if(quay)connect({x:quay.x+quay.width/2+.8,z:quay.z},2);
  for(const building of area.buildings){
   const entry=area.exits.find(e=>e.visit==='enter'&&visitFor(e.to)?.name===building.name);
   if(entry){connect(entry,1.55);continue;}
   if(building.enter||building.style==='ruin'||building.style==='tent'&&area.campaignRegion!=='R4')continue;
   // Painted facades look towards +Z. Only the modelled street and the
   // portals facing south use the doorway orientation in their floor plan.
   const model=area.id==='S01'||PALACE_SITES[area.id]?.landmark===building.name||area.id==='S17'&&building.style==='gate';
   const yaw=model?(building.rotation??0)*Math.PI/180:Math.PI,offset=building.depth/2+1.55;
   const door={x:building.x-offset*Math.sin(yaw),z:building.z-offset*Math.cos(yaw)};
   if(!nav.blocked(door,.65))connect(door,1.55);
  }
  for(const o of area.objects){
   if(o.action==='meeting')connect({x:o.x,z:o.z-1.95},1.4);
   else if(o.actor||o.merchant||o.action==='checkpoint'||o.action==='journey_board'||STORY_WORKSTATIONS.has(o.id))connect(o,1.4);
   else access.push(nav.path(origin,o));
  }
 return {roads,access};
}
