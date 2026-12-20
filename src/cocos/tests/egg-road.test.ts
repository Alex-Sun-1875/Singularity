import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
import {availableRoute} from '../assets/scripts/automation/common/AutomationRoute';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {escortSteps,stops} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import {achievementProgress} from '../assets/scripts/achievements/common/AchievementProgress';
import {campaignSourceReachability} from '../assets/scripts/data/progression/CampaignExperience';
import {decodeJourneySnapshot,encodeJourneySnapshot} from '../assets/scripts/persistence/common/JourneySnapshot';
import {SaveStore,CAMPAIGN_SAVE_PREFIX} from '../assets/scripts/persistence/common/SaveStore';
import {PET_JOURNEY_STEPS} from '../assets/scripts/data/pets/PetJourneys';
import {journalEntries} from '../assets/scripts/journey/common/AdventureJournal';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {GameSession,validateSnapshot} from '../assets/scripts/core/GameSession';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {interactionArt} from '../assets/scripts/data/world/InteractionArt';
import {getMapArt} from '../assets/scripts/data/world/MapArt';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {CAMPAIGN_SCENES} from '../assets/scripts/data/cinematics/CampaignScenes';
import {CAMPAIGN_STAGES,nextCampaignStage} from '../assets/scripts/data/journey/CampaignStages';
import {journeyGuidance} from '../assets/scripts/journey/common/JourneyGuide';
import {eggRoadTarget,EGG_ORDER,EGG_DELIVERY} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import type {AreaDef} from '../assets/scripts/core/Contracts';

