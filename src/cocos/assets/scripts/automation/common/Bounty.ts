import type {GameState} from '../../core/GameSession';
import {equipmentD20,equipmentRandomWord} from '../../equipment/common/EquipmentRandom';
import {GEM_STATS,type GemTier} from '../../gems/data/Gems';

export const BOUNTY_LIMIT=10,BOUNTY_LEVEL=6;
export const BOUNTY_KINDS=['wanted','hunt'] as const,BOUNTY_POLICIES=['safe','low','best'] as const;
export type BountyKind=typeof BOUNTY_KINDS[number];
export type BountyPolicy=typeof BOUNTY_POLICIES[number];
// Old alternating orders have neither field. Their deterministic streams and receipts stay unchanged.
export interface BountyTerms {kind?:BountyKind;policy?:BountyPolicy;serial:number;area:string;level:number;chapter:number;lucky:boolean}
export type BountyOutcome='paid'|'won'|'lost';
export interface BountyOrder extends BountyTerms {
 continuous?:boolean;site:number;phase:'track'|'fight'|'pursuit'|BountyOutcome;remaining:number;
}
export interface BountyReceipt extends BountyTerms {day:number;outcome:BountyOutcome;rolls:number[]}
export const bountyTarget=(order:BountyOrder)=>'bounty:'+order.serial+':'+(order.phase==='pursuit'?'pursuit':'contract');
export const bountyWanted=(order:BountyTerms)=>order.kind?order.kind==='wanted':order.serial%2===0;
export const bountyReady=(order:BountyOrder)=>order.phase==='paid'||order.phase==='won'||order.phase==='lost';
export const validBountySelection=(o:BountyTerms)=>o.kind===undefined&&o.policy===undefined||
 !!o.kind&&BOUNTY_KINDS.includes(o.kind)&&!!o.policy&&BOUNTY_POLICIES.includes(o.policy);
export const isBountyTarget=(id:string)=>id.startsWith('bounty:');

// Upper face of each gem tier. Acceptance locks the row and both D20 streams.
const bands=[
 [19,20],[15,19,20],[12,19,20],[8,18,20],[4,16,20],
 [0,13,19,20],[0,11,18,20],[0,8,16,19,20],[0,6,15,19,20]
];
const rowFor=(level:number)=>bands[Math.min(8,Math.floor(level/10))];
export const bountyBands=(level:number)=>rowFor(level).flatMap((hi,i,row)=>hi?[{tier:i+1,lo:(row[i-1]??0)+1,hi}]:[]);
export const bountyGold=(chapter:number,score:number)=>(score+3*(chapter-1))*(score===20?2:1);
export function bountyRoll(seed:number,order:BountyTerms,outcome:BountyOutcome='paid'){
 const key='bounty:'+order.serial;
 const roll=(round:number)=>[equipmentD20(seed,key+':gold:'+round),...(order.lucky?[equipmentD20(seed,key+':silver:'+round)]:[])];
 const first=roll(1),second=outcome==='won'?roll(2):[];
 const score=Math.max(...first,...second);
 const row=rowFor(order.level);
 const pursue=order.policy!=='safe'&&Math.max(...first)<=(order.policy==='best'?row[row.length-2]:row.find(n=>n>0)!);
 const tier=(1+row.findIndex(face=>face>=score)) as GemTier;
 const stat=GEM_STATS[Math.floor(equipmentRandomWord(seed,key+':stat')*GEM_STATS.length/4294967296)];
 const gold=outcome==='lost'?0:bountyGold(order.chapter,score);
 return {first,second,score,tier,stat,gold,pursue};
}
export function bountyLedger(s:GameState,day:number){
 const records:BountyReceipt[]=[];
 let serial=0;
 for(const t of s.gems.transactions)if(t.bounty){
  serial=t.bounty.serial;
  if(t.bounty.day>day){day=t.bounty.day;records.length=0;}
  if(t.bounty.day===day)records.push(t.bounty);
 }
 return {records,day,serial};
}
