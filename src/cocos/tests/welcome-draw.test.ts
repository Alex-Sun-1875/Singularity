import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSession,validateSnapshot} from '../assets/scripts/core/GameSession';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {GEM_POLICY} from '../assets/scripts/data/gems/Gems';
import {SaveStore} from '../assets/scripts/persistence/common/SaveStore';
import {welcomeView,spiritProgress,fuseSpirit,type SpiritCollection,type WelcomeAction} from '../assets/scripts/economy/common/WelcomeDraw';
import {SPIRIT_BESTIARY} from '../assets/scripts/data/pets/SpiritBestiary';
import {backpackChests,backpackNotice,backpackTabNotices} from '../assets/scripts/treasure/common/BackpackChests';
import {chestBatchSize,WELCOME_STACKS} from '../assets/scripts/data/treasure/WelcomeChests';
import {bountyBox,boxChoices,guildLoot,guildSource,opening,openGuildBox,creditSpirit} from '../assets/scripts/treasure/common/GuildVault';
import {INN,MIRA} from '../assets/scripts/journey/common/MercenaryContracts';
import {equipmentD20} from '../assets/scripts/equipment/common/EquipmentRandom';
import type {WorldQuery} from '../assets/scripts/core/Contracts';

import {auditSpirits,changeSpirit,spiritContract,standbyBonus,type SpiritAction} from '../assets/scripts/pets/common/SpiritContract';
import {petOutgoingDamage,petIncomingDamage} from '../assets/scripts/pets/common/PetBenefits';
import {bountyRoll,validBountySelection} from '../assets/scripts/automation/common/Bounty';

