import {EQUIPMENT} from '../../equipment/data/Equipment';
import {skillUnlocked,type ProgressionState} from './Progression';
import type {CombatState} from '../../combat/common/PureCombat';

export type CombatFamily='WAR'|'BOW'|'FIR'|'THU';
export type CombatSlots=[string|null,string|null,string|null,string|null];
/** Intended assignments retain locked skills without making them castable. */
export interface CombatLoadout {activeSlots:CombatSlots;ultimate:string|null;}
export const COMBAT_LOADOUTS:Record<CombatFamily,{name:string;weapon:string;activeSlots:CombatSlots;ultimate:string}>={
 WAR:{name:'破军战技',weapon:'W01',activeSlots:['WAR_01','WAR_02','WAR_03','WAR_04'],ultimate:'WAR_05'},
 BOW:{name:'逐风弓术',weapon:'W07',activeSlots:['BOW_01','BOW_02','BOW_07','BOW_06'],ultimate:'BOW_05'},
 FIR:{name:'烈焰秘术',weapon:'W11',activeSlots:['FIR_01','FIR_04','FIR_03','FIR_05'],ultimate:'FIR_02'},
 THU:{name:'雷霆秘术',weapon:'W11',activeSlots:['THU_01','THU_02','THU_06','THU_04'],ultimate:'THU_05'},
};
type UnlockProgress=number|ProgressionState;
function fixedPassiveSlots(family:CombatFamily,progress:UnlockProgress):[string|null,string|null] {
 const level=typeof progress==='number'?progress:progress.level,second=typeof progress!=='number'&&progress.secondChapter;
 return [`${family}_P1`,`${family}_P2`].map((id,i)=>skillUnlocked(id,progress)&&(second||level>=(i===0?6:11))?id:null) as [string|null,string|null];
}
/** Browsing a profession never changes the active loadout. Armour and jewellery are shared. */
export function professionAcceptsItem(family:CombatFamily,id:string):boolean {
 const item=EQUIPMENT[id];if(!item||item.kind==='spell')return false;
 if(item.exclusiveFamily)return item.exclusiveFamily===family;
 return item.slot!=='weapon'||item.kind===EQUIPMENT[COMBAT_LOADOUTS[family].weapon].kind;
}
export function weaponCombatFamily(weapon:string,combat:CombatState):CombatFamily {
 const item=EQUIPMENT[weapon];if(item?.exclusiveFamily)return item.exclusiveFamily;
 const kind=item?.kind;if(kind==='sword')return 'WAR';if(kind==='bow')return 'BOW';
 if(combat.family==='FIR'||combat.family==='THU')return combat.family;
 return combat.staffFamily??'FIR';
}
export function assignedLoadout(combat:CombatState):CombatLoadout|undefined{return combat.family?combat.loadouts?.[combat.family]:undefined;}
export function prepareCombatLoadout(combat:CombatState,weapon:string,level:number|ProgressionState,family=weaponCombatFamily(weapon,combat)):void {
 combat.family=family;if(family==='FIR'||family==='THU')combat.staffFamily=family;activateCombatLoadout(combat,level);
}
export function activateCombatLoadout(combat:CombatState,level:number|ProgressionState):void {
 if(!combat.family)return;
 const defaults=COMBAT_LOADOUTS[combat.family];combat.loadouts??={};
 for(const family of Object.keys(COMBAT_LOADOUTS) as CombatFamily[]){
  const kit=COMBAT_LOADOUTS[family];
  combat.loadouts[family]={activeSlots:[...kit.activeSlots],ultimate:kit.ultimate};
 }
 combat.activeSlots=defaults.activeSlots.map(id=>id&&skillUnlocked(id,level)?id:null) as CombatSlots;
 combat.ultimate=skillUnlocked(defaults.ultimate,level)?defaults.ultimate:null;
 combat.passiveSlots=fixedPassiveSlots(combat.family,level);
}
export function validateCombatLoadouts(combat:CombatState,progress:UnlockProgress):boolean {
 if(combat.staffFamily!==undefined&&combat.staffFamily!=='FIR'&&combat.staffFamily!=='THU')return false;
 if(!combat.family||!Object.prototype.hasOwnProperty.call(COMBAT_LOADOUTS,combat.family)||!combat.loadouts||typeof combat.loadouts!=='object'||Array.isArray(combat.loadouts)||!combat.loadouts[combat.family])return false;
 const families=Object.keys(COMBAT_LOADOUTS) as CombatFamily[];
 if(!Array.isArray(combat.activeSlots)||combat.activeSlots.length!==4||!Array.isArray(combat.passiveSlots)||combat.passiveSlots.length!==2)return false;
 if(Object.keys(combat.loadouts).length!==families.length||families.some(family=>{
  const saved=combat.loadouts![family],kit=COMBAT_LOADOUTS[family];return !saved||typeof saved!=='object'||Array.isArray(saved)||Object.keys(saved).length!==2||!Array.isArray(saved.activeSlots)||saved.activeSlots.length!==4||saved.activeSlots.some((id,i)=>id!==kit.activeSlots[i])||saved.ultimate!==kit.ultimate;
 }))return false;
 const kit=COMBAT_LOADOUTS[combat.family],passives=fixedPassiveSlots(combat.family,progress);
 const slots=kit.activeSlots.map(id=>id&&skillUnlocked(id,progress)?id:null);
 return combat.activeSlots.every((id,i)=>id===slots[i])&&
  combat.ultimate===(skillUnlocked(kit.ultimate,progress)?kit.ultimate:null)&&
  combat.passiveSlots.every((id,i)=>id===passives[i]);
}
