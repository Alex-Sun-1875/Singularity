import assert from 'node:assert/strict';
import test from 'node:test';
import {freshEnemyState,GameSession} from '../assets/scripts/core/GameSession';
import {Automation,type AutomationStep} from '../assets/scripts/automation/common/Automation';
import {bossCombatPhase,EnemyCombat,enemyActiveGeometry,enemyCompletedBossStep,enemyContains,enemyDamageMultiplier,enemyWeaponGrip,enemyProfile,validateEnemyCombat,validateEnemyProjectile,type EnemyResolvedGeometry} from '../assets/scripts/combat/common/EnemyCombat';
import {BOSS_SINGLE_BEAT_RECOVERY} from '../assets/scripts/combat/data/BossEncounterRules';
import {enemyDefense} from '../assets/scripts/combat/data/EnemyBalance';
import {AREAS} from '../assets/scripts/world/data/WorldData';
import {EARLY_CONTENT_PACKS} from '../assets/scripts/campaign/data/EarlyChapterContent';
import {awardXp,baseMaxHp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {activateCombatLoadout,COMBAT_LOADOUTS,prepareCombatLoadout} from '../assets/scripts/progression/common/CombatLoadouts';
import {mainStoryBoss,MAIN_STORY_BOSSES,MAIN_STORY_BOSS_TIMING} from '../assets/scripts/chapters/data/MainStoryBosses';
import {mainBossEquipment,mainBossEquipmentSource} from '../assets/scripts/equipment/common/BossLoot';
import {HRAG_ID,HRAG_MOVES} from '../assets/scripts/chapters/chapter-01/bosses/hrag/data/Hrag';
import {GARETH_CHARGE,GARETH_ID,GARETH_JAVELIN,GARETH_SABRE,GARETH_SHORT_CHARGE,GARETH_SPEAR} from '../assets/scripts/chapters/chapter-03/bosses/sunken-harbor-knight/data/Gareth';
import {MORDRAN_AXE,MORDRAN_CUTOFF,MORDRAN_CLEAVE,MORDRAN_RAGE,MORDRAN_SWEEP,MORDRAN_THROW} from '../assets/scripts/chapters/chapter-01/bosses/grey-captain/data/GreyCaptain';
import {NAILOS_HOOK,NAILOS_ID,NAILOS_STONE,NAILOS_WING} from '../assets/scripts/chapters/chapter-03/bosses/tide-gargoyle/data/Nailos';
import type {GameEvent,Point,WorldQuery} from '../assets/scripts/core/Contracts';

function preparePlayerLevel(game:GameSession,level:number){
 const {progression,player,combat}=game.state;
 awardXp(progression,'fixture',cumulativeXp(level));
 player.maxHp=baseMaxHp(progression);
 player.hp=player.maxHp;
 progression.ultimateGiftClaimed=level>=11;
 activateCombatLoadout(combat,progression);
}

function unlockStoryBoss(game:GameSession,area:string,id:string){
 const pack=EARLY_CONTENT_PACKS.find(pack=>pack.area===area&&pack.enemies.some(enemy=>enemy.bossId===id));
 for(const flag of pack?.requires??[])game.state.flags[flag]=true;
}

const bossCases = [
 ['S10','BOSS_R1',MORDRAN_CLEAVE,2,1.18,3.25,MORDRAN_SWEEP,2,.68,2.4],
 ['H08','BOSS_R2','bridge-quake',2,8.4,3.3,'shield-return',2,4.7*.88,2.2],
 ['H05','SIDE_C2_FORGE','furnace-overload',3,8.0,4.2,'forge-hammer-pair',2,4.8*.88,2.4],
 ['U1-09','SIDE_C2_ORDERS','command-chain',2,8.2,4.6,'three-blades',2,5.8*.88,2.4],
 ['H07','SIDE_C2_BRIDGE','barricade-counter',3,8.0,2.4,'shield-turn-sweep',2,5.4,5],
 ['H17','BEAST_RIDGEBREAKER','ridge-double',3,6.0,3.6,'ridge-skirmish',2,4.3,3.6],
 ['B10','BOSS_R3','retreating-flame',2,8.2,2.4,'double-fire-seal',2,5.8,7],
 ['F13','BOSS_R4','take-the-line',3,7.8,2.4,'double-slash',2,4.8*.88,2.4],
] as const;
const authoredBosses=Object.values(AREAS).flatMap(area=>area.enemies
 .filter(spawn=>spawn.bossId&&!spawn.respawnSeconds)
 .map(spawn=>[area.id,spawn.bossId!] as const));

test('Gareth’s first spear flies straight, hits once and has no damaging return',()=>{
 for(const defense of ['hit','sidestep','wall','out-of-range'] as const){
  let wall=false;
  const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,
   visible:(a:Point,b:Point)=>!wall||!((a.z<6&&b.z>=6)||(b.z<6&&a.z>=6))};
  const game=new GameSession(41,world),state=game.state;
  game.enter(AREAS.S10);
  const boss=freshEnemyState({id:'gareth-action-test',bossId:GARETH_ID,kind:'captain',x:0,z:0,level:10,hp:850});
  state.enemies=[boss];
  Object.assign(state.player,{x:0,z:10,shield:0});
  const events:GameEvent[]=[];
  const tick=()=>events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}));
  for(let i=0;i<100&&!boss.combat?.locked;i++)tick();
  assert.ok(boss.combat?.locked,defense);
  const heading=boss.targetAngle,hp=state.player.hp;
  if(defense==='sidestep')state.player.x=2;
  for(let i=0;i<90&&!state.projectiles.length;i++)tick();
  assert.equal(state.projectiles.length,1,defense);
  const spear=state.projectiles[0];
  assert.equal(spear.enemyMoveId,GARETH_JAVELIN);
  assert.equal(spear.speed,28);
  assert.equal(spear.angle,heading);
  assert.deepEqual(spear.origin,{x:0,z:GARETH_SPEAR.tipOffset});
  assert.deepEqual(spear.target,{x:0,z:10});
  assert.ok(!spear.returning&&spear.leg==='out');
  validateEnemyProjectile(spear,state.enemies);
  validateEnemyProjectile({...spear,speed:17},state.enemies);
  validateEnemyProjectile({...spear,speed:22},state.enemies);
  const currentDamage=enemyProfile(boss)!.attacks[GARETH_JAVELIN].steps[0].baseDamage;
  validateEnemyProjectile({...spear,damage:spear.damage*26/currentDamage},state.enemies);
  const legacyDamage=spear.damage*23/currentDamage*1.15/MAIN_STORY_BOSSES.gareth.damage;
  validateEnemyProjectile({...spear,damage:legacyDamage},state.enemies);
  assert.throws(()=>validateEnemyProjectile({...spear,damage:legacyDamage+.1},state.enemies));
  assert.throws(()=>validateEnemyProjectile({...spear,speed:23},state.enemies));
  if(defense==='wall')wall=true;
  if(defense==='out-of-range')state.player.z=GARETH_SPEAR.tipOffset+enemyProfile(boss)!.attacks[GARETH_JAVELIN].steps[0].projectile!.range+2;
  for(let i=0;i<150&&state.projectiles.includes(spear);i++)tick();
  assert.ok(!state.projectiles.includes(spear),defense);
  const travelled=Math.hypot(spear.x-spear.origin!.x,spear.z-spear.origin!.z);
  const range=enemyProfile(boss)!.attacks[GARETH_JAVELIN].steps[0].projectile!.range;
  assert.ok(travelled<=range+1e-9,defense);
  if(defense==='out-of-range')assert.ok(Math.abs(travelled-range)<1e-9,defense);
  const hits=events.filter(e=>e.type==='enemy_attack_hit'&&e.projectileId===spear.id);
  assert.equal(hits.length,defense==='hit'?1:0,defense);
  if(defense==='hit')assert.equal(hits[0].value,spear.damage*1.23*.64);
  assert.equal(state.player.hp<hp,defense==='hit',defense);
  assert.equal(events.filter(e=>e.type==='enemy_projectile'&&e.enemyId===boss.id&&e.stepIndex===0).length,1,defense);
 }
});

test('Gareth aims consecutive throws independently and ends the chain when the target leaves the throwing lane',()=>{
 const scenarios=[
  {health:.82,exit:'none',throws:2},{health:.47,exit:'none',throws:3},{health:.23,exit:'none',throws:4},
  {health:.23,exit:'close',throws:1},{health:.23,exit:'cover',throws:1},
  {health:.23,exit:'far',throws:1},
 ] as const;
 for(const scenario of scenarios){
  let wall=false;
  const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,
   visible:(a:Point,b:Point)=>!wall||!((a.z<6&&b.z>=6)||(b.z<6&&a.z>=6))};
  const game=new GameSession(41,world),state=game.state;
  game.enter(AREAS.S10);
  const boss=freshEnemyState({id:'gareth-javelin-chain-test',bossId:GARETH_ID,kind:'captain',x:0,z:0,level:10,hp:850});
  boss.hp=Math.round(boss.maxHp*scenario.health);
  state.enemies=[boss];
  Object.assign(state.player,{x:0,z:10,shield:0});
  const events:GameEvent[]=[],seen=new Set<string>(),angles:number[]=[];
  for(let i=0;i<420&&!events.some(e=>e.type==='enemy_attack_end'&&e.moveId===GARETH_JAVELIN);i++){
   events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}).map(event=>({...event,observedAt:state.time})));
   for(const spear of state.projectiles){
    if(spear.enemyMoveId!==GARETH_JAVELIN||seen.has(spear.id))continue;
    const index=angles.length;
    const lock=events.find(e=>e.type==='enemy_attack_lock'&&e.castId===spear.enemyCastId&&e.stepIndex===index);
    assert.ok(lock);
    assert.equal(spear.enemyStepIndex,index);
    assert.deepEqual(spear.target,lock.to);
    assert.equal(spear.speed,28);
    assert.equal(state.projectiles.filter(p=>p.enemyMoveId===GARETH_JAVELIN).length,1);
    validateEnemyProjectile(spear,state.enemies);
    seen.add(spear.id);
    angles.push(spear.angle);
    state.player.x=[2.4,-2.4,1.4,-1.4][index];
    if(scenario.exit==='close')state.player.z=3.4;
    if(scenario.exit==='cover')wall=true;
    if(scenario.exit==='far')state.player.z=14.6;
   }
  }
  const ended=events.filter(e=>e.type==='enemy_attack_end'&&e.moveId===GARETH_JAVELIN);
  assert.equal(ended.length,1,scenario.exit);
  const releases=events.filter(e=>e.type==='enemy_attack_release'&&e.moveId===GARETH_JAVELIN);
  assert.deepEqual(releases.map(e=>e.stepIndex),Array.from({length:scenario.throws},(_,i)=>i));
  assert.ok(releases.every(e=>e.castId===ended[0].castId));
  assert.equal(angles.length,scenario.throws);
  assert.equal(new Set(angles).size,scenario.throws);
  assert.equal(boss.combat?.cooldowns[GARETH_JAVELIN],.78);
  assert.ok(releases.slice(1).every((e,i)=>Number(e.observedAt)-Number(releases[i].observedAt)<.79));
 }
});

