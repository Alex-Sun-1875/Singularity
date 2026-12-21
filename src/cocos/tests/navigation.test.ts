import {test} from 'node:test';import assert from 'node:assert/strict';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {directionArrow} from '../assets/scripts/navigation/common/DirectionArrow';
import {GameSession} from '../assets/scripts/core/GameSession';
import type {AreaDef,Point,WorldQuery} from '../assets/scripts/core/Contracts';
import {authoredWaypoint,chapterWaypoints,waypointUnlocked} from '../assets/scripts/navigation/common/FastTravel';
import {getArea,AREAS} from '../assets/scripts/data/world/WorldData';
import {journeyGuidance} from '../assets/scripts/journey/common/JourneyGuide';
import {JOURNEY_TASKS,PLAYABLE_CHAPTERS,journeyBossKey,playableArea,chapterForArea} from '../assets/scripts/data/journey/ChapterJourney';
import {CAMPAIGN_STAGES,campaignStageActions,campaignStageKey,nextCampaignStage,type CampaignStage} from '../assets/scripts/data/journey/CampaignStages';
import {CAMPAIGN_PHASES,PLAYER_MAX_XP} from '../assets/scripts/data/progression/CampaignProgression';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {availableRoutes,enemyApproachPath} from '../assets/scripts/automation/common/AutomationRoute';
import {chestById,chestObjectId,clueObjectId,trailById} from '../assets/scripts/data/treasure/TreasureCatalog';
import {chestScore} from '../assets/scripts/treasure/common/TreasureRules';
import {takeCombatExperience} from '../assets/scripts/progression/common/HuntingExperience';
import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
test('HUD bearings keep screen directions and request text presentation for diagonal arrows',()=>{
 const from={x:4,z:7},camera={right:{x:1,z:0},up:{x:0,z:-1}};
 for(const [dx,dz,arrow] of [
  [0,-1,'↑'],[1,-1,'↗\uFE0E'],[1,0,'→'],[1,1,'↘\uFE0E'],
  [0,1,'↓'],[-1,1,'↙\uFE0E'],[-1,0,'←'],[-1,-1,'↖\uFE0E']
 ] as const){
  assert.equal(directionArrow(from,{x:from.x+dx,z:from.z+dz},camera),arrow);
 }
 assert.equal(directionArrow(from,{x:3,z:8},{right:{x:0,z:1},up:{x:1,z:0}}),'↘\uFE0E');
});
test('one row owns a route, including single trips and paused orders',()=>{
 const auto=new Automation(),destination={area:'B16',point:{x:11,z:-33},label:'查漏水处'};
 assert.equal(auto.navigationRow,undefined);
 auto.setMode('idle');assert.equal(auto.navigationRow,undefined);
 auto.setMode('quest');assert.equal(auto.navigationRow,'tracker');
 auto.navigate({...destination,bountyRoute:true});assert.equal(auto.navigationRow,'bounty');
 auto.pause();assert.equal(auto.navigationRow,'bounty');assert.equal(auto.active,false);
 auto.resume();assert.equal(auto.active,true);assert.equal(auto.navigationRow,'bounty');
 auto.navigate(destination);assert.equal(auto.navigationRow,'tracker');
 auto.setMode('bounty');assert.equal(auto.navigationRow,'bounty');
 auto.pause('blocked');assert.equal(auto.navigationRow,'bounty');
 auto.setMode('quest');assert.equal(auto.navigationRow,'tracker');
 auto.stop();assert.equal(auto.navigationRow,undefined);
});
test('running automatic quests and bounties may skip a queued campaign scene',()=>{
 const auto=new Automation();
 for(const mode of ['manual','idle'] as const){
  auto.setMode(mode);assert.equal(auto.skipsCampaignScenes,false);
 }
 for(const bountyRoute of [false,true]){
  auto.navigate({area:'S02',point:{x:-18,z:-8},label:'warning',bountyRoute});
  assert.equal(auto.active,true);assert.equal(auto.skipsCampaignScenes,false);
 }
 for(const mode of ['quest','bounty'] as const){
  auto.setMode(mode);assert.equal(auto.skipsCampaignScenes,true,mode);
  for(const reason of ['manual','blocked','ad-time','choice','auth','background','portrait','failure','story'] as const){
   auto.pause(reason);assert.equal(auto.skipsCampaignScenes,false,`${mode}:${reason}`);auto.resume();
  }
  for(const reason of ['menu','dialogue','dice'] as const){
   auto.pause(reason);assert.equal(auto.skipsCampaignScenes,true,`${mode}:${reason}`);
   auto.pause('background');auto.resumeAfter(reason);assert.equal(auto.skipsCampaignScenes,false);
   auto.resume();
  }
  auto.stop();assert.equal(auto.skipsCampaignScenes,false);
 }
});

