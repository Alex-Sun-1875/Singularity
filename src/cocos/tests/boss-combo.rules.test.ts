import assert from 'node:assert/strict';
import test from 'node:test';
import {freshEnemyState,GameSession} from '../assets/scripts/core/GameSession';
import {bossCombatPhase,EnemyCombat,enemyActiveGeometry,enemyCompletedBossStep,enemyContains,enemyDamageMultiplier,enemyWeaponGrip,enemyProfile,validateEnemyCombat,validateEnemyProjectile,type EnemyResolvedGeometry} from '../assets/scripts/combat/common/EnemyCombat';
import {AREAS} from '../assets/scripts/world/data/WorldData';
import {EARLY_CONTENT_PACKS} from '../assets/scripts/campaign/data/EarlyChapterContent';
import {awardXp,baseMaxHp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {activateCombatLoadout} from '../assets/scripts/progression/common/CombatLoadouts';
import {HRAG_ID,HRAG_MOVES,HRAG_TRAIL_OPEN} from '../assets/scripts/chapters/chapter-01/bosses/hrag/data/Hrag';
import {GARETH_CHARGE,GARETH_ID,GARETH_JAVELIN,GARETH_SABRE,GARETH_SHORT_CHARGE,GARETH_SPEAR} from '../assets/scripts/chapters/chapter-03/bosses/sunken-harbor-knight/data/Gareth';
import {MORDRAN_AXE,MORDRAN_CUTOFF,MORDRAN_CLEAVE,MORDRAN_RAGE,MORDRAN_SWEEP,MORDRAN_THROW} from '../assets/scripts/chapters/chapter-01/bosses/grey-captain/data/GreyCaptain';
import {NAILOS_ID,NAILOS_STONE} from '../assets/scripts/chapters/chapter-03/bosses/tide-gargoyle/data/Nailos';
import type {GameEvent,Point} from '../assets/scripts/core/Contracts';

function preparePlayerLevel(game:GameSession,level:number){
 const {progression,player,combat}=game.state;
 awardXp(progression,'fixture',cumulativeXp(level));
 player.maxHp=baseMaxHp(progression);
 player.hp=player.maxHp;
 progression.ultimateGiftClaimed=level>=11;
 activateCombatLoadout(combat,progression);
}

const bossCases = [
 ['S10','BOSS_R1',MORDRAN_CLEAVE,2,2.10,3.25,MORDRAN_SWEEP,2,.75*.88,2.4],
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

test('Gareth throws one straight spear, with a single hit and no damaging return',()=>{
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
  assert.throws(()=>validateEnemyProjectile({...spear,speed:23},state.enemies));
  if(defense==='wall')wall=true;
  if(defense==='out-of-range')state.player.z=17;
  const ended=()=>events.some(e=>e.type==='enemy_attack_end'&&e.enemyId===boss.id);
  for(let i=0;i<150&&(!ended()||state.projectiles.length>0);i++)tick();
  assert.ok(ended(),defense);
  const travelled=Math.hypot(spear.x-spear.origin!.x,spear.z-spear.origin!.z);
  const range=enemyProfile(boss)!.attacks[GARETH_JAVELIN].steps[0].projectile!.range;
  assert.ok(travelled<=range+1e-9,defense);
  if(defense==='out-of-range')assert.ok(Math.abs(travelled-range)<1e-9,defense);
  assert.equal(state.projectiles.length,0,defense);
  const hits=events.filter(e=>e.type==='enemy_attack_hit'&&e.projectileId===spear.id);
  assert.equal(hits.length,defense==='hit'?1:0,defense);
  assert.equal(state.player.hp<hp,defense==='hit',defense);
  assert.equal(events.filter(e=>e.type==='enemy_projectile'&&e.enemyId===boss.id).length,1,defense);
 }
});

test('Gareth aims consecutive throws independently and ends the chain when the target leaves the throwing lane',()=>{
 const scenarios=[
  {health:.47,exit:'none',throws:2},{health:.23,exit:'none',throws:3},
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
   events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}));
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
    state.player.x=index%2===0?2.4:-2.4;
    if(scenario.exit==='close')state.player.z=4.6;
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
  assert.equal(boss.combat?.cooldowns[GARETH_JAVELIN],1.55);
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

test('Gareth’s sabre wave reaches the locked player once and leaves the flank safe',()=>{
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
    events.push(...game.advance(1/60,{x:0,z:0,aim:Math.PI}));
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
  assert.equal(hits.length,defense==='stand'?1:0);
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
 const optional=EARLY_CONTENT_PACKS.find(pack=>pack.area===area&&pack.enemies.some(enemy=>enemy.bossId===id));
 for(const requirement of optional?.requires??[])game.state.flags[requirement]=true;
 game.enter(AREAS[area]);
 const state=game.state,boss=state.enemies.find(e=>e.bossId===id)!;
 assert.ok(boss);
 state.enemies=[boss];
 boss.hp=Math.floor(boss.maxHp*(lowHealth?.24:.46));
 state.player.x=boss.x;state.player.z=boss.z-range;
 const events:GameEvent[]=[];
 let serial=0,blocked=false;
 const profile=enemyProfile(boss)!;
 const executor=new EnemyCombat({
  state:()=>state,id:(prefix)=>`${prefix}:${++serial}`,visible:()=>true,path:()=>[],playerRunSpeed:()=>runSpeed,
  move:(p,d)=>{if(!blocked){p.x+=d.x;p.z+=d.z;}},
  emit:(type,text,extra)=>events.push({type,text,observedAt:state.time,...extra}),hurt:()=>true,changed:()=>{},
 });
 boss.phase='recovery';boss.phaseTime=.04;
 executor.step(boss,.01);
 const combat=boss.combat!;
 combat.queuedMoveId=move||undefined;
 combat.halfTriggered=true;
 if(lowHealth&&profile.bossEncounter?.finalPhase)combat.finalTriggered=true;
 const advance=()=>{state.time+=.01;executor.step(boss,.01);executor.tick(.01);};
 const until=(predicate:()=>boolean)=>{
  for(let i=0;!predicate()&&i<1350;i++)advance();
  assert.ok(predicate(),`${id} ${move} did not reach the expected combat state`);
 };
 return {state,boss,combat,profile,executor,events,advance,until,blockMovement:()=>{blocked=true;}};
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
  const game=encounter('S07','BEAST_HRAG',move,4.6,final);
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
  assert.equal(game.boss.phaseTime,.85);
  assert.equal(game.combat.cooldowns[move],6);
 }
});