test('Gareth charges along the locked line, hits once at the horse chest and brakes at cover',()=>{
 for(const defense of ['hit','sidestep','wall'] as const){
  let wall=false;
  const world={
   move:(p:Point,d:Point)=>({x:p.x+d.x,z:wall&&p.z+d.z>2.8?p.z:p.z+d.z}),
   visible:()=>true,height:()=>0,
  };
  const game=new GameSession(41,world),state=game.state;
  game.enter(AREAS.S10);
  const boss=freshEnemyState({id:'gareth-charge-test',bossId:GARETH_ID,kind:'captain',x:0,z:0,level:10,hp:850});
  state.enemies=[boss];
  const target={x:1.2,z:6},length=Math.hypot(target.x,target.z);
  Object.assign(state.player,{...target,shield:0});
  game.advance(1/60,{x:0,z:0,aim:Math.PI});
  boss.combat!.queuedMoveId=GARETH_CHARGE;
  const hp=state.player.hp,events:GameEvent[]=[];
  const until=(type:string)=>{
   for(let i=0;i<150;i++){
    events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}));
    const event=events.find(e=>e.type===type&&e.moveId===GARETH_CHARGE);
    if(event)return event;
   }
   throw new Error(`${defense}: missing ${type}`);
  };
  const lock=until('enemy_attack_lock'),heading=boss.targetAngle;
  assert.equal(boss.z,0);
  assert.equal(state.player.hp,hp);
  if(defense==='sidestep')state.player.x+=2.1;
  const release=until('enemy_attack_release');
  assert.equal(release.angle,lock.angle);
  if(defense==='wall')wall=true;
  const end=until('enemy_attack_end');
  assert.equal(end.reason,wall?'collision':'complete');
  assert.equal(boss.phase,'recovery');
  assert.equal(enemyCompletedBossStep(boss.combat!)?.moveId,GARETH_CHARGE);
  assert.ok(Math.abs(boss.x-boss.z*.2)<.001,'no axis slide');
  assert.ok(Math.abs(Math.hypot(boss.x,boss.z)-(wall?2.8/Math.cos(heading):length-.95))<.01);
  const hits=events.filter(e=>e.type==='enemy_attack_hit'&&e.castId===release.castId);
  assert.equal(hits.length,defense==='hit'?1:0);
  assert.equal(state.player.hp<hp,defense==='hit');
  if(hits.length){
   const contact=hits[0].contact as Point,root=hits[0].from as Point;
   assert.equal(hits[0].contactRadius,.97);
   assert.ok(Math.abs(Math.hypot(contact.x-root.x,contact.z-root.z)-.64)<.06);
   assert.ok(Math.hypot(contact.x-target.x,contact.z-target.z)<=.97+.32);
  }
 }
});

test('Gareth can repeatedly charge at body contact and a sidestep breaks the follow-up',()=>{
 for(const evade of [false,true]){
  const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
  const game=new GameSession(41,world),state=game.state;
  game.enter(AREAS.S10);
  const boss=freshEnemyState({id:'gareth-short-charge-test',bossId:GARETH_ID,kind:'captain',x:0,z:0,level:10,hp:850});
  preparePlayerLevel(game,20);
  game.allocateAttribute('vitality',state.progression.unspentPoints);
  state.player.hp=state.player.maxHp;
  boss.hp=Math.round(boss.maxHp*.47);
  state.enemies=[boss];
  Object.assign(state.player,{x:0,z:1.38,shield:0});
  const events:GameEvent[]=[];
  const until=(predicate:(e:GameEvent)=>boolean)=>{
   for(let i=0;i<480;i++){
    events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}));
    const event=events.find(predicate);
    if(event)return event;
   }
   throw new Error('missing close charge event');
  };
  const lock=until(e=>e.type==='enemy_attack_lock'&&e.moveId===GARETH_SHORT_CHARGE&&e.stepIndex===0);
  if(evade)state.player.x=2.8;
  const end=until(e=>e.type==='enemy_attack_end'&&e.castId===lock.castId);
  const first=events.find(e=>e.type==='enemy_attack_release'&&e.castId===lock.castId&&e.stepIndex===0)!;
  assert.ok(Math.abs((first.from as Point).z+.52)<.01);
  assert.equal(end.reason,'complete');
  const onCast=(type:string)=>events.filter(e=>e.type===type&&e.castId===lock.castId).map(e=>e.stepIndex);
  assert.deepEqual(onCast('enemy_attack_release'),evade?[0]:[0,1]);
  assert.deepEqual(onCast('enemy_attack_hit'),evade?[]:[0,1]);
  if(!evade)until(e=>e.type==='enemy_attack_release'&&e.moveId===GARETH_SHORT_CHARGE&&e.castId!==lock.castId);
 }
});

test('Gareth’s returning sabre hits once per wave and a flank breaks the second cut',()=>{
 for(const defense of ['stand','flank'] as const){
  const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
  const game=new GameSession(41,world),state=game.state;
  game.enter(AREAS.S10);
  const boss=freshEnemyState({id:'gareth-sabre-test',bossId:GARETH_ID,kind:'captain',x:0,z:0,level:10,hp:850});
  state.enemies=[boss];
  Object.assign(state.player,{x:0,z:3.1,shield:0});
  const initialHp=state.player.hp,events:GameEvent[]=[];
  const until=(type:string)=>{
   for(let i=0;i<150;i++){
    events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}).map(event=>({...event,observedAt:state.time})));
    const event=events.find(e=>e.type===type&&e.moveId===GARETH_SABRE);
    if(event)return event;
   }
   throw new Error(`missing ${type} for ${defense}`);
  };
  const lock=until('enemy_attack_lock');
  if(defense==='flank')state.player.x=2.8;
  const release=until('enemy_attack_release'),g=(release.geometry as EnemyResolvedGeometry[])[0];
  const target=lock.to as Point;
  assert.ok(Math.abs(g.angle-Math.atan2(target.x-g.x,target.z-g.z))<1e-8);
  assert.equal(state.player.hp,initialHp);
  until('enemy_attack_end');
  const hits=events.filter(e=>e.type==='enemy_attack_hit'&&e.castId===lock.castId);
  const cuts=events.filter(e=>e.type==='enemy_attack_release'&&e.castId===lock.castId);
  assert.deepEqual(cuts.map(e=>e.stepIndex),defense==='stand'?[0,1]:[0]);
  assert.deepEqual(hits.map(e=>e.stepIndex),defense==='stand'?[0,1]:[]);
  if(cuts.length===2)assert.ok(Number(cuts[1].observedAt)-Number(cuts[0].observedAt)<=.50);
  assert.equal(state.player.hp<initialHp,defense==='stand');
  if(hits.length){
   const hit=hits[0].waveFront as EnemyResolvedGeometry;
   assert.ok(hit&&hit.radius>g.innerRadius&&hit.radius<g.radius);
   assert.ok(enemyContains(hit,target)&&!enemyContains({...hit,radius:hit.radius-.10},target));
  }
 }
});

function encounter(area:string,id:string,move:string,range:number,lowHealth=false,runSpeed=3.6){
 const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 const game=new GameSession(381,world);
 unlockStoryBoss(game,area,id);
 game.enter(AREAS[area]);
 const state=game.state,boss=state.enemies.find(e=>e.bossId===id)!;
 assert.ok(boss);
 state.enemies=[boss];
 boss.hp=Math.floor(boss.maxHp*(lowHealth?.24:.46));
 state.player.x=boss.x;state.player.z=boss.z-range;
 const events:GameEvent[]=[];
 let serial=0,blocked=false,canSee=(_a:Point,_b:Point)=>true;
 const profile=enemyProfile(boss)!;
 const executor=new EnemyCombat({
  state:()=>state,id:(prefix)=>`${prefix}:${++serial}`,visible:(a,b)=>canSee(a,b),path:()=>[],playerRunSpeed:()=>runSpeed,
  move:(p,d)=>{if(!blocked){p.x+=d.x;p.z+=d.z;}},
  emit:(type,text,extra)=>events.push({type,text,observedAt:state.time,openingOnly:boss.combat?.bossOpeningOnly===true,...extra}),hurt:()=>true,changed:()=>{},
 });
 boss.phase='recovery';boss.phaseTime=.04;
 executor.step(boss,.01);
 const combat=boss.combat!;
 combat.queuedMoveId=move||undefined;
 combat.halfTriggered=true;
 if(lowHealth&&profile.bossEncounter?.finalPhase)combat.finalTriggered=true;
 const previousPlayer={x:state.player.x,z:state.player.z};
 const advance=(dt=.01)=>{
  state.time+=dt;
  executor.observePlayerMovement(previousPlayer,dt);
  previousPlayer.x=state.player.x;previousPlayer.z=state.player.z;
  executor.advanceWaves();executor.step(boss,dt);executor.tick(dt);
 };
 const until=(predicate:()=>boolean,dt=.01)=>{
  for(let i=0;!predicate()&&i<1350;i++)advance(dt);
  assert.ok(predicate(),`${id} ${move} did not reach the expected combat state`);
 };
 return {state,boss,combat,profile,executor,events,advance,until,blockMovement:()=>{blocked=true;},
  setVisibility:(query:typeof canSee)=>{canSee=query;}};
}

test('each boss releases its signature and short combo and charges its own cooldown once at the end',()=>{
 for(const [area,id,signature,signatureSteps,signatureCd,signatureRange,short,shortSteps,shortCd,shortRange] of bossCases){
  for(const [move,count,cd,range] of [[signature,signatureSteps,signatureCd,signatureRange],[short,shortSteps,shortCd,shortRange]] as const){
   const game=encounter(area,id,move,range,move==='double-fire-seal');
   game.until(()=>game.events.some(event=>event.type==='enemy_attack_release'&&event.moveId===move));
   const cast=game.combat.castId;
   assert.equal(game.combat.cooldowns[move]??0,0);
   game.until(()=>game.events.some(event=>event.type==='enemy_attack_end'&&event.castId===cast));
   assert.equal(game.events.filter(event=>event.type==='enemy_attack_release'&&event.castId===cast).length,count,`${id} ${move}`);
   assert.equal(game.events.filter(event=>event.type==='enemy_attack_end'&&event.castId===cast).length,1);
   assert.equal(game.combat.cooldowns[move],cd);
   assert.equal(game.combat.bossGroupCooldowns?.signature??0,game.profile.attacks[move].bossSignature?game.profile.bossTactics?.signatureGap:0);
   assert.equal(game.combat.bossGroupCooldowns?.fireMark??0,move==='double-fire-seal'?4:0);
   if(move==='furnace-overload'){
    const releases=game.events.filter(event=>event.type==='enemy_attack_release'&&event.castId===cast);
    assert.deepEqual(releases.map(event=>(event.geometry as {radius:number}[])[0].radius),[4.8,5.2,5.6]);
    assert.ok(releases.every(event=>event.duration===.5));
    assert.ok(releases.slice(1).every((event,i)=>Math.abs(Number(event.observedAt)-Number(releases[i].observedAt)-.86)<.011));
   }
   game.advance();
   assert.ok(game.combat.cooldowns[move]<cd);
  }
 }
});

