import type {AreaDef} from '../../core/Contracts';
import type {StreetHouse} from '../../data/world/StonebridgeTown';
import {houseFabric} from '../../data/world/StonebridgeInteriors';
import {doorOpening} from './TownDoorLeaves';
import {HouseGeometry,Finish as F,type P} from './HouseGeometry';

export const HOUSE_ATLAS='flat2d/terrain-v1/stonebridge-house-kit';
type Style={eaves:number;rise:number;roof:F;wall:F;wood:number;plaster:number;accent:number;hip:boolean};
const styles:Record<string,Style>={
 'S01-T2':{eaves:4.78,rise:2.9,roof:F.Slate,wall:F.Plaster,wood:0x957762,plaster:0xf5e8ce,accent:0xccb184,hip:true},
 'S01-T3':{eaves:3.62,rise:2.08,roof:F.Slate,wall:F.Stone,wood:0x968271,plaster:0xc3b6a7,accent:0xa28d73,hip:false},
 'S01-T4':{eaves:4.4,rise:3,roof:F.Clay,wall:F.Oak,wood:0x978370,plaster:0xcdb197,accent:0xb59872,hip:false},
 'S01-T5':{eaves:4.15,rise:1.75,roof:F.Slate,wall:F.Stone,wood:0x877766,plaster:0xd2c8b6,accent:0xb5a58b,hip:true},
 'S01-T6':{eaves:3.48,rise:2.1,roof:F.Clay,wall:F.Plaster,wood:0xb29776,plaster:0xffedd2,accent:0xc8b593,hip:true},
};
const doors={panel:F.PanelDoor,shell:F.ShellDoor,strapped:F.IronDoor};
const brass=0xb99a61,iron=0x514d47;

function lantern(g:HouseGeometry,x:number,y:number,z:number){
 g.box(x,y+.64,z-.12,.09,.1,.40,F.Solid,iron);
 g.box(x,y+.48,z,.045,.18,.045,F.Solid,iron);
 g.box(x,y+.06,z,.22,.35,.21,F.Solid,0xffca77);
 for(const row of [0,.38])g.box(x,y+row,z,.29,.075,.27,F.Solid,iron);
 for(const s of [-1,1])g.box(x+s*.105,y+.07,z+.108,.029,.31,.035,F.Solid,brass);
}

function entryWall(g:HouseGeometry,style:Style,top:number){
 // These wall returns carry the jambs when the street shell cuts away.
 for(const sign of [-1,1]){
  const x=sign*2.01;
  g.box(x,0,0,1.18,.62,.29,F.Stone,0xc8b89d);
  // Leave the lintel and corner posts 2 cm proud of the wall to avoid coplanar top faces.
  g.box(x,.62,0,1.18,top-.02-.62,.25,style.wall,style.plaster);
  for(const face of [-1,1]){
   g.box(sign*2.58,.60,face*.12,.15,top-.60,.08,style.wall===F.Stone?F.Stone:F.Oak,style.accent);
   g.box(x,top-.17,face*.12,1.16,.12,.071,style.wall===F.Stone?F.Stone:F.Oak,style.accent);
  }
 }

}

function portal(g:HouseGeometry,room:AreaDef,main:boolean,head:number,closed:boolean){
 const style=styles[room.id],stone=houseFabric[room.id].entry==='stone',f=stone?F.Stone:F.Oak;
 if(closed){
  const face=doors[houseFabric[room.id].leaf];
  for(const s of [-1,1])g.panel(s*.607,.19,-.005,1.205,head-.20,face,0xffffff,s>0);
  g.box(0,.01,.44,3.18,.14,1.12,F.Stone);
 }
 const trim=stone?0xe9d8b9:style.accent;
 for(const side of [-1,1]){
  const x=side*1.43;
  g.box(x,.13,.005,.48,.32,.51,F.Stone,0xd4c3a8);
  g.box(x,.45,.01,.32,head-.45,.34,f,stone?0xcdbda4:style.wood);
  for(const zv of [-.195,.195]){
   g.box(x-side*.106,.47,zv,.055,head-.5,.075,f,trim);
   g.box(x+side*.10,.47,zv,.052,head-.5,.065,f,trim);
  }
  g.box(x,head-.145,0,.42,.13,.47,f,trim);
 }
 // Keep the lintel inside the jambs. Its narrow bead reads edge-on at the
 // walking camera angle without covering the meeting stiles of the doors.
 const lintelHeight=main?.16:.14;
 g.box(0,head,0,3.18,lintelHeight,.29,f,stone?0xc9b79e:style.wood);
 for(const face of [-1,1])g.box(0,head+.032,face*.15,2.93,.038,.030,f,trim);
 if(main){
  if(!closed)entryWall(g,style,head+lintelHeight);
  lantern(g,1.79,1.77,.19);
 }
}

