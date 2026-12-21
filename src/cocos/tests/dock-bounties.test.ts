import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSession} from '../assets/scripts/core/GameSession';
import type {Point,WorldQuery} from '../assets/scripts/core/Contracts';
import {guildVault} from '../assets/scripts/treasure/common/GuildVault';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {DOCK_JOBS,DOCK_POSTINGS,type DockJob} from '../assets/scripts/data/chapters/chapter-01/DockBounties';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {BOARD,GUILD,INN,MIRA,POSTINGS,RESULT,bountyDestination,guildDestination} from '../assets/scripts/journey/common/MercenaryContracts';
import {bountyReady,bountyTarget,guildStop,guildVariant,type BountyKind} from '../assets/scripts/automation/common/Bounty';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {navigationGuidance} from '../assets/scripts/journey/common/JourneyGuide';
import {objectiveTarget} from '../assets/scripts/journey/common/ObjectiveTarget';

const inn=AREAS[INN],board=inn.objects.find(o=>o.id===BOARD)!,mira=inn.objects.find(o=>o.id===MIRA)!;
const world:WorldQuery={height:()=>0,visible:()=>true,move:(p,d)=>({x:p.x+d.x,z:p.z+d.z})};
const midnight=Date.UTC(2026,11,16,16);
function session(level=6,w=world,clock=()=>midnight-1000){
 const game=new GameSession(73013,w,clock);
 awardXp(game.state.progression,'fixture',cumulativeXp(level));
 game.enter(inn,mira);game.interact(mira);game.choose('accept');
 // The current prologue gates the roads out of town at the cart.
 game.state.flags['egg-road-cart']=true;
 game.enter(inn,board);
 return game;
}
function sign(game:GameSession,kind:BountyKind,automatic=false){
 game.enter(inn,board);game.interact(board);
 const dialogue=game.state.dialogue!;
 assert.equal(dialogue.id,POSTINGS);
 const action=dialogue.options.find(o=>o.id.startsWith((automatic?'run:low:':'sign:')+kind+':'));
 assert.ok(action);game.choose(action.id);
 return game.state.bounty;
}
function restore(game:GameSession){
 const copy=GameSession.restore(game.snapshot(),world,()=>midnight-1000);
 copy.enter(AREAS[copy.state.area],copy.state.player);
 return copy;
}

test('level one can sign either field bounty, retain the order and still browse apprentice jobs',()=>{
 for(const kind of ['wanted','hunt'] as const){
  const g=session(1);
  g.interact(board);
  assert.deepEqual(g.mercenaries.guildOffers().map(o=>o.kind),['wanted','hunt']);
  const postings=g.mercenaries.postings();
  assert.deepEqual(postings.map(p=>p.job.id),['trail','watch','sweep']);
  const watch=postings.find(p=>p.job.enemy==='ranged')!;
  assert.ok(AREAS[watch.area].enemies.some(e=>e.packId&&e.kind==='archer'));
  const action=g.state.dialogue!.options.find(o=>o.id.startsWith('sign:'+kind+':'));
  assert.ok(action);g.choose(action.id);
  const b=g.state.bounty!;
  assert.equal(b.level,1);assert.equal(b.kind,kind);assert.equal(b.area,kind==='wanted'?'S01':'S02');
  assert.equal(b.continuous,false);assert.deepEqual(restore(g).state.bounty,b);
 }
});

test('field bounty guidance goes from investigation to the live target and then arrest',()=>{
 for(const kind of ['wanted','hunt'] as const){
  const g=session(1),order=sign(g,kind)!,s=g.state;
  g.enter(AREAS[order.area],bountyDestination(s).point);
  const guide=()=>navigationGuidance(g,AREAS,world,bountyDestination(s));
  assert.equal(objectiveTarget(g,guide())?.action,'调查');
  const events=g.advance(.05,{x:0,z:0});
  assert.ok(events.some(e=>e.type==='mercenary_progress'&&e.id===GUILD));
  const enemy=s.enemies.find(e=>e.id===bountyTarget(order))!;
  assert.equal(guide()?.targetType,'enemy');
  assert.equal(guide()?.targetId,enemy.id);
  if(kind==='wanted'){
   enemy.hp=0;enemy.phase='dead';
   assert.equal(guide()?.instruction,'靠近拘捕');
   assert.deepEqual(guide()?.point,{x:enemy.x,z:enemy.z});
  }
 }
});

