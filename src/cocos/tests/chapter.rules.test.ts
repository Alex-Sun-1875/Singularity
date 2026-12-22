import {combatFields} from './combat-fields';
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshEnemyState, GameSession, validateSnapshot } from '../assets/scripts/core/GameSession';
import {activateCombatLoadout} from '../assets/scripts/progression/common/CombatLoadouts';
import {EQUIPMENT,equipmentGrowthStats,equipmentStackLimit,equipmentWeaponStrength} from '../assets/scripts/data/equipment/Equipment';
import {awardXp,cumulativeXp,baseMaxHp} from '../assets/scripts/progression/common/Progression';
import {EGG_ORDER,EGG_DELIVERY,ESCORT_PAY} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import {campaignStageKey,nextCampaignStage} from '../assets/scripts/data/journey/CampaignStages';
import {CHECKPOINTS} from '../assets/scripts/shared/QuickData';
import {startCheckpoint} from '../assets/scripts/debug/common/QuickJourney';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {CAMPAIGN_BATTLES,campaignFighter} from '../assets/scripts/data/campaign/CampaignBattles';
import {enemyContentHealth,enemyDamageMultiplier} from '../assets/scripts/data/combat/EnemyBalance';
import {damageTakenMultiplier,playerDamageTakenMultiplier,defensePenetration,defenseRating,resolveDamage} from '../assets/scripts/data/combat/CombatBalance';
import {equippedDefense,equippedMaxHealth} from '../assets/scripts/equipment/common/EquipmentDice';
import {MAIN_STORY_BOSSES} from '../assets/scripts/data/chapters/MainStoryBosses';
import {CAMPAIGN_PHASES} from '../assets/scripts/data/progression/CampaignProgression';
import {EquipmentForging,validateForging,forgingSignature,itemForgingView,forgingStage} from '../assets/scripts/crafting/common/EquipmentForging';
import {forgingThreshold,forgingCost,forgingRankWeight,FORGING_EQUIVALENT_RANKS,FORGING_RANK_LEVELS,forgingLevelCap,forgingNextUnlock} from '../assets/scripts/data/crafting/EquipmentForging';
import {CultivationRewards,cultivationGemBank,MATERIAL_TIER_LEVELS,materialTierForLevel,materialNextUnlock} from '../assets/scripts/crafting/common/CultivationRewards';
import {GemWorkshop,itemGemView,validateGems,gemSignature} from '../assets/scripts/gems/common/GemWorkshop';
import {GEM_TIER_LEVELS,GEM_SOCKET_LEVELS,gemTierForLevel,gemSocketCapForLevel,gemNextUnlock,gemTierCap,type GemStat} from '../assets/scripts/data/gems/Gems';
import {CAMPAIGN_EQUIPMENT_GROWTH,equipmentSourceAllocation,type EquipmentRewardKind} from '../assets/scripts/data/equipment/CampaignEquipmentGrowth';
import {combatRandomRoll,validateCombat} from '../assets/scripts/combat/common/PureCombat';
import {COMBAT_RULES} from '../assets/scripts/data/combat/PureSkills';
import {growingStats} from '../assets/scripts/data/equipment/GrowingEquipment';
import {bossDropTier,BOSS_LOOT_POLICY,bossRandomPool} from '../assets/scripts/equipment/common/BossLoot';
import {LUCKY_RING} from '../assets/scripts/data/equipment/FieldQuestEquipment';
import {gemCapacity} from '../assets/scripts/data/gems/Gems';
import {bossDisengaged,enemyProfile} from '../assets/scripts/combat/common/EnemyCombat';
import {Automation,type AutomationStep} from '../assets/scripts/automation/common/Automation';
import type { AreaDef, WorldQuery, InteractionDef,InputFrame } from '../assets/scripts/core/Contracts';