const world={move:(p:{x:number;z:number},d:{x:number;z:number})=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
function walkable(area:AreaDef){
 return {...area,obstacles:[...area.obstacles,...getTerrain(area).barriers]};
}

test('从镇街到关外，经过中转路口、读档和重复调查只结算一次',()=>{
 let game=new GameSession(2345,world);
 const initialGold=game.state.player.gold;
 game.enter(AREAS['S01-T1']);
 for(const [index,step] of escortSteps.entries()){
  const target=eggRoadTarget(game.state,AREAS)!;
  assert.equal(target.objectId,step.id);
  assert.equal(nextCampaignStage(game.state)?.id,step.id);
  assert.equal(journeyGuidance(game,AREAS)?.destination.objectId,step.id);
  const route=availableRoute(game,AREAS,step.area);
  assert.ok(route,step.id);
  for(const exit of route){
   Object.assign(game.state.player,{x:exit.x,z:exit.z});
   assert.ok(game.travel(exit).some(e=>e.type==='travel'),exit.id);
   game.enter(AREAS[exit.to],exit.entry);
  }
  const area=AREAS[step.area],clue=area.objects.find(o=>o.id===step.id)!;
  if(!index)assert.ok(area.exits.every(exit=>game.exitRequirement(exit)));
  Object.assign(game.state.player,{x:clue.x,z:clue.z});
  game.interact(clue);game.interact(clue);
  assert.ok(game.state.flags[step.id],step.id);
  const snap=game.snapshot();
  validateSnapshot(snap);
  game=GameSession.restore(snap,world);
  game.enter(area,snap.player);
  game.interact(clue);
  const delivered=step.id===EGG_DELIVERY;
  assert.equal(game.state.player.gold-initialGold,delivered?20:5);
  assert.equal(achievementProgress(game.state).FirstJourneyTask,delivered?1:undefined);
 }
 assert.equal(game.state.area,'S09');
 assert.equal(eggRoadTarget(game.state,AREAS),undefined);
 assert.equal(nextCampaignStage(game.state),undefined);
 assert.equal(journeyGuidance(game,AREAS),null);
 assert.equal(journalEntries(game).find(e=>e.id==='chapter:1')?.status,'completed');
 assert.ok(journalEntries(game).every(e=>e.targets.every(t=>AREAS[t.area])));
 assert.ok(game.state.flags[EGG_ORDER]&&game.state.flags[EGG_DELIVERY]);
 validateSnapshot(game.snapshot());
});

test('旧地图全部可达，地形、水岸、室内门和返程落点都留出通道',()=>{
 const ids=Object.keys(AREAS);
 assert.deepEqual([...campaignSourceReachability(Object.values(AREAS)).areas].sort(),ids.sort());
 assert.deepEqual(CAMPAIGN_STAGES.map(stage=>stage.area),['S01-T1','S01','S02','S19','S07','S10','S09']);
 assert.deepEqual(CAMPAIGN_SCENES.map(scene=>scene.area),['S01-T1']);
 for(const area of Object.values(AREAS)){
  const nav=new Navigation(area.width,area.depth,walkable(area).obstacles,true);
  const arrivals=Object.values(AREAS).flatMap(a=>a.exits.filter(e=>e.to===area.id).map(e=>({...e.entry,id:e.id})));
  for(const p of [...area.objects,...area.enemies,...area.exits,...arrivals]){
   assert.ok(!nav.blocked(p,.32)&&nav.path(area.spawn,p).length,area.id+' '+p.id);
  }
  nav.dispose();
 }
});

test('从磨坊穿过地窖，石门从里开启，读档后可原路回到磨坊',()=>{
 let game=new GameSession(333,world);
 const cross=(to:string)=>{
  const gate=AREAS[game.state.area].exits.find(e=>e.to===to)!;
  Object.assign(game.state.player,{x:gate.x,z:gate.z});
  assert.ok(game.travel(gate).some(e=>e.type==='travel'),gate.id);
  game.enter(AREAS[to],gate.entry);
 };
 const door=AREAS.S17.exits.find(e=>e.to==='U1-02')!;
 game.enter(AREAS.S17,door);
 assert.ok(game.exitRequirement(door));
 assert.ok(!game.travel(door).some(e=>e.type==='travel'));
 game.enter(AREAS.S07);
 cross('U1-01');cross('U1-02');cross('S17');
 const snap=game.snapshot();
 game=GameSession.restore(snap,world);game.enter(AREAS.S17,snap.player);
 assert.equal(game.exitRequirement(door),null);
 cross('U1-02');cross('U1-01');cross('S07');
 assert.equal(game.state.area,'S07');
 assert.ok(!game.state.flags['egg-road-rope']);
 assert.equal(game.state.player.gold,0);
});

test('从支路提前到磨坊或营地，不能跳过护送凭证或提前结算',()=>{
 const game=new GameSession(888,world);
 for(const id of ['S08','S20','S10']){
  game.enter(AREAS[id]);
  const gate=AREAS[id].exits.find(e=>e.to==='S09')!;
  assert.ok(game.exitRequirement(gate));
 }
 for(const id of ['S07','S09']){
  const area=AREAS[id],clue=area.objects.find(o=>o.id.startsWith('egg-road-'))!;
  game.enter(area,clue);game.interact(clue);
  assert.ok(!game.state.flags[clue.id]);
  assert.equal(game.state.player.gold,0);
 }
});

test('鹿角湾栈桥显示白鹿，解救后读档只保留另一处渡绳',()=>{
 const bay=AREAS.S02,slate=!!getMapArt(bay).fixtures;
 const stag=bay.objects.find(o=>o.id==='egg-road-bridge')!,rope=bay.objects.find(o=>o.id==='s02-rope')!;
 const stagKey=interactionArt(stag,slate).key,ropeKey=interactionArt(rope,slate).key;
 assert.equal(stagKey,'wayside-white-stag');
 assert.equal(ropeKey,'wayside-mooring');
 const {sprites}=JSON.parse(readFileSync(join(__dirname,'../assets/resources/flat2d/terrain-v1/manifest.json'),'utf8'));
 assert.equal(sprites[stagKey].image,'wayside-v1');
 assert.notDeepEqual(sprites[stagKey].rect,sprites[ropeKey].rect);
 const game=new GameSession(146,world);
 for(const step of escortSteps.slice(0,2)){
  const area=AREAS[step.area],clue=area.objects.find(o=>o.id===step.id)!;
  game.enter(area,clue);game.interact(clue);
 }
 game.enter(bay,stag);
 assert.ok(game.interactionVisible(stag)&&game.interactionAvailability(stag).available);
 game.interact(stag);
 assert.ok(!game.interactionVisible(stag));
 assert.equal(eggRoadTarget(game.state,AREAS)?.objectId,'egg-road-tracks');
 const restored=GameSession.restore(decodeJourneySnapshot(encodeJourneySnapshot(game.snapshot())),world);
 assert.ok(!restored.interactionVisible(stag)&&restored.interactionVisible(rope));
});

test('全景版护送存档迁回旧码头，保留委托、订金、猎群和检查点',()=>{
 const game=new GameSession(145,world);
 for(const step of escortSteps.slice(0,2)){
  const area=AREAS[step.area],clue=area.objects.find(o=>o.id===step.id)!;
  game.enter(area,clue);game.interact(clue);
 }
 game.enter(AREAS.S02);
 const disk=encodeJourneySnapshot(game.snapshot());
 // The two builds share the same story flags, but the saved positions are incompatible.
 const panorama=JSON.parse(JSON.stringify(disk).replace(/S01(?!-T)/g,'S31').replace(/S02/g,'S32'));
 Object.assign(panorama.player,{x:-63,z:20});
 panorama.checkpoint={area:'S32',x:-63,z:20};
 const saved=JSON.stringify(panorama);
 const restored=GameSession.restore(decodeJourneySnapshot(panorama),world);
 const s=restored.state;
 assert.equal(JSON.stringify(panorama),saved);
 assert.equal(s.area,'S02');
 assert.deepEqual(s.checkpoint,{area:'S02',...AREAS.S02.spawn});
 assert.equal(s.player.x,s.checkpoint.x);assert.equal(s.player.z,s.checkpoint.z);
 assert.ok(s.flags['checkpoint:S02']&&s.flags[EGG_ORDER]&&s.flags['egg-road-cart']);
 assert.equal(s.player.gold,5);
 assert.equal(eggRoadTarget(s,AREAS)?.objectId,'egg-road-bridge');
 assert.ok(s.enemies.length>0);
 assert.deepEqual(s.enemies.map(e=>e.id),game.state.enemies.map(e=>e.id));
 const again=GameSession.restore(decodeJourneySnapshot(encodeJourneySnapshot(restored.snapshot())),world);
 assert.equal(again.state.area,'S02');
 assert.equal(again.state.player.gold,5);
});

test('不迁移旧主线存档，也不接受已经撤下的地图',()=>{
 const game=new GameSession(777,world);
 game.enter(AREAS['S01-T1']);
 const old=game.snapshot();
 delete old.receipts['campaign:egg-road:v2'];
 assert.throws(()=>GameSession.restore(old,world));
 const foreign=game.snapshot();
 foreign.area='S32';
 assert.throws(()=>GameSession.restore(foreign,world));
});

test('与弥菈本人确认委托和桌面接单共用一次订金',()=>{
 const game=new GameSession(2345,world),inn=AREAS['S01-T1'];
 const mira=inn.objects.find(o=>o.id==='t1-mira')!,order=inn.objects.find(o=>o.id===EGG_ORDER)!;
 game.enter(inn,mira);
 game.interact(mira);
 assert.equal(game.state.dialogue?.id,'escort');
 game.choose('accept');
 assert.equal(game.state.player.gold,5);
 Object.assign(game.state.player,{x:order.x,z:order.z});
 game.interact(order);
 assert.equal(game.state.player.gold,5);
});

test('伙伴互动和护送路径在实景中可达',()=>{
 for(const original of Object.values(AREAS).filter(a=>stops.some(stop=>stop.id===a.id))){
  const area=walkable(original),nav=new Navigation(area.width,area.depth,area.obstacles,true);
  for(const step of PET_JOURNEY_STEPS.filter(o=>o.area===area.id)){
   let prev=step.point;
   assert.ok(nav.path(area.spawn,prev).length,step.id);
   for(const p of [step.point,...step.switches,...step.spawnPoints,...step.route]){
    assert.ok(!nav.blocked(p,.42),step.area+' '+step.id+' '+JSON.stringify(p));
    if(step.kind==='escort')assert.ok(nav.visible(prev,p,.38),step.area+' '+step.id+' '+JSON.stringify(p));
    prev=p;
   }
  }
  nav.dispose();
 }
});

test('新旅程既不读取也不覆盖旧存档槽',()=>{
 const keys:string[]=[],memory=new Map<string,string>();
 const storage={getItem:(k:string)=>{keys.push(k);return memory.get(k)??null;},setItem:(k:string,v:string)=>{keys.push(k);memory.set(k,v);},keys:()=>[...memory.keys()]};
 const oldKey='sword-fire.campaign90-v1.a';
 memory.set(oldKey,'old-journey');
 const store=new SaveStore(storage);
 assert.ok(!store.load(world).session);
 const game=new GameSession(254,world);
 game.enter(AREAS['S01-T1']);
 assert.ok(store.write(game).ok);
 assert.equal(new SaveStore(storage).load(world).session?.state.area,'S01-T1');
 assert.ok(keys.every(k=>k.startsWith(CAMPAIGN_SAVE_PREFIX+'.')));
 assert.equal(memory.get(oldKey),'old-journey');
});

for(const family of ['WAR','BOW','FIR','THU'])test(family+' 只开启一次自动，从酒吧沿完整道路战斗、调查、转场、交差',()=>{
 let nav:Navigation;
 const query={
  move:(p:{x:number;z:number},d:{x:number;z:number},radius=.32)=>{
   let {x,z}=p;
   if(!nav.blockedAt(x+d.x,z,radius))x+=d.x;
   if(!nav.blockedAt(x,z+d.z,radius))z+=d.z;
   return {x,z};
  },
  height:()=>0,visible:(a:any,b:any,r=.1)=>nav.visible(a,b,r),path:(a:any,b:any)=>nav.path(a,b),
 };
 const game=new GameSession(217,query),auto=new Automation(),s=game.state,visited:string[]=[];
 const enter=(id:string,p?:{x:number;z:number})=>{
  const area=walkable(AREAS[id]);
  nav?.dispose();nav=new Navigation(area.width,area.depth,area.obstacles,true);
  game.enter(area,p??area.spawn);auto.refreshArea();visited.push(id);
  for(const spawn of area.enemies)assert.ok(!nav.blocked(spawn,.42),spawn.id);
 };
 enter('S01-T1');game.setMovementSpeed(5);
 for(const cmd of ['profession','family:'+family,'weapon','roll'])assert.ok(game.advanceOpening(cmd));
 assert.ok(game.claimOpeningWeapon());assert.ok(game.advanceOpening('start'));
 game.campaign.tick();
 for(const scene of game.campaign.pending())game.campaign.finish(scene.id);
 auto.setMode('quest');
 let metres=0,started=s.time;
 const dt=.05;
 for(let i=0;i<12000&&auto.active;i++){
  const step=auto.update(game,query,AREAS,dt);
  if(step.pickup)game.pickupLoot(step.pickup);
  if(step.prepare)game.allocateAutomaticProgression();
  if(step.equip)game.equip(step.equip.item,step.equip.slot);
  if(step.interact)game.interact(AREAS[s.area].objects.find(o=>o.id===step.interact)!);
  if(step.waypoint)throw Error('首次出发不应提前传送 '+step.waypoint);
  if(step.travel){
   const area=s.area;
   console.log(area,Math.round(metres),'m',Math.round(s.time-started),'s',s.enemies.filter(e=>e.hp<=0).length,'kills',s.player.hp,'hp',s.progression.level,'lv');
   if(area==='S01')assert.ok(s.enemies.every(e=>e.hp===e.maxHp),'野兽留在镇外，办事和出镇不引战');
   else if(stops.find(stop=>stop.id===area)?.packs.length){
    assert.ok(metres>=90,area+' 路程不足');
    assert.ok(s.enemies.some(enemy=>enemy.hp<=0),area+' 未接敌');
   }
   assert.ok(game.travel(step.travel).some(e=>e.type==='travel'),area+' 转场');
   enter(s.area,step.travel.entry);metres=0;started=s.time;continue;
  }
  const {x,z}=s.player;
  game.advance(dt,step.input);
  metres+=Math.hypot(s.player.x-x,s.player.z-z);
 }
 nav!.dispose();
 assert.ok(s.flags[EGG_DELIVERY],JSON.stringify({area:s.area,pos:[s.player.x,s.player.z],hp:s.player.hp,objective:game.questObjective(),mode:auto.mode,status:auto.status,seconds:s.time}));
 assert.deepEqual(visited.filter(id=>escortSteps.some(step=>step.area===id)),escortSteps.map(step=>step.area));
 assert.equal(new Set(visited).size,visited.length,'主线不需要折返');
 assert.ok(metres>=48);
 assert.equal(auto.taskState,'completed',auto.status);
 validateSnapshot(game.snapshot());
});
