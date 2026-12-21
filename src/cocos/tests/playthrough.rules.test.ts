import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {GameSession,validateSnapshot} from '../assets/scripts/core/GameSession';
import type {Point,WorldQuery} from '../assets/scripts/core/Contracts';
import {SaveStore} from '../assets/scripts/persistence/common/SaveStore';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {availableRoute} from '../assets/scripts/automation/common/AutomationRoute';
import {CAMPAIGN_EVENTS} from '../assets/scripts/data/campaign/CampaignEvents';
import {campaignStageKey,nextCampaignStage} from '../assets/scripts/data/journey/CampaignStages';
import {EGG_ORDER,EGG_DELIVERY,ESCORT_PAY,escortSteps} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import type {CombatFamily} from '../assets/scripts/progression/common/CombatLoadouts';
import {MERCHANTS} from '../assets/scripts/data/equipment/Equipment';
import {BUILD_PROFILE} from '../assets/scripts/shared/BuildProfile';
import {CHECKPOINTS} from '../assets/scripts/shared/QuickData';
import {startCheckpoint} from '../assets/scripts/debug/common/QuickJourney';

const dt=.05;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Manual commands in town, then the actual quest controller for hunting and combat. */
class Pilot {
 game:GameSession;
 nav!:Navigation;
 get area(){return AREAS[this.game.state.area];}
 readonly world:WorldQuery={
  move:(p,d,radius=.32)=>{
   let {x,z}=p;
   if(!this.nav.blockedAt(x+d.x,z,radius))x+=d.x;
   if(!this.nav.blockedAt(x,z+d.z,radius))z+=d.z;
   return {x,z};
  },
  visible:(a,b,r=.1)=>this.nav.visible(a,b,r),height:()=>0,path:(a,b)=>this.nav.path(a,b),
 };
 readonly storage=new Map<string,string>();
 readonly store=new SaveStore({getItem:k=>this.storage.get(k)??null,setItem:(k,v)=>{this.storage.set(k,v);}});
 constructor(family:CombatFamily='WAR'){
  this.game=new GameSession(217,this.world);
  this.enter('S01-T1');
  this.game.setMovementSpeed(5);
  for(const cmd of ['profession','family:'+family,'weapon','roll'])assert.ok(this.game.advanceOpening(cmd));
  assert.ok(this.game.claimOpeningWeapon());assert.ok(this.game.advanceOpening('start'));
  this.game.campaign.tick();
  for(const scene of this.game.campaign.pending())assert.ok(this.game.campaign.finish(scene.id));
  assert.equal(this.game.state.combat.family,family);
 }
 enter(id:string,point?:Point,fast=false){
  const area=AREAS[id],obstacles=[...area.obstacles,...getTerrain(area).barriers];
  this.nav?.dispose();
  this.nav=new Navigation(area.width,area.depth,obstacles,true);
  this.game.enter({...area,obstacles},point??area.spawn,fast);
  if(fast)this.game.completeFastTravel(true);
 }
 reload(){
  const before=this.game.state;
  assert.ok(this.store.write(this.game).ok);
  const loaded=this.store.load(this.world).session;assert.ok(loaded);
  this.game=loaded;this.enter(before.area,before.player);
  assert.equal(nextCampaignStage(loaded.state)?.id,nextCampaignStage(before)?.id);
  assert.equal(loaded.state.player.gold,before.player.gold);
  assert.deepEqual(loaded.state.progression.xpReceipts,before.progression.xpReceipts);
  assert.deepEqual(loaded.state.inventory,before.inventory);
 }
 walk(target:Point){
  const p=this.game.state.player,route=this.nav.path(p,target);
  assert.ok(route.length,'No path in '+this.area.id);
  let frame=0;
  for(const step of route.slice(1)){
   while(distance(p,step)>.16&&frame++<4000){
    const scale=1/Math.max(.25,distance(p,step));
    this.game.advance(dt,{x:(step.x-p.x)*scale,z:(step.z-p.z)*scale});
    assert.notEqual(this.game.state.status,'dead');
   }
  }
  this.game.cancelInput();
  assert.ok(distance(p,target)<.75,'Walk stopped in '+this.area.id+' at '+p.x+','+p.z);
 }
 interact(id:string){
  const obj=this.area.objects.find(o=>o.id===id);assert.ok(obj,id);
  this.walk(obj);return this.game.interact(obj);
 }
 go(id:string){
  const route=availableRoute(this.game,AREAS,id);assert.ok(route,this.area.id+' -> '+id);
  for(const exit of route){
   this.walk(exit);
   assert.ok(this.game.travel(exit).some(e=>e.type==='travel'),exit.id);
   this.enter(exit.to,exit.entry);
  }
 }
}