test('Hrag fireballs track a moving player and stop on a shield or intervening wall',()=>{
 for(const defense of ['none','shield','wall'] as const){
  let wallZ:number|undefined;
  const world={
   move:(p:Point,d:Point)=>({x:p.x+d.x,z:p.z+d.z}),
   visible:(a:Point,b:Point)=>wallZ===undefined||(a.z-wallZ)*(b.z-wallZ)>0,
   height:()=>0,
  };
  const game=new GameSession(381,world);
  game.enter(AREAS.S01);
  preparePlayerLevel(game,13);
  const state=game.state;
  state.flags[HRAG_TRAIL_OPEN]=true;
  game.enter(AREAS.S07);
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
  const hp=player.hp,angle=projectile.angle;
  for(let n=0;n<55&&state.projectiles.includes(projectile);n++)tick(1);
  assert.ok(Math.abs(projectile.angle-angle)>.06,defense);
  assert.ok(!state.projectiles.includes(projectile));
  const hits=events.filter(e=>e.type==='hurt'&&e.action===projectile.id);
  if(defense==='wall'){
   assert.equal(hits.length,0);
   assert.equal(player.hp,hp);
  }else{
   assert.equal(hits.length,1,defense);
   if(defense==='shield'){
    assert.ok(events.some(e=>e.type==='skill_status'&&e.skillId==='WAR_03'&&e.status==='shield'));
    assert.ok(Number(hits[0].absorbed)>0);
    assert.equal(hits[0].hpLost,0);
    assert.equal(player.hp,hp);
   }else assert.ok(player.hp<hp);
  }
 }
});

