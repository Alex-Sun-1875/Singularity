import type {AreaDef,Point} from '../../core/Contracts';
import {dungeonElevation,type DungeonPlan,type StoneSpan} from '../../data/world/PalaceDungeons';
import {UNDERCITY_PASSAGES} from '../../data/world/UndercityPassages';
import {bellSluiceLamp,UNDERGROUND_ACCESS} from '../../data/world/UndergroundAccess';
import {HouseGeometry,type P} from './HouseGeometry';
import {dungeonPavement} from './DungeonPavement';

export const DUNGEON_ATLAS='flat2d/terrain-v1/dungeon-masonry';
export enum Stone {Basalt,Ashlar,Paving,Void,Frieze,Swords,Mirror,Hanging,Embers,Vein,Grate,Medallion,Timber,Fault,Coping,Metal}
type Mason=HouseGeometry<Stone>;
const tiled=[3.9,4.1,3,0,0,0,0,0,0,0,0,0,2.6,3.1,2.3,0];
export const masonry=()=>new HouseGeometry<Stone>(undefined,0,0,0,0,1,{tiles:tiled,splitAt:Infinity,rows:4});
const sanctuaryTints={
 armory:[.145,.143,.130],mirror:[.130,.148,.153],command:[.097,.106,.132],
} as const;
type Lamp=Point&{nx:number;nz:number;height:number;reach:number;integrated?:boolean};
type Blocked=(x:number,z:number)=>boolean;

// One iron oil cup, its wick and both surfaces it illuminates use the same anchor.
function oilLamp(f:Mason,post=false){
 const iron=0x85735a,bronze=0xb69a67;
 if(post){
  f.box(0,-1.48,-.33,.46,.12,.46,Stone.Metal,0x978365);
  f.box(0,-1.36,-.33,.12,1.38,.12,Stone.Metal,iron);
 }else f.box(0,-.3,-.43,.32,.62,.14,Stone.Metal,iron);
 f.box(0,-.17,-.20,.13,.13,.58,Stone.Metal,bronze);
 const section=(angle:number,r:number,y:number,lean=0):P=>[lean+r*Math.cos(angle),y,r*Math.sin(angle)];
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,b=a+Math.PI/3;
  f.quad(section(a,.12,-.18),section(b,.12,-.18),section(b,.24,-.03),section(a,.24,-.03),Stone.Metal,bronze);
  f.quad(section(a,.24,-.03),section(b,.24,-.03),section(b,.24,.035),section(a,.24,.035),Stone.Coping,bronze);
  // A pierced hood and three bent wire stays shelter the oil wick in a draft.
  f.quad(section(a,.255,.51),section(b,.255,.51),section(b,.075,.65),section(a,.075,.65),Stone.Metal,bronze);
  if(i%2===0){
   const lo=section(a,.20,.025),hi=section(a,.225,.51);
   f.beam(lo,hi,.024,.026,Stone.Metal,bronze);
  }
 }
 f.box(0,.646,0,.087,.070,.087,Stone.Metal,bronze);
 flame(f);
}

function flame(f:Mason,scale=1){
 // The hot centre tapers to a narrow honey-coloured tongue. The shaft, iron
 // stays and hood keep the flame legible even against a pale stone surface.
 const levels=[[.023,.048,0],[.10,.081,-.015],[.20,.077,-.021],[.30,.047,0],[.425,.004,.040]];
 const tints=[[194,132,58],[253,224,143],[245,198,109],[222,161,70],[196,126,54]];
 const section=(angle:number,r:number,y:number,lean:number):P=>
  [scale*(lean+r*Math.cos(angle)),scale*y,scale*r*Math.sin(angle)];
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,b=a+Math.PI/3;
  for(let j=0;j<levels.length-1;j++){
   const [y,r,x]=levels[j],[h,rt,xt]=levels[j+1],uv=f.data.uvs.length,c=f.data.colors.length;
   f.quad(section(a,r,y,x),section(b,r,y,x),section(b,rt,h,xt),section(a,rt,h,xt),Stone.Embers);
   // Sample the actual bright wick in the masonry atlas at every level.
   for(let k=0;k<4;k++){
    f.data.uvs[uv+k*2]=147.5/1024;f.data.uvs[uv+k*2+1]=670.5/1024;
    for(let channel=0;channel<3;channel++)f.data.colors[c+k*4+channel]=tints[j+(k>=2?1:0)][channel]/255;
   }
  }
 }
}

function brazier(g:Mason){
 g.box(0,0,0,.85,.18,.78,Stone.Coping,0x99928b);
 g.box(0,.18,0,.56,.57,.52,Stone.Ashlar,0x807e84);
 g.box(0,.72,0,.76,.12,.73,Stone.Coping,0xa3998d);
 const ring=(angle:number,r:number,y:number):P=>[r*Math.cos(angle),y,r*Math.sin(angle)];
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,b=a+Math.PI/4;
  g.quad(ring(a,.22,.81),ring(b,.22,.81),ring(b,.44,1.02),ring(a,.44,1.02),Stone.Metal,0xba9057);
  g.quad(ring(a,.44,1.02),ring(b,.44,1.02),ring(b,.44,1.09),ring(a,.44,1.09),Stone.Coping,0xd0a575);
  g.quad(ring(a,.44,1.09),ring(b,.44,1.09),ring(b,.12,.992),ring(a,.12,.992),Stone.Embers,0xd6a97b);
 }
 flame(g.frame(-.12,1.03,-.03),1.03);flame(g.frame(.12,1.035,.065),1.32);
}

