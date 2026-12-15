'use strict';

// Design model only. Run with node tools/design/guild-bounty-pacing.cjs
// No game saves or generated build files are read or written.
const path = require('node:path');
const cocos = path.resolve(__dirname, '../../src/cocos');
require(require.resolve('tsx/cjs', {paths: [cocos]}));
const data = file => require(path.join(cocos, 'assets/scripts', file + '.ts'));
const {CAMPAIGN_PACING: pace} = data('progression/data/CampaignProgression');
const {CHAPTER_ECONOMY, GEM_SYNTHESIS_FEES, GEM_TRADE_CHAPTERS} = data('economy/data/Economy');
const {GEM_STATS, GEM_OPEN_COST, GEM_SOCKET_LEVELS, GEM_TIER_LEVELS, gemSynthesisUnits} = data('gems/data/Gems');
const {equipmentD20, equipmentRandomWord} = data('equipment/common/EquipmentRandom');
const {forgingThreshold} = data('crafting/data/EquipmentForging');
const {EQUIPMENT} = data('equipment/data/Equipment');
const {endScenario: budget} = require('../../docs/design/shop-economy-v1.json');

// Minimum level at acceptance, then number of D20 faces for grades I to V.
// These thresholds only affect bounties. Workshop and socket gates are separate.
const rewards = [
  [ 6, 19,  1, 0, 0, 0],
  [10, 15,  4, 1, 0, 0],
  [20, 12,  7, 1, 0, 0],
  [30,  8, 10, 2, 0, 0],
  [40,  4, 12, 4, 0, 0],
  [50,  0, 13, 6, 1, 0],
  [60,  0, 11, 7, 2, 0],
  [70,  0,  8, 8, 3, 1],
  [80,  0,  6, 9, 4, 1],
];
const sum = values => values.reduce((a,b) => a+b, 0);
const units = 5, slots = 1 + budget.otherSlots, target = slots * GEM_OPEN_COST.length;
const drills = slots * sum(GEM_OPEN_COST), fitting = drills + units * target;
const expenses = forgingThreshold(EQUIPMENT[budget.mainWeaponId], budget.mainWeaponRank)
  + budget.otherSlots * forgingThreshold(EQUIPMENT[budget.otherSlotReferenceId], budget.otherSlotRank)
  + budget.equipmentAllowance + budget.supplyAllowance + budget.stoneSynthesisAllowance + budget.inheritanceAllowance;
const gross = sum(CHAPTER_ECONOMY.map(c => c.total));
const trials = 10000, dayLimit = 240, seed = 20261215;

function bountyFaces(level) {
  const band = rewards.findLast(row => level>=row[0]);
  if (!band) return undefined;
  const faces = band.slice(1).flatMap((count,i) => Array(count).fill(i+1));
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
    const tiers = [4,3,2,1].filter(t => level>=GEM_TIER_LEVELS[t+1] && chapter>=GEM_TRADE_CHAPTERS[t+1]);
    days.push({day, level, chapter, income, faces, tiers, plays: faces && (daily || plays)});
  }
  return days;
}

// Use the most plentiful whole gems first. Residual crystals stay with their stat.
function combine(input, output, key, ring) {
  let first, mixed = false;
  for (let n=0; n<5; n++) {
    let pick=0;
    for (let j=1; j<input.length; j++) if (input[j]>input[pick]) pick=j;
    if (n===0) first=pick;
    if (pick!==first) mixed=true;
    input[pick]-=units;
  }
  const stat = mixed ? equipmentRandomWord(key,'mix')%GEM_STATS.length : first;
  output[stat]+=gemSynthesisUnits(throwD20(key,'craft',ring));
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
  const gold = (roll + 3*(d.chapter-1)) * (roll===20 ? 2 : 1);
  return {tier:d.faces[roll-1], gold:paid ? gold : 0, stat:equipmentRandomWord(key,'attr')%GEM_STATS.length};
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
      bank[reward.tier][reward.stat]+=units;
    }
    // One visit per active day. Budget socket opening and final inlay first.
    // The ring can be forged between the last delivery and this workshop visit.
    const ringAtWorkshop = equipRing && d.level>=18 && orders>=50;
    for (const tier of d.tiers) {
      const input=bank[tier], fee=GEM_SYNTHESIS_FEES[tier];
      let available=0;
      for (const stock of input) available+=Math.floor(stock/units);
      while (available>=5 && gold>=fitting+fee) {
        combine(input,bank[tier+1],base+crafts++,ringAtWorkshop);
        available-=5;
        gold-=fee;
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