test('Hrag pursues bow and staff range with a committed leap and conditional landing bite',()=>{
 for(const [phase,range] of [[0,7],[1,9],[2,9]] as const){
  const fight=encounter('S07',HRAG_ID,'',range,phase===2);
  const {state,boss,combat,events}=fight;
  boss.hp=Math.floor(boss.maxHp*[.82,.46,.22][phase]);
  combat.halfTriggered=phase>=1;
  fight.until(()=>{
   if(!events.some(e=>e.type==='enemy_attack_begin'&&e.moveId===HRAG_MOVES.pounce))state.player.z=boss.z-range;
   return events.some(e=>e.type==='enemy_attack_release'&&e.moveId===HRAG_MOVES.pounce);
  });
  const opening=events.find(e=>e.type==='enemy_attack_begin'&&e.moveId===HRAG_MOVES.pounce)!;
  const from=opening.from as Point,to=opening.to as Point;
  assert.ok(Math.hypot(to.x-from.x,to.z-from.z)>5.5);
  assert.ok(events.some(e=>e.type==='enemy_projectile'&&e.moveId===HRAG_MOVES.fireball));
  fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.castId===opening.castId));
  const beats=events.filter(e=>e.castId===opening.castId);
  assert.deepEqual(beats.filter(e=>e.type==='enemy_attack_release').map(e=>e.stepIndex),[0,1]);
  assert.deepEqual(beats.filter(e=>e.type==='enemy_attack_hit').map(e=>e.stepIndex),[0,1]);
  assert.ok(Math.abs(Math.hypot(boss.x-to.x,boss.z-to.z)-1.08)<.08);
 }
 for(const defense of ['sidestep','wall'] as const){
  const fight=encounter('S07',HRAG_ID,HRAG_MOVES.pounce,9.3);
  const {boss,state,events}=fight;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_lock'&&e.moveId===HRAG_MOVES.pounce));
  const cast=fight.combat.castId,heading=boss.targetAngle;
  if(defense==='sidestep')state.player.x+=3.5;
  else fight.blockMovement();
  fight.until(()=>events.some(e=>e.type==='enemy_attack_end'&&e.castId===cast));
  const beats=events.filter(e=>e.castId===cast);
  assert.deepEqual(beats.filter(e=>e.type==='enemy_attack_release').map(e=>e.stepIndex),[0]);
  assert.equal(beats.some(e=>e.type==='enemy_attack_hit'),false);
  assert.equal(boss.targetAngle,heading);
  if(defense==='wall')assert.equal(beats.at(-1)?.reason,'collision');
 }
});