function level(g:GameSession,n:number){if(n>1)awardXp(g.state.progression,'fixture',cumulativeXp(n));g.state.player.maxHp=baseMaxHp(g.state.progression);g.state.player.hp=g.state.player.maxHp;g.state.progression.ultimateGiftClaimed=n>=11;activateCombatLoadout(g.state.combat,g.state.progression);}
const world: WorldQuery = {move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
// Isolated scenarios use the safe camp to avoid live hunting reinforcements.
const area = (id='S09', enemies:AreaDef['enemies']=[]):AreaDef => ({id,name:id,subtitle:'',kind:'wild',palette:'meadow',width:40,depth:40,spawn:{x:0,z:0},atlas:{x:0,z:0},exits:[],objects:[],buildings:[],obstacles:[],enemies,checkpoint:true});
function at(g:GameSession, action:string, extra:Partial<InteractionDef>={}) { const object={id:action,label:action,action,description:'',x:g.state.player.x,z:g.state.player.z,...extra}; g.interact(object); }
function tick(g:GameSession,t:number,input:InputFrame={x:0,z:0}) { for(let i=0;i<Math.ceil(t/.02);i++)g.advance(.02,input); }

test('one growing weapon follows the character from level one to eighty and validates high-attribute casts',()=>{
 const g=new GameSession(410,world),s=g.state,id='DG_A01';
 g.enter(area());s.inventory[id]=1;s.provenance[id]='fixture:weapon-growth';
 assert.ok(g.equip(id));
 const early=g.progressionView();
 assert.equal(early.equipmentAttributes.strength,2);
 assert.equal(growingStats(id,1).power,19);
 level(g,80);
 assert.ok(g.applyAttributePlan({strength:80,dexterity:10,intellect:10,vitality:10},g.attributePlanToken()));
 const mature=g.progressionView();
 assert.equal(s.equipment.weapon,id);
 assert.equal(mature.equipmentAttributes.strength,15);
 assert.equal(growingStats(id,80).power,500);
 assert.ok(mature.penetration>early.penetration);
 g.castSkill('WAR_01',{x:0,z:1.3},0);
 const cast=s.combat.casts[0];
 assert.equal(cast.attributeMultiplier,1);
 assert.ok(cast.attackRoll!==undefined&&cast.attackRoll>=mature.attackPower[0]&&cast.attackRoll<=mature.attackPower[1]);
 assert.doesNotThrow(()=>validateCombat(s.combat,s.progression));
 cast.attributeMultiplier+=.008;
 assert.throws(()=>validateCombat(s.combat,s.progression));
});

test('legendary and artifact keep separate cultivation caps and every high-quality weapon grows',()=>{
 const catalogue=Object.values(EQUIPMENT),growingQualities=catalogue.filter(item=>item.quality==='传奇'||item.quality==='神器');
 assert.deepEqual([...new Set(catalogue.map(item=>item.quality))].sort(),['普通','精良','稀有','史诗','传奇','神器'].sort());
 for(const item of growingQualities){
  const artifact=item.quality==='神器';
  assert.equal(item.maxEnhance,artifact?8:6);assert.equal(gemCapacity(item),artifact?5:4);
  if(item.slot!=='weapon')continue;
  assert.equal(item.growthMode,'level');assert.ok(item.growthAttribute&&item.weaponGrowth);
  for(let level=2;level<=80;level++){
   assert.ok(equipmentWeaponStrength(item.id,level)>equipmentWeaponStrength(item.id,level-1),item.id);
   assert.ok(equipmentGrowthStats(item.id,level).attribute>=equipmentGrowthStats(item.id,level-1).attribute);
  }
 }
 for(const chapter of [1,2]){
  assert.deepEqual(bossRandomPool(chapter,2,'WAR'),[]);
  assert.deepEqual(bossRandomPool(chapter,3,'WAR'),bossRandomPool(3,3,'WAR'));
 }
 const artifacts=bossRandomPool(3,3,'WAR');
 assert.equal(artifacts.length,5);
 for(const id of artifacts){assert.equal(EQUIPMENT[id].quality,'神器');assert.equal(equipmentStackLimit(id),1);}
 assert.ok(equipmentStackLimit('LC2_B_L_WAR')>1);
 assert.equal(bossDropTier(.005,0,0),3);assert.equal(bossDropTier(.03,0,0),2);
 assert.equal(bossDropTier(BOSS_LOOT_POLICY.artifact+BOSS_LOOT_POLICY.legendary,0,0),1);
 assert.equal(bossDropTier(.99,0,BOSS_LOOT_POLICY.legendaryPity-1),2);
});

test('a boss retreats beyond its arena, resets its cast and cannot be damaged from outside',()=>{
 const arena={...area('S10',[{id:'s10-captain',kind:'captain',bossId:'BOSS_R1',templateId:'BOSS_R1',x:0,z:5}]),width:100,depth:100};
 const g=new GameSession(410,world);g.enter(arena,{x:0,z:3.5});
 const s=g.state,boss=s.enemies.find(e=>e.bossId==='BOSS_R1')!;
 boss.hp=Math.floor(boss.maxHp*.4);tick(g,.06);
 assert.equal(boss.combat?.halfTriggered,true);
 assert.equal(boss.combat?.queuedMoveId,undefined);
 for(let i=0;i<24&&!boss.combat?.moveId;i++)tick(g,.05);
 assert.equal(boss.combat?.moveId,'sweep');
 const boundary=enemyProfile(boss)!.bossEncounter!.arenaRadius;
 Object.assign(s.player,{x:boundary+.5,z:5});boss.x=boundary-.35;boss.z=5;
 const hp=boss.hp,tell=g.advance(.02,{x:0,z:0});
 assert.ok(tell.some(e=>e.type==='enemy_status'&&e.status==='bossReturning'));
 assert.ok(tell.some(e=>e.type==='enemy_attack_end'&&e.reason==='leash'));
 assert.equal(boss.bossReturning,true);assert.equal(boss.combat,undefined);assert.ok(boss.x<boundary-.35&&boss.hp>hp);
 assert.ok(bossDisengaged(boss,s.player));
 const hits=g.advance(.22,{x:0,z:0,attack:true,aim:-Math.PI/2});
 assert.ok(hits.some(e=>e.type==='action'));assert.ok(!hits.some(e=>e.type==='hit'&&e.id===boss.id));
 const restored=GameSession.restore(g.snapshot(),world);restored.enter(arena);
 tick(restored,6);
 const returned=restored.state.enemies.find(e=>e.bossId==='BOSS_R1')!;
 assert.equal(returned.bossReturning,undefined);assert.equal(returned.hp,returned.maxHp);
 assert.deepEqual({x:returned.x,z:returned.z},returned.bossHome);
 assert.deepEqual(returned.bossHome,{x:0,z:5});
 assert.ok(bossDisengaged(returned,restored.state.player));
 Object.assign(restored.state.player,{x:0,z:3.5});
 for(let i=0;i<24&&!returned.combat?.moveId;i++)tick(restored,.05);
 assert.equal(returned.combat?.halfTriggered,false);assert.equal(returned.combat?.moveId,'sweep');
});

test('Mordran opens the harness once at the final bloodline and heavy stagger ends the speed bonus',()=>{
 const arena=area('S10',[{id:'s10-captain',kind:'captain',bossId:'BOSS_R1',templateId:'BOSS_R1',x:0,z:5}]);
 const g=new GameSession(410,world);g.enter(area());level(g,10);g.enter(arena,{x:0,z:-6});
 const boss=g.state.enemies[0];boss.hp=Math.floor(boss.maxHp*.48);
 tick(g,.06);
 assert.equal(boss.combat?.halfTriggered,true);
 const initialRage=boss.combat?.bossRage;
 assert.equal(initialRage,undefined);
 boss.hp=Math.floor(boss.maxHp*.22);
 const events=[];
 for(let i=0;i<230&&!boss.combat?.bossRage;i++)events.push(...g.advance(.02,{x:0,z:0}));
 const active=boss.combat?.bossRage;
 assert.ok(active);
 assert.equal(boss.combat?.finalTriggered,true);
 assert.ok(Math.abs(active.until-g.state.time-4.8)<.03);
 assert.ok(Math.abs(active.maximumAt-g.state.time-7)<.03);
 assert.equal(events.filter(e=>e.type==='enemy_attack_release'&&e.moveId==='mordran-rage').length,1);
 assert.equal(boss.hp,Math.floor(boss.maxHp*.22));
 boss.phase='stagger';boss.phaseTime=.45;
 events.push(...g.advance(.02,{x:0,z:0}));
 assert.ok(active.until<=g.state.time);
 tick(g,1.8);
 assert.ok(active.until<=g.state.time);
 assert.equal(boss.combat?.bossRage,active);
});

test('starter and chapter weapons both damage a boss, with larger hits from the stronger weapon and during openings',()=>{
 const arena=area('S10',[{id:'s10-captain',kind:'captain',bossId:'BOSS_R1',templateId:'BOSS_R1',x:0,z:1.3,trainingDummy:true,hp:5000}]);
 function strike(weapon?:string,recovery=false){
  const g=new GameSession(410,world);g.enter(area());level(g,10);
  if(weapon){g.state.inventory[weapon]=1;g.state.provenance[weapon]='balance-fixture';assert.ok(g.equip(weapon));}
  g.enter(arena);
  const boss=g.state.enemies[0],before=boss.hp;
  if(recovery){boss.phase='recovery';boss.phaseTime=2;}
  const events=g.castSkill('WAR_01',{x:0,z:1.3},0);
  for(let i=0;i<45;i++)events.push(...g.advance(.02,{x:0,z:0,attack:true,aim:0}));
  return {damage:before-boss.hp,events};
 }
 const starter=strike();
 assert.ok(starter.damage>0);
 assert.ok(starter.events.some(e=>e.type==='skill_hit'&&e.targetId==='s10-captain'));
 const prepared=strike('LC1_T_E_WAR');
 assert.ok(prepared.damage>starter.damage*1.5);
 assert.ok(prepared.events.some(e=>e.type==='skill_hit'&&e.targetId==='s10-captain'));
 assert.ok(strike(undefined,true).damage>starter.damage*1.5);
});

test('boss impact follows armor from intrinsic and allocated stats and equipment',()=>{
 const arena=area('S10',[{id:'s10-captain',kind:'captain',bossId:'BOSS_R1',templateId:'BOSS_R1',level:10,x:0,z:1.3}]);
 const impact=(playerLevel:number,armor:string[]=[],vitality=10)=>{
  const g=new GameSession(410,world);g.enter(area());level(g,playerLevel);
  if(vitality>10)assert.ok(g.applyAttributePlan({strength:10,dexterity:10,intellect:10,vitality},g.attributePlanToken()));
  for(const item of armor){g.state.inventory[item]=1;g.state.provenance[item]='balance-fixture';assert.ok(g.equip(item));}
  g.enter(arena);
  for(let i=0;i<100;i++){
   const hit=g.advance(.02,{x:0,z:0}).find(e=>e.type==='hurt'&&e.source==='s10-captain');
   if(hit)return {damage:Number(hit.value),armor:equippedDefense(g.state).armor,maxHp:g.state.player.maxHp};
  }
  return assert.fail('the real boss swing did not hit');
 };
 const early=impact(1),later=impact(4),naked=impact(10),equipped=impact(10,['A01','A06','A09']),tank=impact(10,['A01','A06','A09'],34);
 const balancedLv10=impact(10,[],26),balancedLv20=impact(20);
 assert.ok(early.damage>later.damage);
 assert.ok(Math.abs(balancedLv10.armor-balancedLv20.armor)<1e-6);
 assert.equal(balancedLv10.damage,balancedLv20.damage);
 const relative=playerDamageTakenMultiplier(equipped.armor)/playerDamageTakenMultiplier(naked.armor);
 assert.ok(equipped.armor>naked.armor&&Math.abs(equipped.damage-naked.damage*relative)<=1);
 assert.ok(tank.damage<equipped.damage&&tank.maxHp>equipped.maxHp);
});

test('defense, penetration and elemental ratings apply smoothly as independent layers',()=>{
 const defense={armor:42,fire:12,lightning:0,arcane:4},fire=defenseRating(defense,'fire'),lightning=defenseRating(defense,'lightning');
 assert.equal(fire,22.5);assert.equal(lightning,10.5);
 assert.equal(resolveDamage(100,defenseRating(defense,'physical')),50);
 assert.ok(resolveDamage(100,fire)<resolveDamage(100,lightning));
 assert.ok(damageTakenMultiplier(80)<damageTakenMultiplier(79));
 assert.ok(damageTakenMultiplier(80,defensePenetration(19))>damageTakenMultiplier(80,defensePenetration(18)));
 assert.equal(resolveDamage(1,10000,0,.5,.5),1);
 assert.equal(resolveDamage(0,10000),0);
});

test('level and legal attribute plans change real attacks, defenses and the shared combat preview',()=>{
 const arena=area('S10',[{id:'s10-captain',kind:'captain',bossId:'BOSS_R1',templateId:'BOSS_R1',x:0,z:1.3,trainingDummy:true}]);
 function measure(playerLevel:number,points?:{strength:number;dexterity:number;intellect:number;vitality:number}){
  const g=new GameSession(410,world);g.enter(area());level(g,playerLevel);
  const preview=g.progressionView(points);
  if(points){
   assert.ok(g.applyAttributePlan(points,g.attributePlanToken()));
   assert.equal(g.state.player.maxHp,preview.maxHp);
   assert.equal(g.state.player.maxFocus,preview.maxResource);
   assert.deepEqual(equippedDefense(g.state),preview.defense);
  }
  g.enter(arena);
  for(let i=0;i<50;i++){
   const hit=g.advance(.02,{x:0,z:0,aim:0,attack:true}).find(e=>e.type==='hit'&&e.id==='s10-captain');
   if(hit)return {damage:Number(hit.value),preview};
  }
  return assert.fail('the starter attack did not reach the boss');
 }
 const young=measure(1),base=measure(10);
 const offense=measure(10,{strength:28,dexterity:19,intellect:10,vitality:10});
 const defense=measure(10,{strength:10,dexterity:10,intellect:19,vitality:28});
 assert.ok(base.damage>young.damage&&base.preview.baseDamage[0]>young.preview.baseDamage[0]);
 assert.ok(offense.damage>base.damage&&offense.preview.criticalChance>base.preview.criticalChance);
 assert.ok(offense.preview.maxResource>base.preview.maxResource&&offense.preview.evasion>base.preview.evasion);
 assert.ok(defense.preview.maxHp>base.preview.maxHp&&defense.preview.defense.armor>base.preview.defense.armor);
 assert.ok(defenseRating(defense.preview.defense,'fire')>defenseRating(base.preview.defense,'fire'));
});

test('campaign forging consumes tier materials, inherits paid ranks without merging and replays exact costs',()=>{
 // Ownership/material arithmetic fixtures never unlock a future chapter.
  const g=new GameSession(73014,world);level(g,80);const s=g.state;
  for(const id of ['DG_L02','LC1_T_E_BOW','LC2_B_L_BOW'])s.inventory[id]=1;
  Object.assign(s.player,{gold:9999,iron:9999,runes:0,cores:0});
  // Arithmetic fixture for a previously harvested ordinary slot. Real death,
  // respawn, duplicate rejection and persistence are exercised by cultivation-rewards.ts.
  g.enter(AREAS.S02);const slot=s.enemies.find(e=>e.respawnSeconds&&!e.bossId)!;
  const slotKey=`S02:${slot.id}`,harvestKey=`${slotKey}:1:ordinary`,cultivation=s.forging.cultivation!;
  cultivation.harvests[harvestKey]={area:'S02',enemy:slot.id,tier:1,kind:'ordinary',count:1500,cycle:1500};
  slot.respawnCount=1500;s.receipts[`hunt-cycle:${slotKey}`]=1500;s.receipts[`supply-cycle:${slotKey}`]=1500;s.receipts[`cultivation:life:${slotKey}`]=1500;
  const bank=cultivationGemBank(s);cultivation.gemBatches.push({after:0,bank});s.gems.bank={...bank};s.gems.revision=1500;
  const materials=new CultivationRewards({state:()=>s,availability:()=>({available:true,reason:''}),id:prefix=>prefix+':'+(++s.sequence),changed:()=>{},emit:()=>{}});
  for(const [tier,count]of [[1,39],[2,12],[3,3]])for(let i=0;i<count;i++){const q=materials.synthesis(tier);assert.ok(q.allowed,q.reason);assert.ok(materials.synthesize(tier,q.token));}
  const forge=new EquipmentForging({state:()=>s,availability:()=>({available:true,reason:''}),id:prefix=>prefix+':'+(++s.sequence),changed:()=>{},recalculate:()=>{},emit:()=>{}});
  const enhance=(id:string)=>{const q=forge.enhancement(id);assert.ok(q.allowed,q.reason);assert.ok(forge.enhance(id,q.token));};
  enhance('DG_L02');
  const history=structuredClone(s.forging.rolls!.DG_L02),oldExperience=s.forging.experience.DG_L02;
  let q=forge.transfer('DG_L02','LC1_T_E_BOW');assert.ok(q.allowed);assert.equal(q.after,1);assert.equal(q.creditedExperience,forgingThreshold(EQUIPMENT.LC1_T_E_BOW,1));assert.notEqual(q.creditedExperience,oldExperience);
  assert.ok(forge.inherit(q.from,q.to,q.token));assert.equal(s.forging.experience.DG_L02,undefined);assert.deepEqual(s.forging.rolls!.DG_L02,history);assert.equal(itemForgingView(s,q.to)!.rank,1);
  enhance('W07');assert.match(forge.transfer('W07','LC1_T_E_BOW').reason,/已有强化/);
  q=forge.transfer('LC1_T_E_BOW','DG_L02');assert.ok(q.allowed);assert.ok(forge.inherit(q.from,q.to,q.token));assert.deepEqual(s.forging.rolls!.DG_L02,history);assert.equal(s.forging.experience.DG_L02,oldExperience);
  enhance('DG_L02');
  const before=JSON.stringify(s.forging);assert.match(forge.enhancement('DG_L02').reason,/符纹不足/);assert.equal(forge.enhance('DG_L02',forge.enhancement('DG_L02').token),false);assert.equal(JSON.stringify(s.forging),before);
  s.player.runes=4;for(let rank=3;rank<=4;rank++)enhance('DG_L02');assert.equal(s.player.runes,0);assert.match(forge.enhancement('DG_L02').reason,/锻造芯不足/);
  s.player.cores=2;enhance('DG_L02');enhance('DG_L02');assert.equal(s.player.cores,0);assert.match(forge.transfer('DG_L02','LC1_T_E_BOW').reason,/上限低于/);
  q=forge.transfer('DG_L02','LC2_B_L_BOW');assert.ok(q.allowed);assert.ok(forge.inherit(q.from,q.to,q.token));assert.equal(itemForgingView(s,q.to)!.rank,6);validateForging(s);
  const cost=s.forging.transactions.find(t=>t.kind==='enhance'&&t.rank===3)!;assert.equal(cost.kind,'enhance');if(cost.kind==='enhance'){cost.runes=0;s.receipts[cost.request]=forgingSignature(cost);assert.throws(()=>validateForging(s));cost.runes=2;s.receipts[cost.request]=forgingSignature(cost);}
  const transfer=s.forging.transactions[s.forging.transactions.length-1];assert.equal(transfer.kind,'transfer');if(transfer.kind==='transfer'){transfer.creditedExperience++;s.receipts[transfer.request]=forgingSignature(transfer);assert.throws(()=>validateForging(s));transfer.creditedExperience--;s.receipts[transfer.request]=forgingSignature(transfer);}validateForging(s);
 const weights=Array.from({length:113},(_,i)=>i+1),total=weights.reduce((a,b)=>a+b,0);
 for(const plan of CAMPAIGN_EQUIPMENT_GROWTH)for(const kind of ['story','exploration','firstBoss'] as EquipmentRewardKind[]){let before=0;const sum={gold:0,iron:0,runes:0,cores:0};for(const weight of weights){const part=equipmentSourceAllocation(plan.chapter,kind,before,weight,total);for(const key of Object.keys(sum) as (keyof typeof sum)[])sum[key]+=part[key];before+=weight;}assert.deepEqual(sum,plan.sources[kind]);}
});

test('cultivation opens by character level, retains early gems and replays separate socket and gem gates',()=>{
 for(let value=1;value<=80;value++){
  assert.equal(forgingLevelCap(value),FORGING_RANK_LEVELS.filter(level=>level<=value).length);
  assert.equal(gemTierForLevel(value),GEM_TIER_LEVELS.slice(1).filter(level=>level<=value).length);
  assert.equal(gemSocketCapForLevel(value),GEM_SOCKET_LEVELS.filter(level=>level<=value).length);
  assert.equal(materialTierForLevel(value),MATERIAL_TIER_LEVELS.filter(level=>level<=value).length);
 }
 assert.deepEqual(forgingNextUnlock(1),{rank:1,level:10});assert.deepEqual(forgingNextUnlock(47),{rank:5,level:50});assert.equal(forgingNextUnlock(80),undefined);
 assert.equal(FORGING_EQUIVALENT_RANKS[7],15);assert.equal(FORGING_RANK_LEVELS.reduce((sum,_,i)=>sum+forgingRankWeight(i+1),0),15);
 assert.equal(forgingThreshold(EQUIPMENT.DG_A03,8),15586);assert.deepEqual(forgingCost(EQUIPMENT.DG_A03,8),{gold:7350,iron:48,runes:0,cores:5});assert.ok(Object.values(EQUIPMENT).every(item=>item.maxEnhance!<=8));
 assert.deepEqual(gemNextUnlock(1),{tier:2,level:16});assert.deepEqual(materialNextUnlock(24),{tier:3,level:40});
 const g=new GameSession(73102,world),s=g.state;
 assert.equal(forgingStage(s),0);assert.equal(itemGemView(s,'DG_A01')!.opened,0);assert.equal(itemGemView(s,'DG_A01')!.capacity,5);
 s.progression.secondChapter=true;assert.equal(forgingStage(s),0);assert.equal(gemTierCap(s),1);s.progression.secondChapter=false;
 g.enter(AREAS.S02);s.inventory.DG_A01=1;s.provenance.DG_A01='fixture:socket-quality';s.player.gold=9999;
 const host={state:()=>s,atMira:()=>g.mercenaries.atMira(),availability:()=>({available:true,reason:''}),shopAvailability:()=>({available:true,reason:''}),id:(prefix:string)=>prefix+':'+(++s.sequence),changed:()=>{},recalculate:()=>{},emit:()=>{}};
 const workshop=new GemWorkshop(host),materials=new CultivationRewards(host),stat='power' as GemStat;assert.deepEqual(s.gems.bank,{});s.discoveredMerchants.push('jeweler');
 const raise=(value:number)=>{const delta=cumulativeXp(value)-s.progression.totalXp;if(delta>0)awardXp(s.progression,'fixture:gate:'+value,delta);};
 assert.ok(s.progression.level<6);const bank=JSON.stringify(s.gems.bank);assert.equal(workshop.inset('DG_A01',0,stat,1).reasonKey,'reason.socketLocked');assert.equal(JSON.stringify(s.gems.bank),bank);
 raise(6);assert.ok(workshop.purchase('jeweler','GEM_power_1',3));assert.equal(itemGemView(s,'DG_A01')!.opened,1);assert.equal(itemGemView(s,'DG_A01')!.socketCap,1);
 s.gems.items.DG_A01={opened:0,sockets:[null,null,null,null,null]};assert.equal(itemGemView(s,'DG_A01')!.opened,1);assert.ok(workshop.inset('DG_A01',0,stat,1).allowed);delete s.gems.items.DG_A01;
 let q=workshop.inset('DG_A01',0,stat,1);assert.ok(q.allowed,q.reason);assert.ok(workshop.inlay('DG_A01',0,stat,1,q.token));
 assert.equal(workshop.open('DG_A01',1).reasonKey,'reason.socketLocked');assert.match(materials.synthesis(1).reason,/Lv20/);
 const extract=workshop.remove('DG_A01',0);assert.ok(extract.allowed);assert.ok(workshop.extract('DG_A01',0,extract.token));
 const exchange=workshop.exchange(stat);assert.equal(exchange.allowed,false);assert.equal(exchange.reasonKey,'reason.shopOnly');
 raise(15);assert.equal(workshop.synthesis(stat,1).reasonKey,'reason.maxTier');raise(16);g.enter(AREAS.H01);
 const compose=workshop.synthesis(stat,1);assert.ok(compose.allowed,compose.reason);assert.ok(workshop.synthesize(stat,1,compose.token));q=workshop.inset('DG_A01',0,stat,2);assert.ok(q.allowed,q.reason);assert.ok(workshop.inlay('DG_A01',0,stat,2,q.token));
 assert.notEqual(workshop.open('DG_A01',1).reasonKey,'reason.socketLocked');assert.equal(workshop.open('DG_A01',2).reasonKey,'reason.socketLocked');validateGems(s);
 const transaction=s.gems.transactions.find(t=>t.kind==='inlay'&&t.tier===2)!;transaction.level=15;s.receipts[transaction.request]=gemSignature(transaction);assert.throws(()=>validateGems(s));transaction.level=16;s.receipts[transaction.request]=gemSignature(transaction);validateGems(s);
 s.inventory.W01=4;
 const parts=materials.dismantling('W01','stack');
 assert.ok(parts.allowed,parts.reason);assert.ok(materials.dismantle('W01','stack',parts.token));
 raise(20);const stone=materials.synthesis(1);assert.ok(stone.allowed,stone.reason);assert.ok(materials.synthesize(1,stone.token));validateForging(s);
 // Isolated progression can exercise the higher tiers beyond the current campaign cap.
 raise(48);assert.equal(gemTierCap(s),4);assert.equal(itemGemView(s,'DG_A01')!.socketCap,3);assert.equal(workshop.open('DG_A01',3).reasonKey,'reason.socketLocked');
 raise(50);assert.notEqual(workshop.open('DG_A01',3).reasonKey,'reason.socketLocked');
});

test('gem synthesis consumes the same materials and fee on failure, normal success and capped 20',()=>{
 // GameSession normalizes the input seed. These first rolls cover all three bands.
 for(const [seed,face,received] of [[73101,6,0],[73102,12,5],[15,20,15]]){
  const g=new GameSession(seed,world),s=g.state;
  g.enter(AREAS.S02);
  awardXp(s.progression,'fixture:synthesis',cumulativeXp(16)-s.progression.totalXp);
  g.enter(AREAS.H01);s.discoveredMerchants.push('jeweler');s.player.gold=9999;
  const workshop=new GemWorkshop({state:()=>s,atMira:()=>true,availability:()=>({available:true,reason:''}),shopAvailability:()=>({available:true,reason:''}),id:(prefix:string)=>prefix+':'+(++s.sequence),changed:()=>{},recalculate:()=>{},emit:()=>{}});
  assert.ok(workshop.purchase('jeweler','GEM_power_1',3));
  const before=s.player.gold,compose=workshop.synthesis('power',1);
  assert.ok(compose.allowed,compose.reason);assert.equal(compose.synthesisCap,2);
  assert.equal(s.gems.bank['power:1'],15);
  assert.ok(workshop.synthesize('power',1,compose.token));
  assert.equal(workshop.synthesize('power',1,compose.token),false);
  const tx=s.gems.transactions[s.gems.transactions.length-1];
  assert.equal(tx.score,face);assert.equal(tx.rules,7);
  assert.equal(s.player.gold,before-40);
  assert.equal(s.gems.bank['power:1']??0,0);
  assert.equal(s.gems.bank['power:2']??0,received);
  validateGems(s);
  const legacy=structuredClone(s),old=legacy.gems.transactions[legacy.gems.transactions.length-1];
  Object.assign(old,{rules:6});legacy.receipts[old.request]=gemSignature(old);legacy.gems.bank['power:2']=face===20?10:5;
  assert.throws(()=>validateGems(legacy));
 }
});

test('combat critical rolls are stable, distributed across action IDs and shared by one cast',()=>{
 const thresholds=[.05,.20,.30],totals=[0,0,0];
 const seeds=[1,42,73014,12345,104729,8675309,16777213,268435399,536870909,1073741789,1610612741,2147483646];
 for(const seed of seeds){
  const counts=[0,0,0];
  for(let i=1;i<=10000;i++){
   const id=i%3===0?`${i}:crit`:i%3===1?`action:${i}:crit`:`autoVolley:${i}:crit`,roll=combatRandomRoll(seed,id);
   assert.ok(roll>=0&&roll<1);assert.equal(combatRandomRoll(seed,id),roll);
   thresholds.forEach((chance,j)=>{if(roll<chance)counts[j]++;});
  }
  thresholds.forEach((chance,j)=>{assert.ok(Math.abs(counts[j]/10000-chance)<.018,`seed ${seed}, chance ${chance}: ${counts[j]}/10000`);totals[j]+=counts[j];});
 }
 thresholds.forEach((chance,j)=>assert.ok(Math.abs(totals[j]/120000-chance)<.004,`pooled chance ${chance}: ${totals[j]}/120000`));
 for(const seed of [1,73014,2147483646]){
  const g=new GameSession(seed,world);g.enter(area('S02',[{id:'target',kind:'raider',x:0,z:1,hp:100000,trainingDummy:true}]));
  g.castSkill('WAR_01',{x:0,z:1},0);const cast=g.state.combat.casts[0];assert.ok(cast);
  assert.equal(cast.criticalRoll,combatRandomRoll(g.state.seed,`${cast.id.slice(cast.id.lastIndexOf(':')+1)}:crit`));assert.equal(cast.critical,cast.criticalRoll!<cast.criticalChance!);
  const events=[];for(let i=0;i<50;i++)events.push(...g.advance(.02,{x:0,z:0}));
  const hits=events.filter(e=>e.type==='skill_hit'&&e.castId===cast.id);assert.equal(hits.length,2);assert.ok(hits.every(e=>e.critical===cast.critical));
  g.resetCombatTransient();g.advance(.02,{x:0,z:0,attack:true});const action=g.state.action;assert.ok(action);
  const expected=combatRandomRoll(g.state.seed,`${action.id}:crit`)<.05,basic=[];
  for(let i=0;i<20;i++)basic.push(...g.advance(.02,{x:0,z:0}));
  const contact=basic.find(e=>e.type==='hit'&&e.action===action.id);assert.ok(contact);assert.equal(contact.critical,expected);
 }
});

test('automatic combat saves protection for danger and chooses effective group or single-target damage',()=>{
 const query:WorldQuery={...world,path:(a,b)=>[{x:a.x,z:a.z},{x:b.x,z:b.z}]};
 const fresh=(family:'WAR'|'BOW'='WAR')=>{const g=new GameSession(1,query);g.enter(area());level(g,11);g.applyCombatLoadout(family);return g;};
 const decide=(g:GameSession)=>{const pilot=new Automation() as unknown as {fight(g:GameSession,w:WorldQuery,dt:number,scope:'clear'):AutomationStep|null};const decision=pilot.fight(g,query,.04,'clear');assert.ok(decision);return decision.input;};
 const quiet=fresh();quiet.enter(area('S02',[{id:'target',kind:'raider',x:0,z:1.4,hp:10000,trainingDummy:true}]));
 assert.equal(decide(quiet).combatSlot,0,'full-health approach must use the main skill, not refresh a shield');
 const hurt=fresh();hurt.enter(area('S02',[{id:'target',kind:'raider',x:0,z:1.4,hp:10000,trainingDummy:true}]));hurt.state.player.hp=hurt.state.player.maxHp*.7;
 assert.equal(decide(hurt).combatSlot,2,'hurt characters retain their protection skill');
 const danger=fresh();danger.enter(area('S02',[{id:'target',kind:'raider',x:0,z:1.4,hp:10000}]));Object.assign(danger.state.enemies[0],{phase:'windup',phaseTime:.2,targetAngle:Math.PI});danger.state.combat.cooldowns.COM_01=2;
 assert.equal(decide(danger).combatSlot,2,'an imminent facing attack with dodge unavailable can trigger protection at full health');
 const group=fresh();group.enter(area('S02',[-.25,0,.25].map((x,i)=>({id:'group'+i,kind:'raider',x,z:1.4,hp:10000,trainingDummy:true}))));
 const groupInput=decide(group);assert.ok(groupInput.ultimate||groupInput.combatSlot===3,'real nearby coverage should prefer group damage');
 const boss=fresh('BOW');boss.enter(area('S02',[{id:'boss',kind:'captain',bossId:'BOSS_R1',x:0,z:3,hp:100000}]));Object.assign(boss.state.combat.cooldowns,{BOW_01:10,BOW_02:10,BOW_05:10});
 assert.equal(decide(boss).combatSlot,3,'the falcon can hit a boss on both legs when the main attacks are cooling down');
 boss.state.combat.cooldowns.BOW_06=6;
 const bossInput=decide(boss);assert.equal(bossInput.combatSlot,undefined,'an idle boss does not justify a retreat shot');assert.equal(bossInput.attack,true);
 const chain=fresh();chain.enter(area('S02',[{id:'target',kind:'raider',x:0,z:1.4,hp:10000,trainingDummy:true}]));chain.advance(.02,{x:0,z:0,attack:true});
 const action=chain.state.action!;action.elapsed=action.duration-.01;
 assert.equal(decide(chain).attack,false,'a completed sword cut must leave a decision gap for a ready skill');assert.equal(chain.state.action,action,'the controller does not cancel the current action');
 chain.advance(.02,{x:0,z:0,attack:false});assert.equal(chain.state.action,null);assert.equal(decide(chain).combatSlot,0);
 const sidestep=fresh();sidestep.enter(area('S02',[{id:'target',kind:'raider',x:0,z:1.4,hp:10000,trainingDummy:true}]));sidestep.state.fireZones=[{id:'danger',x:0,z:0,radius:.3,remaining:1,tick:0}];
 const partial:WorldQuery={...query,visible:(_a,b)=>b.x<=.01};
 const evader=new Automation() as unknown as {evade(g:GameSession,w:WorldQuery):AutomationStep|null;evadeGoal:{x:number;z:number}|null};
 const escape=evader.evade(sidestep,partial);assert.ok(escape);const goal=evader.evadeGoal;assert.ok(goal);
 assert.ok(Math.abs(Math.hypot(goal.x,goal.z)-1.6)<1e-8,'a safe nearby step is preferred to the distant ring');assert.ok(partial.visible(sidestep.state.player,goal),'an invisible escape is never selected');
 assert.ok(Math.abs(Math.hypot(goal.x,goal.z-1.4)-1.55)<.2,'the safe step should preserve melee contact distance');assert.equal(escape.input.dash,false,'a nearby step cannot truncate the real 2.8m dodge');
 Object.assign(sidestep.state.player,goal);assert.equal(evader.evade(sidestep,partial),null);assert.equal(evader.evadeGoal,null,'arriving safely does not wait out the fixed evade window');
});

test('safe inventory preparation ends a frozen sword action without changing buffs, shield or time',()=>{
 const g=new GameSession(1,world);g.enter(area());g.advance(.02,{x:0,z:0,attack:true});
 assert.equal(g.state.action?.kind,'sword');assert.equal(g.equipmentAvailability().available,false);
 g.state.player.shield=12;g.state.combat.buffs.fixtureBuffUntil=4;g.state.combat.charge=0;g.state.player.focus=37;const time=g.state.time;
 assert.equal(g.prepareEquipmentChange(),true);assert.equal(g.state.action,null);assert.equal(g.state.time,time);
 assert.equal(g.state.player.shield,12);assert.equal(g.state.combat.buffs.fixtureBuffUntil,4);assert.equal(g.state.combat.charge,0);assert.equal(g.state.player.focus,37);
 assert.equal(g.equip('W07'),true);assert.equal(g.state.equipment.weapon,'W07');
});
test('safe inventory preparation drops harmless player shots but preserves enemy projectiles',()=>{
 const fresh=()=>{const g=new GameSession(1,world);g.enter(area());g.equip('W11');g.advance(.02,{x:0,z:0,attack:true});tick(g,.25);assert(g.state.projectiles.length);return g;};
 const g=fresh();assert.equal(g.prepareEquipmentChange(),true);assert.equal(g.state.projectiles.length,0);assert.equal(g.equip('W07'),true);
 const threatened=fresh();threatened.state.projectiles[0].owner='enemy';const shot=threatened.state.projectiles[0];
 assert.equal(threatened.prepareEquipmentChange(),false);assert.equal(threatened.state.projectiles[0],shot);assert.equal(threatened.equip('W07'),false);
});
test('inventory preparation cannot cancel combat to bypass the equipment lock',()=>{
 const g=new GameSession(1,world);g.enter(area('S02',[{id:'guard',kind:'raider',x:0,z:2}]));g.advance(.02,{x:0,z:0,attack:true});
 const action=g.state.action;assert(action);assert.equal(g.prepareEquipmentChange(),false);assert.equal(g.state.action,action);assert.equal(g.equip('W07'),false);
});
test('rings fill separate slots and explicit slot changes swap existing rings atomically',()=>{
 const g=new GameSession(1,world);g.enter(area());for(const id of ['J03','J04']){g.state.inventory[id]=1;g.state.provenance[id]='fixture';}
 assert.equal(g.equip('J03'),true);assert.equal(g.equip('J04'),true);assert.equal(g.state.equipment.ringLeft,'J03');assert.equal(g.state.equipment.ringRight,'J04');
 assert.equal(g.equipmentChange('J03','ringRight').available,true);assert.equal(g.equip('J03','ringRight'),true);
 assert.equal(g.state.equipment.ringLeft,'J04');assert.equal(g.state.equipment.ringRight,'J03');assert.equal(g.state.inventory.J03,1);assert.equal(g.state.inventory.J04,1);
});

test('equipment and profession changes work away from checkpoints without resetting combat resources',()=>{
 const g=new GameSession(1,world);g.enter({...area('S02'),checkpoint:false});g.state.player.x=10;
 g.state.player.hp=71;g.state.combat.charge=0;g.state.player.focus=37;g.state.combat.ultimateLock=24;g.state.combat.cooldowns.COM_01=2;
 assert.equal(g.preparationAvailability().available,false);assert.equal(g.equipmentAvailability().available,true);
 const change=g.combatLoadoutChange('BOW');assert.equal(change.available,true);assert.equal(g.applyCombatLoadout('BOW',change.weapon,change.token),true);
 assert.equal(g.state.equipment.weapon,'W07');assert.equal(g.state.player.hp,71);assert.equal(g.state.combat.charge,0);assert.equal(g.state.player.focus,37);assert.equal(g.state.combat.ultimateLock,24);assert.equal(g.state.combat.cooldowns.COM_01,2);
});
test('clearing the engaged pack unlocks equipment after one safe second even with distant living enemies',()=>{
 const g=new GameSession(1,world);g.enter({...area('S02',[{id:'guard',kind:'raider',x:0,z:1,hp:15},{id:'other-pack',kind:'raider',x:19,z:19}]),checkpoint:false});
 g.advance(.02,{x:0,z:0,attack:true});tick(g,.25);assert.equal(g.state.enemies[0].hp,0);
 assert.equal(g.equip('W07'),false);tick(g,.7);assert.equal(g.equip('W07'),false);assert.equal(g.allocationAvailability().settling,true);tick(g,.35);
 assert.equal(g.equip('W07'),true);assert.equal(g.allocationAvailability().available,true);assert(g.state.enemies[1].hp>0);
});
test('retreat needs five safe simulation seconds and survives pause, renewed pursuit, travel and restore',()=>{
 const g=new GameSession(1,world),a=area('S02',[{id:'guard',kind:'raider',x:0,z:8,hp:200}]);g.enter(a);tick(g,.1);
 g.state.player.x=19;g.state.player.z=-19;tick(g,2);const since=g.state.combat.engagement?.quietSince;assert(since!==undefined);
 assert.equal(g.prepareEquipmentChange(),false);assert.equal(g.equip('W07'),false);assert.equal(g.state.combat.engagement?.quietSince,since);
 g.state.player.x=0;g.state.player.z=0;tick(g,.1);assert.equal(g.state.combat.engagement?.quietSince,undefined);
 g.enter({...area('S19'),checkpoint:false});tick(g,2);const restored=GameSession.restore(g.snapshot(),world);restored.enter({...area('S19'),checkpoint:false});
 assert.equal(restored.equip('W07'),false);tick(restored,2.9);assert.equal(restored.equip('W07'),false);assert.equal(restored.allocationAvailability().settling,true);tick(restored,.15);assert.equal(restored.equip('W07'),true);assert.equal(restored.allocationAvailability().available,true);
});
test('unrelated distant attack phases and arrows do not lock gear, but incoming arrows and damage over time do',()=>{
 const g=new GameSession(1,world);g.enter({...area('S02',[{id:'distant',kind:'raider',x:19,z:19}]),checkpoint:false});g.state.enemies[0].phase='windup';
 assert.equal(g.equipmentAvailability().available,true);
 const arrow={id:'crossbow:1',kind:'crossbow' as const,x:18,z:18,angle:0,speed:8,remaining:10,damage:14,owner:'enemy' as const,weapon:'crossbow',hits:[],leg:'out' as const,returning:false,charged:false,pierce:1,age:0};
 g.state.projectiles.push(arrow);assert.equal(g.equip('W07'),true);arrow.x=0;arrow.z=8;arrow.angle=Math.PI;assert.equal(g.equip('W11'),false);
 g.state.projectiles=[];g.state.combat.buffs.enemyBurnUntil=g.state.time+3;assert.equal(g.equip('W11'),false);
});
test('equipment queries enforce the selected slot, level and two-handed offhand rule',()=>{
 const g=new GameSession(1,world);g.enter(area());const shield=Object.values(EQUIPMENT).find(d=>d.slot==='offhand')!.id,high=Object.values(EQUIPMENT).find(d=>(d.requiredLevel??1)>1)!.id;
 for(const id of [shield,high,'W12']){g.state.inventory[id]=1;g.state.provenance[id]='fixture';}
 assert.equal(g.equipmentChange('W07','head').block,'slot');assert.equal(g.equip('W07','head'),false);assert.equal(g.equipmentChange(high).block,'level');assert.equal(g.equip(high),false);
 for(const item of Object.values(EQUIPMENT))if(item.slot==='weapon')assert.equal(!!item.twoHanded,item.kind==='bow',item.id);
 assert.equal(g.equip(shield),true);assert.equal(g.equip('W12'),true);assert.equal(g.state.equipment.offhand,shield);
 assert.equal(g.equip('W07'),true);assert.equal(g.state.equipment.offhand,null);assert.equal(g.equipmentChange(shield).block,'two-handed');assert.equal(g.equip(shield),false);
});

test('new journey has three free weapon families and four regular slots and an independent level-gated ultimate',()=>{const g=new GameSession(1,world);g.enter(area());for(const id of ['W01','W07','W11'])assert.equal(g.state.inventory[id],1);assert.equal(g.state.inventory.T01,undefined);assert.deepEqual(g.state.combat.activeSlots,['WAR_01',null,null,null]);assert.equal(g.state.inventory.A05,undefined);});
function atPass(){
 const node=CHECKPOINTS.find(n=>n.id==='boss_defeated:BOSS_R1@10')!;
 const g=startCheckpoint(node,'WAR',world);
 const arena=AREAS.S10,gate=arena.objects.find(o=>o.id==='egg-road-gate')!;
 g.enter(arena,gate);
 const boss=g.state.enemies.find(e=>e.bossId===MAIN_STORY_BOSSES.mordran.id)!;
 assert.ok(boss.hp>0);assert.ok(!g.interactionAvailability(gate).available);
 return {g,boss,gate};
}

test('declining the escort keeps the reward and road locked until the player returns',()=>{
 const inn=AREAS['S01-T1'],offer=inn.objects.find(o=>o.action==='offer')!;
 const g=new GameSession(1,world);g.enter(inn,offer);
 g.interact(offer);g.choose('leave');
 assert.equal(g.state.player.gold,0);assert.ok(!g.state.flags[EGG_ORDER]);
 assert.ok(inn.exits.every(e=>g.exitRequirement(e)));
 const resumed=GameSession.restore(g.snapshot(),world);resumed.enter(inn,offer);
 resumed.interact(offer);resumed.choose('accept');
 assert.equal(resumed.state.player.gold,ESCORT_PAY.advance);
 assert.ok(inn.exits.every(e=>!resumed.exitRequirement(e)));
 assert.equal(nextCampaignStage(resumed.state)?.id,'egg-road-cart');
});
test('the conversation and the order share one advance, even after a reload',()=>{
 const inn=AREAS['S01-T1'],order=inn.objects.find(o=>o.id===EGG_ORDER)!,offer=inn.objects.find(o=>o.action==='offer')!;
 const g=new GameSession(3,world);g.enter(inn,order);g.interact(order);
 const resumed=GameSession.restore(g.snapshot(),world);resumed.enter(inn,offer);
 resumed.interact(offer);
 assert.deepEqual(resumed.state.dialogue?.options.map(o=>o.id),['shop','leave']);
 resumed.choose('accept');resumed.choose('leave');resumed.enter(inn,order);resumed.interact(order);
 assert.equal(resumed.state.player.gold,ESCORT_PAY.advance);
 assert.equal(resumed.state.receipts[campaignStageKey(EGG_ORDER)],true);
});
test('defeating Mordran unlocks the pass but only delivery completes chapter one',()=>{
 const {g,boss,gate}=atPass();
 boss.hp=0;g.advance(.05,{x:0,z:0});
 for(const id of [...g.bossLoot.waitingDice])g.bossLoot.claimDice(id);
 assert.ok(g.state.flags['boss_defeated:'+boss.bossId]);assert.ok(!g.state.flags[gate.id]);
 assert.ok(!g.journey.chapters()[0].complete);
 g.interact(gate);assert.equal(nextCampaignStage(g.state)?.id,EGG_DELIVERY);
 const camp=AREAS.S09,delivery=camp.objects.find(o=>o.id===EGG_DELIVERY)!;
 g.enter(camp,delivery);
 const gold=g.state.player.gold;g.interact(delivery);g.interact(delivery);
 assert.equal(g.state.player.gold,gold+ESCORT_PAY.balance);
 assert.ok(g.journey.chapters()[0].complete);
 assert.equal(g.state.status,'playing');assert.equal(g.state.flags.complete,undefined);
 assert.equal(nextCampaignStage(GameSession.restore(g.snapshot(),world).state)?.id,'c2-front');
});
test('walls and range prevent interaction and exit commits',()=>{const g=new GameSession(1,{...world,visible:()=>false});const a=area();a.exits=[{id:'e',x:0,z:0,to:'S02',label:'road',entry:{x:0,z:0}}];g.enter(a);at(g,'cache',{item:'gold',amount:15});assert.equal(g.state.player.gold,0);g.travel(a.exits[0]);assert.equal(g.state.area,a.id);});
test('sword waits for its active phase and one critical or normal swing hits once',()=>{const g=new GameSession(1,world);g.enter(area('S02',[{id:'r',kind:'raider',x:0,z:1,hp:72}]));const events=g.advance(.02,{x:0,z:0,attack:true});assert.equal(g.state.enemies[0].hp,72);events.push(...g.advance(.23,{x:0,z:0}));const hits=events.filter(e=>e.type==='hit'&&e.id==='r'),body=hits.filter(e=>e.source!=='echo'),shadows=hits.filter(e=>e.source==='echo');assert.equal(body.length,1);assert.equal(shadows.length,1);const [low,high]=g.progressionView().attackPower,multiplier=body[0].critical?1.5:1;assert.ok(Number(body[0].value)>=Math.round(low*multiplier)&&Number(body[0].value)<=Math.round(high*multiplier));assert.equal(shadows[0].value,Math.round(Number(body[0].value)*.2));assert.equal(72-g.state.enemies[0].hp,Number(body[0].value)+Number(shadows[0].value));assert.equal(g.state.combat.charge,0);assert.equal(g.state.player.focus,100);});
test('bow and staff emit real projectiles and released skills retain cooldown through rest and restore',()=>{const g=new GameSession(1,world);g.enter(area());assert.ok(g.equip('W07'));tick(g,.9,{x:0,z:0,attack:true});assert.equal(g.state.projectiles.length,0);g.advance(.02,{x:0,z:0});tick(g,.13);assert.equal(g.state.projectiles[0].kind,'arrow');tick(g,1);assert.ok(g.equip('W11'));g.advance(.02,{x:0,z:0,attack:true});tick(g,.21);assert.equal(g.state.projectiles[g.state.projectiles.length-1].kind,'staff');tick(g,.7);g.castSkill('FIR_01',{x:0,z:5});const first=g.state.action!.id;tick(g,.3);assert.ok(g.state.combat.cooldowns.FIR_01>0);g.castSkill('FIR_01',{x:0,z:5});assert.equal(g.state.action!.id,first);tick(g,3.1);assert.ok(g.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));tick(g,.8);g.rest();assert.ok(g.state.combat.cooldowns.FIR_01>0);const remaining=g.state.combat.cooldowns.FIR_01;const restored=GameSession.restore(g.snapshot(),world);assert.equal(restored.state.combat.cooldowns.FIR_01,remaining);assert.ok(!restored.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));tick(restored,remaining+.02);assert.ok(restored.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));assert.equal(restored.state.inventory.T01,undefined);});
test('new bow casts use normal damage and reject retired damage in saved casts',()=>{
 const game=new GameSession(1,world);game.enter(area());assert.ok(game.equip('W07'));
 assert.equal(game.progressionView().damageBonus.multiplier,1);
 assert.ok(game.castSkill('BOW_01',{x:0,z:5},0).some(event=>event.type==='skill_cast'));
 const saved=game.snapshot(),cast=saved.combat.casts[0];
 assert.ok(cast.attackRoll!==undefined);assert.equal(cast.power,cast.attackRoll);
 validateSnapshot(saved);
 cast.power=cast.attackRoll*.91;
 assert.throws(()=>validateSnapshot(saved),/无效的纯技能存档/);
});
test('archer and both mages respect the displayed reach and restore a current windup safely',()=>{
 for(const [family,weapon,reach,basic] of [['BOW','W07',7.8,7.3],['FIR','W11',6.2,5.9],['THU','W11',6.5,5.9]] as const){
  const g=new GameSession(1,world);g.enter(area());assert.ok(g.applyCombatLoadout(family,weapon));
  const id=family+'_01',target={x:0,z:reach-.15};
  g.enter(area('S02',[{id:'range-target',kind:'raider',...target,hp:2000}]));
  const e=g.state.enemies[0];e.phase='recovery';e.phaseTime=5;
  assert.equal(g.combatSkillView([id])[0].range,reach);
  assert.equal(g.basicAttackProfile().rangeMetres,basic);
  assert.ok(!g.castSkill(id,{x:0,z:reach+.25},0).some(event=>event.type==='skill_cast'));
  assert.equal(g.state.combat.cooldowns[id]??0,0);
  assert.ok(g.castSkill(id,target,0).some(event=>event.type==='skill_cast'));
  const saved=g.snapshot();
  const restored=GameSession.restore(saved,world);
  assert.equal(restored.state.combat.casts.length,0);
  assert.equal(restored.combatSkillView([id])[0].range,reach);
  tick(g,1);assert.ok(e.hp<2000,family);
 }
});
test('cleared encounter and receipt survive entering again and restore',()=>{const g=new GameSession(2,world);const a=area('S02',[{id:'r',kind:'raider',x:0,z:1,hp:20}]);g.enter(a);g.advance(.02,{x:0,z:0,attack:true});tick(g,.25);const iron=g.state.player.iron;g.enter(a);assert.equal(g.state.enemies[0].hp,0);assert.equal(g.state.player.iron,iron);const r=GameSession.restore(g.snapshot(),world);r.enter(a);assert.equal(r.state.enemies[0].hp,0);assert.equal(r.state.player.iron,iron);});
test('merchant stock is atomic and rest does not restock',()=>{
 const g=new GameSession(1,world),inn=AREAS['S01-T1'],mira=inn.objects.find(o=>o.id==='t1-mira')!;
 g.enter(inn,mira);g.state.player.gold=200;g.interact(mira);g.choose('accept');
 g.interact(mira);g.choose('shop');assert.ok(g.buy('mira','J03'));assert.equal(g.state.player.gold,25);
 assert.equal(g.buy('mira','J03'),false);g.rest();assert.equal(g.state.merchantStock.mira.J03,0);assert.equal(g.state.inventory.T01,undefined);assert.equal('craft' in g,false);assert.equal('craft' in g.forging,false);assert.equal('recipes' in g.state,false);const restored=GameSession.restore(g.snapshot(),world);assert.equal(restored.state.inventory.J03,1);assert.equal(restored.state.merchantStock.mira.J03,0);
 const oldPrice=g.snapshot(),trade=Object.keys(oldPrice.receipts).find(key=>key.startsWith('trade:'))!;
 oldPrice.receipts[trade]='mira:J03:28';assert.throws(()=>validateSnapshot(oldPrice));
 const oldRoll=g.snapshot();(oldRoll.dice.gear.J03 as {face:number|null}).face=6;assert.throws(()=>validateSnapshot(oldRoll));
});
test('snapshot validation rejects nonfinite, unknown catalog and forged reward ownership',()=>{const g=new GameSession(1,world);g.enter(area());for(const change of [(s:any)=>s.player.hp=Infinity,(s:any)=>s.inventory.A05=1,(s:any)=>s.inventory.W02=1,(s:any)=>s.inventory.T01=13,(s:any)=>s.recipes=[]]){const s=g.snapshot();change(s);assert.throws(()=>GameSession.restore(s,world));}});

