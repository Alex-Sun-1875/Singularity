import {backpackChests,backpackMaps,backpackNotice,backpackTabNotices} from '../assets/scripts/treasure/common/BackpackChests';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameSession} from '../assets/scripts/core/GameSession';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {GUILD_JOBS,GUILD_POSTINGS,boardFor,legendary,type GuildJob} from '../assets/scripts/data/automation/GuildPostings';
import {guildTier,guildPrize,MAP_ROOMS} from '../assets/scripts/data/automation/GuildRewards';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {BOARD,INN,MIRA,POSTINGS,LAST_SLOT,guildDestination,bountyNotice,bountyDestination} from '../assets/scripts/journey/common/MercenaryContracts';
import {bountyRoll,bountyTarget,guildStop,guildWeek} from '../assets/scripts/automation/common/Bounty';
import {guildSteps,mercenaryText as t} from '../assets/scripts/journey/locales/MercenaryText';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {authoredWaypoint} from '../assets/scripts/navigation/common/FastTravel';
import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
import {riverDistrict,riverObstacles} from '../assets/scripts/data/chapters/chapter-03/RiverFields';
import {navigationGuidance} from '../assets/scripts/journey/common/JourneyGuide';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {availableRoutes} from '../assets/scripts/automation/common/AutomationRoute';
import {bountyBox,boxChoices,discovery,opening,guildVault,guildLoot,validateVault,guildSource,openGuildBox} from '../assets/scripts/treasure/common/GuildVault';
import {DUPLICATE_MATERIAL} from '../assets/scripts/data/treasure/BountyChests';
import {equipmentStackLimit} from '../assets/scripts/data/equipment/Equipment';
import {equipmentD20} from '../assets/scripts/equipment/common/EquipmentRandom';
import {startCheckpoint} from '../assets/scripts/debug/common/QuickJourney';
import {EGG_DELIVERY} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import {campaignStageKey} from '../assets/scripts/data/journey/CampaignStages';
import {CHECKPOINTS} from '../assets/scripts/shared/QuickData';
const inn=AREAS[INN],board=inn.objects.find(o=>o.id===BOARD)!,mira=inn.objects.find(o=>o.id===MIRA)!;
const world:WorldQuery={height:()=>0,visible:()=>true,move:(p,d)=>({x:p.x+d.x,z:p.z+d.z})};
const monday=Date.UTC(2026,11,14,2),day=86400000;
// River fields load their collision plan with the scene. Elsewhere the base
// area omits terrain barriers such as the water on both sides of a bridge.
function siteNavigation(id:string){
 const area=AREAS[id],district=riverDistrict(id);
 const obstacles=district?riverObstacles(JSON.parse(readFileSync('assets/resources/expedition/'+district.key+'/plan.json','utf8'))):
  [...area.obstacles,...getTerrain(area).barriers];
 return new Navigation(area.width,area.depth,obstacles,true);
}
function session(level=30,seed=73013,clock=()=>monday,complete=true){
 const g=new GameSession(seed,world,clock),s=g.state;
 g.enter(inn,mira);g.interact(mira);g.choose('accept');s.flags['egg-road-cart']=true;
 awardXp(s.progression,'fixture',cumulativeXp(level));
 if(level>=11){s.receipts[campaignStageKey(EGG_DELIVERY)]=true;s.flags['egg-road-gate']=true;s.flags.m4_bridge_open=true;}
 if(complete&&level>=20){s.receipts[campaignStageKey('c2-contact')]=true;s.receipts['journey:boss:2']=true;}
 g.enter(inn,board);return g;
}
function visit(g:GameSession){
 g.enter(inn,board);g.interact(board);assert.equal(g.state.dialogue?.id,POSTINGS);
}
function accept(g:GameSession,job:GuildJob,mode='sign',plan=''){
 visit(g);
 const action=g.state.dialogue!.options.find(o=>o.id.startsWith(mode+':'+job+':'));
 assert.ok(action,job);g.choose(action.id+plan);
 if(legendary(job)||plan==='/both'){
  const reward=g.state.dialogue?.options.find(o=>o.id.endsWith('/weaponBox'));
  assert.ok(reward,job);g.choose(reward.id);
 }
}
function complete(g:GameSession){
 const b=g.state.bounty!;
 g.enter(AREAS[b.area]);
 for(let i=0;i<3;i++){
  assert.equal(b.site,i);const dest=guildDestination(g.state)!,stop=guildStop(b)!;
  Object.assign(g.state.player,dest.point);
  if(stop.enemy){
   assert.ok(g.investigateBounty());const target=g.state.enemies.find(e=>e.id===bountyTarget(b))!;
   assert.equal(target.templateId,stop.enemy);
   target.hp=0;target.phase='dead';Object.assign(g.state.player,{x:target.x,z:target.z});
   assert.ok(g.finishBountyFight());
  }else g.interactDock(g.dockAction()!.id);
 }
 assert.equal(b.phase,'paid');
 g.enter(inn,mira);
 const r=g.gems.settleBounty(g.bountyLedger().day);assert.ok(r,b.kind);return r;
}
test('HUD shows board, live steps, settlement and daily reset without starting automation',()=>{
 let now=monday;
 assert.equal(t('group'),'悬赏任务');
 for(const level of [1,5]){
  const recruit=session(level);
  assert.deepEqual(bountyNotice(recruit),{title:t('guild'),status:'今日 0/10',action:'前往',ready:false,travel:'idle'});
  assert.equal(bountyDestination(recruit.state).objectId,BOARD);
  assert.equal(bountyDestination(recruit.state).bountyRoute,true);
  assert.equal(guildVault(recruit.state,recruit.bountyLedger().week).maps.length,0);
 }
 const g=session(6,73013,()=>now);
 assert.deepEqual(bountyNotice(g),{title:t('guild'),status:'今日 0/10',action:'前往',ready:false,travel:'idle'});
 assert.equal(bountyNotice(g,'running')?.travel,'running');
 assert.equal(bountyNotice(g,'paused')?.travel,'paused');
 assert.equal(bountyDestination(g.state).objectId,BOARD);
 accept(g,'seal');
 const b=g.state.bounty!;
 assert.deepEqual(bountyNotice(g),{title:t('seal'),status:'调查 1/3',action:'出发',ready:false,travel:'idle'});
 assert.equal(bountyNotice(g,'running')?.action,'停止');
 assert.equal(bountyNotice(g,'paused')?.action,'继续');
 assert.equal(bountyDestination(g.state).bountyRoute,true);
 assert.equal(bountyDestination(g.state).guildSiteId,guildDestination(g.state)?.guildSiteId);
 assert.ok(!b.continuous);
 b.site=1;b.phase='fight';
 assert.equal(bountyNotice(g)?.status,'战斗 2/3');
 b.phase='pursuit';b.remaining=4.2;
 assert.equal(bountyNotice(g)?.status,'追赏 5秒');
 b.phase='won';
 assert.equal(bountyDestination(g.state).objectId,MIRA);
 assert.equal(bountyDestination(g.state).bountyRoute,true);
 assert.deepEqual(bountyNotice(g),{title:t('seal'),status:'已完成',action:'交差',ready:true,travel:'idle'});
 assert.deepEqual(bountyNotice(g,'running'),{title:t('seal'),status:'已完成',action:'停止',ready:true,travel:'running'});
 assert.deepEqual(bountyNotice(g,'paused'),{title:t('seal'),status:'已完成',action:'继续',ready:true,travel:'paused'});
 const h=session(20,73013,()=>now);
 assert.ok(bountyNotice(h)?.title.startsWith('★'));
 accept(h,'kiln');assert.ok(bountyNotice(h)?.title.startsWith('★'));
 complete(h);assert.equal(bountyNotice(h)?.title,t('guild'));assert.equal(bountyNotice(h)?.status,'今日 1/10');
 for(let i=1;i<10;i++){accept(h,'gear');complete(h);}
 assert.equal(bountyNotice(h),undefined);
 now+=day;
 assert.equal(bountyNotice(h)?.status,'今日 0/10');assert.ok(bountyNotice(h)?.title.startsWith('★'));
});
test('thirty contracts, every signed route, encounter, letter and day gate',()=>{
 assert.equal(GUILD_JOBS.length,30);
 for(const job of GUILD_JOBS){
  const group=boardFor(job),post=GUILD_POSTINGS[job],a=AREAS[post.area];
  let now=monday;const g=session(job==='badge'?20:group.level,73013,()=>now);
  const path=availableRoutes(g,AREAS).get(a.id);assert.ok(path?.length,job);
  const nav=siteNavigation(a.id),arrival=authoredWaypoint(a)!.point;
  for(let v=0;v<3;v++){
   let point=path[path.length-1].entry;
   assert.ok(nav.path(arrival,post.routes[v][0]).length,job+' '+v+' from waypoint');
   for(const step of post.routes[v]){
    assert(!nav.blocked(step,.9),job+' '+v+' '+JSON.stringify(step));
    assert(nav.path(point,step).length,job+v+' '+JSON.stringify(point));point=step;
   }
   assert.equal(guildSteps(job,v).length,3);
   accept(g,job);
   assert.equal(g.state.bounty?.variant,v);assert.equal(g.state.bounty?.chapter,group.chapter);
   const r=complete(g);
   assert.equal(r.rolls.length,group.legend?2:1);
   assert.equal(g.mercenaries.rewardText(r).includes('收到'),v===2);
   if(group.legend){
    visit(g);assert(!g.mercenaries.guildOffers().some(o=>legendary(o.kind)));
    assert(bountyBox(r));g.choose('leave');now+=day;
   }
  }
  assert.equal(g.bountyLedger().completed[job],3);assert(t(`${job}Letter`).length>10);
 }
});
test('chapter gates, slot ten warning, and legend-first rotation through normal board actions',()=>{
 for(const [level,done,n] of [[6,true,3],[9,true,6],[11,true,9],[18,true,14],[20,false,15],[20,true,18],[21,true,21],[25,true,27],[30,true,30]] as const){
  const g=session(level,712,()=>monday,done);
  assert.equal(g.mercenaries.guildOffers().length,n+2);
 }
 const beforeHandoff=session(20,712,()=>monday,false);
 beforeHandoff.state.receipts['journey:boss:2']=true;
 assert.ok(!beforeHandoff.mercenaries.guildOffers().some(o=>legendary(o.kind)));
 const beforeBoss=session(20,712,()=>monday,false);
 beforeBoss.state.receipts[campaignStageKey('c2-contact')]=true;
 assert.ok(!beforeBoss.mercenaries.guildOffers().some(o=>legendary(o.kind)));
 const g=session(20);
 accept(g,'whistle','run:best','/both');
 const b=g.state.bounty!;
 assert(legendary(b.kind)&&b.continuous&&b.rotate);
 assert.equal(g.mercenaries.repeatKind(b),'whistle');
 assert.equal(bountyRoll(g.state.seed,b).pursue,false);
 assert.equal(bountyRoll(g.state.seed,{...b,lucky:true}).first.length,3);
 assert.equal(g.mercenaries.repeatKind({...b,kind:'whistle',fallback:undefined}),'sentry');
 const h=session(20);
 for(let i=0;i<9;i++){accept(h,'gear');complete(h);}
 accept(h,'gear');assert.equal(h.state.dialogue?.id,LAST_SLOT);assert.equal(h.state.bounty,undefined);
 h.choose('leave');accept(h,'kiln');complete(h);
 assert.equal(h.bountyLedger().records.length,10);assert(h.bountyLedger().legendUsed);
});
test('V5.2 bands, locked score, divine single die and choices, bow exclusions',()=>{
 assert.deepEqual(Array.from({length:20},(_,i)=>guildTier('ordinary',i+1)),[...Array(14).fill(1),2,2,2,3,3,4]);
 assert.deepEqual(Array.from({length:20},(_,i)=>guildTier('legend',i+1)),[...Array(12).fill(2),3,3,3,3,4,4,5,5]);
 for(const tier of [2,3,4,5] as const)for(let face=1;face<=20;face++)for(const level of [6,20,32,48,64,70,80]){
  const prize=guildPrize(tier,face,level);
  assert(prize.gems.every(n=>n>=1&&n<=5));assert(prize.gold>0);
  if(tier===5)assert.equal(prize.gems.length,face===1?12:face<=5?10:face<=10?8:face<=16?5:face<20?3:2);
 }
 assert.deepEqual(guildPrize(4,20,20).gems,[1,1,2,2,2,3]);
 const s=session(20).state;s.combat.family='BOW';s.equipment.ringLeft='SQ_LUCKY_RING';
 for(const face of [1,6,17,20]){
  const box={id:'b'+face,tier:5 as const,chapter:2,level:20};
  while(equipmentD20(s.seed,guildSource(box.id))!==face)s.seed++;
  const draw=openGuildBox(s,box);
  assert.deepEqual(draw.rolls,[face]);assert(!guildLoot(s,box,draw).item.endsWith('OFFHAND'));
  assert.equal(guildLoot(s,box,draw).chooseGem,face===1);
 }
});
test('weekly sixth ordinary map is unique, room and paid chest survive restore, repeated taps are inert',()=>{
 let now=monday;let g=session(6,73013,()=>now);
 for(const r of MAP_ROOMS)assert.ok(availableRoutes(g,AREAS).has(r));
 const view=()=>guildVault(g.state,g.bountyLedger().week);
 for(let i=0;i<8;i++){
  accept(g,'seal');complete(g);
  assert.equal(view().maps.length,i<5?2:3);
 }
 const m=view().maps[2];g.backpackAction('track:'+m.id);
 assert.equal(g.mercenaries.mapTarget()?.area,m.area);
 g.enter(AREAS[m.area],AREAS[m.area].spawn);
 g.interactDock(g.dockAction()!.id);
 assert(discovery(g.state,m.id));g.choose('find:'+m.id);assert(discovery(g.state,m.id)?.paid);
 g.choose('leave');assert.equal(view().maps.length,2);
 assert(view().boxes.length);
 for(const box of view().boxes){
  g.backpackAction('open:'+box.id);
  if(box.category==='weaponBox')g.choose('weapon:'+box.id+':sword');
  const before=opening(g.state,box.id)!;assert.equal(before.paid,boxChoices(box,before)===1);
  g=GameSession.restore(g.snapshot(),world,()=>now);g.enter(inn,board);
  if(!g.state.dialogue){g.backpackAction('open:'+box.id);}else g.choose('view:'+box.id);
  const loot=guildLoot(g.state,box,before);
  if(!before.paid)g.choose('pay:'+box.id);
  assert.ok(opening(g.state,box.id)?.paid);
  assert(g.state.inventory[loot.item]);validateVault(g.state);
  const paid=g.snapshot();g.choose('pay:'+box.id);assert.deepEqual(g.snapshot(),paid);
  g.choose('leave');g=GameSession.restore(g.snapshot(),world,()=>now);
  assert.deepEqual(opening(g.state,box.id)?.rolls,before.rolls);
 }
 const bad=g.snapshot(),key=guildSource(view().boxes[0].id);
 bad.receipts[key]=JSON.stringify({...opening(bad,view().boxes[0].id),rolls:[21]});assert.throws(()=>GameSession.restore(bad,world));
 const w=g.bountyLedger().week;now+=7*day;
 assert.equal(g.bountyLedger().week,w+1);assert.equal(g.bountyLedger().ordinary,0);assert.equal(view().maps.length,2);
 assert.equal(guildWeek(Math.floor((monday-3*3600000)/day)),w-1);
});

