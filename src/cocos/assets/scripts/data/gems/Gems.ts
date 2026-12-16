import {GEM_ROWS,SYNTHESIS_ROWS,SHOP_ROWS} from '../tables/Balance';
import type {ItemDef} from '../equipment/Equipment';

export const GEM_STATS=['power','maxHp','armor','criticalChance','criticalDamage'] as const;
export type GemStat=typeof GEM_STATS[number];
export type GemTier=1|2|3|4|5;
export const GEM_STAT_NAMES:Record<GemStat,string>={power:'攻击力',maxHp:'生命上限',armor:'护甲',criticalChance:'暴击率',criticalDamage:'暴击伤害'};
/** Names and artwork identify the gem's level; its effect remains a separate field. */
export const GEM_TIERS=[1,2,3,4,5] as const;
export const GEM_LEVEL_NAMES=['','一','二','三','四','五'] as const;
export const gemLevelName=(tier:number)=>GEM_LEVEL_NAMES[tier]??String(tier);
export const gemName=(tier:number)=>`${gemLevelName(tier)}级宝石`;
export const GEM_TIER_NAMES=['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'] as const;
export const GEM_POLICY={sockets:5,capacity:999999,ledgerLimit:4096,huntInterval:10,exchangeUnits:5,synthesisUnits:SHOP_ROWS[0].units,inputGems:SHOP_ROWS[0].inputGems} as const;
export const GEM_SYNTHESIS_BANDS=SYNTHESIS_ROWS;
export const GEM_SYNTHESIS_SUCCESS_PERCENT=(20-GEM_SYNTHESIS_BANDS[0].high)*5;
/** Apply both gates as they stood when the roll was committed, including during save replay. */
export const gemSynthesisCap=(stage:number,chapter:number)=>Math.min(stage,GEM_ROWS.filter(r=>r.chapter<=chapter).length);
export function gemSynthesisOutcome(score:number,from:number,cap:number){
 if(!Number.isInteger(score)||score<1||score>20||!Number.isInteger(from)||from<1||!Number.isInteger(cap)||cap>GEM_ROWS.length||from>=cap)throw new Error('reason.invalid');
 const band=GEM_SYNTHESIS_BANDS.find(b=>score<=b.high)!;
 if(!band.levels)return {kind:'failed',tier:0,count:0} as const;
 const tier=from+band.levels;
 if(tier>cap)return {kind:'capped',tier:cap,count:band.cappedGems} as const;
 return {kind:band.levels===2?'jump':'normal',tier,count:1} as const;
}
/** Standard-size costs; multiples of five make the 4/1/5 cuts exactly integral. */
export const GEM_OPEN_COST=GEM_ROWS.map(r=>r.drillCost);
const BASE:Record<GemStat,number>={power:.4,maxHp:4,armor:.25,criticalChance:.25,criticalDamage:1.5};
const SCALE=[0,1,1.5,2,2.5,3] as const;
export const gemUnits=(item:ItemDef)=>item.slot==='offhand'?1:item.slot==='weapon'&&!item.twoHanded?4:5;
export const gemBankKey=(stat:GemStat,tier:number)=>`${stat}:${tier}`;
export const GEM_QUALITY_CAPACITY:Readonly<Record<string,number>>={'普通':0,'精良':0,'稀有':2,'史诗':3,'传奇':4,'神器':5};
export const gemCapacity=(item:Pick<ItemDef,'quality'>|undefined)=>item?GEM_QUALITY_CAPACITY[item.quality]??0:0;
export const gemEligible=(item:Pick<ItemDef,'quality'>|undefined)=>gemCapacity(item)>0;
export const GEM_TIER_LEVELS=[0,...GEM_ROWS.map(r=>r.level)] as const;
export const GEM_SOCKET_LEVELS=GEM_ROWS.map(r=>r.socketLevel);
export const gemTierForLevel=(level:number)=>GEM_TIER_LEVELS.slice(1).filter(required=>level>=required).length;
export const gemTierCap=(s:{progression:{level:number}})=>gemTierForLevel(s.progression.level);
export const gemSocketCapForLevel=(level:number)=>GEM_SOCKET_LEVELS.filter(required=>level>=required).length;
export function gemNextUnlock(level:number):{tier:number;level:number}|undefined {const index=GEM_TIER_LEVELS.slice(1).findIndex(required=>required>level);return index<0?undefined:{tier:index+1,level:GEM_TIER_LEVELS[index+1]};}
export const gemAmount=(stat:GemStat,tier:number,units=5)=>stat==='power'?(SCALE[tier]?tier:0):Math.round(BASE[stat]*(SCALE[tier]??0)*units/5*1e6)/1e6;
export const gemValueText=(stat:GemStat,tier:number,units=5)=>`${GEM_STAT_NAMES[stat]} +${gemAmount(stat,tier,units)}${stat==='power'||stat==='maxHp'||stat==='armor'?'':'%'}`;
export const gemOpenCost=(hole:number,units:number)=>(GEM_OPEN_COST[hole]??0)*units/5;
export const gemOpeningInvestment=(opened:number,units:number)=>GEM_OPEN_COST.slice(1,opened).reduce<number>((n,c)=>n+c*units/5,0);
