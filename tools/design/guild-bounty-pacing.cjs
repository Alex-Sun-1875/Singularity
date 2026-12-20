'use strict';

// Design model only. Run with node tools/design/guild-bounty-pacing.cjs
// No game saves or generated build files are read or written.
const path = require('node:path');
const cocos = path.resolve(__dirname, '../../src/cocos');
require(require.resolve('tsx/cjs', {paths: [cocos]}));
const data = file => require(path.join(cocos, 'assets/scripts', file + '.ts'));
const {CAMPAIGN_PACING: pace} = data('data/progression/CampaignProgression');
const {CHAPTER_ECONOMY, GEM_SYNTHESIS_FEES} = data('data/economy/Economy');
const {GEM_STATS, GEM_OPEN_COST, GEM_SOCKET_LEVELS, GEM_POLICY, gemSynthesisOutcome, gemSynthesisCap, gemTierForLevel} = data('data/gems/Gems');
const {equipmentD20, equipmentRandomWord} = data('equipment/common/EquipmentRandom');
const {forgingThreshold} = data('data/crafting/EquipmentForging');
const {EQUIPMENT} = data('data/equipment/Equipment');
const {endScenario: budget} = require('../../docs/design/shop-economy-v1.json');

// Keep the historical pursuit scenarios and use the current workshop recipe.
const {bountyBands,bountyGold,BOUNTY_LEVEL}=data('automation/common/Bounty');
const {bountyContents}=data('data/treasure/BountyChests');
const stoneUnlock=data('data/automation/GuildPostings').boardFor('gear').level;
const sum = values => values.reduce((a,b) => a+b, 0);
const units = GEM_POLICY.synthesisUnits, recipe = units * GEM_POLICY.inputGems;
const slots = 1 + budget.otherSlots, target = slots * GEM_OPEN_COST.length;
const drills = slots * sum(GEM_OPEN_COST), fitting = drills + units * target;
const expenses = forgingThreshold(EQUIPMENT[budget.mainWeaponId], budget.mainWeaponRank)
  + budget.otherSlots * forgingThreshold(EQUIPMENT[budget.otherSlotReferenceId], budget.otherSlotRank)
  + budget.equipmentAllowance + budget.supplyAllowance + budget.stoneSynthesisAllowance + budget.inheritanceAllowance;
const gross = sum(CHAPTER_ECONOMY.map(c => c.total));
const trials = 10000, dayLimit = 240, seed = 20261215;

function bountyFaces(level) {
  if(level<BOUNTY_LEVEL)return undefined;
  const faces=bountyBands(false).flatMap(({lo,hi,tier})=>Array(hi-lo+1).fill(tier));
  if (faces.length!==20) throw Error('Invalid D20 reward table');
  return faces;
}

function schedule(daily, exploration) {
  const days = [];
  let chapter = 1;
  for (let day=1; day<=dayLimit; day++) {
    if (chapter<8 && day>pace.chapterEndDays[chapter-1]) chapter++;
    const start = pace.chapterEndDays[chapter-2] ?? 0;
    const span = pace.chapterEndDays[chapter-1]-start, offset = day-start;
    const active = pace.chapterActiveDays[chapter-1];
    const campaign = day<=pace.calendarDays;
    const plays = campaign ? Math.floor(offset*active/span)>Math.floor((offset-1)*active/span)
      : (day-pace.calendarDays)%7!==0;
    const level = Math.min(80, (chapter-1)*10 + Math.floor(10*offset/span));
    const income = campaign ? CHAPTER_ECONOMY[chapter-1].total*((exploration ? 1 : 2/3)-expenses/gross)/span : 0;
    const faces = bountyFaces(level);
    const cap=gemSynthesisCap(gemTierForLevel(level),chapter);
    const tiers = [4,3,2,1].filter(t => t<cap);
    days.push({day, level, chapter, income, faces, tiers, cap, plays: faces && (daily || plays)});
  }
  return days;
}

// Simultaneous independent D20s keep one face. A successful pursuit grants
// another throw with the same equipment, never another attribute or reward.
function throwD20(key, phase, ring) {
  const goldDie = equipmentD20(key, phase);
  return ring ? Math.max(goldDie, equipmentD20(key, phase+'-silver')) : goldDie;
}

