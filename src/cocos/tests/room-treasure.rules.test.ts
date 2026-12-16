import test from 'node:test';
import assert from 'node:assert/strict';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import {GameSession} from '../assets/scripts/core/GameSession';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {CHAPTER_THREE_OPEN} from '../assets/scripts/data/progression/CampaignProgression';
import {CHESTS,chestObjectId,chestSource} from '../assets/scripts/data/treasure/TreasureCatalog';
import {LUCKY_RING} from '../assets/scripts/data/equipment/FieldQuestEquipment';
import {chestPrize,duplicateGold} from '../assets/scripts/data/treasure/ChestRewards';
import {guildPrize} from '../assets/scripts/data/automation/GuildRewards';
import {GEM_STATS} from '../assets/scripts/data/gems/Gems';
import {EQUIPMENT} from '../assets/scripts/data/equipment/Equipment';
import {chestFound,chestScore,mapChestRolls} from '../assets/scripts/treasure/common/TreasureRules';
import {treasureJournal} from '../assets/scripts/treasure/common/TreasureJournal';
import {chestArt,chestWidth} from '../assets/scripts/treasure/runtime/ChestArt';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {visitFor} from '../assets/scripts/data/world/VisitCatalog';
import {AREAS} from '../assets/scripts/data/world/WorldData';

test('five tiers have distinct transparent textures for full and looted chests',()=>{
 assert.equal(chestArt(3,false),'ui/treasure-v2/chest-closed');
 assert.equal(chestArt(3,true),'ui/treasure-v2/chest-open');
 const ids=new Set<string>();
 let previous=0;
 for(const tier of [1,2,3,4,5] as const){
  assert.ok(chestWidth(tier)>previous);
  previous=chestWidth(tier);
  for(const opened of [false,true]){
   const url=resolve(__dirname,'../assets/resources/'+chestArt(tier,opened)+'.png');
   const texture=readFileSync(url);
   assert.ok(texture.readUInt32BE(16)>=300&&texture.readUInt32BE(20)>=240);
   assert.equal(texture[25],6,'PNG has RGBA channels');
   const meta=JSON.parse(readFileSync(url+'.meta','utf8'));
   const sampler=meta.subMetas['6c48a'].userData;
   assert.equal(sampler.minfilter,'linear','map-scale filtering for '+url);
   assert.equal(sampler.magfilter,'linear','enlarged chest filtering for '+url);
   assert.equal(sampler.mipfilter,'none','non-power-of-two chests must export without compressed mipmaps: '+url);
   ids.add(meta.uuid);
  }
 }
 assert.equal(ids.size,10);
});

test('each playable chapter has all five tiers and two distinct divine sites, excluding blueprint caches',()=>{
 const boxes=CHESTS.filter(d=>!d.blueprint);
 const expected=[[5,7,4,2,2],[3,5,9,3,2]];
 if(CHAPTER_THREE_OPEN)expected.push([4,6,8,4,2]);
 assert.equal(new Set(CHESTS.map(d=>d.id)).size,CHESTS.length);
 assert.equal(boxes.length,expected.flat().reduce((n,count)=>n+count,0));
 for(const [i,counts] of expected.entries()){
  const chapter=boxes.filter(d=>d.chapter===i+1);
  assert.deepEqual(counts.map((_,j)=>chapter.filter(d=>d.tier===j+1).length),counts);
  assert.equal(new Set(chapter.filter(d=>d.tier===5).map(d=>d.area)).size,2);
  for(const d of chapter)assert.equal(AREAS[d.area].objects.filter(o=>o.action==='treasure_chest'&&o.eventId===d.id).length,1,d.id);
 }
});

test('placed chests render on entry regardless of distance, discovery or quest locks',()=>{
 const game=new GameSession(73016,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>false,height:()=>0});
 for(const d of CHESTS){
  const area=AREAS[d.area],chest=area.objects.find(o=>o.id===chestObjectId(d.id))!;
  game.enter(area,area.spawn);
  assert.equal(game.treasure.siteVisible(chest),true,d.id);
  assert.equal(game.interactionVisible(chest),false,d.id);
  assert.equal(game.interactionAvailability(chest).available,false,d.id);
  assert.equal(chestFound(game.state,d),false,d.id);
 }
});