const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,visible:()=>true};
const one={kind:'open',count:1} as const,ten={kind:'open',count:10} as const;
function journey(seed=2){
 const g=new GameSession(seed-1,world);
 g.enter(AREAS.S01);
 for(const step of ['profession','family:WAR','weapon','roll'])assert.ok(g.advanceOpening(step));
 assert.ok(g.claimOpeningWeapon());
 assert.equal(welcomeView(g.state).gems,0);
 assert.equal(act(g,'wp1',one),false);
 assert.ok(g.advanceOpening('start'));
 return g;
}
function act(g:GameSession,id:string,action:WelcomeAction,save=()=>true){
 return g.welcomeChests(id,action,g.state.revision,save);
}
function finishChoices(g:GameSession,id:string,save=()=>true){
 for(const [position,{box,draw}] of stack(g,id).batch.entries()){
  if(draw.paid)continue;
  assert.ok(boxChoices(box,draw)>1,'fixed rewards are deposited by opening');
  assert.ok(act(g,id,{kind:'confirm',position},save));
 }
 assert.equal(stack(g,id).pending,false);
}
function storage(){
 const data=new Map<string,string>();
 return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);},keys:()=>[...data.keys()]};
}
const stack=(g:GameSession,id:string)=>welcomeView(g.state).stacks.find(s=>s.id===id)!;
test('first departure issues five independent grades per category once, without weapon chests',()=>{
 const g=journey(),v=welcomeView(g.state);
 assert.deepEqual([v.gems,v.pets,v.fragments],[100,100,{}]);
 assert.equal(v.stacks.length,10);
 for(const category of ['stoneBox','spiritBox']){
  assert.deepEqual(v.stacks.filter(s=>s.category===category).map(s=>[s.tier,s.remaining]),category==='stoneBox'?[[1,20],[2,20],[3,20],[4,20],[5,20]]:[[1,30],[2,25],[3,20],[4,15],[5,10]]);
 }
 assert.equal(act(g,'weaponBox',one),false);
 assert.equal(act(g,'wp0',ten),false);
 assert.equal(act(g,'wp1',{kind:'open',count:2}),false);
 const rev=g.state.revision,before=g.snapshot();
 assert.equal(act(g,'wg2',ten,()=>false),false);
 assert.deepEqual(g.snapshot(),before);
 assert.ok(act(g,'wg2',ten));
 assert.equal(g.welcomeChests('wg2',ten,rev,()=>true),false);
 finishChoices(g,'wg2');
 assert.equal(g.state.gems.transactions.length,10);
 assert.equal(g.advanceOpening('start'),false);
 const restored=GameSession.restore(g.snapshot(),world);
 restored.enter(AREAS.S01);
 assert.deepEqual([welcomeView(restored.state).gems,welcomeView(restored.state).pets],[90,100]);
 assert.equal(stack(restored,'wg2').remaining,10);
 assert.equal(stack(restored,'wg1').remaining,20);
});
test('all 200 chests survive SaveStore with 100 variable shard awards and exact gem deposits',()=>{
 const data=storage(),store=new SaveStore(data);
 let g=journey();
 const before=g.snapshot(),bank:Record<string,number>={};
 const save=()=>store.write(g).ok;
 const pieces=[0,0,0,0,0];
 for(const {id,category,boxes} of WELCOME_STACKS){
  for(let left=boxes.length;left>0;){
   const size=chestBatchSize(left);
   assert.ok(act(g,id,{kind:'open',count:size},save),id);left-=size;
   const current=stack(g,id);
   assert.equal(current.batch.length,size);
   assert.equal(current.remaining,left);
   for(const {box,draw} of current.batch){
    const loot=guildLoot(g.state,box,draw);
    if(category==='stoneBox'){
     assert.ok(loot.gems.length&&loot.gems.every(level=>level===1));
     for(const [key,n] of Object.entries(loot.bank))bank[key]=(bank[key]??0)+n;
    }else {assert.ok(loot.spirit);pieces[box.tier-1]+=Math.ceil(Math.max(...draw.rolls)/4);}
   }
   finishChoices(g,id,save);
  }
  assert.equal(act(g,id,one),false);
 }
 g=new SaveStore(data).load(world).session!;
 const v=welcomeView(g.state);
 assert.deepEqual([v.gems,v.pets],[0,0]);
 assert.ok(v.stacks.every(row=>!row.pending&&!row.remaining));
 assert.equal(Object.values(v.fragments).reduce((a,b)=>a+b,0),pieces.reduce((a,b)=>a+b,0));
 for(const stars of [1,2,3,4,5]){
  const entries=SPIRIT_BESTIARY.filter(e=>e.stars===stars);
  assert.equal(entries.reduce((n,e)=>n+(v.fragments[e.id]??0),0),pieces[stars-1]);
 }
 assert.deepEqual(g.state.pets,before.pets);
 assert.deepEqual(g.state.inventory,before.inventory);
 assert.equal(g.state.player.gold,before.player.gold);
 assert.deepEqual(g.state.gems.bank,bank);
 assert.ok(Object.values(bank).reduce((a,b)=>a+b,0)>100*GEM_POLICY.exchangeUnits);
 assert.equal(g.state.gems.transactions.length,100);
});
test('every tier rolls quantity, never species selection, including a perfect roll',()=>{
 for(const stack of WELCOME_STACKS.filter(s=>s.category==='spiritBox')){
  const box=stack.boxes[0];
  for(const face of [1,4,5,12,13,16,17,20]){
   let seed=1;
   while(equipmentD20(seed,guildSource(box.id))!==face)seed++;
   const g=journey(seed);
   assert.ok(act(g,stack.id,one));
   const draw=opening(g.state,box.id)!;
   assert.deepEqual(draw.rolls,[face]);
   assert.equal(boxChoices(box,draw),1);
   assert.equal(act(g,stack.id,{kind:'pick',position:0,index:0}),false);
   const loot=guildLoot(g.state,box,draw);
   assert.equal(loot.spirit?.stars,stack.tier);
   assert.ok(draw.paid);
   const saved=GameSession.restore(g.snapshot(),world);
   assert.deepEqual(welcomeView(saved.state).fragments,{[loot.spirit!.id]:Math.ceil(face/4)});
  }
 }
});
test('an old welcome entitlement cannot restore a previous stack size',()=>{
 const g=journey(14),save=g.snapshot();
 delete save.opening.spiritGift;
 assert.throws(()=>GameSession.restore(save,world));
 assert.deepEqual(welcomeView(g.state).stacks.map(row=>row.remaining),WELCOME_STACKS.map(row=>row.boxes.length));
});

