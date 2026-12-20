import {SPIRIT_BESTIARY,SPIRIT_RULES,spiritBoost,spiritCosts,type SpiritEntry} from '../../data/pets/SpiritBestiary';
import {SPIRIT_ROWS} from '../../data/tables/Balance';

type Id=SpiritEntry['id'];
type Fragments=Partial<Record<Id,number>>;
type Exchange={from:Id;to:Id;amount:number};
export interface SpiritCollection {
 fragments:Fragments;
 owned?:Partial<Record<Id,true>>;
 // Previously unlocked spirits without a price record keep their original tier cost.
 fusionCosts?:Fragments;
 contracts?:Fragments;
 contractVersion?:2|3|4;
 // Preserve the last star paid under each retired price schedule.
 legacyRanks?:Fragments;
 v3Ranks?:Fragments;
 exchanges?:Exchange[];
 standby?:Id[];
}
export type SpiritAction=
 |{kind:'fuse'|'train'|'standby';id:string}
 |{kind:'trade';id:string;from:string;amount:number};

export const spiritById=(id:string)=>SPIRIT_BESTIARY.find(e=>e.id===id);
export const spiritTarget=(stars:number)=>SPIRIT_ROWS[stars-1].fragmentGoal;
export function spiritProgress(entry:SpiritEntry,collection?:SpiritCollection){
 const count=collection?.fragments[entry.id]??0,required=spiritTarget(entry.stars);
 const owned=collection?.owned?.[entry.id]===true,missing=Math.max(0,required-count);
 return {count,required,owned,missing,ready:!owned&&!missing};
}
// The roster's stars field is a loot tier. Only ownership and training light contract stars.
export function spiritRank(entry:SpiritEntry,c?:SpiritCollection){
 return c?.owned?.[entry.id]?(c.contracts?.[entry.id]??1):0;
}
export function spiritContract(entry:SpiritEntry,c?:SpiritCollection){
 const {owned,count}=spiritProgress(entry,c);
 const rank=spiritRank(entry,c),needed=spiritCosts(entry.stars)[rank]??0;
 const active=c?.standby?.includes(entry.id)??false;
 return {owned,count,rank,active,needed,missing:Math.max(0,needed-count),boost:spiritBoost(entry.stars,rank||1)};
}
export function standbyBonus(c:SpiritCollection|undefined,role:SpiritEntry['role']){
 let total=0;
 if(!c?.standby?.length)return 0;
 for(const id of c.standby){
  const entry=spiritById(id);
  if(entry?.role===role&&c.owned?.[id])total+=spiritBoost(entry.stars,spiritRank(entry,c));
 }
 return total;
}
export function fuseSpirit(current:SpiritCollection|undefined,id:string):SpiritCollection|undefined{
 const entry=spiritById(id);
 if(!entry||!current)return;
 current=currentPrices(current);
 const {ready,count,required}=spiritProgress(entry,current);
 if(!ready)return;
 return {...current,fragments:{...current.fragments,[entry.id]:count-required},owned:{...current.owned,[entry.id]:true},
  fusionCosts:{...current.fusionCosts,[entry.id]:required},
  contracts:{...current.contracts,[entry.id]:1},contractVersion:4};
}

// One source species per conversion. Ownership and contract rank never restrict trading.
function exchange(f:Fragments,{from,to,amount}:Exchange){
 const src=spiritById(from),dst=spiritById(to),cost=amount*SPIRIT_RULES.rate;
 if(!src||!dst||from===to||src.stars!==dst.stars||!Number.isSafeInteger(amount)||amount<1||
   !Number.isSafeInteger(cost)||(f[from]??0)<cost||!Number.isSafeInteger((f[to]??0)+amount))return false;
 f[from]=f[from]!-cost;
 f[to]=(f[to]??0)+amount;
 return true;
}
export function changeSpirit(c:SpiritCollection|undefined,action:SpiritAction):SpiritCollection|undefined{
 const e=spiritById(action.id);
 if(!e||!c)return;
 c=currentPrices(c);
 if(action.kind==='fuse')return fuseSpirit(c,e.id);
 const {owned,count,rank,active,needed}=spiritContract(e,c);
 if(action.kind==='trade'){
  const other=spiritById(action.from);
  if(!other)return;
  const op={from:other.id,to:e.id,amount:action.amount},fragments={...c.fragments};
  if(!exchange(fragments,op))return;
  return {...c,fragments,exchanges:[...(c.exchanges??[]),op]};
 }
 if(!owned)return;
 if(action.kind==='train'&&needed&&count>=needed){
  return {...c,fragments:{...c.fragments,[e.id]:count-needed},contracts:{...c.contracts,[e.id]:rank+1},contractVersion:4};
 }
 if(action.kind==='standby'){
  const team=c.standby??[];
  if(!active&&team.length>=SPIRIT_RULES.slots)return;
  return {...c,standby:active?team.filter(id=>id!==e.id):[...team,e.id]};
 }
}