test('dock postings use the regional unlock, a shared day limit, locked terms and a non-repeating cycle',()=>{
 const low=session(5),unlocked=session(6);
 low.interact(board);unlocked.interact(board);
 assert.equal(low.state.dialogue?.id,POSTINGS);
 const seal=unlocked.state.dialogue!.options.find(o=>o.id.startsWith('sign:seal:'));
 assert.ok(seal);
 assert.ok(!low.state.dialogue!.options.some(o=>o.id.startsWith('sign:seal:')));
 // The locked board omits the action. Even a known choice cannot sign it.
 low.choose(seal.id);
 assert.equal(low.state.bounty,undefined);
 unlocked.choose(seal.id);
 assert.equal(unlocked.state.bounty?.kind,'seal');
 assert.equal(low.mercenaries.postings().length,3);
 const high=session(20);
 assert.equal(sign(high,'gear')?.level,8);
 assert.equal(high.state.bounty?.chapter,1);
 const broken=high.snapshot();broken.bounty!.variant=1;
 assert.throws(()=>GameSession.restore(broken,world));
 const forged=high.snapshot();forged.bounty!.site=4;
 assert.throws(()=>GameSession.restore(forged,world));
 const legacy=session();
 const order=sign(legacy,'wanted')!;
 assert.equal(order.variant,undefined);
 assert.deepEqual(restore(legacy).state.bounty,order);
 assert.deepEqual(Array.from({length:9},(_,i)=>guildVariant(i)),[0,1,2,1,2,0,2,0,1]);
});

test('all nine manual cases resume at their stop, require local actions and unlock exactly three letters',()=>{
 let g=session();
 for(const job of [...DOCK_JOBS,'seal'] as const){
  const completed=g.bountyLedger().completed[job];
  for(let i=0;i<(completed?1:3);i++){
   const order=sign(g,job)!;
   assert.equal(order.variant,completed?1:i);
   assert.equal(order.area,DOCK_POSTINGS[job].area);
   g.enter(AREAS[order.area]);
   for(let site=0;site<3;site++){
    g=restore(g);
    const b=g.state.bounty!,stop=guildStop(b)!;
    assert.equal(b.site,site);
    assert.equal(b.phase,'track');
    const dest=guildDestination(g.state)!;
    assert.deepEqual(dest.point,{x:stop.x,z:stop.z});
    assert.equal(g.dockAction(),undefined);
    Object.assign(g.state.player,dest.point);
    g.mercenaries.progressBounty(.05);
    if(stop.enemy){
     g=restore(g);
     const target=g.state.enemies.find(e=>e.id===bountyTarget(g.state.bounty!))!;
     assert.equal(target.templateId,stop.enemy);
     target.hp=0;target.phase='dead';
     if(stop.capture){
      assert.equal(g.finishBountyFight(),false);
      Object.assign(g.state.player,{x:target.x,z:target.z});
     }
     assert(g.finishBountyFight());
    }else{
     assert.equal(b.site,site);
     const action=g.dockAction()!;
     const guide=navigationGuidance(g,AREAS,world,dest);
     assert.equal(objectiveTarget(g,guide)?.id,action.id);
     assert.equal(guide?.instruction,action.verb);
     assert.ok(g.interactDock(action.id).some(e=>e.type==='mercenary_progress'));
     assert.deepEqual(g.interactDock(action.id),[]);
    }
   }
   assert.equal(g.state.bounty!.phase,'paid');
   assert.equal(g.gems.settleBounty(g.bountyLedger().day),undefined);
   g.enter(inn,mira);g.interact(mira);g.choose('roll');g.choose('claim');
   assert.equal(g.state.dialogue!.id,RESULT);
   assert.equal(g.state.dialogue!.text.includes('收到'),!completed&&i===2);
   g.choose('claim');g.choose('leave');g=restore(g);
   assert.equal(g.bountyLedger().completed[job],completed+i+1);
   assert.equal(g.state.gems.drills,g.bountyLedger().serial);
  }
 }
 assert.deepEqual(DOCK_JOBS.map(id=>g.bountyLedger().completed[id]),[4,3,3]);
 assert.equal(sign(g,'hunt'),undefined);
 assert.equal(sign(g,'fang'),undefined);
 const tomorrow=GameSession.restore(g.snapshot(),world,()=>midnight+1);
 assert.equal(tomorrow.bountyLedger().records.length,0);
 assert.equal(sign(tomorrow,'fang')?.variant,1);
});

test('retry keeps the signed case, current encounter, and counter until delivery',()=>{
 const g=session(),b=sign(g,'fang')!;
 const area=AREAS[b.area];
 g.enter(area,guildDestination(g.state)!.point);
 const first=g.dockAction()!;
 g.interactDock(first.id);
 const second=guildDestination(g.state)!.point;
 Object.assign(g.state.player,second);
 assert(g.investigateBounty());
 const before=structuredClone(b);
 g.state.player.hp=0;g.state.status='dead';g.retry();
 g.enter(AREAS[g.state.area],g.state.player);
 const resumed=restore(g);
 assert.deepEqual(resumed.state.bounty,before);
 assert.equal(resumed.bountyLedger().completed.fang,0);
 resumed.enter(area,second);
 assert.equal(resumed.state.enemies.filter(e=>e.id===bountyTarget(before)).length,1);
});

