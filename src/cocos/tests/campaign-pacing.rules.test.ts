import test from 'node:test';
import assert from 'node:assert/strict';
import {MAIN_STORY_BOSSES,mainStoryBossExperience} from '../assets/scripts/chapters/data/MainStoryBosses';
import {GameSession} from '../assets/scripts/core/GameSession';
import type {AreaDef,WorldQuery} from '../assets/scripts/core/Contracts';
import {AREAS} from '../assets/scripts/world/data/WorldData';
import {CAMPAIGN_CHAPTER_BUDGETS,CAMPAIGN_PACING,CAMPAIGN_PATROL_KEY,CHAPTER_FIELD_ROUTE_KEY,CHAPTER_EXPEDITION_KEY,CHAPTER_DAILY_BALANCE_KEY,CHAPTER_STORY_BALANCE_KEY,campaignPacingKey} from '../assets/scripts/progression/data/CampaignProgression';
import {campaignExperienceQuote,campaignExperienceSources,campaignExperienceView,campaignStageExperienceView,validateCampaignExperienceReceipts} from '../assets/scripts/progression/data/CampaignExperience';
import {CAMPAIGN_STAGES,campaignStageActions} from '../assets/scripts/journey/data/CampaignStages';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {campaignSourceMaterials} from '../assets/scripts/progression/common/CampaignRewards';
import {CAMPAIGN_EVENTS} from '../assets/scripts/campaign/data/CampaignEvents';
import {H03_EQUIPMENT_OPTIONS,isRegularEquipmentLoot} from '../assets/scripts/equipment/data/Equipment';
import {LOOT_POLICY,REGIONAL_LOOT_POOLS} from '../assets/scripts/campaign/data/CampaignLoot';
import {pacingFightEnemies} from '../assets/scripts/campaign/data/EarlyChapterContent';
import {campaignPatrolMembers} from '../assets/scripts/chapters/chapter-02/data/ChapterPatrols';
import {campaignPrerequisiteTargets} from '../assets/scripts/campaign/common/CampaignNavigation';
import {chestById,chestObjectId,clueObjectId,trailById} from '../assets/scripts/treasure/data/TreasureCatalog';
import {HIGHLAND_ERRAND_BOARD,HIGHLAND_ERRAND_XP} from '../assets/scripts/chapters/chapter-02/common/HighlandErrands';
import {HIGHLAND_BLUEPRINT_CACHES,HIGHLAND_PATROL_RECORD} from '../assets/scripts/chapters/chapter-02/data/HighlandBlueprints';
import {HIGHLAND_PATROL_BLUEPRINT_FORGE,HIGHLAND_PATROL_RECIPE_ROUNDS} from '../assets/scripts/chapters/chapter-02/common/HighlandPatrol';
import {blueprintCollected,chestReward,highlandBlueprintCount} from '../assets/scripts/treasure/common/TreasureRules';
import {journalEntry,specialQuestNotices} from '../assets/scripts/journey/common/AdventureJournal';
import {CLOCK_QUEST} from '../assets/scripts/equipment/data/GrowingEquipment';

const world:WorldQuery={move:(from,delta)=>({x:from.x+delta.x,z:from.z+delta.z}),visible:()=>true,height:()=>0};
const purse=(game:GameSession)=>({xp:game.state.progression.totalXp,gold:game.state.player.gold,iron:game.state.player.iron,runes:game.state.player.runes,cores:game.state.player.cores});

test('special quest notices follow journal discovery and remove completed objectives',()=>{
 const game=new GameSession(73014,world),s=game.state;
 assert.deepEqual(specialQuestNotices(game),[]);
 assert.equal(journalEntry(game,'side:clock'),null);

 s.flags[CLOCK_QUEST.hidden]=true;
 s.receipts['treasure:lead:oath']='event';
 s.receipts['treasure:lead:highland-balance']='event';
 assert.deepEqual(specialQuestNotices(game).map(({id,artifact})=>[id,artifact]),[['treasure-trail:oath',true],['side:clock',false]]);
 const clock=journalEntry(game,'side:clock')!;
 assert.equal(clock.updates[0].id,CLOCK_QUEST.steps[0]);
 assert.equal(clock.updates[0].status,'current');
 for(const notice of specialQuestNotices(game))assert.ok(journalEntry(game,notice.id),'the prompt has an actual journal destination');

 for(const step of CLOCK_QUEST.steps)s.receipts['campaign:'+step]=true;
 const relic=chestById('godforged-reliquary')!;
 s.treasure!.chests[relic.id]={level:11,style:'WAR',foundBy:'clues',opened:true,method:'key',duplicate:false,left:{iron:4,runes:0,cores:0,healthPotions:0}};
 assert.deepEqual(specialQuestNotices(game),[],'optional materials do not keep an acquired artifact quest in the HUD');

 awardXp(s.progression,'unit:chapter2',cumulativeXp(11));
 game.highlandErrands.patrol.start();
 assert.deepEqual(specialQuestNotices(game).map(({id})=>id),['side:highland-patrol-forge']);
 assert.ok(journalEntry(game,'side:highland-patrol-forge'));
});

