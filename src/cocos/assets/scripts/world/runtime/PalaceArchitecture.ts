import type {PalaceKind} from '../../data/world/PalaceSites';
import type {PassageKind} from '../../data/world/UndercityPassages';
import {HouseGeometry,type P} from './HouseGeometry';
import {masonry,Stone} from './DungeonScenery';

enum Surface {Limestone,Copper,Basilica,Bell,Lapis,Stars,SilverDoor,Glass,Basalt,RedTile,IronDoor,Banner,Frieze,Rail,Mosaic,Gold,Sword,Grille,Reflector,Alabaster}
type Model=HouseGeometry<Surface>;
const S=Surface;
export const PALACE_ATLAS='flat2d/terrain-v1/palace-finishes';
const tiles=[4.2,2.4,0,0,4.4,0,0,0,4.0,2.8,0,0,0,0,0,0];

function spire(g:Model,x:number,z:number,y:number,r:number,h:number,mat:Surface,sides=8){
 const slice=(i:number):P=>[x+r*Math.cos(i*2*Math.PI/sides),y,z+r*Math.sin(i*2*Math.PI/sides)];
 for(let i=0;i<sides;i++)g.quad(slice(i+1),slice(i),[x,y+h,z],[x,y+h,z],mat);
}
// Eight slate facets with a steep upper pitch and a flared eave. The
// window drum, edge ribs and finial are part of the same palace mesh.
function lanternRoof(g:Model,x:number,z:number,y:number,r:number,h:number,window:Surface){
 const point=(i:number,radius:number,height:number):P=>{
  const a=(i+.5)*Math.PI/4;
  return [x+r*radius*Math.cos(a),y+h*height,z+r*radius*Math.sin(a)];
 };
 for(let i=0;i<8;i++){
  const a=(i+1)*Math.PI/4;
  const wall=g.frame(x+r*.62*Math.cos(a),y,z+r*.62*Math.sin(a),Math.cos(a),Math.sin(a));
  wall.panel(0,0,0,r*.521,h*.28,i%2?S.Basalt:window);
  const course=(bottom:number,lower:number,top:number,upper:number,face:Surface,tint:number)=>
   g.quad(point(i+1,bottom,lower),point(i,bottom,lower),point(i,top,upper),point(i+1,top,upper),face,tint);
  course(.66,.248,1,.25,S.Basalt,0x948c8a);
  course(1,.25,1,.29,S.Gold,0xe6d1b7);
  course(1,.29,.56,.42,S.Basalt,0xa7a9ba);
  course(.56,.42,.05,.9,S.Basalt,i%2?0x9696a7:0xc6c7dd);
  // Narrow bronze seams follow each hip instead of floating on the face.
  const band=(k:number,t:number)=>point(i+k,.57*(1-t)+.056*t,.421+.48*t);
  g.quad(band(-.055,0),band(.055,0),band(.15,1),band(-.15,1),S.Gold,0xe5dbcc);
 }
 spire(g,x,z,y+h*.88,r*.13,h*.12,S.Gold,6);
}
function hipRoof(g:Model,x:number,z:number,y:number,w:number,d:number,h:number,mat:Surface){
 const a:P=[x-w/2,y,z+d/2],b:P=[x+w/2,y,z+d/2],c:P=[x+w/2,y,z-d/2],e:P=[x-w/2,y,z-d/2];
 const ridge=Math.max(.1,(w-d)/2),l:P=[x-ridge,y+h,z],r:P=[x+ridge,y+h,z];
 g.quad(a,b,r,l,mat);g.quad(b,c,r,r,mat);g.quad(c,e,l,r,mat);g.quad(e,a,l,l,mat);
 g.box(x,y+h-.03,z,2*ridge+.14,.10,.14,S.Gold,0xc5aa73);
}
function column(g:Model,x:number,z:number,floor:number,h:number,r:number,stone:Surface){
 // Eight tapered faces and a projecting capital retain their profile in plan.
 g.box(x,floor,z,r*2.55,.22,r*2.55,stone);
 for(let i=0;i<8;i++){
  const a=(i+.5)*Math.PI/4,b=a+Math.PI/4;
  const at=(k:number,y:number,rad:number):P=>[x+rad*Math.cos(k),y,z+rad*Math.sin(k)];
  g.quad(at(b,floor+.2,r),at(a,floor+.2,r),at(a,floor+h-.34,r*.80),at(b,floor+h-.34,r*.80),stone);
 }
 g.box(x,floor+h-.34,z,r*2.35,.10,r*2.35,S.Gold);
 g.box(x,floor+h-.24,z,r*2.65,.24,r*2.65,stone);
}
function arcade(g:Model,z:number,width:number,base:number,arches:number,height:number,stone:Surface){
 const span=width/arches,shaft=.30;
 for(let i=0;i<=arches;i++)column(g,-width/2+i*span,z,base,height,shaft,stone);
 for(let i=0;i<arches;i++)g.arch(-width/2+(i+.5)*span,base+height-.03,z,span/2-.13,.87,.16,.51,stone,0xf4e4c5,11);
 g.box(0,base+height+.89,z,width+.55,.26,.73,S.Frieze);
}
function campanile(g:Model,x:number){
 const y=.64,z=1.15;
 g.box(x,y,z,3.65,5.3,3.7,S.Limestone);
 g.box(x,5.55,z,3.91,.44,3.97,S.Frieze);
 const faces=[[0,1],[1,0],[0,-1],[-1,0]];
 for(const [nx,nz] of faces){
  const bay=g.frame(x+nx*1.84,5.99,z+nz*1.85,nx,nz);
  bay.panel(0,0,.025,3.52,2.84,S.Bell);
  for(const k of [-1,1])column(bay,k*1.64,.04,0,2.87,.20,S.Limestone);
 }
 g.box(x,8.82,z,4.1,.22,4.1,S.Limestone);g.box(x,9.04,z,4.18,.17,4.18,S.Frieze);
 hipRoof(g,x,z,9.21,4.5,4.45,1.90,S.Copper);spire(g,x,z,11.10,.23,.65,S.Gold);
}
function riverHall(g:Model){
 g.box(0,-.30,0,19.6,.92,13.7,S.Limestone);
 g.box(0,.62,.35,16.6,3.95,7.45,S.Limestone);
 for(const sign of [-1,1]){
  const side=g.frame(0,0,.35+sign*3.73,0,sign);
  side.panel(0,.65,.04,4.05,3.79,S.Basilica);
  for(const x of [-4.5,4.5])side.panel(x,.91,.045,1.85,2.9,S.Glass);
  arcade(g,sign*5.72,11.4,.62,3,2.09,S.Limestone);
  g.floor(0,sign*4.96,10.6,1.83,.63,S.Mosaic);
 }
 g.box(0,4.57,.35,16.97,.28,7.81,S.Frieze);hipRoof(g,0,.35,4.84,17.9,8.6,3.45,S.Copper);
 campanile(g,-7.28);campanile(g,7.28);
}

