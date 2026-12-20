import type {GameSession,GameState} from '../../core/GameSession';
import {resourceProfile} from '../../combat/common/ClassResource';
import {playerCombatAttributes} from '../../combat/common/CombatAccuracy';
import {attackRangeText,defenseRating,ELEMENTS,playerDamageTakenMultiplier,primaryAttack} from '../../data/combat/CombatBalance';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {WEAPON_DAMAGE_BONUS} from '../../data/equipment/WeaponPower';
import {standbyBonus} from '../../pets/common/SpiritContract';
import {weaponCombatFamily} from '../../progression/common/CombatLoadouts';
import {preparationText as t} from '../../progression/locales';
import {combatCriticalChance,combatCriticalMultiplier,equippedDefense} from './EquipmentDice';

export const percent=(rate:number)=>(rate*100).toFixed(2)+'%';
const numberText=(value:number)=>String(Number(value.toFixed(2)));
export interface CharacterValue {value:string;bonus?:string;current:string}
export interface CharacterRow extends CharacterValue {name:string;icon:string}
export interface BonusDetail {name:string;innate?:number;gear:number;spirit:number;total:number}

// Round the two endpoints first, so the displayed increase always agrees with the current value.
function split(base:number,current:number,scale:number,format:(v:number)=>string):CharacterValue{
 const a=Math.round(base*scale),b=Math.round(current*scale),diff=b-a;
 return {value:!a&&diff?'':format(a/scale),bonus:diff?(diff>0?'+':'−')+format(Math.abs(diff)/scale):undefined,current:format(b/scale)};
}
export const attributeValue=(base:number,current:number)=>split(base,current,100,numberText);
const rateValue=(base:number,current:number)=>split(base,current,10000,n=>n?percent(n):'0%');

/** Normal, persistent modifiers only. Hit-specific passives, shields and enemy conditions are resolved in combat. */
export function characterStats(s:GameState,p:ReturnType<GameSession['progressionView']>){
 // Keep the actual class and allocated points, excluding gear, its rolls, sockets and set effects.
 const bare:GameState={...s,equipment:{weapon:'',offhand:null,head:null,chest:null,hands:null,feet:null,ringLeft:null,ringRight:null,necklace:null,spells:[null,null]}};
 const defense=equippedDefense(bare),contact=playerCombatAttributes(bare);
 const primary=resourceProfile(s,weaponCombatFamily(s.equipment.weapon,s.combat)).attribute;
 const attack=p.attack.levelAttack+primaryAttack(p.baseAttributes[primary]);
 const lo=p.attackPower[0]-attack,hi=p.attackPower[1]-attack;
 const boost=standbyBonus(s.spirits,'attack')/100,guard=standbyBonus(s.spirits,'guard')/100;
 const details:BonusDetail[]=[{name:t('sheet.damage'),gear:p.damageBonus.multiplier-1,spirit:boost,total:p.damageBonus.multiplier*(1+boost)-1}];
 const labels={physical:t('allocation.physicalReduction'),fire:t('allocation.fireReduction'),lightning:t('allocation.lightningReduction'),arcane:t('allocation.arcaneReduction')};
 for(const element of ['physical',...ELEMENTS] as const){
  const raw=playerDamageTakenMultiplier(defenseRating(defense,element));
  const worn=playerDamageTakenMultiplier(defenseRating(p.defense,element));
  // Express gear as a reduction of the damage left after the character's own defence.
  details.push({name:labels[element],innate:1-raw,gear:1-worn/raw,spirit:guard,total:1-worn*(1-guard)});
 }
 const rows:CharacterRow[]=[];
 const row=(name:string,icon:string,value:CharacterValue)=>rows.push({name,icon,...value});
 row(t('panel.attackPower'),'power',{value:String(attack),bonus:lo===hi?(lo?'+'+lo:undefined):'+('+attackRangeText([lo,hi])+')',current:attackRangeText(p.attackPower)});
 row(t('sheet.armor'),'armor',split(defense.armor,p.defense.armor,10,n=>n.toFixed(1)));
 for(const d of details)row(d.name,d.innate===undefined?'stat-power':'armor',rateValue(d.innate??0,d.total));
 row(t('sheet.penetration'),'stat-target',rateValue(0,p.penetration));
 row(t('allocation.critChance'),'criticalChance',rateValue(combatCriticalChance(bare),p.criticalChance/100));
 row(t('sheet.critDamage'),'criticalChance',rateValue(combatCriticalMultiplier(bare),p.criticalDamage/100));
 row(t('sheet.accuracy'),'stat-target',attributeValue(contact.accuracy,p.accuracy));
 row(t('sheet.evasion'),'speed',attributeValue(contact.evasion,p.evasion));
 row(t('sheet.speed'),'speed',attributeValue(p.movementSpeed,p.movementSpeed));
 const passive=EQUIPMENT[s.equipment.weapon]?.passive;
 if(passive==='steady-strike'||passive==='recovery-strike'){
  const value=t(passive==='steady-strike'?'sheet.steady':'sheet.recovery',{amount:numberText(WEAPON_DAMAGE_BONUS[passive]*100)});
  row(t('sheet.weaponEffect'),'power',{value,current:value});
 }
 return {primary,details,rows};
}
