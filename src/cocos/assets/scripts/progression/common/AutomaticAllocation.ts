import {SKILL_RANK_COSTS,type ProgressionState} from './Progression';
import {COMBAT_LOADOUTS,type CombatFamily} from './CombatLoadouts';

/** Spend unused skill points on the current profession's fixed kit. */
export function automaticAllocation(p:ProgressionState,family:CombatFamily){
 const learned={...p.learned};
 let skillsLeft=p.skillPoints;
 const kit=COMBAT_LOADOUTS[family],priority=[kit.activeSlots[0],kit.activeSlots[3],kit.ultimate,family+'_P1',kit.activeSlots[1],kit.activeSlots[2],family+'_P2','COM_01','COM_02'];
 for(const id of priority){
  if(!id)continue;
  while(learned[id]>0&&learned[id]<5&&skillsLeft>=SKILL_RANK_COSTS[learned[id]+1]){skillsLeft-=SKILL_RANK_COSTS[learned[id]+1];learned[id]++;}
 }
 return {learned,skillPoints:p.skillPoints-skillsLeft};
}