// The tilted meridian and the dial inhabit different planes; their silhouettes
// cross through the open sky both from the walking camera and from above.
function wheel(g:Model,x:number,y:number,z:number,r:number,slope:number,turn:number,mat:Surface){
 const segments=36,cos=Math.cos(turn),sin=Math.sin(turn);
 const at=(a:number,rad:number,thick:number):P=>{
  const u=Math.cos(a)*rad,v=Math.sin(a)*rad,l=v*Math.sin(slope)+thick*Math.cos(slope);
  return [x+u*cos+l*sin,y+v*Math.cos(slope)-thick*Math.sin(slope),z-u*sin+l*cos];
 };
 const band=r*.099;
 for(let i=0;i<segments;i++){
  const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;
  for(const d of [-.095,.095])g.quad(at(a,r,d),at(b,r,d),at(b,r-band,d),at(a,r-band,d),mat);
  for(const rad of [r,r-band])g.quad(at(a,rad,-.095),at(b,rad,-.095),at(b,rad,.095),at(a,rad,.095),mat);
 }
}
// Recessed side bays, orientated outward on either flank. The piers
// project only into the depth of the high plinth, never onto the approach.
function sideBays(g:Model,span:number,height:number,stone:Surface){
 const step=span/3;
 for(let i=0;i<4;i++){
  const x=(i-1.5)*step;
  g.box(x,.01,.08,.22,height-.03,.26,stone,0xddd9db);
  g.box(x,height*.72,.1,.28,.12,.30,S.Gold);
  g.box(x,0,.09,.31,.44,.34,stone);
  if(i===3)continue;
  const center=x+step*.5;
  g.panel(center,.51,.044,step*.65,height*.68,stone===S.Basalt&&i===1?S.Banner:S.Glass,0xe5d8ca);
  g.arch(center,height*.72,.12,step*.36,height*.18,.12,.21,stone,0xfff1d9,7);
 }
}
function mirrorHall(g:Model){
 g.box(0,-.27,0,19.5,.85,13.8,S.Lapis);
 g.box(0,.58,0,15.3,2.95,8.60,S.Lapis);
 for(const sign of [-1,1]){
  sideBays(g.frame(sign*7.65,.58,0,sign,0),7.9,2.95,S.Lapis);
  const side=g.frame(0,0,sign*4.31,0,sign);
  side.panel(0,.61,.035,3.15,2.85,S.SilverDoor);
  for(const x of [-5.32,-2.70,2.70,5.32])side.panel(x,.68,.03,1.57,2.55,S.Glass);
  for(const x of [-7,7]){
   const z=sign*5.33;
   column(g,x,z,.58,3.05,.54,S.Lapis);
   g.box(x,3.63,z,1.68,.24,1.68,S.Frieze);
   lanternRoof(g,x,z,3.87,1.09,3.53,S.Glass);
  }
 }
 g.box(0,3.53,0,16.5,.30,9.4,S.Frieze);g.floor(0,0,16.2,9.22,3.84,S.Stars);
 for(const sign of [-1,1]){
  const x=sign*4.14,r=sign<0?2.6:3.2,y=4.38+r;
  g.box(x,3.83,0,1.62,.68,1.62,S.Lapis);
  wheel(g,x,y,0,r,.12,sign*.23,S.Gold);
  wheel(g,x,y,0,r*.90,.48,sign*1.00,S.Limestone);
  wheel(g,x,y,0,r*.73,1.13,-sign*.61,S.Gold);
  // Suspended crystal, with the lower half pointing down into the dial.
  spire(g,x,0,y,.84,-1.24,S.Glass);spire(g,x,0,y,.84,1.32,S.Glass);
 }
}
function commandHall(g:Model){
 g.box(0,-.36,0,19.72,1.05,13.7,S.Basalt);
 g.box(0,.69,0,15,4.22,8.6,S.Basalt);
 for(const sign of [-1,1]){
  const front=g.frame(0,0,sign*4.31,0,sign);
  front.panel(0,1.25,.03,3.9,3.58,S.IronDoor);
  for(let step=0;step<4;step++){
   const z=2.17-step*.57,y=.69+(step+1)*.14;
   front.box(0,.685,z,4.8-step*.19,y-.685,.56,S.Basalt,0xcecbd3);
   front.floor(0,z,2.24,.55,y+.013,S.Banner);
   for(const dx of [-1.17,1.17])front.floor(dx,z,.065,.56,y+.014,S.Gold);
  }
  for(const dx of [-2.15,2.15]){
   column(front,dx,.55,.69,4.19,.36,S.Basalt);
   front.beam([dx,4.83,.84],[0,6.53,.84],.24,.38,S.Frieze);
   front.beam([dx,4.74,1.05],[0,6.44,1.05],.075,.09,S.Gold);
  }
  for(const x of [-4.5,4.5])front.panel(x,1.05,.05,1.68,3.70,S.Banner);
  for(const dx of [-4.82,4.82])g.box(dx,4.91,sign*4.4,5.05,.30,2.07,S.Frieze);
  for(const dx of [-4.64,4.64])g.box(dx,5.20,sign*5.24,4.55,.68,.20,S.Rail);
 }
 hipRoof(g,0,0,5.15,13.55,7.85,2.65,S.RedTile);
 g.box(0,6.8,0,5.3,3.52,4.47,S.Basalt);
 for(const sign of [-1,1]){
  sideBays(g.frame(0,7.28,sign*2.235,0,sign),4.82,3.04,S.Basalt);
  sideBays(g.frame(sign*2.65,7.28,0,sign,0),4.04,3.04,S.Basalt);
 }
 g.box(0,10.32,0,5.62,.19,4.78,S.Frieze);
 lanternRoof(g,0,0,10.51,2.55,5.86,S.Banner);
 for(const x of [-2.38,2.38])for(const z of [-1.96,1.96])spire(g,x,z,10.51,.44,1.64,S.Gold,4);
 for(const sign of [-1,1]){
  const x=sign*7.44;
  g.box(x,.66,0,4.20,6.85,6.32,S.Basalt);
  sideBays(g.frame(x+sign*2.1,.69,0,sign,0),5.85,6.79,S.Basalt);
  g.box(x,7.48,0,4.66,.39,6.72,S.Frieze);
  g.floor(x,0,4.47,6.53,7.88,S.Basalt);
  lanternRoof(g,x,0,7.89,2.03,4.45,S.Banner);
  for(const z of [-2.8,2.8])for(const vx of [-1.79,1.79]){
   g.box(x+vx,7.85,z,.78,1.0,.82,S.Basalt);spire(g,x+vx,z,8.84,.55,1.02,S.Basalt,4);
  }
  for(const nz of [-1,1]){
   const frame=g.frame(x,0,nz*3.18,0,nz);
   frame.panel(0,1.10,.01,2.1,3.4,S.Banner);
   for(const dx of [-1.66,1.66]){
    frame.box(dx,.68,.21,.42,6.8,.56,S.Basalt,0xbcc6da);
    frame.box(dx,4.67,.21,.51,.14,.67,S.Gold);
   }
   frame.box(0,5.05,.15,1.52,.86,.37,S.Lapis,0x696b72);
   frame.box(0,5.26,.77,1.10,.29,1.57,S.Basalt);frame.box(0,5.25,1.45,1.18,.34,.15,S.Gold);
  }
 }
}

