import test from 'node:test';
import assert from 'node:assert/strict';
import {GameSession,validateSnapshot} from '../assets/scripts/core/GameSession';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {BOARD,INN,MIRA,RESULT,ROLL} from '../assets/scripts/journey/common/MercenaryContracts';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {bountyRewardText} from '../assets/scripts/automation/locales';
import {bountyRoll} from '../assets/scripts/automation/common/Bounty';
import {equipmentD20} from '../assets/scripts/equipment/common/EquipmentRandom';
import {EQUIPMENT,equipmentStackLimit} from '../assets/scripts/data/equipment/Equipment';
import {BOUNTY_WEAPONS,bountyContents,WEAPON_TYPES} from '../assets/scripts/data/treasure/BountyChests';
import {GEM_POLICY,GEM_STATS} from '../assets/scripts/data/gems/Gems';
import {boxChoices,guildLoot,guildSource,guildVault,opening,openGuildBox} from '../assets/scripts/treasure/common/GuildVault';
import {welcomeView} from '../assets/scripts/economy/common/WelcomeDraw';

const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,visible:()=>true};
const inn=AREAS[INN],board=inn.objects.find(o=>o.id===BOARD)!,mira=inn.objects.find(o=>o.id===MIRA)!;
function signed(kind:'gear'|'wanted'|'hunt',face:number,contractFace?:number){
 let seed=1;
 while(equipmentD20(seed,guildSource('b1'))!==face||(contractFace!==undefined&&equipmentD20(seed,'bounty:1:gold:1')!==contractFace))seed++;
 const g=new GameSession(seed-1,world);
 g.enter(inn,mira);
 for(const step of ['profession','family:WAR','weapon','roll'])assert(g.advanceOpening(step));
 assert(g.claimOpeningWeapon());assert(g.advanceOpening('start'));
 g.interact(mira);g.choose('accept');
 if(kind==='gear'){
  g.state.flags['egg-road-cart']=true;
  awardXp(g.state.progression,'fixture',cumulativeXp(6));
 }
 g.enter(inn,board);g.interact(board);
 g.choose(g.state.dialogue!.options.find(o=>o.id.startsWith('sign:'+kind+':'))!.id);
 const s=g.state,b=s.bounty!,draw=bountyRoll(s.seed,b);
 assert.equal(b.kind,kind);
 b.phase='paid';if(kind==='gear')b.site=2;
 g.enter(inn,mira);
 const gold=s.player.gold;
 g.interact(mira);g.choose('roll');assert.equal(s.dialogue?.id,ROLL);
 g.choose('claim');assert.equal(s.dialogue?.id,RESULT);
 g.choose('claim');g.choose('leave');
 assert.equal(s.player.gold,gold+draw.gold);assert.equal(s.gems.drills,1);assert.deepEqual(s.gems.bank,{});
 const boxes=guildVault(s,-1).boxes;
 assert.equal(boxes.length,1);assert.equal(boxes[0].tier,draw.tier);
 assert.equal(boxes[0].category,kind==='gear'?'stoneBox':kind==='wanted'?'weaponBox':'spiritBox');
 validateSnapshot(g.snapshot());
 g.backpackAction('open:b1');
 return {g,s,box:boxes[0]};
}
function claim(g:GameSession){
 g.choose('pay:b1');assert(opening(g.state,'b1')?.paid);
 const paid=g.snapshot();g.choose('pay:b1');assert.deepEqual(g.snapshot(),paid);
 const restored=GameSession.restore(paid,world);
 restored.backpackAction('open:b1');
 assert.deepEqual(restored.state.gems,g.state.gems);
 assert.deepEqual(restored.state.spirits,g.state.spirits);
 assert.deepEqual(restored.state.inventory,g.state.inventory);
}

