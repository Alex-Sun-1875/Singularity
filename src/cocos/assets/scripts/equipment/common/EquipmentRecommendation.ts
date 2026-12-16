import type {GameSession,GameState} from '../../core/GameSession';
import {STYLE_WEAPONS} from '../../data/equipment/WeaponPower';
import {EQUIPMENT,equipmentDirectDamageMultiplier,type EquipmentSlot} from '../../data/equipment/Equipment';
import {equippedGearBonus,equippedDefense,equippedMaxHealth,equippedAttack,damageBonus,equippedPenetration,combatCriticalChance,combatCriticalMultiplier} from './EquipmentDice';
import {equipmentAfterChange,type EquipmentChange} from './EquipmentChange';
import {professionAcceptsItem,weaponCombatFamily} from '../../progression/common/CombatLoadouts';
import {COMBAT_BALANCE,ELEMENTS,meanAttack,typeForCombatFamily,damageTakenMultiplier,playerDamageTakenMultiplier,defenseRating} from '../../data/combat/CombatBalance';

/** General-purpose auto gear evaluates a copied loadout's attack, critical,
 * reliable weapon bonuses and effective health. */
function loadoutScore(s:GameState):number {
 const gear=equippedGearBonus(s),family=weaponCombatFamily(s.equipment.weapon,s.combat),attribute=family==='WAR'?'strength':family==='BOW'?'dexterity':'intellect';
 const attack=meanAttack(equippedAttack(s,attribute,gear).range)*damageBonus(s,typeForCombatFamily(family),gear).multiplier*equipmentDirectDamageMultiplier(s.equipment.weapon)
  *(1+combatCriticalChance(s,gear)*(combatCriticalMultiplier(s,gear)-1))*damageTakenMultiplier(COMBAT_BALANCE.defenseReference,equippedPenetration(s));
 const defense=equippedDefense(s,gear);
 const elemental=ELEMENTS.reduce((n,element)=>n+playerDamageTakenMultiplier(defenseRating(defense,element)),0)/ELEMENTS.length;
 const effectiveHp=equippedMaxHealth(s,gear)/(.65*playerDamageTakenMultiplier(defense.armor)+.35*elemental);
 return Math.log(Math.max(.01,attack))+.5*Math.log(Math.max(1,effectiveHp));
}

/** Best strictly improving legal single change, including both ring slots and
 * the offhand removed by a two-handed weapon. Busy changes can be queued until
 * ordinary disengagement completes; level/ownership restrictions never relax. */
export function recommendedEquipmentChange(game:GameSession):EquipmentChange|null {
 const s=game.state,family=weaponCombatFamily(s.equipment.weapon,s.combat);
 let best:EquipmentChange|null=null,bestScore=loadoutScore(s);
 for(const id of Object.keys(s.inventory).sort()){
  const item=EQUIPMENT[id];
  if(!item||!s.inventory[id]||!s.provenance[id]||!professionAcceptsItem(family,id))continue;
  if(item.weaponFamily===STYLE_WEAPONS.FIR.weaponFamily&&family!=='FIR'||item.weaponFamily===STYLE_WEAPONS.THU.weaponFamily&&family!=='THU')continue;
  // One owned ring cannot fill two slots; automatic upgrades keep the other
  // equipped ring in place instead of swapping the same two rings forever.
  if(Object.values(s.equipment).includes(id))continue;
  const slots:EquipmentSlot[]=item.kind==='ring'?['ringLeft','ringRight']:[item.slot as EquipmentSlot];
  for(const slot of slots){
   const change=game.equipmentChange(id,slot);
   if(!change.available&&change.block!=='busy')continue;
   const equipment=equipmentAfterChange(s,change);
   const score=loadoutScore({...s,equipment});
   if(score>bestScore+1e-6){best=change;bestScore=score;}
  }
 }
 return best;
}