test('a timed-out pursuit across midnight keeps the case, chest and letter credit without gold',()=>{
 let now=midnight-1000;
 const g=session(6,world,()=>now),b=sign(g,'seal',true)!;
 g.enter(AREAS[b.area]);
 for(let i=0;i<3;i++){
  Object.assign(g.state.player,guildDestination(g.state)!.point);
  g.mercenaries.progressBounty(.05,true);
  if(b.phase==='fight'){
   const target=g.state.enemies.find(e=>e.id===bountyTarget(b))!;
   target.hp=0;target.phase='dead';Object.assign(g.state.player,{x:target.x,z:target.z});
   assert(g.finishBountyFight());
  }
 }
 assert.equal(b.phase,'pursuit');
 const snapshot=g.snapshot();now+=2000;
 const resumed=GameSession.restore(snapshot,world,()=>now);
 resumed.enter(AREAS[b.area],snapshot.player);
 resumed.mercenaries.progressBounty(61);
 const gold=resumed.state.player.gold;
 resumed.enter(inn,mira);
 assert.equal(resumed.gems.settleBounty(resumed.bountyLedger().day)?.outcome,'lost');
 assert.equal(resumed.bountyLedger().completed.seal,1);
 assert.equal(resumed.bountyLedger().records.length,1);
 assert.equal(resumed.state.player.gold,gold);
 assert.equal(resumed.state.gems.drills,1);
 assert.deepEqual(resumed.state.gems.bank,{});
 assert.deepEqual(guildVault(resumed.state,-1).boxes.map(b=>b.category),['weaponBox']);
});

// Drive the actual inputs, collisions, combat and travel without a renderer.
function runRoute(job:DockJob|'wanted'|'hunt'){
 let nav:Navigation;
 function select(id:string){const a=AREAS[id];nav=new Navigation(a.width,a.depth,a.obstacles,true);}
 select(INN);
 const w:WorldQuery={height:()=>0,path:(a,b)=>nav.path(a,b),visible:(a,b)=>nav.visible(a,b),
  move:(p,d,r)=>{
   const x=p.x+d.x,z=p.z+d.z;
   return [{x,z},{x,z:p.z},{x:p.x,z}].find(q=>!nav.blocked(q,r))??{x:p.x,z:p.z};
  }};
 const field=job==='wanted'||job==='hunt';
 const g=session(field?1:6,w),s=g.state,pilot=new Automation();
 sign(g,job,true);pilot.setMode('bounty');
 let returns=0,drillsBeforeTurnIn=0;
 const enter=(area:string,entry:Point,warp=false)=>{select(area);g.enter(AREAS[area],entry,warp);};
 for(let frame=0;frame<32000&&pilot.active;frame++){
  const step=pilot.update(g,w,AREAS,.05);
  if(step.waypoint){
   if(step.waypoint===INN){assert(bountyReady(s.bounty!));returns++;drillsBeforeTurnIn=s.gems.drills;}
   assert(g.fastTravel(AREAS[step.waypoint]));
   enter(step.waypoint,s.player,true);g.completeFastTravel(true);continue;
  }
  if(step.travel){
   const exit=step.travel;
   assert(g.travel(exit).some(e=>e.type==='travel'));enter(exit.to,exit.entry);continue;
  }
  if(step.prepare)g.allocateAutomaticProgression();
  if(step.equip)g.equip(step.equip.item,step.equip.slot);
  if(step.pickup)g.pickupLoot(step.pickup);
  g.advance(.05,step.input);
  if(s.bounty?.serial===(field?2:4))break;
 }
 if(field){
  assert.equal(s.bounty?.serial,2,job+' '+s.area+' '+pilot.status+' '+s.status+' '+s.bounty?.phase);
  const paid=g.bountyLedger().records;
  assert.equal(paid.length,1);assert.equal(paid[0].level,1);assert.equal(paid[0].kind,job);
  // Clearing packs en route can independently award a drill.
  assert.equal(s.gems.drills-drillsBeforeTurnIn,1);assert.equal(returns,1);
  assert.deepEqual(restore(g).bountyLedger().records,paid);
  assert.deepEqual(guildVault(s,-1).boxes.map(b=>b.category),[job==='hunt'?'spiritBox':'weaponBox']);return;
 }
 assert.equal(s.bounty?.serial,4,job+' '+s.area+' '+pilot.status);
 assert.equal(s.bounty?.kind,job);assert.equal(s.bounty?.variant,1);
 assert.deepEqual(g.bountyLedger().records.map(r=>r.variant),[0,1,2]);
 assert.equal(returns,3);
 assert.equal(GameSession.restore(g.snapshot(),w).bountyLedger().completed[job],3);
}
for(const job of ['wanted','hunt'] as const)test('level-one field order pays and signs again · '+job,()=>runRoute(job));
for(const job of DOCK_JOBS)test('continuous bounty takes all three routes and signs again · '+job,()=>runRoute(job));