function settle(d, key, strategy, ring) {
  const first = throwD20(key,'first',ring);
  const tier = d.faces[first-1];
  let roll=first, paid=true;
  if (tier<d.faces[19] && (strategy==='all' || (strategy==='low' && tier===d.faces[0]))) {
    paid=equipmentRandomWord(key,'pursuit') < .8 * 2**32; // Model the fight's win rate only.
    if (paid) roll=Math.max(first,throwD20(key,'second',ring));
  }
  const gold = bountyGold(d.chapter,roll);
  const {stoneTier,stones}=bountyContents(d.faces[roll-1],throwD20(key,'open',ring),d.level,d.chapter);
  return {tier:stoneTier,stones:d.level>=stoneUnlock&&equipmentRandomWord(key,'category')%3===0?stones:0,
    gold:paid ? gold : 0, stat:equipmentRandomWord(key,'attr')%GEM_STATS.length};
}

function finish(days, run, strategy, unlimited, perDay, equipRing) {
  const bank = Array.from({length:6}, () => GEM_STATS.map(() => 0));
  let gold = unlimited ? Infinity : 0, orders=0, crafts=0;
  // Same job and synthesis draws across policies, independent of pursuit decisions.
  const base = seed + run*dayLimit*10;
  for (const d of days) {
    gold+=d.income;
    if (!d.plays) continue;
    // Assume the quest areas are open and the ring is forged as soon as both
    // requirements are met. The story trial itself pays no bounty.
    for (let i=0; i<perDay; i++) {
      const ring = equipRing && d.level>=18 && orders>=50;
      const reward = settle(d,base+orders++,strategy,ring);
      gold+=reward.gold;
      bank[reward.tier][reward.stat]+=units*reward.stones;
    }
    // One visit per active day. Budget socket opening and final inlay first.
    // The ring applies to turn-in and opening. Crafting spends matching materials even on a miss.
    for (const tier of d.tiers) {
      const input=bank[tier], fee=GEM_SYNTHESIS_FEES[tier];
      while (gold>=fitting+fee) {
        let stat=0;
        for(let i=1;i<input.length;i++)if(input[i]>input[stat])stat=i;
        if(input[stat]<recipe)break;
        input[stat]-=recipe;
        gold-=fee;
        const result=gemSynthesisOutcome(equipmentD20(base+crafts++,'craft'),tier,d.cap);
        if(result.count)bank[result.tier][stat]+=result.count*units;
      }
    }
    if (d.level<GEM_SOCKET_LEVELS.at(-1) || orders<drills || gold<fitting) continue;
    // Two-handed loadout. Attack gems only fit the five main-hand sockets.
    const usable = sum(bank[5].map((amount,i) =>
      Math.min(Math.floor(amount/units), GEM_STATS[i]==='power' ? GEM_OPEN_COST.length : target)));
    if (usable>=target) return d.day;
  }
  return dayLimit+1;
}

function evaluate(label, {daily=false, strategy='low', unlimited=false, exploration=false,
  perDay=10, equipRing=true}={}) {
  if (!Number.isInteger(perDay) || perDay<0 || perDay>10) throw Error('Expected 0–10 orders per day');
  const days = schedule(daily,exploration);
  const results = Array.from({length:trials}, (_,i) => finish(days,i,strategy,unlimited,perDay,equipRing)).sort((a,b)=>a-b);
  const quantile = p => {
    const value = results[Math.ceil(trials*p)-1];
    return value>dayLimit ? '>'+dayLimit : value;
  };
  // Slow schedules may still be incomplete at the end of the window.
  const mean = results.at(-1)>dayLimit ? '—' : +(sum(results)/trials).toFixed(1);
  return {label, mean, p10:quantile(.1), median:quantile(.5),
    p90:quantile(.9), by120Pct:+(100*results.filter(d=>d<=120).length/trials).toFixed(1)};
}

console.log({trials, seed, target, drills, fitting, expenses, storyGold:gross*2/3});
console.table([
  evaluate('10 daily, no ring', {equipRing:false,daily:true}),
  ...[3,5,8,9,10].map(perDay=>evaluate(perDay+' daily, ring', {daily:true,perDay})),
  evaluate('Play days, no ring', {equipRing:false}),
  evaluate('Play days, ring'),
  evaluate('No pursuit', {strategy:'none'}),
  evaluate('Always pursue', {strategy:'all'}),
  evaluate('Full exploration gold', {exploration:true}),
  evaluate('Unlimited gold', {unlimited:true}),
]);
