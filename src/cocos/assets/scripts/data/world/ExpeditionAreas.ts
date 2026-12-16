import {palacePlan,type PalaceFloor} from './ExpeditionPalaces';
import type {Navigation} from '../../navigation/runtime/Navigation';
import type {AreaDef,Point} from '../../core/Contracts';

/** Survey coordinates are metres, north is -Z. The baker and the actor share a
 * single half-metre collision raster. Keep this catalogue outside campaign saves. */
export interface ExpeditionPlan {
 name:string; width:number; depth:number; spawn:string;
 sites:Record<string,[name:string,x:number,z:number,hint:string]>;
 /** Only floors drawn from a single image need a painting. */
 painting?:string;
 /** Paired local sigils on disconnected pieces of the same painting. */
 crossings?:[string,string][];
 inspect?:Record<string,Rect>;
 rooms?:Record<string,Room>;
 paths:[string,string,...[number,number][]][];
 blocked:[number,number,number,number][];
}
export type ExpeditionStep=Point&{transfer?:boolean};

/** The two cliffs and the island in the imperial road each have a direct
 * sigil to the others. The void is never a valid navigation destination. */
export function expeditionRoute(plan:ExpeditionPlan,nav:Navigation,from:Point,to:Point):ExpeditionStep[]{
 if(nav.blocked(to,.32))return [];
 const route=nav.path(from,to);
 if(route.length||!plan.crossings)return route;
 const pin=(id:string)=>({x:plan.sites[id][1],z:plan.sites[id][2]});
 for(const [a,b] of plan.crossings){
  for(const [start,end] of [[a,b],[b,a]]){
   const approach=nav.path(from,pin(start));
   if(!approach.length)continue;
   const onward=nav.path(pin(end),to);
   if(onward.length)return [...approach,{...onward[0],transfer:true},...onward.slice(1)];
  }
 }
 return [];
}

export const expeditionNames:Record<string,string>={
 '3':'风暴河湾','31':'雾灯外海','32':'听骨湿地','33':'潮闸船坞','34':'沉钟禁域',
 '4':'灰烬王城','50':'诸城平原','51':'赤焰山脉','6':'黑冠城域','70':'永夜荒原','71':'破碎皇道','80':'王冠深域','81':'永夜王庭','82':'葬日龙狱'
};
export const riverMaps=['3','31','32','33','34'];
export function riverArea(id:string){return id.startsWith('expedition-')&&riverMaps.includes(id.slice(11).split('/')[0]);}
export const expeditionOrder=[...riverMaps,'4','50','51','6','70','71','80','81','82'];
// Named landings follow the survey's chapter order and both ascents to the court.
const links=[
 // The coast is a mesh: the lighthouse and the marsh each have a separate
 // return. The landing at the bell hall goes inside, and the sluice is a back exit.
 ['3','2','31','A'],['3','s4','31','T'],['3','s8','32','A'],['3','14','32','T'],
 ['3','12','33','A'],['3','11','33','T'],['31','R','33','S'],['32','Q','33','D'],
 ['3','8','34','A'],['33','N','34','Q'],
 ['34','T','4','1'],['4','10','50','1'],['50','9','51','5'],['51','12','6','1'],['6','13','70','1'],
 ['70','5','71','6'],['71','11','80','1'],['80','6','81','7'],
 ['80','14','81','15'],['81','15','82','1']
];
export function passages(key:string,regions=expeditionOrder){
 return links.filter(([a,,b])=>key===a||key===b).map(([a,i,b,j])=>({
  site:key===a?i:j,region:key===a?b:a,arrival:key===a?j:i
 })).filter(g=>regions.includes(g.region));
}
export function riverPassages(area:string){
 return passages(area.slice('expedition-'.length),riverMaps);
}
export function expeditionArea(key:string,plan:ExpeditionPlan,arrival=plan.spawn):AreaDef{
 const {width,depth}=plan;
 const point=(id:string)=>({x:plan.sites[id][1],z:plan.sites[id][2]});
 const objects=Object.entries(plan.sites).map(([id,[label,x,z,description]])=>({id,x,z,label,description,action:'inspect',radius:3}));
 const obstacles=plan.blocked.map(([left,top,w,h])=>({
  x:(left+w/2-width)/2,z:(top+h/2-depth)/2,width:w/2,depth:h/2,height:2
 }));
 // Passages resolve to a named landing in the destination plan when it loads.
 // They deliberately have no auto trigger: approaching the return point is safe.
 return {id:'expedition-'+key,name:plan.name,subtitle:plan.name,kind:key.includes('/')?'interior':key==='34'||key==='80'||key==='4'?'underground':'wild',
  palette:key==='32'?'marsh':key==='50'?'meadow':key==='70'?'marsh':'stone',width,depth,spawn:point(arrival),atlas:{x:0,z:0},
  exits:[],objects,obstacles,buildings:[],enemies:[]};
}
/** Rectangles and foot anchors are surveyed on the 1536 x 1024 indoor paintings.
 * The same transform is used for pathfinding, map pins and the contact shadow. */