test('heavy damage interrupts a skill before release and permits free pre-release retry; a successful retry starts cooldown',()=>{const g=new GameSession(1,world);g.enter(area());g.equip('W11');g.enter(area('S02',[{id:'shield',kind:'shield',x:0,z:1}]));const e=g.state.enemies[0];e.phase='active';e.attackKind='charge';e.phaseTime=.2;e.targetAngle=Math.PI;e.angle=Math.PI;g.castSkill('FIR_01',{x:0,z:5});g.advance(.02,{x:0,z:0});assert.equal(g.state.action,null);assert.equal(g.state.combat.cooldowns.FIR_01??0,0);assert.equal(g.state.projectiles.length,0);assert.equal(g.state.inventory.T01,undefined);assert.ok(g.state.player.hp<120);assert.ok(g.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));tick(g,.8);assert.ok(g.state.combat.cooldowns.FIR_01>0);assert.ok(!g.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));});
test('simultaneous lethal fire retains the pass victory through retry without bypassing the gate',()=>{
 const {g,boss,gate}=atPass(),s=g.state;
 // Put both targets in one fire tick, without a chase or a second attack.
 Object.assign(s.player,{x:boss.x,z:boss.z,hp:1,shield:0});boss.hp=1;
 s.fireZones.push({id:'fire',x:boss.x,z:boss.z,remaining:4,tick:0,radius:3});
 g.advance(.3,{x:0,z:0});assert.equal(s.status,'dead');
 assert.ok(s.flags['boss_defeated:'+boss.bossId]);assert.ok(!s.flags[gate.id]);
 g.retry();g.enter(AREAS.S10,gate);
 assert.equal(s.enemies.find(e=>e.id===boss.id)?.hp,0);
 g.interact(gate);assert.ok(s.flags[gate.id]);assert.ok(!s.flags[EGG_DELIVERY]);
 validateSnapshot(g.snapshot());
});
test('primary, dodge, ultimate and equipment cooldown debt survives retry and restore',()=>{const g=new GameSession(1,world);g.enter(area());g.equip('W11');g.castSkill('FIR_01',{x:0,z:5});tick(g,.3);assert.ok(g.state.combat.cooldowns.FIR_01>0);g.state.player.hp=0;g.advance(.02,{x:0,z:0});g.retry();assert.ok(g.state.combat.cooldowns.FIR_01>0);const saved=g.snapshot();saved.combat.cooldowns.FIR_01=2;saved.combat.cooldowns.COM_01=1;saved.combat.cooldowns.skillRetry=.35;saved.combat.cooldowns.A07=3;saved.combat.ultimateLock=1.5;const restored=GameSession.restore(saved,world);assert.equal(restored.combatSkillView().find(v=>v.id==='FIR_01')!.cooldown,2);assert.equal(restored.combatSkillView().find(v=>v.id==='COM_01')!.cooldown,1);assert.equal(restored.state.combat.ultimateLock,1.5);assert.equal(restored.state.combat.cooldowns.A07,3);assert.ok(!restored.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));tick(restored,2.02);assert.ok(restored.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));assert.equal(g.state.inventory.T01,undefined);});
test('projectiles stop at walls instead of dealing ranged damage through cover',()=>{const w={...world,visible:(a:any,b:any)=>!(Math.min(a.z,b.z)<.6&&Math.max(a.z,b.z)>=.6)};const g=new GameSession(1,w);const a=area();g.enter(a);g.equip('W11');a.enemies=[{id:'r',kind:'raider',x:0,z:1.2,hp:72}];g.enter(a);g.state.enemies.push({...({id:'r',kind:'raider',x:0,z:1.2,hp:72,maxHp:72,angle:0,phase:'idle',phaseTime:10,attackCount:0,targetAngle:0,attackKind:'swing',struck:false,markedUntil:0,lightningUntil:0,pushImmuneUntil:0,staggerProtectedUntil:0,halfAnnounced:false} as any)});g.advance(.02,{x:0,z:0,attack:true});tick(g,.6);assert.equal(g.state.enemies[0].hp,72);assert.equal(g.state.projectiles.length,0);});
test('walking away from a merchant cannot submit a remote purchase',()=>{const g=new GameSession(1,world);g.enter(area());g.state.player.gold=200;at(g,'offer');g.choose('accept');at(g,'merchant',{merchant:'mira'});tick(g,1,{x:1,z:0});assert.equal(g.buy('mira','J03'),false);assert.equal(g.state.player.gold,200);});
test('return to a previous area preserves its own defeated encounter after travel save',()=>{const g=new GameSession(1,world);const a=area('S02',[{id:'raider',kind:'raider',x:0,z:1,hp:15}]),b=area('S19',[{id:'archer',kind:'archer',x:5,z:4}]);a.exits=[{id:'road',to:'S19',label:'road',x:0,z:0,entry:{x:0,z:0}}];g.enter(a);g.advance(.02,{x:0,z:0,attack:true});tick(g,.25);g.travel(a.exits[0]);const saved=g.snapshot();const r=GameSession.restore(saved,world);r.enter(b);assert.equal(r.state.enemies[0].id,'archer');r.enter(a);assert.equal(r.state.enemies[0].hp,0);});
test('supply barrels are inspectable and never create combat explosion chains',()=>{const g=new GameSession(1,world),a=area();a.obstacles=[{kind:'barrel',x:0,z:1,width:.4,depth:.4,height:1}];g.enter(a);const before=g.state.player.hp;at(g,'barrel',{z:1});const events=g.advance(1,{x:0,z:0,attack:true});assert.equal(events.filter(e=>e.type==='fuse'||e.type==='explosion').length,0);assert.ok(g.state.barrels.every(b=>!b.exploded&&b.fuse<0));assert.equal(g.state.player.hp,before);});
test('malformed nested records and inconsistent encounter ownership are rejected',()=>{const g=new GameSession(1,world);g.enter(area('S02',[{id:'r',kind:'raider',x:5,z:5}]));for(const change of [(s:any)=>s.enemies[0].extra={x:Infinity},(s:any)=>s.enemies=[],(s:any)=>s.equipment.extra='W01',(s:any)=>s.player.maxHp=160]){const snapshot=g.snapshot();change(snapshot);assert.throws(()=>GameSession.restore(snapshot,world));}});
test('recover requires the cart guards defeated even when they stand farther away',()=>{const g=new GameSession(1,world);g.enter(area('S07',[{id:'guard',kind:'raider',x:10,z:0}]));at(g,'recover');assert.equal(g.state.flags.recovered,undefined);assert.equal(g.state.player.gold,0);});
test('the initial offer does not disclose the parcel or allow shopping before acceptance',()=>{
 const inn=AREAS['S01-T1'],offer=inn.objects.find(o=>o.action==='offer')!;
 const g=new GameSession(1,world);g.enter(inn,offer);g.interact(offer);
 assert.equal(g.state.dialogue?.id,'escort');
 assert.doesNotMatch(g.state.dialogue!.text,/龙蛋|读过|抄件/);
 assert.deepEqual(g.state.dialogue!.options.map(o=>o.id),['accept','leave']);
 assert.ok(!g.choose('shop').some(e=>e.type==='shop'));
 assert.deepEqual(g.state.discoveredMerchants,[]);
});
test('NightQi shop is unlocked by discovering her and Mira alone requires a contract',()=>{const g=new GameSession(1,world);g.enter(area());at(g,'merchant',{merchant:'nightqi'});assert.ok(g.state.discoveredMerchants.includes('nightqi'));at(g,'merchant',{merchant:'mira'});assert.ok(!g.state.discoveredMerchants.includes('mira'));});
test('rescue at the mill opens the ledger objective without the retired prison side route',()=>{
 const node=CHECKPOINTS.find(n=>n.id==='egg-road-rope@4')!;
 const g=startCheckpoint(node,'BOW',world),mill=AREAS.S07,rope=mill.objects.find(o=>o.id===node.stage)!;
 g.enter(mill,rope);g.interact(rope);
 assert.equal(nextCampaignStage(g.state)?.id,'egg-road-ledger');
 assert.ok(!g.state.flags.trap_disabled&&!g.state.flags.workers_released);
 const stairs=mill.exits.find(e=>e.to==='U1-01')!;
 Object.assign(g.state.player,{x:stairs.x,z:stairs.z});
 assert.ok(g.travel(stairs).some(e=>e.type==='travel'));
 g.enter(AREAS[stairs.to],stairs.entry);validateSnapshot(g.snapshot());
});
test('input cancellation discards bow aim without turning it into a release',()=>{const g=new GameSession(1,world);g.enter(area());g.equip('W07');tick(g,1,{x:0,z:0,attack:true});g.cancelInput();g.advance(.2,{x:0,z:0});assert.equal(g.state.projectiles.length,0);assert.equal(g.state.action,null);});
test('Mira shop is reachable through her real offer dialogue after accepting',()=>{
 const g=new GameSession(1,world),a=AREAS['S01-T1'],mira=a.objects.find(o=>o.id==='t1-mira')!;
 g.state.player.gold=200;
 g.enter(a,mira);g.interact(mira);g.choose('accept');g.interact(mira);
 assert.ok(g.choose('shop').some(e=>e.type==='shop'));assert.ok(g.buy('mira','J03'));
});
test('canonical fixed reward receipts survive renamed scene object IDs',()=>{const g=new GameSession(1,world);g.enter(area());at(g,'cache',{id:'find-w08',item:'W08'});assert.equal(g.state.receipts.design_reward_ch01_oath_sword,true);at(g,'cache',{id:'find-a01',item:'A01'});assert.equal(g.state.receipts.design_find_a01,true);});
test('a cleared hunting pack gets one regional roll and a fixed cache never rolls again',()=>{
 const run=()=>{
  const g=new GameSession(91,world);g.enter(AREAS.S02);
  const pack=g.state.enemies.find(e=>e.packId)!.packId;
  const members=g.state.enemies.filter(e=>e.packId===pack);
  for(const enemy of members)enemy.hp=0;
  g.advance(.05,{x:0,z:0});
  const rolls=Object.keys(g.state.dropRolls);
  assert.deepEqual(rolls.filter(id=>id.startsWith('regional:')),['regional:hunt:S02:'+pack]);
  assert.ok(!rolls.some(id=>id.startsWith('pass:')||id.startsWith('cache:')));
  return g;
 };
 const g=run(),first=structuredClone(g.state.dropRolls);
 assert.deepEqual(run().state.dropRolls,first);
 const field=AREAS.H13,cache=field.objects.find(o=>o.item==='J02')!;
 g.enter(field,cache);g.interact(cache);
 assert.equal(g.state.inventory.J02,1);assert.deepEqual(g.state.dropRolls,first);
 const loaded=GameSession.restore(g.snapshot(),world);loaded.enter(field,cache);loaded.interact(cache);
 assert.equal(loaded.state.inventory.J02,1);assert.deepEqual(loaded.state.dropRolls,first);
});
test('inventing a source string does not legitimize forged armor or a legendary',()=>{const g=new GameSession(1,world);g.enter(area());for(const id of ['A01','L01']){const s=g.snapshot();s.inventory[id]=1;s.provenance[id]='legend:fake';s.receipts[`grant:legend:fake:${id}`]=true;s.dropRolls.fake={roll:1,result:id};s.receipts['roll:fake']=id;assert.throws(()=>GameSession.restore(s,world));}});
function legend(id:string,enemies:AreaDef['enemies']){
 // Only the weapon effect is under test. These legacy weapons are outside the early loot pool.
 const g=new GameSession(1,world);g.enter(area());g.state.inventory[id]=1;g.state.provenance[id]='fixture:legacy-weapon';assert.ok(g.equip(id));g.enter(area('S02',enemies));return g;
}
// Snapshot fixtures from the pre-chest build. These rolls may still be in
// the player's queue at upgrade, but new kills must never create them.
function restoreLegacyRoll(game:GameSession,roll:number,result:string,cycle=0,faces?:number[]){
 const s=game.snapshot(),b=s.area==='S10'?MAIN_STORY_BOSSES.mordran:MAIN_STORY_BOSSES.sails;
 const source='boss:v3:'+s.area+':'+b.spawn+':dice:'+cycle;
 delete s.receipts['victory:c'+b.id+'-'+cycle];
 for(const [key,item] of Object.entries(s.receipts))if(key.startsWith('boss:fixed:')&&!key.endsWith(':meta')){
  s.groundLoot.push({id:'loot:'+(++s.sequence),item:String(item),x:b.level,z:0,source:key,area:s.area,createdAt:0});
 }
 s.dropRolls[source]={roll,result};s.receipts['roll:'+source]=result;
 s.receipts[source+':meta']=JSON.stringify([11,cycle,b.chapter,'WAR',0,0,cycle+1,b.id,s.area,b.spawn,...(faces?[faces]:[])]);
 s.receipts[source+':dice-state']=0;
 if(result!=='none')s.receipts['boss-dice:reserved:'+result]=source;
 s.receipts['boss:v3:draws']=cycle+1;s.receipts['boss:v3:epic-misses']=result==='none'?1:0;s.receipts['boss:v3:legend-misses']=0;
 return s;
}
test('two pending chapter-three boss rolls reserve different artifacts and can be claimed in either order after restore',()=>{
 let now=Date.now(),g=new GameSession(7451,world,()=>now);
 const arena=AREAS['U2-05'],spawn=arena.enemies.find(e=>e.bossId==='BEAST_SAILS')!,rematch=arena.objects.find(o=>o.action==='growing_rematch'&&o.eventId===spawn.id)!;
 const defeat=()=>{g.state.enemies.find(e=>e.id===spawn.id)!.hp=0;g.advance(.02,{x:0,z:0});};
 g.state.flags.m5_archive=g.state.flags.core_plans_known=true;g.enter(arena,spawn);defeat();
 g=GameSession.restore(restoreLegacyRoll(g,20,'DG_A04'),world,()=>now);g.enter(arena,spawn);
 const first=g.bossLoot.diceView(g.bossLoot.waitingDice[0])!;
 assert.equal(first.score,20);assert.equal(first.tier,3);assert.equal(first.item,'DG_A04');
 assert.equal(g.state.inventory[first.item],undefined);
 now+=(BOSS_LOOT_POLICY.respawnSeconds+1)*1000;
 Object.assign(g.state.player,{x:rematch.x,z:rematch.z});g.interact(rematch);defeat();
 g=GameSession.restore(restoreLegacyRoll(g,20,'DG_A01',1),world,()=>now);g.enter(arena,rematch);
 const second=g.bossLoot.diceView(g.bossLoot.waitingDice[1])!;
 assert.equal(second.score,20);assert.equal(second.tier,3);assert.ok(second.item);assert.notEqual(first.item,second.item);
 g=GameSession.restore(g.snapshot(),world,()=>now);g.enter(arena,rematch);
 assert.deepEqual(g.bossLoot.diceView(first.source),first);
 for(const draw of [second,first]){
  assert.ok(g.revealBossDice(draw.source).view?.claimed);
  assert.equal(g.state.inventory[draw.item!],1);
  assert.equal(g.revealBossDice(draw.source).events.some(e=>e.type==='item'),false);
 }
 assert.equal(g.bossLoot.waitingDice.length,0);
 GameSession.restore(g.snapshot(),world,()=>now);
});
test('boss dice socketing materials enter the existing ledger once and survive restore',()=>{
 const arena=AREAS.S10,spawn=arena.enemies.find(e=>e.bossId==='BOSS_R1')!;let g=new GameSession(2,world);
 g.enter(arena,spawn);
 g.state.enemies.find(e=>e.id===spawn.id)!.hp=0;g.advance(.02,{x:0,z:0});
 g=GameSession.restore(restoreLegacyRoll(g,17,'none'),world);g.enter(arena,spawn);
 const source=g.bossLoot.waitingDice[0],before=g.state.gems.drills;
 assert.equal(g.bossLoot.diceView(source)?.score,17);
 assert.equal(g.revealBossDice(source).view?.drills,2);
 g.revealBossDice(source);
 assert.equal(g.state.gems.drills,before+2);
 assert.equal(GameSession.restore(g.snapshot(),world).state.gems.drills,before+2);
});
test('legacy boss loot locks the original gold face and the lucky silver face at defeat',()=>{
 const arena=AREAS.S10,spawn=arena.enemies.find(e=>e.bossId==='BOSS_R1')!;
 const defeat=(lucky:boolean)=>{
  const g=new GameSession(13,world);
  g.enter(arena,spawn);
  g.state.equipment.ringRight=lucky?LUCKY_RING:null;
  g.state.enemies.find(e=>e.id===spawn.id)!.hp=0;g.advance(.02,{x:0,z:0});
  g.state.equipment.ringRight=null;
  g.state.player.maxHp=equippedMaxHealth(g.state);
  g.state.player.hp=Math.min(g.state.player.hp,g.state.player.maxHp);
  return GameSession.restore(lucky?restoreLegacyRoll(g,18,'LC1_B_E',0,[12,18]):restoreLegacyRoll(g,12,'none'),world);
 };
 const single=defeat(false),pair=defeat(true),source=pair.bossLoot.waitingDice[0];
 single.state.equipment.ringRight=LUCKY_RING;
 assert.deepEqual(single.bossLoot.diceView(source)?.rolls,[12]);
 single.state.equipment.ringRight=null;
 assert.deepEqual(GameSession.restore(single.snapshot(),world).bossLoot.diceView(source)?.rolls,[12]);

 pair.state.equipment.ringRight=null;
 pair.state.player.maxHp=equippedMaxHealth(pair.state);
 pair.state.player.hp=Math.min(pair.state.player.hp,pair.state.player.maxHp);
 const loaded=GameSession.restore(pair.snapshot(),world),draw=loaded.bossLoot.diceView(source)!;
 assert.deepEqual(draw.rolls,[12,18]);
 assert.equal(draw.score,18);
 assert.equal(draw.tier,1);
 assert.ok(draw.item);
 assert.ok(loaded.revealBossDice(source).view?.claimed);
 loaded.revealBossDice(source);
 const claimed=GameSession.restore(loaded.snapshot(),world);
 assert.equal(claimed.state.inventory[draw.item],1);
 assert.deepEqual(claimed.bossLoot.diceView(source)?.rolls,[12,18]);
});
test('L02 strengthens the sole BOW01 target without restoring penetration',()=>{const g=legend('L02',Array.from({length:6},(_,i)=>({id:'r'+i,kind:'raider',x:0,z:3+i,hp:2000})));level(g,32);g.state.progression.learned.BOW_01=5;g.state.progression.skillPoints!-=10;activateCombatLoadout(g.state.combat,g.state.progression);for(const e of g.state.enemies){e.phase='recovery';e.phaseTime=20;}g.castSkill('BOW_01',{x:0,z:8},0);const cast=g.state.combat.casts[0],base=cast.power*cast.rank.maxDamagePerTargetS*cast.attributeMultiplier*(cast.critical?(cast.criticalMultiplier??1.5):1);tick(g,1);assert.ok(g.state.projectiles.every(q=>!q.returning));assert.equal(g.state.enemies[0].hp,2000-Math.round(base*1.1));assert.equal(g.state.enemies.filter(e=>/^r[1-5]$/.test(e.id)).length,5);assert.ok(g.state.enemies.filter(e=>/^r[1-5]$/.test(e.id)).every(e=>e.hp===2000));assert.equal(g.state.combat.charge,0);});
test('L01 consumes only the single victim lightning mark without recursive attacks',()=>{
 const g=legend('L01',[{id:'a',kind:'raider',x:0,z:1.5,hp:300},{id:'b',kind:'raider',x:0,z:2,hp:300}]);
 for(const e of g.state.enemies){e.phase='recovery';e.phaseTime=20;g.state.combat.statuses[e.id]={hunterMarkUntil:0,hunterMarkBonus:0,burnUntil:0,burnNext:0,burnDamage:0,slowUntil:0,slowPercent:0,lightningUntil:7};}
 const player=g.state.player,startingFocus=player.focus;
 g.castSkill('WAR_01',{x:0,z:2},0);tick(g,.8);const cast=g.state.combat.casts[0];
 assert.ok(!cast||cast.procs.filter(k=>k.startsWith('secondary:')).length<=2);
 assert.equal(g.state.combat.statuses.a.lightningUntil,0);assert.equal(g.state.combat.statuses.b.lightningUntil,7);
 assert.equal(g.state.enemies[1].hp,300);assert.ok(player.focus>=startingFocus-6&&player.focus<=player.maxFocus);
 assert.equal(g.state.combat.charge,0);
});
test('three nearby barrels do not add damage to an ordinary sword swing',()=>{const g=new GameSession(1,world),a=area('S02',[{id:'r',kind:'raider',x:0,z:1,hp:300}]);a.obstacles=[-.4,0,.4].map(x=>({kind:'barrel',x,z:.9,width:.2,depth:.2,height:1}));g.enter(a);g.advance(.02,{x:0,z:0,attack:true});tick(g,.82);const [low,high]=g.progressionView().attackPower;const loss=300-g.state.enemies[0].hp,withEcho=(base:number)=>base+Math.round(base*.2);assert.ok(loss>=withEcho(low)&&loss<=withEcho(Math.round(high*1.5)));assert.ok(g.state.barrels.every(b=>!b.exploded));});
test('overlapping fire zones share one delayed contact tick per entity',()=>{const g=new GameSession(1,world);g.enter(area('S02',[{id:'r',kind:'raider',x:0,z:1,hp:300}]));g.state.fireZones.push({id:'f1',x:0,z:1,remaining:4,tick:.01,radius:1.1},{id:'f2',x:0,z:1,remaining:4,tick:.26,radius:1.1});tick(g,.1);assert.equal(g.state.enemies[0].hp,300);tick(g,.65);assert.equal(g.state.enemies[0].hp,294);});
test('A02 increases direct skill damage for a target beyond5m',()=>{const shoot=(z:number)=>{const g=new GameSession(2,world);g.enter(area());g.equip('W11');at(g,'cache',{item:'A02'});g.equip('A02');g.enter(area('S02',[{id:'r',kind:'raider',x:0,z,hp:1000}]));g.state.enemies[0].phase='recovery';g.state.enemies[0].phaseTime=20;g.castSkill('FIR_01',{x:0,z},0);const events=g.advance(.9,{x:0,z:0});return events.find(e=>e.type==='skill_hit')!.value!;};assert.ok(shoot(6)>shoot(4));});
test('A09 requires an actual precision dodge and adds4break to the next WAR skill once',()=>{const g=new GameSession(1,world);g.enter(area());at(g,'cache',{item:'A09'});g.equip('A09');g.enter(area('S02',[{id:'r',kind:'raider',x:0,z:1,hp:200}]));const e=g.state.enemies[0];e.phase='windup';e.phaseTime=.06;e.targetAngle=Math.PI;e.angle=Math.PI;const evades=g.advance(.15,{x:1,z:0,dash:true});assert.ok(evades.some(e=>e.type==='evade'));assert.equal(g.state.flags.counter_ready,true);tick(g,.25);e.x=g.state.player.x;e.z=g.state.player.z+1;e.phase='recovery';e.phaseTime=20;g.castSkill('WAR_01',{x:e.x,z:e.z});const hits=g.advance(.8,{x:0,z:0});assert.equal(hits.filter(e=>e.type==='poise').reduce((n,e)=>n+(e.value??0),0),19);assert.equal(g.state.flags.counter_ready,false);assert.ok(g.state.cooldowns.counter>4);});
test('A13 reduces physical damage during iron shield and enemies never force player displacement',()=>{const charge=(boots:boolean)=>{const g=new GameSession(1,world);g.enter(area());if(boots){g.state.player.gold=200;at(g,'offer');g.choose('accept');at(g,'merchant',{merchant:'lorn'});g.buy('lorn','A13');g.equip('A13');}level(g,8);g.state.combat.activeSlots=['WAR_03',null,null,null];g.enter(area('S02',[{id:'s',kind:'shield',x:0,z:1,hp:105}]));g.state.enemies[0].phase='recovery';g.state.enemies[0].phaseTime=20;g.castSkill('WAR_03');tick(g,.6);const e=g.state.enemies[0];e.phase='windup';e.attackKind='charge';e.phaseTime=.06;e.targetAngle=Math.PI;e.angle=Math.PI;g.state.player.shield=50;const events=g.advance(.15,{x:0,z:0});assert.equal(events.filter(e=>e.type==='player_push').length,0);assert.equal(g.state.player.x,0);assert.equal(g.state.player.z,0);return 50-g.state.player.shield;};assert.ok(charge(true)<charge(false));});
test('holding bow can update aim before its legal release locks the shot',()=>{const g=new GameSession(1,world);g.enter(area());g.equip('W07');tick(g,.8,{x:0,z:0,aim:0,attack:true});g.advance(.02,{x:0,z:0,aim:Math.PI/2,attack:true});g.advance(.02,{x:0,z:0,aim:Math.PI/2});assert.ok(g.state.projectiles[0].x>0);assert.ok(Math.abs(g.state.projectiles[0].z)<.001);});
test('merged fire field freezes its location, slows movement and releases the slow after leaving',()=>{
 const g=new GameSession(1,world);g.enter(area());g.equip('W11');level(g,6);const target={x:0,z:5};g.castSkill('FIR_05',target,Math.PI/2);target.z=30;assert.deepEqual(g.state.action!.target,{x:0,z:5});tick(g,.6);
 g.enter(area('S02',[{id:'pursuer',kind:'raider',x:0,z:5,hp:1000}]));
 // Area changes clear placed effects. Cast the wall in the actual encounter.
 g.state.combat.cooldowns.FIR_05=0;g.castSkill('FIR_05',{x:0,z:5},Math.PI/2);tick(g,.6);assert.equal(g.state.combat.statuses.pursuer.slowPercent,.35);assert.ok(g.state.combat.cooldowns.FIR_05>0);assert.equal(g.state.player.z,0);
 const e=g.state.enemies[0];e.x=8;e.z=8;tick(g,.5);assert.ok(g.state.combat.statuses.pursuer.slowUntil<=g.state.time);
 const bad=new GameSession(1,world);bad.enter(area());bad.equip('W11');level(bad,6);bad.castSkill('FIR_05',{x:0,z:30});assert.equal(bad.state.action,null);assert.equal(bad.state.combat.cooldowns.FIR_05??0,0);
});