test('a started chapter keeps its quoted rewards while the next chapter gains the new fights',()=>{
 const game=new GameSession(73014,world),state=game.state;
 for(const chapter of [1,2])delete state.receipts[campaignPacingKey(chapter)];
 delete state.receipts[CAMPAIGN_PATROL_KEY];delete state.receipts[CHAPTER_FIELD_ROUTE_KEY];delete state.receipts[CHAPTER_EXPEDITION_KEY];delete state.receipts[CHAPTER_DAILY_BALANCE_KEY];
 delete state.receipts[CHAPTER_STORY_BALANCE_KEY];
 game.enter(AREAS.S02);assert.ok(game.journey.complete('border-traces'));
 assert.equal(state.progression.totalXp,102);
 const restored=GameSession.restore(game.snapshot(),world);
 assert.equal(restored.state.progression.totalXp,102);
 assert.equal(restored.state.receipts[campaignPacingKey(1)],undefined);
 assert.equal(restored.state.receipts[campaignPacingKey(2)],true);
 assert.equal(restored.state.receipts[CAMPAIGN_PATROL_KEY],true);
 assert.equal(restored.state.receipts[CHAPTER_FIELD_ROUTE_KEY],true);
 assert.equal(restored.state.receipts[CHAPTER_EXPEDITION_KEY],true);
 assert.equal(restored.state.receipts[CHAPTER_DAILY_BALANCE_KEY],true);
 assert.equal(restored.state.receipts[CHAPTER_STORY_BALANCE_KEY],true);
 restored.enter(AREAS.H04);
 const fight=pacingFightEnemies('c2-quarry-survey',restored.state.receipts);
 assert.equal(fight.length,4);
 assert.ok(fight.every(({id})=>restored.state.enemies.some(enemy=>enemy.id===id&&enemy.hp>0)));
 assert.equal(restored.campaignEventAvailability('c2-quarry-survey',true).available,false);
 assert.deepEqual(campaignPrerequisiteTargets(restored,AREAS,'c2-quarry-survey').map(target=>target.destination.enemyId),fight.map(enemy=>enemy.id));
});

test('leaving the cells to prepare before the exit check does not award the escort XP',()=>{
 const game=new GameSession(73014,world),area=AREAS['U1-05'];
 const exit=area.exits.find(candidate=>candidate.to==='U1-04')!;
 game.enter(area,exit);game.state.flags.workers_released=true;
 assert.ok(game.travel(exit).some(event=>event.type==='travel'));
 assert.equal(game.state.flags.workers_departed,undefined);
 assert.equal(game.state.progression.xpReceipts.M2_XP_1,undefined);
});

test('a chapter already paying fixed-fight rewards keeps them when patrols are introduced',()=>{
 const game=new GameSession(73014,world);
 delete game.state.receipts[CAMPAIGN_PATROL_KEY];delete game.state.receipts[CHAPTER_FIELD_ROUTE_KEY];delete game.state.receipts[CHAPTER_EXPEDITION_KEY];delete game.state.receipts[CHAPTER_DAILY_BALANCE_KEY];
 delete game.state.receipts[CHAPTER_STORY_BALANCE_KEY];
 game.enter(AREAS.H01);assert.ok(game.journey.complete('highland-front'));
 const restored=GameSession.restore(game.snapshot(),world);
 assert.equal(restored.state.receipts[CAMPAIGN_PATROL_KEY],undefined);
 assert.equal(restored.state.progression.xpReceipts['journey:task:highland-front'],302);
 assert.equal(campaignExperienceQuote('journey:stage:v2:c2-evidence',0,restored.state.receipts).amount,1400);
 assert.equal(campaignPatrolMembers('c2-stop-east',restored.state.receipts).length,0);
});

