import type {BossCounter} from '../../data/treasure/BossChests';
import {advanceCounter,bossBoxById,victories,victoryBoxes,type Victory} from './BossVault';
import {bossRandomPool,equipmentDropBlocked} from '../../equipment/common/EquipmentLootPools';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import type {GameState} from '../../core/GameSession';
import {equipmentRandomWord} from '../../equipment/common/EquipmentRandom';
import {chestRolls as faces,lockChestDraw,chestLoot,choiceCount,validDraw,type ChestDraw} from './ChestDraw';
import {chestPrize,chestDiceCount,duplicateGold} from '../../data/treasure/ChestRewards';
import {chestById,chestSource} from '../../data/treasure/TreasureCatalog';
import {hasLuckyRing,LUCKY_RING,LUCKY_RING_LEVEL} from '../../data/equipment/FieldQuestEquipment';
import {gemTierForLevel} from '../../data/gems/Gems';
import {guildTier,guildPrize,MAP_ROOMS,WEEKLY_ORDERS,GUILD_MAP_LEVEL,type GuildTier} from '../../data/automation/GuildRewards';
import {bountyTier} from '../../data/automation/AutomationPolicy';
import {legendary} from '../../data/automation/GuildPostings';
import {bountyChoices,bountyLoot,lockBounty,validBountyDraw} from './BountyLoot';
import {DUPLICATE_MATERIAL,type ChestType,type WeaponType} from '../../data/treasure/BountyChests';
import {CHEST_BATCH_LIMIT,WELCOME_BOXES,WELCOME_STACKS,type WelcomeStack} from '../../data/treasure/WelcomeChests';
import type {SpiritEntry} from '../../data/pets/SpiritBestiary';
import {bountyCategory,guildWeek,type BountyReceipt} from '../../automation/common/Bounty';

