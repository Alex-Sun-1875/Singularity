import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSession} from '../assets/scripts/core/GameSession';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {BOSS_BOXES,DIFFICULTIES,bossChances,bossBoxTier,bossWeaponQuality,type Difficulty} from '../assets/scripts/data/treasure/BossChests';
import {victories,victoryBoxes,unlockedDifficulty} from '../assets/scripts/treasure/common/BossVault';
import {opening,boxChoices,guildLoot,guildSource} from '../assets/scripts/treasure/common/GuildVault';
import {bossChestCount,unopenedVictories,fixedBonuses} from '../assets/scripts/treasure/common/BossClaims';
import {equipmentD20} from '../assets/scripts/equipment/common/EquipmentRandom';
import {LUCKY_RING} from '../assets/scripts/data/equipment/FieldQuestEquipment';
import {enemyProfile} from '../assets/scripts/combat/common/EnemyCombat';

const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,visible:()=>true};
const arena=AREAS.S10,spawn=arena.enemies.find(e=>e.bossId==='BOSS_R1')!;
const flag=arena.objects.find(o=>o.action==='growing_rematch'&&o.eventId===spawn.id)!;
function fight(seed:number){
 let now=100000000;
 const game=new GameSession(seed,world,()=>now);game.enter(arena,spawn);
 const enemy=()=>game.state.enemies.find(e=>e.id===spawn.id)!;
 const defeat=()=>{enemy().hp=0;game.advance(.02,{x:0,z:0});};
 const rematch=(d:Difficulty)=>{now+=3700000;Object.assign(game.state.player,{x:flag.x,z:flag.z});game.interact(flag,d);};
 defeat();
 return {game,enemy,rematch,defeat};
}
test('all 8,000 independent drop combinations and base weapon rates per difficulty',()=>{
 for(const d of DIFFICULTIES){
  const count=[0,0,0,0];
  for(let a=1;a<=20;a++)for(let b=1;b<=20;b++)for(let c=1;c<=20;c++){
   const boxes=BOSS_BOXES.map((cat,i)=>bossBoxTier(d,cat,[a,b,c][i]));
   boxes.forEach((n,i)=>{if(n)count[i]++;});if(boxes.every(Boolean))count[3]++;
  }
  const p=bossChances(d,2);
  assert.deepEqual(count.map(n=>n/80),[[100,30,20,6],[100,45,30,13.5],[100,60,40,24]][d]);
  assert.deepEqual([...p.chance,p.three],count.map(n=>n/80));
  assert.deepEqual([p.high,p.quality.神器,p.quality.传奇],[[15,1,0],[25,2,0],[40,3,0]][d]);
  assert.equal(bossChances(d,3).quality.传奇,[4,8,12][d]);
 }
 assert.equal(bossWeaponQuality(1,1,1,[10,9,0]),'史诗');
 assert.equal(bossWeaponQuality(2,1,3,[50,9,49]),'传奇');
 assert.equal(bossWeaponQuality(5,20,3,[50,9,49]),'神器');
});
test('difficulty unlock, shared cooldown, higher-tier rematch and once-only extras',()=>{
 const {game,enemy,rematch,defeat}=fight(23);
 assert.equal(unlockedDifficulty(game.state,'BOSS_R1'),1);
 rematch(2);assert.equal(enemy().hp,0);
 rematch(1);assert.equal(enemy().bossDifficulty,1);const max=enemy().maxHp;
 assert.equal(GameSession.restore(game.snapshot(),world).state.enemies.find(e=>e.id===spawn.id)?.bossDifficulty,1);
 defeat();assert.equal(unlockedDifficulty(game.state,'BOSS_R1'),2);
 game.interact(flag,2);assert.equal(enemy().hp,0);
 rematch(2);assert.equal(enemy().bossDifficulty,2);assert.equal(enemy().maxHp,max);defeat();
 rematch(2);defeat();
 const wins=victories(game.state);
 assert.deepEqual(wins.map(w=>w.difficulty),[0,1,2,2]);
 assert.deepEqual(wins.map(w=>w.firstEpic),[false,false,true,false]);
 const reordered=game.snapshot();
 reordered.receipts=Object.fromEntries(Object.entries(reordered.receipts).reverse());
 assert.equal(unlockedDifficulty(GameSession.restore(reordered,world).state,'BOSS_R1'),2);
 assert.equal(game.bossLoot.waitingDice.length,0);
 assert.equal(game.state.groundLoot.some(p=>p.source.startsWith('boss:')),false);
 for(const v of wins.reverse()){
  const boxes=victoryBoxes(game.state,v),id=v.id,batch=boxes.map(b=>b.id);
  assert.ok(game.bossChests({kind:'open',id,boxes:batch,weapon:'bow'},()=>true));
  const draw=opening(game.state,batch[0])!;
  assert.ok(!v.firstEpic||draw.addition);
  const choices=Object.fromEntries(batch.map(k=>[k,0]));
  assert.ok(game.bossChests({kind:'claim',id,boxes:batch,choices},()=>true));
  assert.ok(!game.bossChests({kind:'claim',id,boxes:batch,choices},()=>true));
  GameSession.restore(game.snapshot(),world);
 }
 assert.equal(unopenedVictories(game.state).length,0);
});
test('mixed chest tiers persist before payment, no reroll or partial award on failed save',()=>{
 let seed=1;const key='cBOSS_R1-0',drop=(i:number)=>equipmentD20(seed,'victory-drop:'+key+'-'+i);
 while(drop(0)!==20||drop(1)!==15||drop(2)!==20||equipmentD20(seed,guildSource(key+'-1'))!==20)seed++;
 const {game}=fight(seed-1);
 const v=victories(game.state)[0],b=victoryBoxes(game.state,v),boxes=b.map(x=>x.id);
 assert.deepEqual(b.map(x=>x.tier),[5,1,3]);
 assert.equal(bossChestCount(game.state),3);
 const request={kind:'open' as const,id:v.id,boxes,weapon:'sword' as const};
 const before=game.snapshot();
 assert.equal(game.bossChests(request,()=>false),false);assert.deepEqual(game.snapshot(),before);
 game.state.equipment.ringRight=LUCKY_RING;
 assert.equal(game.bossChests(request,()=>false),false);
 assert.ok(game.bossChests(request,()=>true));
 assert.deepEqual(boxes.map(id=>opening(game.state,id)!.rolls.length),[1,2,2]);
 const restored=GameSession.restore(before,world);
 assert.ok(restored.bossChests(request,()=>true));
 const pending=restored.snapshot(),loaded=GameSession.restore(pending,world);
 assert.ok(!loaded.bossChests(request,()=>true));
 assert.equal(boxChoices(b[1],opening(loaded.state,boxes[1])!),5);
 const claim={kind:'claim' as const,id:v.id,boxes,choices:{[boxes[0]]:0,[boxes[1]]:4}};
 assert.ok(!loaded.bossChests(claim,()=>false));assert.deepEqual(loaded.snapshot(),pending);
 assert.ok(loaded.bossChests(claim,()=>true));assert.ok(!loaded.bossChests(claim,()=>true));
 const view=GameSession.restore(loaded.snapshot(),world).state;
 for(const fixed of fixedBonuses(view,b[0]))assert.ok(view.inventory[fixed.item]);
 const gem=guildLoot(view,b[1],opening(view,boxes[1])!);
 assert.ok(Object.keys(gem.bank)[0].startsWith('criticalDamage:'));
 assert.ok(view.spirits?.fragments);assert.equal(bossChestCount(view),0);
 const forged=loaded.snapshot();forged.receipts[guildSource(boxes[0])]=JSON.stringify({...opening(view,boxes[0]),rolls:[0]});
 assert.throws(()=>GameSession.restore(forged,world));
});
test('only epic Hrag can add a frontal fireball after the first pounce',()=>{
 const move=(bossDifficulty:Difficulty)=>enemyProfile({bossId:'BEAST_HRAG',bossDifficulty}).attacks['hrag-hunt'];
 const original=move(0);
 assert.equal(move(2).steps[1].id,'pounce-fireball');
 assert.equal(move(2).steps[1].bossFollowUp?.minPhase,2);
 assert.equal(move(1),original);assert.equal(original.steps[1].id,'second-pounce');
});
