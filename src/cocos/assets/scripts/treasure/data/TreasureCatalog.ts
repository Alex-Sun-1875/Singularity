import type {AreaDef,InteractionDef,Point} from '../../core/Contracts';
import type {SkillCheckDefinition} from '../../progression/data/SkillChecks';
import {treasureText as T,type TreasureTextKey} from '../locales/TreasureText';
import {CHAPTER_EXPEDITIONS,expeditionChestId,expeditionClueId,expeditionEventId,expeditionPoint} from '../../chapters/chapter-02/data/ChapterExpeditions';
import {HIGHLAND_BLUEPRINT_CACHES,type HighlandBlueprintCache} from '../../chapters/chapter-02/data/HighlandBlueprints';

export type ChestTier=1|2|3|4|5;
export type TreasureMethod='survey'|'disarm'|'lock'|'force'|'spot';
export interface ChestDef {id:string;area:string;chapter:1|2;tier:ChestTier;hidden:boolean;trap:boolean;breakable:boolean;chain?:string;sealed?:boolean;blueprint?:HighlandBlueprintCache;at:Point}
export interface TreasureClue {id:string;area:string;chapter?:1|2;name:TreasureTextKey;text:TreasureTextKey;at:Point;searchHint?:TreasureTextKey;mechanism?:{controlEvent:string;clearEvent:string}}
export interface TreasureLead {
 title:TreasureTextKey;direction:TreasureTextKey;nearby:TreasureTextKey;
 event:{id:string;choice?:string;hint:TreasureTextKey};eventOnly?:true;
}
export interface TreasureTrail {id:string;chapter:1|2;name:TreasureTextKey;chest:string;lead?:TreasureLead;blueprint?:HighlandBlueprintCache;mainStory?:true;clues:TreasureClue[]}
export const CHEST_NAMES:Record<ChestTier,TreasureTextKey>={1:'bronze',2:'silver',3:'gold',4:'dragon',5:'divine'};
export const CHEST_RANKS:Record<ChestTier,string>={1:'Ⅰ',2:'Ⅱ',3:'Ⅲ',4:'Ⅳ',5:'Ⅴ'};
export const CHEST_DC:Record<ChestTier,number>={1:8,2:10,3:13,4:16,5:20};
export const TREASURE_POLICY={initialTools:3,toolBundle:3,toolPrice:15,kitPrice:60,passiveRadius:5,leadRadius:6,trapHpFraction:.08} as const;
// Walkable pockets beside the actual warehouses, rock cuts and workrooms.
// Keep the site ID so existing clues, rolls and loot receipts follow the chest.
export const CHESTS:ChestDef[]=[
 {id:'town-supplies',area:'S01',chapter:1,tier:1,hidden:false,trap:false,breakable:true,at:{x:26,z:-32}},
 {id:'ferry-iron',area:'S02',chapter:1,tier:2,hidden:false,trap:false,breakable:true,at:{x:-37,z:24}},
 {id:'grave-cache',area:'S03',chapter:1,tier:2,hidden:true,trap:false,breakable:true,at:{x:29,z:36}},
 {id:'forest-cache',area:'S04',chapter:1,tier:1,hidden:true,trap:false,breakable:true,at:{x:-47,z:-8}},
 {id:'military-pay',area:'S07',chapter:1,tier:3,hidden:true,trap:true,breakable:true,chain:'military',at:{x:-45,z:32}},
 {id:'quarry-cache',area:'S13',chapter:1,tier:3,hidden:false,trap:true,breakable:true,at:{x:43,z:-33}},
 {id:'highland-supplies',area:'H01',chapter:2,tier:1,hidden:false,trap:false,breakable:true,at:{x:-46,z:29}},
 {id:'worksite-cache',area:'H04',chapter:2,tier:2,hidden:true,trap:false,breakable:true,at:{x:46,z:29}},
 {id:'miners-legacy',area:'H05',chapter:2,tier:4,hidden:true,trap:true,breakable:true,chain:'forge',at:{x:47,z:29}},
 {id:'pass-cache',area:'H07',chapter:2,tier:3,hidden:false,trap:true,breakable:true,at:{x:-46,z:-27}},
 {id:'gallery-cache',area:'U1-03',chapter:1,tier:2,hidden:true,trap:false,breakable:true,at:{x:25,z:-27}},
 {id:'godforged-reliquary',area:'U1-09',chapter:2,tier:5,hidden:true,trap:true,breakable:false,chain:'oath',sealed:true,at:{x:47,z:29}},
];
export const TREASURE_TRAILS:TreasureTrail[]=[
 {id:'military',chapter:1,name:'military',chest:'military-pay',clues:[
  {id:'military-0',area:'S01',name:'military0',text:'militaryText0',at:{x:6,z:-7}},
  {id:'military-1',area:'S02',name:'military1',text:'militaryText1',at:{x:9,z:-10}},
  {id:'military-2',area:'S07',name:'military2',text:'militaryText2',at:{x:-42,z:21}},
 ]},
 {id:'forge',chapter:2,name:'forge',chest:'miners-legacy',
  lead:{title:'forgeLead',direction:'forgeLeadDirection',nearby:'forgeLeadNearby',event:{id:'side-ledger-settle',choice:'copies',hint:'forgeLeadChoice'}},clues:[
  {id:'forge-0',area:'H01',name:'forge0',text:'forgeText0',at:{x:-8,z:-6}},
  {id:'forge-1',area:'H04',name:'forge1',text:'forgeText1',at:{x:5,z:-16}},
  {id:'forge-2',area:'H05',name:'forge2',text:'forgeText2',at:{x:43,z:20}},
 ]},
 {id:'oath',chapter:2,name:'oath',chest:'godforged-reliquary',
  lead:{title:'oathLead',direction:'oathLeadDirection',nearby:'oathLeadNearby',event:{id:'c1-old-sentinel',hint:'oathLeadTask'}},clues:[
  {id:'oath-0',area:'S13',chapter:1,name:'oath0',text:'oathText0',searchHint:'oathLeadDirection',at:{x:-29,z:14}},
  {id:'oath-1',area:'U1-03',chapter:1,name:'oath1',text:'oathText1',searchHint:'oathGallerySearch',at:{x:5,z:-18}},
  {id:'oath-2',area:'U1-09',name:'oath2',text:'oathText2',searchHint:'oathWinchSearch',at:{x:5,z:-18}},
 ]},
];
for(const {id,clues,chestAt} of CHAPTER_EXPEDITIONS){
 const trail='highland-'+id,chest=expeditionChestId(id),title=`expedition.${id}.title` as const,brief=`expedition.${id}.brief` as const;
 CHESTS.push({id:chest,area:clues[2].area,chapter:2,tier:3,hidden:true,trap:false,breakable:false,chain:trail,sealed:true,at:expeditionPoint(chestAt)});
 TREASURE_TRAILS.push({id:trail,chapter:2,name:title,chest,mainStory:true,
  lead:{title,direction:brief,nearby:brief,eventOnly:true,event:{id:expeditionEventId(id,'brief'),hint:brief}},
  clues:clues.map((clue,index)=>({
   id:expeditionClueId(id,index),area:clue.area,name:`expedition.${id}.clue${index}`,text:`expedition.${id}.text${index}`,at:expeditionPoint(clue.at),
   ...(index?{mechanism:{controlEvent:expeditionEventId(id,'control-'+(index-1)),clearEvent:expeditionEventId(id,'clear-'+(index-1))}}:{}),
  })),
 });
}
for(const blueprint of HIGHLAND_BLUEPRINT_CACHES){
 const {id,piece,area,at,clues}=blueprint;
 CHESTS.push({id,area,chapter:2,tier:3,hidden:true,trap:false,breakable:false,chain:id,sealed:true,blueprint,at:{...at}});
 TREASURE_TRAILS.push({id,chapter:2,name:`blueprint.${piece}.title`,chest:id,blueprint,clues:clues.map((clue,index)=>({
  id:`${id}-${index}`,area:clue.area,name:`blueprint.${piece}.clue${index}`,text:`blueprint.${piece}.text${index}`,searchHint:`blueprint.${piece}.hint${index}`,at:{...clue.at},
 }))});
}
export const chestName=(d:ChestDef)=>d.blueprint?T('blueprintChest'):T('rank',{rank:CHEST_RANKS[d.tier],name:T(CHEST_NAMES[d.tier])});
export const chestObjectId=(id:string)=>`treasure-chest:${id}`;
export const traceObjectId=(id:string)=>`treasure-trace:${id}`;
export const clueObjectId=(id:string)=>`treasure-clue:${id}`;
export const chestSource=(id:string)=>`treasure:${id}`;
export const treasureCheckId=(id:string,method:TreasureMethod)=>`treasure:${id}:${method}`;
export const chestById=(id:string)=>CHESTS.find(d=>d.id===id);
export const trailById=(id:string)=>TREASURE_TRAILS.find(d=>d.id===id);
export const isArtifactTrail=(trail:TreasureTrail)=>!!trail.blueprint||chestById(trail.chest)?.tier===5;
export function isArtifactClue(object:InteractionDef):boolean {
 return object.action==='treasure_clue'&&TREASURE_TRAILS.some(trail=>trail.clues.some(clue=>clue.id===object.eventId)&&isArtifactTrail(trail));
}
export function treasureCheck(id:string):{chest:ChestDef;method:TreasureMethod}|undefined {
 for(const chest of CHESTS)if(!chest.blueprint)for(const method of ['spot','survey','disarm','lock','force'] as const)if(treasureCheckId(chest.id,method)===id)return {chest,method};
 return undefined;
}
export const TREASURE_CHECKS:Record<string,SkillCheckDefinition>={};
for(const d of CHESTS.filter(chest=>!chest.blueprint))for(const method of ['spot','survey','disarm','lock','force'] as const){
 const id=treasureCheckId(d.id,method),skill=method==='spot'?'insight':method==='survey'?'investigation':method==='force'?'athletics':'sleight';
 TREASURE_CHECKS[id]={id,area:d.area,sourceId:chestObjectId(d.id),skill,dc:method==='spot'?10:method==='survey'?Math.max(8,CHEST_DC[d.tier]-2):method==='force'?CHEST_DC[d.tier]+2:CHEST_DC[d.tier],title:T('checkTitle',{name:chestName(d),action:T(method)}),prompt:T((method+'Prompt') as TreasureTextKey),successText:T('success'),failureText:T('failure')};
}