test('a perfect roll on a hunt chest grants five same-species fragments without spending a welcome chest',()=>{
 const {g,s,box}=signed('hunt',20,20);
 assert.equal(box.tier,5);
 assert.equal(box.tier,bountyRoll(s.seed,g.bountyLedger().records[0]).tier);
 assert(opening(s,'b1')!.paid);
 g.choose('view:b1');assert.equal(boxChoices(box,opening(s,'b1')!),1);
 assert.deepEqual(s.dialogue?.options.map(o=>o.id),['leave']);
 g.choose('next:b1');g.choose('leave');
 const held=opening(s,'b1')!;assert.deepEqual(held.rolls,[20]);assert.equal(held.index,0);
 const resumed=GameSession.restore(g.snapshot(),world);
 resumed.backpackAction('open:b1');
 assert.deepEqual(opening(resumed.state,'b1'),held);claim(resumed);
 const pet=guildLoot(s,box,held).spirit!;assert.equal(pet.stars,5);
 const id=pet.id;assert.deepEqual(resumed.state.spirits?.fragments,{[id]:5});assert.equal(welcomeView(resumed.state).pets,100);
 const missing=resumed.snapshot();delete missing.spirits;assert.throws(()=>validateSnapshot(missing));
 const extra=resumed.snapshot();extra.spirits!.fragments[id]=2;assert.throws(()=>validateSnapshot(extra));
 resumed.choose('leave');
 assert(resumed.welcomeChests('wp1',{kind:'open',count:10},resumed.state.revision,()=>true));
 assert(!welcomeView(resumed.state).stacks.find(r=>r.id==='wp1')!.pending);
 assert.equal(Object.values(resumed.state.spirits!.fragments).reduce((a,b)=>a+b,0),5+welcomeView(resumed.state).stacks.find(r=>r.id==='wp1')!.batch.reduce((v,r)=>v+Math.ceil(r.draw.rolls[0]/4),0));
 validateSnapshot(resumed.snapshot());
});
test('search opens a single gem attribute, replayable once and capped by the signed chapter',()=>{
 const {g,s,box}=signed('gear',20);
 g.choose('view:b1');g.choose('next:b1');
 const r=opening(s,'b1')!;assert.equal(boxChoices(box,r),GEM_STATS.length);
 const p=bountyContents(box.tier,20,box.level,box.chapter);
 claim(g);assert.deepEqual(s.gems.bank,{[GEM_STATS[1]+':1']:p.stones*GEM_POLICY.exchangeUnits});
 assert.equal(s.gems.transactions.filter(t=>t.kind==='loot').length,1);
});
test('wanted weapon type is selected before rolling and a claim never grants armor or a gem',()=>{
 for(const type of WEAPON_TYPES)for(const face of [1,15,20]){
  const {g,s,box}=signed('wanted',face);
  const inventory={...s.inventory};
  assert.equal(opening(s,box.id),undefined);
  g.choose('weapon:b1:'+type);g.choose('view:b1');
  const r=opening(s,box.id)!;assert.deepEqual(r.rolls,[face]);assert.equal(r.weapon,type);
  if(boxChoices(box,r)>1)g.choose('next:b1');
  const loot=guildLoot(s,box,opening(s,box.id)!);
  assert.equal(EQUIPMENT[loot.item].kind,type);assert.equal(EQUIPMENT[loot.item].quality,loot.quality);
  assert.equal(r.paid,boxChoices(box,r)===1);
  const before=inventory[loot.item]??0;claim(g);
  assert.equal(s.inventory[loot.item],before+1);assert.deepEqual(s.gems.bank,{});
 }
});
test('a full stack converts to crafting material once and a full material bag keeps the roll',()=>{
 const {g,s,box}=signed('wanted',2);
 // Capacity can change between locking a legacy roll and reopening it.
 const before=openGuildBox(s,box,'sword'),item=guildLoot(s,box,before).item;
 assert.equal(item,'W01');s.inventory[item]=equipmentStackLimit(item);
 g.choose('leave');s.player.iron=9999;
 g.backpackAction('open:b1');assert.deepEqual(opening(s,box.id),before);
 assert.deepEqual(s.dialogue?.options.map(o=>o.id),['leave']);g.choose('leave');
 s.player.iron=1;g.backpackAction('open:b1');assert(opening(s,box.id)?.paid);claim(g);
 assert.equal(s.player.iron,2);assert.equal(s.inventory[item],equipmentStackLimit(item));
});
test('all five grades cover every die face, including divine single die and spirit quantity',()=>{
 const s=new GameSession(1,world).state;
 s.equipment.ringLeft='SQ_LUCKY_RING';
 for(const tier of [1,2,3,4,5] as const)for(let score=1;score<=20;score++){
  const p=bountyContents(tier,score,80,8);
  assert.equal(p.stars,tier);
  assert.equal(p.chooseSpirit,false);
  assert.equal(p.stoneTier,[1,1,2,2,3][tier-1]);
  for(const type of WEAPON_TYPES)for(const id of BOUNTY_WEAPONS[p.quality][type]){
   assert.equal(EQUIPMENT[id].kind,type);assert.equal(EQUIPMENT[id].quality,p.quality);
  }
  const box={id:'b'+(tier*20+score),category:'spiritBox' as const,tier,chapter:8,level:80};
  while(equipmentD20(s.seed,guildSource(box.id))!==score)s.seed++;
  const r=openGuildBox(s,box);
  assert.equal(r.rolls.length,tier===5?1:2);
  const high=Math.max(...r.rolls),loot=guildLoot(s,box,r);
  assert.equal(loot.spirit?.stars,bountyContents(tier,high,80,8).stars);
  assert.equal(boxChoices(box,r),1);assert.equal(loot.pieces,Math.ceil(high/4));
  assert.equal(loot.item,'');assert.deepEqual(loot.bank,{});
 }
});

test('bounty text shows only the earned chest, materials and gold, without changing the receipt',()=>{
 const {g,s}=signed('hunt',20);
 const receipt=g.bountyLedger().records[0];
 const copy=JSON.stringify(receipt);
 const text=bountyRewardText(s.seed,receipt);
 assert.match(text,/灵宠宝箱 ×1 · 开孔材料 ×1 · [0-9]+ 金$/);
 assert.doesNotMatch(text,/骰|掷|点|→|\d\s*\/\s*\d/);
 assert.equal(JSON.stringify(receipt),copy);
});