function windowBay(g:HouseGeometry,x:number,y:number,z:number,w:number,h:number,stone:boolean){
 const f=stone?F.Stone:F.Oak;
 g.box(x,y,z,w+.22,h+.22,.20,f,stone?0xd7c7b0:0xa98c6e);
 g.panel(x,y+.11,z+.107,w,h,F.Glass);
 g.box(x,y-.035,z+.025,w+.39,.10,.37,f,0xc3ae8e);
}

function roof(g:HouseGeometry,width:number,depth:number,eaves:number,rise:number,f:F,hip:boolean,timber:number){
 const x=width/2,z=depth/2,ridge=Math.max(.28,z-(hip?Math.min(x*.84,z*.78):0)),top=eaves+rise;
 for(const s of [-1,1]){
  const a:P=[s*x,eaves,z],b:P=[s*x,eaves,-z],c:P=[0,top,-ridge],d:P=[0,top,ridge];
  g.quad(a,b,c,d,f,s>0?0xf9ebd8:0xc9c8c5);
  g.box(s*x,eaves-.13,0,.16,.19,depth,F.Oak,timber);
  if(hip)g.quad([-x,eaves,s*z],[x,eaves,s*z],[0,top,s*ridge],[0,top,s*ridge],f,s>0?0xe1d2b9:0xbcbcb9);
  else{
   g.quad([-x,eaves,s*z],[x,eaves,s*z],[0,top,s*z],[0,top,s*z],F.Plaster,0xe2ceb2);
   g.box(0,eaves-.065,s*z,width,.18,.18,F.Oak,timber);
   g.box(0,eaves,s*z,.17,rise,.24,F.Oak,timber);
   for(const t of [-1,1]){
    g.beam([t*x,eaves,s*z],[0,top,s*z],.15,.24,F.Oak,timber);
    g.beam([0,eaves+.13,s*z],[t*x*.53,eaves+rise*.46,s*z],.12,.18,F.Oak,timber);
   }
  }
 }
 g.box(0,top-.045,0,.18,.14,2*ridge+.1,f,0xbbad99);
}
function streetCanopy(wall:HouseGeometry,upper:HouseGeometry,head:number,style:Style){
 const half=2.17,front=1.38,backY=head+.82,frontY=head+.34;
 upper.quad([-half,frontY,front],[half,frontY,front],[half,backY,.02],[-half,backY,.02],style.roof,0xe4ded4);
 upper.box(0,frontY-.12,front,half*2+.08,.16,.12,F.Oak,style.wood);
 for(const side of [-1,1]){
  const x=side*(half-.24);
  // Brackets sit outside the jambs, leaving the threshold clear.
  wall.frame(x,0,0,-1,0).beam([.12,head-.21,0],[1.34,frontY-.07,0],.13,.15,F.Oak,style.wood);
 }
}
function chimney(g:HouseGeometry,x:number,z:number,y:number,w:number,h:number){
 g.box(x,y,z,w,h,w*.78,F.Stone,0xc1b09b);
 g.box(x,y+h-.22,z,w+.20,.23,w*.78+.19,F.Stone,0xc8b6a0);
 for(const s of [-1,1]){
  const px=x+s*w*.22;g.box(px,y+h,z,w*.28,.33,w*.31,F.Clay,0xe2c5ac);
  g.floor(px,z,w*.18,w*.20,y+h+.335,F.Solid,0x554437);
 }
}
function dormer(g:HouseGeometry,x:number,z:number,y:number,w:number,style:Style){
 const bay=g.frame(x,y,z);bay.box(0,0,0,w,1.53,1.94,F.Plaster,style.plaster);
 windowBay(bay,0,.28,1.00,w*.70,.98,false);
 for(const sign of [-1,1])bay.box(sign*(w/2-.075),.04,1.01,.14,1.48,.19,F.Oak,style.wood);
 roof(bay,w+.39,2.34,1.52,.99,style.roof,false,style.wood);
}
function elevation(g:HouseGeometry,span:number,head:number|undefined,s:Style,id:string){
 const base=.70;
 const sections=head!==undefined?[[(-span/2),-1.24],[1.24,span/2]]:[[-span/2,span/2]];
 for(const [lo,hi] of sections){
  const w=hi-lo,mid=(lo+hi)/2;
  g.box(mid,0,-.13,w,base,.34,F.Stone,0xc9bba5);
  g.box(mid,base,-.14,w,s.eaves-base,.3,s.wall,s.plaster);
  g.box(mid,base-.04,.018,w,.11,.17,F.Stone,0xd6c6ae);
  const bays=Math.max(1,Math.round(w/3.55)),step=w/bays;
  for(let i=0;i<bays;i++){
   const x=lo+(i+.5)*step;windowBay(g,x,1.47,.07,Math.min(1.24,step*.46),id==='S01-T5'?.68:1.04,s.wall===F.Stone);
   if(s.wall!==F.Stone){
    const post=lo+i*step+.075;g.box(post,base,.032,.16,s.eaves-base,.135,F.Oak,s.wood);
    if(s.eaves>4)g.beam([post,s.eaves-.9,.06],[post+.79,s.eaves-.13,.06],.13,.16,F.Oak,s.wood);
   }
  }
 }
 const stone=s.wall===F.Stone;
 for(const sign of [-1,1]){
  const edge=sign*(span/2-.17);
  if(stone){
   const courses=Math.ceil(s.eaves/.55);
   for(let j=0;j<courses;j++)g.box(edge,j*s.eaves/courses,.025,j%2?.42:.65,s.eaves/courses-.035,.22,F.Stone,j%2?0xb8a997:0xd8c8ad);
  }else g.box(edge,base,.055,.245,s.eaves-base,.225,F.Oak,s.wood);
 }
 if(s.eaves>3.9){
  const cornice=stone?F.Stone:F.Oak;
  g.box(0,s.eaves-.62,.075,span+.13,.14,.245,cornice,stone?0xc7b99f:s.wood);
  const count=Math.max(3,Math.round(span/1.52));
  for(let j=0;j<count;j++)g.box((j+.5)*span/count-span/2,s.eaves-.36,.115,.16,.24,.30,cornice,s.accent);
 }
 g.box(0,s.eaves-.16,0,span+.10,.22,.28,F.Oak,s.wood);
 if(head!==undefined)g.box(0,head,-.14,2.50,s.eaves-head,.25,s.wall,s.plaster);
}

