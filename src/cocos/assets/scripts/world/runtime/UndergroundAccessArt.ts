import {bellSluiceFooting,bellSluiceLamp,type UndergroundAccessKind} from '../../data/world/UndergroundAccess';
import {Finish as F,HouseGeometry,type P} from './HouseGeometry';
import {masonry,Stone} from './DungeonScenery';

export function bellSluiceGeometry(returning:boolean){
 const g=masonry();
 const face=.04,back=-2.74,spring=1.74,opening=bellSluiceFooting.inner,rise=.84;
 const darkStone=0x827369,quarried=0xa99985,wornEdge=0xb5a68e,oldIron=0x76665a;
 const ledges=[
  {z:-.22,span:2.27,shoulder:2.43,crest:3.08},
  {z:-.91,span:2.24,shoulder:2.15,crest:2.91},
  {z:-1.78,span:2.08,shoulder:1.89,crest:2.65},
  {z:back,span:1.95,shoulder:1.74,crest:2.32},
 ];
 const rockProfile=({z,span,shoulder,crest}:typeof ledges[number]):P[]=>[
  [-span,0,z],[-span+.09,shoulder+.10,z],[-span+.55,crest,z],
  [span-.66,crest-.07,z],[span-.10,shoulder-.09,z],[span,0,z],
 ];
 // Uneven rock ledges step down into the cave behind the dressed stone front.
 for(let row=0;row<ledges.length-1;row++){
  const a=rockProfile(ledges[row]),b=rockProfile(ledges[row+1]);
  for(let i=0;i<a.length-1;i++){
   const finish=i===2?Stone.Basalt:Stone.Fault;
   g.quad(a[i],a[i+1],b[i+1],b[i],finish,row===0?0x96887a:darkStone);
  }
 }
 const recessBack=rockProfile(ledges[ledges.length-1]);
 for(let i=0;i<recessBack.length-1;i++){
  const a=recessBack[i],b=recessBack[i+1];
  g.quad([a[0],0,a[2]],[b[0],0,b[2]],b,a,Stone.Void,0x302923);
 }
 const archEdge=(angle:number,z:number):P=>[(opening+.31)*Math.cos(angle),spring+(rise+.31)*Math.sin(angle),z];
 const recess=(angle:number,deep:boolean):P=>[
  (opening-(deep?.12:0))*Math.cos(angle),
  spring-(deep?.16:0)+(rise-(deep?.24:0))*Math.sin(angle),deep?back:face-.15,
 ];
 // The soffit tapers into the rock behind the dressed arch.
 for(let i=0;i<13;i++){
  const from=(i+1)*Math.PI/13,to=i*Math.PI/13;
  const a=archEdge(from,face-.06),b=archEdge(to,face-.06);
  g.quad(a,b,[b[0],3.01,b[2]],[a[0],3.01,a[2]],Stone.Ashlar,quarried);
  g.quad(recess(to,false),recess(from,false),recess(from,true),recess(to,true),Stone.Ashlar,0x64584d);
 }
 g.arch(0,spring,face,opening,rise,.31,.40,Stone.Coping,wornEdge,13);
 g.arch(0,spring,face-.39,opening,rise,.12,.17,Stone.Ashlar,0x615750,13);
 g.box(0,2.98,-.27,3.98,.27,.92,Stone.Ashlar,quarried);
 g.box(0,3.25,-.26,4.17,.13,1.03,Stone.Coping,wornEdge);
 g.box(-.07,3.38,-.39,3.49,.20,.79,Stone.Ashlar,0xa99a85);
 g.box(-.15,3.58,-.54,2.79,.12,.52,Stone.Coping,0xaa9982);
 for(const side of [-1,1]){
  // Wide feet and set-back piers leave the centre aisle open.
  const x=side*(bellSluiceFooting.inner+bellSluiceFooting.outer)/2;
  g.box(x,.011,-.42,.89,.23,1.36,Stone.Basalt,darkStone);
  g.box(x,.24,-.31,.79,.20,1.05,Stone.Coping,wornEdge);
  g.box(x,.44,-.35,.70,1.31,.94,Stone.Ashlar,quarried);
  g.box(side*(opening+.10),.24,-.24,.20,1.50,.66,Stone.Coping,wornEdge);
  g.box(x,1.75,-.30,.77,.17,1.05,Stone.Coping,0xa89a83);
  g.box(side*1.87,1.92,-.34,.59,1.06,.88,Stone.Ashlar,0x958772);
  g.box(side*2.10,2.60,-.39,.37,.38,.82,Stone.Basalt,darkStone);
  g.box(side*1.89,2.93,-.30,.58,.13,.96,Stone.Coping,wornEdge);
  const frontEdge=recess(side===1?0:Math.PI,false),rearEdge=recess(side===1?0:Math.PI,true);
  g.quad([frontEdge[0],0,frontEdge[2]],[rearEdge[0],0,rearEdge[2]],rearEdge,frontEdge,Stone.Ashlar,0x64584d);
  g.box(side*1.45,.077,-.56,.072,1.66,.18,Stone.Metal,oldIron);
  // The warm oil bowls sit in stone recesses in the pillars.
  const lamp=side*bellSluiceLamp.x;
  g.box(lamp,.69,.16,.43,.65,.23,Stone.Basalt,darkStone);
  g.panel(lamp,.769,.282,.316,.476,Stone.Embers,0xe0bd8f);
  g.box(lamp,.69,.236,.47,.092,.26,Stone.Coping,quarried);
 }
 // The door track and the first treads read against the deeper passage.
 g.box(0,2.044,-.69,2.09,.10,.16,Stone.Metal,oldIron);
 for(let i=-4;i<=4;i++)g.box(i*.25,1.976,-.69,.065,.214,.075,Stone.Metal,0xa18c75);
 g.floor(0,.25,3.19,1.08,.033,Stone.Paving,0x9d8976);
 g.box(0,.021,.13,3.05,.055,.24,Stone.Coping,0xb4a18a);
 for(let step=0;step<5;step++){
  const y=returning?.10+step*.126:.116-step*.021,z=-.92-step*.34;
  g.box(0,.014,z,2.87,y,.347,Stone.Paving,0xa6957f-step*0x0c0b08);
 }
 // A worn bell carving in the centre of the lintel identifies the passage.
 const relief=.204;
 g.box(0,3.017,relief,.65,.32,.09,Stone.Basalt,0x716359);
 g.quad([-.18,3.093,relief+.051],[.18,3.093,relief+.051],[.086,3.266,relief+.051],[-.086,3.266,relief+.051],Stone.Coping,wornEdge);
 g.box(0,3.068,relief+.051,.402,.031,.034,Stone.Coping,wornEdge);
 g.box(0,3.034,relief+.052,.078,.032,.035,Stone.Coping,wornEdge);
 return g.data;
}