test('automatic quests return to the revealed counterweight chest and continue the main story',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const chest=chestById('highland-balance-cache')!,trail=trailById(chest.chain!)!;
 const area=AREAS[chest.area],object=area.objects.find(o=>o.id===chestObjectId(chest.id))!;
 const clue=area.objects.find(o=>o.id===clueObjectId(trail.clues[2].id))!;
 const stage=CAMPAIGN_STAGES.find(stage=>stage.id==='c2-quarry')!;
 const level=19;
 for(const face of [1,20]){
  const seed=Array.from({length:500},(_,i)=>i+1).find(seed=>chestScore(seed,chest.id)===face);
  assert.ok(seed);
  const game=new GameSession(seed-1,world),s=game.state;
  awardXp(s.progression,'test:counterweight-level',cumulativeXp(level));
  s.progression.skillPoints=0;
  for(const previous of CAMPAIGN_STAGES.slice(0,CAMPAIGN_STAGES.indexOf(stage)))s.receipts[campaignStageKey(previous.id)]=true;
  for(const action of campaignStageActions(s,stage).slice(0,-2)){
   if(action.taskId)s.receipts['journey:task:'+action.taskId]=true;
   if(action.eventId)s.receipts['campaign:'+action.eventId]=true;
   if(action.treasureReceipt)s.receipts[action.treasureReceipt]=true;
  }
  s.receipts['treasure:lead:'+trail.id]='event';
  const quiet={...area,enemies:[]},remote={...AREAS['U1-06'],enemies:[]};
  const areas={...AREAS,[area.id]:quiet,[remote.id]:remote};
  const auto=new Automation();auto.setMode('quest');
  game.enter(quiet,clue);
  assert.equal(journeyGuidance(game,areas,world,undefined,'task',2,{automatic:true,finite:true})?.destination.objectId,clue.id);
  game.interact(clue);assert.equal(auto.dialogueChoice(game),'leave');game.choose('leave');

  for(const start of [quiet,remote]){
   game.enter(start,start.spawn);
   assert.equal(game.interactionVisible(object),false,'interaction range is still enforced');
   const guide=journeyGuidance(game,areas,world,undefined,'task',2,{automatic:true,finite:true});
   assert.equal(guide?.destination.objectId,object.id);
   assert.equal(guide?.blocked,false);
   auto.refreshArea();auto.update(game,world,areas,.05);
   assert.equal(auto.active,true,'the revealed chest stays a task target outside interaction range');
  }
  game.enter(quiet,object);auto.refreshArea();
  assert.equal(auto.update(game,world,areas,.05).interact,object.id);
  game.interact(object);
  const actions:string[]=[];
  for(let i=0;i<3;i++){
   const choice=auto.dialogueChoice(game);if(!choice)break;
   actions.push(choice);game.choose(choice);
  }
  assert.deepEqual(actions,['roll-open','reveal','leave']);
  assert.equal(s.dialogue,null);
  assert.equal(s.receipts['treasure:'+chest.id+':opened'],'roll');
  assert.equal(s.receipts[campaignStageKey(stage.id)],true);
  assert.equal(nextCampaignStage(s)?.id,'c2-evidence');
 }
});

test('closing an unrelated interaction keeps the main target and continuing retries postponed tasks',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const game=new GameSession(32,world),s=game.state;
 awardXp(s.progression,'test:chapter-two',cumulativeXp(11));s.progression.skillPoints=0;
 for(const stage of CAMPAIGN_STAGES.filter(stage=>stage.chapter===1))s.receipts[campaignStageKey(stage.id)]=true;
 const object=AREAS.H01.objects.find(o=>o.eventId==='highland-front')!;
 const area={...AREAS.H01,spawn:object,enemies:[],objects:[object],exits:[]};
 const areas={H01:area};
 game.enter(area,object);
 const auto=new Automation();auto.setMode('quest');
 assert.equal(auto.update(game,world,areas,.05).interact,object.id);
 auto.deferInteraction('unrelated-resident');
 s.time+=1;
 assert.equal(auto.update(game,world,areas,.05).interact,object.id);
 auto.deferInteraction(object.id);
 s.time+=1;auto.update(game,world,areas,.05);
 assert.equal(auto.pauseReason,'blocked');
 assert.equal(s.receipts['journey:task:highland-front'],undefined);
 auto.resume();
 s.time+=1;
 assert.equal(auto.update(game,world,areas,.05).interact,object.id);
 assert.equal(auto.active,true);
});

