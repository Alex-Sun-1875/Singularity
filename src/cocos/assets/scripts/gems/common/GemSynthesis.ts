import {GEM_POLICY,gemSynthesisCap,gemSynthesisOutcome,gemBankKey,type GemStat} from '../../data/gems/Gems';
import {equipmentD20} from '../../equipment/common/EquipmentRandom';

/** Tier is the material tier. Attempts start at one per attribute and tier. */
export const gemSynthesisScore=(seed:number,stat:GemStat,tier:number,attempt:number)=>equipmentD20(seed,`gem-synthesis:${gemBankKey(stat,tier)}:${attempt}`);

/** Old receipts must keep the exact crystal awards that were put in the bank. */
export function gemSynthesisPayout(rules:number,score:number,from:number,stage:number,chapter:number){
 if(rules===6)return {tier:from+1,units:score===20?10:score>=16?6:5};
 if(rules!==7)throw new Error('reason.invalid');
 const result=gemSynthesisOutcome(score,from,gemSynthesisCap(stage,chapter));
 return {tier:result.tier,units:result.count*GEM_POLICY.synthesisUnits};
}