// Use the same validated high-level checkpoint shipped by the Web test profile.
// World collisions and the encounter loop are covered separately above and in dock-bounties.
function checkpoint(){
 const g=startCheckpoint(CHECKPOINTS[CHECKPOINTS.length-1],'WAR',world);
 g.enter(AREAS[g.state.area],g.state.player);
 g.enter(inn,board);g.developmentTools.run('lucky-ring');
 assert(g.equip('SQ_LUCKY_RING','ringLeft'));
 return g;
}
function ferryWorld():WorldQuery{
 const nav=siteNavigation('B16');
 return {height:getTerrain(AREAS.B16).height,visible:(a,b)=>nav.visible(a,b),path:(a,b)=>nav.path(a,b),
  move:(p,d,r)=>{
   const x=p.x+d.x,z=p.z+d.z;
   return [{x,z},{x,z:p.z},{x:p.x,z}].find(q=>!nav.blocked(q,r))??{x:p.x,z:p.z};
  }};
}
test('the third ferry order resumes at the riverbank, investigates the leak and completes the crossing',()=>{
 const original=checkpoint(),area=AREAS.B16,w=ferryWorld();
 for(let i=0;i<2;i++){accept(original,'ferry');complete(original);}
 accept(original,'ferry');original.enter(area,authoredWaypoint(area)!.point);
 const game=GameSession.restore(original.snapshot(),w),s=game.state,order=s.bounty!;
 game.enter(area,s.player);
 assert.equal(order.variant,2);
 const dest=bountyDestination(s);
 assert.equal(dest.label,'查漏水处');
 assert.equal(navigationGuidance(game,AREAS,w,dest)?.blocked,false);
 const {phases}=runFerry(game,w);
 assert.deepEqual([...phases],['0/track','1/track','2/track']);
 assert.equal(game.bountyLedger().records.length,2);
});
function runFerry(g:GameSession,w:WorldQuery){
 const s=g.state,order=s.bounty!,pilot=new Automation();
 pilot.setMode('bounty');
 const phases=new Set<string>();
 let foughtOnRoad=false;
 for(let frame=0;frame<4000&&pilot.active&&order.phase!=='paid';frame++){
  phases.add(order.site+'/'+order.phase);
  if(!order.site&&s.combat.engagement)foughtOnRoad=true;
  const step=pilot.update(g,w,AREAS,.05);
  if(step.prepare)g.allocateAutomaticProgression();
  if(step.equip)g.equip(step.equip.item,step.equip.slot);
  if(step.pickup)g.pickupLoot(step.pickup);
  g.advance(.05,step.input);
 }
 assert.ok(pilot.active,pilot.status);
 assert.equal(order.phase,'paid',pilot.status);
 assert.equal(bountyDestination(s).objectId,MIRA);
 assert.ok(!order.continuous);
 return {foughtOnRoad,phases};
}
test('a single ferry order clears the entry pack, continues all three steps and keeps manual turn-in',()=>{
 const area=AREAS.B16,w=ferryWorld();
 const g=startCheckpoint(CHECKPOINTS[CHECKPOINTS.length-1],'WAR',w),s=g.state;
 g.enter(AREAS[s.area],s.player);
 accept(g,'ferry');
 g.enter(area,AREAS.B13.exits.find(e=>e.to===area.id)!.entry);
 const {phases,foughtOnRoad}=runFerry(g,w);
 assert.ok(foughtOnRoad);
 assert.ok(phases.has('1/fight')&&phases.has('2/track'));
 assert.equal(g.bountyLedger().records.length,0);
});
test('one real chapter-three save keeps all 90 receipts, letters, opened boxes and equipped loot',()=>{
 let now=Date.now();
 const restore=(g:GameSession)=>GameSession.restore(g.snapshot(),world,()=>now);
 let g=restore(checkpoint());
 for(const job of GUILD_JOBS){
  for(let i=0;i<3;i++){
   const ledger=g.bountyLedger();
   if(ledger.records.length>=9||legendary(job)&&ledger.legendUsed)now+=day;
   accept(g,job);const r=complete(g);
   assert.equal(r.rolls.length,legendary(job)?3:2);
  }
  g=restore(g);assert.equal(g.bountyLedger().completed[job],3);
 }
 const view=()=>guildVault(g.state,g.bountyLedger().week);
 assert.equal(g.bountyLedger().serial,90);
 const boxes=view().boxes;
 assert.equal(boxes.length,90);
 const received=new Set<string>();
 for(const box of boxes){
  const bank={...g.state.gems.bank},fragments={...g.state.spirits?.fragments};
  g.backpackAction('open:'+box.id);
  if(box.category==='weaponBox')g.choose('weapon:'+box.id+':sword');
  const draw=opening(g.state,box.id)!;
  assert.equal(draw.rolls.length,box.tier===5?1:2);
  g.choose('view:'+box.id);
  if(g.state.dialogue?.options.some(o=>o.id==='next:'+box.id))g.choose('next:'+box.id);
  g.choose('pay:'+box.id);g.choose('leave');
  const paid=opening(g.state,box.id)!;assert(paid.paid);
  const loot=guildLoot(g.state,box,paid);
  if(box.category==='stoneBox'){
   assert.ok(Object.keys(loot.bank).length);
   for(const [key,count] of Object.entries(loot.bank))assert.equal(g.state.gems.bank[key],(bank[key]??0)+count);
  }else if(box.category==='spiritBox'){
   assert.ok(loot.spirit);
   const id=loot.spirit.id;
   assert.equal(g.state.spirits?.fragments[id],(fragments[id]??0)+loot.pieces);
  }else if(!paid.duplicate){
   assert.equal(box.category,'weaponBox');
   assert.ok(g.state.inventory[loot.item]);received.add(loot.item);
  }
 }
 g=restore(g);
 const item=[...received].find(id=>id!==g.state.equipment.weapon);assert.ok(item);
 assert(g.equip(item));g=restore(g);
 assert(Object.values(g.state.equipment).includes(item));
 assert.equal(view().boxes.filter(b=>!opening(g.state,b.id)?.paid).length,0);
});
test('a validated legend, forced single die and capacity failure keep one selected reward',()=>{
 const g=checkpoint();
 accept(g,'kiln');const r=complete(g);
 const b=bountyBox(r)!;assert.equal(b.tier,5);
 const s=g.state,held=openGuildBox(s,b,'sword');
 assert.equal(held.rolls.length,1);assert.equal(held.weapon,'sword');
 const {item,quality}=guildLoot(s,b,held),material=DUPLICATE_MATERIAL[quality];
 // A separate reward fills the last slot between locking the draw and claiming it.
 const count=s.inventory[item]??0;
 s.inventory[item]=equipmentStackLimit(item);s.player[material]=9999;
 g.backpackAction('open:'+b.id);g.choose('pay:'+b.id);
 assert.deepEqual(opening(s,b.id),held);assert.equal(s.player[material],9999);
 g.choose('leave');s.player[material]=0;
 if(count)s.inventory[item]=count;else delete s.inventory[item];
 g.backpackAction('open:'+b.id);g.choose('pay:'+b.id);
 assert.ok(opening(s,b.id)?.paid);assert.deepEqual(opening(s,b.id)?.rolls,held.rolls);
 assert.equal(s.inventory[item],count+1);assert.equal(s.player[material],0);
 g.choose('pay:'+b.id);
 assert.equal(GameSession.restore(g.snapshot(),world).state.inventory[item],count+1);
});
test('weekly room can award a divine chest and one chosen usable artifact, independent of fixed world chests',()=>{
 const week=guildWeek(Math.floor(monday/day)),id='m'+week+'-0';
 let seed=1;
 while(equipmentD20(seed,'guild-map:'+id)<19||equipmentD20(seed,guildSource(id))!==20)seed++;
 for(const choice of [0,6]){
  const g=session(6,1),s=g.state;s.seed=seed;
  g.backpackAction('track:'+id);
  const target=g.mercenaries.mapTarget()!;g.enter(AREAS[target.area],target.point);
  const fixed=structuredClone(s.treasure);
  g.interactDock(g.dockAction()!.id);g.choose('find:'+id);g.choose('leave');
  const box=guildVault(s,week).boxes[0];assert.equal(box.tier,5);
  g.backpackAction('open:'+id);g.choose('view:'+id);
  for(let i=0;i<choice;i++)g.choose('next:'+id);
  const draw=opening(s,id)!;assert.deepEqual(draw.rolls,[20]);
  const loot=guildLoot(s,box,draw);assert.equal(loot.quality,'神器');
  g.choose('pay:'+id);g.choose('leave');
  assert.equal(s.inventory[loot.item],1);assert(g.equip(loot.item));
  assert.deepEqual(s.treasure,fixed);
  const loaded=GameSession.restore(g.snapshot(),world,()=>monday);
  assert.equal(loaded.state.inventory[loot.item],1);
  assert(opening(loaded.state,id)?.paid);
 }
});

