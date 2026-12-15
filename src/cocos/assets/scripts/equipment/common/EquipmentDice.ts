import {hasLuckyRing,LUCKY_RING} from '../data/FieldQuestEquipment';
import {equipmentRandomWord} from './EquipmentRandom';
import {EQUIPMENT,equipmentGrowthStats,equipmentPowerMultiplier,equipmentWeaponStrength,equipmentAttackRange} from '../data/Equipment';
import {COMBAT_BALANCE,PROFESSION_ARMOR,PROFESSION_REMATCH_ARMOR,attributeBenefit,defensePenetration,offensiveAttributeMultiplier,primaryAttack,attackRoll,type AttackRange,type DefenseRatings} from '../../combat/data/CombatBalance';
import {GROWING_EQUIPMENT,growingStats} from '../data/GrowingEquipment';
import {itemForgingBonus,itemForgingView} from '../../crafting/common/EquipmentForging';
import {freshForgingBonus,type RandomForgingBonus} from '../../crafting/data/EquipmentForging';
import type {EnemyDamageElement} from '../../combat/data/EnemyCombat';
import {itemGemBonus,equippedGemBonus} from '../../gems/common/GemWorkshop';
import {baseMaxHp,characterAttribute,type Attribute} from '../../progression/common/Progression';
import type {GameState} from '../../core/GameSession';
import {CAMPAIGN_MAX_LEVEL} from '../../progression/data/CampaignProgression';

export interface EquipmentRoll {item:string;source:string;level:number;face:null;claimed:true}
export type EquipmentRollBook=Record<string,EquipmentRoll>;
export const GEAR_GRADES=['普通','精良','稀有','史诗','传奇','神器'];
export {equipmentRandomWord} from './EquipmentRandom';
export function equipmentSetBonus(equipped:ReadonlySet<string>){
 const counts:Record<string,number>={};
 for(const id of equipped){const set=EQUIPMENT[id]?.set;if(set)counts[set]=(counts[set]??0)+1;}
 return {power:((counts.ember??0)>=2?1.5:0)+((counts.bell??0)>=2?1.5:0),criticalChance:(counts.wind??0)>=2?1:0};
}
export function equippedGearBonus(s:GameState):RandomForgingBonus {
 const result=freshForgingBonus(),keys=Object.keys(result) as (keyof RandomForgingBonus)[],equipped=new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string'));
 for(const id of equipped){const f=itemForgingBonus(s,id);for(const key of keys)result[key]+=f[key];}
 // Gem crystal units and item weights are resolved once by the gem domain.
 const gems=equippedGemBonus(s);for(const key of keys)if(key!=='power')result[key]+=gems[key];
 const sets=equipmentSetBonus(equipped);result.criticalChance+=sets.criticalChance;result.power+=sets.power;
 for(const key of keys)result[key]=Math.round(result[key]*1e6)/1e6;
 return result;
}
const JEWELRY_RESISTANCE=[2,3,5,7,9,11];
const ITEM_AFFINITY:Readonly<Record<string,Partial<Omit<DefenseRatings,'armor'>>>>={
 A03:{fire:5},'DR3-01':{fire:3},'DU1-01':{fire:3},
 J06:{lightning:-3,arcane:8},
};
export function itemResistance(id:string):Omit<DefenseRatings,'armor'>{
 const item=EQUIPMENT[id],affinity=ITEM_AFFINITY[id];
 const base=item&&(item.kind==='ring'||item.kind==='necklace')?(JEWELRY_RESISTANCE[GEAR_GRADES.indexOf(item.quality)]??0):0;
 return {fire:base+(affinity?.fire??0),lightning:base+(affinity?.lightning??0),arcane:base+(affinity?.arcane??0)};
}
export function equippedDefense(s:GameState,gear=equippedGearBonus(s),storyRematch=false):DefenseRatings{
 const family=s.combat.family;
 const training=storyRematch?PROFESSION_REMATCH_ARMOR[family??'WAR']:family?PROFESSION_ARMOR[family]:undefined;
 const professionArmor=training?training.perPoint*attributeBenefit(effectiveAttribute(s,training.attribute,gear)):0;
 const armor=COMBAT_BALANCE.armorPerVitality*attributeBenefit(effectiveAttribute(s,'vitality',gear))+professionArmor;
 const resistancePerPoint=COMBAT_BALANCE.resistancePerIntellect+(!storyRematch&&family==='THU'?COMBAT_BALANCE.thunderResistancePerIntellect:0);
 const resistance=resistancePerPoint*attributeBenefit(effectiveAttribute(s,'intellect',gear));
 const defense={armor:gear.armor+armor,fire:resistance,lightning:resistance,arcane:resistance};
 for(const id of new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string'))){
  const resistance=itemResistance(id);
  defense.armor+=EQUIPMENT[id]?.armor??0;
  defense.fire+=resistance.fire;defense.lightning+=resistance.lightning;defense.arcane+=resistance.arcane;
 }
 return defense;
}
/** Permanent health before pet modifiers. Accessory growth and socket health
 * come from the same ledger as combat and loadout previews. */