// Neighbourhood buildings have no interior scene. A single mesh shares the
// street's masonry atlas and walker cutaway, including in the overhead survey.
export function streetHouse(width:number,depth:number,height:number,style:StreetHouse){
 const g=new HouseGeometry(),shed=style==='granary',gable=style==='gable'||shed;
 const slate=style==='slate',stone=style==='stone',hip=style==='hip';
 const w=width-.36,d=depth-.36,rise=shed?1.26:gable?1.7:hip?1.35:1.53;
 const eaves=height-rise+(shed?.03:gable?.32:.18),wood=shed?0xa5927e:slate?0x807571:stone?0x85654b:0x93735a;
 const roofFinish=slate||shed?F.Slate:F.Clay;
 // Bury the stone plinth slightly on a slope. Keep the ridge horizontal.
 g.box(0,-.57,0,w+.09,1.13,d+.09,F.Stone,0xcabda9);
 g.box(0,.56,0,w,eaves-.56,d,shed?F.Oak:stone?F.Stone:F.Plaster,shed?0xc9b39b:stone?0xe0d3bc:0xffefd2);
 for(const [nx,nz] of [[0,1],[1,0],[0,-1],[-1,0]]){
  const face=g.frame(nx*w/2,0,nz*d/2,nx,nz),span=nx?d:w;
  const entry=nz===1;
  face.box(0,.51,.045,span+.11,.13,.14,F.Oak,wood);
  face.box(0,eaves-.22,.05,span+.16,.21,.18,F.Oak,wood);
  for(const side of [-1,1]){
   const post=side*(span/2-.06);
   if(stone){
    // Alternate the long and short faces of each corner stone.
    const course=(eaves-.56)/5;
    for(let i=0;i<5;i++){
     const length=(i%2===0)===(nx!==0) ? .51 : .30;
     face.box(side*(span/2-length/2+.05),.56+i*course,.04,length,course-.018,.15,F.Stone,i%2?0xe3ccab:0xe9dbc6);
    }
   }else{
    face.box(post,.56,.045,.18,eaves-.56,.17,F.Oak,wood);
    face.beam([post,eaves-.96,.05],[post-side*.72,eaves-.19,.05],.11,.12,F.Oak,wood);
   }
   if(shed){
    if(!entry)face.beam([post,.62,.05],[0,eaves-.16,.05],.13,.12,F.Oak,wood);
   }else{
    const x=side*span*(entry?.305:.25);
    windowBay(face,x,1.07,.05,span>5.5?.88:.68,.92,stone);
    if(nz&&style!=='hip'){
     for(const edge of [-1,1])face.box(x+edge*.61,1.19,.165,.25,.91,.07,F.Oak,slate?0x6a8477:0x8b6954);
    }
   }
  }
  if(!entry){
   if(!stone)face.box(0,.55,.068,.15,eaves-.56,.14,F.Oak,wood);
   continue;
  }
  const half=shed?1.16:.59;
  face.box(0,.01,.13,half*2+.48,2.27,.21,F.Oak,wood);
  if(shed){
   for(const s of [-1,1])face.panel(s*half/2,.12,.25,half,2.06,F.IronDoor,0xeadabd,s>0);
   face.box(0,2.18,.24,2.94,.16,.29,F.Oak,wood);
  }else{
   face.panel(0,.14,.25,half*2,2.06,stone?F.ShellDoor:F.PanelDoor,0xe5c2a1);
   lantern(face,.98,1.61,.32);
  }
  face.box(0,-.06,.25,half*2+.52,.21,.66,F.Stone,0xe6dac1);
 }
 const rafters=gable?g:g.frame(0,0,0,1,0);
 roof(rafters,(gable?w:d)+.62,(gable?d:w)+.62,eaves,rise,roofFinish,hip,wood);
 if(hip){
  // Cap all four cut tile edges along the hips, up to the short ridge.
  const x=(d+.62)/2,z=(w+.62)/2,run=Math.min(x*.84,z*.78),span=Math.hypot(run,x);
  for(const side of [-1,1])for(const end of [-1,1]){
   const seam=rafters.frame(0,eaves,end*(z-run),-end*run/span,side*x/span);
   seam.beam([0,rise+.02,0],[span,.025,0],.14,.17,F.Clay,0xf4c29a);
  }
 }
 if(shed){
  // Raised loading hatch, two doors and the hoist all share one axis.
  const loft=g.frame(0,eaves,d/2+.33);
  loft.panel(0,.045,.13,1.08,.79,F.Tackle);
  loft.box(0,.87,.37,.16,.16,1.18,F.Oak,wood);
 }else{
  chimney(g,(slate||gable?-1:1)*w*.28,-d*.19,eaves,.63,rise+.37);
  if(slate||stone){
   const bay=g.frame(-w*.18,eaves+.12,d*.36);
   bay.box(0,0,0,1.35,.92,1.4,F.Plaster,0xffebcc);
   windowBay(bay,0,.03,.72,.71,.62,false);
   roof(bay,1.62,1.67,.91,.48,roofFinish,false,wood);
  }
 }
 return g.data;
}