test('the level-locked highland approach can hunt for required XP and then resume the main stage',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const game=new GameSession(32,world),s=game.state;
 awardXp(s.progression,'test:under-level',cumulativeXp(20)-1);
 s.progression.skillPoints=0;
 const stage=CAMPAIGN_STAGES.find(stage=>stage.id==='c2-interlock')!;
 for(const previous of CAMPAIGN_STAGES.slice(0,CAMPAIGN_STAGES.indexOf(stage)))s.receipts[campaignStageKey(previous.id)]=true;
 Object.assign(s.flags,{'highland:gareth-banner':true,'highland:nailos-key':true,'early:c2-pressure-return':true});
 const gate={id:'interlock-test-road',to:'H08',label:'进入断岳前堡',requiredLevel:20,x:0,z:0,entry:{x:0,z:0}};
 const hunt={...AREAS.H07,enemies:[],objects:[],exits:[gate]};
 const object=AREAS.H08.objects.find(o=>o.eventId==='c2-interlock-check')!;
 const fortress={...AREAS.H08,enemies:[],objects:[object],exits:[]};
 const areas={H07:hunt,H08:fortress};
 game.enter(hunt);
 const options={automatic:true,finite:true};
 const guide=()=>journeyGuidance(game,areas,world,undefined,'task',2,options);
 assert.equal(guide()?.kind,'hunt');
 assert.equal(guide()?.destination.area,hunt.id);
 const allowance=game.huntingExperience();
 takeCombatExperience(s.receipts,Date.now(),s.progression.level,allowance.remaining,allowance.remaining);
 assert.equal(game.huntingExperience().remaining,0);
 assert.equal(guide()?.blockage?.code,'level');
 awardXp(s.progression,'test:required-level',1);
 assert.equal(s.progression.level,20);
 assert.equal(guide()?.destination.objectId,object.id);
 assert.equal(guide()?.blocked,false);
});
test('navigation routes around the physical wall and respects both sides of the door',()=>{
 const nav=new Navigation(30,30,[{x:0,z:0,width:2,depth:18,height:3}]);
 const path=nav.path({x:-5,z:0},{x:5,z:0});assert.ok(path.length>2);
 for(let i=1;i<path.length;i++)assert.ok(nav.visible(path[i-1],path[i],.4));
 assert.ok(path.some(p=>Math.abs(p.z)>9.4));
 assert.equal(nav.visible({x:-5,z:0},{x:5,z:0},.4),false);
});
test('unreachable destinations return no invented connection',()=>{
 const nav=new Navigation(20,20,[{x:0,z:0,width:1,depth:22,height:3}]);
 assert.deepEqual(nav.path({x:-5,z:0},{x:5,z:0}),[]);
});
test('a float32 capsule contact at the furnace wall still has a route to the return valve',()=>{
 const area=AREAS['U1-07'],terrain=getTerrain(area);
 const nav=new Navigation(area.width,area.depth,[...area.obstacles,...terrain.barriers],true);
 const point={x:-71.57774353027344,z:Math.fround(-25.68)};
 const valve=area.objects.find(o=>o.eventId==='c2-pressure-return')!;
 assert.equal(nav.blocked(point,.32),true,'the native float32 position rounds just inside the clearance');
 assert.equal(nav.blocked(point,.319),false);
 const path=nav.path(point,valve);
 assert.ok(path.length>1,'a submillimetre contact must not make the return valve unreachable');
 for(let i=2;i<path.length;i++)assert.ok(nav.visible(path[i-1],path[i],.32));
 const inside={x:-70,z:-27};
 assert.deepEqual(nav.path(inside,valve),[],'a genuinely embedded actor cannot route through the rock');
});
test('an idle Hrag can be approached from a rim connector just outside its arena',()=>{
 const point={x:-33.8596076965332,z:13.142447471618652};
 const center={x:0,z:15};
 // The Web WASM grid first connects to (-34,13), 34.059m from the arena
 // center, before following valid terrain inwards. The boss is still idle.
 const route=[point,{x:-34,z:13},{x:-33,z:14},{x:-30,z:17},center];
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:()=>route};
 const game=new GameSession(33,world);
 awardXp(game.state.progression,'test:hrag-entry',cumulativeXp(20));
 game.state.flags.m4_bridge_reward=true;
 game.state.flags['highland:hrag-hunt-open']=true;
 game.enter(AREAS.H19,point);
 const boss=game.state.enemies.find(e=>e.bossId==='BEAST_HRAG')!;
 assert.equal(boss.phase,'idle');
 assert.deepEqual(enemyApproachPath(game,world,boss,true),route);
 boss.hp--;boss.phase='approach';
 assert.deepEqual(enemyApproachPath(game,world,boss,true),[],'engaged combat must still respect the arena boundary');
});
test('自动任务先走到 12 米外的首领装备处，正常拾取后才推进，手动模式不接管',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(p,q)=>[p,q]};
 const game=new GameSession(217,world),auto=new Automation(),s=game.state;
 game.enter(AREAS.H19,{x:-14,z:25});s.enemies=[];
 const drop={id:'loot:61482',area:'H19',item:'LC2_T_L_BOW',source:'boss:fixed:2:LC2_T_L',x:-6.455,z:37.674,createdAt:s.time};
 s.groundLoot.push(drop);
 const distance=()=>Math.hypot(s.player.x-drop.x,s.player.z-drop.z);
 assert.ok(distance()>12);
 assert.deepEqual(auto.update(game,world,AREAS,.05).input,{x:0,z:0});
 assert.equal(s.inventory[drop.item],undefined);
 auto.setMode('quest');
 for(let i=0;i<150&&s.groundLoot.includes(drop);i++){
  const step=auto.update(game,world,AREAS,.05);
  assert.ok(!step.travel&&!step.waypoint&&!step.interact);
  if(step.pickup)auto.observeLoot(game.pickupLoot(step.pickup));
  auto.observeLoot(game.advance(.05,step.input));
 }
 assert.ok(distance()<=1.35);
 assert.equal(s.inventory[drop.item],1);
 assert.equal(s.provenance[drop.item],drop.source);
 assert.ok(!s.groundLoot.includes(drop));
 game.pickupLoot(drop.id);
 assert.equal(s.inventory[drop.item],1);
});