export type GuildBox={victory?:Victory;id:string;category?:ChestType;tier:GuildTier;level:number;chapter:number};
export type GuildMap={id:string;area:string;bonus:boolean};
export type GuildDraw=ChestDraw&{counter?:BossCounter;addition?:string;spiritRule?:2;first?:number;weapon?:WeaponType;paid:boolean;duplicate?:boolean};
type Discovery={level:number;rolls:number[];paid:boolean};
export const TRACKED_MAP='guild-track';
export const guildSource=(id:string)=>'guild-box:'+id;
const mapKey=(id:string)=>'guild-map:'+id;
export const discovery=(s:GameState,id:string):Discovery|undefined=>parse(s,mapKey(id));
export const opening=(s:GameState,id:string):GuildDraw|undefined=>parse(s,guildSource(id));
function parse(s:GameState,key:string){const v=s.receipts[key];return v===undefined?undefined:JSON.parse(String(v));}
const pick=(seed:number,key:string,n:number)=>Math.floor(equipmentRandomWord(seed,key)*n/4294967296);
export function bountyBox(b:BountyReceipt){
 if(!b.guild)return;
 const tier=bountyTier(legendary(b.kind),Math.max(...b.rolls),b.spiritRule===2);
 if(tier)return {id:'b'+b.serial,category:bountyCategory(b),tier,level:Math.min(b.level,b.chapter*10),chapter:b.chapter};
}
function roomMap(seed:number,week:number,slot:number):GuildMap{
 const index=(pick(seed,'guild-room:'+week,MAP_ROOMS.length)+slot)%MAP_ROOMS.length;
 return {id:'m'+week+'-'+slot,area:MAP_ROOMS[index],bonus:slot===2};
}
export function trackedMap(s:GameState,week:number){
 const id=s.receipts[TRACKED_MAP];
 if(typeof id!=='string'||!id.startsWith('m'+week+'-')||s.receipts[mapKey(id)]!==undefined)return;
 const slot=Number(id.slice(-1));
 if(slot>=0&&slot<=2)return roomMap(s.seed,week,slot);
}
export function guildVault(s:GameState,week:number){
 const boxes:GuildBox[]=[],counts=new Map<number,number>();
 for(const t of s.gems.transactions){
  const b=t.bounty;if(!b?.guild)continue;
  const box=bountyBox(b);if(box)boxes.push(box);
  const w=guildWeek(b.day);
  if(!legendary(b.kind))counts.set(w,(counts.get(w)??0)+1);
 }
 const maps:GuildMap[]=[];
 if(s.progression.level>=GUILD_MAP_LEVEL)for(let i=0;i<((counts.get(week)??0)>=WEEKLY_ORDERS?3:2);i++){
  const m=roomMap(s.seed,week,i);
  if(!discovery(s,m.id)?.paid)maps.push(m);
 }
 for(const key of Object.keys(s.receipts)){
  if(!key.startsWith('guild-map:'))continue;
  const id=key.slice(10),d=discovery(s,id)!;
  if(!d.paid){
   // Once a room was searched, a week change cannot discard its unclaimed roll.
   const [,w,i]=/^m(\d+)-([012])$/.exec(id)??[];
   if(w!==undefined&&Number(w)!==week)maps.push(roomMap(s.seed,Number(w),Number(i)));
   continue;
  }
  const tier=guildTier('room',Math.max(...d.rolls));
  if(tier)boxes.push({id,tier,level:d.level,chapter:1});
 }
 return {boxes,maps,counts};
}
export function discover(s:GameState,m:GuildMap){
 if(s.receipts[mapKey(m.id)]!==undefined||s.receipts[TRACKED_MAP]!==m.id||s.area!==m.area)return;
 const d:Discovery={level:Math.min(10,s.progression.level),rolls:faces(s.seed,mapKey(m.id),hasLuckyRing(s.equipment)),paid:false};
 s.receipts[mapKey(m.id)]=JSON.stringify(d);delete s.receipts[TRACKED_MAP];return d;
}
export function settleDiscovery(s:GameState,id:string){
 const d=discovery(s,id);if(!d||d.paid)return;
 const tier=guildTier('room',Math.max(...d.rolls));
 if(!tier&&s.player.iron>=9999)return;
 if(!tier)s.player.iron++;
 d.paid=true;s.receipts[mapKey(id)]=JSON.stringify(d);return {tier};
}
export function prizeFor(box:GuildBox,r:GuildDraw){return guildPrize(box.tier,Math.max(...r.rolls),box.level);}
export function boxChoices(box:GuildBox,r:GuildDraw){return box.category?bountyChoices(box,r):choiceCount(prizeFor(box,r),r);}
export function reservedChestItems(s:GameState){
 const reserved=new Set<string>();
 // A chapter reward may also be in the artifact pool. Keep the first-clear
 // item available for its own grant while rolling for another weapon.
 for(const [key,item] of Object.entries(s.receipts)){
  if(key.startsWith('boss:fixed:')&&!key.endsWith(':meta')&&typeof item==='string')reserved.add(item);
 }
 for(const v of victories(s)){
  const b=victoryBoxes(s,v)[0],r=opening(s,b.id);
  if(r&&!r.paid){reserved.add(guildLoot(s,b,r).item);if(r.addition)reserved.add(r.addition);}
 }
 for(const other of guildVault(s,-1).boxes){
  const pending=opening(s,other.id);
  if(pending&&!pending.paid&&(!other.category||other.category==='weaponBox'))reserved.add(guildLoot(s,other,pending).item);
 }
 for(const [id,r]of Object.entries(s.treasure.chests)){
  if(!r.draw||r.opened)continue;
  const d=chestById(id)!;
  reserved.add(chestLoot(s.seed,chestSource(id),chestPrize(d.tier,Math.max(...r.draw.rolls),r.level,d.chapter),r.draw).item);
 }
 return reserved;
}
// Keep the former boss-only armor and jewelry pool available alongside weapons.
export function bossExtras(b:GuildBox,r:GuildDraw){
 if(!b.victory||!r.counter)return [];
 const face=Math.max(...r.rolls);
 const legendary=b.chapter>2&&b.tier===5&&face===16;
 if(!b.victory.firstEpic&&!legendary&&!(b.tier>=4&&face===20))return [];
 const tier=b.victory.firstEpic?1:legendary?2:b.tier===5?3:1;
 return bossRandomPool(b.chapter,tier,b.victory.style).filter(id=>EQUIPMENT[id]?.slot!=='weapon');
}
export function openGuildBox(s:GameState,box:GuildBox,weapon?:WeaponType){
 const existing=opening(s,box.id);if(existing)return existing;
 const key=guildSource(box.id),rolls=faces(s.seed,key,chestDiceCount(box.tier,hasLuckyRing(s.equipment))===2);
 const reserved=weapon||!box.category?reservedChestItems(s):new Set<string>();
 const r:GuildDraw=box.category
  ?lockBounty(s,box,rolls,reserved,weapon)
  :{...lockChestDraw(s,guildPrize(box.tier,Math.max(...rolls),box.level),rolls,reserved),paid:false};
 if(box.victory&&r.counter){
  advanceCounter(s,box,r);
  const pool=bossExtras(box,r);
  if(pool.length){
   const start=pick(s.seed,key+':extra',pool.length);
   const ordered=pool.slice(start).concat(pool.slice(0,start)).filter(id=>!equipmentDropBlocked(s,id));
   r.addition=ordered.find(id=>!reserved.has(id))??ordered[0]??pool[start];
  }
 }
 s.receipts[key]=JSON.stringify(r);return r;
}
export function guildLoot(s:GameState,box:GuildBox,r:GuildDraw){
 if(box.category)return bountyLoot(s.seed,guildSource(box.id),box,r);
 return {...chestLoot(s.seed,guildSource(box.id),prizeFor(box,r),r),spirit:undefined,pieces:0};
}
// Preview and settlement must agree even when another claim fills the last weapon slot.
export function guildPayout(s:GameState,box:GuildBox,r:GuildDraw){
 const loot=guildLoot(s,box,r);
 const duplicate=r.paid?!!r.duplicate:!!loot.item&&equipmentDropBlocked(s,loot.item);
 if(duplicate){
  if(box.category==='weaponBox')loot[DUPLICATE_MATERIAL[loot.quality]]=1;
  else loot.gold+=duplicateGold(loot.gold);
 }
 return {loot,duplicate};
}
// A replay can contain thousands of gem entries. Look up the source directly
// instead of rebuilding every week's inventory for each awarded stack.
function boxById(s:GameState,id:string):GuildBox|undefined{
 if(id.startsWith('c'))return bossBoxById(s,id);
 if(id.startsWith('w')&&s.opening.chestGift)return WELCOME_BOXES.get(id);
 if(id.startsWith('b')){
  const serial=Number(id.slice(1));
  const receipt=s.gems.transactions.find(t=>t.bounty?.serial===serial)?.bounty;
  if(receipt&&id==='b'+serial)return bountyBox(receipt);
 }else if(id.startsWith('m')){
  const d=discovery(s,id);if(!d?.paid)return;
  const tier=guildTier('room',Math.max(...d.rolls));
  if(tier)return {id,tier,level:d.level,chapter:1};
 }
}
export function guildGift(s:GameState,key:string){
 const id=key.slice(10),r=opening(s,id);if(!r?.paid)return null;
 const b=boxById(s,id);if(!b)return null;
 return {level:b.level,stage:gemTierForLevel(b.level),bank:guildLoot(s,b,r).bank};
}
export function validGuildSource(s:GameState,item:string,key:string){
 const id=key.slice(10),r=opening(s,id);if(!r?.paid)return false;
 const b=boxById(s,id);
 return !!b&&(!r.duplicate&&guildLoot(s,b,r).item===item||r.addition===item&&bossExtras(b,r).includes(item));
}
export function creditSpirit(s:GameState,entry:SpiritEntry,pieces:number){
 const collection=s.spirits??={fragments:{}};
 collection.fragments[entry.id]=(collection.fragments[entry.id]??0)+pieces;
}