test('rectangular fire field reaches its corners and rejects former field geometry',()=>{
 const g=new GameSession(1,world);g.enter(area());g.equip('W11');level(g,6);
 g.enter(area('S02',[{id:'rim',kind:'raider',x:2.9,z:5.3,hp:1000},{id:'outer',kind:'raider',x:3.8,z:4,hp:1000}]));
 for(const e of g.state.enemies){e.phase='recovery';e.phaseTime=20;}
 g.castSkill('FIR_05',{x:0,z:4},0);tick(g,.84);
 const rim=g.state.enemies.find(e=>e.id==='rim')!,outer=g.state.enemies.find(e=>e.id==='outer')!;
 assert.ok(rim.hp<1000);assert.equal(g.state.combat.statuses.rim.slowPercent,.35);
 assert.equal(outer.hp,1000);assert.ok((g.state.combat.statuses.outer?.slowUntil??0)<=g.state.time);
 const saved=g.snapshot(),cast=saved.combat.casts.find(c=>c.skillId==='FIR_05')!;
 assert.equal(cast.rank.geometry?.kind,'filledWaveRectangle');assert.equal(cast.rank.geometry.widthMetres,6);assert.equal(cast.rank.geometry.depthMetres,3);validateSnapshot(saved);
 assert.equal(GameSession.restore(saved,world).state.combat.casts.length,0);
 cast.rank.geometry.kind='filledWaveEllipse';
 assert.throws(()=>validateSnapshot(saved));
});

