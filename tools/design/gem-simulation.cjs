'use strict';
// Shared by the Web lab and CLI. Use the same V5.2 roll table as the game.
const model=require('../../source-art/ui/guild-bounties-v1/chest-yields-v5.js');
const {CAMPAIGN_PACING:pace}=require('../../src/cocos/assets/scripts/data/progression/CampaignProgression');
const {bountyGold}=require('../../src/cocos/assets/scripts/automation/common/Bounty');
const {bountyContents}=require('../../src/cocos/assets/scripts/data/treasure/BountyChests');
const {boardFor}=require('../../src/cocos/assets/scripts/data/automation/GuildPostings');
const stoneUnlock=boardFor('gear').level;
const {CHAPTER_ECONOMY:eco,GEM_SYNTHESIS_FEES:fee,SHOP_PRICES}=require('../../src/cocos/assets/scripts/data/economy/Economy');
const {GEM_POLICY,GEM_STATS,GEM_SOCKET_LEVELS,GEM_OPEN_COST,gemSynthesisOutcome,gemSynthesisCap,gemTierForLevel}=require('../../src/cocos/assets/scripts/data/gems/Gems');
const {forgingThreshold}=require('../../src/cocos/assets/scripts/data/crafting/EquipmentForging');
const {EQUIPMENT}=require('../../src/cocos/assets/scripts/data/equipment/Equipment');
const {endScenario:b}=require('../../docs/design/shop-economy-v1.json');
const {CHESTS}=require('../../src/cocos/assets/scripts/data/treasure/TreasureCatalog');
const {CHEST_REWARDS,chestPrize,chestDiceCount}=require('../../src/cocos/assets/scripts/data/treasure/ChestRewards');
const {guildTier,WEEKLY_ORDERS}=require('../../src/cocos/assets/scripts/data/automation/GuildRewards');
const {LUCKY_RING_LEVEL}=require('../../src/cocos/assets/scripts/data/equipment/FieldQuestEquipment');
const {BOUNTY_LEVEL,BOUNTY_LIMIT}=require('../../src/cocos/assets/scripts/data/automation/AutomationPolicy');
const M=model.withGame({
  mapCounts:[1,2,3].map(ch=>CHEST_REWARDS.map(r=>CHESTS.filter(c=>!c.blueprint&&c.chapter===ch&&c.tier===r.id).length)),
  chestPrize,chestDiceCount,guildTier,gemTier:gemTierForLevel,bountyGold,bountyContents,stoneUnlock,
  dailyLimit:BOUNTY_LIMIT,unlock:BOUNTY_LEVEL,weeklyOrders:WEEKLY_ORDERS,
  current(i,chapter){
    return M.mean(i+1,{source:'map',chapter,level:chapter*10,ring:false});
  }
});
const recipe=GEM_POLICY.inputGems*GEM_POLICY.synthesisUnits;
const sum=xs=>xs.reduce((s,v)=>s+v,0);
const slots=b.otherSlots+1,holes=slots*GEM_OPEN_COST.length,drills=slots*sum(GEM_OPEN_COST),fit=drills+holes*5;
const gross=sum(eco.map(c=>c.total));
const reserved=forgingThreshold(EQUIPMENT[b.mainWeaponId],b.mainWeaponRank)
 +b.otherSlots*forgingThreshold(EQUIPMENT[b.otherSlotReferenceId],b.otherSlotRank)
 +b.equipmentAllowance+b.supplyAllowance+b.stoneSynthesisAllowance+b.inheritanceAllowance;
const limit=240,seed=20261216,legendAfter=pace.chapterEndDays[1];