test('Hrag locks the downstroke before a single fire hit on the advancing sector',()=>{
 const move='hrag-turn';
 for(const final of [false,true]){
  const game=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,move,4.6,final);
  game.until(()=>game.events.some(event=>event.type==='enemy_attack_lock'&&event.moveId===move));
  const lock=game.events.find(event=>event.type==='enemy_attack_lock'&&event.moveId===move)!;
  const g=(lock.geometry as EnemyResolvedGeometry[])[0];
  const step=game.profile.attacks[move].steps[0];
  const at=(range:number,angle=0)=>({
   x:g.x+range*Math.sin(g.angle+angle),
   z:g.z+range*Math.cos(g.angle+angle),
  });
  assert.equal(g.radius,4.2);
  assert.equal(g.angleDegrees,150);
  assert.ok(Math.abs(Math.hypot(g.x-game.boss.x,g.z-game.boss.z)-.82)<.001);
  const frame=enemyActiveGeometry(g,step,.2);
  assert.ok(enemyContains(frame,at(1.8,Math.PI*70/180)));
  assert.ok(!enemyContains(frame,at(1.8,Math.PI*80/180)));
  assert.ok(!enemyContains(frame,at(1.8,Math.PI)));
  assert.ok(!enemyContains(frame,at(.45)));
  Object.assign(game.state.player,at(4.14,final?Math.PI*82/180:0));
  game.until(()=>game.events.some(event=>event.type==='enemy_attack_end'&&event.castId===lock.castId));
  const cast=game.events.filter(event=>event.castId===lock.castId);
  const began=cast.find(event=>event.type==='enemy_attack_begin')!;
  const release=cast.find(event=>event.type==='enemy_attack_release')!;
  assert.ok(Math.abs(Number(release.observedAt)-Number(began.observedAt)-.95)<.011);
  assert.ok(Math.abs(Number(release.observedAt)-Number(lock.observedAt)-.35)<.011);
  assert.deepEqual((release.geometry as EnemyResolvedGeometry[])[0],g);
  const hits=cast.filter(event=>event.type==='enemy_attack_hit');
  assert.equal(hits.length,final?0:1);
  if(!final){
   assert.equal(hits[0].element,'fire');
   assert.ok(Number(hits[0].observedAt)-Number(release.observedAt)>=.37);
  }
  assert.equal(game.boss.phaseTime,MAIN_STORY_BOSS_TIMING.minimumRecovery);
  assert.equal(game.combat.cooldowns[move],4.4);
 }
});

test('Hrag fireballs graze toward a moving player, but can be outrun sideways or stopped by cover',()=>{
 for(const defense of ['hold','strafe','shield','wall'] as const){
  let wallZ:number|undefined;
  const world={
   move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),
   visible:(a:Point,b:Point)=>wallZ===undefined||(a.z-wallZ)*(b.z-wallZ)>0,
   height:()=>0,
  };
  const game=new GameSession(381,world);
  game.enter(AREAS.S01);
  preparePlayerLevel(game,14);
  const state=game.state;
  unlockStoryBoss(game,MAIN_STORY_BOSSES.hrag.area,HRAG_ID);
  game.enter(AREAS[MAIN_STORY_BOSSES.hrag.area]);
  const boss=state.enemies.find(e=>e.bossId===HRAG_ID)!;
  state.enemies=[boss];
  state.combat.activeSlots=['WAR_03',null,null,null];
  const player=state.player;
  Object.assign(player,{x:boss.x,z:boss.z-9,hp:player.maxHp});
  const events:GameEvent[]=[];
  const tick=(x=0)=>events.push(...game.advance(.02,{x,z:0}));
  for(let n=0;n<150&&!state.projectiles.length;n++)tick();
  const projectile=state.projectiles.find(q=>q.enemyMoveId===HRAG_MOVES.fireball)!;
  assert.ok(projectile,defense);
  const launch=events.find(e=>e.type==='enemy_projectile'&&e.projectileId===projectile.id)!;
  const from=launch.from as Point;
  assert.ok(Math.abs(Math.hypot(from.x-boss.x,from.z-boss.z)-1.28)<.001);
  assert.equal(launch.element,'fire');
  const begin=events.find(e=>e.type==='enemy_attack_begin'&&e.castId===launch.castId)!;
  assert.deepEqual(begin.from,{x:boss.x,z:boss.z});
  validateEnemyProjectile(projectile,state.enemies);
  if(defense==='shield')events.push(...game.castSkill('WAR_03'));
  if(defense==='wall')wallZ=projectile.z-2;
  const hp=player.hp,angle=projectile.angle;let shieldBeforeContact=player.shield;
  for(let n=0;n<55&&state.projectiles.includes(projectile);n++){shieldBeforeContact=player.shield;tick(defense==='strafe'?1:0);}
  if(defense==='strafe')assert.ok(Math.abs(projectile.angle-angle)>.06);
  assert.ok(!state.projectiles.includes(projectile));
  const hits=events.filter(e=>e.type==='hurt'&&e.action===projectile.id);
  if(defense==='wall'||defense==='strafe'){
   assert.equal(hits.length,0);
   assert.equal(player.hp,hp);
  }else{
   assert.equal(hits.length,1,defense);
   if(defense==='shield'){
    assert.ok(events.some(e=>e.type==='skill_status'&&e.skillId==='WAR_03'&&e.status==='shield'));
    assert.ok(Number(hits[0].absorbed)>0);
    assert.equal(hits[0].hpLost,hp-player.hp);
    assert.ok(Math.abs(player.shield+Number(hits[0].absorbed)-shieldBeforeContact)<1e-6);
   }else assert.ok(player.hp<hp);
  }
 }
});

test('Hrag uses two bites in each phase and commits the follow-up to the original heading',()=>{
 for(const phase of [0,1,2])for(const sideDegrees of [35,55]){
  const fight=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.bite,2.03,phase===2);
  const {boss,combat,state,events}=fight;
  boss.hp=Math.floor(boss.maxHp*[.82,.46,.22][phase]);
  combat.halfTriggered=phase>0;
  combat.bossPendingPhase=undefined;
  fight.until(()=>events.some(e=>e.moveId===HRAG_MOVES.bite&&e.type==='enemy_attack_release'));
  const first=events.find(e=>e.moveId===HRAG_MOVES.bite&&e.type==='enemy_attack_release')!;
  const heading=(first.geometry as EnemyResolvedGeometry[])[0].angle;
  const side=heading+sideDegrees*Math.PI/180;
  Object.assign(state.player,{x:boss.x+Math.sin(side)*2.05,z:boss.z+Math.cos(side)*2.05});
  fight.until(()=>events.some(e=>e.castId===first.castId&&e.type==='enemy_attack_end'));
  const cast=events.filter(e=>e.castId===first.castId);
  const releases=cast.filter(e=>e.type==='enemy_attack_release');
  assert.deepEqual(releases.map(e=>e.stepIndex),sideDegrees===35?[0,1]:[0]);
  for(const release of releases.slice(1))assert.equal((release.geometry as EnemyResolvedGeometry[])[0].angle,heading);
  assert.ok(!cast.some(e=>e.type==='enemy_attack_hit'&&Number(e.stepIndex)>0));
 }
});

test('Hrag uses bites and sweeps on the same clock at body contact and can hit with both',()=>{
 const fight=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.bite,1.15,true);
 const {state,boss,events,profile}=fight;
 for(let i=0;i<1200;i++){
  state.player.x=boss.x;state.player.z=boss.z-1.15;
  fight.advance();
 }
 const starts=events.filter(e=>e.type==='enemy_attack_begin'&&e.stepIndex===0);
 const interval=profile.bossTactics!.startIntervals![2];
 assert.ok(starts.length>=Math.floor(12/interval));
 for(const [i,opening] of starts.entries()){
  if(!i)continue;
  const previous=starts[i-1];
  const end=events.find(e=>e.type==='enemy_attack_end'&&e.castId===previous.castId)!;
  const readyAt=Math.max(Number(previous.observedAt)+interval,Number(end.observedAt)+Number(end.duration));
  assert.ok(Number(opening.observedAt)<=readyAt+.32,'body contact should not stall after recovery');
  assert.ok(Number(opening.observedAt)-Number(end.observedAt)>=Number(end.duration)-.011);
 }
 for(const move of [HRAG_MOVES.bite,HRAG_MOVES.turn]){
  assert.ok(events.some(e=>e.type==='enemy_attack_hit'&&e.moveId===move),move);
 }
 assert.ok(starts.every(e=>e.moveId!==HRAG_MOVES.claw),'the forward claw step needs room');
});

test('Hrag finishes both wider claw waves within half a second and a sidestep cuts the combo',()=>{
 for(const defense of ['none','extended','sidestep','wall'] as const){
  const dt=defense==='extended'?.02:.01;
  const fight=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.claw,defense==='extended'?4.2:2.95);
  const {boss,state,events,combat,profile}=fight;
  const player={x:state.player.x,z:state.player.z};
  const claws=profile.attacks[HRAG_MOVES.claw].steps;
  assert.deepEqual(claws.map(claw=>claw.bossFlatPose),['claw_right','claw_left']);
  assert.ok(claws.every(claw=>!claw.selfMove&&claw.geometry[0].kind==='fan'));
  fight.until(()=>events.some(e=>e.type==='enemy_attack_begin'&&e.moveId===HRAG_MOVES.claw),dt);
  if(defense==='wall')fight.blockMovement();
  fight.until(()=>events.some(e=>e.type==='enemy_attack_lock'&&e.moveId===HRAG_MOVES.claw),dt);
  const begin=events.find(e=>e.type==='enemy_attack_begin'&&e.moveId===HRAG_MOVES.claw)!;
  const origin=begin.from as Point;
  const travel=Math.hypot(boss.x-origin.x,boss.z-origin.z);
  assert.ok(Math.abs(travel-(defense==='wall'?0:.54))<.02,`${defense}: ${travel} m`);
  const [sector]=combat.geometry;
  const opening=enemyActiveGeometry(sector,claws[0],0);
  const full=enemyActiveGeometry(sector,claws[0],claws[0].active);
  assert.ok(opening.radius<full.innerRadius);
  assert.equal(full.angleDegrees,120);
  assert.ok(Math.abs(full.radius+Math.hypot(sector.x-combat.origin.x,sector.z-combat.origin.z)-4.35)<.001);
  assert.ok(Math.abs(full.radius-full.innerRadius-.94)<.001);
  assert.ok(Math.hypot(sector.x-combat.origin.x,sector.z-combat.origin.z)+opening.radius>1.5);
  assert.ok(!enemyContains(opening,player));
  const cast=combat.castId,heading=boss.targetAngle;
  if(defense==='sidestep'){
   state.player.x=boss.x+Math.cos(heading)*2.9;
   state.player.z=boss.z-Math.sin(heading)*2.9;
  }
  fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.castId===cast),dt);
  const beats=events.filter(e=>e.castId===cast);
  const releases=beats.filter(e=>e.type==='enemy_attack_release'),hits=beats.filter(e=>e.type==='enemy_attack_hit');
  const completed=defense==='none'||defense==='extended';
  assert.deepEqual(releases.map(e=>e.stepIndex),completed?[0,1]:defense==='wall'?[]:[0]);
  assert.deepEqual(hits.map(e=>e.stepIndex),completed?[0,1]:[]);
  if(completed){
   assert.ok(Number(beats.at(-1)?.observedAt)-Number(releases[0].observedAt)<=.5);
   assert.ok(Number(releases[1].observedAt)-Number(releases[0].observedAt)<=.34);
   for(let i=0;i<hits.length;i++){
    const elapsed=Number(hits[i].observedAt)-Number(releases[i].observedAt);
    const [sector]=(releases[i].geometry as EnemyResolvedGeometry[]);
    const completeFront=enemyActiveGeometry(sector,claws[i],claws[i].active);
    const front=hits[i].waveFront as EnemyResolvedGeometry;
    assert.equal(sector.angleDegrees,120);
    assert.ok(Math.abs(completeFront.radius+Math.hypot(sector.x-boss.x,sector.z-boss.z)-[4.35,3.95][i])<.001);
    assert.ok(Math.abs(completeFront.radius-completeFront.innerRadius-[.94,.84][i])<.001);
    assert.ok(elapsed>0&&elapsed<=claws[i].active+dt);
    assert.ok(Math.abs(front.radius-enemyActiveGeometry(sector,claws[i],elapsed).radius)<.001);
    assert.ok(enemyContains(front,player));
   }
   if(defense==='extended')assert.ok(Math.hypot(player.x-boss.x,player.z-boss.z)>3.37);
   assert.ok(Math.abs(Math.hypot(boss.x-origin.x,boss.z-origin.z)-.54)<.02);
   assert.deepEqual({x:state.player.x,z:state.player.z},player);
  }else assert.equal(boss.targetAngle,heading);
  if(defense==='wall')assert.equal(beats.at(-1)?.reason,'routeBlocked');
 }
});