test('a legacy quarry survey can be saved and restored before any chapter-two XP is paid',()=>{
 const game=new GameSession(73014,world);
 delete game.state.receipts[campaignPacingKey(2)];delete game.state.receipts[CAMPAIGN_PATROL_KEY];delete game.state.receipts[CHAPTER_FIELD_ROUTE_KEY];delete game.state.receipts[CHAPTER_EXPEDITION_KEY];delete game.state.receipts[CHAPTER_DAILY_BALANCE_KEY];
 delete game.state.receipts[CHAPTER_STORY_BALANCE_KEY];
 game.enter(AREAS.H04);
 assert.ok(game.chapterTwo.perform('quarry-survey'));
 assert.equal(game.state.progression.totalXp,0);
 const restored=GameSession.restore(game.snapshot(),world);
 assert.equal(restored.state.receipts[CAMPAIGN_PATROL_KEY],undefined);
 assert.equal(restored.state.receipts[campaignPacingKey(2)],undefined);
 GameSession.restore(restored.snapshot(),world);
});

test('a patrol chapter already in progress preserves the previous route and XP',()=>{
 const game=new GameSession(73014,world);
 delete game.state.receipts[CHAPTER_FIELD_ROUTE_KEY];delete game.state.receipts[CHAPTER_EXPEDITION_KEY];delete game.state.receipts[CHAPTER_DAILY_BALANCE_KEY];
 delete game.state.receipts[CHAPTER_STORY_BALANCE_KEY];
 game.enter(AREAS.H01);assert.ok(game.journey.complete('highland-front'));
 const restored=GameSession.restore(game.snapshot(),world);
 assert.equal(restored.state.progression.xpReceipts['journey:task:highland-front'],190);
 assert.equal(restored.state.receipts[CHAPTER_FIELD_ROUTE_KEY],undefined);
 assert.equal(restored.campaignEventAvailability('c2-field-cargo',true).available,false);
 assert.equal(campaignPatrolMembers('c2-pressure-return',restored.state.receipts).filter(member=>member.cycle===2).length,16);
});

test('the new treasure clues stay sealed until the physical mechanism and guards are resolved',()=>{
 const game=new GameSession(73014,world);
 const brief=AREAS.H05.objects.find(o=>o.eventId==='c2-expedition-balance-brief')!;
 const clue=AREAS.H05.objects.find(o=>o.id===clueObjectId('highland-balance-0'))!;
 const next=AREAS.H11.objects.find(o=>o.id===clueObjectId('highland-balance-1'))!;
 const control=AREAS.H11.objects.find(o=>o.eventId==='c2-expedition-balance-control-0')!;
 const enter=(area:AreaDef,point:{x:number;z:number})=>game.enter({...area,enemies:[]},point);
 enter(AREAS.H05,brief);game.state.flags['early:c2-field-hoist']=true;
 assert.equal(game.interactionVisible(clue),false);
 game.interact(brief);
 assert.equal(game.interactionVisible(clue),true);
 enter(AREAS.H05,clue);game.interact(clue);game.choose('leave');
 enter(AREAS.H11,control);
 assert.equal(game.interactionVisible(next),false);
 game.interact(control);game.choose('retry');
 assert.equal(game.state.receipts['campaign:'+control.eventId],undefined);
 assert.equal(game.interactionVisible(next),false);
 if(game.state.dialogue)game.choose('cancel:'+control.eventId);
 assert.equal(game.campaignEventAvailability('c2-expedition-balance-clear-0',true).available,false);
 const forged=game.snapshot();forged.receipts['treasure:clue:highland-balance-1']=true;
 assert.throws(()=>GameSession.restore(forged,world),/寻宝记录/);
});