test('backpack maps work away from the board and only discovered rewards light the badge',()=>{
 let now=monday;
 const g=session(6,73013,()=>now),map=guildVault(g.state,g.bountyLedger().week).maps[0];
 visit(g);g.choose('track:'+map.id);assert(!g.mercenaries.mapTarget());g.choose('leave');
 g.enter(inn,mira);
 assert(!backpackNotice(g));
 assert.deepEqual(backpackTabNotices(g.state),{packChests:false,packMaps:false});
 g.backpackAction('find:'+map.id);assert(!discovery(g.state,map.id));
 g.backpackAction('track:'+map.id);assert.equal(g.mercenaries.mapTarget()?.area,map.area);
 g.enter(AREAS[map.area],AREAS[map.area].spawn);
 g.interactDock(g.dockAction()!.id);
 assert(backpackNotice(g));assert(discovery(g.state,map.id));
 assert.deepEqual(backpackTabNotices(g.state),{packChests:false,packMaps:true});
 now+=7*day;
 const restored=GameSession.restore(g.snapshot(),world,()=>now);
 const bag=()=>backpackMaps(restored.state,restored.bountyLedger().week);
 const chests=backpackChests(restored.state,restored.bountyLedger().week);
 assert.equal(chests.pending+chests.remaining,0);
 assert.deepEqual(backpackTabNotices(restored.state),{packChests:false,packMaps:true});
 assert.equal(bag().pending,1);assert.equal(bag().maps.length,3);
 if(restored.state.dialogue)restored.choose('find:'+map.id);
 else restored.backpackAction('find:'+map.id);
 restored.choose('leave');assert.equal(bag().maps.length,2);
 if(bag().mapBoxes.length){
  assert(backpackNotice(restored));
  restored.backpackAction('open:'+map.id);restored.choose('view:'+map.id);restored.choose('pay:'+map.id);restored.choose('leave');
 }
 assert(!backpackNotice(restored));
 assert.equal(bag().pending+bag().remaining,0);
 assert.deepEqual(backpackTabNotices(restored.state),{packChests:false,packMaps:false});
 validateVault(restored.state);
});