test('a nearby chest needs a clear sightline to enter the journal and stays recorded when left unopened',()=>{
 let clear=false;
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>clear,height:()=>0};
 const d=CHESTS.find(c=>c.area==='room-S12-0')!,area=AREAS[d.area];
 const chest=area.objects.find(o=>o.id===chestObjectId(d.id))!;
 const game=new GameSession(73014,world);
 game.enter(area,{x:d.at.x+1,z:d.at.z});
 game.treasure.observe();
 assert.equal(game.interactionVisible(chest),false);
 assert.equal(chestFound(game.state,d),false);
 clear=true;
 game.treasure.observe();
 assert.equal(game.interactionVisible(chest),true);
 assert.equal(chestFound(game.state,d),true);
 const restored=GameSession.restore(game.snapshot(),world);
 const parent=AREAS[visitFor(d.area)!.parent];
 restored.enter(area,parent.exits.find(e=>e.to===d.area)!.entry);
 assert.equal(restored.treasure.siteVisible(chest),true);
 assert.equal(restored.interactionVisible(chest),false);
 assert.equal(restored.state.treasure.chests[d.id].opened,false);
});

test('seeing the chest and remembering its location do not enable remote opening or review',()=>{
 let clear=true,ledge=false;
 const d=CHESTS.find(c=>c.area==='room-S12-0')!,area=AREAS[d.area];
 const chest=area.objects.find(o=>o.id===chestObjectId(d.id))!;
 const game=new GameSession(73015,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>clear,
  height:p=>ledge&&p.x===d.at.x?1.3:0});
 game.enter(area,{x:d.at.x+2,z:d.at.z});
 game.treasure.observe();
 const check=(offset:number,visible:boolean)=>{
  game.state.player.x=d.at.x+offset;
  assert.equal(game.treasure.siteVisible(chest),true);
  assert.equal(game.interactionVisible(chest),visible);
  assert.equal(game.interactionAvailability(chest).available,visible);
 };
 check(2,false);
 assert.ok(treasureJournal(game,AREAS,new Set([area.id])).some(e=>e.targets.some(t=>t.objectId===chest.id&&t.known)));
 game.interact(chest);
 assert.equal(game.treasure.chestView(),null);
 check(1.36,false);
 check(1.34,true);
 clear=false;check(1,false);
 clear=true;ledge=true;check(1,false);
 ledge=false;check(1,true);
 game.interact(chest);game.choose('roll-open');game.choose('reveal');
 if(game.treasure.chestView()?.stage==='choice')game.choose('take-chest');
 game.choose('leave');
 check(1.36,false);
 check(1.34,true);
 game.interact(chest);
 assert.equal(game.treasure.chestView()?.stage,'loot');
});