/** Scene coordinates remain content-owned. Runtime collision/navigation are reused. */
export function installTreasure(areas:Record<string,AreaDef>){
 const place=(area:AreaDef,at:Point):Point=>{
  const clear=(p:Point)=>Math.abs(p.x)<area.width/2-3&&Math.abs(p.z)<area.depth/2-3&&!area.obstacles.some(o=>Math.abs(p.x-o.x)<o.width/2+1.6&&Math.abs(p.z-o.z)<o.depth/2+1.6)&&!area.objects.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<3.2)&&!area.exits.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<4);
  if(clear(at))return {...at};
  for(let radius=3;radius<=36;radius+=3)for(let i=0;i<16;i++){const p={x:at.x+Math.cos(i*Math.PI/8)*radius,z:at.z+Math.sin(i*Math.PI/8)*radius};if(clear(p))return p;}
  throw new Error('No safe treasure placement in '+area.id);
 };
 const add=(areaId:string,o:InteractionDef)=>{const area=areas[areaId];if(!area)throw new Error('Unknown treasure area '+areaId);if(area.objects.some(v=>v.id===o.id))return;Object.assign(o,place(area,o));area.objects.push(o);};
 for(const d of CHESTS){add(d.area,{id:chestObjectId(d.id),action:'treasure_chest',label:chestName(d),description:T('lore'),eventId:d.id,radius:1.35,...d.at});const o=areas[d.area].objects.find(o=>o.id===chestObjectId(d.id))!;d.at={x:o.x,z:o.z};if(d.hidden)areas[d.area].objects.push({...o,id:traceObjectId(d.id),action:'treasure_trace',label:T('trace'),description:T('traceBody')});}
 for(const trail of TREASURE_TRAILS)for(const clue of trail.clues){add(clue.area,{id:clueObjectId(clue.id),action:'treasure_clue',label:T(clue.name),description:T(clue.text),eventId:clue.id,radius:1.35,...clue.at});const o=areas[clue.area].objects.find(o=>o.id===clueObjectId(clue.id))!;clue.at={x:o.x,z:o.z};}
}