test('returning falcon hits once per leg, locks the return line and slows bosses less',()=>{
 const g=new GameSession(1,world);g.enter(area());g.equip('W07');level(g,6);g.enter(area('S02',[{id:'ordinary',kind:'raider',x:0,z:4,hp:1000},{id:'boss',kind:'captain',x:.5,z:4,hp:1000}]));
 for(const e of g.state.enemies){e.phase='recovery';e.phaseTime=20;}
 g.castSkill('BOW_06',{x:0,z:4});tick(g,.48);
 const q=g.state.projectiles.find(q=>q.skillId==='BOW_06')!,hp=g.state.enemies[0].hp;
 assert.equal(q.speed,COMBAT_RULES.playerProjectileSpeeds.skillArrow);
 assert.ok(q.falconTurnLeft!>0);assert.ok(hp<1000);assert.equal(g.state.combat.statuses.ordinary.slowPercent,0);
 g.state.player.x=.5;tick(g,.16);assert.equal(q.leg,'back');assert.equal(q.target?.x,.5);
 assert.equal(q.speed,16);
 g.state.player.x=-4;tick(g,.5);assert.equal(q.target?.x,.5);assert.ok(g.state.enemies[0].hp<hp);
 assert.equal(g.state.combat.statuses.ordinary.slowPercent,.15);assert.equal(g.state.combat.statuses.boss.slowPercent,.1);
 const after=g.state.enemies[0].hp;tick(g,.5);assert.equal(g.state.enemies[0].hp,after);assert.ok(!g.state.combat.casts.some(c=>c.skillId==='BOW_06'));
 assert.ok(g.castSkill('BOW_06',{x:0,z:4}).every(e=>e.type!=='skill_cast'));
 const blocked=new GameSession(1,{...world,visible:()=>false});blocked.enter(area());blocked.equip('W07');level(blocked,6);blocked.castSkill('BOW_06',{x:0,z:4});assert.equal(blocked.state.action,null);assert.equal(blocked.state.combat.cooldowns.BOW_06??0,0);
});