test('walk from the real doorway to each optional room chest, open once, reload and revisit',()=>{
 let nav:Navigation;
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:(a,b)=>nav.visible(a,b),height:()=>0};
 let game=new GameSession(73013,world);
 const sites=CHESTS.filter(d=>!d.chain&&visitFor(d.area)).sort((a,b)=>a.chapter-b.chapter);
 assert.equal(sites.length,CHAPTER_THREE_OPEN?44:22);
 for(const d of sites){
  const area=AREAS[d.area],parent=AREAS[visitFor(d.area)!.parent];
  const entry=parent.exits.find(e=>e.to===d.area)!.entry;
  const chest=area.objects.find(o=>o.id===chestObjectId(d.id))!;
  assert.equal(area.objects.filter(o=>o.action==='treasure_chest').length,1,d.area);
  nav=new Navigation(area.width,area.depth,area.obstacles);
  assert.ok(!nav.blocked(chest,.85),d.id);
  const stand={x:chest.x-Math.sign(chest.x),z:chest.z};
  const route=nav.path(entry,stand);
  assert.ok(route.length>1&&nav.visible(stand,chest,.32),d.id);
  const level=1+(d.chapter-1)*10,progress=game.state.progression;
  if(progress.level<level)awardXp(progress,'test:rooms:'+d.chapter,cumulativeXp(level)-progress.totalXp);
  game.enter(area,entry);
  game.treasure.observe();
  assert.equal(game.treasure.siteVisible(chest),true,'box is visible on entry '+d.id);
  assert.equal(game.interactionVisible(chest),false,'not advertised at the door '+d.id);
  assert.equal(chestFound(game.state,d),false,d.id);
  for(const [i,p] of route.entries()){
   if(i)assert.ok(nav.visible(route[i-1],p,.32),d.id);
   Object.assign(game.state.player,{x:p.x,z:p.z});
  }
  game.treasure.observe();
  assert.equal(game.interactionVisible(chest),true,d.id);
  assert.equal(chestFound(game.state,d),true,d.id);
  game.interact(chest);
  assert.equal(game.treasure.chestView()?.stage,'ready',d.id);
  game.choose('roll-open');
  assert.equal(game.treasure.chestView()?.score,chestScore(game.state.seed,d.id),d.id);
  game.choose('reveal');
  if(game.treasure.chestView()?.stage==='choice')game.choose('take-chest');
  assert.ok(game.treasure.chestView()?.reward?.item,d.id);
  game.choose('leave');
  const receipt=chestSource(d.id)+':opened';
  assert.equal(game.state.receipts[receipt],'roll',d.id);
  const balance=()=>[game.state.player.gold,game.state.player.iron,game.state.player.runes,game.state.player.cores,
    game.state.player.healthPotions,game.state.gems.transactions.length,{...game.state.inventory}];
  const before=balance();
  game=GameSession.restore(game.snapshot(),world);
  game.enter(area,entry);
  assert.equal(game.treasure.siteVisible(chest),true,'remembered after discovery '+d.id);
  assert.equal(game.interactionVisible(chest),false,'no distant review '+d.id);
  game.enter(area,stand);
  game.interact(chest);
  assert.equal(game.treasure.chestView()?.stage,'loot',d.id);
  game.choose('roll-open');
  game.choose('leave');
  assert.deepEqual(balance(),before,d.id);
 }
});