// Light falls away from the wall; solid rock between the wick and a sample
// stops it at door returns and between neighbouring passages.
function lampStrength(lights:Lamp[],x:number,z:number,y:number,blocked?:Blocked){
 let total=0;
 for(const l of lights){
  const dx=x-l.x,dz=z-l.z,dy=y-l.height,d2=dx*dx+dz*dz;
  const q=(d2+dy*dy*.42)/(l.reach*l.reach);
  if(q>=1)continue;
  const facing=(dx*l.nx+dz*l.nz)/Math.max(1,Math.sqrt(d2));
  if(facing<-.65&&d2>1.5)continue;
  if(blocked&&d2>1.6){
   const n=Math.ceil(Math.sqrt(d2)/.72);
   let cut=false;
   for(let i=1;i<n;i++)if(blocked(l.x+dx*i/n,l.z+dz*i/n)){cut=true;break;}
   if(cut)continue;
  }
  const cone=d2<1.5?.82:.52+.48*Math.max(0,facing);
  total+=cone*(1-q)*(1-q)/(1+d2*.08);
 }
 return Math.min(1.12,total);
}
type Wall=DungeonPlan['walls'][number];

function pier(g:Mason,x:number,h:number,stone:Stone){
 g.box(x,0,-.12,.66,.21,.76,Stone.Coping,0xab9f95);
 g.box(x,.21,-.17,.45,h-.47,.57,stone,0xccbeb0);
 g.box(x,h-.26,-.12,.62,.12,.70,Stone.Frieze,0xad9e8d);
 g.box(x,h-.14,-.12,.73,.14,.82,Stone.Coping,0xb7a898);
}

/** The surveyed walking edge is the top of the rock face. The lower courses
 * stay behind it, inside the pit, so the rendered span matches collision. */
function chasmFace(g:Mason,wall:Wall,command:boolean){
 const {x,z,nx,nz,length,drop}=wall,face=g.frame(x,0,z,nx,nz);
 const columns=Math.max(1,Math.ceil(length/1.8));
 const section=(u:number)=>{
  const metre=x+u*nz,zMetre=z-u*nx;
  const rough=Math.sin(metre*.73+zMetre*.48)*.26+Math.cos(metre*.35-zMetre*.82)*.18;
  return [[u,0,0],[u,-.42,-.06],[u,-1.75-rough,-.39-rough*.42],
   [u,-drop*.53,-.84+rough*.53],[u,-drop*.84,-1.30+rough*.75],
   [u,-drop-.08,-1.78]] as P[];
 };
 for(let i=0;i<columns;i++){
  const a=section((i/columns-.5)*length),b=section(((i+1)/columns-.5)*length);
  const tints=command?[0x848897,0x676775,0x60525b,0x523b43,0x37272c]:[0x9f9c98,0x747678,0x505357,0x35393c,0x252728];
  for(let j=0;j<tints.length;j++)
   face.quad(b[j],a[j],a[j+1],b[j+1],j===1||j===3?Stone.Fault:Stone.Basalt,tints[j]);
 }
}

function chasmPylon(g:Mason,x:number,z:number){
 const p=g.frame(x,0,z),width=1.46,trim=0x88878e;
 p.box(0,-6.9,0,2.12,.67,2.04,Stone.Basalt,0x827075);
 p.box(0,-6.23,0,1.83,1.09,1.67,Stone.Ashlar,0x85818a);
 p.box(0,-5.14,0,width,9.24,1.26,Stone.Ashlar,0x858797);
 for(const y of [-4.8,-2.9,-1.25,.3,2.02,3.87]){
  p.box(0,y,0,1.62,.20,1.40,Stone.Coping,trim);
  p.panel(0,y+.20,-.648,.92,Math.min(1.22,4.10-y-.20),Stone.Frieze,0xa09a98);
 }
 // Recessed iron ribs make the load-bearing shaft readable in silhouette.
 for(const side of [-1,1])p.box(side*.62,-4.7,-.648,.14,8.62,.16,Stone.Metal,0x727685);
 p.box(0,4.10,0,1.85,.40,1.61,Stone.Coping,trim);
 p.box(0,4.5,0,1.62,.34,1.48,Stone.Ashlar,0x7f7e83);
}

function pointedGate(g:Mason,r:number,spring:number,rise:number){
 const rim=(side:number,t:number,outer:boolean,z:number):P=>{
  const band=outer?.39:0;
  return [side*(r+band)*Math.cos(t*Math.PI*.5),spring+(rise+band)*(.81*t+.19*t*t),z];
 };
 for(const side of [-1,1])for(let i=0;i<9;i++){
  const a=(i+.016)/9,b=(i+.984)/9,f=.37,k=-.63;
  const n=rim(side,a,false,f),p=rim(side,b,false,f),q=rim(side,b,true,f),m=rim(side,a,true,f);
  g.quad(n,p,q,m,Stone.Coping,i%3===1?0xa4a5ae:0x858895);
  g.quad(rim(side,a,false,k),rim(side,b,false,k),rim(side,b,true,k),rim(side,a,true,k),Stone.Ashlar,0x8c8a91);
  g.quad(n,p,rim(side,b,false,k),rim(side,a,false,k),Stone.Basalt,0x878794);
  g.quad(m,q,rim(side,b,true,k),rim(side,a,true,k),Stone.Coping,0x777a86);
 }
 g.box(0,spring+rise-.28,-.13,.50,.76,1.11,Stone.Frieze,0x9b9698);
}

