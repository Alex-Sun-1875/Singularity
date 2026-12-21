import type {AreaDef, Obstacle, Point} from '../../core/Contracts';
import {PALACE_SCALE} from './PalaceSites';

type XZ = readonly [x:number,z:number];
type RoomMark = readonly [name:string, x:number, z:number];
type Discovery = readonly [name:string, x:number, z:number, text:string, furnishing?:Rect];
type Opening = readonly [x:number,z:number,nx:number,nz:number,width:number];
type VaultKind = 'armory'|'mirror'|'command';
export interface StoneSpan extends Point {width:number;length:number}
type Stair = readonly [foot:number,landing:number,rise:number];
interface Wing {
 id:string; parent:string; name:string; kind:VaultKind; subtitle:string;
 width:number; depth:number; contours:XZ[][]; entrance:XZ; spawn:XZ; exterior:Point; relic:Rect;
 rooms:RoomMark[]; details:Discovery[]; arches:Opening[];
 chasms:Readonly<Record<number,number>>; span?:StoneSpan; stairs?:readonly Stair[];
}
interface Rect extends Point {width:number;depth:number}
interface Edge extends Point {nx:number;nz:number;length:number;drop:number}
interface Mark extends Point {name:string}
export interface DungeonPlan {
 id:string; parent:string; name:string; kind:VaultKind; subtitle:string;
 grid:string[]; cell:number; width:number; depth:number; spawn:Point; exit:Point; exterior:Point;
 rooms:Mark[]; details:(Mark&{text:string;furnishing?:Rect})[]; arches:(Point&{nx:number;nz:number;width:number})[];
 walls:Edge[]; contours:Point[][]; floorPolygons:Point[][]; rock:Rect[]; relic:Rect;
 chasms:Readonly<Record<number,number>>; span?:StoneSpan; stairs?:readonly Stair[];
}

export function dungeonElevation(plan:DungeonPlan,z:number){
 return plan.stairs?.reduce((height,[foot,landing,rise])=>
  height+rise*Math.max(0,Math.min(1,(z-foot)/(landing-foot))),0)??0;
}