export function undergroundAccessGeometry(kind:UndergroundAccessKind){
 const g=new HouseGeometry();
 if(kind==='cellar-door'||kind==='cellar-stair'){
  const below=kind==='cellar-stair';
  for(const side of [-1,1]){
   g.box(side*1.75,0,-.15,.48,1.92,2.6,F.Stone,0x988a77);
   g.box(side*1.75,1.92,-.15,.54,.14,2.72,F.Stone,0xcbb79a);
   g.box(side*1.75,0,1.61,.42,.58,.78,F.Stone,0x9f957e);
  }
  g.arch(0,1.91,.82,1.52,1.08,.39,.64,F.Stone,0xcdbb9b,13);
  g.arch(0,1.90,-1.04,1.52,.96,.36,.45,F.Stone,0xa39681,13);
  // Steps at the foot rise into the old arch. At the top each worn nosing
  // descends away from the player into the unlit mouth under the mill.
  for(let i=0;i<7;i++){
   const y=below?.09+i*.20:.09+(6-i)*.085,z=1.12-i*.37;
   g.box(0,.012,z,2.91,y,.38,F.Stone,below?0xafa797:0xc4b591-i*0x0b0a09);
   g.box(0,y+.012,z+.134,2.88,.036,.09,F.Stone,below?0xbeb39b:0xd1c4a9-i*0x080707);
  }
  if(!below){
   g.panel(0,.05,-1.37,3,1.77,F.Oak,0x474443);
   for(const x of [-1.02,1.02])g.box(x,.06,-1.32,.13,1.74,.12,F.Oak,0x736450);
   g.box(.72,.86,-1.24,.60,.12,.10,F.IronDoor,0x8f8f81);
  }
 }else{
  const upper=kind==='mine-head',wood=0xb59d79,iron=0x706b60,top=upper?3.68:4.5;
  for(const side of [-1,1]){
   const x=side*1.65;
   g.box(x,0,-.64,.47,.27,.62,F.Stone,0xb6aa95);
   g.beam([x,.15,-.64],[x,top,-.64],.31,.39,F.Oak,wood);
   g.beam([x,top-1.06,-.64],[x-side*.72,top-.27,-.64],.18,.25,F.Oak,wood);
   g.box(x,.45,-.64,.35,.13,.43,F.IronDoor,iron);
  }
  g.box(0,top-.28,-.64,3.8,.30,.45,F.Oak,wood);
  // Two open rails and individually spaced rungs leave the shaft legible.
  const frame=g.frame(0,0,upper?-.52:-.97);
  for(const x of [-.61,.61])frame.beam([x,.08,.14],[x,upper?2.68:4.14,-.38],.15,.17,F.Oak,wood);
  const max=upper?7:11;
  for(let i=0;i<max;i++){
   const y=.27+i*.35;
   frame.box(0,y,.14-(y-.08)/(upper?2.60:4.06)*.52,1.09,.12,.13,F.Oak,0xb8a17d);
  }
  if(upper){
   g.floor(0,-.92,2.91,1.9,.035,F.Oak,0x514940);
   for(const x of [-1.44,1.44])g.box(x,.035,-.92,.16,.14,2.04,F.Oak,wood);
   for(const z of [-1.88,.025])g.box(0,.035,z,2.90,.14,.14,F.Oak,wood);
   const axle=g.frame(0,top+.10,-.64);
   for(let i=0;i<14;i++){
    const a=i*Math.PI/7,b=(i+1)*Math.PI/7,r=.45;
    axle.beam([r*Math.cos(a),r*Math.sin(a),0],[r*Math.cos(b),r*Math.sin(b),0],.09,.20,F.IronDoor,iron);
   }
   axle.beam([-.44,0,0],[.44,0,0],.075,.23,F.IronDoor,iron);axle.beam([0,-.44,0],[0,.44,0],.075,.23,F.IronDoor,iron);
   axle.box(.43,-2.5,0,.045,2.50,.05,F.Oak,0x7b6c54);
  }
 }
 return g.data;
}