export function houseExterior(room:AreaDef){
 const g=new HouseGeometry(),upper=new HouseGeometry(),s=styles[room.id],w=room.width-.9,d=room.depth-.9;
 for(const [nx,nz] of [[0,1],[1,0],[0,-1],[-1,0]]){
  const side=room.exits.find(e=>e.doorway?.direction.x===nx&&e.doorway.direction.z===nz);
  const wall=g.frame(nx*w/2,0,nz*d/2,nx,nz);
  const opening=side&&doorOpening(room.id,side.id);
  elevation(wall,nx?d:w,opening?.head,s,room.id);
  if(opening){
   portal(wall,room,opening.main,opening.head,true);
   if(opening.main&&['S01-T2','S01-T3'].includes(room.id)){
    streetCanopy(wall,upper.frame(nx*w/2,0,nz*d/2,nx,nz),opening.head,s);
   }
  }
 }
 // Put the ridge across the long footprint. Secondary masses belong to the
 // building's work: a smoke stack, a loading loft or a landmark cupola.
 roof(upper.frame(0,0,0,1,0),d+.88,w+.92,s.eaves,s.rise,s.roof,s.hip,s.wood);
 if(room.id==='S01-T2'||room.id==='S01-T6'){
  const pavilion=room.id==='S01-T6',tower=upper.frame(pavilion?0:-w*.24,s.eaves+s.rise-.67,0);
  const size=pavilion?3.55:2.65;tower.box(0,0,0,size,1.54,size,F.Stone,s.plaster);
  for(const [a,b] of [[0,1],[1,0],[0,-1],[-1,0]])windowBay(tower.frame(a*size/2,0,b*size/2,a,b),0,.19,.025,size*.56,.93,true);
  roof(tower,size+.36,size+.36,1.52,pavilion?1.65:1.22,s.roof,true,s.wood);
 }else if(room.id==='S01-T3'){
  chimney(upper,-w*.30,-d*.17,s.eaves,1.62,3.72);chimney(upper,-w*.13,-d*.17,s.eaves,1.02,2.9);
  dormer(upper,w*.25,d*.35,s.eaves+.71,3,s);
 }else if(room.id==='S01-T4'){
  const loft=upper.frame(w*.21,s.eaves-.45,d*.36);
  loft.box(0,0,0,3.15,2.2,2.35,F.Oak,0xbc9e7c);loft.panel(0,.25,1.19,2.0,1.74,F.Tackle);
  loft.box(0,2.02,1.75,.28,.27,2.35,F.Oak,s.wood);roof(loft,3.64,3.02,2.2,1.36,s.roof,false,s.wood);
 }else{
  const turret=g.frame(w*.28,0,-d*.24);
  turret.box(0,0,0,3.0,s.eaves+2.05,3.1,F.Stone,0xcbbdaa);
  windowBay(turret,0,s.eaves+.52,1.59,.7,.85,true);
  roof(upper.frame(w*.28,0,-d*.24),3.46,3.55,s.eaves+2.03,1.65,F.Slate,true,s.wood);
 }
 return {walls:g.data,roof:upper.data};
}