const frontStair={x:-38,z:29-7*PALACE_SCALE-.8};
const wings:Wing[]=[
 {id:'U1-06-D',parent:'U1-06',name:'三誓玄铁殿 · 守剑地宫',kind:'armory',subtitle:'越过旧采坑的誓桥抵达三刃祭厅，两翼旧工位留有守剑者的记录。',
  entrance:[0,-24],spawn:[0,-18],exterior:{x:-38,z:29.25},relic:{x:-5.3,z:17,width:3.8,depth:2},
  chasms:{1:8.8,2:7.4},span:{x:0,z:-6.7,width:4.1,length:14.5},
  stairs:[[-12.5,-8.5,1.2],[-4.1,.4,1.45]],
  width:90,depth:60,contours:[[
    [-6,-27],[4,-27],[7,-24],[7,-18],[11,-16],[18,-16],[23,-14],
    [25,-10],[32,-10],[37,-8],[40,-4],[38,-1],[32,0],[29,2],
    [22,4],[12,4],[8,7],[5.5,10.5],[8,15],[9,20],[6,26],
    [-1,27],[-7,25],[-10,21],[-10,16],[-6,12],[-5.3,8],[-9,6],
    [-15,7],[-20,10],[-27,10],[-33,8],[-39,7],[-42,4],[-39,0.5],
    [-34,1],[-29,-1],[-27,-5],[-22,-9],[-19,-11],[-17,-15],[-12,-17],
    [-7,-19],[-7,-24]],
   [
    [-12,-10],[-8,-6],[-5,-1],[-2.5,.55],[-2.3,-2.7],[-2.32,-8.9],[-2.5,-13.6],[-5,-13]],
   [
    [2.4,-13.0],[5,-11],[12,-10],[14,-8],[11,-4],[7,-2],[2.45,.18],[2.32,-3.1],[2.34,-9.6]]],
  rooms:[['献灯前室',0,-18],['铸誓侧厅',-18,-3],['守剑人值房',18,-6],['采坑誓桥',0,-6],['三刃祭厅',0,18]],
  details:[['折断的铸誓模具',-21,0,'三道铁槽只余两道封铅，第三道留着反复拆卸的工具痕。守剑人曾给后来的工匠留过退路。',{x:-21,z:2.25,width:3.1,depth:1.65}],
           ['换岗蜡板',21,-3,'三列换岗名册的末行各留一格空白。送剑入龛的人可以拒绝按下自己的印记。',{x:20.5,z:-.9,width:3,depth:1.7}],
           ['三刃座铭',0,21,'三道银刃浮雕下的剑座以同一根闩木相连。剑座上的停阵刻线，与外廊三个控制位的方向相合。']],
  arches:[[-10.5,-14.12,1,0,6.95],[10.5,-13.23,1,0,6.04],[-.12,10.5,0,1,11.24]]},
 // The ring follows the furnace shaft. Its two arms meet again at the
 // mirror shrine. The west workshop and east registry open off opposite bays.
 {id:'U1-08-D',parent:'U1-08',name:'天火引辉宫 · 引光环廊',kind:'mirror',subtitle:'沿井壁绕行，两侧的磨镜坊与值簿室各留着一半停炉记录。',
  entrance:[0,-25],spawn:[0,-21],exterior:{x:-38,z:29.25},relic:{x:0,z:21,width:3.6,depth:2.2},
  width:80,depth:62,chasms:{1:11},stairs:[[-19,-11,2.4],[15,17,0.65]],
  contours:[[
    [-4,-28],[4,-28],[4,-25],[8,-24],[8,-20],[3,-18],[3,-10],
    [8,-8],[12,-5],[14,0],[18,0],[20,-3],[33,-3],[37,0],[37,6],[33,9],[20,9],[18,6],
    [14,6],[12,11],[8,15],[7,16],[10,19],[10,23],[6,27],[0,28],[-6,27],[-10,23],[-10,19],
    [-7,16],[-8,15],[-12,11],[-14,6],[-18,6],[-21,12],[-26,15],[-33,11],[-36,6],
    [-36,-1],[-33,-7],[-29,-11],[-25,-7],[-20,-4],[-18,0],[-14,0],[-12,-5],[-8,-8],
    [-3,-10],[-3,-18],[-8,-20],[-8,-24],[-4,-25]],
   [[0,-5.8],[-3.5,-5.1],[-6.5,-3.3],[-8.5,-.4],[-9.2,3],[-8.5,6.4],[-6.5,9.3],[-3.5,11.1],
    [0,11.8],[3.5,11.1],[6.5,9.3],[8.5,6.4],[9.2,3],[8.5,-.4],[6.5,-3.3],[3.5,-5.1]]],
  rooms:[['落光前室',0,-22],['引光井西廊',-11.5,3],['磨镜坊',-26,1],['值簿室',26,4],['返照祭室',0,18]],
  details:[['刻度铜盘',-25,1,'铜盘上有两道刻痕。拨到第二道，天火的余光就会落到井下的值簿室。',{x:-25,z:3.4,width:3.2,depth:2.1}],
           ['夹在簿里的薄镜',26,2,'把薄镜覆在值簿上，背写的字连成一句话。「熄炉后再守一刻，有人从北龛回来。」',{x:26,z:4.3,width:3.6,depth:1.8}],
           ['返照镜座',0,18.6,'镜座背后密密排着指印。最后一班炉工把光留在地上，给迟归的人照出绕井的路。']],
  arches:[[0,-10,0,1,5.8],[-17,3,1,0,5.6],[17,3,-1,0,5.6],[0,16,0,1,11.5]]},
 {id:'U2-07-D',parent:'U2-07',name:'双镜星仪宫 · 藏像下院',kind:'mirror',subtitle:'沿暗井两侧不同的回廊，寻找迁行与静眠图纸留下的两组刻痕。',
  entrance:[-12,-24],spawn:[-12,-18],exterior:frontStair,relic:{x:.4,z:17.5,width:3.8,depth:2},
  chasms:{1:9.6,2:5.3},
  width:64,depth:80,contours:[[
    [-17,-26],[-10,-27],[-7,-24],[-8,-20],[-4,-17],[3,-16],[8,-13],
    [13,-12],[18,-13],[24,-10],[25,-7],[22,-5],[27,-3],[29,2],
    [25,4.5],[19.8,6],[22,9],[16,9],[15,13],[8,14.7],[10,16],[14,19],[14,26],
    [10,30],[7,33],[5,37],[1,36],[-2,31],[-6,29],[-9,23],
    [-7,17],[-3.5,16],[-2,14.7],[-5,13.8],[-8,14],[-14,13],[-20,14],[-24,11],[-26,7],[-27,2],
    [-23,-1],[-20,-2],[-18,-7],[-17,-10],[-18,-14],[-20,-17],[-20,-22]],
   [
    [-13,-9],[-7,-11],[0,-10],[5,-7],[8,-3],[7,1],[13,4.2],[12,6.55],[4,5],
    [-1,7],[-8,7],[-12,4],[-15,0],[-14,-5]],
   [
    [1,30.5],[3,32],[5.5,30],[6,27.5],[4,26.2],[2,28]]],
  rooms:[['磨镜前室',-12,-18],['移影西龛',-18,3],['星孔回廊',0,9],['息影东龛',18,0],['叠像观测室',6,18]],
  details:[['可转的迁行铜片',-21,3,'铜片背后刻着一列脚印。转到井沿的缺口时，它指向从此处迁出的第一条干廊。',{x:-21.2,z:5.25,width:3.05,depth:2.2}],
           ['静眠星孔',21,0,'七个星孔只让细光落在一张石床的位置。另一面墙留出了站起、离开和封存的三组记号。',{x:21.1,z:2.3,width:3,depth:1.85}],
           ['磨损的双镜座',6,21,'两面镜座各有独立的插销。古人能够分别调整迁行和静眠的读数，再把两次观测叠在同一张图上。']],
  arches:[[-15.6,-7.5,0,1,4.46],[16.02,6,0,1,7.57],[3,14.7,0,1,10]]},
 {id:'F13-D',parent:'F13',name:'黑冠敕令宫 · 地下令厅',kind:'command',subtitle:'沿配重铁链越过双峡，穿过收令门抵达北端发令室。',
  entrance:[6,-24],spawn:[6,-18],exterior:frontStair,relic:{x:-1.3,z:17.5,width:3.8,depth:2},
  chasms:{1:13.3,2:10.9},span:{x:5.6,z:-1.5,width:5.6,length:20},
  stairs:[[-10.8,-5.8,2.15],[.65,7.8,3.0]],
  width:68,depth:72,contours:[[
    [-1,-28],[11,-28],[14,-24],[14,-18],[17,-17],[17,-14],[25,-13],
    [29,-9],[29,-2],[31,1],[30,6],[26,9],[21,10],[15,11],[10.2,13],[9,14.5],[15,16.4],
    [19,20],[16,23],[17,29],[12,29],[10,33],[-1,33],[-4,29],
    [-9,28],[-10,23],[-8,18],[-3,17],[0,14.5],[-4,13],[-9,11],[-16,11],[-19,8],
    [-25,7],[-30,3],[-30,-2],[-28,-6],[-26,-8],[-21,-9],[-21,-14],
    [-18,-17],[-18,-20],[-13,-22],[-9,-19],[-5,-18],[-2,-19],[-3,-25]],
   [
    [-13,-13],[-10,-9],[-8,-5],[-8,1],[-4,6],[-2,8.8],[1.9,10.0],
    [2.55,5],[2.48,-2],[2.53,-8],[2.08,-12.7],[-2,-14.7],[-8,-13.4]],
   [
    [9.03,-12.8],[13,-11],[18,-8.7],[21,-6],[18.5,-2.5],[17.2,2.7],[17.8,5.8],
    [14.5,8.3],[9.2,9.8],[8.65,5.1],[8.73,-.4],[8.69,-7.0]]],
  rooms:[['封门前庭',6,-18],['换防室',-18,-3],['双峡锁桥',5.6,-1.5],['封印库',21,-3],['黑冠发令室',6,18]],
  details:[['反向放置的弩机棘轮',-21,-3,'棘轮的弹簧装在内侧。有人从换防室就能锁住面向决战庭的两座弩机。',{x:-21,z:-.8,width:3.1,depth:2.15}],
           ['未盖印的调令',21,0,'旧调令下压着两枚不同的蜡封。收回一道命令还须另一侧卫队签收，印泥上仍留着拇指痕。',{x:20.85,z:2.2,width:3,depth:1.85}],
           ['号令台下的传声口',3,21,'铜管一支通往庭前，另一支通向档案库。发令员在石台背面刻下每次启封的时刻。']],
  arches:[[-16.63,-12,0,1,8.75],[5.6,-12.4,0,1,6.15],[4.5,14.5,0,1,9]]}
];