test('divine chests keep the same random target and quantity through reload',()=>{
 const g=journey(14);
 assert.ok(act(g,'wp5',ten));
 const batch=stack(g,'wp5').batch;
 const names=new Set<string>();
 for(const [position,{box,draw}] of batch.entries()){
  const spirit=guildLoot(g.state,box,draw).spirit!;
  assert.equal(spirit.stars,5);assert.equal(draw.rolls.length,1);

  names.add(spirit.id);
  assert.equal(boxChoices(box,draw),1);
  assert.equal(act(g,'wp5',{kind:'pick',position,index:1}),false);
 }
 assert.ok(names.size>1);
 const resumed=GameSession.restore(g.snapshot(),world);
 const expected=batch.map(({box,draw})=>guildLoot(g.state,box,draw).spirit!.id);
 assert.deepEqual(stack(resumed,'wp5').batch.map(({box,draw})=>guildLoot(resumed.state,box,draw).spirit!.id),expected);
 assert(!stack(resumed,'wp5').pending);
 assert.deepEqual(welcomeView(resumed.state).fragments,Object.fromEntries([...new Set(expected)].map(id=>[id,batch.reduce((sum,{draw},i)=>sum+(expected[i]===id?Math.ceil(draw.rolls[0]/4):0),0)])));
 validateSnapshot(resumed.snapshot());
});
test('a perfect gem selection survives immediate spirit payouts and mixed batch sizes',()=>{
 const g=journey(35);
 assert.ok(act(g,'wg3',one));finishChoices(g,'wg3');
 assert.ok(act(g,'wg3',ten));assert.ok(act(g,'wp1',one));
 const {draw}=stack(g,'wg3').batch[0];
 assert.deepEqual(draw.rolls,[20]);assert.equal(draw.first,1);
 const pick={kind:'pick',position:0,index:2} as const;
 assert.equal(act(g,'wg3',pick,()=>false),false);
 assert.equal(stack(g,'wg3').batch[0].draw.index,0);
 assert.ok(act(g,'wg3',pick));
 const restored=GameSession.restore(g.snapshot(),world);
 assert.equal(stack(restored,'wg3').batch[0].draw.index,2);
 assert.ok(stack(restored,'wp1').batch[0].draw.paid);
 finishChoices(restored,'wg3');
 assert.deepEqual(restored.state.gems.transactions.find(t=>t.source===guildSource('wg3-2'))!.bank,{'armor:1':5*GEM_POLICY.exchangeUnits});
 assert.equal(stack(restored,'wg3').remaining,9);
 assert.equal(act(restored,'wg3',ten),false);
 assert.equal(act(restored,'wg3',pick),false);
 assert.ok(act(restored,'wg3',one));finishChoices(restored,'wg3');
 validateSnapshot(restored.snapshot());
});
test('a mixed ten-open pays eight fixed gems now and confirms each chosen stat exactly once',()=>{
 const id='wg5',g=journey(35);
 assert.ok(act(g,id,ten));
 const row=(game:GameSession)=>backpackChests(game.state,-1).rows.find(r=>r.id===id)!;
 assert.deepEqual(stack(g,id).batch.flatMap(({draw},i)=>draw.paid?[]:[i]),[2,7]);
 assert.equal(g.state.gems.transactions.length,8);
 assert.equal(row(g).pending,2);
 assert(!act(g,id,one));
 assert(!act(g,id,{kind:'confirm',position:0}));
 assert(act(g,id,{kind:'pick',position:7,index:3}));
 const before=g.snapshot(),confirm={kind:'confirm',position:7} as const;
 assert(!act(g,id,confirm,()=>false));
 assert.deepEqual(g.snapshot(),before);
 assert(act(g,id,confirm));
 const restored=GameSession.restore(g.snapshot(),world);
 assert.equal(row(restored).pending,1);
 assert(!act(restored,id,confirm));
 assert(!act(restored,id,{kind:'pick',position:7,index:1}));
 assert.deepEqual(restored.state.gems.transactions[8].bank,{'criticalChance:1':9*GEM_POLICY.exchangeUnits});
 assert(act(restored,id,{kind:'confirm',position:2}));
 assert.equal(row(restored).pending,0);
 assert.equal(restored.state.gems.transactions.length,10);
 assert.equal(new Set(restored.state.gems.transactions.map(t=>t.source)).size,10);
 assert(act(restored,id,ten));
 assert.equal(restored.state.gems.transactions.length,20);
 validateSnapshot(restored.snapshot());
});
test('reject a previously unpaid fixed batch without crediting it again',()=>{
 const id='wp1',g=journey();
 assert(act(g,id,ten));
 const credited=g.snapshot();
 const legacy=g.snapshot();delete legacy.spirits;
 for(const {box,draw} of stack(g,id).batch){
  draw.paid=false;delete draw.duplicate;
  legacy.receipts[guildSource(box.id)]=JSON.stringify(draw);
 }
 assert.throws(()=>GameSession.restore(legacy,world));
 assert.deepEqual(GameSession.restore(credited,world).state.spirits,credited.spirits);
});
test('a full gem ledger cannot consume part of a ten-open',()=>{
 const g=journey();
 assert(act(g,'wg5',one));
 g.state.gems.transactions=Array(GEM_POLICY.ledgerLimit-9).fill(g.state.gems.transactions[0]);
 const before=g.snapshot();
 assert(!act(g,'wg5',ten));
 assert.deepEqual(g.snapshot(),before);
});
test('rejects altered rolls, partial claims, missing chests, forged counts and unissued rewards',()=>{
 const g=journey();
 assert.ok(act(g,'wp1',ten));assert(!stack(g,'wp1').pending);
 assert.ok(act(g,'wg5',one));finishChoices(g,'wg5');
 validateSnapshot(g.snapshot());
 for(const patch of [{rolls:[0]},{first:2},{paid:false},{index:20},{rolls:[1,2]}]){
  const bad=g.snapshot();
  bad.receipts[guildSource('wp1-3')]=JSON.stringify({...opening(bad,'wp1-3'),...patch});
  assert.throws(()=>validateSnapshot(bad));
 }
 const edits:Array<(s:ReturnType<GameSession['snapshot']>)=>void>=[
  s=>{s.spirits!.fragments.fox=99;},
  s=>{delete s.receipts[guildSource('wp1-2')];},
  s=>{delete s.receipts[guildSource('wg5-1')];},
  s=>{delete s.opening.chestGift;}
 ];
 for(const edit of edits){
  const bad=g.snapshot();edit(bad);assert.throws(()=>validateSnapshot(bad));
 }
});
test('all 20 spirits require their own fragments and can be unlocked only once',()=>{
 for(const entry of SPIRIT_BESTIARY){
  const goal=entry.stars*10;
  const peer=SPIRIT_BESTIARY.find(e=>e.id!==entry.id&&e.stars===entry.stars)!;
  const inventory:SpiritCollection={fragments:{[entry.id]:goal-1,[peer.id]:goal}};
  assert.deepEqual(spiritProgress(entry,inventory),{count:goal-1,required:goal,owned:false,missing:1,ready:false});
  assert.equal(fuseSpirit(inventory,entry.id),undefined);
  inventory.fragments[entry.id]=goal;
  assert.equal(fuseSpirit(inventory,entry.id)!.fragments[entry.id],0);
  inventory.fragments[entry.id]=goal*2+1;
  const result=fuseSpirit(inventory,entry.id)!;
  assert.deepEqual(result.fragments,{[peer.id]:goal,[entry.id]:goal+1});
  assert.deepEqual(result.owned,{[entry.id]:true});
  assert.equal(spiritProgress(entry,result).ready,false);
  assert.equal(fuseSpirit(result,entry.id),undefined);
 }
});
test('fusion combines welcome and bounty fragments atomically, without spending unopened chests',()=>{
 const g=journey(237);
 assert.equal(g.synthesizeSpirit('fox',g.state.revision,()=>true),false);
 assert.ok(g.petJourneys.view().every(j=>!j.current));
 for(let i=0;i<2;i++){assert.ok(act(g,'wp1',ten));assert(!stack(g,'wp1').pending);}
 assert.ok(g.state.spirits!.fragments.fox);
 const inn=AREAS[INN];
 g.enter(inn,inn.objects.find(o=>o.id===MIRA)!);
 const initial=g.state.spirits!.fragments.fox!;
 for(let serial=1;serial<=100&&(g.state.spirits!.fragments.fox??0)<Math.max(10,initial+1);serial++){
  const s=g.state;
  s.bounty={serial,area:'S01',kind:'hunt',chapter:1,level:1,policy:'safe',spiritRule:2,lucky:false,site:0,remaining:60,phase:'paid'};
  const b=bountyBox(g.gems.settleBounty(1000+Math.floor((serial-1)/10))!)!;
  if(b.tier!==1)continue;
  const r=openGuildBox(s,b);
  const loot=guildLoot(s,b,r);creditSpirit(s,loot.spirit!,loot.pieces);
  s.receipts[guildSource(b.id)]=JSON.stringify({...r,paid:true,duplicate:false});
 }
 validateSnapshot(g.snapshot());
 const entry=SPIRIT_BESTIARY.find(e=>e.id==='fox')!;
 const {count,required}=spiritProgress(entry,g.state.spirits),before=g.snapshot(),rev=g.state.revision;
 assert.equal(entry.id,'fox');assert.equal(required,10);assert(count>=required&&count>initial);
 assert.equal(g.synthesizeSpirit('unknown',rev,()=>true),false);
 assert.equal(g.synthesizeSpirit(entry.id,rev-1,()=>true),false);
 assert.equal(g.synthesizeSpirit(entry.id,rev,()=>false),false);
 assert.deepEqual(g.snapshot(),before);
 const data=storage(),store=new SaveStore(data);
 assert.ok(g.synthesizeSpirit(entry.id,rev,()=>store.write(g).ok));
 const restored=new SaveStore(data).load(world).session!;
 assert.deepEqual(restored.state.spirits!.fragments,{...before.spirits!.fragments,[entry.id]:count-required});
 assert.deepEqual(restored.state.pets,before.pets);
 assert.equal(restored.state.player.gold,before.player.gold);
 assert.equal(welcomeView(restored.state).pets,80);
 assert.equal(restored.synthesizeSpirit(entry.id,rev,()=>true),false);
 assert.equal(restored.synthesizeSpirit(entry.id,restored.state.revision,()=>true),false);
 assert.ok(act(restored,'wp2',ten));
 const gain=stack(restored,'wp2').batch.reduce((v,x)=>v+Math.ceil(x.draw.rolls[0]/4),0);
 assert(!stack(restored,'wp2').pending);
 assert.deepEqual(restored.state.spirits!.owned,{[entry.id]:true});
 assert.equal(Object.values(restored.state.spirits!.fragments).reduce((a,b)=>a+b,0),Object.values(before.spirits!.fragments).reduce((a,b)=>a+b,0)-required+gain);
 const forged=restored.snapshot();
 forged.spirits!.owned!.panda=true;
 assert.throws(()=>validateSnapshot(forged));
 const invalid=restored.snapshot();
 invalid.spirits!.fragments[entry.id]!+=required;
 assert.throws(()=>validateSnapshot(invalid));
});
test('single and ten openings share rolls, the lucky ring grants two dice except on divine chests',()=>{
 for(const id of ['wg1','wg5','wp1','wp5'])for(const ring of [false,true]){
  const batch=journey(),single=journey();
  if(ring)batch.state.equipment.ringLeft=single.state.equipment.ringLeft='SQ_LUCKY_RING';
  assert.ok(act(batch,id,ten));
  for(const {draw} of stack(batch,id).batch){
   assert.equal(draw.rolls.length,ring&&!id.endsWith('5')?2:1);
   assert.ok(act(single,id,one));
   assert.deepEqual(stack(single,id).batch[0].draw.rolls,draw.rolls);
   finishChoices(single,id);
  }
  finishChoices(batch,id);
  assert.deepEqual(single.state.spirits,batch.state.spirits);
  assert.deepEqual(single.state.gems.bank,batch.state.gems.bank);
  if(!ring)validateSnapshot(single.snapshot());
 }
});