// Keep the signed level, source and independent dice of each chest. Contract
// receipts are append-only. Previously opened individual boxes stay separate.
export function stackedBoxes(s:GameState,stack:WelcomeStack,contracts:GuildBox[]):WelcomeStack{
 const boxes=s.opening.chestGift?[...WELCOME_STACKS.find(row=>row.id===stack.id)!.boxes]:[];
 for(const b of contracts){
  if(b.category!==stack.category||b.tier!==stack.tier)continue;
  const draw=opening(s,b.id);
  if(!draw||draw.first!==undefined)boxes.push({...b,category:stack.category});
 }
 return {...stack,boxes};
}
// Only the last batch may be unsettled.
// Every unpaid entry must require a real choice.
function validateStacks(s:GameState,contracts:GuildBox[],fail:()=>never){
 for(const template of WELCOME_STACKS){
  const stack=stackedBoxes(s,template,contracts);
  let start=0,count=0,previous:GuildDraw|undefined;
  // New contracts can extend the stack after a short batch. All initial gifts
  // were already present, so a short batch must have exhausted at least those.
  const gifts=s.opening.chestGift?template.boxes.length:0;
  const validBatch=()=>count===1||count===CHEST_BATCH_LIMIT||
   count>1&&count<CHEST_BATCH_LIMIT&&start+count>=gifts;
  let unpaid=false;
  for(const [i,box] of stack.boxes.entries()){
   const draw=opening(s,box.id);
   if(!draw)continue;
   if(i!==start+count||!Array.isArray(draw.rolls))fail();
   if(draw.first===i){
    if(previous&&(unpaid||!validBatch()))fail();
    unpaid=false;
    start=i;count=0;
   }else if(!previous||draw.first!==start||draw.rolls.length!==previous.rolls.length||draw.spiritRule!==previous.spiritRule)fail();
   if(!draw.paid){
    if(boxChoices(box,draw)===1)fail();
    unpaid=true;
   }
   previous=draw;count++;
  }
  if(count&&!validBatch())fail();
 }
}
export function validateVault(s:GameState){
 const fail=():never=>{throw new Error('Invalid guild vault receipt');};
 const fragments:Partial<Record<SpiritEntry['id'],number>>={};
 const entries=Object.keys(s.receipts).filter(k=>k.startsWith('guild-map:')||k.startsWith('guild-box:'));
 if(!entries.length&&s.receipts[TRACKED_MAP]===undefined)return fragments;
 const vault=guildVault(s,-1),boxes=new Map(vault.boxes.map(b=>[b.id,b]));
 if(s.opening.chestGift&&entries.some(k=>k.startsWith('guild-box:w'))){
  for(const stack of WELCOME_STACKS)for(const box of stack.boxes)boxes.set(box.id,box);
 }
 for(const v of victories(s))for(const b of victoryBoxes(s,v))boxes.set(b.id,b);
 const gifts=new Map<string,number>();
 for(const t of s.gems.transactions)if(t.kind==='loot'&&t.source?.startsWith('guild-box:'))
  gifts.set(t.source,(gifts.get(t.source)??0)+1);
 const validMap=(id:string)=>{
  const m=/^m(\d+)-([012])$/.exec(id);
  return m&&Number(m[1])<=guildWeek(1000000)&&(m[2]!=='2'||(vault.counts.get(Number(m[1]))??0)>=WEEKLY_ORDERS);
 };
 const tracked=s.receipts[TRACKED_MAP];
 if(tracked!==undefined&&(typeof tracked!=='string'||!validMap(tracked)||discovery(s,tracked)))fail();
 for(const key of entries){
  const id=key.slice(10),isMap=key.startsWith('guild-map:'),r=isMap?discovery(s,id)!:opening(s,id)!;
  if(!r||typeof r.paid!=='boolean'||!Array.isArray(r.rolls)||JSON.stringify(r.rolls)!==JSON.stringify(faces(s.seed,key,r.rolls.length===2)))fail();
  if(isMap){
   const d=r as Discovery;
   if(!validMap(id)||!Number.isInteger(d.level)||d.level<GUILD_MAP_LEVEL||d.level>Math.min(10,s.progression.level))fail();
   continue;
  }
  const b=boxes.get(id)??fail(),draw=r as GuildDraw;
  if(!!draw.counter!==!!(b.victory&&b.category==='weaponBox')||b.victory&&draw.first!==undefined)fail();
  const extra=bossExtras(b,draw);
  if(extra.length?!draw.addition||!extra.includes(draw.addition):draw.addition!==undefined)fail();
  if(draw.first!==undefined&&(!Number.isInteger(draw.first)||!b.category||b.category==='weaponBox'))fail();
  if(b.category&&draw.rolls.length===2&&(!s.inventory[LUCKY_RING]||s.progression.level<LUCKY_RING_LEVEL))fail();
  if(b.tier===5&&r.rolls.length!==1||!(b.category?validBountyDraw(b,draw):validDraw(prizeFor(b,draw),draw)))fail();
  const loot=guildLoot(s,b,draw);
  if((gifts.get(key)??0)!==(r.paid&&loot.gems.length?1:0))fail();
  if(!r.paid)continue;
  if(draw.addition&&!equipmentDropBlocked(s,draw.addition))fail();
  if(typeof draw.duplicate!=='boolean'||loot.item&&!draw.duplicate&&s.receipts['grant:'+key+':'+loot.item]!==true)fail();
  if(loot.spirit){
   const id=loot.spirit.id;
   fragments[id]=(fragments[id]??0)+loot.pieces;
  }
 }
 validateStacks(s,vault.boxes,fail);
 return fragments;
}