test('backing away ends a short combo, while a flank chooses the roadblock backstep',()=>{
 const captain=encounter('S10','BOSS_R1',MORDRAN_SWEEP,2.1);
 captain.until(()=>captain.events.some(event=>event.type==='enemy_attack_release'));
 captain.state.player.x=captain.boss.x+5;
 captain.until(()=>!captain.combat.moveId);
 assert.equal(captain.events.filter(event=>event.type==='enemy_attack_release').length,1);
 assert.equal(captain.combat.cooldowns[MORDRAN_SWEEP],.75*.88);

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
  const {boss,combat,state,events}=fight,initialX=boss.x;
  fight.until(()=>events.some(e=>e.type==='enemy_attack_release'&&e.moveId===MORDRAN_CUTOFF));
  const cast=combat.castId,start={x:boss.x,z:boss.z},angle=boss.targetAngle;
  assert.ok(Math.abs(start.x-initialX)>1.04,defense);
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
  state.enemies=[boss];Object.assign(state.player,{x:0,z:defense==='double'?11.1:9,shield:0});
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
  assert.equal(enemyWeaponGrip(boss,state.projectiles),'both');
  assert.ok(Math.hypot(returned.at!.x-axe.origin!.x,returned.at!.z-axe.origin!.z)<=MORDRAN_AXE.range+.01);
  assert.equal(events.filter(e=>e.type==='enemy_attack_hit'&&e.projectileId===axe.id).length,
   defense==='hit'||defense==='double'?1:0,defense);
  assert.equal(state.player.hp<hp,defense==='hit'||defense==='double');
  if(defense==='wall')assert.ok(returned.at!.z<wallZ&&returned.at!.z>wallZ-.025);
  if(defense==='double'){
   until(()=>state.projectiles.some(q=>q.enemyWeaponHand==='right'));
   assert.equal(enemyWeaponGrip(boss,state.projectiles),'left');
   until(()=>events.some(e=>e.type==='enemy_weapon_return'&&e.hand==='right'));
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

test('final-phase bosses slow their close combos and expose a full counterattack window',()=>{
 for(const [area,id] of authoredBosses){
  const beats=[];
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
   const releases=events.filter(e=>e.type==='enemy_attack_release'&&
    profile.attacks[String(e.moveId)]?.steps[Number(e.stepIndex)]?.baseDamage>0);
   beats.push(releases.length);
   if(phase!==2)continue;
   const comboEnds=events.filter(e=>e.type==='enemy_attack_end'&&e.reason==='complete'&&
    profile.attacks[String(e.moveId)]?.bossCadence==='combo');
   assert.ok(comboEnds.length>=5,id);
   for(const end of comboEnds){
    const punishWindow=id===GARETH_ID?.80:id===NAILOS_ID?.96:1.02;
    assert.equal(end.duration,punishWindow);
    const tells=events.filter(e=>e.castId===end.castId&&e.type==='enemy_attack_begin');
    if(tells.length>=2)assert.ok(Number(tells[1].duration)>=(id===GARETH_ID?.32:.36),id);
    if(tells.length>=3)assert.ok(Number(tells[2].duration)>=.46,id);
    const next=events.find(e=>e.type==='enemy_attack_begin'&&e.stepIndex===0&&Number(e.observedAt)>Number(end.observedAt));
    if(next)assert.ok(Number(next.observedAt)-Number(end.observedAt)>=punishWindow-.001,id);
   }
   if(['BOSS_R1','BOSS_R2','SIDE_C2_FORGE','SIDE_C2_BRIDGE','BOSS_R4','ELITE_06'].includes(id)){
    assert.ok(comboEnds.some(end=>releases.filter(e=>e.castId===end.castId).length===3),id);
   }
  }
  if(id===GARETH_ID){
   assert.ok(beats.every(count=>count>=21&&count<=25),`${id}: ${beats.join(' → ')}`);
  }else if(id==='BOSS_R1'){
   assert.ok(beats[0]<beats[1]&&beats[1]<beats[2]&&beats[2]>=23&&beats[2]<=28,`${id}: ${beats.join(' → ')}`);
  }else{
   assert.ok(beats[0]<beats[1]&&beats[1]<beats[2]&&beats[2]>=26&&beats[2]<=31,`${id}: ${beats.join(' → ')}`);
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
  assert.ok(Number(tell.duration)>=.76,id);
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

test('distant boss rotations add one locked, independently telegraphed pressure beat per phase',()=>{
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
   assert.equal(releases.length,id===GARETH_ID?phase+1:(id===NAILOS_ID||id==='BOSS_R1')&&phase===2?2:1,id);
   for(const release of releases){
    const lock=cast.find(e=>e.type==='enemy_attack_lock'&&e.stepIndex===release.stepIndex);
    assert.ok(lock,id);
    assert.deepEqual(release.geometry,lock.geometry,id);
   }
   continue;
  }
  const pressureId=profile.bossTactics?.rangedPressureId;
  assert.ok(pressureId,id);
  fight.until(()=>{
   state.player.x=boss.x;state.player.z=boss.z-11.2;
   return events.some(e=>e.type==='enemy_attack_end'&&e.moveId===pressureId);
  });
  const opening=events.find(e=>e.type==='enemy_attack_begin'&&e.stepIndex===0);
  assert.equal(opening?.moveId,profile.bossTactics?.rangedAttackId,id);
  const cast=events.filter(e=>e.moveId===pressureId);
  const releases=cast.filter(e=>e.type==='enemy_attack_release');
  assert.equal(releases.length,phase+1,id);
  assert.equal(new Set(releases.map(e=>e.castId)).size,1,id);
  for(const release of releases){
   const lock=cast.find(e=>e.type==='enemy_attack_lock'&&e.stepIndex===release.stepIndex);
   assert.ok(Number(release.observedAt)-Number(lock?.observedAt)>=.75,id);
   assert.deepEqual(release.geometry,lock?.geometry,id);
  }
  assert.equal(cast.at(-1)?.duration,1.08,id);
  assert.equal(combat.cooldowns[pressureId],4.5,id);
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