test('hidden cases guarantee the blueprint and keep a seeded bonus until claimed once',()=>{
 const cache=HIGHLAND_BLUEPRINT_CACHES[0],chestDef=chestById(cache.id)!,trail=trailById(cache.id)!;
 const seeds=Array.from({length:100},(_,i)=>i+1),roll=(seed:number)=>chestReward(seed+1,chestDef,{level:11});
 const seed=seeds.find(seed=>roll(seed).iron===4)!;
 assert.ok(seed);
 assert.ok(seeds.some(seed=>roll(seed).runes===2||roll(seed).cores===1||roll(seed).healthPotions===2));
 let game=new GameSession(seed,world);
 awardXp(game.state.progression,'unit:blueprint-entry',cumulativeXp(11));
 const progress=(rounds:number)=>{game.state.receipts[HIGHLAND_PATROL_RECORD]=JSON.stringify({rounds,areas:[],leg:{area:'H04',kills:{}},cache:0});};
 const enter=(area:string,id:string)=>{
  const def=AREAS[area],object=def.objects.find(o=>o.id===id)!;
  game.enter({...def,enemies:[]},object);game.state.enemies=[];return object;
 };
 const first=trail.clues[0];
 progress(cache.round-1);
 assert.equal(game.interactionVisible(enter(first.area,clueObjectId(first.id))),false);
 progress(cache.round);
 const chest=enter(cache.area,chestObjectId(cache.id));
 assert.equal(game.interactionVisible(chest),false);
 for(const clue of trail.clues){
  game.interact(enter(clue.area,clueObjectId(clue.id)));game.choose('leave');
  assert.equal(highlandBlueprintCount(game.state),0);
 }
 game.state.player.iron=9999;
 game.interact(enter(cache.area,chest.id));game.choose('recover-blueprint');game.choose('leave');
 assert.equal(blueprintCollected(game.state,cache),true);
 assert.equal(game.state.treasure?.chests[cache.id].left.iron,4);
 game=GameSession.restore(game.snapshot(),world);
 assert.equal(blueprintCollected(game.state,cache),true);
 game.state.player.iron=9990;
 game.interact(enter(cache.area,chest.id));game.choose('claim');game.choose('leave');
 assert.equal(game.state.player.iron,9994);
 game.interact(enter(cache.area,chest.id));game.choose('recover-blueprint');game.choose('leave');
 assert.equal(game.state.player.iron,9994);
 assert.equal(highlandBlueprintCount(game.state),1);
});

test('the smithy checks all three blueprint pages, grants the ring once and recognizes former highland claims',()=>{
 const game=new GameSession(73014,world);
 awardXp(game.state.progression,'unit:forge-entry',cumulativeXp(11));
 game.enter(AREAS.H03);
 game.state.receipts[HIGHLAND_PATROL_RECORD]=JSON.stringify({rounds:HIGHLAND_PATROL_RECIPE_ROUNDS,areas:[],leg:{area:'H04',kills:{}},cache:0});
 const forge=game.highlandErrands.patrol.forgeView()!;
 assert.deepEqual(forge.counts,Array(3).fill(HIGHLAND_PATROL_RECIPE_ROUNDS));
 assert.equal(forge.ready,false);
 assert.equal(forge.area,'S01-T3');game.enter(AREAS[forge.area],forge.object);game.state.enemies=[];
 game.interact(forge.object);
 assert.equal(game.state.dialogue?.options.some(option=>option.id==='craft'),false);
 assert.ok(game.state.dialogue?.options.some(option=>option.id==='blueprint'));
 game.choose('leave');
 const visit=(area:string,id:string)=>{
  const def=AREAS[area],o=def.objects.find(value=>value.id===id)!;
  game.enter({...def,enemies:[]},o);game.state.enemies=[];game.interact(o);
 };
 for(const cache of HIGHLAND_BLUEPRINT_CACHES){
  for(const clue of trailById(cache.id)!.clues){visit(clue.area,clueObjectId(clue.id));game.choose('leave');}
  visit(cache.area,chestObjectId(cache.id));game.choose('recover-blueprint');game.choose('leave');
 }
 visit(forge.area,forge.object.id);assert.ok(game.state.dialogue?.options.some(option=>option.id==='craft'));
 game.choose('craft');
 const item=Object.keys(game.state.provenance).find(id=>game.state.provenance[id]==='highland-patrol:forge:stonebridge')!;
 assert.ok(item);assert.equal(game.state.inventory[item],1);
 const saved=game.snapshot(),loaded=GameSession.restore(saved,world);
 assert.equal(loaded.highlandErrands.patrol.forgeView()!.done,true);
 visit(forge.area,forge.object.id);assert.ok(!game.state.dialogue?.options.some(option=>option.id==='craft'));
 assert.equal(game.state.inventory[item],1);
 // A pre-move blueprint receipt only required a visit to H03.
 game.choose('leave');game.enter(AREAS.H03);
 const former=game.snapshot(),source=former.provenance[item];
 delete former.flags['visited:S01-T3'];former.provenance[item]=HIGHLAND_PATROL_BLUEPRINT_FORGE;
 former.dice.gear![item].source=HIGHLAND_PATROL_BLUEPRINT_FORGE;
 for(const key of [source,`grant:${source}:${item}`]){
  former.receipts[key.replace(source,HIGHLAND_PATROL_BLUEPRINT_FORGE)]=former.receipts[key];delete former.receipts[key];
 }
 delete former.encounters['S01-T3'];
 const legacy=GameSession.restore(former,world);assert.ok(legacy.highlandErrands.patrol.forgeView()!.done);
});