type Room=[style:keyof typeof layouts,name:string,first:string,second:string,third:string]|[style:PalaceFloor,name:string];
export type ExpeditionRoom={site:string;room:Room;parent?:ExpeditionRoom};
export function roomKey(region:string,room?:ExpeditionRoom):string{
 return room?roomKey(region,room.parent)+'/'+room.site:region;
}
type Rect=[left:number,top:number,right:number,bottom:number];
type Layout={walls:Rect[];finds:[label:string,x:number,y:number,hit:Rect][]};
const layouts={
 derelict:{
  walls:[[0,0,1536,347],[0,0,78,1024],[1450,0,1536,1024],[0,950,1536,1024],
   [240,310,568,382],[148,473,466,746],[340,663,500,788],[1262,302,1456,456],[1252,522,1459,789]],
  finds:[['积灰的炉台',443,442,[238,128,570,385]],['破桌',561,613,[140,451,498,742]],['旧床',1189,447,[1241,211,1450,480]]]
 },
 herbs:{
  walls:[[0,0,1536,345],[0,0,78,1024],[1455,0,1536,1024],[0,954,1536,1024],
   [240,326,566,380],[145,471,482,747],[357,657,523,792],[1250,300,1458,463],[1250,531,1476,806]],
  finds:[['药锅',438,433,[238,137,571,380]],['草药桌',565,612,[142,458,492,745]],['病床',1189,447,[1241,211,1450,480]]]
 },
 gears:{
  walls:[[0,0,1536,348],[0,0,73,1024],[1453,0,1536,1024],[0,932,1536,1024],
   [66,581,405,880],[995,390,1429,572],[1282,298,1462,794],[1231,712,1460,890]],
  finds:[['绞盘',1148,670,[999,352,1299,572]],['零件箱',492,713,[72,544,411,882]],['工单',965,386,[904,199,1161,359]]]
 },
 gilded:{
  walls:[[0,0,1536,335],[0,0,78,1024],[1456,0,1536,1024],[0,931,1536,1024],
   [75,277,176,440],[258,290,363,397],[147,439,303,825],[1245,437,1396,825],[1376,274,1472,377]],
  finds:[['金箔文书',383,623,[145,400,304,823]],['漆盒',1156,616,[1243,393,1398,821]],['雕花书橱',727,396,[177,83,1232,340]]]
 },
 crypt:{
  walls:[[0,0,1536,308],[0,0,74,1024],[1460,0,1536,1024],[0,926,1536,1024],
   [275,482,548,651],[986,406,1258,562],[990,614,1262,781],[1332,288,1460,417]],
  finds:[['空棺',389,704,[263,476,564,660]],['船纹石棺',936,577,[983,397,1265,782]],['葬簿',1364,472,[1328,222,1468,423]]]
 },
 house:{
  walls:[[0,0,1536,349],[0,0,78,1024],[1455,0,1536,1024],[0,954,1536,1024],
   [239,335,578,379],[149,471,463,733],[369,659,516,781],[1266,300,1458,470],[1250,536,1476,785]],
  finds:[['炉火',438,423,[238,137,571,380]],['餐桌',561,612,[142,458,492,736]],['床边',1189,447,[1241,211,1450,480]]]
 },
 store:{
  walls:[[0,0,1536,348],[0,0,73,1024],[1453,0,1536,1024],[0,932,1536,1024],
   [86,624,389,860],[134,571,304,630],[1001,426,1442,563],[1297,288,1463,780],[1253,711,1460,890]],
  finds:[['盐袋',1180,781,[1252,697,1456,895]],['货箱',452,714,[78,554,414,874]],['货簿',1099,383,[1090,222,1323,362]]]
 },
 lamp:{
  walls:[[0,0,1536,315],[0,0,68,1024],[1466,0,1536,1024],[0,943,1536,1024],
   [62,296,234,721],[227,282,344,368],[1241,292,1472,459],[1272,443,1468,701],
   [583,361,954,656],[654,636,892,688],[65,886,150,944],[1384,886,1474,944]],
  finds:[['灯座',760,731,[575,190,960,690]],['塔梯',291,590,[43,105,254,714]],['海图',1192,547,[1254,290,1475,701]]]
 },
 archive:{
  walls:[[0,0,1536,324],[0,0,78,1024],[1456,0,1536,1024],[0,931,1536,1024],
   [75,276,156,431],[264,289,372,392],[152,442,295,818],[1248,437,1386,817],[1382,279,1472,370]],
  finds:[['封蜡',363,630,[152,404,296,823]],['旧卷',1171,607,[1249,393,1392,818]],['索引柜',727,380,[177,83,1232,326]]]
 }
} satisfies Record<string,Layout>;

export function interiorPlan({room}:ExpeditionRoom):ExpeditionPlan{
 if(room.length===2)return palacePlan(...room);
 const [style,name,...notes]=room;
 const width=18,depth=16,sx=width/1536,sy=depth/1024;
 const {walls,finds}=layouts[style];
 const sites:ExpeditionPlan['sites']={out:['出口',0,5.35,'可从这里返回门外。']};
 const inspect:Record<string,Rect>={};
 finds.forEach(([label,x,y,[l,t,r,b]],i)=>{
  const id='clue'+i;
  sites[id]=[label,x*sx-width/2,y*sy-depth/2,notes[i]];
  inspect[id]=[l*sx-width/2,t*sy-depth/2,r*sx-width/2,b*sy-depth/2];
 });
 const blocked:ExpeditionPlan['blocked']=walls.map(([x,y,r,b])=>[x*sx*2,y*sy*2,(r-x)*sx*2,(b-y)*sy*2]);
 return {name,width,depth,sites,inspect,spawn:'out',blocked,paths:[],painting:'expedition/interiors/'+style};
}