test('Hrag waves reach farther after the claw pose ends and dissipate at the first blocker or expiry',()=>{
 for(const response of ['right','left','cover','outside','death','reset'] as const){
  const fight=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.claw,2.95);
  const {boss,state,events,executor}=fight;
  const index=response==='left'?1:0;
  const release=()=>events.find(e=>e.type==='enemy_attack_release'&&e.moveId===HRAG_MOVES.claw&&e.stepIndex===index);
  fight.until(()=>!!release());
  const action=release()!,origin=action.from as Point,angle=Number(action.angle);
  const step=fight.profile.attacks[HRAG_MOVES.claw].steps[index];
  const wave=executor.waves.find(w=>w.castId===action.castId&&w.stepIndex===index)!;
  const outer=index===0?8.70:7.90,near=index===0?4.35:3.95,expectedDuration=index===0?.58:.54;
  const along=(metres:number)=>({x:origin.x+Math.sin(angle)*metres,z:origin.z+Math.cos(angle)*metres});
  const offset=Math.hypot(wave.geometry.x-origin.x,wave.geometry.z-origin.z);
  assert.ok(Math.abs(wave.geometry.radius+offset-outer)<1e-8);
  assert.equal(wave.duration,expectedDuration);
  Object.assign(state.player,along(response==='outside'?outer+.55:outer-.10));
  if(response==='cover'){
   const forward=(p:Point)=>(p.x-origin.x)*Math.sin(angle)+(p.z-origin.z)*Math.cos(angle);
   fight.setVisibility((a,b)=>!(forward(a)<5&&forward(b)>5));
  }
  if(response==='death'||response==='reset'){
   if(response==='death')boss.hp=0;else executor.reset();
   fight.advance();
   assert.ok(!executor.waves.some(w=>w.castId===action.castId),response);
   assert.ok(!events.some(e=>e.type==='enemy_attack_hit'&&e.castId===action.castId),response);
   continue;
  }
  fight.until(()=>wave.elapsed+1e-8>=step.active);
  assert.ok(Math.abs(wave.front.radius+offset-near)<1e-8);
  fight.until(()=>wave.elapsed===wave.duration);
  assert.ok(Math.abs(wave.front.radius+offset-outer)<1e-8);
  fight.advance();
  assert.ok(!executor.waves.some(w=>w.castId===action.castId&&w.stepIndex===index));
  const hits=events.filter(e=>e.type==='enemy_attack_hit'&&e.castId===action.castId&&e.stepIndex===index);
  assert.equal(hits.length,response==='right'||response==='left'?1:0,response);
  for(const hit of hits){
   assert.ok(Number(hit.observedAt)-Number(action.observedAt)>step.active);
   assert.equal((hit.waveFront as EnemyResolvedGeometry).angleDegrees,120);
   assert.ok(enemyContains(hit.waveFront as EnemyResolvedGeometry,state.player));
  }
 }
});

test('Hrag can turn a landing into two sweeps, follow a retreat with another pounce, or break the chain',()=>{
 for(const response of ['close','retreat','flank','wall'] as const){
  const fight=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.hunt,6.25);
  const {boss,state,events,combat}=fight;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_release'&&e.moveId===HRAG_MOVES.hunt));
  const cast=combat.castId,angle=boss.targetAngle,start={x:boss.x,z:boss.z},heading={x:Math.sin(angle),z:Math.cos(angle)};
  if(response==='retreat')Object.assign(state.player,{x:start.x+heading.x*9.35,z:start.z+heading.z*9.35});
  if(response==='flank')Object.assign(state.player,{x:start.x+heading.x*3+heading.z*4.5,z:start.z+heading.z*3-heading.x*4.5});
  if(response==='wall')fight.blockMovement();
  fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.castId===cast));
  const beats=events.filter(e=>e.castId===cast), releases=beats.filter(e=>e.type==='enemy_attack_release');
  assert.deepEqual(releases.map(e=>e.stepIndex),response==='close'?[0,2,3]:response==='retreat'?[0,1]:[0],response);
  assert.equal(beats.filter(e=>e.type==='enemy_attack_end').length,1,response);
  assert.ok(combat.cooldowns[HRAG_MOVES.hunt]>0,response);
  if(response==='close'){
   assert.ok(Number(releases[2].observedAt)-Number(releases[1].observedAt)<=.34);
   assert.ok(Number(beats.at(-1)?.observedAt)-Number(releases[1].observedAt)<=.5);
   assert.deepEqual(beats.filter(e=>e.type==='enemy_attack_hit').map(e=>e.stepIndex),[0,2,3]);
   assert.ok(Math.abs(Math.hypot(boss.x-state.player.x,boss.z-state.player.z)-1.60)<.03);
   assert.ok(beats.filter(e=>e.type==='enemy_attack_hit').slice(1).every(e=>e.waveFront));
  }
  if(response==='wall')assert.equal(beats.at(-1)?.reason,'collision');
 }
});

test('Hrag can land both claws without bypassing a roll, shield or unrelated hit protection',()=>{
 for(const mode of ['open','pounce','shield','roll','prior-hit'] as const){
  let stop:Point|undefined;
  const world={move:(p:Point,d:Point)=>p===stop?{x:p.x,z:p.z}:{x:p.x+d.x,z:p.z+d.z},visible:()=>true,height:()=>0};
  const game=new GameSession(2,world),state=game.state;
  unlockStoryBoss(game,MAIN_STORY_BOSSES.hrag.area,HRAG_ID);
  game.enter(AREAS[MAIN_STORY_BOSSES.hrag.area]);
  const boss=state.enemies.find(e=>e.bossId===HRAG_ID)!;
  const player=state.player;
  const move=mode==='pounce'?HRAG_MOVES.hunt:HRAG_MOVES.claw;
  const first=mode==='pounce'?2:0,last=first+1;
  state.enemies=[boss];
  Object.assign(player,{x:boss.x,z:boss.z-(mode==='pounce'?6.25:4.2),hp:6000,maxHp:6000,shield:mode==='shield'?200:0});
  if(mode==='shield')state.combat.buffs.shieldUntil=4;
  boss.hp=Math.round(boss.maxHp*.46);
  boss.phase='recovery';boss.phaseTime=.13;
  game.advance(.02,{x:0,z:0});
  boss.combat!.halfTriggered=true;boss.combat!.queuedMoveId=move;
  boss.phase='approach';boss.phaseTime=0;
  const events:GameEvent[]=[];
  let dash=false;
  for(let frame=0;frame<150;frame++){
   const update=game.advance(1/30,{x:0,z:0,dash});
   events.push(...update);dash=false;
   const release=update.find(e=>e.type==='enemy_attack_release'&&e.moveId===move);
   if(mode==='roll'&&release?.stepIndex===last){stop=player;dash=true;}
   if(mode==='prior-hit'&&release?.stepIndex===first){
    state.projectiles.push({id:'test-arrow',kind:'arrow',owner:'enemy',weapon:'',x:player.x,z:player.z-.10,
     angle:0,speed:4,remaining:2,damage:7,accuracy:100,hits:[],leg:'out',returning:false,charged:false,pierce:1,age:0});
   }
   if(update.some(e=>e.type==='enemy_attack_end'&&e.moveId===move))break;
  }
  const releases=events.filter(e=>e.type==='enemy_attack_release'&&e.moveId===move);
  assert.deepEqual(releases.slice(-2).map(e=>e.stepIndex),[first,last],mode);
  const cast=releases.at(-1)!.castId;
  const early=events.find(e=>e.type==='hurt'&&e.action===`${cast}:${first}`);
  const late=events.find(e=>e.type==='hurt'&&e.action===`${cast}:${last}`);
  if(mode==='prior-hit'){
   assert.ok(events.some(e=>e.type==='hurt'&&e.action==='test-arrow'));
   assert.equal(early,undefined);
   assert.equal(late,undefined);
  }else if(mode==='roll'){
   assert.ok(Number(early?.hpLost)>0);
   assert.equal(late,undefined);
   assert.ok(events.some(e=>e.type==='evade'&&e.action===`${cast}:${last}`));
  }else if(mode==='shield'){
   assert.ok(Number(early?.absorbed)>0&&Number(late?.absorbed)>0);
   assert.equal(player.hp,player.maxHp);
  }else{
   assert.ok(Number(early?.hpLost)>0&&Number(late?.hpLost)>0,mode);
  }
 }
});

test('starter gear can damage through both story boss phase thresholds and finish the kill',()=>{
 const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 for(const story of Object.values(MAIN_STORY_BOSSES)){
  const arena=AREAS[story.area],spawn=arena.enemies.find(enemy=>enemy.id===story.spawn)!;
  const game=new GameSession(410,world),s=game.state;
  game.enter({...AREAS.S01,enemies:[],objects:[],spawn:{x:0,z:0}});
  preparePlayerLevel(game,story.level);
  assert.equal(s.equipment.weapon,'W01');
  unlockStoryBoss(game,story.area,story.id);
  game.enter({...arena,enemies:[{...spawn,x:0,z:1.7}]},{x:0,z:0});
  const boss=s.enemies.find(enemy=>enemy.id===story.spawn)!;
  for(const fraction of [.5,.25,0]){
   const threshold=Math.floor(boss.maxHp*fraction);
   boss.hp=threshold+3;boss.phase='recovery';boss.phaseTime=3;
   for(let i=0;i<70;i++)game.advance(.02,{x:0,z:0,attack:true,aim:0});
   if(fraction>0)assert.ok(boss.hp<threshold,story.id+' '+fraction);
   else assert.equal(boss.hp,0,story.id);
  }
  assert.equal(s.receipts[`kill:${story.area}:${story.spawn}`],true,story.id);
  assert.equal(s.flags[`boss_defeated:${story.id}`],true,story.id);
  const fixedReward=Object.keys(s.receipts).filter(key=>key.startsWith(`boss:fixed:${story.chapter}:`)&&!key.endsWith(':meta'));
  const expected=story.final?mainBossEquipment(story.chapter,game.bossLoot.view().style):[];
  assert.deepEqual(fixedReward,expected.map(reward=>mainBossEquipmentSource(story.chapter,reward.group)),story.id);
 }
});

