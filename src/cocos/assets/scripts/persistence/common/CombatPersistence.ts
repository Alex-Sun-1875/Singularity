import {visitFor} from '../../data/world/VisitCatalog';
import {validOpening,OPENING_SOURCE} from '../../data/chapters/chapter-01/OpeningJourney';
import {LUCKY_RING,LUCKY_RING_LEVEL} from '../../data/equipment/FieldQuestEquipment';
import {QUICK_LUCKY_RING_SOURCE} from '../../debug/common/DevelopmentTools';
import {verification} from '../../debug/common/QuickState';
import {validateVault,validGuildSource} from '../../treasure/common/GuildVault';
import {validateTreasure,validTreasureEquipmentSource} from '../../treasure/common/TreasureRules';
import {dungeonPlan} from '../../data/world/PalaceDungeons';
import {validateEconomyRewards} from '../../economy/common/EconomyRewards';
import {validateShopReceipts} from '../../trading/common/Trading';
import {GOLD_CAPACITY} from '../../data/economy/Economy';
import {validateGoldWallet} from '../../economy/common/GoldWallet';
import {validateCampaignStages} from '../../data/journey/CampaignStages';
import {validateCampaignExperienceReceipts} from '../../data/progression/CampaignExperience';
import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {validChapterTaskEquipmentSource,validateChapterTaskEquipment} from '../../equipment/common/BossLoot';
import {CAMPAIGN_MAX_LEVEL,CAMPAIGN_RULE_RECEIPTS} from '../../data/progression/CampaignProgression';
import {validatePacingFightProgress} from '../../data/campaign/EarlyChapterContent';
import {validateChapterPatrols} from '../../data/chapters/chapter-02/ChapterPatrols';
import {playerCombatAttributes,validateContactSnapshots} from '../../combat/common/CombatAccuracy';
import {resourceMaximum} from '../../combat/common/ClassResource';
import type {GameState} from '../../core/GameSession';
import {EQUIPMENT,MERCHANTS,merchantTradeProof,equipmentStackLimit,isRegularEquipmentLoot} from '../../data/equipment/Equipment';
import {SUPPLIES,isSupplyId,SUPPLY_LOOT_POLICY,supplyDrop} from '../../data/equipment/Supplies';
import {PURE_SKILLS} from '../../data/combat/PureSkills';
import {validateProgression,allocatedSkillRank} from '../../progression/common/Progression';
import {FALCON_TURN_SECONDS,validateCombat} from '../../combat/common/PureCombat';
import {validateDiceSnapshot} from './CheckPersistence';
import {validateEquipmentOwnership,weaponAttackExtras,equippedMaxHealth} from '../../equipment/common/EquipmentDice';
import {CAMPAIGN_EVENTS} from '../../data/campaign/CampaignEvents';
import {validatePeacefulBosses} from '../../campaign/common/PeacefulBosses';
import {GROWING_EQUIPMENT} from '../../data/equipment/GrowingEquipment';
import {validGrowingSource,validateGrowingProgress} from '../../equipment/common/GrowingEquipmentLoot';
import {PLAYABLE_CHAPTERS,riverChapterArea} from '../../data/journey/ChapterJourney';
import {validateJourneyProgress} from '../../journey/common/ChapterJourney';
import {validBossEquipmentSource,validMainBossEquipmentSource,validateBossLoot} from '../../equipment/common/BossLoot';
import {validateEnemyCombat,validateEnemyHazards,validateEnemyProjectile} from '../../combat/common/EnemyCombat';
import {validateForging,itemForgingBonus} from '../../crafting/common/EquipmentForging';
import {validateHuntingExperience} from '../../progression/common/HuntingExperience';
import {validateMercenaryContracts} from '../../journey/common/MercenaryContracts';
import {validateHighlandErrands} from '../../chapters/chapter-02/common/HighlandErrands';
import {isHighlandForgeSource,validHighlandForgeSource} from '../../chapters/chapter-02/common/HighlandPatrol';
import {guildStop,validBountySelection,BOUNTY_LEVEL,bountyTarget,bountyRoll,isBountyTarget} from '../../automation/common/Bounty';
import {GUILD_POSTINGS,isGuildJob,legendary} from '../../data/automation/GuildPostings';
import {validateGems,itemGemBonus} from '../../gems/common/GemWorkshop';
import {validateRedemptions,validRedemptionEquipmentSource} from '../../redemption/common/RedemptionLedger';
import {validateChapterTwoEncounters} from '../../chapters/chapter-02/common/ChapterTwoEncounters';
import {validatePets} from '../../pets/common/PetSystem';
import {petMaxHealth} from '../../pets/common/PetBenefits';
import {validatePetJourneys} from '../../pets/common/PetJourneys';
import {validatePetAccess} from '../../pets/common/PetAccess';
import {HUNT_ENCOUNTERS,HUNT_RESPAWN_SECONDS} from '../../data/world/MonsterEcology';
import {validateAchievementProgress} from '../../achievements/common/AchievementProgress';

