import type {AreaDef,InteractionDef} from '../../../core/Contracts';
import type {GameState} from '../../../core/GameSession';
import type {NavigationTarget} from '../../../automation/common/Automation';
import {evidence,object,p} from '../../world/AreaDefinitions';
import {BORDER_FOREMAN,MAIN_STORY_BOSSES} from '../MainStoryBosses';
import {BORDER_AREAS} from './Areas';

export const EGG_ORDER='egg-road-order',EGG_DELIVERY='egg-road-delivery';
export const ESCORT_PAY={advance:5,balance:15} as const;
// These seven old compact save records no longer have authored spawn points.
export const retiredGateHunter=(id:unknown)=>typeof id==='string'&&/^hunt-S10-(?:[01]-[01]|2-[012])$/.test(id);
type Member=readonly [template:string,x:number,z:number];
export interface RoadStop {
 id:string;clue:InteractionDef;level:number;targetXp:number;packs?:Member[][];
 guard?:{id:string;spawn:string;name:string;xp:number};
}
const pup='BEAST_BRUSH_PUP',fang='BEAST_RED_FANG',spit='BEAST_MOSS_SPITTER',boar='BEAST_BRAMBLE_BOAR';
const hound='BEAST_HOUND',mire='BEAST_MIRE_SPITTER';

