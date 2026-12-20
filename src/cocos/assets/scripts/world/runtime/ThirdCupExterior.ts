import type {AreaDef} from '../../core/Contracts';
import {HouseGeometry,type P} from './HouseGeometry';
import {doorOpening,innSill,innSteps,TOWN_FLOOR_RISE} from './DoorThreshold';

export const INN_EXTERIOR_ATLAS='flat2d/terrain-v1/third-cup-exterior';
// Shared by the walkable street and the painted furniture at the front window.
export const streetBench={x:5.74,z:7.37,width:3.68,depth:1.12,height:1.7};

// Atlas coordinates in bake-exterior.py. Keep the top of the door at its
// actual opening height even though the two elevations have different trim.
enum Part {Front,FrontHead,Side,SideHead,Sign,Bench,Tile,Oak,Plaster,Stone,Rose,Glass,Crest,Iron,
 FrontPost,FrontLintel,SidePost,SideLintel,Pennant,Footing}
const regions=[
 [8,85,1536,251],[8,8,1536,77],[8,441,1536,239],[8,352,1536,89],
 [8,696,408,320],[432,696,480,320],[928,696,432,304],[1376,696,160,160],
 [1376,872,160,144],[1560,8,256,256],[1832,8,128,128],[1213,111,140,126],
 [660,11,232,64],[1380,717,16,16],
 [588,85,71,249],[588,8,376,77],[596,441,62,236],[596,369,360,72],
 [422,57,151,241],[1040,295,410,39]
].map(([x,y,w,h])=>[x/2048-.002,y/1024-.002,w/2048+.004,h/1024+.004] as const);
// Both moving leaves sample the original elevation, mirrored at the seam.
export const innDoorLeaves={
 main:{region:[660/2048,85/1024,116/2048,248/1024],across:.69,high:.47},
 side:{region:[659/2048,441/1024,117/2048,235/1024],across:.85,high:.54}
} as const;
const tiles:number[]=[];
tiles[Part.Tile]=3.12;
tiles[Part.Stone]=2.25;
const batch=()=>new HouseGeometry<Part>(undefined,0,0,0,0,1,{regions,tiles,splitAt:regions.length,rows:1});
type Frame=HouseGeometry<Part>;
const dark=0x885536,iron=0x524a42;
const eave=3.86,rise=3.55;

// Removing the roof exposes the same plaster, stone courses and portal.
// Keep both side walls level in the straight-on view down the centre aisle.
export function thirdCupCutaway(room:AreaDef){
 const shell=batch();
 for(const exit of room.exits){
  if(!exit.doorway)continue;
  const {threshold:t,direction:n}=exit.doorway,{main,head}=doorOpening(room.id,exit.id);
  const wall=shell.frame(t.x,0,t.z,n.x,n.z);
  const cut=n.z>=0,top=cut?.93:3.35,end=(n.z?room.width:room.depth)/2;
  const jamb=main?.74:.64,doorWidth=2.44+jamb*2;
  for(const sign of [-1,1]){
   // End the plaster at the jamb so the lamp post and its stone foot
   // stay visible all the way down to the street on the short walls.
   const start=doorWidth/2,mid=sign*(start+end)/2,span=end-start;
   wall.box(sign*(1.22+end)/2,-.24,.17,end-1.22,.42,.54,Part.Stone,0xcab89e);
   wall.box(mid,.18,.17,span,top-.18,.48,Part.Plaster);
   for(const face of [-1,1])wall.panel(mid,.18,.17+face*.25,span,.36,Part.Footing);
   wall.box(mid,top-.055,.17,span+.03,.11,.56,Part.Oak,dark);
   wall.box(sign*(end-.26),0,.17,.32,top+.055,.61,Part.Oak,dark);
   if(n.z<0)wall.panel(sign*2.4,.44,-.11,1.08,2.61,Part.Pennant);
   const post=sign*(1.22+jamb/2),postTop=n.x?top:head;
   wall.box(post,.18,0,jamb,postTop-.18,.52,Part.Oak,dark);
   if(!n.x)for(const face of [-1,1])wall.panel(post,.18,face*.27,jamb,head-.18,main?Part.FrontPost:Part.SidePost,0xffffff,sign>0);
  }
  wall.box(0,.012,0,innSill.width,innSill.rise-.012,innSill.depth,Part.Stone,0xead6be);
  // A full-height side frame projects over the entire opening from this angle.
  if(n.x)continue;
  const lintel=cut?.76:top-head;
  wall.box(0,head,0,doorWidth,lintel,.52,Part.Oak,dark);
  for(const face of [-1,1])wall.panel(0,head,face*.27,doorWidth,lintel,main?Part.FrontLintel:Part.SideLintel);
 }
 return shell.data;
}

