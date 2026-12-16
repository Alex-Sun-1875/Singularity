import type {AreaDef} from '../../core/Contracts';
import {INN_OPENING} from '../../data/world/SceneDressing';
import {HouseGeometry} from './HouseGeometry';
import {doorOpening} from './TownDoorLeaves';

export const INN_ATLAS='flat2d/terrain-v1/third-cup';
// Pixel rectangles from source-art/maps/stonebridge-shop-interiors/third-cup/bake.py.
// The wall panels are straight elevations. The freestanding art has its own
// painted top face, so it stands up in the walk view and lies flat on the map.
const cuts={
 floor:[8,8,1232,1016],jobs:[1256,8,784,324],casks:[1256,348,784,324],
 pennant:[1379,1058,134,260],blank:[1800,1800,32,32],
 banner:[1280,1032,760,336],panel:[1000,1384,740,328],
 jamb:[1342,688,140,324],post:[1259,9,66,315],lintel:[1488,688,327,67],
 rail:[1000,1385,740,48],wood:[1020,1630,710,55],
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
export const innDoorLeaf=[1485/2048,742/2048,161/2048,265/2048] as const;

export function thirdCupGeometry(room:AreaDef){
 const shell=batch(),furniture=batch(),survey=batch(),surround=batch(),lockbox=batch();
 const {width,depth}=room;
 shell.floor(0,0,width,depth,0,cell('floor'));
 // Only present when inside. The approaching street keeps its paving.
 surround.floor(0,0,90,90,-.055,cell('blank'));
 for(const exit of room.exits){
  if(!exit.doorway)continue;
  const {threshold:t,direction:n}=exit.doorway,{head}=doorOpening(room.id,exit.id);
  const wall=shell.frame(t.x,0,t.z,n.x,n.z);
  const back=n.z<0,cut=n.z>0||n.x>0;
  const end=(n.z?width:depth)/2,top=cut?.83:3.35;
  for(const side of [-1,1]){
   const from=1.22,mid=side*(from+end)/2,span=end-from;
   const face=back?(side>0?'jobs':'casks'):cut?'panel':'banner';
   wall.box(mid,0,.21,span,top,.52,cell('panel'),0x937f79);
   // The back and left walls expose their interior; the short walls expose
   // the outer face. Keep the lamps and orders facing the walking camera.
   const faceStart=back?2.94:cut?1.78:1.9;
   if(back)wall.panel(side*2.35,.41,-.095,1.11,2.67,cell('pennant'));
   const bays=cut?2:1,bayWidth=(end-faceStart)/bays;
   for(let i=0;i<bays;i++){
    wall.panel(side*(faceStart+(i+.5)*bayWidth),.04,cut?.48:-.06,bayWidth-.016,top-.1,cell(face),cut?0xcec4bf:0xe8edf6);
   }
   wall.box(mid,top-.055,.20,span+.03,.11,.58,cell('rail'),0xaa9084);
   wall.box(side*(end-.29),0,.18,.42,top+.055,.69,cell('post'),0x927e73);
   wall.box(side*1.51,0,.005,.60,head+.35,.51,cell('post'),0xa5978b);
   for(const outer of [-1,1])wall.panel(side*1.51,0,outer*.267,.60,head+.35,cell('jamb'),0xeee7e2,side>0);
   wall.box(side*1.51,head+.32,.005,.69,.13,.62,cell('rail'));
  }
  wall.box(0,.012,0,2.52,.16,.82,cell('wood'),0xc0a89b);
  wall.box(0,head,0,2.52,.48,.46,cell('wood'));
  for(const outer of [-1,1])wall.panel(0,head,outer*.24,2.52,.48,cell('lintel'));
  if(!cut)wall.box(0,head+.47,.16,3.65,top-head-.47,.55,cell('rail'));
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
 return {shell:shell.data,furniture:furniture.data,survey:survey.data,surround:surround.data,lockbox:lockbox.data};
}