const cell=1;
const point=([x,z]:XZ):Point=>({x,z});
interface Segment {a:Point;b:Point}

function crossingX({a,b}:Segment,z:number){
 return a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
}

// The contour survey is in walking metres. Between two vertex elevations each
// edge is straight, so paired intersections describe the exact open trapezoids,
// including passages around rock islands. These same edges drive the cut walls.
function survey(contours:Point[][],width:number,depth:number,chasms:Wing['chasms'],stairs:Wing['stairs']){
 const edges=contours.flatMap((ring,index)=>ring.map((a,i)=>({a,b:ring[(i+1)%ring.length],drop:chasms[index]??0})));
 const rows=Array.from(new Set([...edges.map(e=>e.a.z),...(stairs??[]).flatMap(([foot,landing])=>[foot,landing])])).sort((a,b)=>a-b);
 const crossings=(z:number)=>edges.filter(({a,b})=>(a.z>z)!==(b.z>z)).sort((u,v)=>crossingX(u,z)-crossingX(v,z));
 const floorPolygons:Point[][]=[];
 for(let i=1;i<rows.length;i++){
  const low=rows[i-1],high=rows[i],hits=crossings((low+high)/2);
  for(let j=0;j<hits.length;j+=2){
   const left=hits[j],right=hits[j+1];
   const l0=crossingX(left,low),r0=crossingX(right,low),l1=crossingX(left,high),r1=crossingX(right,high);
   const band=[{x:l0,z:low}];
   if(r0-l0>.00001)band.push({x:r0,z:low});
   band.push({x:r1,z:high});
   if(r1-l1>.00001)band.push({x:l1,z:high});
   floorPolygons.push(band);
  }
 }
 const inside=(x:number,z:number)=>crossings(z).filter(e=>crossingX(e,z)>x).length%2===1;
 const walls=edges.map(({a,b,drop})=>{
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),x=(a.x+b.x)/2,z=(a.z+b.z)/2;
  const sign=inside(x-dz/length*.03,z+dx/length*.03)?1:-1;
  return {x,z,length,drop,nx:-dz/length*sign,nz:dx/length*sign};
 });
 const grid:string[]=[];
 for(let row=0;row<depth/cell;row++){
  const z=depth/2-(row+.5)*cell,xs=crossings(z).map(e=>crossingX(e,z));
  let line='',pass=0;
  for(let col=0;col<width/cell;col++){
   const x=(col+.5)*cell-width/2;
   while(pass<xs.length&&x>=xs[pass])pass++;
   line+=pass%2?'.':'#';
  }
  grid.push(line);
 }
 return {walls,floorPolygons,grid};
}