test('backing away ends a short combo, while a flank chooses the roadblock backstep',()=>{
 const captain=encounter('S10','BOSS_R1',MORDRAN_SWEEP,2.1);
 captain.until(()=>captain.events.some(event=>event.type==='enemy_attack_release'));
 captain.state.player.x=captain.boss.x+5;
 captain.until(()=>!captain.combat.moveId);
 assert.equal(captain.events.filter(event=>event.type==='enemy_attack_release').length,1);
 assert.equal(captain.combat.cooldowns[MORDRAN_SWEEP],.68);

 const bridge=encounter('H07','SIDE_C2_BRIDGE','barricade-counter',2.1);
 bridge.until(()=>bridge.events.some(event=>event.type==='enemy_attack_release'&&event.stepIndex===1));
 const before=bridge.boss.z;
 bridge.state.player.z=before+3;
 bridge.until(()=>!bridge.combat.moveId);
 assert.deepEqual(bridge.events.filter(event=>event.type==='enemy_attack_release').map(event=>event.stepIndex),[0,1,3]);
 assert.ok(bridge.boss.z>=before+1.09);
});

test('Mordran sweeps inside the first axe and only adds the second beat with both held',()=>{
 for(const armed of [true,false]){
  const fight=encounter('S10','BOSS_R1',MORDRAN_SWEEP,2.3);
  if(!armed)fight.state.projectiles.push({
   id:'in-flight-axe',kind:'flame',x:fight.boss.x+4,z:fight.boss.z-4,angle:0,speed:23,remaining:12,
   damage:0,owner:'enemy',weapon:'spell',hits:[],leg:'out',returning:false,charged:false,pierce:1,age:0,
   enemyId:fight.boss.id,enemyWeaponHand:'left',
  });
  fight.until(()=>fight.boss.phase==='windup'&&fight.combat.locked);
  const cast=fight.combat.castId,[fan]=fight.combat.geometry;
  assert.deepEqual([fan.kind,fan.radius,fan.angleDegrees],['fan',2.64,116]);
  assert.ok(enemyContains(fan,fight.state.player));
  fight.until(()=>fight.events.some(e=>e.castId===cast&&e.type==='enemy_attack_end'));
  assert.deepEqual(fight.events.filter(e=>e.castId===cast&&e.type==='enemy_attack_hit').map(e=>e.stepIndex),armed?[0,1]:[0]);
 }
});

test('Mordran steps aside before locking a shoulder line, and a wall stops the follow-up',()=>{
 for(const defense of ['hold','sidestep','wall'] as const){
  const fight=encounter('S10','BOSS_R1',MORDRAN_CUTOFF,5.7);
  const {boss,combat,state,events}=fight;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_release'&&e.moveId===MORDRAN_CUTOFF));
  const cast=combat.castId,start={x:boss.x,z:boss.z},angle=boss.targetAngle;
  const origin=events.find(e=>e.type==='enemy_attack_begin'&&e.castId===cast)!.from as Point;
  assert.ok(Math.hypot(start.x-origin.x,start.z-origin.z)>1.04,defense);
  if(defense==='sidestep')state.player.x+=4.2;
  if(defense==='wall')fight.blockMovement();
  fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.castId===cast));
  const releases=events.filter(e=>e.type==='enemy_attack_release'&&e.castId===cast);
  assert.deepEqual(releases.map(e=>e.stepIndex),defense==='hold'?[0,1,2]:[0],defense);
  assert.equal(releases[0].angle,angle);
  if(defense==='wall'){
   assert.equal(events.find(e=>e.type==='enemy_attack_end'&&e.castId===cast)?.reason,'collision');
   assert.equal(boss.z,start.z);
  }
  if(defense==='hold'){
   assert.deepEqual(events.filter(e=>e.type==='enemy_attack_hit'&&e.castId===cast).map(e=>e.stepIndex),[0,1,2]);
   const sweeps=releases.slice(1).map(e=>(e.geometry as EnemyResolvedGeometry[])[0]);
   assert.deepEqual(sweeps.map(g=>[g.kind,g.radius]),[['fan',3.48],['fan',3.82]]);
  }
 }
});

test('Mordran’s broad wave reaches beyond the axe while cover blocks it',()=>{
 for(const defense of ['stand','retreat','cover'] as const){
  const fight=encounter('S10','BOSS_R1',MORDRAN_CLEAVE,3.25);
  const {state,events,executor}=fight;
  const released=()=>events.find(e=>e.type==='enemy_attack_release'&&e.moveId===MORDRAN_CLEAVE);
  fight.until(()=>!!released());
  const first=released()!,wave=executor.waves.find(w=>w.castId===first.castId)!;
  const front=wave.geometry;
  assert.equal(front.radius,6.50);
  assert.equal(wave.duration,.52);
  if(defense!=='stand'){
   state.player.x=front.x+Math.sin(front.angle)*6.1;
   state.player.z=front.z+Math.cos(front.angle)*6.1;
   if(defense==='cover')fight.setVisibility(()=>false);
  }
  fight.until(()=>wave.elapsed>=wave.duration&&events.some(e=>e.type==='enemy_attack_end'&&e.castId===first.castId));
  const cast=events.filter(e=>e.castId===first.castId);
  const releases=cast.filter(e=>e.type==='enemy_attack_release');
  assert.deepEqual(releases.map(e=>e.stepIndex),defense==='stand'?[0,1]:[0]);
  if(defense==='stand'){
   assert.ok(Number(releases[1].observedAt)-Number(first.observedAt)<=.50);
   assert.ok(executor.waves.some(w=>w.castId===first.castId&&w.stepIndex===1&&w.geometry.radius===7.1));
  }
  const hit=cast.find(e=>e.type==='enemy_attack_hit'&&e.stepIndex===0);
  assert.equal(!!hit,defense!=='cover');
  if(defense==='retreat')assert.ok(Number(hit?.observedAt)-Number(first.observedAt)>.21);
 }
});

test('Mordran axes return to the corresponding hand as soon as flight ends',()=>{
 for(const defense of ['hit','sidestep','wall','double'] as const){
  let wallZ=Infinity;
  const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z<wallZ?Math.min(wallZ-.05,p.z+d.z):Math.max(wallZ+.05,p.z+d.z)}),height:()=>0,
   visible:(a:Point,b:Point)=>Math.max(a.z,b.z)<wallZ||Math.min(a.z,b.z)>=wallZ};
  const game=new GameSession(62,world),state=game.state;
  game.enter(AREAS.S01);
  preparePlayerLevel(game,10);
  game.enter(AREAS.S10);
  const boss=freshEnemyState({id:'mordran-axe-test',bossId:'BOSS_R1',kind:'captain',x:0,z:0,level:10,hp:850});
  boss.hp=Math.floor(boss.maxHp*(defense==='double'?.22:.46));
  state.enemies=[boss];Object.assign(state.player,{x:0,z:defense==='double'?11.1:9,shield:0,hp:2000,maxHp:2000});
  const events:GameEvent[]=[];
  const tick=()=>events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}));
  const until=(predicate:()=>boolean)=>{for(let n=0;n<400&&!predicate();n++)tick();
   assert.ok(predicate(),[defense,boss.phase,boss.combat?.queuedMoveId,events.filter(e=>e.type.startsWith('enemy_')).map(e=>[e.type,e.moveId,e.reason])].map(String).join(' '));};
  until(()=>state.projectiles.some(q=>q.enemyWeaponHand==='left'));
  const axe=state.projectiles.find(q=>q.enemyWeaponHand==='left')!,angle=axe.angle,hp=state.player.hp;
  assert.equal(enemyWeaponGrip(boss,state.projectiles),'right');
  assert.equal(axe.speed,MORDRAN_AXE.speed);
  assert.ok(axe.origin&&axe.target&&axe.origin.x<boss.x);
  validateEnemyProjectile(axe,state.enemies);
  assert.throws(()=>validateEnemyProjectile({...axe,enemyWeaponHand:'right'},state.enemies));
  if(defense==='sidestep')state.player.x=2.5;
  if(defense==='wall')wallZ=axe.z+2.1;
  until(()=>events.some(e=>e.type==='enemy_weapon_return'&&e.projectileId===axe.id));
  assert.equal(axe.angle,angle);
  const returned=events.find(e=>e.type==='enemy_weapon_return'&&e.projectileId===axe.id)!;
  assert.equal(returned.hand,'left');
  assert.ok(['left','both'].includes(enemyWeaponGrip(boss,state.projectiles)));
  assert.ok(Math.hypot(returned.at!.x-axe.origin!.x,returned.at!.z-axe.origin!.z)<=MORDRAN_AXE.range+.01);
  assert.equal(events.filter(e=>e.type==='enemy_attack_hit'&&e.projectileId===axe.id).length,
   defense==='hit'||defense==='double'?1:0,defense);
  assert.equal(state.player.hp<hp,defense==='hit'||defense==='double');
  if(defense==='wall')assert.ok(returned.at!.z<wallZ&&returned.at!.z>wallZ-.025);
  if(defense==='double'){
   until(()=>state.projectiles.some(q=>q.enemyWeaponHand==='right'));
   const right=state.projectiles.find(q=>q.enemyWeaponHand==='right')!;
   assert.equal(enemyWeaponGrip(boss,state.projectiles),'left');
   until(()=>events.some(e=>e.type==='enemy_weapon_return'&&e.hand==='right'&&e.projectileId===right.id));
   assert.equal(enemyWeaponGrip(boss,state.projectiles),'both');
   assert.ok(events.some(e=>e.type==='enemy_attack_release'&&e.moveId===MORDRAN_RAGE));
  }
  validateEnemyCombat(boss,state.time);
 }
});

test('a boss starts tracking a flank during recovery while the punish window and cooldown keep running',()=>{
 const fight=encounter('H08','BOSS_R2','bridge-quake',3.3);
 fight.until(()=>fight.events.some(event=>event.type==='enemy_attack_end'&&event.moveId==='bridge-quake'));
 const {boss,state,combat}=fight,from={x:boss.x,z:boss.z,angle:boss.angle};
 Object.assign(state.player,{x:from.x+5,z:from.z});
 for(let i=0;i<19;i++)fight.advance();
 assert.equal(boss.phase,'recovery');
 assert.equal(boss.x,from.x);
 assert.equal(boss.angle,from.angle);
 for(let i=0;i<23;i++)fight.advance();
 assert.equal(boss.phase,'recovery');
 assert.ok(boss.x>from.x+.1);
 assert.ok(Math.sin(boss.angle)>.6);
 assert.ok(combat.cooldowns['bridge-quake']<8.1);
 assert.equal(fight.events.filter(event=>event.type==='enemy_attack_begin').length,2);
});