test('不可达的首领装备不隔墙拾取，也不阻断任务；普通远处掉落不绕路',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>false,height:()=>0,path:()=>[]};
 const g=new GameSession(217,world),a=new Automation();
 g.enter(AREAS.H19,{x:-14,z:25});g.state.enemies=[];
 a.setMode('quest');
 const drop={id:'loot:61482',area:'H19',item:'LC2_T_L_BOW',source:'boss:fixed:2:LC2_T_L',x:-6.455,z:37.674,createdAt:0};
 g.state.groundLoot.push(drop);
 assert.equal(a['collect'](g,world,.05,true),null);
 assert.equal(a['collect'](g,{...world,path:(p,q)=>[p,q]},.05,true),null);
 g.state.groundLoot=[{...drop,id:'loot:61483',source:'regional:hunt:H19',item:'W09'}];
 const open={...world,visible:()=>true,path:(p:Point,q:Point)=>[p,q]};
 assert.equal(a['collect'](g,open,.05,true),null);
 assert.equal(a['collect'](g,open,.05),null);
 assert.equal(g.state.inventory[drop.item],undefined);
});

test('an unreachable live main boss pauses with a route reason and resumes after the route opens',()=>{
 let accessible=false;
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>accessible?[a,b]:[]};
 const game=new GameSession(33,world),s=game.state;
 awardXp(s.progression,'test:hrag-route',cumulativeXp(20));s.progression.skillPoints=0;
 const stage=CAMPAIGN_STAGES.find(stage=>stage.id==='c2-hrag')!;
 for(const previous of CAMPAIGN_STAGES.slice(0,CAMPAIGN_STAGES.indexOf(stage)))s.receipts[campaignStageKey(previous.id)]=true;
 Object.assign(s.flags,{m4_bridge_reward:true,'highland:hrag-hunt-open':true});
 s.receipts['campaign:c2-hrag-brief']=true;
 game.enter(AREAS.H19);
 const auto=new Automation();auto.setMode('quest');
 const blocked=auto.update(game,world,AREAS,.05);
 assert.equal(auto.pauseReason,'blocked');
 assert.ok(blocked.notice?.includes(stage.name));
 accessible=true;
 auto.resume();
 s.time+=.05;
 const resumed=auto.update(game,world,AREAS,.05);
 assert.equal(auto.active,true);
 assert.ok(Math.hypot(resumed.input.x,resumed.input.z)>0);
});
test('shared regional routes preserve one-way exits and immediately reflect level and door changes',()=>{
 const exit=(id:string,to:string,extra:Partial<AreaDef['exits'][number]>={})=>({id,to,label:id,x:0,z:0,entry:{x:0,z:0},...extra});
 const areas:Record<string,AreaDef>={
  S01:{...getArea('S01'),exits:[exit('level','S02',{requiredLevel:5}),exit('door','S03',{requires:'open'})]},
  S02:{...getArea('S02'),exits:[exit('onward','S04')]},
  S03:{...getArea('S03'),exits:[exit('alternate','S04')]},
  S04:{...getArea('S04'),exits:[]},
 };
 const game=new GameSession(1,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0});
 game.enter(areas.S01);
 assert.deepEqual([...availableRoutes(game,areas).keys()],['S01']);
 game.state.progression.level=5;
 assert.deepEqual(availableRoutes(game,areas).get('S04')!.map(e=>e.id),['level','onward']);
 game.state.progression.level=1;game.state.flags.open=true;
 assert.deepEqual(availableRoutes(game,areas).get('S04')!.map(e=>e.id),['door','alternate']);
 game.state.area='S04';assert.equal(availableRoutes(game,areas).has('S01'),false);
});
test('a free position beside a bench connects to reachable grid cells',()=>{
 const nav=new Navigation(36,32,[{x:-5,z:-2,width:4,depth:.7,height:.5}]);
 const from={x:-2.30559,z:-2.2208},to={x:-5,z:0};
 assert.equal(nav.blocked(from),false);const path=nav.path(from,to);assert.ok(path.length>1);
 for(let i=1;i<path.length;i++)assert.ok(nav.visible(path[i-1],path[i],.42));
});
test('a real radius .32 actor can leave a narrow clearance buffer without teleporting',()=>{
 const nav=new Navigation(20,20,[{x:0,z:0,width:2,depth:4,height:3}]);
 const a={x:-1.35,z:0},b={x:-4,z:4};assert.equal(nav.blocked(a,.32),false);
 const route=nav.path(a,b);assert.ok(route.length>1);assert.deepEqual(route[0],a);
 for(let i=1;i<route.length;i++)assert.ok(nav.visible(route[i-1],route[i],.32));
});