const record=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const number=(v:unknown,min=0,max=1e10):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v:unknown,min=0,max=1e10)=>number(v,min,max)&&Number.isInteger(v);
const point=(v:any)=>record(v)&&number(v.x,-5000,5000)&&number(v.z,-5000,5000);
const area=(id:unknown)=>typeof id==='string'&&(!!visitFor(id)||!!dungeonPlan(id)||/^(S(0[1-9]|1\d|20)|S01-T[1-6]|T[1-6]|H(0[1-9]|1\d|20)|B(0[1-9]|1\d|20)|F(0[1-9]|1\d|20)|U1-(0[1-9]|1[01])|U2-0[1-9])$/.test(id));
const strings=(v:unknown,max=20000)=>Array.isArray(v)&&v.length<=max&&v.every(k=>typeof k==='string'&&k.length<200);
/** Validate only the current save format, including complete gameplay records. */
export function validateCurrentSnapshot(value:unknown):asserts value is GameState {
 const fail=()=>{throw new Error('无效的四系技能存档');};if(!record(value))return fail();const s=value as unknown as GameState;
 if(BUILD_PROFILE.name==='release'&&(riverChapterArea(s.area)||s.receipts?.['journey:stage:v2:c3-wind']||s.receipts?.['journey:boss:3']))throw new Error('此旅程包含尚未开放的第三章进度');
 const keys=[...('bounty' in s?['bounty']:[]),'version','opening','progression','combat','dice','seed','area','time','sequence','revision','status','player','enemies','encounters','projectiles','fireZones','barrels','flags','enemyHazards','inventory','provenance','pending','equipment','dialogue','action','cooldowns','receipts','merchantStock','discoveredMerchants','checkpoint','dropRolls','movedDistance','effectCounters','forging','groundLoot','gems','pets','redemption','treasure','achievements'];
 if(Object.keys(s).some(k=>!keys.includes(k))||keys.some(k=>!(k in s))||s.version!==3||!integer(s.seed,1,2147483646)||!area(s.area)||!number(s.time)||!integer(s.sequence)||!integer(s.revision)||!['playing','dead','complete'].includes(s.status))return fail();
 if(!validOpening(s.opening,s.seed,s.receipts?.[OPENING_SOURCE]))return fail();
 if(s.opening.step==='guide'&&(s.equipment?.weapon!==s.receipts[OPENING_SOURCE]||s.combat?.family!==s.opening.family))return fail();
 validateAchievementProgress(s.achievements);
 validateProgression(s.progression);validateDiceSnapshot(s.dice,s.seed,s.flags,s.receipts,s.area);validateForging(s);validateTreasure(s);validateGems(s);validatePets(s);
 const gearStats=Object.fromEntries(Object.keys(s.inventory).map(id=>{const bonus=itemForgingBonus(s,id),gems=itemGemBonus(s,id);for(const key of Object.keys(bonus) as (keyof typeof bonus)[])if(key!=='power')bonus[key]+=gems[key];return [id,bonus] as const;}));
 const weaponExtras=Object.fromEntries(Array.from(new Set(s.combat.casts?.map(cast=>cast.weapon)??[])).map(id=>{
  const {enhancementAttack,gemsAttack}=weaponAttackExtras(s,id);return [id,enhancementAttack+gemsAttack];
 }));
 if(s.combat.casts.some(c=>c.equipment?.includes(LUCKY_RING)&&(!s.inventory[LUCKY_RING]||c.growthLevel<LUCKY_RING_LEVEL)))return fail();
 validateCombat(s.combat,s.progression,Object.fromEntries(Object.entries(gearStats).map(([id,stats])=>[id,stats.power])),gearStats,{seed:s.seed,weaponExtras});
 const engagement=s.combat.engagement;if(engagement&&(!area(engagement.area)||engagement.quietSince!==undefined&&engagement.quietSince>s.time))return fail();
 const p=s.player;
 if(!point(p)||!number(p.hp)||!integer(p.maxHp,120)||p.hp>p.maxHp||!integer(p.maxFocus,100,2000)||
  !number(p.focus,0,p.maxFocus)||p.resourceVersion!==1||
  !integer(p.staminaPotions,0,SUPPLIES.SUPPLY_STAMINA.capacity)||!integer(p.manaPotions,0,SUPPLIES.SUPPLY_MANA.capacity)||
  !integer(p.healthPotions,0,SUPPLIES.SUPPLY_HEALTH.capacity)||!integer(p.focusPotions,0,SUPPLIES.SUPPLY_FOCUS.capacity)||
  !number(p.angle,-1e6,1e6)||!number(p.hurtTime,0,1)||!number(p.shield,0,p.maxHp*.35+.001)||!number(p.movingTime))return fail();
 if(!integer(p.gold,0,GOLD_CAPACITY))return fail();validateGoldWallet(s);
 for(const field of ['iron','runes','cores'] as const)if(!integer(p[field],0,9999))return fail();
 if(Object.keys(p).some(k=>!['x','z','hp','maxHp','focus','maxFocus','resourceVersion','staminaPotions','manaPotions','healthPotions','focusPotions','gold','iron','runes','cores','angle','hurtTime','shield','movingTime'].includes(k)))return fail();
 for(const field of ['flags','receipts','inventory','provenance','pending','encounters','merchantStock','dropRolls','effectCounters','cooldowns'] as const)if(!record(s[field]))return fail();
 if(Object.values(s.flags).some(v=>typeof v!=='boolean')||Object.entries(s.receipts).some(([k,v])=>!(typeof v==='boolean'||typeof v==='string'&&v.length<(/^gem-(bounty|loot):/.test(k)?600:300)||number(v))))return fail();
 validateRedemptions(s);validateEconomyRewards(s);validateShopReceipts(s);
 validateHuntingExperience(s.receipts);
 validateHighlandErrands(s);
 validateMercenaryContracts(s);
 validateChapterTwoEncounters(s);
 validatePeacefulBosses(s);
 validateBossLoot(s);
 if(!Array.isArray(s.groundLoot)||s.groundLoot.length>Object.keys(EQUIPMENT).length+SUPPLY_LOOT_POLICY.maxPiles)return fail();
 const ids=new Set<string>(),items=new Set<string>(),supplySources=new Set<string>(),supplyAreas=new Map<string,number>();
 for(const d of s.groundLoot){
  if(!point(d)||Object.keys(d).some(k=>!['id','area','item','source','x','z','createdAt','count','supplyVersion'].includes(k))||typeof d.id!=='string'||!/^loot:\d+$/.test(d.id)||Number(d.id.slice(5))>s.sequence||ids.has(d.id)||!area(d.area)||typeof d.source!=='string'||!number(d.createdAt,0,s.time))return fail();
  ids.add(d.id);
  if(isSupplyId(d.item)){
   const match=/^supply:([^:]+):(.+):([1-9]\d*)$/.exec(d.source),cycle=Number(match?.[3]),encounter=d.area===s.area?s.enemies:s.encounters[d.area];
   if(!match||match[1]!==d.area||!integer(cycle,1,10000001)||!Array.isArray(encounter)||supplySources.has(d.source))return fail();
   const enemy=encounter.find(e=>e?.id===match[2]);
   if(!enemy||cycle>(enemy.respawnCount??0)+1||enemy.hp>0&&cycle===(enemy.respawnCount??0)+1||!number(s.receipts[`supply-cycle:${d.area}:${enemy.id}`],cycle,10000001))return fail();
   if(enemy.respawnSeconds?!number(s.receipts[`hunt-cycle:${d.area}:${enemy.id}`],cycle,10000001):s.receipts[`kill:${d.area}:${enemy.id}`]!==true)return fail();
   if(d.supplyVersion!==3)return fail();
   const rolled=supplyDrop(s.seed,d.area,enemy,cycle);
   if(!rolled||rolled.item!==d.item||!integer(d.count,1,rolled.count))return fail();
   supplySources.add(d.source);supplyAreas.set(d.area,(supplyAreas.get(d.area)??0)+1);
   if(supplySources.size>SUPPLY_LOOT_POLICY.maxPiles||supplyAreas.get(d.area)!>SUPPLY_LOOT_POLICY.maxPilesPerArea)return fail();
   continue;
  }
  if(d.supplyVersion!==undefined||!EQUIPMENT[d.item]||GROWING_EQUIPMENT[d.item]&&s.inventory[d.item]||items.has(d.item)||d.count!==undefined)return fail();
  const rolled=s.dropRolls[d.source]?.result===d.item&&s.receipts[`roll:${d.source}`]===d.item;
  const valid=d.source.startsWith('boss:fixed:')?validMainBossEquipmentSource(s,d.item,d.source):d.source.startsWith('boss:v3:')?validBossEquipmentSource(s,d.item,d.source):d.source.startsWith('regional:')&&rolled&&isRegularEquipmentLoot(d.item);
  if(!valid)return fail();items.add(d.item);
 }
 for(const [id,n]of Object.entries(s.inventory)){if(!EQUIPMENT[id]||!integer(n,1,equipmentStackLimit(id))||typeof s.provenance[id]!=='string')return fail();const source=s.provenance[id];if(['W01','W07','W11'].includes(id)){if(source!=='initial')return fail();}else {if(!s.receipts[`grant:${source}:${id}`])return fail();let valid=false;
 if(id.startsWith('OPEN_'))valid=n===1&&source===OPENING_SOURCE&&s.receipts[source]===id;
 else if(id===LUCKY_RING)valid=n===1&&s.progression.level>=LUCKY_RING_LEVEL&&(
  verification(s)&&source===QUICK_LUCKY_RING_SOURCE||
  source==='campaign:star-smith'&&['star-grave','star-vow','star-bell','star-smith'].every(step=>s.receipts['campaign:'+step]===true&&CAMPAIGN_EVENTS[step].sets?.every(flag=>s.flags[flag]===true)));
 else if(GROWING_EQUIPMENT[id])valid=validGrowingSource(s,id,source);
 else if(source.startsWith('guild-box:'))valid=validGuildSource(s,id,source);
 else if(source.startsWith('treasure:'))valid=validTreasureEquipmentSource(s,id,source);
 else if(source.startsWith('redeem:'))valid=validRedemptionEquipmentSource(s,id,source);
 else if(source.startsWith('boss:v3:'))valid=validBossEquipmentSource(s,id,source);
  else if(source.startsWith('journey:equipment:'))valid=validChapterTaskEquipmentSource(s,id,source);
 else if(isHighlandForgeSource(source))valid=validHighlandForgeSource(s,id,source);
  else if(source.startsWith('boss:fixed:'))valid=validMainBossEquipmentSource(s,id,source);
 else if(id==='W02')valid=source==='reward_ch01_gate_sword'&&!!s.flags.gate_raised&&!!s.flags.captain_defeated&&!!s.receipts.obj_ch01_04;
 else if(id==='W08')valid=source==='design_reward_ch01_oath_sword'&&!!s.receipts[source];
 else if(source===`design_find_${id.toLowerCase()}`)valid=!!s.receipts[source];
 else if(source.startsWith('trade:')){const m=source.slice(6);valid=!!MERCHANTS[m]?.stock[id]&&s.merchantStock[m]?.[id]===0&&merchantTradeProof(s.receipts,m,id);}
 else if(source.startsWith('campaign:')){const event=CAMPAIGN_EVENTS[source.slice(9)];valid=!!s.receipts[source]&&!!event&&[...event.items??[],...event.choiceItems??[]].includes(id);}
 else if(source.startsWith('regional:'))valid=isRegularEquipmentLoot(id)&&s.dropRolls[source]?.result===id&&s.receipts[`roll:${source}`]===id;
 if(!valid)return fail();}}
 if(['W01','W07','W11'].some(id=>!s.inventory[id])||Object.keys(s.provenance).some(id=>!s.inventory[id])||Object.keys(s.pending).length)return fail();
 const eq=s.equipment,slots=['weapon','offhand','head','chest','hands','feet','ringLeft','ringRight','necklace'] as const;if(!record(eq)||!Array.isArray(eq.spells)||eq.spells.length!==2||eq.spells.some(id=>id!==null)||Object.keys(eq).some(k=>!([...slots,'spells'] as string[]).includes(k)))return fail();
 const equipped:string[]=[];for(const slot of slots){const id=eq[slot];if(id===null&&slot!=='weapon')continue;const d=typeof id==='string'?EQUIPMENT[id]:null;if(!d||!s.inventory[id!]||equipped.includes(id!)||!(d.slot===slot||d.kind==='ring'&&(slot==='ringLeft'||slot==='ringRight')))return fail();equipped.push(id!);}if(EQUIPMENT[eq.weapon].twoHanded&&eq.offhand)return fail();
 const exclusive=EQUIPMENT[eq.weapon].exclusiveFamily;if(exclusive&&exclusive!==s.combat.family)return fail();
 validateGrowingProgress(s);
 validateEquipmentOwnership(s);validateVault(s);
 if(p.maxFocus!==resourceMaximum(s))return fail();
 validateJourneyProgress(s);validateCampaignStages(s);validateChapterTaskEquipment(s);
 if(CAMPAIGN_RULE_RECEIPTS.some(key=>s.receipts[key]!==true))return fail();
 validatePacingFightProgress(s.receipts);
 validateChapterPatrols(s.receipts);
 if((s.flags.workers_departed||s.flags.workers_returned)&&s.receipts['campaign:c1-exit-test']!==true)return fail();
 const mainProof:Record<string,boolean>={M1_XP_1:!!s.flags.recovered&&!!s.flags.read_letter,M2_XP_1:!!s.flags.workers_departed||!!s.flags.workers_returned,M2_XP_2:!!s.flags.captain_defeated&&!!s.flags.gate_raised,M3_XP_1:!!s.flags.m3_heat_test,M4_XP_1:!!s.flags.m4_bridge_reward,M4_XP_2:!!s.flags.m4_contact,M5_XP_1:!!s.flags.m5_pressure,M5_XP_2:!!s.flags.m5_archive,M6_XP_1:!!s.flags.m6_verified};
 validateCampaignExperienceReceipts(s.progression.xpReceipts,s.receipts,entry=>entry.source in mainProof?mainProof[entry.source]:true);
 const baseHp=equippedMaxHealth(s);
 if(p.maxHp!==petMaxHealth(s,baseHp))return fail();
 if(!strings(s.discoveredMerchants)||s.discoveredMerchants.some(id=>!MERCHANTS[id])||!point(s.checkpoint)||!area(s.checkpoint.area))return fail();
 if(Object.keys(s.merchantStock).some(id=>!MERCHANTS[id]))return fail();for(const [id,merchant]of Object.entries(MERCHANTS)){const stock=s.merchantStock[id];if(!record(stock)||Object.keys(stock).length!==Object.keys(merchant.stock).length||Object.entries(merchant.stock).some(([item,max])=>!integer(stock[item],0,max)))return fail();}
 for(const r of [s.cooldowns,s.effectCounters])if(Object.values(r).some(v=>!number(v)))return fail();
 const enemy=(e:any)=>point(e)&&typeof e.id==='string'&&e.id.length<200&&['raider','shield','archer','captain'].includes(e.kind)&&integer(e.maxHp,1,100000)&&number(e.hp,0,e.maxHp)&&integer(e.level,1,CAMPAIGN_MAX_LEVEL)&&['idle','approach','windup','active','recovery','stagger','dead'].includes(e.phase)&&number(e.phaseTime,-.1,30)&&number(e.angle,-1e6,1e6)&&number(e.targetAngle,-1e6,1e6)&&integer(e.attackCount)&&typeof e.struck==='boolean'&&typeof e.halfAnnounced==='boolean'&&(e.respawnSeconds===undefined||e.respawnSeconds===HUNT_RESPAWN_SECONDS)&&(e.respawnAt===undefined||number(e.respawnAt))&&(e.respawnCount===undefined||integer(e.respawnCount,0,10000000))&&(e.spawnedAt===undefined||number(e.spawnedAt))&&(e.diedAt===undefined||e.hp===0&&e.phase==='dead'&&number(e.diedAt,0,s.time))&&['markedUntil','lightningUntil','pushImmuneUntil','staggerProtectedUntil'].every(k=>number(e[k]));
 if(!Array.isArray(s.enemies)||s.enemies.length>200||!s.enemies.every(enemy)||Object.entries(s.encounters).some(([id,list])=>!area(id)||!Array.isArray(list)||list.length>200||!list.every(enemy)||new Set(list.map(e=>e.id)).size!==list.length)||s.encounters[s.area]&&JSON.stringify(s.enemies)!==JSON.stringify(s.encounters[s.area]))return fail();
 if('bounty' in s){
  const b=s.bounty;
  if(!b||!validBountySelection(b)||('continuous'in b&&typeof b.continuous!=='boolean')||!area(b.area)||!integer(b.level,BOUNTY_LEVEL,s.progression.level)||!integer(b.chapter,1,8)||typeof b.lucky!=='boolean'||!integer(b.site,0,199)||!number(b.remaining,0,60)||!['track','fight','pursuit','paid','won','lost'].includes(b.phase))return fail();
  if(b.rotate!==undefined&&(!b.continuous||b.rotate!==true)||b.fallback!==undefined&&(!b.continuous||!legendary(b.kind)||legendary(b.fallback)||!isGuildJob(b.fallback)&&b.fallback!=='wanted'&&b.fallback!=='hunt'))return fail();
  if(isGuildJob(b.kind)){
   const stop=guildStop(b);
   if(!stop||b.phase==='fight'&&!stop.enemy||b.phase!=='track'&&b.phase!=='fight'&&b.site!==2||!b.continuous&&b.policy!=='safe')return fail();
  }else if(!HUNT_ENCOUNTERS[b.area]?.[b.site])return fail();
  if(b.phase!=='track'&&b.phase!=='fight'&&bountyRoll(s.seed,b).pursue!==(b.phase!=='paid'))return fail();
  if(b.phase==='fight'||b.phase==='pursuit'){
   const roster=b.area===s.area?s.enemies:s.encounters[b.area];
   if(!roster?.some(e=>e.id===bountyTarget(b)))return fail();
  }
 }
 for(const [id,list]of Object.entries(s.encounters))for(const e of list){
  if(!isBountyTarget(e.id))continue;
  const b=s.bounty;
  if(!b||id!==b.area||(b.phase!=='fight'&&b.phase!=='pursuit')||e.id!==bountyTarget(b)||e.respawnSeconds||e.bossId)return fail();
  if(isGuildJob(b.kind)&&e.templateId!==(b.phase==='pursuit'?GUILD_POSTINGS[b.kind].chase:guildStop(b)?.enemy))return fail();
 }
 validatePetJourneys(s);validatePetAccess(s);
 for(const e of [...s.enemies,...Object.values(s.encounters).flat()]){if(e.lootChapter!==undefined&&(!PLAYABLE_CHAPTERS.some(c=>c.id===e.lootChapter)||!e.bossId||!(e.respawnCount!>0)))return fail();if(e.packId!==undefined&&(typeof e.packId!=='string'||e.packId.length>150||!e.respawnSeconds||!e.id.startsWith(`${e.packId}-`)))return fail();validateEnemyCombat(e,s.time);}validateEnemyHazards(s.enemyHazards,s.enemies);
 const feedback=(value:{feedbackTargetId?:string;feedbackTarget?:unknown;feedbackReported?:boolean;feedbackActionId?:string;feedbackFailure?:string})=>
  (value.feedbackTargetId===undefined?value.feedbackTarget===undefined:typeof value.feedbackTargetId==='string'&&value.feedbackTargetId.length<200&&s.enemies.some(e=>e.id===value.feedbackTargetId)&&point(value.feedbackTarget))&&
  (value.feedbackReported===undefined||typeof value.feedbackReported==='boolean')&&
  (value.feedbackActionId===undefined||typeof value.feedbackActionId==='string'&&value.feedbackActionId.length<200)&&
  (value.feedbackFailure===undefined||['blocked','expired'].includes(value.feedbackFailure));
 if(s.action&&!feedback(s.action))return fail();
 if(!Array.isArray(s.projectiles)||s.projectiles.length>1000||s.projectiles.some(q=>!point(q)||!feedback(q)||typeof q.id!=='string'||!['arrow','staff','crossbow','blade','flame'].includes(q.kind)||!['player','enemy'].includes(q.owner)||!number(q.angle,-1e6,1e6)||!number(q.speed,0,100)||!number(q.remaining,0,100)||!number(q.damage,0,50000)||!number(q.age,0,20)||!strings(q.hits)||!integer(q.pierce,1,200)||q.skillId&&(!PURE_SKILLS[q.skillId]||!integer(q.rank,1,5)||q.rank!>(s.progression.learned[q.skillId]??0))||q.frozenPath&&(!Array.isArray(q.frozenPath)||q.frozenPath.length!==3||!q.frozenPath.every(point))))return fail();
 for(const q of s.projectiles){
  if(q.falconTurnLeft!==undefined&&(q.skillId!=='BOW_06'||q.leg!=='out'||!number(q.falconTurnLeft,0,FALCON_TURN_SECONDS)))return fail();
  if(q.skillId==='BOW_06'&&(q.leg==='back'?q.segment!==1||!point(q.target):q.segment!==0))return fail();
  if(q.accuracy!==undefined&&!number(q.accuracy,100,q.owner==='player'?playerCombatAttributes(s).accuracy+.0000001:110))return fail();if(q.returning!==false||typeof q.charged!=='boolean'||!['out','back'].includes(q.leg)||q.owner==='player'&&!EQUIPMENT[q.weapon])return fail();if(q.skillId){const cast=s.combat.casts.find(c=>c.id===q.castId);if(!cast||cast.skillId!==q.skillId||cast.rank.rank!==q.rank||q.owner!=='player'||!integer(q.segment,0,5)||!point(q.from)||!point(q.previousPosition)||!number(q.width,0,20)||q.targetId&&!s.enemies.some(e=>e.id===q.targetId))return fail();if(q.chainOrigin&&(q.skillId!=='BOW_02'||q.child||!point(q.chainOrigin)||!q.hits.length||q.hits.length>=q.pierce||!q.frozenPath||!number(q.pathProgress,0,1)||!number(q.pathLength,.01,20)||!point(q.target)))return fail();if(q.child&&(q.skillId!=='BOW_02'||!q.targetId||!q.frozenPath||!number(q.pathProgress,0,1)||!number(q.pathLength,.01,20)||!point(q.target)))return fail();}}
 if(!Array.isArray(s.fireZones)||!Array.isArray(s.barrels)||s.fireZones.some(f=>!point(f)||!number(f.remaining,0,5)||!number(f.radius,.1,2)||!number(f.tick,0,.5))||s.barrels.some(b=>!point(b)||!number(b.fuse,-1,1)||typeof b.exploded!=='boolean'))return fail();
 for(const q of s.projectiles)validateEnemyProjectile(q,s.enemies);
 validateContactSnapshots(s);
 if(s.action!==null){const a=s.action;if(a.accuracy!==undefined&&!number(a.accuracy,100,playerCombatAttributes(s).accuracy+.0000001))return fail();if(!record(a)||typeof a.id!=='string'||!number(a.elapsed,0,10000)||!number(a.duration,0,10000)||!number(a.angle,-1e6,1e6)||!strings(a.hits)||typeof a.emitted!=='boolean'||!number(a.damage,0,10000)||a.attackDamage!==undefined&&!number(a.attackDamage,0,50000)||a.skillId&&(!PURE_SKILLS[a.skillId]||!(s.progression.learned[a.skillId]>0)))return fail();if(a.skillId){const cast=s.combat.casts.find(c=>c.id===a.id);if(!cast||cast.skillId!==a.skillId||a.rank!==cast.rank.rank||!number(a.releaseAt,0,5)||a.kind!==(a.skillId==='COM_01'?'dash':`pure:${a.skillId}`))return fail();}else if(!['sword','staff','bow','bowAim'].includes(a.kind))return fail();}
 if(s.dialogue!==null&&(!record(s.dialogue)||typeof s.dialogue.id!=='string'||typeof s.dialogue.speaker!=='string'||typeof s.dialogue.text!=='string'||!Array.isArray(s.dialogue.options)||s.dialogue.options.length>(s.dialogue.id==='mercenary:board'?160:30)||s.dialogue.options.some(o=>!record(o)||typeof o.id!=='string'||typeof o.label!=='string')))return fail();
 if(!number(s.movedDistance))return fail();
}
