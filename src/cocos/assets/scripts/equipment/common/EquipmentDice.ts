import {equipmentRandomWord as word} from './EquipmentRandom';
import {treasureEquipmentSourceLabel} from '../../treasure/common/TreasureRules';
import {EQUIPMENT,equipmentGrowthStats,equipmentPowerMultiplier,equipmentWeaponStrength,equipmentAttackRange} from '../data/Equipment';
import {COMBAT_BALANCE,PROFESSION_ARMOR,PROFESSION_REMATCH_ARMOR,attributeBenefit,defensePenetration,offensiveAttributeMultiplier,primaryAttack,attackRoll,type AttackRange,type DefenseRatings} from '../../combat/data/CombatBalance';
import {GROWING_EQUIPMENT,growingStats} from '../data/GrowingEquipment';
import {lifecycleGroup} from '../data/EquipmentLifecycle';
import {itemForgingBonus,itemForgingView} from '../../crafting/common/EquipmentForging';
import {freshForgingBonus,type RandomForgingBonus} from '../../crafting/data/EquipmentForging';
import type {EnemyDamageElement} from '../../combat/data/EnemyCombat';
import {itemGemBonus,equippedGemBonus} from '../../gems/common/GemWorkshop';
import {baseMaxHp,characterAttribute,type Attribute} from '../../progression/common/Progression';
import type {GameState} from '../../core/GameSession';
import type {DiceView} from '../../progression/common/SkillChecks';
import {CAMPAIGN_MAX_LEVEL} from '../../progression/data/CampaignProgression';
import {redemptionEquipmentSourceLabel} from '../../redemption/common/RedemptionLedger';