function swordVault(g:Model){
 g.floor(0,-1.9,16.4,8.8,.06,S.Basalt);g.floor(0,-1.9,4.5,8.4,.075,S.Mosaic,0xaaa6b3);
 // All vertical solids sit in the blocked rear dais or its two side galleries.
 g.box(0,-.40,4.4,18.9,1.15,4.75,S.Basalt);
 const wards=[[-5.9,5.65],[0,7.18],[5.9,5.65]];
 for(const [x,h] of wards){
  g.box(x,.75,4.75,5.05,h,3.35,S.Basalt,0xc7c6d3);
  for(const nz of [-1,1]){
   const frame=g.frame(x,.75,4.75+nz*1.70,0,nz);
   frame.panel(0,.10,.018,4.12,h-.63,S.Sword);
   for(const dx of [-2.05,2.05])column(frame,dx,.10,0,h-.42,.24,S.Basalt);
  }
  g.box(x,h+.72,4.75,5.24,.20,3.63,S.Frieze,0xb1a188);
  hipRoof(g,x,4.75,h+.92,5.38,3.72,1.63,S.Basalt);
  for(const dx of [-2.09,2.09])lanternRoof(g,x+dx,5.97,h+.96,.68,2.85,S.Grille);
 }
 for(const x of [-8,8]){
  g.box(x,-.40,-1.75,3.1,1.02,7.8,S.Basalt);
  for(const z of [-4.53,-.9,1.48]){
   column(g,x,z,.62,4.22,.55,S.Basalt);
   lanternRoof(g,x,z,4.84,.89,2.86,S.Grille);
  }
  const flank=g.frame(x,1,-1.8,Math.sign(x),0);
  flank.panel(0,0,1.23,3.8,3.26,S.Grille);
 }
 for(const z of [-4.53,1.48]){
  g.arch(0,4.78,z,7.94,3.1,.38,.66,S.Basalt,0xdad5da,19);
  g.arch(0,4.78,z,8.33,3.49,.078,.71,S.Gold,0xcac2b4,19);
  for(const side of [-1,1])g.beam([side*7.94,5.32,z],[0,9.3,z],.25,.35,S.Basalt,0xd7d4db);
  g.box(0,7.94,z,.24,1.45,.32,S.Gold);
  spire(g,0,z,9.39,.40,.87,S.Gold,4);
 }
}
function reflectorHall(g:Model){
 g.floor(0,-1.45,17.5,10.1,.060,S.Lapis,0xaaaeb0);g.floor(0,-1.45,8.60,8.65,.075,S.Mosaic);
 g.box(0,-.36,4.4,18.9,1.14,4.75,S.Limestone);
 // Leave the central bay open so the camera behind the reflectors sees
 // the head of the stairs and the player crossing the threshold.
 for(const x of [-5.06,5.06])g.box(x,.78,4.55,6.18,2.65,3.55,S.Lapis);
 for(const nz of [-1,1]){
  const face=g.frame(0,0,4.55+nz*1.79,0,nz);
  for(const x of [-5.8,5.8])face.panel(x,.80,.02,3.60,2.57,S.Reflector);
 }
 for(const x of [-5.06,5.06])g.box(x,3.43,4.55,6.45,.19,3.86,S.Frieze);
 for(const x of [-7.25,7.25])for(const z of [-4.25,.3])column(g,x,z,.03,4.18,.55,S.Limestone);
 for(const z of [-4.25,.3]){
  g.arch(0,4.16,z,7.19,3.52,.28,.46,S.Limestone,0xfaede4,17);
  g.arch(0,4.16,z,7.53,3.87,.065,.52,S.Gold,0xd2b987,17);
 }
 g.box(0,7.90,-1.97,.31,.24,5.11,S.Gold);
 // The open ribs frame the existing furnace. The shutter has its own thickness
 // and leans towards the ring rather than adding another light-emitting core.
 for(const x of [-5.05,5.05]){
  const y=7.17;
  const a:P=[x-1.77,3.61,3.64],b:P=[x+1.77,3.61,3.64],c:P=[x+1.77,y,5.72],d:P=[x-1.77,y,5.72];
  g.quad(a,b,c,d,S.Alabaster);g.quad([b[0],b[1],b[2]+.10],[a[0],a[1],a[2]+.10],[d[0],d[1],d[2]+.10],[c[0],c[1],c[2]+.10],S.Reflector);
  g.beam(a,d,.17,.24,S.Gold);g.beam(b,c,.17,.24,S.Gold);g.beam(c,d,.14,.21,S.Gold);
 }
}
// The stair throat grows out of the masonry behind the walking threshold.
// Jambs and lintel stay on the existing solid dais; only low stone tread
// edges extend onto the approach. Both game cameras can read the recess.
function stairMouth(g:Model,z:number,stone:Surface,trim:Surface){
 const front=g.frame(0,0,z,0,-1);
 front.box(0,-.08,-.86,3.46,2.60,1.72,stone);
 front.box(0,2.49,-.83,3.64,.17,1.77,trim,0xa99775);
 front.panel(0,.06,.12,1.98,1.74,S.Basalt,0x33313e);
 const center:P=[0,1.78,.12];
 for(let i=0;i<14;i++){
  const edge=(angle:number):P=>[Math.cos(angle)*.99,1.78+Math.sin(angle)*.69,.12];
  front.quad(center,edge(i*Math.PI/14),edge((i+1)*Math.PI/14),center,S.Basalt,0x33313e);
 }
 for(const x of [-1.11,1.11]){
  front.box(x,.03,.01,.27,1.77,.31,stone,0xdcd3bd);
  front.box(x,1.68,.035,.42,.14,.37,trim,0xc5aa80);
 }
 front.arch(0,1.80,.025,1.0,.70,.24,.32,stone,0xe8dcc5,13);
 front.floor(0,.92,2.00,1.9,.085,S.Basalt,0x53515b);
 for(let i=0;i<5;i++){
  const y=.094+i*.025,reach=.25+i*.33;
  front.floor(0,reach,1.91,.31,y,stone,i%2?0x9a9685:0xaaa390);
  front.box(0,y-.018,reach+.14,1.94,.028,.07,trim,0xb0a184);
 }
}
export function palaceGeometry(kind:PalaceKind){
 const g=new HouseGeometry<Surface>(undefined,0,0,0,0,1,{tiles,splitAt:Infinity,rows:5});
 const build={bell:riverHall,mirror:mirrorHall,command:commandHall,armory:swordVault,reflector:reflectorHall};
 build[kind](g);
 if(kind==='armory')stairMouth(g,2.08,S.Basalt,S.Grille);
 if(kind==='reflector'){
  stairMouth(g,2.08,S.Limestone,S.Gold);
  // Approach from the mosaic. Progressively dim treads mark the opening
  // from above as well as from the hall-facing side of the stone arch.
  for(let i=0;i<7;i++){
   const z=-2.36+i*.37,tone=209-i*22;
   g.floor(0,z,2.24,.37,.101,S.Basalt,tone*0x010101);
   g.floor(0,z-.145,2.24,.047,.117,S.Limestone,tone*0x010101);
  }
  for(const x of [-1.24,1.24]){
   g.box(x,.06,-1.12,.23,.24,2.87,S.Limestone);
   g.box(x,.30,-1.12,.25,.06,2.89,S.Gold);
   g.box(x,.04,-2.56,.38,.54,.38,S.Lapis);
   spire(g,x,-2.56,.58,.25,.29,S.Gold,4);
  }
 }
 if(kind==='mirror')stairMouth(g,-6.91,S.Lapis,S.Limestone);
 if(kind==='command')stairMouth(g,-6.88,S.Basalt,S.Gold);
 return g.data;
}

