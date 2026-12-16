import {Node,Quat} from 'cc';
import type {AreaDef,Point} from '../../core/Contracts';
import {houseFabric} from '../../data/world/StonebridgeInteriors';
import {doorOpening} from './TownDoorLeaves';

export type RoomSurface='wood'|'stone'|'ashlar'|'plaster'|'plain'|'roof'|'relief';
type Part=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,surface:RoomSurface)=>Node;
export const reliefResource=(id:string)=>'flat2d/terrain-v1/lintel-relief-'+id.slice(-1);

// The two gable faces are enclosed by the eaves, roof slopes and tie beam.
export const gableFaces={
 positions:[-.5,-.5,.5, .5,-.5,.5, 0,.5,.5, .5,-.5,-.5, -.5,-.5,-.5, 0,.5,-.5],
 normals:[0,0,1, 0,0,1, 0,0,1, 0,0,-1, 0,0,-1, 0,0,-1],
 uvs:[0,1, 1,1, .5,0, 0,1, 1,1, .5,0],indices:[0,1,2,3,4,5],
};

/** A facade can face any street. Its widths run across the opening, its
 * depths run outward, and all heights are measured above its own threshold. */
function facade(origin:Point,normal:Point,floor:number,part:Part){
 const yaw=Math.atan2(normal.x,normal.z)*180/Math.PI;
 return (name:string,along:number,height:number,out:number,w:number,h:number,d:number,color:string,surface:RoomSurface='wood',pitch=0,roll=0)=>{
  const node=part(name,origin.x+normal.z*along+normal.x*out,floor+height,origin.z-normal.x*along+normal.z*out,w,h,d,color,surface);
  node.setRotationFromEuler(0,yaw,0);
  if(pitch||roll)node.rotate(Quat.fromEuler(new Quat(),pitch,0,roll));
 };
}
type Facade=ReturnType<typeof facade>;
function pitchedRoof(draw:Facade,base:number,half:number,rise:number,depth:number,out:number,roof:string,timber:string){
 const angle=Math.atan2(rise,half)*180/Math.PI,length=Math.hypot(half,rise);
 for(const side of [-1,1]){
  draw('Roof',side*half/2,base+rise/2,out,length+.14,.125,depth,roof,'roof',0,-side*angle);
  draw('TimberBargeboard',side*half/2,base+rise/2-.065,out+depth/2,length+.18,.19,.12,timber,'wood',0,-side*angle);
 }
 draw('RoofRidge',0,base+rise+.06,out,.16,.13,depth+.13,timber);
}
function streetDoor(draw:Facade,main:boolean,head:number){
 draw('StoneOuterTread',0,.026,1.0,3.4,.075,.55,'#b9ac96','stone');
 draw('StoneThreshold',0,.078,.59,3.17,.12,.54,'#d1c1a2','stone');
 draw('StoneDoorsill',0,.11,.04,2.93,.14,.68,'#baac96','stone');
 if(main)for(const face of [-1,1])draw('ReliefTablet',-1.98,head-.60,face*.14,.67,.29,.045,'#ffffff','relief');
}

export function buildTownArchitecture(area:AreaDef,height:(p:Point)=>number,part:Part){
 const style=houseFabric[area.id];if(!style)return;
 for(const exit of area.exits){
  if(!exit.doorway)continue;
  const {threshold,direction}=exit.doorway;
  const {main,head}=doorOpening(area.id,exit.id);
  streetDoor(facade(threshold,direction,height(threshold),part),main,head);
 }
 // A permanent section of roof and upper wall survives the roof cutaway.
 // Its outside edge sits on the far wall, keeping the playable floor visible.
 const back={x:style.gableX,z:-area.depth/2+.36},end=facade(back,{x:0,z:1},height(back),part);
 const span=style.gableSpan,base=style.eaves,rise=style.rise;
 end('GableInfill',0,base+rise/2,0,span,rise,.34,'#dbc7a8','plaster');
 end('TimberTieBeam',0,base,0,span+.20,.25,.48,style.timber);
 end('TimberKingPost',0,base+rise*.49,.02,.19,rise,.44,style.timber);
 for(const side of [-1,1]){
  end('TimberGableStud',side*span*.255,base+rise*.24,.02,.12,rise*.48,.41,style.timber);
  end('TimberPrincipalPost',side*(span/2-.12),base/2,0,.25,base,.54,style.timber);
 }
 if(area.id!=='S01-T6'){
  const vent=area.id==='S01-T3'||area.id==='S01-T4';
  end('TimberLoftFrame',0,base+rise*.43,.24,1.10,.79,.12,'#ad8a68');
  end(vent?'LoftShadow':'LoftGlass',0,base+rise*.43,.316,.86,.59,.06,vent?'#514638':'#a9b6a5','plain');
  for(const dx of (vent?[-.25,0,.25]:[0]))end('TimberLoftMullion',dx,base+rise*.43,.36,.058,.61,.045,'#a58968');
  end('TimberLoftSill',0,base+rise*.43-.38,.34,1.24,.095,.23,'#c4a27b');
 }
 // The cut roof retains a short return, fascia and joist ends behind the
 // far wall. The loft window stays on the visible face of the section.
 pitchedRoof(end,base+.09,span/2+.31,rise,1.86,-.62,style.roof,style.timber);
 for(const bay of style.bays){
  const p={x:bay.door,z:bay.z},frame=facade(p,{x:0,z:1},height(p),part),half=bay.clear/2+.10;
  const arcade=area.id==='S01-T6',top=arcade?2.81:2.63;
  for(const side of [-1,1]){
   const x=side*half;
   frame(arcade?'StoneColumn':'TimberScreenPost',x,top/2,0,.26,top,.42,arcade?'#c2b29a':style.timber,arcade?'stone':'wood');
   frame('StonePostPlinth',x,.17,0,.37,.34,.49,'#b9ab95','stone');
   frame('TimberKneeBrace',side*(half-.31),top-.39,0,.86,.14,.23,style.timber,'wood',0,-side*44);
  }
  frame('TimberScreenLintel',(bay.left+bay.right)/2-bay.door,top,0,bay.right-bay.left,.22,.43,style.timber);
  if(!arcade){
   for(const [a,b] of [[bay.left,bay.door-half],[bay.door+half,bay.right]]){
    const length=b-a,mid=(a+b)/2-bay.door;
    frame('TimberScreenEnd',(a===bay.left?a+.10:b-.10)-bay.door,top/2,0,.17,top,.41,style.timber);
    frame('ScreenTransom',mid,top-.26,0,length,.34,.25,'#d6c1a1','plaster');
    frame('TimberTransomRail',mid,top-.44,0,length,.07,.30,'#ad906e');
   }
  }
  if(!arcade)frame('TimberPassageSill',0,.041,0,bay.clear,.07,.37,'#947e64');
 }
}