test('H14 guidance skips the embedded nearest monster and retains genuine blocked results',()=>{
 const area=getArea('H14'),home=area.enemies.find(e=>e.id==='hunt-H14-0-2')!;
 const nav=new Navigation(area.width,area.depth,[...area.obstacles,{kind:'rock',x:home.x,z:home.z,width:1.3,depth:1.1,height:1}]);
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:(a,b)=>nav.visible(a,b),height:()=>0,path:(a,b)=>nav.path(a,b)};
 const game=new GameSession(1,world);game.enter(area);game.state.progression.level=18;
 for(const task of JOURNEY_TASKS.filter(t=>t.chapter===2))game.state.receipts[`journey:task:${task.id}`]=true;
 const embedded=game.state.enemies.find(e=>e.id==='hunt-H14-0-2')!,other=game.state.enemies.find(e=>e.id==='hunt-H14-1-1')!;
 Object.assign(game.state.player,{x:home.x-3,z:home.z-1});for(const enemy of game.state.enemies)if(enemy!==embedded&&enemy!==other)enemy.hp=0;
 assert.equal(nav.blocked(embedded,0),true);assert.ok(nav.path(game.state.player,other).length);
 const guide=journeyGuidance(game,AREAS,world,undefined,'hunt',2)!;
 assert.equal(guide.blocked,false);assert.equal(guide.targetId,other.id);
 other.hp=0;
 assert.equal(journeyGuidance(game,AREAS,world,undefined,'hunt',2)!.blocked,true,'a truly inaccessible remaining monster stays blocked');
 embedded.x=home.x+3;
 const recovered=journeyGuidance(game,AREAS,world,undefined,'hunt',2)!;
 assert.equal(recovered.blocked,false);assert.equal(recovered.targetId,embedded.id,'moving targets are rechecked');
});

test('弓手的回风隼沿同群多目标方向出手，实际击中一线四只',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(p,q)=>[p,q]};
 const game=new GameSession(217,world),auto=new Automation();
 game.enter(AREAS['S01-T1']);
 for(const key of ['profession','family:BOW','weapon','roll'])assert.ok(game.advanceOpening(key));
 assert.ok(game.claimOpeningWeapon());assert.ok(game.advanceOpening('start'));
 game['gainExperience']('fixture:level',cumulativeXp(7));
 const group=[[-2,0],[0,3],[0,4.4],[0,5.8],[0,7]];
 const area:AreaDef={...AREAS.S19,id:'test-range',enemies:group.map(([x,z],i)=>({
  x,z,id:'a'+i,packId:'hunt-test',hp:9999,kind:'raider',respawnSeconds:300,
 })),objects:[],obstacles:[],spawn:{x:0,z:0},exits:[],buildings:[]};
 game.enter(area);auto.setMode('idle');
 game.state.combat.cooldowns.BOW_02=5;
 for(const e of game.state.enemies){e.phase='recovery';e.phaseTime=5;}
 const step=auto.update(game,world,{...AREAS,[area.id]:area},.05);
 assert.equal(step.input.aim,0);
 const hits=new Set();
 for(let i=0;i<45;i++)for(const e of game.advance(.05,i===0?step.input:{x:0,z:0})){
  if(e.type==='skill_hit'&&e.skillId==='BOW_06')hits.add(e.targetId);
 }
 assert.deepEqual(hits,new Set(['a1','a2','a3','a4']));
});

test('automation walks to a firing position and lands real bow damage without crossing a low barrier',()=>{
 const area:AreaDef={...getArea('S19'),id:'navigation-range',width:30,depth:30,spawn:{x:-9,z:0},enemies:[{id:'prey',kind:'raider',x:4,z:0,respawnSeconds:28}],objects:[],exits:[],buildings:[],obstacles:[{x:0,z:0,width:1,depth:30,height:.4}]};
 const nav=new Navigation(area.width,area.depth,area.obstacles);
 const world:WorldQuery={move:(from,delta,radius)=>{
  const p={x:from.x,z:from.z},steps=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.15));
  for(let i=0;i<steps;i++){const x=p.x+delta.x/steps,z=p.z+delta.z/steps;if(!nav.blockedAt(x,p.z,radius))p.x=x;if(!nav.blockedAt(p.x,z,radius))p.z=z;}return p;
 },visible:()=>true,height:()=>0,path:(a,b)=>nav.path(a,b)};
 const game=new GameSession(1,world);game.enter(area);assert.ok(game.equip('W07'));game.setMovementSpeed(6.5);
 const enemy=game.state.enemies[0],hp=enemy.hp;enemy.phase='recovery';enemy.phaseTime=60;
 assert.deepEqual(nav.path(game.state.player,enemy),[]);
 const approach=enemyApproachPath(game,world,enemy);assert.ok(approach.length>1);
 const endpoint=approach[approach.length-1];assert.ok(endpoint.x<-.82);assert.ok(Math.hypot(endpoint.x-enemy.x,endpoint.z-enemy.z)<game.basicAttackProfile().rangeMetres);
 const auto=new Automation();auto.setMode('idle');
 for(let i=0;i<300&&enemy.hp===hp;i++){const step=auto.update(game,world,{[area.id]:area},.05);game.advance(.05,step.input);}
 assert.equal(auto.paused,false);assert.ok(game.state.player.x>-9&&game.state.player.x<-.82);assert.ok(enemy.hp<hp,'ordinary bow projectile damages the target from the reachable side');
 // The same footprint as a tall wall must still block both approach and attack.
 const opaque={...world,visible:(a:Point,b:Point)=>nav.visible(a,b)};
 assert.deepEqual(enemyApproachPath(game,opaque,enemy),[]);
});