// A continuous, asymmetric rock cut seals the back of each side passage. The
// occupied strip ends at local z=1.5; the corridor lies in front of that edge.
function rockCut<F extends number>(g:HouseGeometry<F>,crown:number[],stone:F,tint:number){
 const xs=[-4,-3.18,-1.76,-.53,.85,2.16,3.27,4];
 const ledgeZ=[.33,.69,.30,.05,.32,.16,.77,.52];
 const rings=xs.map((x,i)=>{
  const h=crown[i],shift=i===0||i===xs.length-1?0:(i%2?.17:-.12);
  return [[x,0,ledgeZ[i]],[x+shift,h*.36,ledgeZ[i]-.13],[x-shift,h*.70,-.44-i%3*.11],
   [x,h,-.61-i%2*.24],[x,h-.10,-1.5],[x,0,-1.5]] as P[];
 });
 for(let i=0;i<rings.length-1;i++){
  const a=rings[i],b=rings[i+1];
  for(let j=0;j<5;j++)g.quad(a[j],b[j],b[j+1],a[j+1],stone,tint);
 }
 for(const i of [0,rings.length-1]){
  const edge=rings[i];
  for(let j=1;j<edge.length-1;j++){
   if(i===0)g.quad(edge[0],edge[j],edge[j+1],edge[j+1],stone,tint);
   else g.quad(edge[0],edge[j+1],edge[j],edge[j],stone,tint);
  }
 }
}
function cavernFault(g:Model){
 rockCut(g,[2.8,4.35,4.09,4.84,3.91,4.32,3.47,2.93],S.Basalt,0xb6aaa2);
 // Angular sill blocks step out below a dark, oblique fracture.
 const fault:P[]=[[-3.78,1.07,.67],[-2.64,1.96,.54],[-1.61,1.71,.50],[.08,2.46,.29],[1.45,2.65,.31],[2.68,3.07,.18],[3.62,2.88,.40]];
 for(let i=0;i<fault.length-1;i++){
  const a=fault[i],b=fault[i+1],lip=.18+i%3*.09;
  g.quad([a[0],a[1]-.32,a[2]],[b[0],b[1]-.32,b[2]],b,a,S.Basalt,0x3d3840);
  g.quad([a[0],a[1],a[2]+lip],[b[0],b[1],b[2]+lip],[b[0],b[1]+.23,b[2]],[a[0],a[1]+.23,a[2]],S.Limestone,0xa89d93);
 }
 for(const [x,w,h] of [[-2.96,1.55,.66],[-1.93,1.17,.38],[2.67,1.51,.54]]){
  const a:P=[x-w/2,0,1.34],b:P=[x+w/2,0,1.18],c:P=[x+w*.29,h,.78],d:P=[x-w*.38,h+.09,.67];
  g.quad(a,b,c,d,S.Basalt,0xc1b3a1);g.quad(d,c,[x+w*.4,h-.12,.20],[x-w*.42,h-.05,.21],S.Basalt);
  g.quad(b,[x+w*.4,0,.20],[x+w*.4,h-.12,.20],c,S.Basalt);
  g.quad([x-w*.42,0,.21],a,d,[x-w*.42,h-.05,.21],S.Basalt);
 }
}
function mineShoring(){
 const g=masonry();
 rockCut(g,[3.18,3.87,4.22,4.59,3.96,4.29,3.55,2.81],Stone.Basalt,0xb7afa1);
 const oak=0xc5b69f,iron=0x817b71;
 for(const [x,w,h] of [[-1.75,2.92,3.54],[1.56,2.48,3.20]]){
  for(const side of [-1,1]){
   const foot=x+side*w/2,head=x+side*(w/2-.20);
   g.beam([foot,.04,.95],[head,h,.85],.32,.41,Stone.Timber,oak);
   g.box(foot,.08,.94,.45,.22,.54,Stone.Basalt,0xaaa397);
   g.beam([head,h-.93,.92],[head-side*.76,h,.90],.18,.23,Stone.Timber,oak);
   g.box(head,h-.24,.86,.38,.16,.47,Stone.Metal,iron);
  }
  g.box(x,h,.86,w+.20,.36,.50,Stone.Timber,oak);
 }
 g.box(-1.77,3.92,.86,2.91,.14,.42,Stone.Metal,iron);
 // Alternating front- and edge-on links hang off the disused chain race.
 for(let i=0;i<7;i++){
  const x=-.83,y=3.89-i*.245,rx=i%2?.055:.13;
  const ring:P[]=[[x,y,1.08],[x+rx,y-.15,1.08],[x,y-.34,1.08],[x-rx,y-.15,1.08]];
  for(let j=0;j<4;j++)g.beam(ring[j],ring[(j+1)%4],.055,.055,Stone.Metal,iron);
 }
 return g.data;
}
function residencePorch(g:Model){
 rockCut(g,[3.52,3.94,4.17,4.45,4.04,3.88,3.58,2.98],S.Limestone,0xa19580);
 g.box(-.94,.02,.16,2.17,2.56,.62,S.Limestone,0xae967a);
 g.panel(-.94,.09,.49,1.36,2.41,S.IronDoor,0xe9bd85);
 for(const x of [-1.90,.02])column(g,x,.77,0,2.54,.20,S.Limestone);
 g.arch(-.94,2.52,.78,.94,.65,.21,.56,S.Limestone,0xdbbfa1,9);
 g.box(-.94,.04,.90,2.33,.13,.94,S.Limestone);
 for(const x of [1.34,2.51]){
  g.box(x,1.52,.26,.88,1.15,.54,S.Basalt,0x806c5b);
  g.panel(x,1.61,.54,.61,.92,S.Gold,0xf0ae68);
  g.box(x-.04,1.59,.59,.064,.97,.10,S.Basalt);g.box(x,2.14,.59,.63,.06,.10,S.Basalt);
  g.box(x,1.45,.58,1.03,.13,.41,S.Limestone);
 }
}
function ventWorkshop(g:Model){
 rockCut(g,[2.97,3.68,3.95,4.64,4.18,4.32,3.69,3.08],S.Basalt,0xb5af9d);
 const bronze=0x998574;
 g.box(-1.54,.90,.37,2.43,2.20,.61,S.Basalt,0x6c6560);
 for(let i=0;i<6;i++){
  const y=1.11+i*.32;
  g.quad([-2.60,y,.94],[-.48,y,.94],[-.48,y+.19,.69],[-2.60,y+.19,.69],S.Gold,bronze);
 }
 g.box(-1.54,3.04,.50,2.57,.18,.65,S.Basalt);g.box(-1.54,.84,.50,2.57,.16,.74,S.Basalt);
 g.box(.98,.11,.42,1.96,2.09,.68,S.Basalt,0x786e65);
 g.panel(.98,.28,.78,1.63,1.67,S.Grille,0xc2ab8f);
 g.box(.98,.69,1.05,1.99,.14,.75,S.Basalt);
 g.beam([2.54,.12,.85],[2.54,2.49,.85],.35,.38,S.Gold,bronze);
 g.beam([2.54,2.49,.85],[1.69,3.24,.85],.35,.38,S.Gold,bronze);
 g.beam([1.69,3.24,.85],[-.43,3.24,.85],.35,.38,S.Gold,bronze);
 for(const y of [.42,1.27,2.16])g.box(2.54,y,.85,.46,.13,.49,S.Basalt);
}
function prisonGrating(g:Model){
 rockCut(g,[3.35,4.14,4.52,4.80,4.47,4.36,3.79,3.22],S.Basalt,0x9a999d);
 g.box(0,.21,.12,5.36,3.24,.74,S.Basalt,0x403c42);
 for(const x of [-2.66,0,2.66])g.box(x,.02,.71,.38,3.64,.73,S.Basalt,0xabaaa7);
 for(const y of [.20,1.34,3.18])g.box(0,y,.84,5.50,.16,.23,S.Basalt,0x817e78);
 for(let i=0;i<12;i++){
  const x=-2.35+i*4.7/11;
  g.box(x,.25,.78,.10,3.02,.15,S.Gold,0x69666c);
  if(i===5||i===6)g.box(x,.98,.91,.19,.67,.16,S.Basalt,0x817a70);
 }
 g.box(0,3.47,.64,5.76,.39,.96,S.Basalt,0xbfb7ac);
}
function daylightWindows(g:Model){
 rockCut(g,[3.77,4.38,4.86,5.19,4.91,4.77,4.23,3.44],S.Limestone,0xbcb3a2);
 for(const x of [-2.0,0,2.0]){
  const spring=x===0?3.31:3.01,r=.67,rise=.79;
  // The glazing stops at the intrados, retaining the curved stone silhouette.
  g.panel(x,1.03,.58,2*r,spring-1.03,S.Glass,0xf4fcf1);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
   const ax=x+r*Math.cos(a),bx=x+r*Math.cos(b);
   g.quad([bx,spring,.58],[ax,spring,.58],[ax,spring+rise*Math.sin(a),.58],[bx,spring+rise*Math.sin(b),.58],S.Gold,0xffedbf);
  }
  for(const sign of [-1,1])g.box(x+sign*(r+.105),.94,.56,.21,spring-.94,.51,S.Limestone);
  g.arch(x,spring,.56,r,rise,.21,.52,S.Limestone,0xeee2c5,9);
  g.box(x,.90,.67,2*r+.58,.19,.68,S.Limestone);
  g.box(x,1.06,.67,.085,spring+rise-1.12,.14,S.Limestone);
 }
}
export function cavernPassageGeometry(kind:PassageKind){
 if(kind==='mine')return mineShoring();
 const g=new HouseGeometry<Surface>(undefined,0,0,0,0,1,{tiles,splitAt:Infinity,rows:5});
 const build={cavern:cavernFault,residence:residencePorch,workshop:ventWorkshop,prison:prisonGrating,daylight:daylightWindows};
 build[kind](g);
 return g.data;
}
