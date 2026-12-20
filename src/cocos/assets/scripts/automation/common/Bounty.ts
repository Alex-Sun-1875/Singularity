import {BOUNTY_KINDS,BOUNTY_POLICIES,BOUNTY_TERMS,bountyBands,bountyTier,BOUNTY_LIMIT,BOUNTY_LEVEL} from '../../data/automation/AutomationPolicy';
export {bountyBands,BOUNTY_KINDS,BOUNTY_POLICIES};
import type {GameState} from '../../core/GameSession';
import {equipmentD20} from '../../equipment/common/EquipmentRandom';
import {boardFor,emptyCounts,legendary,GUILD_POSTINGS,isGuildJob,type GuildJob} from '../../data/automation/GuildPostings';

import {CHEST_TYPES,postingChest,type ChestType} from '../../data/treasure/BountyChests';
export {BOUNTY_LIMIT,BOUNTY_LEVEL};

export type BountyKind=typeof BOUNTY_KINDS[number]|GuildJob;
export type BountyPolicy=typeof BOUNTY_POLICIES[number];
// Old alternating orders have neither field. Their deterministic streams and receipts stay unchanged.
export interface BountyTerms {spiritRule?:2;reward?:ChestType;kind?:BountyKind;variant?:number;policy?:BountyPolicy;serial:number;area:string;level:number;chapter:number;lucky:boolean}
export type BountyOutcome='paid'|'won'|'lost';
export interface BountyOrder extends BountyTerms {
 rotate?:boolean;fallback?:BountyKind;continuous?:boolean;site:number;phase:'track'|'fight'|'pursuit'|BountyOutcome;remaining:number;
}
export interface BountyReceipt extends BountyTerms {guild?:1;day:number;outcome:BountyOutcome;rolls:number[]}
export const bountyTarget=(order:BountyOrder)=>'bounty:'+order.serial+':'+(order.phase==='pursuit'?'pursuit':'contract')+(isGuildJob(order.kind)?':'+order.site:'');
export const bountyWanted=(order:BountyTerms)=>order.kind?order.kind==='wanted'||isGuildJob(order.kind)&&GUILD_POSTINGS[order.kind].chase==='R1-1':order.serial%2===0;
export const bountyCategory=(b:BountyTerms)=>b.reward??postingChest(b.kind??(bountyWanted(b)?'wanted':'hunt'));
export const guildStop=(b:BountyOrder)=>isGuildJob(b.kind)?GUILD_POSTINGS[b.kind].routes[b.variant!]?.[b.site]:undefined;
export const guildSiteId=(b:BountyOrder)=>'guild-site:'+b.serial+':'+b.site;
export const requiresCapture=(b:BountyOrder)=>guildStop(b)?.capture??bountyWanted(b);
// Rotate the starting case after every full set. The last stop of one set
// and the first of the next are distinct, even across a save or midnight.
export const guildVariant=(completed:number)=>(completed+Math.floor(completed/3))%3;
export function guildTerms(level:number,job:GuildJob){
 const {cap,chapter}=boardFor(job);
 return {level:Math.min(level,cap),chapter};
}
export const bountyReady=(order:BountyOrder)=>order.phase==='paid'||order.phase==='won'||order.phase==='lost';
export function validBountySelection(o:BountyTerms){
 if('spiritRule' in o&&(o.spiritRule!==2||!o.kind||bountyCategory(o)!=='spiritBox'))return false;
 if(o.reward!==undefined&&(!legendary(o.kind)||!CHEST_TYPES.includes(o.reward)))return false;
 if(isGuildJob(o.kind))return !!o.policy&&BOUNTY_POLICIES.includes(o.policy)&&Number.isInteger(o.variant)&&
  o.variant!>=0&&o.variant!<3&&o.area===GUILD_POSTINGS[o.kind].area&&o.level>=boardFor(o.kind).level&&o.level<=boardFor(o.kind).cap&&o.chapter===boardFor(o.kind).chapter;
 return o.variant===undefined&&(o.kind===undefined&&o.policy===undefined||
  !!o.kind&&BOUNTY_KINDS.includes(o.kind)&&!!o.policy&&BOUNTY_POLICIES.includes(o.policy));
}
export const isBountyTarget=(id:string)=>id.startsWith('bounty:');

export const bountyGold=(chapter:number,score:number)=>(score+BOUNTY_TERMS.chapterBonus*(chapter-1))*(score===20?BOUNTY_TERMS.criticalMultiplier:1);
export function bountyRoll(seed:number,order:BountyTerms,outcome:BountyOutcome='paid'){
 const key='bounty:'+order.serial;
 const legend=legendary(order.kind),spirit=order.spiritRule===2;
 const roll=(round:number)=>[equipmentD20(seed,key+':gold:'+round),...(legend&&!spirit?[equipmentD20(seed,key+':legend:'+round)]:[]),...(order.lucky&&!(legend&&spirit)?[equipmentD20(seed,key+':silver:'+round)]:[])];
 const first=roll(1),second=outcome==='won'?roll(2):[];
 const score=Math.max(...first,...second);
 const bands=bountyBands(legend);
 const pursue=!spirit&&!legend&&order.policy!=='safe'&&Math.max(...first)<=(order.policy==='best'?bands[bands.length-2]:bands[0]).hi;
 const tier=bountyTier(legend,score,spirit);
 const gold=outcome==='lost'?0:bountyGold(order.chapter,score);
 return {first,second,score,tier,gold,pursue};
}
export function bountyLedger(s:GameState,day:number){
 const records:BountyReceipt[]=[];
 const completed=emptyCounts();
 let serial=0;
 for(const t of s.gems.transactions)if(t.bounty){
  if(isGuildJob(t.bounty.kind))completed[t.bounty.kind]++;
  serial=t.bounty.serial;
  if(t.bounty.day>day){day=t.bounty.day;records.length=0;}
  if(t.bounty.day===day)records.push(t.bounty);
 }
 const week=guildWeek(day);
 let ordinary=0;
 for(const t of s.gems.transactions)if(t.bounty?.guild&&guildWeek(t.bounty.day)===week&&!legendary(t.bounty.kind))ordinary++;
 return {records,day,serial,completed,week,ordinary,legendUsed:records.some(r=>legendary(r.kind))};
}

// Local calendar days start on a Thursday at the Unix epoch. Weeks start on Monday.
export const guildWeek=(day:number)=>Math.floor((day+3)/7);