test('a blocked charge starts movement cooldown and a broken chain starts signature cooldown',()=>{
 const warden=encounter('H08','BOSS_R2','bridge-quake',3);
 warden.until(()=>warden.events.some(event=>event.type==='enemy_attack_release'));
 warden.blockMovement();warden.advance();
 assert.equal(warden.boss.phase,'stagger');
 assert.equal(warden.combat.cooldowns['bridge-quake'],8.4);
 assert.equal(warden.combat.bossGroupCooldowns?.movement,3);
 assert.equal(warden.combat.bossGroupCooldowns?.signature,4.4);
 warden.combat.queuedMoveId='shield-rush';
 for(let i=0;i<280;i++)warden.advance();
 assert.ok(!warden.events.some(event=>event.type==='enemy_attack_begin'&&event.moveId==='shield-rush'));

 const chain=encounter('U1-09','SIDE_C2_ORDERS','command-chain',3);
 chain.until(()=>chain.executor.anchors().length>0);
 chain.executor.damageAnchor(chain.executor.anchors()[0].id,100,'test');
 assert.equal(chain.boss.phaseTime,1.25);
 chain.advance();
 assert.equal(chain.combat.cooldowns['command-chain'],8.2);
 assert.equal(chain.combat.bossGroupCooldowns?.signature,4.8);
 assert.equal(chain.events.filter(event=>event.type==='enemy_attack_release').length,0);

 const crown=encounter('F13','BOSS_R4','take-the-line',2.3);
 crown.blockMovement();
 crown.until(()=>crown.events.some(event=>event.type==='enemy_attack_end'&&event.reason==='unavailable'));
 assert.equal(crown.combat.cooldowns['take-the-line'],1);
 assert.equal(crown.combat.bossGroupCooldowns?.signature,undefined);
 assert.equal(crown.events.filter(event=>event.type==='enemy_attack_begin').length,0);
});

test('restoring an interrupted combo preserves its group cooldown and safely accepts older step indices',()=>{
 const crown=encounter('F13','BOSS_R4','take-the-line',2.4);
 crown.until(()=>crown.events.some(event=>event.type==='enemy_attack_release'&&event.stepIndex===1));
 const restored=JSON.parse(JSON.stringify(crown.boss)) as typeof crown.boss;
 validateEnemyCombat(restored,crown.state.time);
 EnemyCombat.restore(restored);
 assert.equal(restored.phase,'recovery');
 assert.equal(restored.combat?.cooldowns['take-the-line'],7.8);
 assert.equal(restored.combat?.bossGroupCooldowns?.movement,3);
 assert.equal(restored.combat?.bossGroupCooldowns?.signature,4);

 const warden=encounter('H08','BOSS_R2','bridge-quake',3);
 warden.until(()=>warden.events.some(event=>event.type==='enemy_attack_release'));
 const legacy=JSON.parse(JSON.stringify(warden.boss)) as typeof warden.boss;
 legacy.combat!.stepIndex=2;
 delete legacy.combat!.consecutiveMoves;
 delete legacy.combat!.bossReleasedGroups;
 delete legacy.combat!.bossGroupCooldowns;
 validateEnemyCombat(legacy,warden.state.time);
 EnemyCombat.restore(legacy);
 assert.equal(legacy.combat?.moveId,'');
 assert.equal(legacy.phase,'recovery');
});

test('crossing both boss thresholds preserves the current attack and its cooldown',()=>{
 const fight=encounter('H08','BOSS_R2','shield-return',2.08);
 const {boss,combat,events}=fight;
 boss.hp=boss.maxHp;
 combat.halfTriggered=false;
 combat.bossPendingPhase=undefined;
 fight.until(()=>events.some(event=>event.type==='enemy_attack_release'));
 const originalCast=combat.castId;
 boss.hp=Math.floor(boss.maxHp*.21);
 fight.until(()=>events.some(event=>event.type==='enemy_attack_end'&&event.castId===originalCast));
 const begin=events.filter(e=>e.type==='enemy_attack_begin'&&e.castId===originalCast);
 assert.deepEqual(begin.map(e=>e.duration),[.44]);
 assert.equal(combat.cooldowns['shield-return'],4.7);
 assert.equal(combat.finalTriggered,undefined);
 assert.equal(events.some(e=>e.status==='halfHealth'||e.status==='finalPhase'),false);
 const firstRelease=events.find(e=>e.type==='enemy_attack_release'&&e.castId===originalCast)!;
 const firstHit=events.find(e=>e.type==='enemy_attack_hit'&&e.castId===originalCast)!;
 assert.equal(firstHit.observedAt,firstRelease.observedAt);
 fight.until(()=>combat.finalTriggered===true);
 assert.equal(events.filter(e=>e.status==='finalPhase').length,1);
 assert.equal(events.filter(e=>e.status==='halfHealth').length,0);
 assert.ok(combat.cooldowns['shield-return']>0);
});

test('the Bridge Warden uses five moves and accepts retired casts and projectiles from saves',()=>{
 const fight=encounter('H08','BOSS_R2','bridge-arc-crossfire',7);
 const {boss,combat,profile,state,events}=fight;
 const active=['bridge-arc-crossfire','bridge-quake','last-stand','shield-return','shield-rush'];
 assert.deepEqual(Object.values(profile.attacks).filter(attack=>!attack.saveOnly).map(attack=>attack.id).sort(),active);
 fight.until(()=>state.projectiles.length>0);
 const previous={...state.projectiles[0],enemyMoveId:'split-volley',speed:14,enemyRadius:.25,
  damage:11*enemyDamageMultiplier(boss)};
 assert.doesNotThrow(()=>validateEnemyProjectile(previous,state.enemies));
 assert.doesNotThrow(()=>validateEnemyProjectile({...previous,speed:8,remaining:8},state.enemies));

 Object.assign(combat,{moveId:'split-volley',lastMoveId:'split-volley',queuedMoveId:'final-combo'});
 combat.cooldowns['shield-volley']=2;
 validateEnemyCombat(boss,state.time);
 EnemyCombat.restore(boss);
 assert.equal(boss.phase,'recovery');
 assert.equal(combat.moveId,'');
 assert.equal(combat.queuedMoveId,undefined);
 validateEnemyCombat(boss,state.time);

 combat.queuedMoveId='final-combo';
 events.length=0;
 fight.until(()=>events.some(event=>event.type==='enemy_attack_begin'));
 assert.ok(active.includes(String(events.find(event=>event.type==='enemy_attack_begin')?.moveId)));
});

test('each authored boss has exactly five selectable moves across rotations, phase openers and ranged attacks',()=>{
 for(const [area,id] of authoredBosses){
  const {profile}=encounter(area,id,'',2.15);
  const tactics=profile.bossTactics!,boss=profile.bossEncounter;
  const configured=new Set([
   ...profile.cycle,...(boss?.secondPhaseCycle??tactics.secondPhaseCycle??[]),
   ...(boss?.finalPhase?.cycle??tactics.finalPhaseCycle??[]),
   ...Object.values(profile.halfHealth?.followUpAfter??{}),
  ]);
  for(const opener of [profile.halfHealth?.queuedAttackId,boss?.finalPhase?.opener,tactics.rangedAttackId,tactics.rangedPressureId]){
   if(opener)configured.add(opener);
  }
  const selectable=Object.values(profile.attacks).filter(move=>!move.saveOnly).map(move=>move.id);
  assert.equal(configured.size,5,id);
  assert.deepEqual(new Set(selectable),configured,id);
 }
});

test('every authored boss advances through both health thresholds and keeps its stage after healing',()=>{
 for(const [area,id] of authoredBosses){
  const fight=encounter(area,id,'',2.15),{boss,combat,events}=fight;
  boss.hp=boss.maxHp;combat.halfTriggered=false;delete combat.finalTriggered;delete combat.bossPendingPhase;
  assert.equal(bossCombatPhase(boss),0,id);
  boss.hp=Math.floor(boss.maxHp*.5);
  fight.until(()=>bossCombatPhase(boss)===1);
  boss.hp=Math.floor(boss.maxHp*.25);
  fight.until(()=>bossCombatPhase(boss)===2);
  boss.hp=boss.maxHp;
  for(let i=0;i<4;i++)fight.advance();
  assert.equal(bossCombatPhase(boss),2,id);
  assert.deepEqual(events.filter(e=>e.status==='halfHealth'||e.status==='finalPhase').map(e=>e.status),['halfHealth','finalPhase'],id);
  assert.doesNotThrow(()=>validateEnemyCombat(boss,fight.state.time),id);
 }
});

test('bosses leave time to counter after close combos and keep final-phase pressure bounded',()=>{
 for(const [area,id] of authoredBosses){
  const beats=[];
  const story=mainStoryBoss(id)!==undefined;
  for(const phase of [0,1,2] as const){
   const fight=encounter(area,id,'',2.03);
   const {boss,combat,state,events,profile}=fight;
   boss.hp=Math.floor(boss.maxHp*[.8,.44,.2][phase]);
   boss.phase='idle';
   boss.phaseTime=.34;
   combat.halfTriggered=phase>=1;
   combat.finalTriggered=phase===2?true:undefined;
   combat.bossPendingPhase=undefined;
   for(let i=0;i<3000;i++){
    state.player.x=boss.x;
    state.player.z=boss.z-2.03;
    fight.advance();
   }
   const releases=events.filter(e=>{
    if(e.type!=='enemy_attack_release')return false;
    const step=profile.attacks[String(e.moveId)].steps[Number(e.stepIndex)];
    return step.baseDamage>0||(step.zone?.tickBaseDamage??0)>0;
   });
   beats.push(releases.length);
   if(id===HRAG_ID){
    const moves=new Set(releases.map(e=>e.moveId));
    assert.deepEqual(moves,new Set([HRAG_MOVES.bite,HRAG_MOVES.claw,HRAG_MOVES.turn]));
   }
   const closeCombos=id===HRAG_ID?[HRAG_MOVES.bite,HRAG_MOVES.claw]:id==='BOSS_R1'?[MORDRAN_SWEEP]:
    id===GARETH_ID?[GARETH_SABRE,GARETH_SHORT_CHARGE]:id===NAILOS_ID?[NAILOS_WING]:undefined;
   if(!closeCombos&&phase!==2)continue;
   const comboEnds=events.filter(e=>e.type==='enemy_attack_end'&&e.reason==='complete'&&
    (closeCombos?.some(move=>move===e.moveId)??(profile.attacks[String(e.moveId)]?.bossCadence==='combo')));
   assert.ok(comboEnds.length>=5,id);
   for(const end of comboEnds){
    const attack=profile.attacks[String(end.moveId)];
    const fullRecovery=closeCombos?attack.bossRecoveryByPhase![phase]:1.02;
    const authoredRecovery=end.openingOnly?(attack.bossOpeningRecovery??BOSS_SINGLE_BEAT_RECOVERY):fullRecovery;
    const punishWindow=story?Math.max(authoredRecovery,MAIN_STORY_BOSS_TIMING.minimumRecovery):authoredRecovery;
    assert.ok(fullRecovery>=.94,id);
    assert.equal(end.duration,punishWindow);
    const tells=events.filter(e=>e.castId===end.castId&&e.type==='enemy_attack_begin');
    if(end.openingOnly)assert.deepEqual(tells.map(tell=>tell.stepIndex),[0],id);
    if(id===HRAG_ID){
     assert.ok(Number(tells[0].duration)>=.55,id);
    }else{
     if(tells.length>=2)assert.ok(Number(tells[1].duration)>=(closeCombos?.includes(String(end.moveId))?.23:.36),id);
     if(tells.length>=3)assert.ok(Number(tells[2].duration)>=(id==='BOSS_R1'?.36:.46),id);
    }
    const next=events.find(e=>e.type==='enemy_attack_begin'&&e.stepIndex===0&&Number(e.observedAt)>Number(end.observedAt));
    if(next)assert.ok(Number(next.observedAt)-Number(end.observedAt)>=punishWindow-.001,id);
   }
   if(phase===2&&['BOSS_R1','BOSS_R2','SIDE_C2_FORGE','SIDE_C2_BRIDGE','BOSS_R4','ELITE_06'].includes(id)){
    assert.ok(comboEnds.some(end=>releases.filter(e=>e.castId===end.castId).length===3),id);
   }
  }
  assert.ok(beats.every(count=>count>=10&&count<=31)&&beats[2]>=(story?15:20),`${id}: ${beats.join(' → ')}`);
 }
});