test('last 2–9 chests open together, restore pending choices and keep independent awards',()=>{
 for(const id of ['wp5','wg1'])for(let count=2;count<10;count++){
  const g=journey(count+10);
  while(stack(g,id).remaining>count){
   assert(act(g,id,stack(g,id).remaining-count>=10?ten:one));
   finishChoices(g,id);
  }
  assert.equal(chestBatchSize(stack(g,id).remaining),count);
  const before=g.snapshot(),single=GameSession.restore(before,world);
  for(const wrong of [0,-1,1.5,NaN,10,count+1,...(count>2?[count-1]:[])]){
   assert(!act(g,id,{kind:'open',count:wrong}));
  }
  const batch={kind:'open',count} as const,rev=g.state.revision;
  assert(!act(g,id,batch,()=>false));
  assert.deepEqual(g.snapshot(),before);
  assert(act(g,id,batch));
  assert(!g.welcomeChests(id,batch,rev,()=>true));
  const restored=GameSession.restore(g.snapshot(),world),result=stack(restored,id);
  assert.equal(result.batch.length,count);assert.equal(result.remaining,0);
  for(const {draw} of result.batch){
   assert(act(single,id,one));
   assert.deepEqual(stack(single,id).batch[0].draw.rolls,draw.rolls);
   finishChoices(single,id);
  }
  finishChoices(restored,id);
  assert.deepEqual(single.state.spirits,restored.state.spirits);
  assert.deepEqual(single.state.gems.bank,restored.state.gems.bank);
  assert(!act(restored,id,one));
  validateSnapshot(restored.snapshot());
 }
});

