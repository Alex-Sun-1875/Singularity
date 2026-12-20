import type {ChestTier} from './TreasureCatalog';
import {gemTierForLevel} from '../gems/Gems';
import {CHEST_ROWS,QUALITY_ROWS} from '../tables/Balance';

export const CHEST_REWARDS=CHEST_ROWS;
export const CHEST_POLICY={forcedShare:.75,duplicateShare:.2} as const;
export const duplicateGold=(coins:number)=>Math.max(1,Math.round(coins*CHEST_POLICY.duplicateShare));
export const BLUEPRINT_EXTRAS=[['iron',4],['runes',2],['cores',1],['healthPotions',2]] as const;

type Band=typeof QUALITY_ROWS[number];
const bands:Record<ChestTier,Band[]>={1:[],2:[],3:[],4:[],5:[]};
for(const row of QUALITY_ROWS)bands[row.tier].push(row);
export function qualityBands(tier:ChestTier){
 const grouped:{high:number;quality:Band['grade']}[]=[];
 for(const {high,grade} of bands[tier]){
  const last=grouped[grouped.length-1];
  if(last?.quality===grade)last.high=high;
  else grouped.push({high,quality:grade});
 }
 return grouped;
}
export const chestDiceCount=(tier:ChestTier,ring:boolean)=>ring&&tier!==5?2:1;

/** V5.2. Map level is capped by the source chapter. Guild levels are locked on deposit. */
export function chestPrize(tier:ChestTier,score:number,level:number,mapChapter?:number){
 const base=CHEST_ROWS[tier-1],row=bands[tier].find(r=>score<=r.high);
 if(!row||!Number.isInteger(score)||score<1)throw Error('Invalid chest result');
 const full=score===20,fixed=mapChapter!==undefined;
 const goldBase=fixed?base.gold*mapChapter:base.guildGold;
 const gold=tier===5?row.divineGold+goldBase:Math.round(goldBase*(50+score*4+(full?40:0))/100);
 const recorded=fixed?Math.min(level,mapChapter*10):level;
 const rank=gemTierForLevel(recorded),mid=Math.min(base.gemCap,rank);
 const gems:number[]=[];
 const give=(count:number,t:number)=>{for(let i=0;i<count;i++)gems.push(t);};
 if(tier===5&&rank>=4){
  const fives=Number(recorded>=64&&score===1)+Number(recorded>=70&&score<=5);
  give(row.midGems+row.highGems-row.premium,3);give(row.premium-fives,4);give(fives,5);
 }else{
  give(row.lowGems,Math.max(1,mid-1));give(row.midGems,mid);
  give(row.highGems,Math.min(4,mid+1));
  if(tier===4&&recorded>=70&&full)gems[gems.length-1]=5;
 }
 return {quality:row.grade,gold,gems,iron:fixed?row.iron:row.guildIron,runes:fixed?row.runes:row.guildRunes,
  cores:fixed?row.cores:row.guildCores,healthPotions:fixed?base.potions*(full?2:1):0,
  chooseItem:row.choice==='部位'||row.choice==='自选缺位',chooseGem:row.choice==='宝石'};
}
export type ChestPrize=ReturnType<typeof chestPrize>;