test('story bosses hold their landing and facing for at least 1.2 seconds when the player flanks after a cast',()=>{
 for(const story of Object.values(MAIN_STORY_BOSSES)){
  const fight=encounter(story.area,story.id,'',2.03);
  const {boss,state,events}=fight;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.reason==='complete'));
  const {x,z,angle}=boss;
  Object.assign(state.player,{x:x+Math.sin(angle+2)*2,z:z+Math.cos(angle+2)*2});
  for(let i=0;i<72;i++)fight.advance(1/60);
  assert.equal(boss.phase,'recovery',story.id);
  assert.deepEqual({x:boss.x,z:boss.z,angle:boss.angle},{x,z,angle},story.id);
 }
});

test('quest automation makes one evade decision per boss attack beat',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 const story=MAIN_STORY_BOSSES.mordran;
 const spawn=AREAS[story.area].enemies.find(e=>e.id===story.spawn)!;
 const geometry:EnemyResolvedGeometry={kind:'circle',origin:'caster',x:0,z:-1,angle:0,radius:1.4,innerRadius:0,
  angleDegrees:360,gapAngle:0,gapDirection:0,width:0,length:0};
 let reactions=0;
 for(let seed=1;seed<=64;seed++){
  const game=new GameSession(seed,world),s=game.state;
  const boss=freshEnemyState({...spawn,x:0,z:-1});
  s.enemies=[boss];Object.assign(s.player,{x:0,z:0});
  boss.phase='windup';boss.phaseTime=.3;
  boss.combat={moveId:MORDRAN_SWEEP,castId:'enemyCast:1',stepIndex:0,stepElapsed:0,origin:{x:0,z:-1},target:{x:0,z:0},
   locked:true,geometry:[geometry],hitSteps:[],cooldowns:{},halfTriggered:false};
  const makePilot=(mode:'quest'|'idle'|'manual')=>{
   const pilot=new Automation();pilot.setMode(mode);
   return pilot as unknown as {evade(game:GameSession,query:WorldQuery):AutomationStep|null};
  };
  const quest=makePilot('quest');
  const reacts=!!quest.evade(game,world);
  if(reacts)reactions++;
  for(const time of [.2,.5,1]){s.time=time;assert.equal(!!quest.evade(game,world),reacts);}
  assert.ok(makePilot('idle').evade(game,world));
  assert.ok(makePilot('manual').evade(game,world));
 }
 assert.ok(reactions>=24&&reactions<=40,`${reactions}/64 boss beats prompted an evade`);
});

test('a ranged single beat leaves the full combo cooldown running',()=>{
 const fight=encounter('H05','SIDE_C2_FORGE','slag-spill',11.2,true);
 const {events,combat,state}=fight;
 const move='slag-spill';
 fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.moveId===move));
 const full=events.find(e=>e.type==='enemy_attack_end'&&e.moveId===move)!;
 assert.equal(events.filter(e=>e.type==='enemy_attack_release'&&e.castId===full.castId).length,3);
 const readyAt=state.time+combat.cooldowns[move];
 fight.until(()=>combat.bossOpeningOnly===true&&combat.moveId===move);
 const shortCast=combat.castId;
 assert.ok(combat.cooldowns[move]>0);
 fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.castId===shortCast));
 const single=events.filter(e=>e.castId===shortCast);
 assert.deepEqual(single.filter(e=>e.type==='enemy_attack_release').map(e=>e.stepIndex),[0]);
 assert.equal(single.at(-1)?.duration,BOSS_SINGLE_BEAT_RECOVERY);
 assert.ok(state.time<readyAt&&Math.abs(state.time+combat.cooldowns[move]-readyAt)<.011);
 fight.until(()=>combat.moveId===move&&!combat.bossOpeningOnly&&combat.castId!==shortCast, .02);
 assert.ok(state.time>=readyAt);
});

test('moving out of biting range carries the same next opening time into the ranged rotation',()=>{
 const [close,ranged]=[1.5,9.2].map(range=>{
  const fight=encounter(MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.bite,1.5);
  const {state,boss,events,combat}=fight;
  const biteEnd=()=>events.find(e=>e.type==='enemy_attack_end'&&e.moveId===HRAG_MOVES.bite);
  fight.until(()=>!!biteEnd());
  const biteCast=biteEnd()!.castId;
  const due=combat.bossNextStartAt;
  const recoveryEnd=state.time+boss.phaseTime;
  const next=()=>events.find(e=>e.type==='enemy_attack_begin'&&e.stepIndex===0&&e.castId!==biteCast);
  assert.notEqual(due,undefined);
  state.player.z=boss.z-range;
  fight.advance();
  assert.equal(combat.bossNextStartAt,due);
  assert.ok(!next());
  fight.until(()=>!!next());
  const opening=next()!;
  assert.ok(Number(opening.observedAt)>=recoveryEnd-.011);
  return opening;
 });
 assert.ok(ranged.moveId===HRAG_MOVES.fireball||ranged.moveId===HRAG_MOVES.hunt);
 assert.equal(ranged.observedAt,close.observedAt);
});

test('story bosses cap opening cadence at 24 per minute at both distances and the forge keeps its own cadence',()=>{
 const arenas:[string,string][]=Object.values(MAIN_STORY_BOSSES).map(story=>[story.area,story.id]);
 arenas.push(['H05','SIDE_C2_FORGE']);
 const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 for(const [areaId,id] of arenas)for(const [phase,fraction] of [.82,.46,.22].entries()){
  const area=AREAS[areaId],spawn=area.enemies.find(e=>e.bossId===id)!;
  const story=id!=='SIDE_C2_FORGE';
  const counts=[2,7].map(range=>{
   const game=new GameSession(381,world),s=game.state;
   unlockStoryBoss(game,areaId,id);
   // Isolate continuous in-range combat from walls and the arena's return trigger.
   game.enter({...area,width:10000,depth:10000,enemies:[spawn]},{x:spawn.x,z:spawn.z-range});
   const boss=s.enemies.find(e=>e.id===spawn.id)!;
   s.enemies=[boss];delete boss.bossHome;
   boss.hp=Math.floor(boss.maxHp*fraction);s.player.hp=s.player.maxHp=20000;
   const profile=enemyProfile(boss)!,casts=new Set<unknown>();
   const starts=[0,0,0];
   let lastStart=-Infinity;
   for(let tick=0;tick<(story?2700:900);tick++){
    s.player.x=boss.x;s.player.z=boss.z-range;
    for(const event of game.advance(1/30,{x:0,z:0})){
     if(event.type!=='enemy_attack_begin'||event.stepIndex!==0||event.enemyId!==boss.id)continue;
     if(story)assert.ok(s.time-lastStart>=2.5-1e-6,id);
     lastStart=s.time;
     starts[Math.floor(tick/900)]++;
     const move=profile.attacks[String(event.moveId)];
     if(move.steps.some(step=>step.baseDamage>0||(step.zone?.tickBaseDamage??0)>0))casts.add(event.castId);
    }
   }
   if(story){
    assert.equal(profile.bossTactics!.startIntervals![phase],2.5);
    assert.ok(starts.every(count=>count>=6&&count<=12),`${id} phase ${phase+1}, ${range} m: ${starts}`);
    return starts[0];
   }
   const interval=profile.bossTactics!.startIntervals![phase];
   assert.ok(Math.abs(casts.size-30/interval)<=1.5,`${id} phase ${phase+1}, ${range} m: ${casts.size} casts`);
   return casts.size;
  });
  if(!story)assert.ok(Math.abs(counts[0]-counts[1])<=1,`${id} phase ${phase+1}: ${counts.join(' / ')}`);
 }
});

test('story rematches share the first life health and opening cadence cap in every phase',()=>{
 const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 for(const story of Object.values(MAIN_STORY_BOSSES)){
  const area=AREAS[story.area],spawn=area.enemies.find(e=>e.bossId===story.id)!;
  const rematchSpawn={...spawn,respawnCount:1},first=freshEnemyState(spawn),retry=freshEnemyState(rematchSpawn);
  assert.equal(first.maxHp,story.maxHp,story.id);
  assert.equal(retry.maxHp,story.maxHp,story.id);
  const firstDefense=enemyDefense(first),rematchDefense=enemyDefense(retry);
  assert.equal(rematchDefense.arcane,firstDefense.arcane,story.id);
  assert.notDeepEqual(rematchDefense,firstDefense,story.id);
  const swordArmor=story.id===NAILOS_ID?48:story.id===HRAG_ID?50:rematchDefense.armor;
  assert.deepEqual(enemyDefense(first,true),firstDefense,story.id);
  assert.deepEqual(enemyDefense(retry,true),{...rematchDefense,armor:swordArmor},story.id);
  for(const phase of [0,1,2] as const)for(const range of [2,7])for(const hz of [30,60,120]){
   const game=new GameSession(381,world),s=game.state;
   unlockStoryBoss(game,story.area,story.id);
   game.enter({...area,width:10000,depth:10000,enemies:[rematchSpawn]},{x:spawn.x,z:spawn.z-range});
   const boss=s.enemies.find(e=>e.id===spawn.id)!;
   assert.equal(boss.maxHp,retry.maxHp,story.id);
   s.enemies=[boss];delete boss.bossHome;
   boss.hp=Math.floor(boss.maxHp*[.82,.46,.22][phase]);
   s.player.hp=s.player.maxHp=20000;
   const ticksPerWindow=30*hz;
   const starts=[0,0,0];
   let lastStart=-Infinity;
   for(let tick=0;tick<starts.length*ticksPerWindow;tick++){
    s.player.x=boss.x;s.player.z=boss.z-range;
    for(const event of game.advance(1/hz,{x:0,z:0})){
     if(event.type!=='enemy_attack_begin'||event.stepIndex!==0||event.enemyId!==boss.id)continue;
     assert.ok(s.time-lastStart>=2.5-1e-6,story.id);
     lastStart=s.time;
     starts[Math.floor(tick/ticksPerWindow)]++;
    }
   }
   assert.equal(bossCombatPhase(boss),phase);
   assert.equal(enemyProfile(boss)!.bossTactics!.startIntervals![phase],2.5);
   assert.ok(starts.every(count=>count>=6&&count<=12),`${story.id} phase ${phase+1}, ${range} m, ${hz} Hz: ${starts}`);
  }
 }
});

