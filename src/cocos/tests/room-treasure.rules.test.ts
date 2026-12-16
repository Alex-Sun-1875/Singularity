import test from 'node:test';
import assert from 'node:assert/strict';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import {GameSession} from '../assets/scripts/core/GameSession';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {CHAPTER_THREE_OPEN} from '../assets/scripts/data/progression/CampaignProgression';
import {CHESTS,chestObjectId,chestSource} from '../assets/scripts/data/treasure/TreasureCatalog';
import {chestFound,chestScore} from '../assets/scripts/treasure/common/TreasureRules';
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
   assert.equal(sampler.mipfilter,'linear','map-scale filtering for '+url);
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
 game.interact(chest);game.choose('roll-open');game.choose('reveal');game.choose('leave');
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