test('entry unlocks a destination away from the checkpoint, listed only under its chapter',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0},g=new GameSession(1,world);
 const town=getArea('S01'),dock=getArea('S02');
 g.enter(town,{x:14,z:-13});
 assert.ok(waypointUnlocked(g.state.flags,town));
 assert.ok(!waypointUnlocked(g.state.flags,dock));
 g.enter(dock,{x:12,z:0});
 assert.deepEqual(authoredWaypoint(dock)?.point,dock.spawn);
 const flags=GameSession.restore(g.snapshot(),world).state.flags;
 assert.ok(waypointUnlocked(flags,dock));
 assert.equal(waypointUnlocked({'visited:S02':true},dock),false);
 for(const area of Object.values(AREAS)){
  flags['visited:'+area.id]=flags['waypoint:'+area.id]=true;
  const waypoint=authoredWaypoint(area);
  assert.equal(!!waypoint,playableArea(area.id),area.id);
  if(waypoint){
   const nav=new Navigation(area.width,area.depth,area.obstacles,true);
   assert.equal(nav.blocked(waypoint.point,.32),false,area.id);
   assert.ok(area.enemies.every(e=>e.trainingDummy&&!e.trainingAttacks||Math.hypot(e.x-waypoint.point.x,e.z-waypoint.point.z)>=14),area.id);
  }
 }
 const listed=PLAYABLE_CHAPTERS.flatMap(c=>{
  const points=chapterWaypoints(flags,AREAS,c.id);
  assert.ok(points.every(p=>chapterForArea(p.area)===c.id));
  return points.map(p=>p.id);
 });
 assert.deepEqual(listed.sort(),Object.keys(AREAS).filter(playableArea).sort());
});

test('navigation takes an unlocked shortcut, keeps its target, and walks after rollback',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const g=new GameSession(42,world),a=new Automation(),start=getArea('S01'),via=getArea('S02'),goal=getArea('S19');
 g.enter(via);g.enter(start);g.state.flags['egg-road-cart']=g.state.flags['egg-road-bridge']=true;
 const target={area:goal.id,point:{x:14,z:22},label:'mill'};
 a.navigate(target);
 const update=()=>a.update(g,world,AREAS,.05);
 assert.equal(update().waypoint,via.id);
 assert.ok(g.fastTravel(via));g.completeFastTravel(false);
 assert.equal(update().waypoint,undefined);
 assert.equal(a.nextArea,availableRoutes(g,AREAS).get(goal.id)?.[0]?.to);
 assert.ok(a.nextArea&&a.nextArea!==goal.id);
 assert.ok(a.active);assert.equal(a.destination?.area,goal.id);
 g.enter(goal);g.enter(start);a.navigate(target);
 assert.equal(update().waypoint,goal.id);
 assert.ok(g.fastTravel(goal));a.pause('menu');g.enter(goal,g.state.player,true);a.refreshArea();g.completeFastTravel(true);a.resumeAfter('menu');
 assert.equal(a.destination?.area,goal.id);assert.ok(a.active);
 assert.equal(update().waypoint,undefined);
 g.enter(start);a.setMode('quest');a.navigate(target,true);
 assert.equal(update().waypoint,goal.id);
 a.stop();assert.equal(update().waypoint,undefined);assert.equal(a.nextArea,undefined);
});

test('automatic routing avoids threatened landings and never bypasses a locked road',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const g=new GameSession(44,world),pilot=new Automation(),town=getArea('S01'),via=getArea('S02'),goal:AreaDef={...getArea('S19'),enemies:[{id:'threat',kind:'raider',x:9,z:2}]};
 g.enter(via);g.enter(goal);g.enter(town);g.state.flags['egg-road-cart']=g.state.flags['egg-road-bridge']=true;
 const enemy=g.state.encounters[goal.id][0];Object.assign(enemy,authoredWaypoint(goal)!.point);
 const target={area:goal.id,point:goal.spawn,label:goal.name};
 pilot.navigate(target);
 assert.equal(pilot.update(g,world,AREAS,.05).waypoint,via.id);
 enemy.hp=0;
 pilot.navigate(target);
 assert.equal(pilot.update(g,world,AREAS,.05).waypoint,goal.id);
 const locked:AreaDef={...town,exits:town.exits.map(exit=>({...exit,storyGate:true,requires:'missing_key'}))};
 pilot.navigate(target);
 const step=pilot.update(g,world,{...AREAS,[town.id]:locked},.05);
 assert.equal(step.waypoint,undefined);assert.equal(step.travel,undefined);assert.equal(pilot.nextArea,undefined);
 assert.ok(pilot.paused);
});

