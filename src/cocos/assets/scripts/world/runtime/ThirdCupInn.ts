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
 return {mount:{x:back.x-(backBayStart+room.width/2)/2,z:back.z+panelInset},approach};
}

export function thirdCupGeometry(room:AreaDef){
 const shell=batch(),furniture=batch(),survey=batch(),lockbox=batch();
 const {width,depth}=room;
 shell.floor(0,0,width,depth,0,cell('floor'));
 for(const exit of room.exits){
  if(!exit.doorway)continue;
  const {threshold:t,direction:n}=exit.doorway;
  if(n.z>0||n.x>0)continue;
  const wall=shell.frame(t.x,0,t.z,n.x,n.z);
  const back=n.z<0,start=back?backBayStart:1.9,end=(back?width:depth)/2;
  for(const side of [-1,1]){
   const face=back?(side>0?'jobs':'casks'):'banner';
   wall.panel(side*(start+end)/2,.36,-panelInset,end-start-.016,2.75,cell(face));
  }
 }

 function place(key:Part,x:number,z:number,w:number,d:number,h:number){
  // Ground the near edge at the footprint. The slight rise compensates for
  // the painted far edge of the legs. Depth remains in world space, so the
  // player can walk behind a table and the cutaway can reveal them.
  const counter=key==='desk'||key==='bar';
  const rise=counter?.09:key==='hearth'?.04:0;
  const half=w/2;
  const y=.035,foot=key==='hearth'?-.03:d*.44;
  const part=key==='lockbox'?lockbox.frame(0,0,foot,.2676,.9636):furniture.frame(x,0,z+foot,.2676,.9636);
  part.quad([-half,y+rise,0],[half,y,0],[half,y+h,0],[-half,y+h+rise,0],cell(key));
  // The journal looks down with +Z at the top. Keep the painted tops of
  // the furniture upright there, without mirroring any world positions.
  const l=x-w/2,r=x+w/2,n=z+d/2,s=z-d/2;
  survey.quad([r,.09,s],[l,.09,s],[l,.09,n],[r,.09,n],cell(key),0xffffff,true);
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
 furniture.frame(postX,0,postZ,.2676,.9636).panel(0,1.08,0,.44,.72,cell('lantern'));
 return {shell:shell.data,furniture:furniture.data,survey:survey.data,lockbox:lockbox.data};
}