function fittedRecess(g:HouseGeometry,f:F,w:number,h:number,s:Style,stone:boolean){
 const surround=stone?F.Stone:F.Oak;
 g.box(0,.11,0,w+.25,h+.20,.31,surround,stone?0xc8b6a0:s.wood);
 g.panel(0,.21,.163,w,h,f);
 for(const side of [-1,1])g.box(side*(w/2+.055),.14,.16,.135,h+.13,.16,surround,s.accent);
 g.box(0,.14,.13,w+.31,.105,.44,surround,0xc9b395);
 g.box(0,h+.17,.105,w+.41,.14,.44,surround,stone?0xd3c1a7:s.accent);
}
function thresholdLight(g:HouseGeometry,x:number,z:number,w:number,d:number,angle:number){
 const light=g.frame(x,0,z,Math.sin(angle),Math.cos(angle));
 // Warm inlay around a field of cool stone, with aligned joints at the corners.
 light.floor(0,0,w,d,.032,F.Stone,0x928a76);
 light.floor(0,0,w-.15,d-.15,.035,F.Stone,0xeed9b6);
}
function innerPortal(g:HouseGeometry,clear:number,s:Style,arcade:boolean){
 const r=clear/2,base=arcade?1.91:2.03,rise=arcade?.87:.57,f=arcade?F.Stone:F.Oak;
 g.arch(0,base,0,r,rise,arcade?.215:.115,.37,f,arcade?0xe0d1b6:s.accent);
 for(const sign of [-1,1]){
  g.box(sign*(r+.07),.09,0,arcade?.36:.22,base-.09,.36,f,arcade?0xcfbea7:s.wood);
  g.box(sign*(r+.07),base-.085,0,.42,.15,.455,f,arcade?0xe7d8bc:s.accent);
 }
}