test('map travel preserves resources, encounters, merchant stock and quest progress, including same-area return',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0},game=new GameSession(2,world),town=getArea('S01'),pass:AreaDef={...getArea('S02'),enemies:[{id:'guard',kind:'raider',x:11,z:9,hp:60}]};
 game.enter(town);game.enter(pass);game.state.enemies[0].hp=17;game.enter(town,{x:13,z:-11});
 game.state.player.hp=37;game.state.player.focus=12;game.state.player.healthPotions=0;game.state.cooldowns.consumable=3;
 const before=game.snapshot();assert.equal(game.fastTravelAvailability(pass).available,true);assert.equal(game.fastTravel(pass),true);
 assert.equal(game.fastTravel(pass),false,'a second request cannot start during loading');
 game.enter(pass,pass.spawn,true);game.completeFastTravel(true);
 assert.equal(game.state.player.hp,37);assert.equal(game.state.player.focus,12);assert.equal(game.state.player.healthPotions,0);assert.equal(game.state.cooldowns.consumable,3);
 assert.equal(game.state.enemies[0].hp,17);assert.deepEqual(game.state.merchantStock,before.merchantStock);assert.deepEqual(game.state.receipts,before.receipts);assert.deepEqual(game.state.progression,before.progression);
 assert.equal(game.fastTravelAvailability(pass).available,false,'already beside the rune');
 game.state.player.x=14;game.state.player.z=-9;assert.equal(game.fastTravelAvailability(pass).available,true);
 assert.equal(game.fastTravel(pass),true);game.enter(pass,pass.spawn,true);game.completeFastTravel(true);assert.equal(game.state.enemies[0].hp,17);
});

test('map travel rejects combat, projectiles and unfinished interactions; failure restores the whole snapshot',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0},game=new GameSession(3,world),town=getArea('S01');
 game.enter(town,{x:13,z:-11});game.state.flags['waypoint:S01']=true;
 const ready=()=>game.fastTravelAvailability(town).available;assert.equal(ready(),true);
 game.state.dialogue={id:'test',speaker:'test',text:'test',options:[]} as any;assert.equal(ready(),false);game.state.dialogue=null;
 game.state.projectiles.push({owner:'enemy',x:12,z:-11,remaining:1} as any);assert.equal(ready(),false);game.state.projectiles=[];
 game.state.enemies.push({id:'nearby',x:12,z:-11,hp:10,kind:'raider',phase:'approach'} as any);assert.equal(ready(),false);game.state.enemies=[];
 const before=game.snapshot();assert.equal(game.fastTravel(town),true);game.enter(town,town.spawn,true);game.completeFastTravel(false);assert.deepEqual(game.snapshot(),before);assert.equal(ready(),true);
});

test('quest automation waits for a passing projectile, then continues across maps',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const origin={x:0,z:0};
 const exit={...origin,id:'east',to:'S02',label:'east',entry:origin};
 const onward={...origin,id:'onward',to:'S19',label:'onward',entry:origin};
 const town={...getArea('S01'),spawn:origin,enemies:[],exits:[exit]};
 const pass={...getArea('S02'),spawn:origin,enemies:[],exits:[onward]};
 const areas={S01:town,S02:pass,S19:getArea('S19')};
 const game=new GameSession(4,world);game.enter(town);
 const automation=new Automation();automation.setMode('quest');
 automation.navigate({area:'S19',point:origin,label:'mill',stageId:'egg-road-tracks'},true);
 game.state.projectiles.push({id:'passing-shot',kind:'crossbow',owner:'enemy',x:0,z:1,angle:0,speed:8,remaining:4,damage:1,weapon:'crossbow',hits:[],leg:'out',returning:false,charged:false,pierce:1,age:0});
 assert.equal(game.travel(exit).some(e=>e.type==='travel'),false,'safety rule applies to manual travel too');
 const step=automation.update(game,world,areas,.05);
 assert.equal(step.travel,undefined);assert.equal(automation.active,true);
 for(let i=0;i<10;i++)game.advance(.05,step.input);
 assert.equal(game.exitThreat(),undefined);
 assert.equal(automation.update(game,world,areas,.05).travel,exit);
 assert.equal(game.travel(exit).some(e=>e.type==='travel'),true);
 game.enter(pass,origin);automation.refreshArea();
 assert.equal(automation.destination?.area,'S19');assert.equal(automation.update(game,world,areas,.05).travel,onward);
});