function rng(state){
 return n=>{state^=state<<13;state^=state>>>17;state^=state<<5;return Math.floor((state>>>0)/4294967296*n)};
}
function schedule() {
 const days=[];
 for(let day=1;day<=limit;day++){
   const chapter=1+pace.chapterEndDays.slice(0,-1).filter(end=>day>end).length;
   const start=pace.chapterEndDays[chapter-2]||0,span=pace.chapterEndDays[chapter-1]-start;
   const level=Math.min(80,(chapter-1)*10+Math.floor((day-start)*10/span));
   const plays=day<=90?Math.floor((day-start)*pace.chapterActiveDays[chapter-1]/span)>
     Math.floor((day-1-start)*pace.chapterActiveDays[chapter-1]/span):(day-90)%7!==0;
   const income=day<=pace.calendarDays?eco[chapter-1].total*(2/3-reserved/gross)/span:0;
   const cap=gemSynthesisCap(gemTierForLevel(level),chapter);
   const tiers=[4,3,2,1].filter(t=>t<cap);

   const stones=Array.from({length:6},(_,tier)=>Array.from({length:21},(_,score)=>
     score&&tier?bountyContents(tier,score,level,chapter):null));
   const boxes=Array.from({length:6},(_,tier)=>Array.from({length:21},(_,score)=>{
     if(!score||tier<2)return null;
     const r=M.reward(tier,score,{chapter,level,source:'repeat'});
     const gems=[];
     for(let i=5;i>=1;i--)for(let j=0;j<r['g'+i];j++)gems.push(i);

     return {gold:r.gold,gems,choose:r.gemChoice};
   }));
   days.push({day,chapter,level,plays,income,tiers,stones,boxes,ring:level>=LUCKY_RING_LEVEL,cap});
 }
 return days;
}
let days;
function calendar(){return days??=schedule();}
const idx=GEM_STATS.indexOf('power');