// Merge matching runs across successive rows for the navigation and physics
// engines, both of which consume axis-aligned footprints.
function rockColliders(grid:string[],width:number,depth:number):Rect[]{
 const out:Rect[]=[];let prev=new Map<number,Rect>();
 for(const [row,line] of grid.entries()){
  const next=new Map<number,Rect>();
  for(let col=0;col<line.length;){
   if(line[col]!=='#'){col++;continue;}
   const from=col;while(col<line.length&&line[col]==='#')col++;
   const w=(col-from)*cell,prior=prev.get(from);
   if(prior&&prior.width===w){prior.depth+=cell;prior.z-=cell/2;next.set(from,prior);}
   else {const rect={x:(from+col)*cell/2-width/2,z:depth/2-(row+.5)*cell,width:w,depth:cell};out.push(rect);next.set(from,rect);}
  }
  prev=next;
 }
 return out;
}

function build(wing:Wing):DungeonPlan{
 const {width,depth}=wing,contours=wing.contours.map(ring=>ring.map(point));
 const {walls,grid,floorPolygons}=survey(contours,width,depth,wing.chasms,wing.stairs);
 return {...wing,cell,grid,contours,floorPolygons,walls,exit:point(wing.entrance),spawn:point(wing.spawn),
  rooms:wing.rooms.map(([name,x,z])=>({name,x,z})),
  details:wing.details.map(([name,x,z,text,furnishing])=>({name,text,furnishing,x,z})),
  arches:wing.arches.map(([x,z,nx,nz,width])=>({x,z,nx,nz,width})),
  rock:rockColliders(grid,width,depth)};
}
export const PALACE_DUNGEONS:Readonly<Record<string,DungeonPlan>>=Object.fromEntries(wings.map(wing=>[wing.id,build(wing)]));
export const dungeonPlan=(id:string):DungeonPlan|undefined=>Object.prototype.hasOwnProperty.call(PALACE_DUNGEONS,id)?PALACE_DUNGEONS[id]:undefined;