test('every authored boss answers a distant player with a telegraphed ranged attack in each phase',()=>{
 for(const [area,id] of authoredBosses)for(const phase of [0,1,2]){
  const fight=encounter(area,id,'',11.2);
  const {boss,combat,profile,events,state}=fight;
  boss.hp=Math.floor(boss.maxHp*[.82,.46,.2][phase]);
  combat.halfTriggered=phase>=1;
  combat.finalTriggered=phase===2?true:undefined;
  combat.bossPendingPhase=undefined;
  const rangedId=id==='BOSS_R1'?profile.bossTactics?.rangedPressureId:profile.bossTactics?.rangedAttackId;
  assert.ok(rangedId,id);
  fight.until(()=>events.some(e=>e.type==='enemy_attack_lock'&&e.moveId===rangedId));
  const tell=events.find(e=>e.type==='enemy_attack_begin'&&e.moveId===rangedId)!;
  assert.ok(Number(tell.duration)>=(id===GARETH_ID?.74:.76),id);
  const firedAngle=boss.targetAngle;
  state.player.x+=2;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_release'&&e.moveId===rangedId));
  assert.equal(boss.targetAngle,firedAngle,id);
  const shot=profile.attacks[rangedId].steps[0].projectile;
  if(shot){
   const projectiles=state.projectiles.filter(q=>q.enemyCastId===combat.castId);
   assert.equal(projectiles.length,shot.count,id);
   const projectile=projectiles[Math.floor(shot.count/2)];
   assert.ok(projectile.speed>=13.5,id);
   const launchAngle=projectile.enemyWeaponHand?Math.atan2(projectile.target!.x-projectile.origin!.x,projectile.target!.z-projectile.origin!.z):firedAngle;
   assert.ok(Math.abs(Math.atan2(Math.sin(projectile.angle-launchAngle),Math.cos(projectile.angle-launchAngle)))<1e-6,id);
   validateEnemyProjectile(projectile,state.enemies);
   if(typeof shot.previousSpeed==='number'){
    const previousSpeed=shot.previousSpeed;
    validateEnemyProjectile({...projectile,speed:previousSpeed,remaining:8},state.enemies);
    assert.throws(()=>validateEnemyProjectile({...projectile,speed:previousSpeed+1},state.enemies));
   }
  }
 }
});

test('a hit boss closes the gap from outside its ranged reach before committing',()=>{
 const fight=encounter('H08','BOSS_R2','',17);
 const {boss,state,profile,events}=fight;
 state.combat.buffs[`aggro:${boss.id}`]=state.time+10;
 const startDistance=Math.hypot(boss.x-state.player.x,boss.z-state.player.z);
 fight.until(()=>events.some(e=>e.type==='enemy_attack_begin'&&e.moveId==='bridge-arc-crossfire'));
 const begin=events.find(e=>e.type==='enemy_attack_begin'&&e.moveId==='bridge-arc-crossfire')!;
 const distance=Math.hypot(boss.x-state.player.x,boss.z-state.player.z);
 assert.ok(distance<=profile.attacks['bridge-arc-crossfire'].maxRange);
 assert.ok((startDistance-distance)/Number(begin.observedAt)>3.2);
});

test('the four story bosses select a pursuit move against a player running straight out',()=>{
 for(const [area,id,move] of [[MAIN_STORY_BOSSES.hrag.area,HRAG_ID,HRAG_MOVES.hunt],['S10','BOSS_R1',MORDRAN_CUTOFF],
  ['H18',GARETH_ID,GARETH_CHARGE],[MAIN_STORY_BOSSES.nailos.area,NAILOS_ID,'nailos-hook']] as const){
  const fight=encounter(area,id,'',6.25);
  for(let i=0;i<105&&!fight.events.some(event=>event.type==='enemy_attack_begin');i++){
   fight.state.player.z-=.035;
   fight.advance();
  }
  assert.equal(fight.events.find(event=>event.type==='enemy_attack_begin')?.moveId,move,id);
 }
});

test('all four story bosses release a telegraphed attack before a sprinting bow user reaches the arena boundary',()=>{
 const world={move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 for(const story of Object.values(MAIN_STORY_BOSSES))for(const fraction of [.82,.46,.22])for(const range of [7.3,9.2]){
  const game=new GameSession(381,world),state=game.state,area=AREAS[story.area];
  unlockStoryBoss(game,story.area,story.id);
  state.equipment.weapon=COMBAT_LOADOUTS.BOW.weapon;
  prepareCombatLoadout(state.combat,state.equipment.weapon,state.progression,'BOW');
  const spawn=area.enemies.find(e=>e.id===story.spawn)!;
  game.enter({...area,enemies:[spawn]},{x:spawn.x,z:spawn.z-range});
  const boss=state.enemies.find(e=>e.id===spawn.id)!;
  state.enemies=[boss];boss.hp=Math.round(boss.maxHp*fraction);
  boss.angle=boss.targetAngle=Math.PI;
  game.setMovementSpeed(5);
  const initialHp=state.player.hp;
  const events:GameEvent[]=[];
  for(let i=0;i<160&&Math.hypot(state.player.x-spawn.x,state.player.z-spawn.z)<19.5&&state.player.hp===initialHp;i++){
   // Mix short and long simulation substeps as a variable mobile frame rate does.
   events.push(...game.advance(i%2?1/30:1/55,{x:0,z:-1}));
  }
  const release=events.find(e=>e.type==='enemy_attack_release'&&e.enemyId===boss.id);
  assert.ok(release,`${story.id} at ${range} m and ${fraction} HP`);
  assert.ok(events.some(e=>e.type==='enemy_attack_lock'&&e.castId===release.castId));
 }
});

test('Gareth and Nailos continue a failed close conversion with a freshly aimed ranged beat',()=>{
 for(const [area,id,move] of [['H18',GARETH_ID,GARETH_CHARGE],[MAIN_STORY_BOSSES.nailos.area,NAILOS_ID,NAILOS_HOOK]] as const){
  const fight=encounter(area,id,move,6.4);
  const {boss,combat,events,state}=fight;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_release'&&e.moveId===move));
  const cast=combat.castId;
  const begin=events.find(e=>e.type==='enemy_attack_begin'&&e.castId===cast)!;
  for(let i=0;i<200&&!events.some(e=>e.type==='enemy_attack_lock'&&e.castId===cast&&e.stepIndex===2);i++){
   state.player.x=boss.x+2;
   state.player.z=boss.z-7;
   fight.advance();
  }
  const lock=events.find(e=>e.type==='enemy_attack_lock'&&e.castId===cast&&e.stepIndex===2);
  assert.ok(lock,id);
  assert.notEqual(lock.angle,begin.angle,id);
  fight.until(()=>events.some(e=>e.type==='enemy_attack_release'&&e.castId===cast&&e.stepIndex===2));
  const waves=events.filter(e=>e.type==='enemy_attack_release'&&e.castId===cast);
  assert.deepEqual(waves.map(e=>e.stepIndex),[0,2],id);
  assert.deepEqual(waves[1].geometry,lock.geometry,id);
  if(id===GARETH_ID)assert.ok(state.projectiles.some(q=>q.enemyCastId===cast&&q.enemyStepIndex===2),id);
 }
});

test('distant boss rotations add locked, independently telegraphed pressure beats',()=>{
 for(const [area,id] of authoredBosses)for(const phase of [0,1,2]){
  const fight=encounter(area,id,'',11.2);
  const {boss,combat,profile,events,state}=fight;
  boss.hp=Math.floor(boss.maxHp*[.82,.46,.2][phase]);
  combat.halfTriggered=phase>=1;
  combat.finalTriggered=phase===2?true:undefined;
  combat.bossPendingPhase=undefined;
  if(id==='BOSS_R1'||id===GARETH_ID||id===NAILOS_ID){
   const moveId=id==='BOSS_R1'?MORDRAN_THROW:id===GARETH_ID?GARETH_JAVELIN:NAILOS_STONE;
   fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.moveId===moveId));
   const end=events.find(e=>e.type==='enemy_attack_end'&&e.moveId===moveId)!;
   const cast=events.filter(e=>e.castId===end.castId);
   const releases=cast.filter(e=>e.type==='enemy_attack_release');
   const expected=id===GARETH_ID?phase+2:id===NAILOS_ID&&phase===2?3:2;
   assert.equal(releases.length,expected,id);
   if(id===NAILOS_ID){
    const hits=cast.filter(e=>e.type==='enemy_attack_hit');
    const expectedDamage=profile.attacks[moveId].steps.slice(0,expected).map((step,index)=>
     step.baseDamage*enemyDamageMultiplier(boss)*1.76*(index===0?.54:.14));
    assert.deepEqual(hits.map(e=>e.value),expectedDamage);
   }
   for(const release of releases){
    const lock=cast.find(e=>e.type==='enemy_attack_lock'&&e.stepIndex===release.stepIndex);
    assert.ok(lock,id);
    assert.deepEqual(release.geometry,lock.geometry,id);
   }
   continue;
  }
  const pressureId=profile.bossTactics?.rangedPressureId;
  assert.ok(pressureId,id);
  const completed=()=>events.find(e=>e.type==='enemy_attack_end'&&e.moveId===pressureId&&!e.openingOnly);
  fight.until(()=>{
   state.player.x=boss.x;state.player.z=boss.z-11.2;
   return !!completed();
  });
  const full=completed()!;
  const opening=events.find(e=>e.type==='enemy_attack_begin'&&e.stepIndex===0);
  assert.equal(opening?.moveId,profile.bossTactics?.rangedAttackId,id);
  const cast=events.filter(e=>e.castId===full.castId);
  const releases=cast.filter(e=>e.type==='enemy_attack_release');
  assert.equal(releases.length,id===HRAG_ID?[2,4,5][phase]:phase+1,id);
  assert.equal(new Set(releases.map(e=>e.castId)).size,1,id);
  for(const release of releases){
   const lock=cast.find(e=>e.type==='enemy_attack_lock'&&e.stepIndex===release.stepIndex);
   const lockedFor=Number(release.observedAt)-Number(lock?.observedAt);
   const minLock=id===HRAG_ID?[.40,.18,.186,.155,.155][Number(release.stepIndex)]-.011:.75;
   assert.ok(lockedFor>=minLock,id);
   assert.deepEqual(release.geometry,lock?.geometry,id);
  }
  assert.equal(cast.at(-1)?.duration,id===HRAG_ID?MAIN_STORY_BOSS_TIMING.minimumRecovery:1.08,id);
  assert.equal(combat.cooldowns[pressureId],id===HRAG_ID?.7:4.5,id);
  for(const projectile of state.projectiles)validateEnemyProjectile(projectile,state.enemies);
  validateEnemyCombat(boss,state.time);
 }
});

test('a late ranged intercept leads a sprint and can be dodged by reversing after lock',()=>{
 for(const reverse of [false,true]){
  const move='bridge-arc-crossfire',speed=5.3;
  const fight=encounter('H08','BOSS_R2',move,8,true,5);
  const {state,boss,combat,events}=fight;
  fight.until(()=>combat.moveId===move&&combat.stepIndex===2&&boss.phase==='windup');
  fight.until(()=>{
   if(combat.locked)return true;
   state.player.x+=speed*.01;
   return false;
  });
  assert.ok(combat.target.x-state.player.x>4.7);
  const target={...combat.target};
  for(let i=0;i<120;i++){
   state.player.x+=(reverse?-1:1)*speed*.01;
   fight.advance();
  }
  assert.deepEqual(combat.target,target);
  assert.equal(events.some(e=>e.type==='enemy_attack_hit'&&e.moveId===move&&e.stepIndex===2),!reverse);
 }
});
