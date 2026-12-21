import {MAIN_STORY_BOSS_PACKS} from '../assets/scripts/data/chapters/MainStoryBosses';
import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
import {availableRoute} from '../assets/scripts/automation/common/AutomationRoute';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {escortSteps,stops} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import {achievementProgress} from '../assets/scripts/achievements/common/AchievementProgress';
import {campaignSourceReachability} from '../assets/scripts/data/progression/CampaignExperience';
import {decodeJourneySnapshot,encodeJourneySnapshot} from '../assets/scripts/persistence/common/JourneySnapshot';
import {SaveStore,CAMPAIGN_SAVE_PREFIX} from '../assets/scripts/persistence/common/SaveStore';
import {PET_JOURNEY_STEPS,petJourneyStep,petJourneyStepsIn} from '../assets/scripts/data/pets/PetJourneys';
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
import {CHECKPOINTS} from '../assets/scripts/shared/QuickData';
import {startCheckpoint} from '../assets/scripts/debug/common/QuickJourney';
import {chapterForArea} from '../assets/scripts/data/journey/ChapterJourney';
import {cumulativeXp,CHAPTER_THREE_OPEN} from '../assets/scripts/data/progression/CampaignProgression';
import {BORDER_RULE,CAMPAIGN_STAGES,nextCampaignStage} from '../assets/scripts/data/journey/CampaignStages';
import {journeyGuidance} from '../assets/scripts/journey/common/JourneyGuide';
import {eggRoadTarget,EGG_ORDER,EGG_DELIVERY} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import type {AreaDef} from '../assets/scripts/core/Contracts';