test('blocked nonfinite and disconnected skill targets reject without cooldown or resources',()=>{for(const query of [{...world,visible:()=>false},{...world,height:(p:{x:number;z:number})=>p.x>1?3:0},world]){const g=new GameSession(1,query);g.enter(area());g.equip('W11');g.castSkill('FIR_01',{x:query===world?NaN:4,z:0});g.advance(.5,{x:0,z:0});assert.equal(g.state.combat.cooldowns.FIR_01??0,0);assert.equal(g.state.projectiles.length,0);assert.equal(g.state.action,null);assert.equal(g.state.player.focus,100);}});
test('skill cancellation before release costs nothing and a released projectile retains cooldown through restore',()=>{
 const g=new GameSession(1,world);g.enter(area());g.equip('W11');g.castSkill('FIR_01',{x:0,z:5});tick(g,.1);g.cancelInput();tick(g,.5);assert.equal(g.state.combat.cooldowns.FIR_01??0,0);assert.equal(g.state.projectiles.length,0);
 g.castSkill('FIR_01',{x:0,z:5});tick(g,.28);g.cancelInput();assert.ok(g.state.combat.cooldowns.FIR_01>0);assert.equal(g.state.projectiles.length,1);tick(g,.5);assert.ok(!g.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));
 const remaining=g.state.combat.cooldowns.FIR_01,restored=GameSession.restore(g.snapshot(),world);assert.equal(restored.state.combat.cooldowns.FIR_01,remaining);assert.ok(!restored.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));tick(restored,remaining+.02);assert.ok(restored.castSkill('FIR_01',{x:0,z:5}).some(e=>e.type==='skill_cast'));
});

