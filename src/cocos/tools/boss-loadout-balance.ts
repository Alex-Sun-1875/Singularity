/**
 * Same-level, fully invested rematch fixture. Includes acquired artifacts, finite supplies,
 * actual map navigation and GameSession combat. It does not simulate farming the equipment.
 * Runs the main encounters by default. Select other released bosses by their stable ID.
 * From src/cocos: tsx tools/boss-loadout-balance.ts --boss=BOSS_R1 --families=WAR,BOW
 * --gear=journey uses the first challenge, chapter weapons, modest forging and checkpoint supplies. Default is a full-kit rematch.
 * --encounter=first|rematch overrides the fight independently of gear. First challenges carry the checkpoint supply.
 * --driver=quest runs the live quest controller. Compare --gear=starter|journey|full,
 * --level-offset=-2 and --attributes=unspent against the same-level recommended allocation.
 * --offset=0 --trials=12 --output=report.json. Use --offset=100 for independent holdout seeds.
 * Navigation uses authored collision footprints and terrain elevation. The test runs without a Cocos scene.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { riverDistrict, riverObstacles } from '../assets/scripts/chapters/chapter-03/data/RiverFields';
import { GameSession, freshEnemyState, type EnemyState } from '../assets/scripts/core/GameSession';
import type { AreaDef, EnemySpawn, InputFrame, Point, WorldQuery } from '../assets/scripts/core/Contracts';
import { AREAS } from '../assets/scripts/world/data/WorldData';
import { dungeonPlan, dungeonElevation } from '../assets/scripts/world/data/PalaceDungeons';
import { getTerrain } from '../assets/scripts/world/runtime/Terrain';
import { Navigation } from '../assets/scripts/navigation/runtime/Navigation';
import { EARLY_CONTENT_PACKS } from '../assets/scripts/campaign/data/EarlyChapterContent';
import { MAIN_STORY_BOSSES } from '../assets/scripts/chapters/data/MainStoryBosses';
import { chapterForArea, playableArea } from '../assets/scripts/journey/data/ChapterJourney';
import { COMBAT_LOADOUTS, type CombatFamily } from '../assets/scripts/progression/common/CombatLoadouts';
import { awardXp, cumulativeXp, attributePointBudget, skillRankSpent, skillPointBudget } from '../assets/scripts/progression/common/Progression';
import { PLAYER_MAX_LEVEL } from '../assets/scripts/progression/data/CampaignProgression';
import { EQUIPMENT } from '../assets/scripts/equipment/data/Equipment';
import { artifactWeaponForStyle } from '../assets/scripts/equipment/data/GrowingEquipment';
import { CHECKPOINT_SUPPLIES, SUPPLIES } from '../assets/scripts/equipment/data/Supplies';
import { forgingLevelCap, forgingThreshold } from '../assets/scripts/crafting/data/EquipmentForging';
import { syncRandomForging } from '../assets/scripts/crafting/common/EquipmentForging';
import { gemCapacity, gemSocketCapForLevel, gemTierCap, gemUnits, type GemStat, type GemTier } from '../assets/scripts/gems/data/Gems';
import { Automation } from '../assets/scripts/automation/common/Automation';
import { BUILD_PROFILE } from '../assets/scripts/shared/BuildProfile';
import { recommendedAttributeSpend } from '../assets/scripts/combat/common/ClassResource';

const fightLimitSeconds = 600;
const firstChallengeWinRateTarget = { min: .4, max: .6 };
const roleWinRateTarget = { min: .5, max: .6 };
const rangedWinRateMinimum = .4;
function option(name: string) {
  const prefix = '--' + name + '=';
  return process.argv.slice(2).find(value => value.startsWith(prefix))?.slice(prefix.length);
}

const families = (option('families') ?? 'WAR,BOW,FIR,THU').split(',') as CombatFamily[];
const trials = Number(option('trials') ?? 12);
const offset = Number(option('offset') ?? 0);
if (!Number.isSafeInteger(trials) || trials < 1 || !Number.isSafeInteger(offset) || offset < 0 ||
  families.some(family => !Object.hasOwn(COMBAT_LOADOUTS, family))) throw Error('Invalid family or seed range');
const seeds = option('seeds')?.split(',').map(Number) ?? Array.from({ length: trials }, (_, i) => 73014 + (offset + i) * 7919);
if (seeds.some(seed => !Number.isSafeInteger(seed) || seed < 1) || new Set(seeds).size !== seeds.length) throw Error('Invalid seeds');
if (BUILD_PROFILE.name === 'dev') throw Error('Use normal test or release combat rules');

const driver=option('driver')??'reaction';
if(driver!=='reaction'&&driver!=='quest')throw Error('Use --driver=reaction or quest');
const dt=driver==='quest'?1/60:.04;
const responseSeconds=driver==='quest'?0:.32;
const gearType=option('gear')??'full';
if(gearType!=='starter'&&gearType!=='journey'&&gearType!=='full')throw Error('Use --gear=starter, journey or full');
const journeyGear=gearType==='journey';
const levelOffset=Number(option('level-offset')??0);
if(!Number.isSafeInteger(levelOffset))throw Error('Invalid level offset');
const attributePlan=option('attributes')??'recommended';
if(attributePlan!=='unspent'&&attributePlan!=='recommended')throw Error('Use --attributes=recommended or unspent');
const encounterType=option('encounter')??(gearType==='full'?'rematch':'first');
if(encounterType!=='first'&&encounterType!=='rematch')throw Error('Use --encounter=first or rematch');
const firstChallenge=encounterType==='first';
function gearFor(level: number, family: CombatFamily) {
  if(gearType==='starter')return {weapon:COMBAT_LOADOUTS[family].weapon,head:'A01',chest:'A06',feet:'A13'};
  if(journeyGear)return {weapon:(level>=16?'CJ2_HUNT_':'CJ1_HUNT_')+family,head:'A01',chest:'A06',hands:level>=14?'LC2_T_E':'A09',feet:'A13',ringLeft:'J03',...(level>10?{ringRight:'LC1_T_L'}:{}),necklace:'J08'};
  const slots = {
    head: 'A02',
    chest: level >= 8 ? 'LC1_B_E' : 'A06',
    hands: level >= 14 ? 'SQ_LAMP_HANDS' : 'A09',
    feet: level >= 8 ? 'SQ_HUNT_BOOTS' : 'A14',
    ringLeft: 'DG_L05',
    ringRight: level >= 18 ? 'SQ_HIGHLAND_PATROL_RING' : level >= 8 ? 'LC1_T_L' : 'SQ_LETTER_RING',
  };
  return { weapon: artifactWeaponForStyle[family], ...slots, necklace: 'DG_A02' };
}

function prepare(game: GameSession, level: number, family: CombatFamily, secondChapter: boolean) {
  const s = game.state, p = s.progression;
  game.enter(AREAS[secondChapter ? 'H01' : 'S01']);
  awardXp(p, 'balance-fixture-level', cumulativeXp(level));
  const eligibleGear=Object.fromEntries(Object.entries(gearFor(level,family))
    .filter(([,id])=>level>=(EQUIPMENT[id].requiredLevel??1)));
  const gear={...eligibleGear,weapon:eligibleGear.weapon??COMBAT_LOADOUTS[family].weapon};
  for (const [slot, id] of Object.entries(gear)) {
    s.inventory[id] = 1;
    s.provenance[id] = 'balance-fixture';
    if (!game.equip(id, slot)) throw Error('Rejected equipment: ' + slot + '/' + id);
  }
  game.applyCombatLoadout(family, gear.weapon);
  const attributes = { strength: 10, dexterity: 10, intellect: 10, vitality: 10 };
  const {primary,secondary,primaryPoints,secondaryPoints}=recommendedAttributeSpend(family,attributePointBudget(level));
  if(attributePlan==='recommended'){
    attributes[primary]+=primaryPoints;
    attributes[secondary]+=secondaryPoints;
  }
  if (!game.applyAttributePlan(attributes, game.attributePlanToken())) throw Error('Invalid attribute budget');
  game.allocateAutomaticProgression();
  // The fixed loadout sometimes leaves one point. Spend that on an unlocked class skill.
  for (const id of Object.keys(p.learned).filter(id => id.startsWith(family + '_') || id.startsWith('COM_'))) {
    while (p.learned[id] > 0 && p.learned[id] < 5 && p.skillPoints >= p.learned[id]) {
      if (!game.learnSkill(id)) throw Error('Rejected available skill rank: ' + id);
    }
  }
  if (p.skillPoints || Object.values(p.learned).reduce((n, r) => n + skillRankSpent(r), 0) !== skillPointBudget(level, p.secondChapter)) {
    throw Error('Unspent or illegal skill budget for ' + level + '/' + family);
  }
  const investment = Object.entries(gear).map(([slot, id]) => {
    const item = EQUIPMENT[id];
    const rank = gearType==='starter'?0:Math.min(Math.max(0,forgingLevelCap(level)-(journeyGear?1:0)), item.maxEnhance ?? 0);
    // Grant the finished item. Use normal level gates, seeded affixes and gem stat calculations.
    if (rank) s.forging.experience[id] = forgingThreshold(item, rank);
    const opened = Math.min(gearType==='starter'?0:journeyGear?1:5,gemCapacity(item), gemSocketCapForLevel(level));
    const tier = (journeyGear?1:gemTierCap(s)) as GemTier;
    const stats: GemStat[] = slot === 'weapon' || slot.startsWith('ring')
      ? ['power', 'criticalChance', 'criticalDamage']
      : ['maxHp', 'armor', 'power'];
    if (opened) s.gems.items[id] = {
      opened, sockets: Array.from({ length: 5 }, (_, i) =>
        i < opened ? { stat: stats[i % stats.length], tier, units: gemUnits(item) } : null)
    };
    return { slot, id, rank, opened, tier };
  });
  syncRandomForging(s);
  if (s.equipment.offhand || s.equipment.weapon !== gear.weapon || s.combat.family !== family || p.level !== level) {
    throw Error('Invalid class, level or two-handed weapon');
  }
  return { level, attributes, unspentAttributes:p.unspentPoints, learned: { ...p.learned }, investment };
}

function arenaQuery(area: AreaDef) {
  const terrain = getTerrain(area);
  const vault = dungeonPlan(area.id);
  // River districts stream their collision plan only on entry in the Cocos client.
  const field = riverDistrict(area.id);
  const walls = field ? riverObstacles(JSON.parse(readFileSync(new URL('../assets/resources/expedition/'+field.key+'/plan.json', import.meta.url),'utf8'))) : area.obstacles;
  const nav = new Navigation(area.width, area.depth, [...walls, ...terrain.barriers], !!field);
  const world: WorldQuery = {
    move(point, delta, radius) {
      const result = { x: point.x, z: point.z };
      const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / .10));
      const dx = delta.x / steps, dz = delta.z / steps;
      for (let i = 0; i < steps; i++) {
        if (!nav.blockedAt(result.x + dx, result.z, radius)) result.x += dx;
        if (!nav.blockedAt(result.x, result.z + dz, radius)) result.z += dz;
      }
      return result;
    },
    visible: (a, b) => nav.visible(a, b),
    height: vault ? p => dungeonElevation(vault, p.z) : terrain.height,
    path: (a, b) => nav.path(a, b),
  };
  return { nav, world };
}

type Driver = {
  evadeDashed: boolean;
  evade(game: GameSession, world: WorldQuery, boss: EnemyState, timeStep: number): { input: InputFrame } | null;
  fight(game: GameSession, world: WorldQuery, timeStep: number, scope: 'clear', boss: EnemyState): { input: InputFrame } | null;
};

function run(area: AreaDef, spawn: EnemySpawn, arena: ReturnType<typeof arenaQuery>, family: CombatFamily, seed: number) {
  const id = spawn.bossId!;
  const bossLevel = freshEnemyState(spawn).level ?? 1;
  const level = Math.min(PLAYER_MAX_LEVEL,Math.max(1,bossLevel+levelOffset));
  const game = new GameSession(seed, arena.world);
  const s = game.state;
  const chapter = chapterForArea(area.id);
  const kit = prepare(game, level, family, chapter >= 2);
  const pack = EARLY_CONTENT_PACKS.find(entry => entry.area === area.id && entry.enemies.some(enemy => enemy.id === spawn.id));
  for (const flag of pack?.requires ?? []) s.flags[flag] = true;
  const metres = family === 'WAR' ? 2 : 7;
  const start: Point | undefined = Array.from({ length: 32 }, (_, i) => i * Math.PI / 16)
    .map(a => ({ x: spawn.x + Math.sin(a) * metres, z: spawn.z + Math.cos(a) * metres }))
    .find(q => !arena.nav.blocked(q, .42) && arena.nav.visible(q, spawn));
  if (!start) throw Error('No clear starting lane for ' + id);
  const encounter=firstChallenge?spawn:{...spawn,respawnCount:1};
  game.enter({ ...area, enemies: [encounter] }, start);
  const boss = s.enemies.find(enemy => enemy.id === spawn.id);
  if (!boss) throw Error('Boss failed to spawn: ' + id);
  s.enemies = [boss];
  game.setMovementSpeed(5);
  s.player.hp = s.player.maxHp;
  s.player.focus = s.player.maxFocus;
  // Hold supplies constant across the four builds. Chapter two carries one additional checkpoint stock.
  const chapterSupply = (firstChallenge?1:chapter) * CHECKPOINT_SUPPLIES.healthPotions;
  const healthStock = Math.min(SUPPLIES.SUPPLY_HEALTH.capacity, chapterSupply);
  s.player.healthPotions = healthStock;
  const initial = { ...kit, bossLevel, startDistance: metres, healthStock, maxHp: s.player.maxHp, bossHp: boss.maxHp };
  const automation = new Automation();
  if(driver==='quest'){
    automation.setMode('quest');
    automation.navigate({area:area.id,point:boss,label:id,bossKey:id,bossLife:boss.respawnCount??0,enemyId:boss.id},true);
  }
  const pilot = automation as unknown as Driver;
  let firstThreat: number | undefined;
  let incoming = 0, outgoing = 0, seconds = 0, starts = 0;
  let earlyExit:'withdrawn'|'blocked'|undefined;
  const combat = { closeSeconds: 0, rangedSeconds: 0, lowResourceSeconds: 0, absorbed: 0, persistentFireDamage: 0, wardHits: 0, evades: 0, interruptions: 0 };
  const hurtBy: Record<string, number> = {};
  for (let frame = 0; frame < fightLimitSeconds / dt && s.status !== 'dead' && boss.hp > 0; frame++) {
    let input:InputFrame;
    if(driver==='quest'){
      const step=automation.update(game,arena.world,AREAS,dt);
      if(step.travel||automation.paused){earlyExit=step.travel?'withdrawn':'blocked';break;}
      if(step.prepare)game.allocateAutomaticProgression();
      if(step.equip)game.equip(step.equip.item,step.equip.slot);
      if(step.interact)throw Error('Unexpected interaction during '+id);
      input=step.input;
    }else{
      if (!s.action && s.player.hp / s.player.maxHp <= .54 && s.player.healthPotions > 0 && !(s.cooldowns.consumable > 0)) game.useConsumable('health');
      const defense = pilot.evade(game, arena.world, boss, dt);
      firstThreat = defense ? firstThreat ?? s.time : undefined;
      const react = defense && firstThreat !== undefined && s.time - firstThreat + 1e-6 >= responseSeconds;
      // A delayed roll input hasn't reached GameSession yet.
      if (!react && defense?.input.dash) pilot.evadeDashed = false;
      input = (react ? defense : pilot.fight(game, arena.world, dt, 'clear', boss))?.input ?? { x: 0, z: 0 };
    }
    const events = game.advance(dt, input);
    if(driver==='quest')automation.observeLoot(events);
    seconds += dt;
    const distance = Math.hypot(s.player.x-boss.x,s.player.z-boss.z);
    if (distance <= 3.2) combat.closeSeconds += dt;
    if (distance >= 4.5) combat.rangedSeconds += dt;
    if (s.player.focus < .2*s.player.maxFocus) combat.lowResourceSeconds += dt;
    for (const event of events) {
      if (event.type === 'enemy_attack_begin' && event.enemyId === boss.id && event.stepIndex===0) starts++;
      if (event.type === 'hurt') {
        incoming += Number(event.hpLost);
        combat.absorbed += Number(event.absorbed ?? 0);
      }
      if (event.type === 'evade' && event.id === 'player') combat.evades++;
      if (event.type === 'player_control') combat.interruptions++;
      if (event.type === 'skill_status' && event.status === 'wardHit') combat.wardHits++;
      if (event.type === 'hit' && event.id === boss.id) {
        const damage = Number(event.hpLost);
        outgoing += damage;
        if (event.source === 'burn' || event.skillId === 'FIR_04' || event.skillId === 'FIR_05') combat.persistentFireDamage += damage;
      }
      if (event.type === 'enemy_attack_hit' && event.enemyId === boss.id) {
        const move = String(event.moveId);
        hurtBy[move] = (hurtBy[move] ?? 0) + 1;
      }
    }
  }
  const outcome = boss.hp <= 0 ? 'win' : s.status === 'dead' ? 'dead' : earlyExit??'timeout';
  return {
    id, area: area.id, open: playableArea(area.id), family, seed, outcome, seconds: +seconds.toFixed(2),
    remainingBossHp: boss.hp, remainingPlayerHp: s.player.hp, healthUsed: healthStock - s.player.healthPotions,
    incoming, outgoing, starts, hurtBy, initial, combat
  };
}

function median(values: number[]) {
  const sorted = values.sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length/2);
  return sorted.length ? (sorted[mid]+sorted[Math.floor((sorted.length-1)/2)])/2 : null;
}

function summarize(runs: ReturnType<typeof run>[], target: typeof roleWinRateTarget|null) {
  const {id,family} = runs[0];
  const wins = runs.filter(r=>r.outcome==='win');
  const deaths = runs.filter(r=>r.outcome==='dead');
  const rate = wins.length/runs.length;
  const verdict = !target ? null : rate < target.min ? 'below' : rate > target.max ? 'above' : 'in-range';
  return {
    id, family, trials:runs.length, wins:wins.length, deaths:deaths.length,
    withdrawals:runs.filter(r=>r.outcome==='withdrawn').length, blocks:runs.filter(r=>r.outcome==='blocked').length,
    timeouts:runs.filter(r=>r.outcome==='timeout').length,
    winRate:rate, verdict, meetsRangedMinimum:target===roleWinRateTarget&&family!=='WAR'?rate>=rangedWinRateMinimum:null,
    medianWinSeconds:median(wins.map(r=>r.seconds)),
    medianBossHpFractionOnDeath:median(deaths.map(r=>r.remainingBossHp/r.initial.bossHp)),
    medianDamagePerSecond:median(runs.map(r=>r.outgoing/r.seconds)),
    medianHpLostPerSecond:median(runs.map(r=>r.incoming/r.seconds)),
    medianPotionsUsed:median(runs.map(r=>r.healthUsed)),
    medianCloseTimeFraction:median(runs.map(r=>r.combat.closeSeconds/r.seconds)),
    medianRangedTimeFraction:median(runs.map(r=>r.combat.rangedSeconds/r.seconds)),
    medianLowResourceTimeFraction:median(runs.map(r=>r.combat.lowResourceSeconds/r.seconds)),
    medianShieldAbsorbed:median(runs.map(r=>r.combat.absorbed)),
    medianPersistentFireDamagePerSecond:median(runs.map(r=>r.combat.persistentFireDamage/r.seconds)),
    medianWardHits:median(runs.map(r=>r.combat.wardHits)),
    medianEvades:median(runs.map(r=>r.combat.evades)),
    medianInterruptions:median(runs.map(r=>r.combat.interruptions))
  };
}

const requested = option('boss')?.split(',').map(id => id.toUpperCase());
const storyAliases: Record<string, string> = Object.fromEntries(Object.entries(MAIN_STORY_BOSSES).map(([key, b]) => [key.toUpperCase(), b.id]));
const selected = requested?.map(id => storyAliases[id] ?? id) ?? Object.values(MAIN_STORY_BOSSES).map(boss => boss.id);
const roster = Object.values(AREAS).flatMap(area => area.enemies.filter(e => e.bossId && !e.respawnSeconds).map(spawn => ({ area, spawn })));
if (selected.some(id => !roster.some(({ spawn }) => spawn.bossId === id))) throw Error('Unknown boss ID');
const unavailable = roster.filter(({ area, spawn }) => !playableArea(area.id) || (freshEnemyState(spawn).level ?? 1) > PLAYER_MAX_LEVEL)
  .map(({ area, spawn }) => ({ id: spawn.bossId!, area: area.id, level: freshEnemyState(spawn).level, characterCap: PLAYER_MAX_LEVEL }));
if (selected.some(id => unavailable.some(entry => entry.id === id))) throw Error('Same-level fight unavailable: ' + JSON.stringify(unavailable.filter(entry => selected.includes(entry.id))));
const rows = [];
const summary = [];
for (const { area, spawn } of roster) {
  if (unavailable.some(entry => entry.id === spawn.bossId)) continue;
  if (!selected.includes(spawn.bossId!)) continue;
  const arena = arenaQuery(area);
  const balanceGear = driver==='reaction'&&levelOffset===0&&attributePlan==='recommended'&&(firstChallenge ? journeyGear : gearType==='full');
  const target = Object.values(storyAliases).includes(spawn.bossId!) && balanceGear
    ? (firstChallenge ? firstChallengeWinRateTarget : roleWinRateTarget) : null;
  for (const family of families) {
    const runs = seeds.map(seed => run(area, spawn, arena, family, seed));
    const result = summarize(runs,target);
    summary.push(result);
    rows.push(...runs);
    const times=runs.filter(r=>r.outcome==='win').map(r=>r.seconds).sort((a,b)=>a-b);
    console.log(result.id, result.family, `${result.wins}/${result.trials} (${(100*result.winRate).toFixed(1)}%)`,
      result.meetsRangedMinimum===false?'below-ranged-minimum':result.verdict??'',
      'withdrawals',result.withdrawals,'blocks',result.blocks,'timeouts',result.timeouts,'win seconds min/median/max',
      times.length?[times[0],result.medianWinSeconds!,times[times.length-1]].map(v=>v.toFixed(2)).join('/'):'—');
  }
}
const output = option('output');
if (output) writeFileSync(output, JSON.stringify({ driver, dt, responseSeconds, fightLimitSeconds, encounter:encounterType, gear:gearType, levelOffset, attributePlan, seeds, unavailable, firstChallengeWinRateTarget, roleWinRateTarget, rangedWinRateMinimum, summary, rows }, null, 2) + '\n');