test('the ferry roll remembers the rescue signal and remains readable without a chapter two choice',()=>{
 const rescue=CAMPAIGN_EVENTS['c2-hrag-brief'],roll=CAMPAIGN_EVENTS['m6-verify-cargo'];
 const read=roll.descriptionFor!;
 assert.equal(read({}),roll.description);
 for(const [choice,signal] of [['lamp',/袖子/],['chain',/铁链/]] as const){
  const flags=Object.fromEntries(rescue.choices!.find(c=>c.id===choice)!.sets.map(flag=>[flag,true]));
  const dialogue=read(flags)!;
  assert.match(dialogue,signal);
  assert.ok(dialogue.endsWith(roll.description));
 }
});


for(const method of ['order','accept','defer'] as const)test('real world command playthrough: '+method,t=>{
 const pilot=new Pilot();t.after(()=>pilot.nav.dispose());
 const inn=pilot.area,offer=inn.objects.find(o=>o.action==='offer')!;
 assert.equal(availableRoute(pilot.game,AREAS,'S01'),null);
 if(method==='order')pilot.interact(EGG_ORDER);
 else{
  pilot.interact(offer.id);
  if(method==='defer'){
   pilot.game.choose('leave');pilot.reload();
   assert.equal(pilot.game.state.player.gold,0);
   assert.equal(availableRoute(pilot.game,AREAS,'S01'),null);
   pilot.interact(offer.id);
  }
  pilot.game.choose('accept');
 }
 assert.equal(pilot.game.state.player.gold,ESCORT_PAY.advance);
 pilot.go('S01');
 assert.equal(availableRoute(pilot.game,AREAS,'S02'),null);
 pilot.interact('egg-road-cart');pilot.reload();
 assert.equal(nextCampaignStage(pilot.game.state)?.id,'egg-road-bridge');
 pilot.go('S02');
 assert.equal(pilot.area.id,'S02');
 assert.equal(pilot.game.state.player.gold,ESCORT_PAY.advance);
 assert.ok(!pilot.game.state.flags[EGG_DELIVERY]);
});

function escort(p:Pilot){
 const driver=new Automation();
 driver.setMode('quest');
 const stages:Record<string,unknown>[]=[],actions:Record<string,number>={};
 for(let frame=0;frame<145000&&!p.game.state.flags[EGG_DELIVERY];frame++){
  const g=p.game,s=g.state;
  assert.ok(driver.active,driver.status);
  for(const id of [...g.bossLoot.waitingDice])g.bossLoot.claimDice(id);
  const step=driver.update(g,p.world,AREAS,dt);
  if(step.pickup)g.pickupLoot(step.pickup);
  if(step.prepare)g.allocateAutomaticProgression();
  if(step.equip)g.equip(step.equip.item,step.equip.slot);
  if(step.interact){
   const object=p.area.objects.find(o=>o.id===step.interact)!;
   const expected=nextCampaignStage(s);
   g.interact(object);
   if(expected&&s.receipts[campaignStageKey(expected.id)]){
    const {id,name,targetTotalXp}=expected;
    assert.equal(id,escortSteps[stages.length].id);
    stages.push({id,name,source:campaignStageKey(id),targetTotalXp,area:s.area,time:s.time,level:s.progression.level,xp:s.progression.totalXp});
    if(id==='egg-road-ledger'||id==='egg-road-gate'){
     p.reload();driver.refreshArea();continue;
    }
   }
  }
  if(step.waypoint){
   assert.ok(g.fastTravel(AREAS[step.waypoint]));
   p.enter(step.waypoint,s.player,true);driver.refreshArea();continue;
  }
  if(step.travel){
   assert.ok(g.travel(step.travel).some(e=>e.type==='travel'),step.travel.id);
   p.enter(step.travel.to,step.travel.entry);driver.refreshArea();continue;
  }
  for(const e of g.advance(dt,step.input)){
   const action=e.type==='skill_release'?e.skillId:e.type==='action'||e.type==='projectile'?e.kind:undefined;
   if(typeof action==='string')actions[action]=(actions[action]??0)+1;
  }
 }
 const s=p.game.state;
 assert.equal(stages.length,escortSteps.length,JSON.stringify({area:s.area,step:nextCampaignStage(s)?.id,hp:s.player.hp,status:driver.status}));
 assert.equal(s.area,'S09');assert.equal(nextCampaignStage(s)?.id,'c2-front');
 assert.equal(s.flags['journey:chapter:1:complete'],true);assert.ok(!s.flags.complete);
 for(const step of escortSteps)if(step.guard){
  assert.ok(s.flags['boss_defeated:'+step.guard.id],step.id);
  assert.equal(s.progression.xpReceipts['enemy:'+step.area+':'+step.guard.spawn],step.guard.xp);
 }
 assert.ok(s.progression.level>=10);
 assert.ok(Object.keys(s.progression.xpReceipts).every(id=>!/^fixture:|^balance-|^local-playtest/.test(id)));
 assert.ok(Object.values(s.provenance).every(source=>!source.startsWith('fixture:')));
 p.reload();validateSnapshot(p.game.snapshot());
 return {stages,actions};
}