test('content durability covers world and reinforcements and preserves wounds, deaths and rewards in current snapshots',()=>{
 const g=new GameSession(1,world);g.enter(AREAS.S02);
 const archived=g.state.enemies[0].id,dead=g.state.enemies[1].id;
 g.enter(AREAS.S19);const current=g.state.enemies[0].id,saved=g.snapshot();
 for(const enemies of [saved.enemies,...Object.values(saved.encounters)])for(const enemy of enemies){
  if(enemy.id===archived||enemy.id===current){enemy.hp=Math.round(enemy.maxHp*.25);}
  if(enemy.id===dead){enemy.hp=0;enemy.phase='dead';enemy.respawnAt=123;enemy.respawnCount=4;}
 }
 saved.receipts[`kill:S02:${dead}`]=true;
 const restored=GameSession.restore(saved,world),active=restored.state.enemies.find(e=>e.id===current)!;
 assert.equal(active.maxHp,enemyContentHealth(active));assert.equal(active.hp,Math.round(active.maxHp*.25));
 const archivedEnemy=restored.state.encounters.S02.find(e=>e.id===archived)!;
 assert.equal(archivedEnemy.hp,Math.round(archivedEnemy.maxHp*.25));
 const corpse=restored.state.encounters.S02.find(e=>e.id===dead)!;
 assert.equal(corpse.hp,0);assert.equal(corpse.phase,'dead');assert.equal(corpse.respawnAt,123);assert.equal(corpse.respawnCount,4);assert.equal(restored.state.receipts[`kill:S02:${dead}`],true);
 const hp=active.hp;restored.enter(AREAS.S19);restored.enter(AREAS.S02);restored.enter(AREAS.S19);assert.equal(restored.state.enemies.find(e=>e.id===current)!.hp,hp);
 const again=GameSession.restore(restored.snapshot(),world);assert.equal(again.state.enemies.find(e=>e.id===current)!.hp,hp);
 const savedBosses=again.snapshot();
 for(const boss of Object.values(MAIN_STORY_BOSSES)){
  const spawn=combatFields[boss.area].enemies.find(e=>e.id===boss.spawn)!;
  assert.equal(enemyContentHealth(spawn),boss.maxHp);
  assert.equal(enemyContentHealth({...spawn,respawnCount:3,level:boss.level+2}),boss.maxHp);
  const rematchSpawn={...spawn,respawnCount:1};
  const savedBoss=freshEnemyState(rematchSpawn);
  savedBoss.hp=Math.round(savedBoss.maxHp*.25);
  if(boss.id===MAIN_STORY_BOSSES.hrag.id){savedBoss.hp=0;savedBoss.phase='dead';}
  (savedBosses.encounters.S10??=[]).push(savedBoss);
 }
 const restoredBosses=GameSession.restore(savedBosses,world).state.encounters;
 for(const boss of Object.values(MAIN_STORY_BOSSES)){
  const enemy=restoredBosses.S10.find(e=>e.id===boss.spawn)!;
  assert.equal(enemy.maxHp,boss.maxHp,boss.id);
  assert.equal(enemy.hp,boss.id===MAIN_STORY_BOSSES.hrag.id?0:Math.round(boss.maxHp*.25),boss.id);
  assert.equal(enemy.respawnCount,1);
 }
 for(const scene of Object.values(AREAS))for(const enemy of scene.enemies){const max=enemyContentHealth(enemy);assert.ok(max>0&&max<=100000&&Number.isInteger(max));}
 const lateBosses=CAMPAIGN_PHASES.map(p=>enemyContentHealth({kind:'captain',bossId:p.chapter===2?'BEAST_HRAG':`BOSS_R${p.chapter}`,level:p.recommendedBossLevel}));
 assert.equal(lateBosses[7],63025);assert.ok(lateBosses.every(hp=>hp<=100000));
 // The released chapters have sustained-fight budgets. Chapters 3–8 retain their planning curve.
 assert.ok(lateBosses[1]>lateBosses[0]);assert.ok(lateBosses.slice(2).every((hp,i,planned)=>i===0||hp>planned[i-1]));
 for(const battle of CAMPAIGN_BATTLES)for(const wave of battle.waves)for(const enemy of wave.enemies){const fighter=campaignFighter(enemy)!;assert.ok(fighter.maxHp>=enemyContentHealth(enemy));assert.equal(fighter.damage,1);}
 const base={kind:'raider' as const,level:11,templateId:'BEAST_SCREE_HOUND'};
 assert.equal(enemyContentHealth({...base,packId:'fixture'} as typeof base),enemyContentHealth(base));
 assert.equal(enemyDamageMultiplier({...base,packId:'fixture'} as typeof base),enemyDamageMultiplier(base));
 const custom=new GameSession(1,world);custom.enter(area('S02',[{id:'custom',kind:'raider',x:8,z:8,level:20,hp:123},{id:'dummy',kind:'raider',x:8,z:10,templateId:'BEAST_HOUND',level:40,hp:100000,trainingDummy:true},{id:'content-default',kind:'raider',x:12,z:12,level:11}]));
 assert.deepEqual(custom.state.enemies.filter(e=>e.id==='custom'||e.id==='dummy').map(e=>e.maxHp),[123,100000]);
 assert.equal(custom.state.enemies.find(e=>e.id==='content-default')!.maxHp,505);
});