// Keep story order independent of road order. Players may take any open path to the next clue.
const order={...evidence(EGG_ORDER,'接下弥菈的护送委托',-2.05,-.3,'弥菈把五枚金币推过桌面。“护送我和包裹去关外驯兽营。到了再给十五枚。路上别把它交给别人。”'),radius:1.8};
export const stops:readonly RoadStop[]=[
 {id:'S01',level:1,targetXp:60,packs:[
  [[pup,63,-38],[pup,65,-40],[pup,63.5,-39.5],[pup,65,-38],[pup,62,-40],[pup,64,-41.5],[spit,64,-36.5],[spit,66.5,-39]]],
  clue:{...evidence('egg-road-cart','扶起车边的赫莎',6,-3,'赫莎握住你的手站起来。“我见过兽潮。可这回，狼从我腿边跑过去，连头都没回。那头白鹿往南边的鹿角湾去了。”'),actor:'hesha',actorModel:'npc-linna'}},
 {id:'S02',level:1,targetXp:165,packs:[
  [[pup,-14,18],[pup,-11,17],[pup,-16,16],[pup,-13.5,16.5],[pup,-12.5,18.5],[pup,-14,15],[spit,-12,15.5],[spit,-15.5,14.5]],
  [[fang,34,-4],[pup,37,-3],[pup,35,-1],[pup,35.5,-2.5],[pup,35.5,-4.5],[pup,33.5,-2.5],[spit,37,-1],[spit,37.5,-4.5]]],
  clue:{...evidence('egg-road-bridge','查看白鹿脚下的倒影',-38,-26.2,'你解开缠住鹿角的缆绳。白鹿退了半步，水里的铁门却纹丝不动。门缝里伸出一只苍白的手。白鹿用角尖划破倒影，奔向东边的树林。'),departAfterInspect:2.5}},
 {id:'S19',level:2,targetXp:355,packs:[
  [[fang,-37,0],[pup,-35,2],[pup,-39,3],[pup,-37,2],[pup,-38.5,1.5],[pup,-37.5,3.5],[spit,-35.5,0.5],[spit,-35.5,3.5]],
  [[pup,23,6],[spit,26,5],[fang,25,8],[pup,24.5,6.5],[pup,26.5,6.5],[pup,24.5,4.5],[pup,23,8],[spit,26.5,8.5]],
  [[fang,45,-6],[pup,47,-4],[pup,44,-3],[pup,45.5,-4.5],[pup,45.5,-2.5],[pup,43.5,-4.5],[spit,47,-6],[spit,47.5,-2.5]]],
  clue:evidence('egg-road-tracks','辨认交叠的足迹',-5,3,'狼爪、蹄印、野兔的后足，全都朝着白桦林那头的磨坊。追在它们身后的东西，没在泥里留下一枚脚印。')},
 {id:'S05',level:3,targetXp:645,packs:[
  [[fang,38,9],[pup,41,7],[spit,42,11],[pup,40.5,9],[pup,40,10.5],[pup,39.5,7.5],[pup,42,8.5],[spit,38.5,11]],
  [[boar,-8,11],[pup,-11,9],[fang,-10,14],[pup,-9.5,11.5],[pup,-11,11],[pup,-9.5,9.5],[spit,-8.5,13],[spit,-11.5,12.5]],
  [[fang,4,-27],[spit,6,-30],[pup,8,-26],[pup,6,-27.5],[pup,7.5,-28],[pup,4.5,-28.5],[pup,8,-29.5],[spit,9,-27.5]]],
  clue:evidence('egg-road-birch','取下树根间的白毛',17,8,'白毛沾着磨坊的黑油。风里传来一阵敲击，有人在水轮底下喊救命。')},
 {id:'S07',level:4,targetXp:1120,packs:[
  [[pup,0,-39],[spit,3,-41],[fang,-2,-42],[pup,0.5,-40.5],[pup,0,-42],[pup,-1.5,-40.5],[pup,2,-39.5],[spit,1.5,-42.5]],
  [[fang,-18,6],[pup,-16,4],[spit,-19,3],[pup,-21,7],[pup,-18.5,4.5],[pup,-20,5],[pup,-19.5,6.5],[spit,-16.5,5.5]],
  [[boar,-53,5],[pup,-56,4],[fang,-54,8],[pup,-54.5,5.5],[pup,-56,6],[pup,-52.5,6.5],[spit,-55.5,7.5],[spit,-54.5,3.5]]],
  clue:evidence('egg-road-rope','放下磨坊吊索',-42,31.5,'弥菈搁下包裹，帮你把孩子拉上岸。他指着水轮下的石阶。“他们把最后一辆车扣在石场了。货单还在下面，快去拿！”')},
 {id:'U1-01',level:5,targetXp:1820,
  clue:evidence('egg-road-ledger','核对潮湿的货单',-30,15,'货单上画着一只苍白的手。白鹿的倒影又出现在水里，角尖指向沉钟闸室。弥菈读出末行小字。“奈洛斯守闸，扣车令藏在绞盘下。”')},
 {id:'U1-11',level:6,targetXp:2840,packs:[],guard:{...MAIN_STORY_BOSSES.nailos,name:'沉钟石像鬼·奈洛斯',xp:MAIN_STORY_BOSSES.nailos.firstClearExperience},
  clue:evidence('egg-road-sluice','从绞盘下取出扣车令',-23,31,'石翼沉入水中。扣车令上盖着断镐监工的印，背面是一条从暗仓绕进断链矿廊的路。')},
 {id:'U1-03',level:7,targetXp:4150,
  clue:evidence('egg-road-mine','松开矿梯的锁链',-14,0,'你照着矿工刻下的记号抽出锁销。木梯滑到脚边，断镐监工在井口喝道。“车留下，谁也不许放行！”')},
 {id:'S13',level:8,targetXp:5850,guard:{...BORDER_FOREMAN,name:'断镐监工',xp:920},
  clue:evidence('egg-road-quarry','转动绞把放行车队',-33,15,'拦车的铁索松了。车夫却不敢走。“裂隘关封了。先去铁誓残院取灯油，哨塔的火一亮，我就赶车过关。”')},
 {id:'S12',level:9,targetXp:6800,
  clue:evidence('egg-road-oil','收好檐下的灯油',-12,4,'油碟旁印着一串湿爪印。你灌满油壶，爪印一直延伸到松岬哨塔。')},
 {id:'S11',level:9,targetXp:7980,packs:[
  [['BEAST_THORN_ALPHA',21,5],[hound,24,4],[hound,23,8],[hound,22.5,5.5],[hound,24,6],[hound,21.5,7],[mire,22.5,3.5],[mire,24.5,7.5]],
  [['BEAST_IRON_HIDE',-36,-5],[hound,-39,-7],[mire,-38,-2],[hound,-37.5,-4.5],[hound,-39,-5],[hound,-37.5,-6.5],[hound,-36.5,-3],[mire,-39.5,-3.5]]],
  clue:evidence('egg-road-beacon','点亮哨塔的火盆',-14,18,'山路上响起车铃。关门却在车前轰然落下。莫德兰举起铁锤。“交出包裹，放你们过去。”弥菈抱紧了怀里的布包。')},
 {id:'S10',level:10,targetXp:9850,packs:[],guard:{...MAIN_STORY_BOSSES.mordran,name:'裂隘铁侯·莫德兰',xp:1600},
  clue:evidence('egg-road-gate','查看守门人的路条',0,26,'莫德兰的铁锤落了地。守门人递来一张印着狼爪的路条，指向山坡下的灯火。“车过去了。驯兽师把最后一盏灯留给你们了。”')},
 {id:'S09',level:10,targetXp:10600,packs:[],
  clue:{...evidence(EGG_DELIVERY,'在灯下与弥菈交差',32,23,'弥菈数好余款。夜祈拆开布包，把蛋举到灯前。“是龙蛋。”薄壳里，一对小小的翅膀舒展开来。咚、咚、咚。夜祈递来一把沉钟钥和一封急信。“断岳山驿的撤离名册少了两个人。快去找伊妲。”'),actor:'mira',staffPosition:p(33,24)}},
];
// Omitted packs keep the area's authored hunting grounds. Empty arenas stay clear for duels.
export const roadHunts=[
 ...stops.flatMap(({id,level,packs})=>packs?[{id,level,packs}]:[]),
 {id:'S08',level:4,packs:[
  [[fang,43,15],[pup,40,17],[spit,45,18],[pup,42.5,16.5],[pup,43,18],[pup,44.5,16.5],[pup,41,15.5],[spit,41.5,18.5]],
  [[boar,-20,13],[fang,-22,11],[pup,-23,15],[pup,-22,13],[pup,-21.5,14.5],[pup,-23.5,12.5],[spit,-20.5,11.5],[spit,-20,15]]] as Member[][]},
];
const route:readonly RoadStop[]=[{id:'S01-T1',clue:order,level:1,targetXp:0},...stops];
export const escortSteps=route.map(({id:area,clue,level,targetXp,guard})=>({
 area,id:clue.id,label:clue.label,story:BORDER_AREAS[area].subtitle,level,targetXp,guard,
}));
export function pendingEscortStep(s:Pick<GameState,'flags'>){
 if(s.flags[EGG_DELIVERY])return;
 return escortSteps.find(step=>!s.flags[step.id]||step.guard&&!s.flags['boss_defeated:'+step.guard.id]);
}