test('an active field-route save preserves its main objectives and can discover new treasure',()=>{
 const game=new GameSession(73014,world);
 delete game.state.receipts[CHAPTER_EXPEDITION_KEY];delete game.state.receipts[CHAPTER_DAILY_BALANCE_KEY];
 delete game.state.receipts[CHAPTER_STORY_BALANCE_KEY];
 game.enter(AREAS.H01);assert.ok(game.journey.complete('highland-front'));
 const restored=GameSession.restore(game.snapshot(),world);
 const stage=CAMPAIGN_STAGES.find(stage=>stage.id==='c2-quarry')!;
 assert.equal(campaignStageActions(restored.state,stage).some(action=>action.kind==='treasure'),false);
 assert.equal(restored.state.progression.xpReceipts['journey:task:highland-front'],150);
 assert.ok(CAMPAIGN_EVENTS['c2-expedition-balance-brief']);
});

test('the inn errand carries progress into the next day and settles once after reload or clock rollback',()=>{
 let now=Date.UTC(2026,10,22,14);
 let game=new GameSession(73014,world,()=>now);
 awardXp(game.state.progression,'unit:highland-entry',cumulativeXp(11));
 const visit=(areaId:string,objectId:string)=>{
  const area=AREAS[areaId],object=area.objects.find(o=>o.id===objectId)!;
  game.enter({...area,enemies:[]},object);game.interact(object);
 };
 visit(HIGHLAND_ERRAND_BOARD.area,HIGHLAND_ERRAND_BOARD.id);
 game.choose('accept:road');game.choose('leave');
 visit('H02','highland-errand-road-0');
 assert.equal(game.highlandErrands.view()?.target.id,'highland-errand-road-1');
 now+=4*3600000;
 game=GameSession.restore(game.snapshot(),world,()=>now);
 visit('H06','highland-errand-road-1');
 const before=game.state.progression.totalXp;
 visit(HIGHLAND_ERRAND_BOARD.area,HIGHLAND_ERRAND_BOARD.id);game.choose('claim');
 assert.equal(game.state.progression.totalXp-before,HIGHLAND_ERRAND_XP);
 game=GameSession.restore(game.snapshot(),world,()=>now);
 now-=24*3600000;
 visit(HIGHLAND_ERRAND_BOARD.area,HIGHLAND_ERRAND_BOARD.id);
 assert.equal(game.highlandErrands.view()?.done,true);
 assert.deepEqual(game.state.dialogue?.options.map(option=>option.id),['patrol','leave']);
 game.choose('accept:road');
 assert.equal(game.state.progression.totalXp-before,HIGHLAND_ERRAND_XP);
 now+=48*3600000;
 assert.equal(game.highlandErrands.view()?.done,false);
});