// A single shared ridge, two identical pitches and parallel eaves. X runs
// across the gable and Z follows the ridge, including on the two dormers.
function pitched(g:Frame,half:number,back:number,front:number,h:number,peak:number,trim:number){
 for(const side of [-1,1]){
  const x=side*half;
  const a:P=[x,h,back],b:P=[x,h,front],c:P=[0,h+peak,front],d:P=[0,h+peak,back];
  if(side>0)g.quad(b,a,d,c,Part.Tile,0xbaadb1);
  else g.quad(a,b,c,d,Part.Tile,0xd7c8c1);
  g.box(x,h-trim,(front+back)/2,trim,trim+.025,front-back,Part.Oak,dark);
 }
 g.box(0,h+peak-trim*.26,(front+back)/2,trim*1.24,trim*.84,front-back+.08,Part.Tile,0xe5b294);
}

function gable(g:Frame,half:number,h:number,peak:number,large:boolean){
 const trim=large?.19:.115;
 g.quad([-half,h,0],[half,h,0],[0,h+peak,0],[0,h+peak,0],Part.Plaster);
 g.box(0,h-.10,0,2*half,.18,.21,Part.Oak,dark);
 g.box(0,h,.04,trim,peak,.15,Part.Oak,dark);
 for(const side of [-1,1]){
  g.beam([side*half,h,.04],[0,h+peak,.04],trim,.19,Part.Oak,dark);
  if(large)g.beam([0,h,.035],[side*half*.46,h+peak*.53,.035],.16,.16,Part.Oak,dark);
 }
 if(large)g.panel(0,h+.31,.15,1.77,1.77,Part.Rose);
}

function roof(g:Frame,w:number,d:number){
 const half=d/2+.48,end=w/2+.48;
 pitched(g.frame(0,0,0,1,0),half,-end,end,eave,rise,.2);
 for(const side of [-1,1]){
  gable(g.frame(side*(w/2+.04),0,0,side,0),half,eave,rise,true);
  // The window sills both rest on the same tile course. The cheeks
  // disappear into the slope instead of leaving a gap under the windows.
  const z=half-1.45,y=eave+rise*(1-z/half),bay=g.frame(side*w*.245,y,z);
  const run=1.24*half/rise;
  bay.box(0,-.05,-run/2,2.38,1.29,run,Part.Plaster,0xdcc3a2);
  bay.box(0,.06,.05,2.22,1.13,.19,Part.Oak,dark);
  bay.panel(0,.14,.155,1.96,.97,Part.Glass);
  bay.box(0,.1,.16,.09,1.05,.09,Part.Oak,dark);
  bay.box(0,0,.07,2.5,.15,.33,Part.Oak,dark);
  gable(bay.frame(0,0,.12),1.33,1.24,.85,false);
  pitched(bay,1.33,-(1.24+.85)*half/rise,.32,1.24,.85,.13);
 }
 const chimney=g.frame(-w*.28,eave+rise-.72,.68);
 chimney.box(0,0,0,1.34,1.64,1.08,Part.Stone,0xbca188);
 chimney.box(0,1.55,0,1.54,.25,1.27,Part.Stone);
 for(const x of [-.33,.33]){
  chimney.box(x,1.8,0,.45,.48,.55,Part.Tile,0xd6a27f);
  chimney.box(x,2.19,0,.53,.13,.64,Part.Tile);
  chimney.floor(x,0,.34,.42,2.325,Part.Iron,0x3f3027);
 }
}

