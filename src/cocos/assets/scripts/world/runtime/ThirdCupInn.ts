import type {AreaDef} from '../../core/Contracts';
import {INN_OPENING} from '../../data/world/SceneDressing';
import {HouseGeometry} from './HouseGeometry';

export const INN_ATLAS='flat2d/terrain-v1/third-cup';
// Pixel rectangles from source-art/maps/stonebridge-shop-interiors/third-cup/bake.py.
// The wall panels are straight elevations. The freestanding art has its own
// painted top face, so it stands up in the walk view and lies flat on the map.
const cuts={
 floor:[8,8,1232,1016],jobs:[1256,8,784,324],casks:[1256,348,784,324],
 banner:[1280,1032,760,336],panel:[1000,1384,740,328],
 post:[1259,9,66,315],rail:[1000,1385,740,48],
 desk:[8,1040,580,303],bar:[608,1040,657,318],
 travellers:[8,1368,506,316],cups:[528,1368,451,302],
 hearth:[8,1696,316,338],booth:[350,1696,548,336],
 lantern:[362,1697,54,93],lockbox:[1041,1784,101,94],stool:[1276,1773,86,114],
} as const;
type Part=keyof typeof cuts;
// Vertical offsets in source pixels at the left and right edges of each cut.
// The painted front rails fall 63, 69 and 92 px across the respective tiles.
// Anchor the lowest visible foot just above the floor and keep posts upright.
const edgeLift:Partial<Record<Part,readonly [number,number]>>={
 desk:[-57,6],bar:[-44,25],booth:[-40,52],
};
const keys=Object.keys(cuts) as Part[];
const cell=(key:Part)=>keys.indexOf(key);
const layout={tiles:[],splitAt:keys.length,rows:1,regions:keys.map(key=>{
 const [x,y,w,h]=cuts[key];
 // Account for HouseGeometry's .002 guard on each edge of a tile.
 return [(x-4)/2048,(y-4)/2048,(w+8)/2048,(h+8)/2048] as const;
})};
const batch=()=>new HouseGeometry<number>(undefined,0,0,0,0,1,layout);
const backBayStart=2.94,panelInset=.10;
// The interaction point is in the aisle. Project the prompt from the lower
// edge of the notices on the wall, independently of the navigation target.
export function innBoard(room:AreaDef){
 const back=room.exits.find(e=>e.doorway?.direction.z===-1)?.doorway?.threshold;
 const approach=room.objects.find(o=>o.action==='journey_board');
 if(!back||!approach)return;
 // Aim slightly towards the aisle so the tracker clears the prompt even on 4:3.
 const boardX=backBayStart+(room.width/2-backBayStart)*.45;
 return {mount:{x:back.x-boardX,z:back.z+panelInset},approach};
}

export function thirdCupGeometry(room:AreaDef){
 const shell=batch(),furniture=batch(),survey=batch(),lockbox=batch();
 const {width,depth}=room;
 shell.floor(0,0,width,depth,0,cell('floor'));
 for(const exit of room.exits){
  if(!exit.doorway)continue;
  const {threshold:t,direction:n}=exit.doorway;
  if(n.z>=0)continue;
  const wall=shell.frame(t.x,0,t.z,n.x,n.z);
  const start=backBayStart,end=width/2;
  for(const side of [-1,1]){
   const face=side>0?'jobs':'casks';
   wall.panel(side*(start+end)/2,.36,-panelInset,end-start-.016,2.75,cell(face));
  }
 }

 function place(key:Part,x:number,z:number,w:number,d:number,h:number){
  // The painted elevations face the same way as the front wall. Keep their
  // near edges on the footprints so the walker can pass behind the tables.
  const foot=key==='hearth'?-.03:d*.44;
  const part=key==='lockbox'?lockbox.frame(0,0,foot):furniture.frame(x,0,z+foot);
  const lift=edgeLift[key],pixels=cuts[key][3];
  const left=(lift?.[0]??0)/pixels,right=(lift?.[1]??0)/pixels;
  const yL=.035+left*h,yR=.035+right*h;
  part.quad([-w/2,yL,0],[w/2,yR,0],[w/2,yR+h,0],[-w/2,yL+h,0],cell(key));
  // The journal looks down with +Z at the top. Keep the painted tops of
  // the furniture upright there, without mirroring any world positions.
  const l=x-w/2,r=x+w/2,n=z+d/2,s=z-d/2;
  survey.quad([r,.09,s+right*d],[l,.09,s+left*d],[l,.09,n+left*d],[r,.09,n+right*d],cell(key),0xffffff,true);
 }
 for(const o of room.obstacles){
  if(o.kind==='counter'){
   const bar=o.x>0;
   place(bar?'bar':'desk',o.x,o.z,o.width+.10,o.depth,bar?2.38:2.27);
  }else if(o.kind==='desk')place('booth',o.x,o.z,o.width+.08,o.depth,2.77);
 }
 for(const o of INN_OPENING){
  const key=o.key;
  const w=o.width+(key==='hearth'?.68:key==='travellers'?.20:.08);
  const [, ,pw,ph]=cuts[key];
  place(key,o.x,o.z,w,o.depth,w*ph/pw*(key==='hearth'?1.10:1.03));
 }
 // The little rail and lamp are inside the occupied bench footprint.
 const seats=INN_OPENING.find(o=>o.key==='travellers')!;
 const postX=seats.x+seats.width/2-.18,postZ=seats.z-seats.depth/2+.1;
 shell.box(postX-.83,0,postZ,1.68,.77,.13,cell('panel'));
 shell.box(postX-.83,.76,postZ,1.72,.10,.18,cell('rail'));
 shell.box(postX,0,postZ,.28,1.01,.28,cell('post'));
 shell.box(postX,.99,postZ,.45,.11,.45,cell('rail'));
 furniture.panel(postX,1.08,postZ,.44,.72,cell('lantern'));
 return {shell:shell.data,furniture:furniture.data,survey:survey.data,lockbox:lockbox.data};
}