test('automatic combat drinks at the end of the current swing before chaining another',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const origin={x:0,z:0};
 const area:AreaDef={...getArea('S01'),spawn:origin,objects:[],exits:[],enemies:[{id:'opponent',kind:'raider',x:0,z:.8}]};
 for(const mode of ['quest','idle'] as const){
  const game=new GameSession(5,world);game.enter(area);
  const {state}=game,player=state.player,enemy=state.enemies[0];
  enemy.hp=enemy.maxHp=500;enemy.phase='recovery';enemy.phaseTime=60;
  state.combat.activeSlots.fill(null);state.combat.ultimate=null;delete state.progression.learned.COM_02;
  const auto=new Automation();auto.setMode(mode);
  if(mode==='quest')auto.navigate({area:area.id,point:enemy,label:'opponent',enemyId:enemy.id,stageId:'egg-road-tracks'},true);
  for(let i=0;i<100&&state.action?.comboStage!==3;i++)game.advance(.02,{x:0,z:0,attack:true,aim:0});
  const swing=state.action;assert.equal(swing?.comboStage,3);
  const lowHealth=Math.floor(player.maxHp*.45),stock=player.healthPotions;
  player.hp=lowHealth;
  for(let i=0;i<30&&state.action===swing;i++){
   const step=auto.update(game,world,{[area.id]:area},.02);
   assert.equal(player.healthPotions,stock,'the current swing completes normally before drinking');
   game.advance(.02,step.input,mode==='idle');
  }
  assert.equal(state.action,null,'automation leaves a gap after the third swing');
  const step=auto.update(game,world,{[area.id]:area},.02);
  assert.ok(player.hp>lowHealth);assert.equal(player.healthPotions,stock-1);
  assert.equal(state.cooldowns.consumable,8);
  const events=game.advance(.02,step.input,mode==='idle');
  assert.equal(events.filter(e=>e.type==='consumable'&&e.health).length,1);
  player.hp=lowHealth;
  auto.update(game,world,{[area.id]:area},.02);
  assert.equal(player.healthPotions,stock-1,'shared cooldown still applies');
  assert.equal(auto.active,true);
 }
});

test('capped task automation waits and selects newly opened main story before an old tracked task',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const origin={x:0,z:0};
 const relay={...origin,id:'new-story-relay',action:'checkpoint',label:'新主线入口',description:'新主线入口',radius:2};
 const area:AreaDef={...getArea('H01'),spawn:origin,enemies:[],objects:[relay]};
 const areas={...AREAS,H01:area};
 const game=new GameSession(32,world);
 awardXp(game.state.progression,'test:level-cap',PLAYER_MAX_XP);
 game.state.progression.skillPoints=0;game.enter(area);
 for(const stage of CAMPAIGN_STAGES)game.state.receipts[campaignStageKey(stage.id)]=true;
 const oldTask=JOURNEY_TASKS.find(task=>task.chapter===2)!;
 const auto=new Automation();auto.setMode('quest',oldTask.id);
 const waiting=auto.update(game,world,areas,.05);
 assert.equal(waiting.save,true);
 assert.equal(auto.active,false);
 assert.ok(game.highlandErrands.view(),'old repeatable errands are available');
 assert.equal(game.journey.canResumeNewMainStory(),false,'the same content does not restart automation');

 const next:CampaignStage={id:'test-new-main',chapter:2,area:area.id,name:'新主线',story:'测试开放新阶段',experience:0,targetTotalXp:0,actions:[{kind:'action',area:area.id,action:relay.action,flag:'test:new-main'}]};
 const phase=CAMPAIGN_PHASES[2] as {released:boolean};
 const wasReleased=phase.released;
 const preview={...PLAYABLE_CHAPTERS[1],id:3,level:21,endLevel:30} as unknown as typeof PLAYABLE_CHAPTERS[number];
 CAMPAIGN_STAGES.push(next);
 try{
  assert.equal(game.journey.canResumeNewMainStory(),true,'additional story in the same chapter can resume');
  next.chapter=3;phase.released=false;
  assert.equal(game.journey.canResumeNewMainStory(),false,'unreleased chapters are ignored');
  phase.released=true;if(!wasReleased)PLAYABLE_CHAPTERS.push(preview);
  assert.equal(game.journey.canResumeNewMainStory(),false,'unmet chapter prerequisites block resume');
  game.state.receipts[journeyBossKey(2)]=true;
  assert.equal(game.journey.canResumeNewMainStory(),true,'the old cap is sufficient to enter the next chapter');
  const guide=journeyGuidance(game,areas,world,oldTask.id,'task',2,{automatic:true,finite:true});
  assert.equal(guide?.destination.stageId,next.id);
  assert.equal(guide?.destination.objectId,relay.id);
  assert.equal(guide?.destination.taskId,undefined);
  auto.setMode('quest',oldTask.id);
  assert.equal(auto.update(game,world,areas,.05).interact,relay.id);
  assert.ok(game.journey.clearMainStoryWait());
  assert.equal(game.journey.canResumeNewMainStory(),false,'explicit stop cancels the saved wait');
 }finally{
  if(!wasReleased)PLAYABLE_CHAPTERS.pop();
  phase.released=wasReleased;
  CAMPAIGN_STAGES.pop();
 }
});