const world={move:(p:{x:number;z:number},d:{x:number;z:number})=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
function walkable(area:AreaDef){
 return {...area,obstacles:[...area.obstacles,...getTerrain(area).barriers]};
}

test('猎群与首领的起始位置保持至少 20 米间隔',()=>{
 let pairs=0;
 for(const area of Object.values(AREAS)){
  for(const boss of area.enemies.filter(e=>e.bossId)){
   for(const member of area.enemies.filter(e=>e.respawnSeconds)){
    pairs++;
    assert.ok(Math.hypot(member.x-boss.x,member.z-boss.z)>=20,area.id+' '+member.id);
   }
  }
 }
 assert.ok(pairs>0);
});

test('从镇街到关外，经过中转路口、读档和重复调查只结算一次',()=>{
 let game=new GameSession(2345,world);
 let initialGold=game.state.player.gold;
 const gate=AREAS.S09.exits.find(e=>e.to==='H01')!;
 game.enter(AREAS['S01-T1']);
 for(const [index,step] of escortSteps.entries()){
  assert.ok(game.exitRequirement(gate));
  assert.equal(availableRoute(game,AREAS,'H01'),null);
  const target=eggRoadTarget(game.state,AREAS)!;
  assert.equal(target.enemyId??target.objectId,step.guard?.spawn??step.id);
  assert.equal(nextCampaignStage(game.state)?.id,step.id);
  const destination=journeyGuidance(game,AREAS)?.destination;
  assert.equal(destination?.enemyId??destination?.objectId,step.guard?.spawn??step.id);
  const route=availableRoute(game,AREAS,step.area);
  assert.ok(route,step.id);
  for(const exit of route){
   Object.assign(game.state.player,{x:exit.x,z:exit.z});
   assert.ok(game.travel(exit).some(e=>e.type==='travel'),exit.id);
   game.enter(AREAS[exit.to],exit.entry);
  }
  const area=AREAS[step.area],clue=area.objects.find(o=>o.id===step.id)!;
  if(step.guard){
   const entry=journalEntries(game).find(e=>e.id==='stage:'+step.id)!;
   const rewards=entry.sections.filter(s=>s.id==='reward'||s.id==='first-clear');
   assert.equal(rewards.length,1);
   assert.ok(rewards[0].text.includes(String(step.guard.xp)));
   const before=game.state.player.gold;
   Object.assign(game.state.player,{x:clue.x,z:clue.z});
   game.interact(clue);
   assert.ok(!game.state.flags[step.id]);
   const enemy=game.state.enemies.find(e=>e.id===step.guard!.spawn)!;
   assert.equal(enemy.bossId,step.guard.id);
   enemy.hp=0;
   game.advance(.05,{x:0,z:0});
   for(const id of [...game.bossLoot.waitingDice])game.bossLoot.claimDice(id);
   initialGold+=game.state.player.gold-before;
   assert.equal(game.state.progression.xpReceipts['enemy:'+step.area+':'+enemy.id],step.guard.xp);
   assert.equal(journeyGuidance(game,AREAS)?.destination.objectId,step.id);
  }
  if(!index)assert.ok(area.exits.every(exit=>game.exitRequirement(exit)));
  Object.assign(game.state.player,{x:clue.x,z:clue.z});
  game.interact(clue);game.interact(clue);
  assert.ok(game.state.flags[step.id],step.id);
  assert.equal(game.state.progression.totalXp,step.targetXp,step.id);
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
 const disk=encodeJourneySnapshot(game.snapshot());
 game=GameSession.restore(decodeJourneySnapshot(disk),world);
 game.enter(AREAS.S09,game.state.player);
 // This fixture skipped all field combat, optional investigations and patrols.
 assert.equal(game.state.progression.totalXp,escortSteps[escortSteps.length-1].targetXp);
 assert.ok(game.state.progression.level<11);
 assert.match(game.exitRequirement(gate)!,/11/);
 const missing=cumulativeXp(11)-game.state.progression.totalXp;
 assert.ok(game['gainExperience']('fixture:optional-routes',missing));
 assert.equal(game.state.progression.level,11);
 assert.ok(game.state.flags['highland:nailos-key']);
 assert.equal(nextCampaignStage(game.state)?.id,'c2-front');
 assert.equal(game.state.player.gold-initialGold,20);
 assert.equal(game.exitRequirement(gate),null);
 assert.equal(availableRoute(game,AREAS,'B02'),null);
 Object.assign(game.state.player,{x:gate.x,z:gate.z});
 assert.ok(game.travel(gate).some(e=>e.type==='travel'));
 game.enter(AREAS.H01,gate.entry);
 assert.equal(journeyGuidance(game,AREAS)?.destination.area,'H01');
 assert.equal(journalEntries(game).find(e=>e.id==='chapter:1')?.status,'completed');
 assert.ok(journalEntries(game).every(e=>e.targets.every(t=>AREAS[t.area])));
 assert.ok(game.state.flags[EGG_ORDER]&&game.state.flags[EGG_DELIVERY]);
 validateSnapshot(game.snapshot());
});

test('旧护送存档按既有进度续接，交差后可回访首领且不重复获得主线经验',()=>{
 function original(delivered:boolean){
  const game=new GameSession(618,world);
  game.enter(AREAS[delivered?'S09':'S07']);
  if(delivered)game['gainExperience']('old-delivery',10600);
  const s=game.snapshot();
  delete s.receipts[BORDER_RULE];
  const original=['order','cart','bridge','tracks','rope',...(delivered?['gate','delivery']:[])];
  for(const key of original){
   const step=escortSteps.find(step=>step.id==='egg-road-'+key)!;
   s.receipts['journey:stage:'+step.id]=s.receipts['interaction:'+step.area+':'+step.id]=s.flags[step.id]=true;
  }
  if(delivered){
   s.flags['highland:nailos-key']=s.flags['journey:chapter:1:complete']=true;
   s.progression.xpReceipts['journey:stage:'+EGG_DELIVERY]=s.progression.xpReceipts['old-delivery'];
   delete s.progression.xpReceipts['old-delivery'];
  }
  return s;
 }
 const partial=original(false),resumed=GameSession.restore(partial,world);
 assert.equal(nextCampaignStage(resumed.state)?.id,'egg-road-birch');
 assert.equal(resumed.state.progression.totalXp,355);
 assert.equal(GameSession.restore(resumed.snapshot(),world).state.progression.totalXp,355);
 assert.equal(partial.progression.totalXp,0);
 const disk=encodeJourneySnapshot(original(true));
 // The disk format stores the IDs alone. Old S10 guards have no definitions now.
 const guards=[0,1,2].flatMap(i=>Array.from({length:i===2?3:2},(_,j)=>({id:'hunt-S10-'+i+'-'+j})));
 disk.encounters.S10=guards;
 disk.flags['visited:S10']=true;
 const completed=GameSession.restore(decodeJourneySnapshot(disk),world);
 assert.deepEqual(completed.state.encounters.S10,[]);
 disk.encounters.S10.push({id:'hunt-S10-2-3'});
 assert.throws(()=>decodeJourneySnapshot(disk),/Missing enemy spawn/);
 assert.equal(nextCampaignStage(completed.state)?.id,'c2-front');
 assert.ok(completed.journey.chapters()[0].complete);
 assert.ok(!completed.state.receipts['journey:boss:1']);
 for(const step of escortSteps)if(step.guard){
  completed.enter(AREAS[step.area]);
  const enemy=completed.state.enemies.find(e=>e.id===step.guard!.spawn)!;
  assert.ok(enemy?.hp>0);
  enemy.hp=0;completed.advance(.05,{x:0,z:0});
  for(const key of [...completed.bossLoot.waitingDice])completed.bossLoot.claimDice(key);
  assert.equal(completed.state.progression.totalXp,10600);
  validateSnapshot(completed.snapshot());
 }
 const duplicate=completed.snapshot();
 duplicate.receipts['journey:stage:egg-road-birch']=true;
 assert.throws(()=>validateSnapshot(duplicate));
});

test('旧技能栏只补新开放的免费等级，保留既有强化与未分配点',()=>{
 const game=new GameSession(501,world);game.enter(AREAS.S01);
 game['gainExperience']('fixture:3',cumulativeXp(3));
 // The old kit could spend the first point on the opener only.
 assert.ok(game.applySkillPlan({...game.state.progression.learned,WAR_01:2,WAR_02:1,WAR_03:1}));
 const s=game.snapshot();delete s.receipts[BORDER_RULE];
 for(const id of ['WAR_02','WAR_03','BOW_02','BOW_07','FIR_04','FIR_03','THU_02','THU_06'])s.progression.learned[id]=0;
 s.combat.activeSlots=['WAR_01',null,null,null];
 const saved=structuredClone(s);
 const restored=GameSession.restore(s,world);
 assert.deepEqual(restored.state.combat.activeSlots,['WAR_01','WAR_02','WAR_03',null]);
 assert.equal(restored.state.progression.learned.WAR_01,s.progression.learned.WAR_01);
 assert.equal(restored.state.progression.skillPoints,s.progression.skillPoints);
 assert.deepEqual(s,saved);
 validateSnapshot(restored.snapshot());
 const bad=restored.snapshot();bad.progression.learned.WAR_02=0;
 assert.throws(()=>validateSnapshot(bad));
});

test('暗仓两支猎群分守南侧地窖和东侧矿廊，进场不会同时引来两群',()=>{
 const enemies=AREAS['U1-01'].enemies.filter(e=>e.packId);
 assert.equal(enemies.length,16);
 assert.equal(new Set(enemies.map(e=>e.packId)).size,2);
 for(const a of enemies)for(const b of enemies)if(a.packId!==b.packId)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>30);
});

test('实际猎群每波六近两远，矿廊与护送沿线整群出场，各成员可达',()=>{
 let packs=0;
 for(const area of Object.values(AREAS)){
  const guards=area.enemies.filter(e=>e.respawnSeconds&&e.packId);
  if(!guards.length)continue;
  const nav=new Navigation(area.width,area.depth,walkable(area).obstacles,true);
  try{
   for(const id of new Set(guards.map(e=>e.packId))){
    const group=guards.filter(e=>e.packId===id);
    assert.equal(group.length,8,id);
    assert.equal(group.filter(e=>e.kind==='archer').length,2,id);
    assert.equal(group.filter(e=>e.kind==='raider').length,6,id);
    for(const member of group){
     assert.ok(group.every(e=>Math.hypot(e.x-member.x,e.z-member.z)<8),member.id);
     assert.ok(!nav.blocked(member,.5)&&nav.path(area.spawn,member).length,member.id);
     assert.equal(member.respawnSeconds,300);
    }
    packs++;
   }
  }finally{nav.dispose();}
 }
 assert.ok(packs>0);
 assert.equal(AREAS['U1-03'].enemies.filter(e=>e.packId&&e.level===7).length,16);
 assert.equal(AREAS.S07.enemies.filter(e=>e.packId).length,24);
});

test('跨区解锁的首领在回访落点立即可见，避免自动任务先去别处再传回来',()=>{
 for(const pack of MAIN_STORY_BOSS_PACKS.filter(pack=>pack.requires.length)){
  const game=new GameSession(317,world),s=game.state,area=AREAS[pack.area],id=pack.enemies[0].id;
  game.enter(area);
  assert.ok(!s.enemies.some(e=>e.id===id),id+' 未到解锁阶段');
  game.enter(AREAS.S01);
  for(const flag of pack.requires)s.flags[flag]=true;
  game.enter(area,area.spawn,true);
  assert.equal(s.enemies.filter(e=>e.id===id&&e.hp>0).length,1,id+' 第一帧之前');
  const enemy=s.enemies.find(e=>e.id===id)!;
  enemy.hp=0;enemy.phase='dead';s.receipts['kill:'+area.id+':'+id]=true;
  game.enter(AREAS.S01);game.enter(area,area.spawn,true);
  assert.equal(s.enemies.filter(e=>e.id===id&&e.hp>0).length,0,id+' 已击败不再生成');
 }
});

test('第一章三场首胜都能找到重战入口，后续章节的可选挑战不替换主线目标',()=>{
 for(const step of escortSteps)if(step.guard){
  const area=AREAS[step.area];
  assert.equal(area.objects.filter(o=>o.action==='growing_rematch'&&o.eventId===step.guard!.spawn).length,1);
 }
 for(const [checkpoint,area] of [['highland-workers@12','H05'],['u107-pressure@19','U1-07'],['u204-recipe@24','U2-03'],['river-reeds@27','B14']]){
  const node=CHECKPOINTS.find(n=>n.id===checkpoint)!;
  const game=startCheckpoint(node,'BOW',world);game.enter(AREAS[node.area],game.state.player);
  const stage=nextCampaignStage(game.state)!;
  const row=journalEntries(game).find(entry=>entry.id==='stage:'+stage.id)!;
  assert.ok(row.targets.some(t=>t.area===area&&t.status==='available'),checkpoint);
  assert.equal(row.actions.filter(a=>a.primary).length,1);
  assert.equal(nextCampaignStage(game.state)?.id,stage.id);
 }
});

test('赫拉格首胜仍须交接，交接后可往返河湾与深城，归帆镇收尾后主线停止',()=>{
 const load=(id:string)=>{
  const node=CHECKPOINTS.find(n=>n.id===id)!;
  const game=startCheckpoint(node,'BOW',world);
  game.enter(AREAS[node.area],game.state.player);
  const restored=GameSession.restore(decodeJourneySnapshot(encodeJourneySnapshot(game.snapshot())),world);
  restored.enter(AREAS[node.area],restored.state.player);
  return restored;
 };
 const before=load('c2-hrag-aftermath@20');
 assert.equal(before.state.receipts['journey:boss:2'],true);
 assert.equal(availableRoute(before,AREAS,'B02'),null);
 assert.equal(availableRoute(before,AREAS,'U2-05'),null);
 assert.ok(!before.fastTravelAvailability(AREAS.B02).available);
 const after=load('river-wind@20');
 assert.equal(nextCampaignStage(after.state)?.id,'c3-wind');
 assert.ok(availableRoute(after,AREAS,'H01'));
 assert.equal(availableRoute(after,AREAS,'B10'),null);
 const final=load('complete@30');
 assert.equal(nextCampaignStage(final.state),undefined);
 assert.equal(final.state.receipts['journey:boss:3'],true);
 assert.equal(final.state.progression.level,30);
 assert.ok(final.journey.isWaitingForMainStory());
 assert.equal(final.journey.canResumeNewMainStory(),false);
 assert.ok(availableRoute(final,AREAS,'S09'));
 assert.ok(final.journey.chapters().filter(c=>c.available).every(c=>c.complete));
});

test('旧地图全部可达，地形、水岸、室内门和返程落点都留出通道',()=>{
 const ids=Object.keys(AREAS).filter(id=>chapterForArea(id)>0);
 assert.deepEqual([...campaignSourceReachability(Object.values(AREAS)).areas].sort(),ids.sort());
 assert.deepEqual(CAMPAIGN_STAGES.filter(s=>s.chapter===1).map(stage=>stage.area),['S01-T1','S01','S02','S19','S05','S07','U1-01','U1-11','U1-03','S13','S12','S11','S10','S09']);
 assert.deepEqual([...new Set(CAMPAIGN_STAGES.map(stage=>stage.chapter))],CHAPTER_THREE_OPEN?[1,2,3]:[1,2]);
 for(const stage of CAMPAIGN_STAGES)for(const action of stage.actions){
  const area=AREAS[action.area];
  assert.ok(area,stage.id+' '+action.area);
  if(action.eventId)assert.ok(area.objects.some(o=>o.eventId===action.eventId),action.eventId);
  if(action.taskId)assert.ok(area.objects.some(o=>o.eventId===action.taskId),action.taskId);
  if(action.bossId)assert.ok(area.enemies.some(e=>e.bossId===action.bossId),action.bossId);
 }
 assert.deepEqual(CAMPAIGN_SCENES.filter(s=>s.chapter===1).map(scene=>scene.area),['S01-T1']);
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

test('仅接受当前格式，拒绝旧全景地图、旧规则及缺失商人库存的存档',()=>{
 const game=new GameSession(145,world);
 game.enter(AREAS.S02);
 const disk=encodeJourneySnapshot(game.snapshot());
 const panorama=JSON.parse(JSON.stringify(disk).replace(/S02/g,'S32'));
 const saved=JSON.stringify(panorama);
 assert.throws(()=>GameSession.restore(decodeJourneySnapshot(panorama),world));
 assert.equal(JSON.stringify(panorama),saved);
 const incomplete=structuredClone(disk);
 delete incomplete.merchantStock[Object.keys(incomplete.merchantStock)[0]];
 assert.throws(()=>GameSession.restore(decodeJourneySnapshot(incomplete),world));
 const old=game.snapshot();
 delete old.receipts['campaign:egg-road:v3'];
 old.receipts['campaign:egg-road:v2']=true;
 assert.throws(()=>GameSession.restore(old,world));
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

test('分图读取伙伴步骤保留原顺序及实景坐标，离开任务区域不沿用上张图',()=>{
 for(const area of new Set(PET_JOURNEY_STEPS.map(step=>step.area))){
  const expected=PET_JOURNEY_STEPS.filter(step=>step.area===area),local=petJourneyStepsIn(area);
  assert.equal(local.length,expected.length);
  expected.forEach((step,i)=>{assert.equal(local[i],step);assert.equal(petJourneyStep(step.id),step);});
 }
 assert.deepEqual(petJourneyStepsIn('S01-T1'),[]);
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
 const oldKey='sword-fire.egg-road-v2.a';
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
 const enter=(id:string,p?:{x:number;z:number},fast=false)=>{
  const area=walkable(AREAS[id]);
  nav?.dispose();nav=new Navigation(area.width,area.depth,area.obstacles,true);
  game.enter(area,p??area.spawn,fast);if(fast)game.completeFastTravel(true);auto.refreshArea();visited.push(id);
  for(const spawn of area.enemies)assert.ok(!nav.blocked(spawn,.42),spawn.id);
 };
 enter('S01-T1');game.setMovementSpeed(5);
 for(const cmd of ['profession','family:'+family,'weapon','roll'])assert.ok(game.advanceOpening(cmd));
 assert.ok(game.claimOpeningWeapon());assert.ok(game.advanceOpening('start'));
 game.campaign.tick();
 for(const scene of game.campaign.pending())game.campaign.finish(scene.id);
 auto.setMode('quest');
 let metres=0,started=s.time;
 const delivered:string[]=[];
 const dt=.05;
 for(let i=0;i<145000&&auto.active&&!s.flags[EGG_DELIVERY];i++){
  for(const id of [...game.bossLoot.waitingDice])game.bossLoot.claimDice(id);
  const step=auto.update(game,query,AREAS,dt);
  if(step.pickup)game.pickupLoot(step.pickup);
  if(step.prepare)game.allocateAutomaticProgression();
  if(step.equip)game.equip(step.equip.item,step.equip.slot);
  if(step.interact){
   const object=AREAS[s.area].objects.find(o=>o.id===step.interact)!;
   game.interact(object);
   if(escortSteps.some(step=>step.id===object.id)&&s.flags[object.id])delivered.push(object.id);
  }
  if(step.waypoint){
   assert.ok(visited.includes(step.waypoint),'只能传送回已经到过的地点');
   assert.ok(game.fastTravel(AREAS[step.waypoint]));
   enter(step.waypoint,{x:s.player.x,z:s.player.z},true);metres=0;started=s.time;continue;
  }
  if(step.travel){
   const area=s.area;
   console.log(area,Math.round(metres),'m',Math.round(s.time-started),'s',s.enemies.filter(e=>e.hp<=0).length,'kills',s.player.hp,'hp',s.progression.level,'lv');
   if(area==='S01'&&visited.filter(id=>id===area).length===1)assert.ok(s.enemies.every(e=>e.hp===e.maxHp),'野兽留在镇外，办事和出镇不引战');
   else if(visited.filter(id=>id===area).length===1&&stops.find(stop=>stop.id===area)?.packs?.length){
    assert.ok(metres>=40,area+' 路程不足');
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
 assert.deepEqual(delivered,escortSteps.map(step=>step.id));
 assert.ok(s.progression.level>=10);
 assert.ok((s.receipts['battle:daily:earned'] as number)>1000,'巡猎在初始的一千点之后仍有收益');
 assert.ok(visited.length<160,'不应在两个已清空的猎场之间重复传送');
 for(const step of escortSteps)if(step.guard)assert.ok(s.flags['boss_defeated:'+step.guard.id],step.guard.name);
 assert.equal(s.combat.activeSlots.filter(Boolean).length,4);
 assert.ok(s.combat.ultimate);
 assert.ok(metres>=48);
 assert.equal(nextCampaignStage(s)?.id,'c2-front');
 assert.ok(auto.active,auto.status);
 const next=journeyGuidance(game,AREAS)!;
 if(s.progression.level<11){
  assert.ok(s.progression.totalXp<cumulativeXp(11));
  assert.ok(next.kind==='hunt'||next.destination.explorationSource);
 }else assert.equal(next.destination.area,'H01');
 validateSnapshot(game.snapshot());
});