export function installPalaceDungeons(areas:Record<string,AreaDef>){
 for(const plan of Object.values(PALACE_DUNGEONS)){
  const parent=areas[plan.parent],entry=plan.exterior;
  if(!parent)continue;
  parent.exits.push({id:'door-descend-'+plan.id,to:plan.id,label:'沿石阶进入'+plan.name,x:entry.x,z:entry.z-.9,entry:{...plan.spawn},
   doorway:{threshold:entry,direction:{x:0,z:1}}});
  const obstacles:Obstacle[]=plan.rock.map(rect=>({...rect,height:4.5,kind:'dungeon-rock'}));
  obstacles.push({...plan.relic,height:1.1,kind:'dungeon-plinth'});
  for(const detail of plan.details)if(detail.furnishing)obstacles.push({...detail.furnishing,height:1.05,kind:'dungeon-furnishing'});
  areas[plan.id]={id:plan.id,name:plan.name,subtitle:plan.subtitle,kind:'underground',palette:'cave',
   width:plan.width,depth:plan.depth,spawn:plan.spawn,atlas:{...parent.atlas},recommendedLevel:parent.recommendedLevel,campaignRegion:parent.campaignRegion,
   obstacles,buildings:[],enemies:[],objects:plan.details.map((detail,i)=>({id:plan.id+'-inscription-'+(i+1),label:detail.name,
    action:'inspect',description:detail.text,evidence:plan.id+'-inscription-'+(i+1),x:detail.x,z:detail.z,radius:1.65})),
   exits:[{id:'door-ascend-'+plan.id,to:parent.id,label:'沿来时的石阶返回'+parent.name,x:plan.exit.x,z:plan.exit.z+.9,entry:{x:entry.x,z:entry.z-2.6},
    doorway:{threshold:plan.exit,direction:{x:0,z:-1}}}]};
 }
}