const empty=()=>Array.from({length:6},()=>new Int32Array(5));
// 35 normal five-unit sockets, five main-hand four-unit sockets, five off-hand one-unit sockets.
// Attack is allowed only in the main hand. Test exact placement when synthesis leaves partial gems.
function usable(bank,bow){
 const units=bank[5];
 if(bow)return Math.min(5,Math.floor(units[0]/5))+sum(units.slice(1).map(n=>Math.floor(n/5)))>=40;
 if(sum(units)-Math.max(0,units[0]-20)<200)return false;
 const attack=Math.min(5,Math.floor(units[0]/4));
 if(sum(units)-units[0]+4*attack<200)return false;
 function place(stat,left,fives){
   if(stat===5)return !left&&fives>=35;
   for(let n=Math.min(left,Math.floor(units[stat]/4));n>=0;n--){
     if(place(stat+1,left-n,fives+Math.floor((units[stat]-4*n)/5)))return true;
   }
   return false;
 }
 return place(1,5-attack,0);
}
function simulate(i,{orders=BOUNTY_LIMIT,weekly=2,bow=false,skip=false,shop=false,mode='direct',price=fee[4],story=true,ring=true,legend=true}){
 orders=Math.min(orders,BOUNTY_LIMIT);
 const rand=rng(Math.imul(i+1,0x9e3779b1)^seed),craft=rng(Math.imul(i+1,0x9e3779b1)^0x8315203b);
 const bank=empty();
 // The three policies leave all random draws for earnings on the same stream.
 let gold=0,material=0,visited=0,ready=0,finish=0,spent=0,created=0,raw=0,seven=0;
 const roll=n=>1+Math.max(rand(20),n>1?rand(20):0,n>2?rand(20):0);
 function box(d,kind,lucky,stone=false){
   const face=roll(1+Number(lucky)+Number(kind==='legend'));
   const tier=M.tierFor(kind,face);
   if(kind!=='room'){
     material++;gold+=bountyGold(d.chapter,face);
     if(stone){
       const r=d.stones[tier][roll(M.rollCount(tier,lucky))];
       bank[r.stoneTier][r.chooseStat?1:rand(5)]+=r.stones*GEM_POLICY.exchangeUnits;
     }
     return;
   }
   if(!tier)return;
   const x=d.boxes[tier][roll(M.rollCount(tier,lucky))];
   gold+=x.gold;
   for(let j=0;j<x.gems.length;j++){
     const rank=x.gems[j],attr=rand(5);
     bank[rank][x.choose&&j===0?1:attr]+=GEM_POLICY.exchangeUnits;
     if(rank===5)raw++;
   }
 }
 for(const d of calendar()){
   if(story)gold+=d.income;
   if(d.level<BOUNTY_LEVEL||(skip&&!d.plays))continue;
   const lucky=ring&&d.ring;
   for(let j=0;j<orders;j++){
     const special=legend&&d.day>legendAfter&&j===0;
     box(d,special?'legend':'ordinary',lucky,special||d.level>=stoneUnlock&&rand(3)===0);
   }
   const rooms=M.roomCount(Math.max(0,d.day-legendAfter),orders-Number(legend),weekly);
   while(visited<rooms){box(d,'room',lucky);visited++}
   const gap=Math.max(0,drills-material);
   // Protect the entire fitting budget before deciding how much to craft.
   const min=fit+(shop?gap*SHOP_PRICES.drills:0);
   if(mode!=='direct'){
     // One daily workshop visit. Consume the same-stat units specified by the Cocos recipe.
     for(const t of d.tiers){
       if(mode==='priority'&&t!==4)continue;
       const cost=t===4?price:fee[t];
       const input=bank[t],out=bank[t+1];
       while(gold>=min+cost){
         if(t===4&&usable(bank,bow))break;
         let best=-1;
         for(let s=0;s<5;s++){
           if(t===4&&s===idx&&out[s]>=(bow?25:20))continue;
           if(input[s]>=recipe&&(best<0||input[s]>input[best]))best=s;
         }
         if(best<0)break;
         input[best]-=recipe;
         const result=gemSynthesisOutcome(1+craft(20),t,d.cap);
         if(result.count)bank[result.tier][best]+=result.count*GEM_POLICY.synthesisUnits;
         if(result.tier===5)created+=result.count;
         gold-=cost;spent+=cost;
       }
     }
   }
   if(!ready&&usable(bank,bow))ready=d.day;
   if(d.day===77)seven=raw;
   if(ready&&gemTierForLevel(d.level)>=5&&d.level>=GEM_SOCKET_LEVELS.at(-1)&&gold>=min&&(shop||!gap)){
      finish=d.day;break;
   }
 }
 return [finish||limit+1,ready||limit+1,spent,created,raw,seven];
}
function evaluate(label,settings={},n=10000) {
 const cols=Array.from({length:6},()=>[]);
 for(let i=0;i<n;i++)simulate(i,settings).forEach((v,k)=>cols[k].push(v));
 const [end,ready,spent,made,raw,seven]=cols;
 end.sort((a,b)=>a-b);ready.sort((a,b)=>a-b);
 const pct=d=>+(end.filter(x=>x<=d).length*100/n).toFixed(2);
 const avg=xs=>+(sum(xs)/n).toFixed(2);
 return {label,ready:ready[Math.ceil(n*.5)-1],p10:end[Math.ceil(n*.1)-1],median:end[Math.ceil(n*.5)-1],p90:end[Math.ceil(n*.9)-1],
  d77:pct(77),d90:pct(90),d100:pct(100),d110:pct(110),d120:pct(120),spent:avg(spent),made:avg(made),raw:avg(raw),day77:avg(seven)};
}

// Gross receipts for a full run. Subtract neither workshop spending nor replacement costs.
function journey() {
 const base=M.blank(),loot=M.blank(),total=M.blank();
 let rooms=0,ordinary=0,legend=0;
 for(const d of calendar().slice(0,100)){
    if(d.level<BOUNTY_LEVEL)continue;
    const count=M.roomCount(Math.max(0,d.day-legendAfter),BOUNTY_LIMIT-1,2),isLegend=d.day>legendAfter;
    const opts={level:d.level,chapter:d.chapter,ring:d.ring,ordinary:BOUNTY_LIMIT-Number(isLegend),legend:isLegend,rooms:count-rooms};
    const result=M.plan(opts);
    M.add(base,result.base);M.add(loot,result.loot);M.add(total,result.total);
    ordinary+=opts.ordinary;legend+=Number(isLegend);rooms=count;
 }
 return {ordinary,legend,rooms,base,loot,total};
}

module.exports={schedule,simulate,evaluate,journey,usable,seed,limit,drills,fit,reserved,gross,M};
