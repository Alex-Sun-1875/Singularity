import {economyReward} from '../assets/scripts/economy/common/EconomyRewards';
import test from 'node:test';import assert from 'node:assert/strict';
import {GameSession,validateSnapshot} from '../assets/scripts/core/GameSession';
import {chestById,chestObjectId,traceObjectId,treasureCheckId,TREASURE_CHECKS} from '../assets/scripts/data/treasure/TreasureCatalog';
import {getArea} from '../assets/scripts/data/world/WorldData';
import {drawCheckRoll,skillModifiers} from '../assets/scripts/progression/common/SkillChecks';
import {SaveStore} from '../assets/scripts/persistence/common/SaveStore';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
function game(seed=1){const g=new GameSession(seed,world);g.enter(getArea('S01-T1'),{x:-5,z:0});return g;}
function openBox(g:GameSession){
 const inn=getArea('S01-T1'),box=inn.objects.find(o=>o.id==='t1-lockbox')!;
 g.enter(inn,box);g.interact(box);
}
test('the inn lockbox opens a pending D20 check and pauses the world',()=>{
 const g=game();openBox(g);assert.equal(g.state.dice.active?.id,'inn-lockbox');
 const {time,player:{x}}=g.state;g.advance(1,{x:1,z:0});assert.equal(g.state.time,time);assert.equal(g.state.player.x,x);
});
test('roll is one command, duplicates are ignored and opening again does not reroll',()=>{
 const g=game() as any;openBox(g);assert.equal(typeof g.rollCheck,'function');g.rollCheck();const first=JSON.stringify(g.state.dice.records);g.rollCheck();assert.equal(JSON.stringify(g.state.dice.records),first);g.cancelCheck();assert.ok(g.state.dice.active,'a rolled result cannot be cancelled');g.finishCheck();g.interact(getArea('S01-T1').objects.find(o=>o.id==='t1-lockbox')!);assert.equal(JSON.stringify(g.state.dice.records),first.replace('"committed":false','"committed":true'));
});
test('failure rerolls spend inspiration atomically, success cannot reroll',()=>{
 let seed=1;while(drawCheckRoll(seed+1,'inn-lockbox',1,13,{mode:'normal',modifiers:skillModifiers('sleight'),helpDie:false,helpLabel:null}).success)seed++;
 const g=game(seed) as any;openBox(g);assert.equal(typeof g.rollCheck,'function');g.rollCheck();assert.equal(g.diceView().roll.success,false);const p=g.state.dice.inspiration;g.rollCheck(true,1);assert.equal(g.state.dice.inspiration,p-1);assert.equal(g.state.dice.records['inn-lockbox'].rolls.length,2);g.rollCheck(true,1);assert.equal(g.state.dice.inspiration,p-1,'duplicate stale attempt cannot spend twice');if(g.diceView().roll.success){g.rollCheck(true,2);assert.equal(g.state.dice.inspiration,p-1);}
});
test('pending result and spent inspiration survive a save/restore without a free reroll',()=>{
 const g=game() as any;openBox(g);assert.equal(typeof g.rollCheck,'function');g.rollCheck();if(!g.diceView().roll.success)g.rollCheck(true,1);const snapshot=g.snapshot(),restored=GameSession.restore(snapshot,world) as any;restored.enter(getArea('S01-T1'),snapshot.player);assert.deepEqual(restored.state.dice,g.state.dice);const before=JSON.stringify(restored.state.dice);restored.rollCheck();assert.equal(JSON.stringify(restored.state.dice),before);validateSnapshot(restored.snapshot());
});
test('old formats and incomplete current saves are rejected without migration',()=>{
 const g=game();for(const version of [1,2]){const old:any=g.snapshot();old.version=version;assert.throws(()=>GameSession.restore(old,world));}
 for(const field of ['dice','enemyHazards','groundLoot','forging','gems','pets','redemption','treasure','achievements']){const incomplete:any=g.snapshot();delete incomplete[field];assert.throws(()=>GameSession.restore(incomplete,world));}
 const incomplete:any=g.snapshot();delete incomplete.dice.gear;assert.throws(()=>GameSession.restore(incomplete,world));
});
test('a real locked chest grants reward once on success and repeated clicks cannot duplicate it',()=>{
 let seed=1;while(!drawCheckRoll(seed+1,'inn-lockbox',1,13,{mode:'normal',modifiers:skillModifiers('sleight'),helpDie:false,helpLabel:null}).success)seed++;
 const g=game(seed) as any,o=getArea('S01-T1').objects.find(o=>o.id==='t1-lockbox');assert.ok(o,'the check must exist as an actual inn interaction');g.enter(getArea('S01-T1'),o);g.interact(o);g.rollCheck();g.finishCheck();assert.equal(g.state.player.gold,economyReward('dice:inn-lockbox')!.gold);assert.equal(g.state.player.iron,2);g.interact(o);g.finishCheck();assert.equal(g.state.player.gold,economyReward('dice:inn-lockbox')!.gold);validateSnapshot(g.snapshot());
});
test('rest never replenishes inspiration and tampered natural results are rejected',()=>{
 const g=game() as any;openBox(g);assert.equal(typeof g.rollCheck,'function');g.rollCheck();const saved=g.snapshot();saved.dice.records['inn-lockbox'].rolls[0].kept=0;assert.throws(()=>validateSnapshot(saved));g.finishCheck();const before=g.state.dice.inspiration;g.rest();assert.equal(g.state.dice.inspiration,before);
});
test('two exhausted inspiration points cannot be replenished by rest or stale reroll input',()=>{
 let seed=1;while([1,2,3].some(attempt=>drawCheckRoll(seed+1,'inn-lockbox',attempt,13,{mode:'normal',modifiers:skillModifiers('sleight'),helpDie:false,helpLabel:null}).success))seed++;
 const g=game(seed) as any;openBox(g);g.rollCheck();g.rollCheck(true,1);g.rollCheck(true,2);assert.equal(g.state.dice.inspiration,0);g.rollCheck(true,3);assert.equal(g.state.dice.records['inn-lockbox'].rolls.length,3);g.finishCheck();g.rest();assert.equal(g.state.dice.inspiration,0);validateSnapshot(g.snapshot());
});
test('available Lorn guidance is optional, locked after rolling and persists its actual d4',()=>{
 const g=game() as any;g.state.discoveredMerchants.push('lorn');openBox(g);assert.equal(g.diceView().help.enabled,false);g.toggleCheckHelp();assert.equal(g.diceView().help.enabled,true);g.rollCheck();const roll=g.diceView().roll;assert.ok(roll.assist>=1&&roll.assist<=4);g.toggleCheckHelp();assert.equal(g.diceView().help.enabled,true);assert.equal(g.equip('W07'),false);assert.equal(g.rest(),false);validateSnapshot(g.snapshot());
});
function inspectGrave(success:boolean){
 const site=chestById('grave-cache')!,area=getArea(site.area),id=treasureCheckId(site.id,'spot');
 const context={mode:'normal' as const,modifiers:skillModifiers('insight'),helpDie:false,helpLabel:null};
 let seed=1;while(drawCheckRoll(seed+1,id,1,TREASURE_CHECKS[id].dc,context).success!==success)seed++;
 const g=game(seed);g.enter(area,site.at);g.treasure.observe();
 const record=g.state.dice.records[id];
 assert.ok(record.committed);assert.equal(record.rolls[0].success,success);
 return {g,area,site,id};
}
test('finding the hidden grave cache grants inspiration once across visits and reloads',()=>{
 const {g,area,site,id}=inspectGrave(true);
 const source='check:'+id;
 assert.equal(g.state.treasure.chests[site.id].foundBy,'spot');
 assert.equal(g.state.dice.inspiration,3);assert.deepEqual(g.state.dice.earned,[source]);
 const copy=GameSession.restore(g.snapshot(),world);
 copy.enter(getArea('S01'));copy.treasure.observe();copy.enter(area,site.at);copy.treasure.observe();
 assert.deepEqual(copy.state.dice,g.state.dice);
 const forged=copy.snapshot();delete forged.receipts['inspiration:'+source];
 assert.throws(()=>validateSnapshot(forged));
});
test('dual-slot save store writes and restores unaccepted dice results atomically',()=>{
 const memory=new Map<string,string>(),kv={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v);}},store=new SaveStore(kv),g=game() as any;openBox(g);g.rollCheck();if(!g.diceView().roll.success)g.rollCheck(true,1);assert.equal(store.write(g).ok,true);const restored=new SaveStore(kv).load(world).session!;assert.deepEqual(restored.state.dice,g.state.dice);assert.equal(restored.state.player.gold,g.state.player.gold);
});
test('malformed active sources, impossible balance and invented bonuses are rejected',()=>{
 const g=game() as any;openBox(g);g.rollCheck();const alter=(mutate:(s:any)=>void)=>{const s=g.snapshot();mutate(s);assert.throws(()=>validateSnapshot(s));};
 alter(s=>s.dice.active.area='S20');alter(s=>s.dice.inspiration=4);alter(s=>s.dice.records['inn-lockbox'].context.modifiers[0].value=20);alter(s=>s.dice.active.id='unbuilt-check');alter(s=>s.dice.records['inn-lockbox'].rolls[0].total=999);
});
test('a failed perception check stays final while a local search can still unlock the chest',()=>{
 const {g,area,site,id}=inspectGrave(false);
 const copy=GameSession.restore(g.snapshot(),world);
 copy.enter(area,site.at);copy.treasure.observe();
 assert.deepEqual(copy.state.dice.records[id],g.state.dice.records[id]);
 const trace=area.objects.find(o=>o.id===traceObjectId(site.id))!;
 const chest=area.objects.find(o=>o.id===chestObjectId(site.id))!;
 assert.ok(!copy.interactionVisible(chest));assert.ok(copy.interactionVisible(trace));
 copy.interact(trace);copy.choose('search');
 assert.equal(copy.state.treasure.chests[site.id].foundBy,'search');
 assert.equal(copy.state.dice.inspiration,2);assert.deepEqual(copy.state.dice.earned,[]);
 copy.choose('roll-open');copy.choose('reveal');
 assert.equal(copy.treasure.chestView()?.stage,'loot');
 assert.equal(copy.state.dice.records[id].rolls.length,1);validateSnapshot(copy.snapshot());
});