// The furnace above the gallery opens onto a dressed, sixteen-sided
// shaft. Keep every course on the surveyed rim, even in the oblique view.
function wellRim(g:Mason,plan:DungeonPlan,lights:Lamp[]){
 const rim=plan.contours[1];
 for(const [i,p] of rim.entries()){
  const q=rim[(i+1)%rim.length],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);
  const x=(p.x+q.x)/2,z=(p.z+q.z)/2,nx=-dz/len,nz=dx/len;
  const face=g.frame(x,0,z,nx,nz);
  face.box(0,-.42,0,len+.05,.52,.38,Stone.Ashlar);
  face.floor(0,0,len+.12,.57,.115,Stone.Coping);
  face.floor(0,.35,len+.16,.09,.025,Stone.Metal,0xdcb478);
  face.frame(0,0,-.17,0,-1).panel(0,-1.65,0,len,1.1,Stone.Frieze,0xb2c6d2);
  if(i%4===1){
   oilLamp(face.frame(0,1.48,.24),true);
   lights.push({x,z,nx,nz,height:1.65,reach:6.1});
  }
 }
 for(const [x,z] of [[0,-7.78],[0,13.45],[-11.6,3],[11.6,3]]){
  g.floor(x,z,2.45,2.45,.022,Stone.Medallion,0xe3c68d);
 }
}

function stairTreads(g:Mason,plan:DungeonPlan){
 for(const [foot,landing,rise] of plan.stairs??[]){
  const span=plan.span??{x:0,width:foot<0?6:11.5};
  const count=Math.ceil(rise/.225),stride=(landing-foot)/count,w=span.width-.63;
  for(let i=0;i<count;i++){
   const z0=foot+i*stride,z1=z0+stride,top=dungeonElevation(plan,z1)+.015;
   const h=rise/count;
   const tint=plan.kind==='command'?(i%4===1?0xa4aaba:0x969baa):(i%4===2?0xb2afa8:0xaaa69f);
   g.floor(span.x,(z0+z1)*.5,w,stride,top,Stone.Basalt,tint);
   g.frame(span.x,0,z0).panel(0,top-h,0,w,h,Stone.Ashlar,plan.kind==='command'?0x7a7c88:0x8f8d88);
   g.floor(span.x,z0+.024,w,.042,top+.008,Stone.Coping,plan.kind==='command'?0x8b919f:0xa49f96);
  }
 }
}

function bridgeStonework(g:Mason,span:StoneSpan,heavy:boolean){
 const {x,z,width,length}=span,half=width/2;
 const deck=g.frame(x,0,z);
 for(const side of [-1,1]){
  const edge=side*(half-.16),stone=heavy?0x8b8a86:0x7c7c79;
  deck.box(edge,-.72,0,.35,.72,length,Stone.Ashlar,stone);
  deck.box(edge,.018,0,.29,.09,length,Stone.Coping,0x8a8982);
  const sideFace=g.frame(x+edge,0,z,side,0),sections=heavy?4:3,part=length/sections;
  for(let i=0;i<sections;i++){
   const along=(i+.5-sections/2)*part;
   sideFace.arch(along,-2.80,0,part*.37,2.04,.30,.49,Stone.Coping,0x777775,13);
   sideFace.box(along-part*.47,-4.52,0,.52,3.97,.73,Stone.Ashlar,0x62636a);
  }
  for(const end of [-1,1]){
   deck.box(edge,-.02,end*(length*.5-.21),.43,.65,.51,Stone.Basalt,0x858581);
   deck.box(edge,.62,end*(length*.5-.21),.51,.12,.59,Stone.Coping,0x9d9990);
  }
 }
}

function nearBridge(span:StoneSpan|undefined,x:number,z:number){
 if(!span)return 0;
 const across=Math.abs(x-span.x)/(span.width*.74);
 const along=Math.abs(z-span.z)/(span.length*.64);
 return Math.max(0,1-across*across)*Math.max(0,1-along*along);
}

function sanctuaryLight(plan:DungeonPlan,x:number,z:number,y:number){
 const {relic}=plan,dx=x-relic.x,dz=z-relic.z;
 const q=dx*dx/62+dz*dz/86+Math.max(0,y-5)**2/20;
 return Math.max(0,1-q)**2;
}