test('the quarry errand records active wild kills and keeps the return marker closed during idle hunting',()=>{
 const game=new GameSession(73014,world);
 awardXp(game.state.progression,'unit:highland-entry',cumulativeXp(11));
 const board=AREAS.H01.objects.find(o=>o.id===HIGHLAND_ERRAND_BOARD.id)!;
 game.enter(AREAS.H01,board);game.state.receipts['highland-errand:active']=JSON.stringify({id:'watch',visited:0,kills:[]});
 const quarry=AREAS.H04,start=quarry.objects.find(o=>o.id==='highland-errand-watch-0')!,end=quarry.objects.find(o=>o.id==='highland-errand-watch-1')!;
 const fixture={...quarry,enemies:quarry.enemies.filter(enemy=>enemy.respawnSeconds&&[start,end].every(site=>Math.hypot(enemy.x-site.x,enemy.z-site.z)>10)).slice(0,5)};
 game.enter(fixture,start);assert.equal(game.interactionAvailability(start).available,true);game.interact(start);
 const wild=game.state.enemies.filter(enemy=>enemy.respawnSeconds&&enemy.hp>0);
 assert.ok(wild.length>=5);
 wild[0].hp=0;game.advance(.05,{x:0,z:0},true);
 assert.equal(game.highlandErrands.view()?.hunt,true);
 assert.equal(game.interactionAvailability(end).available,false);
 for(const enemy of wild.slice(1,4))enemy.hp=0;
 game.advance(.05,{x:0,z:0});
 assert.equal(game.highlandErrands.view()?.hunt,true);
 wild[4].hp=0;game.advance(.05,{x:0,z:0});
 const restored=GameSession.restore(game.snapshot(),world);
 assert.equal(restored.highlandErrands.view()?.hunt,false);
 restored.enter(AREAS.H01,board);
 restored.enter(fixture,end);
 for(const enemy of restored.state.enemies)enemy.hp=0;
 restored.advance(.05,{x:0,z:0});
 restored.advance(5,{x:0,z:0});
 const availability=restored.interactionAvailability(end);
 assert.ok(availability.available,availability.reason);restored.interact(end);
 assert.equal(restored.highlandErrands.view()?.claimable,true);
});

test('registered main stages cover chapter growth while exploration adds an optional reward pool',()=>{
 assert.equal(CAMPAIGN_PACING.chapterActiveDays.reduce((n,days)=>n+days,0),CAMPAIGN_PACING.activeDays);
 for(const chapter of [1,2]){
  const view=campaignExperienceView(chapter)!,budget=CAMPAIGN_CHAPTER_BUDGETS[chapter-1];
  assert.equal(view.main.availableXp,budget.experience.mainXp);
  assert.equal(view.exploration.availableXp,budget.experience.uniqueExplorationXp);
  assert.equal(view.main.availableXp+view.exploration.availableXp,budget.experience.mainXp+budget.experience.uniqueExplorationXp);
  let previous=budget.experience.entryTotalXp;
  for(const stage of CAMPAIGN_STAGES.filter(stage=>stage.chapter===chapter)){
   const actual=campaignStageExperienceView(stage.id)!;
   assert.equal(actual.budgetXp,actual.targetTotalXp-previous,stage.id);
   assert.equal(actual.nodeXp+actual.completionXp,actual.budgetXp,stage.id);
   previous=actual.targetTotalXp;
  }
  assert.equal(previous,budget.experience.entryTotalXp+budget.experience.mainXp);
 }
 assert.ok(campaignStageExperienceView('c1-exit')!.targetTotalXp>=cumulativeXp(10));
 assert.equal(cumulativeXp(20)-campaignStageExperienceView('c2-pressure')!.targetTotalXp,6766);
 const {nailos,gareth,hrag}=MAIN_STORY_BOSSES;
 for(const [stage,boss] of [['c1-nailos',nailos],['c2-gareth',gareth],['c2-hrag',hrag]] as const){
  const source=mainStoryBossExperience(boss);
  assert.ok(campaignStageExperienceView(stage)!.sources.some(row=>row.source===source&&row.amount>0),stage);
 }
 assert.equal(campaignExperienceQuote('enemy:H08:campaign-H08-BOSS_R2-1').category,'exploration');
 const branch=campaignStageExperienceView('c2-evidence')!;assert.equal(branch.completionXp,75);
 assert.ok(branch.sources.some(source=>source.area==='H14'&&source.huntCycle===1));
 const patrol=campaignExperienceSources(2).filter(source=>source.huntCycle);
 assert.equal(patrol.length,192);
 assert.ok(patrol.every(source=>source.huntCycle===1&&AREAS[source.area!].enemies.some(enemy=>enemy.id===source.enemyId&&enemy.respawnSeconds)));
 const prior={[campaignPacingKey(2)]:true,[CAMPAIGN_PATROL_KEY]:true};
 const returnKill=campaignPatrolMembers('c2-pressure-return',prior).find(member=>member.cycle===2)!;
 const amount=campaignExperienceQuote(returnKill.source,0,prior).amount;
 assert.ok(amount>0);
 assert.throws(()=>validateCampaignExperienceReceipts({[returnKill.source]:amount},{...prior,[returnKill.proofKey]:1}),/章节经验/);
 validateCampaignExperienceReceipts({[returnKill.source]:amount},{...prior,[returnKill.proofKey]:2});
 assert.throws(()=>validateCampaignExperienceReceipts({[returnKill.source]:amount},{...prior,[CHAPTER_FIELD_ROUTE_KEY]:true,[returnKill.proofKey]:2}),/章节经验/);
 for(const id of ['c2-witness-safe','c2-ledger-safe'])assert.equal(campaignExperienceQuote('campaign:'+id).amount,0);
 for(const source of ['M8_XP_1','campaign:u108-exit-check','campaign:dg-dawn-return','campaign:field-bell-return'])assert.equal(campaignExperienceQuote(source).registered,false,source);
 for(const chapter of [3,4,5,6,7,8])assert.equal(campaignExperienceSources(chapter).length,0);
});

