import {ARTIFACT_POOL} from '../../data/equipment/ItemParameters';
import type {GameState} from '../../core/GameSession';
import {STYLE_WEAPONS} from '../../data/equipment/WeaponPower';
import {EQUIPMENT,equipmentStackLimit,isEpicOrHigher} from '../../data/equipment/Equipment';
import {FIELD_QUEST_ITEMS} from '../../data/equipment/FieldQuestEquipment';
import {lifecycleBattlePool,type LootStyle} from '../../data/equipment/EquipmentLifecycle';

/** A permanent ground pile or inventory entry is the saved proof of a unique drop. */
export function equipmentDropBlocked(s:GameState,id:string):boolean{
 const owned=s.inventory[id]??0;
 return owned>=equipmentStackLimit(id)||owned>0&&isEpicOrHigher(EQUIPMENT[id]?.quality)||
  s.receipts[`growing-owned:${id}`]!==undefined||s.receipts[bossDiceReservation(id)]!==undefined||!!s.groundLoot?.some(drop=>drop.item===id);
}
export const bossDiceReservation=(id:string)=>`boss-dice:reserved:${id}`;
/** Every random Boss in a chapter uses the same content-owned candidates. */
export function bossRandomPool(chapter:number,tier:number,style:LootStyle):string[]{
 if(chapter<=2&&tier===2)return [];
 if(tier===3)return [...ARTIFACT_POOL];
 if(tier!==1&&tier!==2)return [];
 const quality=tier===1?'史诗':'传奇',field=FIELD_QUEST_ITEMS.filter(d=>d.chapter===chapter&&d.quality===quality&&(d.slot!=='weapon'||d.weaponFamily===STYLE_WEAPONS[style].weaponFamily)).map(d=>d.id);
 // Creator's loose spread transform concatenates a Set as one object. Convert
 // the deduplicated candidates explicitly so exported builds keep string IDs.
 return Array.from(new Set([...lifecycleBattlePool(chapter,quality,style),...field]));
}