export interface GearBonus {maxHp:number;armor:number;power:number}
export interface EquipmentRoll {item:string;source:string;level:number;face:number|null;claimed:boolean}
export type EquipmentRollBook=Record<string,EquipmentRoll>;
export interface GearOutcome {name:string;bonus:GearBonus;upgrade:string|null;description:string}
export interface EquipmentDiceView {item:string;level:number;face:number|null;outcome:GearOutcome|null;possibleUpgrade:string|null;upgradeOwned:boolean;bonus:GearBonus;acquisitionSource?:string}
const EMPTY:GearBonus={maxHp:0,armor:0,power:0};
export const GEAR_GRADES=['普通','精良','稀有','史诗','传奇','神器'];
export {equipmentRandomWord} from './EquipmentRandom';
export function equipmentFace(seed:number,r:EquipmentRoll){return word(seed,`gear:${r.item}:${r.source}:face`)%6+1;}
export function equipmentUpgrade(seed:number,r:EquipmentRoll):string|null {
 const base=EQUIPMENT[r.item];if(!base||GROWING_EQUIPMENT[r.item])return null;
 const grade=GEAR_GRADES.indexOf(base.quality),pool=Object.values(EQUIPMENT).filter(d=>
  (base.lifecycleGroup?!!d.lifecycleGroup&&lifecycleGroup(d.lifecycleGroup)?.route==='battle'&&d.chapter===base.chapter&&(d.requiredLevel??1)<=r.level&&d.weaponFamily===base.weaponFamily:/^D[RUE]/.test(d.id)&&d.level<=r.level)
  &&!GROWING_EQUIPMENT[d.id]&&d.kind===base.kind&&d.slot===base.slot&&GEAR_GRADES.indexOf(d.quality)>grade);
 if(!pool.length)return null;const next=Math.min(...pool.map(d=>GEAR_GRADES.indexOf(d.quality))),choices=pool.filter(d=>GEAR_GRADES.indexOf(d.quality)===next).sort((a,b)=>a.id.localeCompare(b.id));
 return choices[word(seed,`gear:${r.item}:${r.source}:upgrade`)%choices.length].id;
}
export function equipmentOutcome(seed:number,r:EquipmentRoll):GearOutcome|null {
 if(r.face===null)return null;const bonus={...EMPTY},scale=1+Math.floor((r.level-1)/10);let name='原装';
 if(r.face===2){name='坚韧';bonus.maxHp=6*scale;}
 if(r.face===3){name='护佑';bonus.armor=2;}
 if(r.face===4){name='锋芒';bonus.power=3;}
 if(r.face===5){name='精铸';bonus.maxHp=8*scale;bonus.power=3;}
 if(r.face===6){name='升格';bonus.maxHp=10*scale;bonus.power=5;}
 const upgrade=r.face===6?equipmentUpgrade(seed,r):null;
 return {name,bonus,upgrade,description:r.face===1?'保持原有品质与效果，基础装备完整保留。':upgrade?'原装备获得额外铸印，并额外发现一件更高品质的同部位装备。':'铸印永久附着在这件装备上，穿戴后生效。'};
}
export function bonusText(b:GearBonus&Partial<RandomForgingBonus>){return [b.maxHp?`最大生命 +${b.maxHp}`:'',b.armor?`护甲 +${b.armor}`:'',b.power?`通用伤害 +${b.power}%`:'',b.criticalChance?`暴击率 +${b.criticalChance}%`:'',b.criticalDamage?`暴击伤害 +${b.criticalDamage}%`:'',b.strength?`力量 +${b.strength}`:'',b.dexterity?`敏捷 +${b.dexterity}`:'',b.intellect?`智力 +${b.intellect}`:'',b.vitality?`体质 +${b.vitality}`:''].filter(Boolean).join('\n');}
export function itemGearBonus(s:GameState,id:string):GearBonus {const r=s.dice?.gear?.[id];return r?.claimed&&r.face!==null?equipmentOutcome(s.seed,r)!.bonus:EMPTY;}
export function equipmentSetBonus(equipped:ReadonlySet<string>){
 const counts:Record<string,number>={};
 for(const id of equipped){const set=EQUIPMENT[id]?.set;if(set)counts[set]=(counts[set]??0)+1;}
 return {power:((counts.ember??0)>=2?1.5:0)+((counts.bell??0)>=2?1.5:0),criticalChance:(counts.wind??0)>=2?1:0};
}
export function equippedGearBonus(s:GameState):RandomForgingBonus {
 const result=freshForgingBonus(),keys=Object.keys(result) as (keyof RandomForgingBonus)[],equipped=new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string'));
 for(const id of equipped){const b=itemGearBonus(s,id),f=itemForgingBonus(s,id);result.maxHp+=b.maxHp;result.armor+=b.armor;result.power+=b.power;for(const key of keys)result[key]+=f[key];}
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
 // Authenticate old saves using their former forging conversion, without double-counting vitality in current gear previews.
 let hp=gear.maxHp+(s.progression.attributeRules===2?baseMaxHp(s.progression,s.combat.family,effectiveAttribute(s,'vitality',gear)):baseMaxHp(s.progression)+4*gear.vitality),oath=0;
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
 attackRoll(equippedAttack(s,attribute,gear).range,word(s.seed,action+':attack'));
export function damageBonus(s:GameState,element:EnemyDamageElement,gear=equippedGearBonus(s)){
 let typed=0;
 for(const id of new Set(Object.values(s.equipment).filter((id):id is string=>typeof id==='string')))typed+=EQUIPMENT[id]?.damageBonuses?.[element]??0;
 const general=gear.power+(EQUIPMENT[s.equipment.weapon]?.kind==='bow'?COMBAT_BALANCE.bowDamageAdjustment:0);
 return {general,typed,multiplier:1+(general+typed)/100};
}
export const combatCriticalChance=(s:GameState,gear=equippedGearBonus(s))=>Math.min(.3,.05+COMBAT_BALANCE.critPerDexterity*attributeBenefit(effectiveAttribute(s,'dexterity',gear))+gear.criticalChance/100);
export const combatCriticalMultiplier=(s:GameState,gear=equippedGearBonus(s))=>Math.min(2.5,1.5+gear.criticalDamage/100);
interface Host {state():GameState;grant(item:string,count:number,source:string):void;recalculate():void;changed():void;emit(type:string,text?:string,extra?:Record<string,unknown>):void}
/** First-acquisition ledger. Old dice records remain valid save evidence. */
export class EquipmentDice {
 constructor(private host:Host){}
 private get s(){return this.host.state();}
 enqueue(item:string,source:string){
  if(!EQUIPMENT[item]||EQUIPMENT[item].kind==='spell'||source.startsWith('gear-upgrade:'))return;
  this.s.dice.gear??={};if(this.s.dice.gear[item])return;
  this.s.dice.gear[item]={item,source,level:this.s.progression.level,face:null,claimed:true};
  this.s.receipts['gear-refine:'+item]=true;
 }
 /** Pending notices already own their equipment. Retire only their acknowledgement. */
 settlePending(){
  let changed=false;
  for(const r of Object.values(this.s.dice.gear??{}))if(!r.claimed){
   r.face=null;r.claimed=true;this.s.receipts['gear-refine:'+r.item]=true;changed=true;
  }
  if(this.s.dice.active?.id.startsWith('gear:')){this.s.dice.active=null;changed=true;}
  if(changed)this.host.changed();
 }
 view():DiceView|null {const a=this.s.dice.active;if(!a?.id.startsWith('gear:'))return null;const r=this.s.dice.gear![a.id.slice(5)],d=EQUIPMENT[r.item];
  return {id:a.id,title:d.name,prompt:d.description,skillLabel:'获得装备',abilityLabel:'装备',dc:0,mode:'normal',modifiers:[],help:null,roll:null,attempt:0,inspiration:this.s.dice.inspiration,canReroll:false,canCancel:false,successText:'装备已放入行囊。',failureText:'',chance:1,gear:{item:r.item,level:this.s.progression.level,face:null,outcome:null,possibleUpgrade:null,upgradeOwned:false,bonus:EMPTY,acquisitionSource:treasureEquipmentSourceLabel(this.s,r.item)??redemptionEquipmentSourceLabel(this.s,r.item)}};
 }
 finish(){const a=this.s.dice.active,r=a?.id.startsWith('gear:')?this.s.dice.gear?.[a.id.slice(5)]:null;if(!r||r.claimed)return;
  // A pending result from an older build must not activate a free random bonus.
  r.face=null;r.claimed=true;this.s.receipts['gear-refine:'+r.item]=true;
  this.s.dice.active=null;this.host.recalculate();this.host.changed();
 }
}
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
export function validateEquipmentDice(value:unknown,seed:number,receipts:Record<string,unknown>,active:any,area?:string){
 const fail=():never=>{throw new Error('无效的装备锻印存档');};
 if(!object(value)||Object.keys(value).length>Object.keys(EQUIPMENT).length)return fail();
 for(const [id,r]of Object.entries(value)){if(!EQUIPMENT[id]||!object(r)||Object.keys(r).sort().join()!=='claimed,face,item,level,source'||r.item!==id||typeof r.source!=='string'||r.source.length>200||!Number.isInteger(r.level)||r.level<1||r.level>CAMPAIGN_MAX_LEVEL||typeof r.claimed!=='boolean'||r.face!==null&&r.face!==equipmentFace(seed,r as EquipmentRoll)||r.claimed!==(receipts['gear-refine:'+id]===true)||r.source!=='initial'&&receipts[`grant:${r.source}:${id}`]!==true)fail();}
 for(const key of Object.keys(receipts))if(key.startsWith('gear-refine:')&&(!value[key.slice(12)]?.claimed||receipts[key]!==true))fail();
 if(active?.id?.startsWith('gear:')){const r=value[active.id.slice(5)];if(!r||r.claimed||area&&active.area!==area||active.sourceId!==r.source||JSON.stringify(active.context)!==JSON.stringify({mode:'normal',modifiers:[],helpDie:false,helpLabel:null})||Object.keys(active).sort().join()!=='area,context,id,sourceId')fail();}
}
export function validateEquipmentOwnership(s:GameState){for(const [id,r]of Object.entries(s.dice?.gear??{})){const source=s.provenance[id];if(!s.inventory[id]||r.level>s.progression.level||source!==r.source&&source!==`${r.source}:owned:${id}`)throw new Error('无效的装备锻印来源');}}
export function validEquipmentUpgrade(s:GameState,id:string,source:string){const base=source.slice(13),r=s.dice?.gear?.[base];return source.startsWith('gear-upgrade:')&&!!r?.claimed&&r.face===6&&equipmentOutcome(s.seed,r)?.upgrade===id&&s.receipts['gear-refine:'+base]===true;}
