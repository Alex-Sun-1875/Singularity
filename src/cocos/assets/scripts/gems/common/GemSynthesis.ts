import {GEM_POLICY,gemSynthesisCap,gemSynthesisOutcome,gemBankKey,type GemStat} from '../../data/gems/Gems';
import {equipmentD20} from '../../equipment/common/EquipmentRandom';

/** Tier is the material tier. Attempts start at one per attribute and tier. */
export const gemSynthesisScore=(seed:number,stat:GemStat,tier:number,attempt:number)=>equipmentD20(seed,`gem-synthesis:${gemBankKey(stat,tier)}:${attempt}`);

export function gemSynthesisPayout(rules:number,score:number,from:number,stage:number,chapter:number){
 if(rules!==7)throw new Error('reason.invalid');
 const result=gemSynthesisOutcome(score,from,gemSynthesisCap(stage,chapter));
 return {tier:result.tier,units:result.count*GEM_POLICY.synthesisUnits};
}