export function borderCampaignLevels(){
 return Object.values(BORDER_AREAS).map(area=>{
   const step=escortSteps.find(row=>row.area===area.id),level=stops.find(stop=>stop.id===area.id)?.level??1;
   return {id:area.id,region:area.id.startsWith('U1-')?'U1':'R1',name:area.name,kind:area.kind,encounter:step?.guard?.id??'',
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
   exit.to==='U1-11'?'egg-road-ledger':exit.to==='S09'?'egg-road-gate':exit.to==='S10'&&area.id!=='S09'?'egg-road-beacon':undefined;
  if(requires){exit.requires=requires;exit.storyGate=true;}
 }
 areas.S09.objects.push(object('camp-nightqi','夜祈 · 猎装与补给','merchant',37,22,'夜祈挑亮灯芯。“进来吧，今夜不用再赶路了。”',{actor:'nightqi',merchant:'nightqi'}));
}

export function eggRoadTarget(state:GameState,areas:Record<string,AreaDef>):NavigationTarget|undefined{
 const pending=pendingEscortStep(state);
 if(!pending)return;
 const guard=pending.guard;
 if(guard&&!state.flags['boss_defeated:'+guard.id]){
  const enemy=(state.area===pending.area?state.enemies:areas[pending.area]?.enemies)?.find(e=>e.id===guard.spawn);
  if(enemy)return {area:pending.area,point:enemy,enemyId:enemy.id,label:'击败'+guard.name,stageId:pending.id};
  return;
 }
 const clue=areas[pending.area]?.objects.find(o=>o.id===pending.id);
 if(clue)return {area:pending.area,point:clue,objectId:clue.id,label:clue.label,stageId:pending.id};
}