function wallFace(g:Mason,plan:DungeonPlan,wall:Wall,lamps:Lamp[]){
 const {x,z,nx,nz,length}=wall,w=g.frame(x,0,z,nx,nz);
 const {kind}=plan,raised=z>plan.relic.z+3&&Math.abs(x-plan.relic.x)<10;
 // The south and east foreground walls are shown in section. The tall sides
 // retain their arches and reliefs while the viewer can see into narrow rooms.
 const high=nx+nz>0,h=high?(kind==='command'?3.92:3.58):raised?4.85:1.02;
 const n=Math.max(1,Math.ceil(length/4.6)),span=length/n;
 w.box(0,-.16,-.54,length,h+.16,1.08,Stone.Ashlar,high?0xc2b8a6:0x938d80);
 w.box(0,0,-.06,length,.33,.23,Stone.Basalt,0xa0998b);
 w.box(0,h-.22,-.52,length,.20,1.18,high?Stone.Frieze:Stone.Basalt,high?0xb7ad9c:0x858074);
 w.box(0,h-.02,-.54,length,.11,1.22,Stone.Coping,high?0xad9e96:0x817d73);
 // A taper of fractured bedding runs from the cap into the dark cut rock.
 for(let i=0;i<n;i++){
  const l=-length/2+i*span,r=l+span,crest=(t:number)=>h+.26+.17*Math.sin((x+z+t)*.8);
  const a:P=[l,h,-1.04],b:P=[r,h,-1.04],c:P=[r,crest(r),-1.52],d:P=[l,crest(l),-1.52];
  w.quad(a,b,c,d,Stone.Basalt,0x716e63);
  w.quad(d,c,[r,-.23,-1.64],[l,-.23,-1.64],Stone.Void,0x454138);
 }
 if(!high&&!raised)return;
 const bays=Math.max(1,Math.floor(length/5.5)),bw=length/bays;
 for(let i=0;i<bays;i++){
  const cx=-length/2+(i+.5)*bw;
  if(bw<1.75)continue;
  if(raised&&bw>2.65){
   w.arch(cx,2.87,.06,Math.min(.97,bw*.27),1.03,.18,.27,Stone.Coping,0xb3aba3);
   w.panel(cx,.63,.015,Math.min(bw*.5,1.73),2.4,
    kind==='command'?Stone.Hanging:kind==='armory'?Stone.Swords:Stone.Mirror,0xb2aaa4);
   continue;
  }
  const px=x+cx*nz+nx*.49,pz=z-cx*nx+nz*.49;
  if(lamps.every(l=>Math.hypot(l.x-px,l.z-pz)>10.5)){
   lamps.push({x:px,z:pz,nx,nz,height:1.65,reach:6.8});
   oilLamp(w.frame(cx,1.48,.49));
  }else if(bw<4.1)continue;
  else if(kind==='armory'){
   w.panel(cx,.37,.02,1.62,2.65,Stone.Swords,0xc5b5a8);
   w.arch(cx,2.22,.015,.96,.67,.19,.27,Stone.Coping,0xb5a895,9);
  }else if(kind==='mirror'){
   w.panel(cx,.67,.03,1.78,1.96,Stone.Mirror,0xbcb8a8);
   for(const side of [-1,1])w.beam([cx+side*1.18,.35,.08],[cx+side*.86,2.97,.08],.19,.24,Stone.Coping,0xb5ac9f);
  }else{
   w.box(cx,3.17,.16,2.17,.10,.15,Stone.Metal,0xb2a083);
   w.panel(cx,.54,.15,1.83,2.62,Stone.Hanging,0xb39f9c);
  }
  if(i!==0||length>=9)pier(w,cx-bw*.46,h,kind==='command'?Stone.Basalt:Stone.Ashlar);
 }
}

// Preserve the source UVs and the plane of the blocks while sampling nearer
// the flame. A four-metre ashlar face otherwise receives only its corner light.
function refineLitFaces(g:Mason,lights:Lamp[]){
 const {positions,uvs,colors,indices}=g.data,initial=indices.length;
 for(let t=0;t<initial;t+=6){
  const a=indices[t],b=indices[t+1],c=indices[t+2],d=indices[t+5];
  const dx=positions[b*3]-positions[a*3],dy=positions[b*3+1]-positions[a*3+1],dz=positions[b*3+2]-positions[a*3+2];
  const ex=positions[d*3]-positions[a*3],ey=positions[d*3+1]-positions[a*3+1],ez=positions[d*3+2]-positions[a*3+2];
  const width=Math.hypot(dx,dy,dz),height=Math.hypot(ex,ey,ez);
  if(Math.max(width,height)>14||Math.max(width,height)<1.2)continue;
  const x=positions[a*3]+(dx+ex)*.5,y=positions[a*3+1]+(dy+ey)*.5,z=positions[a*3+2]+(dz+ez)*.5;
  if(!lights.some(l=>Math.abs(l.height-y)<3.3&&Math.hypot(l.x-x,l.z-z)<3.7))continue;
  const cols=Math.max(1,Math.ceil(width/.83)),rows=Math.max(1,Math.ceil(height/.83)),grid:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   if(j===0&&(i===0||i===cols)){grid.push(i===0?a:b);continue;}
   if(j===rows&&(i===0||i===cols)){grid.push(i===0?d:c);continue;}
   grid.push(positions.length/3);
   const u=i/cols,v=j/rows,ab=(1-u)*(1-v),bb=u*(1-v),cb=u*v,db=(1-u)*v;
   const append=(array:number[],size:number)=>{
    for(let k=0;k<size;k++)array.push(ab*array[a*size+k]+bb*array[b*size+k]+cb*array[c*size+k]+db*array[d*size+k]);
   };
   append(positions,3);append(uvs,2);append(colors,4);
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const n=j*(cols+1)+i,l=grid[n],r=grid[n+1],lo=grid[n+cols+1],hi=grid[n+cols+2];
   if(i===0&&j===0){indices[t]=l;indices[t+1]=r;indices[t+2]=hi;indices[t+3]=l;indices[t+4]=hi;indices[t+5]=lo;}
   else indices.push(l,r,hi,l,hi,lo);
  }
 }
}