export function houseInterior(room:AreaDef){
 const g=new HouseGeometry(),s=styles[room.id],fabric=houseFabric[room.id],id=room.id;
 for(const exit of room.exits){
  if(!exit.doorway)continue;
  const {threshold:t,direction:n}=exit.doorway,{main,head}=doorOpening(id,exit.id);
  portal(g.frame(t.x,0,t.z,n.x,n.z),room,main,head,false);
 }
 // Use the existing partition footprints. Deep reveals sit on solid wall
 // segments and the overhead arches spring above the walker's shoulders.
 for(const bay of fabric.bays)innerPortal(g.frame(bay.door,0,bay.z),bay.clear,s,id==='S01-T6');
 if(!fabric.bays.length)return g.data;
 const bay=fabric.bays[0],edge=bay.door-bay.clear/2;
 const x=(bay.left+edge)/2,w=Math.min(2.45,edge-bay.left-.18);
 const front=g.frame(x,0,bay.z+.09);
 const back=g.frame(room.width*.25,0,-room.depth/2+.52);
 switch(id){
 case 'S01-T2':
  fittedRecess(front,F.Archive,w,2.0,s,false);
  fittedRecess(g.frame(5.88,0,1.36),F.Archive,1.43,1.67,s,false);
  g.floor(0,-.75,2.10,5.68,.028,F.Rug,0xbab6b4);
  back.panel(0,1.16,.12,1.49,2.01,F.Hanging);break;
 case 'S01-T3':
  fittedRecess(front,F.Tools,w,1.83,s,false);
  g.floor(-5.46,-1.9,6.7,5.02,.051,F.Stone,0x9e8d76);
  g.floor(5.15,-2.66,4.15,3.65,.04,F.Mosaic,0xdad0ac);
  front.box(0,1.93,.12,w+.48,.15,.35,F.Solid,iron);break;
 case 'S01-T4':{
  fittedRecess(front,F.Tackle,w,2.06,s,false);
  const gantry=g.frame(5.32,0,4.72);
  for(const sign of [-1,1]){
   gantry.box(sign*1.06,0,0,.22,2.74,.27,F.Oak,s.wood);
   gantry.beam([sign*1.06,2.03,0],[sign*.44,2.7,0],.14,.22,F.Oak,s.wood);
  }
  gantry.box(0,2.65,0,2.7,.23,.31,F.Oak,s.accent);
  gantry.box(.2,1.84,0,.035,.82,.035,F.Solid,0x8b7757);
  gantry.box(.2,1.66,0,.17,.22,.13,F.Oak);
  for(const rail of [-.95,.95])g.box(rail,.024,.25,.085,.027,8.9,F.Solid,0x777368);
  break;
 }
 case 'S01-T5':
  fittedRecess(front,F.Keys,w,1.94,s,true);
  thresholdLight(g,0,0,2.37,7.3,0);
  back.box(0,.16,0,2.18,2.32,.26,F.Stone,0xae9980);
  windowBay(back,0,.79,.14,1.29,.97,true);
  for(const dx of [-.42,-.14,.14,.42])back.box(dx,.87,.29,.047,.97,.07,F.Solid,iron);
  break;
 case 'S01-T6':
  g.floor(0,-.29,5.24,5.24,.037,F.Stone,0xaaa08d);
  g.floor(0,-.29,4.97,4.97,.041,F.Mosaic);
  for(const side of [-1,1]){
   const screen=g.frame(side*7.92,0,-room.depth/2+.54);
   screen.box(0,.1,0,2.34,3.23,.30,F.Stone,0xd4c3a7);
   screen.panel(0,.63,.162,1.68,2.45,F.Hanging);
   screen.box(0,3.10,.17,2.05,.075,.13,F.Solid,brass);
  }
  break;
 }
 // The projecting sill locates the casement above its pool of daylight.
 const windowX=-room.width*.29;
 const casement=g.frame(windowX,0,-room.depth/2+.52);
 windowBay(casement,0,1.55,.015,1.48,1.22,fabric.entry==='stone');
 return g.data;
}
