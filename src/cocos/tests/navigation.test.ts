import {test} from 'node:test';import assert from 'node:assert/strict';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {directionArrow} from '../assets/scripts/navigation/common/DirectionArrow';
import {GameSession} from '../assets/scripts/core/GameSession';
import type {AreaDef,Point,WorldQuery} from '../assets/scripts/core/Contracts';
import {authoredWaypoint,chapterWaypoints,waypointUnlocked} from '../assets/scripts/navigation/common/FastTravel';
import {getArea,AREAS} from '../assets/scripts/data/world/WorldData';
import {journeyGuidance} from '../assets/scripts/journey/common/JourneyGuide';
import {JOURNEY_TASKS,PLAYABLE_CHAPTERS,journeyBossKey,playableArea,chapterForArea} from '../assets/scripts/data/journey/ChapterJourney';
import {CAMPAIGN_STAGES,campaignStageKey,type CampaignStage} from '../assets/scripts/data/journey/CampaignStages';
import {CAMPAIGN_PHASES,PLAYER_MAX_XP} from '../assets/scripts/data/progression/CampaignProgression';
import {awardXp} from '../assets/scripts/progression/common/Progression';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {availableRoutes,enemyApproachPath} from '../assets/scripts/automation/common/AutomationRoute';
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
test('shared regional routes preserve one-way exits and immediately reflect level and door changes',()=>{
 const exit=(id:string,to:string,extra:Partial<AreaDef['exits'][number]>={})=>({id,to,label:id,x:0,z:0,entry:{x:0,z:0},...extra});
 const areas:Record<string,AreaDef>={
  S01:{...getArea('S01'),exits:[exit('level','S02',{requiredLevel:5}),exit('door','S03',{requires:'open'})]},
  S02:{...getArea('S02'),exits:[exit('onward','S04')]},
  S03:{...getArea('S03'),exits:[exit('alternate','S04')]},
  S04:{...getArea('S04'),exits:[]},
 };
 const game=new GameSession(1,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0});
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

test('automation walks to a firing position and lands real bow damage without crossing a low barrier',()=>{
 const area:AreaDef={...getArea('H14'),id:'navigation-range',width:30,depth:30,spawn:{x:-9,z:0},enemies:[{id:'prey',kind:'raider',x:4,z:0,respawnSeconds:28}],objects:[],exits:[],buildings:[],obstacles:[{x:0,z:0,width:1,depth:30,height:.4}]};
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
 g.enter(town,{x:40,z:-35});
 assert.ok(waypointUnlocked(g.state.flags,town));
 assert.ok(!waypointUnlocked(g.state.flags,dock));
 g.enter(dock,{x:64,z:0});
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
 const g=new GameSession(42,world),a=new Automation(),start=getArea('S01'),via=getArea('S04'),goal=getArea('S07');
 g.enter(via);g.enter(start);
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
 const g=new GameSession(44,world),pilot=new Automation(),town=getArea('S01'),via=getArea('S04'),goal=getArea('S07');
 g.enter(via);g.enter(goal);g.enter(town);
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
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0},game=new GameSession(2,world),town=getArea('S01'),pass=getArea('S04');
 game.enter(town);game.enter(pass);game.state.enemies[0].hp=17;game.enter(town,{x:35,z:-32});
 game.state.player.hp=37;game.state.player.focus=12;game.state.player.healthPotions=0;game.state.cooldowns.consumable=3;
 const before=game.snapshot();assert.equal(game.fastTravelAvailability(pass).available,true);assert.equal(game.fastTravel(pass),true);
 assert.equal(game.fastTravel(pass),false,'a second request cannot start during loading');
 game.enter(pass,pass.objects.find(o=>o.action==='checkpoint'),true);game.completeFastTravel(true);
 assert.equal(game.state.player.hp,37);assert.equal(game.state.player.focus,12);assert.equal(game.state.player.healthPotions,0);assert.equal(game.state.cooldowns.consumable,3);
 assert.equal(game.state.enemies[0].hp,17);assert.deepEqual(game.state.merchantStock,before.merchantStock);assert.deepEqual(game.state.receipts,before.receipts);assert.deepEqual(game.state.progression,before.progression);
 assert.equal(game.fastTravelAvailability(pass).available,false,'already beside the rune');
 game.state.player.x=30;game.state.player.z=-35;assert.equal(game.fastTravelAvailability(pass).available,true);
 assert.equal(game.fastTravel(pass),true);game.enter(pass,pass.objects.find(o=>o.action==='checkpoint'),true);game.completeFastTravel(true);assert.equal(game.state.enemies[0].hp,17);
});

test('map travel rejects combat, projectiles and unfinished interactions; failure restores the whole snapshot',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0},game=new GameSession(3,world),town=getArea('S01');
 game.enter(town,{x:30,z:-30});game.state.flags['waypoint:S01']=true;
 const ready=()=>game.fastTravelAvailability(town).available;assert.equal(ready(),true);
 game.state.dialogue={id:'test',speaker:'test',text:'test',options:[]} as any;assert.equal(ready(),false);game.state.dialogue=null;
 game.state.projectiles.push({owner:'enemy',x:29,z:-30,remaining:1} as any);assert.equal(ready(),false);game.state.projectiles=[];
 game.state.enemies.push({id:'nearby',x:29,z:-30,hp:10,kind:'raider',phase:'approach'} as any);assert.equal(ready(),false);game.state.enemies=[];
 const before=game.snapshot();assert.equal(game.fastTravel(town),true);game.enter(town,town.spawn,true);game.completeFastTravel(false);assert.deepEqual(game.snapshot(),before);assert.equal(ready(),true);
});

test('quest automation waits for a passing projectile, then continues across maps',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};
 const origin={x:0,z:0};
 const exit={...origin,id:'east',to:'S04',label:'east',entry:origin};
 const onward={...origin,id:'onward',to:'S07',label:'onward',entry:origin};
 const town={...getArea('S01'),spawn:origin,enemies:[],exits:[exit]};
 const pass={...getArea('S04'),spawn:origin,enemies:[],exits:[onward]};
 const areas={S01:town,S04:pass,S07:getArea('S07')};
 const game=new GameSession(4,world);game.enter(town);
 const automation=new Automation();automation.setMode('quest');
 automation.navigate({area:'S07',point:origin,label:'mill',stageId:'c1-mill'},true);
 game.state.projectiles.push({id:'passing-shot',kind:'crossbow',owner:'enemy',x:0,z:1,angle:0,speed:8,remaining:4,damage:1,weapon:'crossbow',hits:[],leg:'out',returning:false,charged:false,pierce:1,age:0});
 assert.equal(game.travel(exit).some(e=>e.type==='travel'),false,'safety rule applies to manual travel too');
 const step=automation.update(game,world,areas,.05);
 assert.equal(step.travel,undefined);assert.equal(automation.active,true);
 for(let i=0;i<10;i++)game.advance(.05,step.input);
 assert.equal(game.exitThreat(),undefined);
 assert.equal(automation.update(game,world,areas,.05).travel,exit);
 assert.equal(game.travel(exit).some(e=>e.type==='travel'),true);
 game.enter(pass,origin);automation.refreshArea();
 assert.equal(automation.destination?.area,'S07');assert.equal(automation.update(game,world,areas,.05).travel,onward);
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
  if(mode==='quest')auto.navigate({area:area.id,point:enemy,label:'opponent',enemyId:enemy.id,stageId:'c1-mill'},true);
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