function litGeometry(g:Mason,lights:Lamp[],blocked?:Blocked,plan?:DungeonPlan){
 refineLitFaces(g,lights);
 const {positions,colors,uvs}=g.data;
 for(let i=0,j=0,k=0;i<positions.length;i+=3,j+=4,k+=2){
  if(plan&&i<12)continue; // The distant backing beyond the excavated walls stays dark.
  if(Math.abs(uvs[k]-147.5/1024)<.00001&&Math.abs(uvs[k+1]-670.5/1024)<.00001)continue;
  const x=positions[i],y=positions[i+1],z=positions[i+2];
  const height=y-(plan?dungeonElevation(plan,z):0);
  const warm=lampStrength(lights,x,z,height,blocked);
  const crest=Math.max(.50,1+height*.063);
  const key=plan&&height>-.8?sanctuaryLight(plan,x,z,height)*.24:0;
  const fill=plan?.kind==='armory'&&height>=-.12?.063*Math.min(1,(height+.12)*3):0;
  const shade=(.925+.032*Math.sin(x*.41+z*.32)+.026*Math.cos(z*.61-x*.15))*crest+key+fill;
  const command=plan?.kind==='command';
  const red=plan?.stairs&&plan.id!=='U1-08-D'?Math.min(1,Math.max(0,-height*.255))*(command?1:.50):0;
  colors[j]*=Math.min(1.23,shade*(command?.87:1.06)+.40*warm+red*.56);
  colors[j+1]*=Math.min(1.19,shade*(command?.92:1.06)+.26*warm+red*.08);
  colors[j+2]*=Math.min(1.15,shade*(command?1.09:1.04)+.105*warm+red*.012);
  if(plan?.id==='U1-08-D'&&height<0){
   const glow=Math.min(1,-height*.32);
   colors[j+1]+=glow*.17;colors[j+2]+=glow*.26;
  }
  if(red>0){
   colors[j]+=red*(command?.22:.086);
   colors[j+1]*=1-red*.36;
   colors[j+2]*=1-red*.36;
  }
 }
}

export function dungeonGeometry(plan:DungeonPlan){
 const g=masonry(),lights:Lamp[]=[];
 // The black rock beneath the walkable islands also fills the edge of the
 // widest camera frame. This surface never replaces the playable floor.
 const bottom=Math.max(...Object.values(plan.chasms));
 g.floor(0,0,plan.width+100,plan.depth+100,-bottom-1.2,Stone.Void,0x2f2d29);
 for(const wall of plan.walls){
  if(wall.drop){chasmFace(g,wall,plan.kind==='command');continue;}
  wallFace(g,plan,wall,lights);
  const edge=g.frame(wall.x,0,wall.z,wall.nx,wall.nz);
  edge.floor(0,.31,wall.length,.58,.012,Stone.Basalt,0x9b9397);
  edge.floor(0,.63,wall.length,.10,.018,Stone.Coping,0xafa194);
 }
 if(plan.id==='U1-08-D')wellRim(g,plan,lights);
 if(plan.span)bridgeStonework(g,plan.span,plan.kind==='command');
 if(plan.kind==='command')for(const [x,z] of [[-1.4,-2],[11.19,-3.6],[-3.3,5.7],[11.0,5.1]])chasmPylon(g,x,z);
 for(const [i,door] of plan.arches.entries()){
  const arch=g.frame(door.x,0,door.z,door.nx,door.nz),r=door.width/2;
  const hall=i===plan.arches.length-1,spring=plan.kind==='command'?(hall?3.85:3.15):hall?3.15:2.44;
  for(const side of [-1,1])pier(arch,side*(r+.28),spring,Stone.Ashlar);
  if(plan.kind==='command')pointedGate(arch,r+.28,spring,hall?2.85:2.45);
  else if(hall){
   // A deeper threshold hides the far floor on approach while framing the relic.
   arch.arch(0,spring,-.16,r+.28,2.0,.42,.91,Stone.Coping,0xcdc8bd,17);
   arch.arch(0,spring,-.20,r+.65,2.43,.23,1.20,Stone.Ashlar,0x96918a,17);
   for(const side of [-1,1]){
    const x=side*(r+.30);
    arch.box(x,0,-.16,.85,.28,1.19,Stone.Basalt,0x8d8d88);
    arch.box(x,1.35,-.32,.34,2.07,.58,Stone.Metal,0x898984);
   }
  }else{
   arch.arch(0,2.44,-.16,r+.28,plan.kind==='mirror'?1.65:1.24,.32,.56,Stone.Coping,0xdac8af,15);
   if(plan.kind==='mirror')arch.arch(0,2.44,-.17,r+.62,2.02,.085,.64,Stone.Metal,0xc0b8a4,15);
  }
  arch.floor(0,.06,door.width,.63,.027,Stone.Coping,0xc3afa1);
 }
 if(plan.span){
  const {x,z,length,width}=plan.span,end=z+length/2+1.10;
  // One lamp on the arrival bank reads from the opposite end of the bridge.
  const standX=x+width*.36;
  lights.push({x:standX,z:end,nx:0,nz:-1,height:1.65,reach:7.7});
  if(plan.kind==='command')brazier(g.frame(standX,0,end,0,-1));
  else oilLamp(g.frame(standX,1.48,end,0,-1),true);
  if(plan.kind==='command')for(const side of [-1,1]){
   const lampX=x+width*.34*side,lampZ=z-length/2-.72;
   lights.push({x:lampX,z:lampZ,nx:0,nz:1,height:1.25,reach:7.5});
   brazier(g.frame(lampX,0,lampZ));
  }
 }
 const {x:relicX,z:relicZ}=plan.relic;
 for(const side of [-1,1]){
  const x=relicX+side*2.65,z=relicZ+.32;
  lights.push({x,z,nx:-side,nz:0,height:1.65,reach:7.2});
  oilLamp(g.frame(x,1.48,z,-side,0),true);
 }
 const blocked:Blocked=(x,z)=>plan.grid[Math.floor((plan.depth/2-z)/plan.cell)]?.[Math.floor((x+plan.width/2)/plan.cell)]!=='.';
 const floorLight=(x:number,z:number):[number,number,number]=>{
  const shade=.89+.045*Math.sin(x*.43+z*.29)+.035*Math.cos(z*.64-x*.20);
  const key=Math.max(sanctuaryLight(plan,x,z,0),nearBridge(plan.span,x,z)*.55);
  return [shade,lampStrength(lights,x,z,0,blocked),key];
 };
 const floor=dungeonPavement(plan,floorLight,(a,b,c,d,silver)=>
  g.quad(a,b,c,d,silver?Stone.Coping:Stone.Frieze,silver?0xb6ac99:0xae9168));
 // The first quad is the absolute bottom under the whole cutaway. Everything
 // built on the rim moves up with the sampled grade; separate treads cap it.
 for(let i=12;i<g.data.positions.length;i+=3)g.data.positions[i+1]+=dungeonElevation(plan,g.data.positions[i+2]);
 stairTreads(g,plan);
 litGeometry(g,lights,blocked,plan);
 return {masonry:g.data,floor,sanctuaryTint:sanctuaryTints[plan.kind],lampAt:(x:number,y:number,z:number)=>lampStrength(lights,x,z,y,blocked)};
}