export function equippedMaxHealth(s:GameState,gear=equippedGearBonus(s)):number{
 let hp=gear.maxHp+baseMaxHp(s.progression,s.combat.family,effectiveAttribute(s,'vitality',gear)),oath=0;
 for(const id of new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string'))){
  hp+=GROWING_EQUIPMENT[id]?growingStats(id,s.progression.level).maxHp:EQUIPMENT[id]?.maxHp??0;
  if(EQUIPMENT[id]?.set==='oath')oath++;
 }
 return hp+(oath>=2?8:0);
}
export const equippedPenetration=(s:GameState)=>defensePenetration(equipmentWeaponStrength(s.equipment.weapon,s.progression.level));
export const equippedPowerMultiplier=(s:GameState,gear=equippedGearBonus(s))=>equipmentPowerMultiplier(s.equipment.weapon,s.progression.level)*(1+gear.power/100);
export function equipmentAttributeBonus(s:GameState,attribute:Attribute,gear=equippedGearBonus(s)){let value=gear[attribute];for(const id of new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string')))if(EQUIPMENT[id]?.growthAttribute===attribute)value+=equipmentGrowthStats(id,s.progression.level).attribute;return value;}
export const effectiveAttribute=(s:GameState,attribute:Attribute,gear=equippedGearBonus(s))=>characterAttribute(s.progression,attribute)+equipmentAttributeBonus(s,attribute,gear);
export const equippedAttributeMultiplier=(s:GameState,attribute:Attribute,gear=equippedGearBonus(s))=>offensiveAttributeMultiplier(effectiveAttribute(s,attribute,gear));
export function weaponAttackExtras(s:GameState,weapon:string){
 return {enhancementAttack:itemForgingView(s,weapon)?.rank??0,gemsAttack:itemGemBonus(s,weapon).power};
}
export function equippedAttack(s:GameState,attribute:Attribute,gear=equippedGearBonus(s)){
 const weapon=s.equipment.weapon,level=s.progression.level,weaponRange=equipmentAttackRange(weapon,level);
 const levelAttack=level+9,attributeAttack=primaryAttack(effectiveAttribute(s,attribute,gear));
 const {enhancementAttack,gemsAttack}=weaponAttackExtras(s,weapon);
 const fixed=levelAttack+attributeAttack+enhancementAttack+gemsAttack;
 const range:AttackRange=[fixed+weaponRange[0],fixed+weaponRange[1]];
 return {range,levelAttack,attributeAttack,enhancementAttack,gemsAttack,weaponRange};
}
export const attackForAction=(s:GameState,attribute:Attribute,action:string,gear=equippedGearBonus(s))=>
 attackRoll(equippedAttack(s,attribute,gear).range,equipmentRandomWord(s.seed,action+':attack'));
export function damageBonus(s:GameState,element:EnemyDamageElement,gear=equippedGearBonus(s)){
 let typed=0;
 for(const id of new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string')))typed+=EQUIPMENT[id]?.damageBonuses?.[element]??0;
 const general=gear.power;
 return {general,typed,multiplier:1+(general+typed)/100};
}
export const combatCriticalChance=(s:GameState,gear=equippedGearBonus(s))=>Math.min(.3,.05+COMBAT_BALANCE.critPerDexterity*attributeBenefit(effectiveAttribute(s,'dexterity',gear))+gear.criticalChance/100);
// Casts retain the capped base multiplier. Double the resolved hit only after
// mitigation and rounding, so an odd critical hit also doubles exactly.
export const baseCriticalMultiplier=(s:GameState,gear=equippedGearBonus(s))=>Math.min(2.5,1.5+gear.criticalDamage/100);
export const finalCriticalFactor=(s:GameState,castGear?:readonly string[])=>
 (castGear?castGear.includes(LUCKY_RING):hasLuckyRing(s.equipment))?2:1;
export const combatCriticalMultiplier=(s:GameState,gear=equippedGearBonus(s))=>baseCriticalMultiplier(s,gear)*finalCriticalFactor(s);
/** Record each item's first acquisition. */
export function recordEquipmentAcquisition(s:GameState,item:string,source:string):void {
 if(!EQUIPMENT[item]||EQUIPMENT[item].kind==='spell'||s.dice.gear[item])return;
 s.dice.gear[item]={item,source,level:s.progression.level,face:null,claimed:true};
 s.receipts['gear-refine:'+item]=true;
}
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
export function validateEquipmentDice(value:unknown,receipts:Record<string,unknown>){
 const fail=():never=>{throw new Error('无效的装备锻印存档');};
 if(!object(value)||Object.keys(value).length>Object.keys(EQUIPMENT).length)return fail();
 for(const [id,r]of Object.entries(value)){if(!EQUIPMENT[id]||!object(r)||Object.keys(r).sort().join()!=='claimed,face,item,level,source'||r.item!==id||typeof r.source!=='string'||r.source.length>200||!Number.isInteger(r.level)||r.level<1||r.level>CAMPAIGN_MAX_LEVEL||r.claimed!==true||r.face!==null||receipts['gear-refine:'+id]!==true||r.source!=='initial'&&receipts[`grant:${r.source}:${id}`]!==true)fail();}
 for(const key of Object.keys(receipts))if(key.startsWith('gear-refine:')&&(!value[key.slice(12)]?.claimed||receipts[key]!==true))fail();
}
export function validateEquipmentOwnership(s:GameState){for(const [id,r]of Object.entries(s.dice?.gear??{})){const source=s.provenance[id];if(!s.inventory[id]||r.level>s.progression.level||source!==r.source&&source!==`${r.source}:owned:${id}`)throw new Error('无效的装备锻印来源');}}
