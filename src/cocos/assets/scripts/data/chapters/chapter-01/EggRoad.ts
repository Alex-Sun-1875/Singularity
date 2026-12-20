import type {AreaDef,InteractionDef} from '../../../core/Contracts';
import type {GameState} from '../../../core/GameSession';
import type {NavigationTarget} from '../../../automation/common/Automation';
import {evidence,object,p} from '../../world/AreaDefinitions';
import {BORDER_AREAS} from './Areas';

export const EGG_ORDER='egg-road-order',EGG_DELIVERY='egg-road-delivery';
export const ESCORT_PAY={advance:5,balance:15} as const;
type Member=readonly [template:string,x:number,z:number];
export interface RoadStop {
 id:string;clue:InteractionDef;level:number;packs:Member[][];
}
const pup='BEAST_BRUSH_PUP',fang='BEAST_RED_FANG',spit='BEAST_MOSS_SPITTER',boar='BEAST_BRAMBLE_BOAR';

// Keep story order independent of road order. Players may take any open path to the next clue.
const order={...evidence(EGG_ORDER,'接下弥菈的护送委托',-2.05,-.3,'弥菈把五枚金币推过桌面。“护送我和包裹去关外驯兽营。到了再给十五枚。路上别把它交给别人。”'),radius:1.8};
export const stops:readonly RoadStop[]=[
 {id:'S01',level:1,packs:[[[pup,63,-38],[pup,65,-40]]],
  clue:{...evidence('egg-road-cart','扶起车边的赫莎',6,-3,'赫莎握住你的手站起来。“我见过兽潮。可这回，狼从我腿边跑过去，连头都没回。那头白鹿往南边的鹿角湾去了。”'),actor:'hesha',actorModel:'npc-linna'}},
 {id:'S02',level:1,packs:[[[pup,-14,18],[pup,-11,17]],[[fang,34,-4],[pup,37,-3]]],
  clue:{...evidence('egg-road-bridge','查看白鹿脚下的倒影',-38,-26.2,'你解开缠住鹿角的缆绳。白鹿退了半步，水里的铁门却纹丝不动。门缝里伸出一只苍白的手。白鹿用角尖划破倒影，奔向东边的树林。'),departAfterInspect:2.5}},
 {id:'S19',level:2,packs:[[[fang,-37,0],[pup,-35,2]],[[pup,23,6],[spit,26,5]],[[fang,45,-6],[pup,47,-4]]],
  clue:evidence('egg-road-tracks','辨认交叠的足迹',-5,3,'狼爪、蹄印、野兔的后足，全都朝着白桦林那头的磨坊。追在它们身后的东西，没在泥里留下一枚脚印。')},
 {id:'S07',level:2,packs:[[[pup,0,-39],[spit,3,-41]],[[fang,-18,6],[pup,-16,4]],[[boar,-53,5],[pup,-56,4]]],
  clue:evidence('egg-road-rope','放下磨坊吊索',-42,31.5,'你松开绞盘，把吊索放到水轮下。一个满身泥水的孩子抓住绳子。弥菈搁下包裹，帮你把他拉上岸。孩子说，守门人在裂隘关等最后一辆车。')},
 {id:'S10',level:3,packs:[[[fang,45,0],[fang,43,2]],[[boar,18,9],[spit,20,11]],[[fang,2,-41],[pup,5,-41],[spit,6,-43]]],
  clue:evidence('egg-road-gate','查看守门人的路条',0,26,'路条上留着一枚狼爪印。墨还没干。守门人指向山坡下的灯火。“驯兽师把最后一盏灯留给你们了。”')},
 {id:'S09',level:1,packs:[],
  clue:{...evidence(EGG_DELIVERY,'在灯下与弥菈交差',32,23,'弥菈数好余款。夜祈拆开布包，把蛋举到灯前。“是龙蛋。”薄壳里，一对小小的翅膀舒展开来。咚、咚、咚。'),actor:'mira',staffPosition:p(33,24)}},
];
// A short fight on the high road, then a quiet approach past the watchtower.
export const roadHunts:readonly Omit<RoadStop,'clue'>[]=[
 ...stops,{id:'S08',level:2,packs:[[[fang,41,4],[pup,39,6]]]},
 {id:'S11',level:1,packs:[]},
];
export const escortSteps=[{id:'S01-T1',clue:order},...stops].map(({id:area,clue})=>({
 area,id:clue.id,label:clue.label,story:BORDER_AREAS[area].subtitle,
}));

export function borderCampaignLevels(){
 return Object.values(BORDER_AREAS).map(area=>{
   const step=escortSteps.find(row=>row.area===area.id),level=stops.find(stop=>stop.id===area.id)?.level??1;
   return {id:area.id,region:area.id.startsWith('U1-')?'U1':'R1',name:area.name,kind:area.kind,encounter:'',
    objective:step?.label??'',reward:'',route:step?.story??area.subtitle,recommendedLevel:[level,level],encounterLevel:level};
 });
}

export function installEggRoad(areas:Record<string,AreaDef>){
 const inn=areas['S01-T1'];
 inn.objects.push(order);
 for(const {id,clue,level} of stops){
  const area=areas[id];
  area.objects.push(clue);
  area.recommendedLevel=level;
  area.checkpoint=true;
 }
 // Every entrance to the camp needs the same pass, including both shortcuts.
 for(const area of Object.values(areas))for(const exit of area.exits){
  const requires=area===inn?EGG_ORDER:area.id==='S01'&&!exit.doorway?'egg-road-cart':
   exit.to==='S09'?'egg-road-gate':exit.to==='S10'&&area.id!=='S09'?'egg-road-rope':undefined;
  if(requires){exit.requires=requires;exit.storyGate=true;}
 }
 areas.S09.objects.push(object('camp-nightqi','夜祈 · 猎装与补给','merchant',37,22,'夜祈挑亮灯芯。“进来吧，今夜不用再赶路了。”',{actor:'nightqi',merchant:'nightqi'}));
}

export function eggRoadTarget(state:GameState,areas:Record<string,AreaDef>):NavigationTarget|undefined{
 const pending=escortSteps.find(step=>!state.flags[step.id]);
 if(!pending)return;
 const clue=areas[pending.area]?.objects.find(o=>o.id===pending.id);
 if(clue)return {area:pending.area,point:clue,objectId:clue.id,label:clue.label,stageId:pending.id};
}