export const isEarlyCavern=(id:string)=>id==='S17'||/^U1-0[1-5]$/.test(id);

export const usesCavernLamps=(id:string)=>id==='S17'||/^U[12]-\d{2}$/.test(id);

function passageLamps(area:AreaDef):Lamp[]{
 const lamps:Lamp[]=[];
 const add=(x:number,z:number,nx:number,nz:number,reach=6.8)=>{
  if(lamps.every(l=>Math.hypot(l.x-x,l.z-z)>6))lamps.push({x,z,nx,nz,height:1.65,reach});
 };
 for(const wall of UNDERCITY_PASSAGES[area.id]??[]){
  const angle=wall.yaw*Math.PI/180,nx=Math.round(Math.sin(angle)),nz=Math.round(Math.cos(angle));
  const side=(wall.kind==='residence'?-2.6:2.65)*wall.scale,face=1.52*wall.scale+.28;
  add(wall.x+nx*face+nz*side,wall.z+nz*face-nx*side,nx,nz);
 }
 for(const exit of area.exits){
  const site=UNDERGROUND_ACCESS[exit.id];
  if(site?.art==='bell-sluice'){
   for(const side of [-1,1])lamps.push({x:exit.x+side*bellSluiceLamp.x,z:exit.z+bellSluiceLamp.z,
    nx:0,nz:1,height:bellSluiceLamp.height,reach:3.7,integrated:true});
  }else if(site?.kind==='cellar-stair'||site?.kind==='mine-ladder'){
   const nz=site.yaw===180?-1:1;
   add(exit.x+1.72*nz,exit.z+.79*nz,0,nz);
  }
 }
 if(area.id==='S17'){
  for(const pier of area.obstacles.filter(o=>o.kind==='cave-pier'))add(pier.x,pier.z+pier.depth*.46+.3,0,1);
 }else{
  // A surveyor's stand follows the passage side of each inhabited workroom.
  for(const room of area.buildings){
   const nx=room.x>=0?-1:1;
   add(room.x+nx*(room.width*.5+.30),room.z+room.depth*.31,nx,0,6.4);
  }
 }
 return lamps;
}

function passageBlockers(area:AreaDef):Blocked{
 const solids=[...area.obstacles,...area.buildings].filter(o=>o.height>=2.2);
 return (x,z)=>solids.some(o=>Math.abs(x-o.x)<o.width/2-.22&&Math.abs(z-o.z)<o.depth/2-.22);
}

export function cavernLight(area:AreaDef){
 const lamps=passageLamps(area),blocked=passageBlockers(area),rgb=[0,0,0];
 const firstLayer=area.id==='S17'||area.id.startsWith('U1-');
 return (x:number,z:number,y=0)=>{
  const warm=lampStrength(lamps,x,z,y,blocked);
  // Upper ribs and lintels catch more reflected light than the foot of a wall.
  const lift=firstLayer?Math.min(.11,Math.max(0,y-.18)*.048):0;
  const shade=.81+lift+.037*Math.sin(x*.20+z*.12)+.030*Math.cos(z*.24-x*.14);
  rgb[0]=shade+.41*warm;rgb[1]=shade*.992+.28*warm;rgb[2]=shade*.979+.115*warm;
  return rgb;
 };
}
function addPassageLamps(g:Mason,area:AreaDef,height:(p:Point)=>number){
 for(const l of passageLamps(area))if(!l.integrated)oilLamp(g.frame(l.x,height(l)+l.height-.17,l.z,l.nx,l.nz),true);
}

export function cavernLampStands(area:AreaDef,height:(p:Point)=>number){
 const g=masonry();addPassageLamps(g,area,height);return g.data;
}

/** Actual survey stone and the ends of the cave share a single volume.
 * Rock feet are on the solid side, arches leave clear headroom above exits. */