test('V5.2 shares every gear and gem band while paying map and guild budgets separately',()=>{
 for(const level of [1,10,16,20,31,32,47,48,63,64,69,70,80]){
  for(const tier of [1,2,3,4,5] as const){
   let prev=chestPrize(tier,1,level,8);
   for(let i=1;i<=20;i++){
    const a=chestPrize(tier,i,level,8);
    if(tier!==5){
     for(const field of ['gold','iron','runes','cores','healthPotions'] as const)assert.ok(a[field]>=prev[field]);
     assert.ok(a.gems.length>=prev.gems.length&&Math.max(0,...a.gems)>=Math.max(0,...prev.gems));
     prev=a;
    }
    assert.equal(a.healthPotions,tier<=2?i===20?2:1:0);
    if(tier===1)continue;
    const b=guildPrize(tier,i,level);
    assert.deepEqual([a.quality,a.gems,a.chooseItem,a.chooseGem],[b.quality,b.gems,b.chooseItem,b.chooseGem]);
    if(tier===5){
     assert.equal(a.gold-b.gold,400);assert.equal(a.iron-b.iron,3);assert.equal(a.cores-b.cores,1);
     assert.equal(a.quality,i<11?'史诗':i<17?'传奇':'神器');
     assert.equal(a.gems.filter(t=>t===5).length,Number(level>=64&&i===1)+Number(level>=70&&i<=5));
    }
   }
  }
 }
 assert.deepEqual(chestPrize(5,20,20,2),{gold:130,quality:'神器',gems:[2,3],iron:4,runes:0,cores:1,healthPotions:0,chooseItem:true,chooseGem:false});
 assert.deepEqual(chestPrize(5,1,80,2).gems,[2,2,2,2,2,2,2,2,3,3,3,3]);
 assert.deepEqual(chestPrize(4,20,70,8).gems,[3,3,4,4,4,5]);
});
test('map divine choices persist across closing and reloading, cannot reroll or pay twice',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 const d=CHESTS.find(v=>v.tier===5&&v.chapter===1&&!v.chain)!;
 const area=AREAS[d.area],chest=area.objects.find(o=>o.id===chestObjectId(d.id))!;
 for(const face of [1,6,10,11,17,19,20]){
  let seed=1;while(chestScore(seed,d.id)!==face)seed++;
  let g=new GameSession(seed-1,world);
  g.enter(area,chest);g.treasure.observe();g.interact(chest);
  const base=g.state.player.gold;
  g.choose('roll-open');assert.deepEqual(g.treasure.chestView()?.rolls,[face]);
  g=GameSession.restore(g.snapshot(),world);g.enter(area,chest);
  if(!g.state.dialogue)g.interact(chest);
  g.choose('reveal');
  const choice=[1,6,10,20].includes(face);
  if(choice){
   assert.equal(g.treasure.chestView()?.stage,'choice');assert.equal(g.state.player.gold,base);
   assert.equal(g.state.gems.transactions.length,0);
   const times=face===20?6:1;
   for(let i=0;i<times;i++)g.choose('next-chest');
   const selection=g.treasure.chestView()!;
   assert.equal(selection.choiceIndex,times);
   g.choose('leave');g=GameSession.restore(g.snapshot(),world);g.enter(area,chest);g.interact(chest);
   g.choose('roll-open');assert.equal(g.treasure.chestView()?.choiceIndex,times);
   assert.deepEqual(g.treasure.chestView()?.reward,selection.reward);
   g.choose('take-chest');
  }
  const result=g.treasure.chestView()!;
  assert.equal(result.stage,'loot');
  const loot=result.reward!;
  assert.equal(EQUIPMENT[loot.item!].quality,face<=10?'史诗':face<=16?'传奇':'神器');
  assert.equal(g.state.inventory[loot.item!],1);
  if(face===1)assert.ok(loot.bank[GEM_STATS[1]+':2']>=5);
  if(face===20)assert.equal(loot.item,'DG_A02');
  assert.equal(g.state.player.gold,base+loot.gold);assert.equal(g.state.gems.transactions.length,1);
  g.choose('take-chest');g.choose('roll-open');g.choose('leave');
  g=GameSession.restore(g.snapshot(),world);assert.equal(g.state.player.gold,base+loot.gold);
  assert.equal(g.state.gems.transactions.length,1);
  const invalid=g.snapshot();invalid.treasure.chests[d.id].draw!.rolls.push(20);
  assert.throws(()=>GameSession.restore(invalid,world));
 }
});

test('map chests lock lucky rolls at opening, including a single die for divine',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 for(const tier of [1,2,3,4,5]){
  const d=CHESTS.find(c=>c.tier===tier&&c.chapter===1&&!c.chain&&!c.hidden)!;
  const area=AREAS[d.area],chest=area.objects.find(o=>o.id===chestObjectId(d.id))!;
  let seed=1;
  while(mapChestRolls(seed,d.id,true)[1]!==20||chestScore(seed,d.id)>9)seed++;
  let g=new GameSession(seed-1,world);
  g.enter(area,chest);g.treasure.observe();g.interact(chest);
  g.state.equipment.ringLeft=LUCKY_RING;
  g.choose('roll-open');
  g.state.equipment.ringLeft=null;
  const rolls=mapChestRolls(seed,d.id,tier!==5);
  assert.deepEqual(g.treasure.chestView()?.rolls,rolls);
  g.choose('reveal');g.choose('leave');
  g=GameSession.restore(g.snapshot(),world);g.enter(area,chest);g.interact(chest);
  const result=g.treasure.chestView()!;
  assert.deepEqual(result.rolls,rolls);
  assert.equal(result.score,tier===5?rolls[0]:20);
  assert.equal(result.reward!.gold,chestPrize(d.tier,Math.max(...rolls),1,1).gold);
 }
 assert.deepEqual([2,17,18,130].map(duplicateGold),[1,3,4,26]);
});
