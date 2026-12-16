import type {GameState} from '../../core/GameSession';
import {GUILD_POOLS} from '../../data/automation/GuildRewards';
import {GEM_STATS,gemBankKey,GEM_POLICY} from '../../data/gems/Gems';
import type {ChestPrize} from '../../data/treasure/ChestRewards';
import {equipmentRandomWord,equipmentD20} from '../../equipment/common/EquipmentRandom';
import {equipmentDropBlocked} from '../../equipment/common/EquipmentLootPools';

export interface ChestDraw {rolls:number[];bow:boolean;mask:number;index:number}
export const chestRolls=(seed:number,key:string,pair:boolean)=>[equipmentD20(seed,key),...(pair?[equipmentD20(seed,key+':silver')]:[])];
const pick=(seed:number,key:string,n:number)=>Math.floor(equipmentRandomWord(seed,key)*n/4294967296);
export function eligible(prize:ChestPrize,r:ChestDraw){
 return GUILD_POOLS[prize.quality].filter((id,i)=>(r.mask&(1<<i))&&!(r.bow&&(id==='W15'||id==='W16'||id.endsWith('_OFFHAND'))));
}
export function choiceCount(prize:ChestPrize,r:ChestDraw){
 return prize.chooseGem?GEM_STATS.length:prize.chooseItem?eligible(prize,r).length:1;
}
// Freeze the available slots before revealing the roll. A choice never changes on reload.
export function lockChestDraw(s:GameState,prize:ChestPrize,rolls:number[],reserved:Set<string>):ChestDraw {
 const draw={rolls,bow:s.combat.family==='BOW',mask:0x7fff,index:0};
 const pool=GUILD_POOLS[prize.quality],all=eligible(prize,draw);
 for(const key of Object.keys(s.pending))reserved.add(key.split('|')[1]);
 const free=all.filter(id=>!equipmentDropBlocked(s,id)&&!reserved.has(id));
 const candidates=free.length?free:all;
 draw.mask=candidates.reduce((mask,id)=>mask|(1<<pool.indexOf(id)),0);
 return draw;
}
export function validDraw(prize:ChestPrize,r:ChestDraw){
 const pool=GUILD_POOLS[prize.quality];
 return typeof r.bow==='boolean'&&Number.isInteger(r.mask)&&r.mask>0&&r.mask<(1<<pool.length)&&
  eligible(prize,r).length>0&&Number.isInteger(r.index)&&r.index>=0&&r.index<choiceCount(prize,r);
}
export function chestLoot(seed:number,key:string,p:ChestPrize,r:ChestDraw){
 const pool=eligible(p,r),item=pool[p.chooseItem?r.index:pick(seed,key+':item',pool.length)];
 const bank:Record<string,number>={};
 p.gems.forEach((tier,i)=>{
  const stat=GEM_STATS[p.chooseGem&&i===p.gems.length-1?r.index:pick(seed,key+':gem:'+i,GEM_STATS.length)];
  const k=gemBankKey(stat,tier);bank[k]=(bank[k]??0)+GEM_POLICY.exchangeUnits;
 });
 return {...p,item,bank};
}