export function cavernShell(area:AreaDef,height:(p:Point)=>number,banks?:{distance:(x:number,z:number)=>number}){
 const g=masonry(),hx=area.width/2,hz=area.depth/2;
 const grain=(x:number,z:number)=>.52*Math.sin(x*.21+z*.13)+.31*Math.cos(z*.29-x*.12)+.17*Math.sin(x*.91-z*.37);
 const ridge=(x:number,z:number)=>3.9+1.1*grain(x,z);
 const base=(x:number,z:number)=>height({x,z});
 const stoneEdge=(ax:number,az:number,bx:number,bz:number,nx:number,nz:number,depth:number)=>{
  const section=(x:number,z:number):P[]=>{
   const h=base(x,z),top=ridge(x,z),weather=grain(x+4,z-3);
   const at=(inset:number,y:number):P=>[x-nx*inset,h+y,z-nz*inset];
   return [at(.08,-.24),at(.20,.80+weather*.27),at(.52,1.87+weather*.45),at(.31,2.20+weather*.45),at(.82,top),at(depth,top+.54+weather*.4)];
  };
  const a=section(ax,az),b=section(bx,bz);
  for(let row=0;row<5;row++)g.quad(a[row],b[row],b[row+1],a[row+1],row===2?Stone.Fault:Stone.Basalt,
   [0x989796,0xb1b0ab,0x797976,0xc2c0b9,0x898985][row]);
 };
 if(area.id==='S17'){
  // The cliff's two natural ribs meet registered rock piers on the hunting
  // track and at the door to the echo caves. The clearances are overhead.
  const gate=area.buildings.find(b=>b.name==='洞口石门框')!;
  const piers=area.obstacles.filter(o=>o.kind==='cave-pier');
  for(const p of [...piers,gate]){
   const y=base(p.x,p.z),levels=[0,.26,.40,.68,.83,1],widths=[1,.91,.73,.88,.7,.49],count=10;
   const vertex=(side:number,level:number):P=>{
    const a=(side%count)*Math.PI*2/count,v=levels[level],granite=1+.094*Math.sin(3*a+level*.5+p.x);
    return [p.x+Math.cos(a)*p.width*.45*widths[level]*granite,y+p.height*v+(level>0?.32*Math.sin(p.z+a*2+level):0),
     p.z+Math.sin(a)*p.depth*.44*widths[level]*granite+v*.32];
   };
   for(let i=0;i<count;i++){
    for(let j=0;j<levels.length-1;j++)
     g.quad(vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1),j===2?Stone.Fault:Stone.Basalt,j===1?0x9a9385:0xb7ad9c);
    const top:P=[p.x,y+p.height+.48,p.z+.36];g.quad(vertex(i,5),vertex(i+1,5),top,top,Stone.Void,0xa39a89);
   }
  }
  const lintel=(a:Point,b:Point,y0:number,y1:number,width:number)=>{
   const length=Math.hypot(b.x-a.x,b.z-a.z),nx=-(b.z-a.z)/length,nz=(b.x-a.x)/length;
   const vertex=(i:number,edge:number,top:boolean):P=>{
    const t=i/10,arch=Math.sin(t*Math.PI),variation=.32*Math.cos(i*.91+.9*edge),dx=width*(.81+.14*Math.sin(i+edge))*edge;
    const y=y0+(y1-y0)*t+2.3*arch+variation+(top?1.18:0);
    return [a.x+(b.x-a.x)*t+nx*dx,y,a.z+(b.z-a.z)*t+nz*dx];
   };
   for(let i=0;i<10;i++){
    for(const side of [-1,1])g.quad(vertex(i,side,false),vertex(i+1,side,false),vertex(i+1,side,true),vertex(i,side,true),Stone.Basalt,0xaaa392);
    g.quad(vertex(i,-1,false),vertex(i+1,-1,false),vertex(i+1,1,false),vertex(i,1,false),Stone.Fault,0x868074);
    g.quad(vertex(i,1,true),vertex(i+1,1,true),vertex(i+1,-1,true),vertex(i,-1,true),Stone.Basalt,0x9b9282);
   }
  };
  if(piers.length===3){
   lintel(piers[0],piers[1],base(piers[0].x,piers[0].z)+4.65,base(piers[1].x,piers[1].z)+4.97,1.24);
   lintel(piers[2],gate,base(piers[2].x,piers[2].z)+4.21,base(gate.x,gate.z)+5.7,1.64);
  }
 }
 if(banks){
  for(let z=-hz+1;z<hz;z+=2)for(let x=-hx+1;x<hx;x+=2){
   if(banks.distance(x,z)<=0)continue;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(banks.distance(x+dx*2,z+dz*2)>0)continue;
    const ex=x+dx,ez=z+dz;
    stoneEdge(ex-dz,ez+dx,ex+dz,ez-dx,dx,dz,1.48);
   }
  }
 }
 // The old worked face now carries the spring of the vault. Where another
 // registered rock bank is close enough the rib reaches it; in an open
 // chamber the surviving corbel breaks off above the passage.
 const solids=area.obstacles.filter(o=>o.height>=3);
 for(const wall of UNDERCITY_PASSAGES[area.id]??[]){
  const a=wall.yaw*Math.PI/180,nx=Math.round(Math.sin(a)),nz=Math.round(Math.cos(a));
  const scale=wall.scale;
  const root=g.frame(wall.x,base(wall.x,wall.z),wall.z,nx,nz);
  const coords=(x:number,z:number)=>({x:wall.x+x*nz+z*nx,z:wall.z-x*nx+z*nz});
  for(const sign of [-1,1]){
   const x=sign*2.5*scale;
   const high=4.15*scale;
   root.beam([x,high-.5,0],[x,high+.88,.67],.44,.7,Stone.Basalt,0xaaa18e);
   let landing=0;
   for(let away=4.5;away<=16;away+=.55){
    const p=coords(x,away);
    if(Math.abs(p.x)>hx+.45||Math.abs(p.z)>hz+.45||(banks?.distance(p.x,p.z)??-1)>.60||
     solids.some(o=>Math.abs(p.x-o.x)<o.width/2-.4&&Math.abs(p.z-o.z)<o.depth/2-.4)){
     landing=away;break;
    }
   }
   if(landing<5.3){
    root.beam([x,high+.7,.52],[x,high+1.04,2.45*scale],.47,.54,Stone.Basalt,0xa59c8b);
    continue;
   }
   const span=(landing-.7)/2;
   const vault=root.frame(x,0,.7+span,1,0);
   vault.arch(0,Math.max(3.3,high-.1),0,span,Math.min(2.8,span*.44),.64,wall.kind==='mine'?.93:1.54,
    wall.kind==='mine'?Stone.Timber:Stone.Ashlar,0xafa692,13);
  }
  for(let i=0;i<4;i++){
   const l=(-4+2*i)*scale,r=l+2*scale;
   const edge=(u:number,v:number):P=>[u,(4.88+.28*Math.cos(u*.72)+v*.38)*scale,(-.7-v*2.9)*scale];
   root.quad(edge(l,0),edge(r,0),edge(r,1),edge(l,1),Stone.Basalt,0x918773);
   root.quad(edge(r,1),edge(l,1),[l,edge(l,1)[1]-.72,-3.6*scale],[r,edge(r,1)[1]-.72,-3.6*scale],Stone.Basalt,0x7f786b);
  }
 }
 // The cellar and ladder go into the rock bank, with an irregular roof
 // between the constructed landing and the shaft cut through the boundary.
 for(const exit of area.exits){
  const site=UNDERGROUND_ACCESS[exit.id];if(!site||site.art||!['cellar-stair','mine-ladder'].includes(site.kind))continue;
  const nz=site.yaw===180?-1:1,f=g.frame(exit.x,base(exit.x,exit.z),exit.z,0,nz);
  const depth=Math.max(3,hz+exit.z*nz),ladder=site.kind==='mine-ladder';
  const ring=(row:number,k:number,outer:boolean):P=>{
   const a=k*Math.PI/14,t=row/3,rough=.13*Math.sin(k*1.31+row*.67);
   const thickness=outer?.68+.19*Math.sin(3*a+.4):0;
   const w=(ladder?2.05:1.91)+1.92*t+thickness;
   return [Math.cos(a)*w,(ladder?3.87:2.04)+Math.sin(a)*((ladder?1.08:1.43)+.5*t+thickness)+rough,
    .55-t*(depth+2.45)];
  };
  for(let k=0;k<14;k++){
   f.quad(ring(0,k,false),ring(0,k+1,false),ring(0,k+1,true),ring(0,k,true),Stone.Fault,0xa49b88);
   for(let j=0;j<3;j++)for(const outer of [false,true])
    f.quad(ring(j,k,outer),ring(j,k+1,outer),ring(j+1,k+1,outer),ring(j+1,k,outer),Stone.Basalt,outer?0xa79e8c:0x7e796c);
  }
 }
 // A tunnel disappears into the cut at the actual map edge; both feet stand
 // beyond the walking boundary, so crossing its mouth uses the existing exit.
 for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const cx=-nx*hx,cz=-nz*hz,span=nx?area.depth:area.width;
  const edgeExits=area.exits.filter(e=>Math.abs((e.x-cx)*nx+(e.z-cz)*nz)<11);
  const alongEdge=(e:Point)=>(e.x-cx)*nz-(e.z-cz)*nx;
  const openings=edgeExits.map(alongEdge).sort((a,b)=>a-b);
  const merged:number[]=[];for(const at of openings)if(!merged.length||at-merged[merged.length-1]>7)merged.push(at);
  const point=(t:number)=>({x:cx+t*nz,z:cz-t*nx});
  const edges=[-span/2,...merged.flatMap(t=>[Math.max(-span/2,t-3.85),Math.min(span/2,t+3.85)]),span/2];
  for(let j=0;j+1<edges.length;j+=2){
   const lo=edges[j],hi=edges[j+1],steps=Math.ceil((hi-lo)/4);
   for(let i=0;i<steps;i++){
    const a=point(lo+(hi-lo)*i/steps),b=point(lo+(hi-lo)*(i+1)/steps);
    stoneEdge(a.x,a.z,b.x,b.z,nx,nz,4.1);
   }
  }
  for(const t of merged){
   if(edgeExits.some(e=>UNDERGROUND_ACCESS[e.id]?.art==='bell-sluice'&&Math.abs(alongEdge(e)-t)<.01))continue;
   const p=point(t),f=g.frame(p.x,base(p.x,p.z),p.z,nx,nz);
   for(const d of [-1.0,-4.1]){
    for(const side of [-1,1]){
     f.box(side*3.78,0,d,1.05,2.45,1.25,Stone.Basalt,0x989181);
     f.box(side*3.78,2.33,d,1.26,.27,1.43,Stone.Coping,0x9f9391);
    }
    f.arch(0,2.55,d,3.76,1.83,.58,1.15,area.id==='U1-02'?Stone.Basalt:Stone.Ashlar,0xb1a6a4,17);
   }
   f.panel(0,-.18,-5.1,8.16,5.75,Stone.Void,0x2c2924);
   const cuts=[-1,-2.6,-4.2];
   for(let i=0;i<cuts.length-1;i++)for(let k=0;k<12;k++){
    const at=(step:number,d:number):P=>{const a=step*Math.PI/12;return [3.70*Math.cos(a),2.56+1.85*Math.sin(a),d];};
    f.quad(at(k,cuts[i]),at(k+1,cuts[i]),at(k+1,cuts[i+1]),at(k,cuts[i+1]),Stone.Basalt,0x797569);
   }
  }
 }
 const lights=passageLamps(area).map(l=>({...l,height:l.height+height(l)}));
 litGeometry(g,lights,passageBlockers(area));
 addPassageLamps(g,area,height);
 return g.data;
}
