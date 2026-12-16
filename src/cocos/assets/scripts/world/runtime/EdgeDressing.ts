import type {AreaDef,Point} from '../../core/Contracts';
import {enemyProfile} from '../../combat/common/EnemyCombat';
import {gorgeEdge,waterX,type TerrainDef} from './Terrain';
import {roadSamples} from './WalkingRoads';

type Edge='bank'|'scree'|'road'|'court'|'fringe';
type Sprite='edge-grass'|'edge-fern'|'edge-reed'|'edge-gravel'|'edge-bank-stone'|'edge-slate';
type Candidate=Point&{edge:Edge;angle:number};
type Card=Point&{key:Sprite;width:number;depth:number;height:number;edge:Edge};
type Route={path:Point[];width:number};
const random=(a:number,b:number)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n);};
const distance=(x:number,z:number,p:Point)=>Math.hypot(p.x-x,p.z-z);

/** Authored world edges, metre-sized details and an exclusion around combat.
 * These cards have no collision, and share the scene's actual walking bed. */
export function planEdgeDressing(area:AreaDef,terrain:TerrainDef,roads:readonly Route[],clear:(x:number,z:number,radius:number)=>boolean):Card[]{
 const cave=area.kind==='underground',stone=area.palette==='stone';
 const imperial=area.campaignRegion==='R4'&&area.id!=='F05'&&area.id!=='F16'&&area.id!=='F17';
 const seed=area.id.split('').reduce((n,c)=>(n*31+c.charCodeAt(0))%521,0);
 const bosses=area.enemies.filter(e=>e.bossId).map(e=>({x:e.x,z:e.z,radius:enemyProfile(e)?.bossEncounter?.arenaRadius??17}));
 const allowed=(x:number,z:number,r:number)=>Math.abs(x)+r<area.width/2&&Math.abs(z)+r<area.depth/2
   &&!bosses.some(e=>distance(x,z,e)<e.radius+r+.8)
   &&!area.enemies.some(e=>distance(x,z,e)<3.7+r)
   &&!area.buildings.some(b=>Math.abs(x-b.x)<b.width/2+r+.7&&Math.abs(z-b.z)<b.depth/2+r+1.8)
   &&clear(x,z,r+.27);
 const candidates:Record<Edge,Candidate[]>={bank:[],scree:[],road:[],court:[],fringe:[]};
 const add=(edge:Edge,x:number,z:number,angle:number)=>candidates[edge].push({edge,x,z,angle});

 for(const [i,w] of terrain.waters.entries())for(const side of [-1,1]){
  for(let dz=-w.depth/2+2.6,j=0;dz<w.depth/2-2;dz+=5.3,j++){
   const z=w.z+dz+(random(seed+i,j)-.5)*1.9,x=waterX(w,z,side<0?0:1);
   const tangent=Math.atan2(2,waterX(w,z+1,side<0?0:1)-waterX(w,z-1,side<0?0:1));
   add('bank',x+side*(2+random(j,seed+side)*1.7),z,tangent);
  }
  if(!w.banks)for(let dx=-w.width/2+2.2;dx<w.width/2-1;dx+=4.7)add('bank',w.x+dx,w.z+side*(w.depth/2+2.2),0);
 }
 // The relief grid describes registered shore and cave edges. Leave gaps so
 // plants and fallen rock collect in pockets instead of outlining the whole grid.
 const surveyed=terrain.atlasBanks;
 for(let z=-area.depth/2+3;z<area.depth/2-2;z+=4.15)for(let x=-area.width/2+3;x<area.width/2-2;x+=4.15){
  const px=x+(random(x+seed,z)-.5)*2.4,pz=z+(random(z+seed,x)-.5)*2.4;
  const d=surveyed?.distance(px,pz);
  if(d!==undefined&&d< -1.4&&d> -4.8){
   const dx=surveyed!.distance(px+1,pz)-surveyed!.distance(px-1,pz),dz=surveyed!.distance(px,pz+1)-surveyed!.distance(px,pz-1);
   add(surveyed!.rock?'scree':'bank',px,pz,Math.atan2(dx,-dz));
  }
  for(const g of terrain.gorges){
   const d=gorgeEdge(g,px,pz);
   if(d< -1.4&&d> -5)add('scree',px,pz,Math.atan2(px-g.x,g.z-pz));
  }
 }
 for(const [i,b] of bosses.entries())for(let j=0;j<14;j++){
  const angle=(j+random(j+i,seed)*.58)*Math.PI/7,r=b.radius+3.5+random(seed,j)*3;
  add('court',b.x+r*Math.cos(angle),b.z+r*Math.sin(angle),angle+Math.PI/2);
 }
 for(const [i,{path,width}] of roads.entries())for(const p of roadSamples(path,3.6,5.5)){
  for(const side of [-1,1]){
   const offset=side*(width/2+1.1+random(i*7+p.along,seed+side)*2.3);
   add('road',p.x-p.dz*offset,p.z+p.dx*offset,Math.atan2(p.dz,p.dx));
  }
 }
 for(const b of area.buildings)for(const side of [-1,1]){
  add('fringe',b.x+side*(b.width/2+2.2),b.z+side*b.depth*.28,Math.PI/2);
  add('fringe',b.x+side*b.width*.28,b.z-side*(b.depth/2+2.2),0);
 }
 for(const o of area.obstacles){
  if(o.kind==='tree'||o.kind==='rock'||o.kind==='wall')add('fringe',o.x+o.width/2+2,o.z-o.depth*.22,Math.PI/2);
 }
 const result:Card[]=[],ourGroups:Point[]=[];
 const limits:Record<Edge,number>={bank:area.id==='S01'?27:19,scree:15,court:imperial?3:9,road:imperial?6:cave?12:23,fringe:9};
 for(const edge of ['bank','scree','court','road','fringe'] as const){
  // A stable shuffle spreads the finite budget along each feature.
  const order=candidates[edge].map((p,i)=>({p,i,score:random(seed+i,edge.length*11)})).sort((a,b)=>a.score-b.score);
  let used=0;
  for(const {p,i} of order){
   if(used>=limits[edge])break;
   if(ourGroups.some(q=>distance(p.x,p.z,q)<(edge==='bank'?5.1:6.1)))continue;
   if(!allowed(p.x,p.z,1.03))continue;
   const plant=cave||imperial?'edge-slate':edge==='bank'?'edge-reed':area.palette==='forest'?'edge-fern':'edge-grass';
   const rock=edge==='bank'?'edge-bank-stone':cave||stone||edge==='scree'?'edge-slate':'edge-gravel';
   const dominant=!(cave||edge==='scree'||stone&&random(i,seed)<.6);
   const layout:readonly [Sprite,number,number][]=[
    [dominant?plant:rock,0,0],
    [rock,-1.3,.43],
    [plant,1.38,-.4],
   ];
   let added=false;
   for(const [k,[key,along,across]] of layout.entries()){
    if(k===2&&random(seed,i+7)<.27)continue;
    const cos=Math.cos(p.angle),sin=Math.sin(p.angle),x=p.x+cos*along-sin*across,z=p.z+sin*along+cos*across;
    const scale=(imperial?.55:1)*(.76+random(seed+i,k+31)*.54),width=(k===0?2.7:1.58)*scale;
    const depth=width*.51,height=(key==='edge-reed'?.78:key==='edge-fern'?.58:key==='edge-grass'?.47:key==='edge-gravel'?.19:.38)*scale;
    if(!allowed(x,z,width*.43))continue;
    result.push({key,x,z,width,depth,height,edge});
    added=true;
   }
   if(added){ourGroups.push(p);used++;}
  }
 }
 return result;
}