test('short batches remain valid when a later bounty adds a chest to that stack',()=>{
 const g=journey(237),inn=AREAS[INN];
 g.enter(inn,inn.objects.find(o=>o.id===MIRA)!);
 const order={serial:1,area:'S01',kind:'hunt',chapter:1,level:1,policy:'safe',spiritRule:2,lucky:false,site:0,remaining:60,phase:'paid'} as const;
 const id='wp'+bountyRoll(g.state.seed,order).tier;
 while(stack(g,id).remaining>4)assert(act(g,id,stack(g,id).remaining>=14?ten:one));
 assert(act(g,id,{kind:'open',count:4}));
 g.state.bounty={...order};
 const box=bountyBox(g.gems.settleBounty(1000)!)!;
 assert.equal(id,'wp'+box.tier);
 const resumed=GameSession.restore(g.snapshot(),world);
 assert.equal(backpackChests(resumed.state,-1).rows.find(r=>r.id===id)!.remaining,1);
 assert(act(resumed,id,one));
 validateSnapshot(resumed.snapshot());
});

test('the backpack clears its notice immediately after the last fixed reward',()=>{
 const g=journey();
 const bag=()=>backpackChests(g.state,g.bountyLedger().week);
 assert.equal(bag().rows.length,15);
 assert.equal(bag().remaining,200);
 assert.deepEqual(backpackTabNotices(g.state),{packChests:true,packMaps:false});
 assert(backpackNotice(g));
 for(const stack of WELCOME_STACKS)while(bag().rows.find(r=>r.id===stack.id)!.remaining){
  assert(act(g,stack.id,bag().rows.find(r=>r.id===stack.id)!.remaining>=10?ten:one));
  finishChoices(g,stack.id);
 }
 assert.deepEqual([bag().remaining,bag().pending,backpackNotice(g)],[0,0,false]);
 const resumed=GameSession.restore(g.snapshot(),world);
 assert(!backpackNotice(resumed));
 assert.deepEqual(backpackTabNotices(resumed.state),{packChests:false,packMaps:false});
 validateSnapshot(resumed.snapshot());
});