test('a real inspect pays once through re-entry, snapshot restore, next day and clock rollback',()=>{
 let now=Date.UTC(2026,10,17,4),game=new GameSession(73014,world,()=>now);
 const area=AREAS['S01-T1'],object=area.objects.find(object=>object.id==='t1-guestbook')!;
 assert.ok(object);game.enter(area,{x:object.x,z:object.z});
 const source=`explore:${area.id}:${object.id}`,quote=campaignExperienceQuote(source),materials=campaignSourceMaterials(source),before=purse(game);
 assert.equal(quote.registered,true);game.interact(object);
 const paid=purse(game);assert.equal(paid.xp-before.xp,quote.amount);
 for(const key of ['gold','iron','runes','cores'] as const)assert.equal(paid[key]-before[key],materials[key]);
 for(const shift of [0,86400000,-172800000]){
  now+=shift;game.enter(area,{x:object.x,z:object.z});game.interact(object);
  game=GameSession.restore(game.snapshot(),world,()=>now);game.enter(area,{x:object.x,z:object.z});game.advance(.01,{x:0,z:0});game.interact(object);
  assert.deepEqual(purse(game),paid);
 }
 assert.equal(game.state.progression.xpReceipts[source],quote.amount);
});

test('a real cache has a durable exploration proof and rejects forged amounts or unknown exploration IDs',()=>{
 let game=new GameSession(73014,world),area=AREAS['S01-T3'],object=area.objects.find(object=>object.id==='find-j08')!;
 assert.ok(object);game.enter(area,{x:object.x,z:object.z});
 const source=`explore:${area.id}:${object.id}`,quote=campaignExperienceQuote(source),before=game.state.progression.totalXp;
 game.interact(object);assert.equal(game.state.progression.totalXp-before,quote.amount);
 assert.equal(game.state.receipts[`interaction:${area.id}:${object.id}`],true);
 const paid=purse(game);game.interact(object);assert.deepEqual(purse(game),paid);
 game=GameSession.restore(game.snapshot(),world);game.enter(area,{x:object.x,z:object.z});game.interact(object);assert.deepEqual(purse(game),paid);
 const receipts=game.state.progression.xpReceipts,proofs=game.state.receipts;
 assert.throws(()=>validateCampaignExperienceReceipts({...receipts,[source]:quote.amount+1},proofs),/章节经验/);
 assert.throws(()=>validateCampaignExperienceReceipts({...receipts,'explore:S01-T3:unbuilt-cache':1},proofs),/探索经验/);
});