// Frozen historical totals, excluding fusion. V1 also charged five for the first star.
const paidV1=[0,5,15,30,50,80] as const;
const paidV2=[0,0,10,25,45,75] as const;
// V3 charged by tier. These amounts are only for replaying old receipts.
const pricesV3=[
 [25,10,10,10,10],[35,10,10,10,10],[45,10,10,10,10],
 [48,20,20,21,21],[50,34,34,35,35],
] as const;
function currentPrices(c:SpiritCollection):SpiritCollection{
 if(!c.contracts||c.contractVersion===4)return c;
 if(c.contractVersion===3)return {...c,v3Ranks:{...c.contracts},contractVersion:4};
 const fragments={...c.fragments};
 for(const {id} of SPIRIT_BESTIARY){
  const rank=c.contracts[id];
  if(rank&&!c.contractVersion)fragments[id]!+=paidV1[rank]-paidV2[rank];
 }
 return {...c,fragments,legacyRanks:{...c.contracts},contractVersion:4};
}
export function upgradeSpiritContracts(c?:SpiritCollection){
 if(!c)return false;
 const next=currentPrices(c);
 if(next===c)return false;
 Object.assign(c,next);
 return true;
}
function recordedFusion(c:SpiritCollection,{id,stars}:SpiritEntry){
 if(c.contractVersion===2||c.legacyRanks?.[id])return 25;
 if(c.contractVersion===3||c.v3Ranks?.[id])return pricesV3[stars-1][0];
 return spiritTarget(stars);
}
function paidForTraining(c:SpiritCollection,{id,stars}:SpiritEntry,rank:number){
 if(!c.contractVersion)return paidV1[rank];
 if(c.contractVersion===2)return paidV2[rank];
 const v2=c.legacyRanks?.[id]??1;
 const v3=c.contractVersion===3?rank:c.v3Ranks?.[id]??v2;
 const paidV3=pricesV3[stars-1].slice(v2,v3).reduce<number>((sum,n)=>sum+n,0);
 return paidV2[v2]+paidV3+(rank-v3)*spiritTarget(stars);
}

// All sources come from paid boxes. Reapply trades before subtracting permanent
// unlocks and ranks, since neither of those actions can ever produce shards.
export function auditSpirits(c:SpiritCollection|undefined,fromBoxes:Fragments){
 const fail=():never=>{throw new Error('无效的灵兽碎片或开箱记录');};
 const record=(v:unknown)=>!!v&&typeof v==='object'&&!Array.isArray(v);
 if(!c||!record(c)||Object.keys(c).some(k=>!['fragments','owned','fusionCosts','contracts','contractVersion','legacyRanks','v3Ranks','exchanges','standby'].includes(k))||
    !Object.keys(fromBoxes).length||!record(c.fragments))return fail();
 if('contractVersion' in c&&((c.contractVersion!==2&&c.contractVersion!==3&&c.contractVersion!==4)||!c.contracts))return fail();
 for(const field of ['legacyRanks','v3Ranks'] as const){
  if(!(field in c))continue;
  const ranks=c[field],minVersion=field==='v3Ranks'?4:3;
  if(!c.contractVersion||c.contractVersion<minVersion||!ranks||!record(ranks)||!Object.keys(ranks).length)return fail();
  for(const [id,rank] of Object.entries(ranks)){
   const e=spiritById(id);
   if(!e||!Number.isInteger(rank)||rank<1||rank>(c.contracts?.[e.id]??0))return fail();
   if(field==='v3Ranks'&&rank<(c.legacyRanks?.[e.id]??1))return fail();
  }
 }
 if('fusionCosts' in c){
  if(!c.contractVersion||!c.fusionCosts||!record(c.fusionCosts)||!Object.keys(c.fusionCosts).length)return fail();
  for(const key of Object.keys(c.fusionCosts)){
   const e=spiritById(key);
   if(!e||c.owned?.[e.id]!==true||!c.contracts?.[e.id])return fail();
   if(c.fusionCosts[e.id]!==recordedFusion(c,e))return fail();
  }
 }
 const expected={...fromBoxes};
 if('exchanges' in c){
  if(!Array.isArray(c.exchanges)||!c.exchanges.length)return fail();
  for(const op of c.exchanges){
   if(!record(op)||Object.keys(op).length!==3||!Number.isSafeInteger(op.amount)||!exchange(expected,op))fail();
  }
 }
 for(const field of ['owned','contracts'] as const){
  if(!(field in c))continue;
  const map=c[field];
  if(!map||!record(map)||!Object.keys(map).length)return fail();
  for(const key of Object.keys(map)){
   const entry=spiritById(key);
   if(!entry||c.owned?.[entry.id]!==true)return fail();
   const id=entry.id,rank=c.contracts?.[id]??0;
   if(field==='contracts'&&(!Number.isInteger(rank)||rank<1||rank>SPIRIT_ROWS.length))fail();
   const cost=field==='owned'?(c.fusionCosts?.[id]??entry.stars*20):
    paidForTraining(c,entry,rank);
   if((expected[id]??0)<cost)fail();
   expected[id]=expected[id]!-cost;
  }
 }
 if('standby' in c&&(!Array.isArray(c.standby)||c.standby.length>SPIRIT_RULES.slots||
    new Set(c.standby).size!==c.standby.length||c.standby.some(id=>!spiritById(id)||c.owned?.[id]!==true)))fail();
 if(Object.keys(c.fragments).length!==Object.keys(expected).length||
    SPIRIT_BESTIARY.some(({id})=>c.fragments[id]!==expected[id]))fail();
}