test('a backpack ten-open can cross the welcome and contract boundary without splitting payouts',()=>{
 const g=journey(237),inn=AREAS[INN];
 g.enter(inn,inn.objects.find(o=>o.id===MIRA)!);
 g.state.bounty={serial:1,area:'S01',kind:'hunt',chapter:1,level:1,policy:'safe',spiritRule:2,lucky:false,site:0,remaining:60,phase:'paid'};
 const box=bountyBox(g.gems.settleBounty(1000)!)!,id='wp'+box.tier;
 const row=(session:GameSession)=>backpackChests(session.state,-1).rows.find(r=>r.id===id)!;
 const totalBoxes=WELCOME_STACKS.find(row=>row.id===id)!.boxes.length+1;
 assert.equal(row(g).remaining,totalBoxes);
 assert.ok(totalBoxes>=10);
 while(row(g).remaining>10)assert(act(g,id,row(g).remaining>=20?ten:one));
 assert(act(g,id,ten));
 assert.deepEqual([row(g).remaining,row(g).pending],[0,0]);
 assert.equal(row(g).stack!.batch[9].box.id,box.id);
 g.backpackAction('open:'+box.id);assert(!g.state.dialogue);
 const before=g.snapshot(),bad=structuredClone(before);
 bad.receipts[guildSource(box.id)]=JSON.stringify({...opening(bad,box.id),paid:false,duplicate:false});
 assert.throws(()=>validateSnapshot(bad));
 const resumed=GameSession.restore(before,world);
 assert.deepEqual(row(resumed).stack!.batch,row(g).stack!.batch);
 assert(row(resumed).stack!.batch.every(x=>x.draw.paid));
 const total=row(g).stack!.boxes.reduce((v,b)=>v+Math.ceil(opening(g.state,b.id)!.rolls[0]/4),0);
 assert.equal(Object.values(resumed.state.spirits!.fragments).reduce((a,b)=>a+b,0),total);
 validateSnapshot(resumed.snapshot());
});
test('unowned trade, fusion, contract and reserve deployment are atomic and survive a real save',()=>{
 const g=journey(38),store=new SaveStore(storage()),save=()=>store.write(g).ok;
 for(let i=0;i<3;i++){assert(act(g,'wp1',ten));assert(!stack(g,'wp1').pending);}
 const before=g.snapshot(),raw=before.spirits!.fragments;
 const action:SpiritAction={kind:'trade',id:'fox',from:'hare',amount:Math.floor(raw.hare!/2)};
 assert(action.amount>0);
 const run=(a:SpiritAction)=>g.spiritAction(a,g.state.revision,save);
 for(const change of [{...action,from:'fox'},{...action,id:'lion'},{...action,id:'none'},{...action,from:'none'},
  ...[0,-1,1.5,NaN,Infinity,action.amount+1].map(amount=>({...action,amount}))])assert(!run(change));
 assert(!run({kind:'train',id:'fox'}));assert(!run({kind:'standby',id:'fox'}));
 const rev=g.state.revision;
 assert(!g.spiritAction(action,rev,()=>false));assert.deepEqual(g.snapshot(),before);
 assert(run(action));assert(!g.spiritAction(action,rev,save));
 assert.equal(g.state.spirits!.fragments.hare,raw.hare!%2);
 assert.equal(g.state.spirits!.fragments.fox,raw.fox!+action.amount);
 assert(run({kind:'fuse',id:'fox'}));
 const f=g.snapshot();
 assert.equal(f.spirits!.contracts!.fox,1);
 assert.equal(f.spirits!.fragments.fox,raw.fox!+action.amount-10);
 const legacy=structuredClone(f);
 delete legacy.spirits!.contractVersion;
 delete legacy.spirits!.fusionCosts;
 assert.throws(()=>GameSession.restore(legacy,world));
 assert(!g.spiritAction({kind:'train',id:'fox'},g.state.revision,()=>false));assert.deepEqual(g.snapshot(),f);
 assert(run({kind:'train',id:'fox'}));
 assert.equal(petOutgoingDamage(g.state,100),100);
 assert(run({kind:'standby',id:'fox'}));
 const s=store.load(world).session!.state;
 assert.equal(s.spirits!.fragments.fox,raw.fox!+action.amount-20);
 assert.deepEqual(s.spirits,g.state.spirits);assert.deepEqual(s.gems,before.gems);
 assert.deepEqual(s.pets,before.pets);assert.equal(s.spirits!.contracts!.fox,2);
 assert.equal(g.petCombatView(),null);assert.equal(GameSession.restore(g.snapshot(),world).petCombatView(),null);
 assert(Math.abs(petOutgoingDamage(s,100)-100.9)<1e-6);assert.equal(petIncomingDamage(s,100),100);
 for(const edit of [(c:SpiritCollection)=>c.contracts!.fox=3,(c:SpiritCollection)=>delete c.contractVersion,(c:SpiritCollection)=>delete c.fusionCosts,
  (c:SpiritCollection)=>c.fusionCosts!.fox=24,(c:SpiritCollection)=>c.fusionCosts!.lion=25,(c:SpiritCollection)=>c.standby!.push('fox'),
  (c:SpiritCollection)=>c.standby!.push('panda'),(c:SpiritCollection)=>c.exchanges![0].amount++,
  (c:SpiritCollection)=>c.exchanges![0].to='panda',(c:SpiritCollection)=>delete c.owned]){
  const bad=g.snapshot();edit(bad.spirits!);assert.throws(()=>validateSnapshot(bad));
 }
 assert(run({kind:'standby',id:'fox'}));assert.equal(petOutgoingDamage(g.state,100),100);
});
test('all 20 spirits charge the same for each star, including fusion, for exactly 5x total',()=>{
 for(const e of SPIRIT_BESTIARY){
  const source={[e.id]:[50,100,150,200,250][e.stars-1]},price=10*e.stars;
  assert.equal(spiritContract(e,{fragments:source}).rank,0);
  let c=fuseSpirit({fragments:source},e.id)!;
  assert.equal(c.fusionCosts?.[e.id],price);
  assert.equal(c.fragments[e.id],4*price);
  auditSpirits(c,source);
  for(let rank=1;rank<5;rank++){
   const v=spiritContract(e,c);assert.equal(v.rank,rank);assert.equal(v.needed,price);
   const spend={kind:'train',id:e.id} as const;
   assert.equal(changeSpirit({...c,fragments:{[e.id]:price-1}},spend),undefined);
   c=changeSpirit(c,spend)!;auditSpirits(c,source);
   assert.equal(c.fragments[e.id],v.count-price);
  }
  assert.equal(c.fragments[e.id],0);assert.equal(c.contracts?.[e.id],5);
  assert.equal(spiritContract(e,c).needed,0);
  assert.equal(changeSpirit({...c,fragments:{[e.id]:999}},{kind:'train',id:e.id}),undefined);
 }
});
test('current contracts reject retired prices, missing rank records and historical fields',()=>{
 const e=SPIRIT_BESTIARY.find(entry=>entry.id==='fox')!;
 const source={fox:100};
 let c=fuseSpirit({fragments:source},e.id)!;
 for(let rank=1;rank<=5;rank++){
  auditSpirits(c,source);
  for(const version of [undefined,2,3,5]){
   const historical={...c,contractVersion:version} as unknown as SpiritCollection;
   assert.throws(()=>auditSpirits(historical,source));
  }
  for(const field of ['legacyRanks','v3Ranks'])assert.throws(()=>auditSpirits({...c,[field]:{fox:rank}},source));
  for(const field of ['owned','contracts','fusionCosts','contractVersion'] as const){
   const incomplete=structuredClone(c);
   delete incomplete[field];
   assert.throws(()=>auditSpirits(incomplete,source));
  }
  assert.throws(()=>auditSpirits({...c,fragments:{fox:c.fragments.fox!+1}},source));
  if(rank<5)c=changeSpirit(c,{kind:'train',id:'fox'})!;
 }
});
for(const version of [2,3] as const)test('a v'+version+' save backed by actual paid boxes is rejected without migration',()=>{
 const g=journey(38);
 for(let i=0;i<3;i++){assert(act(g,'wp1',ten));assert(!stack(g,'wp1').pending);}
 const save=g.snapshot(),c=save.spirits!;
 const amount=Math.floor(c.fragments.hare!/2);
 c.exchanges=[{from:'hare',to:'fox',amount}];
 c.fragments.hare!-=amount*2;c.fragments.fox!+=amount-25;
 Object.assign(c,{contractVersion:version});c.fusionCosts={fox:25};c.contracts={fox:1};c.owned={fox:true};
 assert.throws(()=>GameSession.restore(save,world));
 assert.equal(save.spirits!.contractVersion,version);
});
test('a four-spirit save can add, persist and replace a fifth standby but never a sixth',()=>{
 const g=journey(1),store=new SaveStore(storage());
 for(const box of ['wp1','wp2']){
  while(stack(g,box).remaining){
   assert(act(g,box,stack(g,box).remaining>=10?ten:one));
   assert(!stack(g,box).pending);
  }
 }
 const team=['fox','hare','lion','stag'] as const;
 for(const id of [...team,'wolf','calico'])assert(g.synthesizeSpirit(id,g.state.revision,()=>true));
 const toggle=(game:GameSession,id:string)=>game.spiritAction({kind:'standby',id},game.state.revision,()=>store.write(game).ok);
 for(const id of team)assert(toggle(g,id));
 const old=store.load(world).session!;
 assert.deepEqual(old.state.spirits!.standby,team);
 assert(!toggle(old,'dragon'));
 assert(toggle(old,'wolf'));
 const full=store.load(world).session!;
 assert.deepEqual(full.state.spirits!.standby,[...team,'wolf']);
 assert.equal(full.petCombatView(),null);
 assert(Math.abs(standbyBonus(full.state.spirits,'guard')-2.6)<1e-6);
 assert(Math.abs(petIncomingDamage(full.state,100)-97.4)<1e-6);
 const before=full.snapshot();
 assert(!toggle(full,'calico'));
 assert.deepEqual(full.snapshot(),before);
 before.spirits!.standby!.push('calico');
 assert.throws(()=>validateSnapshot(before),/灵兽/);
 assert(toggle(full,'wolf'));
 assert.deepEqual(full.state.spirits!.standby,team);
 assert(Math.abs(petIncomingDamage(full.state,100)-98.35)<1e-6);
 assert(toggle(full,'calico'));
 const replaced=store.load(world).session!;
 assert.deepEqual(replaced.state.spirits!.standby,[...team,'calico']);
 assert(Math.abs(petOutgoingDamage(replaced.state,100)-102.35)<1e-6);
 assert.equal(replaced.petCombatView(),null);
});
test('spirit bounty cutoffs, ring and pursuit exclusion require current signed terms',()=>{
 const order={serial:1,level:1,chapter:1,area:'S01',kind:'hunt',policy:'best',lucky:false,spiritRule:2} as const;
 for(let face=1;face<=20;face++){
  let seed=1;while(equipmentD20(seed,'bounty:1:gold:1')!==face)seed++;
  const draw=bountyRoll(seed,order);
  assert.equal(draw.tier,[10,14,17,19,20].findIndex(n=>face<=n)+1);assert(!draw.pursue);
  assert.equal(bountyRoll(seed,{...order,lucky:true}).first.length,2);
  for(const lucky of [false,true]){
   const legend=bountyRoll(seed,{...order,kind:'kiln',reward:'spiritBox',lucky});
   assert.equal(legend.first.length,1);assert.equal(legend.tier,face<=10?4:5);assert(!legend.pursue);
  }
  const {spiritRule,...legacy}=order;
  assert.ok(validBountySelection(order));
  assert.equal(validBountySelection(legacy),false);
 }
});