test('existing campaign events award former crafted equipment once and the two safety routes share one weapon',()=>{
 // Controlled cleared-event fixtures include planning areas, not a playable future route.
 const game=new GameSession(73014,world);
 const perform=(id:string,choice?:string)=>{
  const def=CAMPAIGN_EVENTS[id],object=AREAS[def.area].objects.find(object=>object.action==='campaign_event'&&object.eventId===id)!;
  assert.ok(object,id);for(const flag of def.requires??[])game.state.flags[flag]=true;
  if(id==='m3-heat-test')game.state.flags['campaign:battle:workshop-defense:complete']=true;
  const cleared:AreaDef={...AREAS[def.area],enemies:[],objects:[object]};game.enter(cleared,{x:object.x,z:object.z});
  assert.equal(game.campaignEventAvailability(id).available,true,id);game.interact(object);
  if(choice)game.choose('equipment:'+choice);
  assert.equal(game.state.receipts['campaign:'+id],true,id);
 };
 perform('m3-heat-test','W04');assert.equal(game.state.inventory.W04,1);assert.equal(game.state.provenance.W04,'campaign:m3-heat-test');
 for(const id of H03_EQUIPMENT_OPTIONS.filter(id=>id!=='W04'))assert.equal(game.state.inventory[id],undefined,'one trial cannot directly grant the whole set');
 assert.deepEqual(CAMPAIGN_EVENTS['m3-heat-test'].choiceItems,[...H03_EQUIPMENT_OPTIONS]);
 assert.deepEqual(REGIONAL_LOOT_POOLS.R2.filter(p=>H03_EQUIPMENT_OPTIONS.includes(p.id as typeof H03_EQUIPMENT_OPTIONS[number])).map(p=>p.id),[...H03_EQUIPMENT_OPTIONS]);
 perform('u204-recipe');assert.equal(game.state.inventory.J04,1);assert.equal(game.state.provenance.J04,'campaign:u204-recipe');
 game.interact(AREAS['U2-04'].objects.find(o=>o.eventId==='u204-recipe')!);assert.equal(game.state.inventory.J04,1);
 perform('m5-archive','DR3-01');assert.equal(game.state.inventory.A16,1);assert.equal(game.state.provenance.A16,'campaign:m5-archive');
 perform('f04-safety');assert.equal(game.state.inventory.W05,1);const firstSource=game.state.provenance.W05,firstPurse=purse(game);
 perform('f07-safety');assert.equal(game.state.inventory.W05,1);assert.equal(game.state.provenance.W05,firstSource);assert.deepEqual(purse(game),firstPurse);
 assert.equal(game.state.receipts['campaign:f04-safety'],true);assert.equal(game.state.receipts['campaign:f07-safety'],true);
 const restored=GameSession.restore(game.snapshot(),world);assert.equal(restored.state.inventory.W05,1);assert.equal(restored.state.inventory.J04,1);assert.equal(restored.state.inventory.A16,1);
});

test('highland hunting rolls once per cleared pack and can drop every unchosen H03 option',()=>{
 const game=new GameSession(73014,world),scene:AreaDef={...AREAS.H04,objects:[],obstacles:[]},retreat={x:scene.width/2-2,z:scene.depth/2-2};
 game.enter(scene,retreat);const pack=game.state.enemies.find(enemy=>enemy.packId)!.packId,collected=new Set<string>();
 const rollKey=`regional:hunt:H04:${pack}`,members=()=>game.state.enemies.filter(enemy=>enemy.packId===pack);
 for(let cycle=0;cycle<1500&&collected.size<H03_EQUIPMENT_OPTIONS.length;cycle++){
  Object.assign(game.state.player,retreat);
  if(cycle){game.state.time=Math.max(game.state.time,...members().map(enemy=>enemy.respawnAt??0))+1;game.advance(.02,{x:0,z:0});}
  const [last,...rest]=members();assert.ok(rest.length&&[last,...rest].every(enemy=>enemy.hp>0));
  const pity=game.state.effectCounters['pity:R2']??0;
  for(const enemy of rest)enemy.hp=0;
  assert.equal(game.advance(.02,{x:0,z:0}).filter(event=>event.type==='loot_roll'&&event.id===rollKey).length,0);
  assert.equal(game.state.effectCounters['pity:R2']??0,pity);
  last.hp=0;
  const rolls=game.advance(.02,{x:0,z:0}).filter(event=>event.type==='loot_roll'&&event.id===rollKey);
  assert.equal(rolls.length,1);
  const item=game.state.dropRolls[rollKey].result;
  assert.ok(item==='none'||isRegularEquipmentLoot(item),item);
  assert.ok((game.state.effectCounters['pity:R2']??0)<=LOOT_POLICY.ordinaryMissesBeforeGuarantee);
  for(const drop of [...game.state.groundLoot])if(H03_EQUIPMENT_OPTIONS.includes(drop.item as typeof H03_EQUIPMENT_OPTIONS[number])){
   game.state.player.x=drop.x;game.state.player.z=drop.z;assert.ok(game.pickupLoot(drop.id).some(event=>event.type==='item'&&event.id===drop.item));collected.add(drop.item);
  }
 }
 assert.deepEqual([...collected].sort(),[...H03_EQUIPMENT_OPTIONS].sort());
 for(const id of collected){assert.ok(game.state.inventory[id]);assert.match(game.state.provenance[id],/^regional:hunt:H04:/);}
 GameSession.restore(game.snapshot(),world);
});
