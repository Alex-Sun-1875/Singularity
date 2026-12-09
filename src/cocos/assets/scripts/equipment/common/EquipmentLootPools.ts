import type {GameState} from '../../core/GameSession';
import {EQUIPMENT,equipmentStackLimit,isEpicOrHigher} from '../data/Equipment';
import {FIELD_QUEST_ITEMS} from '../data/FieldQuestEquipment';
import {lifecycleBattlePool,type LootStyle} from '../data/EquipmentLifecycle';

const ARTIFACT_POOL=['DG_A01','DG_A03','DG_A04','DG_A05','DG_A02'] as const;
const NAMED_LEGEND_POOL:Record<number,string[]>={1:['DG_L01','DG_L05','L01','L02'],2:['DG_L01','DG_L02','DG_L03','DG_L04']};
/** A permanent ground pile or inventory entry is the saved proof of a unique drop. */
export function equipmentDropBlocked(s:GameState,id:string):boolean{
 const owned=s.inventory[id]??0;
 return owned>=equipmentStackLimit(id)||owned>0&&isEpicOrHigher(EQUIPMENT[id]?.quality)||
  s.receipts[`growing-owned:${id}`]!==undefined||s.receipts[bossDiceReservation(id)]!==undefined||!!s.groundLoot?.some(drop=>drop.item===id);
}
export const bossDiceReservation=(id:string)=>`boss-dice:reserved:${id}`;
function matchesStyle(id:string,style:LootStyle){const item=EQUIPMENT[id];return !item?.weaponFamily||style==='WAR'&&item.kind==='sword'||style==='BOW'&&item.kind==='bow'||style==='FIR'&&item.weaponFamily==='双手火杖'||style==='THU'&&item.weaponFamily==='双手雷杖';}
/** Every random Boss in a chapter uses the same content-owned candidates. */
export function bossRandomPool(chapter:number,tier:number,style:LootStyle):string[]{
 if(tier===3)return [...ARTIFACT_POOL];
 if(tier!==1&&tier!==2)return [];
 const quality=tier===1?'史诗':'传奇',field=FIELD_QUEST_ITEMS.filter(d=>d.chapter===chapter&&d.quality===quality&&matchesStyle(d.id,style)).map(d=>d.id),named=tier===2?(NAMED_LEGEND_POOL[chapter]??[]).filter(id=>matchesStyle(id,style)):[];
 // Creator's loose spread transform concatenates a Set as one object. Convert
 // the deduplicated candidates explicitly so exported builds keep string IDs.
 return Array.from(new Set([...lifecycleBattlePool(chapter,quality,style),...field,...named]));
}