for(const family of ['WAR','BOW','FIR'] as const)test('real world full chapter build: '+family,t=>{
 const p=new Pilot(family);t.after(()=>p.nav.dispose());
 const {actions}=escort(p);
 assert.equal(p.game.state.combat.family,family);
 assert.ok(Object.keys(actions).some(id=>id.startsWith(family+'_')),JSON.stringify(actions));
});

test('natural first chapter combines tasks and physical exploration before its boss without fixture experience',t=>{
 const p=new Pilot('THU');t.after(()=>p.nav.dispose());
 assert.equal(p.game.state.progression.level,1);
 const {stages,actions}=escort(p),s=p.game.state;
 assert.ok(Object.keys(actions).some(id=>id.startsWith('THU_')),JSON.stringify(actions));
 assert.ok(Number(s.receipts['battle:daily:earned'])>1000);
 assert.ok(Object.keys(s.progression.xpReceipts).some(id=>id.startsWith('explore:')));
 const equipmentRewards=Object.entries(s.provenance).map(([item,source])=>({item,source}));
 mkdirSync('test-results',{recursive:true});
 writeFileSync('test-results/campaign-pacing-natural-first-chapter.json',JSON.stringify({
  buildProfile:BUILD_PROFILE,scope:'Level-one lightning mage, full escort with production quest automation, combat and two mid-route reloads.',
  stageObservationResolutionSeconds:dt,stageMilestones:stages,milestones:stages,
  gems:s.gems,equipmentRewards,xpReceipts:s.progression.xpReceipts,inventory:s.inventory,equipment:s.equipment,combatActions:actions,
 },null,2));
});

test('three real merchant anchors admit safe discovered trade without remote purchases',t=>{
 const p=new Pilot();t.after(()=>p.nav.dispose());
 p.game.state.player.gold=1000;
 p.interact('t1-mira');p.game.choose('accept');p.interact('t1-mira');
 assert.ok(p.game.choose('shop').some(e=>e.type==='shop'));assert.ok(p.game.buy('mira','J03'));
 p.go('S01-T3');p.interact(p.area.objects.find(o=>o.merchant==='lorn')!.id);
 assert.ok(p.game.buy('lorn','A13'));
 // Nightqi moved to the far side of the pass. Start at the actual unlocked camp entry.
 const node=CHECKPOINTS.find(n=>n.id==='egg-road-delivery@10')!;
 p.game=startCheckpoint(node,'WAR',p.world);p.enter(node.area,p.game.state.player);
 p.game.state.player.gold=1000;
 p.interact('camp-nightqi');assert.ok(p.game.state.discoveredMerchants.includes('nightqi'));
 assert.ok(p.game.buy('nightqi','A10'));assert.equal(p.game.state.player.gold,1000-MERCHANTS.nightqi.prices.A10);
 const gold=p.game.state.player.gold;p.walk(p.area.spawn);
 assert.equal(p.game.buy('nightqi','A10'),false);assert.equal(p.game.state.player.gold,gold);
});