function porch(g:Frame){
 const y=3.43,r=1.32;
 pitched(g,2.06,-1.5,1.52,y,r,.14);
 const face=g.frame(0,0,1.44);
 face.quad([-2.06,y,0],[2.06,y,0],[0,y+r,0],[0,y+r,0],Part.Oak,dark);
 face.panel(0,y+.01,.03,2.32,.70,Part.Crest);
 face.box(0,y-.10,0,4.18,.14,.18,Part.Oak,dark);
 for(const side of [-1,1]){
  face.beam([side*2.06,y,.04],[0,y+r,.04],.13,.19,Part.Oak,dark);
  g.frame(side*1.67,0,0,-1,0).beam([0,2.46,0],[1.29,y-.09,0],.16,.16,Part.Oak,dark);
  g.box(side*1.87,.14,.12,.17,3.21,.28,Part.Oak,dark);
  g.box(side*1.87,0,.14,.34,.52,.35,Part.Stone,0xb69c7e);
 }
}

function tavernSign(wall:Frame){
 // The sign projects over the side lane with clearance for the player.
 // A diagonal face remains readable from both sides of the corner.
 const s=wall.frame(0,0,0,.7071,.7071);
 s.box(1.14,3.69,.19,2.56,.10,.105,Part.Iron,iron);
 s.beam([.08,3.09,.19],[1,3.72,.19],.087,.09,Part.Iron,iron);
 s.panel(1.34,1.88,.19,2.14,1.83,Part.Sign);
}

function caskRack(street:Frame){
 const {x,z,width,depth,height}=streetBench;
 const seat=street.frame(x,-TOWN_FLOOR_RISE,z);
 // Keep every support behind the painted face, including the loose barrel
 // on the ground. The round staves project back towards the wall.
 const front=depth*.38;
 seat.box(0,.50,-.14,width-.32,.14,depth*.72,Part.Oak,0xa97a52);
 seat.box(-.91,.62,-.44,1.53,.44,.12,Part.Oak,dark);
 for(const leg of [-1.59,-.24,1.54]){
  for(const offset of [-.35,front-.14])seat.box(leg,0,offset,.17,.56,.18,Part.Oak,dark);
 }
 for(const center of [.28,1.20]){
  const rim=(a:number,d:number):P=>[center+.43*Math.cos(a),1.34+.53*Math.sin(a),d];
  for(let i=0;i<10;i++){
   const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
   seat.quad(rim(a,front-.04),rim(b,front-.04),rim(b,-.33),rim(a,-.33),Part.Oak,0xc28a56);
  }
 }
 seat.panel(0,-.06,front,width,height+.40,Part.Bench);
}

export function thirdCupExterior(room:AreaDef){
 const shell=batch(),upper=batch(),street=batch();
 const w=room.width-.9,d=room.depth-.9;
 for(const exit of room.exits){
  if(!exit.doorway)continue;
  const {x,z}=exit.doorway.direction,{main,head}=doorOpening(room.id,exit.id);
  const wall=shell.frame(x*w/2,0,z*d/2,x,z),span=x?d:w;
  wall.box(0,-.25,-.135,span,.44,.27,Part.Stone,0xcab89e);
  wall.panel(0,.18,0,span,head-.18,main?Part.Front:Part.Side);
  wall.panel(0,head,0,span,eave-head,main?Part.FrontHead:Part.SideHead);
  for(const side of [-1,1]){
   wall.box(side*(span/2-.12),-.17,0,.24,eave+.17,.19,Part.Oak,dark);
  }
  const windows=main?[5.33]:[-span*.277,span*.277];
  for(const u of windows)wall.box(u,main?.92:.99,.066,main?1.8:span*.13,.085,.23,Part.Oak,0xc79662);
  const steps=street.frame(0,0,0,x,z);
  for(const step of innSteps(room,exit)){
   steps.box(0,-TOWN_FLOOR_RISE,step.center,step.width,step.top,step.depth,Part.Stone,0xead6be);
  }
  if(main)porch(upper.frame(0,0,z*d/2,x,z));
 }
 roof(upper,w,d);
 tavernSign(shell.frame(w/2,0,d/2));
 // This stays on the street when the cutaway replaces the outer walls.
 caskRack(street);
 return {walls:shell.data,roof:upper.data,street:street.data};
}
