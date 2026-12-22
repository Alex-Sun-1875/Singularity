import {bossWeaponQuality} from '../../data/treasure/BossChests';
import {nextCounter} from './BossVault';
import type {GameState} from '../../core/GameSession';
import {BOUNTY_WEAPONS,bountyContents,WEAPON_TYPES,type WeaponType} from '../../data/treasure/BountyChests';
import {GEM_STATS,gemBankKey,GEM_POLICY} from '../../data/gems/Gems';
import {SPIRIT_BESTIARY,type SpiritEntry} from '../../data/pets/SpiritBestiary';
import {equipmentRandomWord} from '../../equipment/common/EquipmentRandom';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {bossRandomPool,equipmentDropBlocked} from '../../equipment/common/EquipmentLootPools';
import type {GuildBox,GuildDraw} from './GuildVault';

const contents=(b:GuildBox,r:GuildDraw)=>{
 const score=Math.max(...r.rolls),base=bountyContents(b.tier,score,b.level,b.chapter);
 if(b.victory&&b.category==='weaponBox')base.quality=bossWeaponQuality(b.tier,score,b.chapter,r.counter);
 return base;
};
const weapons=(b:GuildBox,r:GuildDraw)=>{
 const quality=contents(b,r).quality,kind=r.weapon!,pool=BOUNTY_WEAPONS[quality][kind];
 if(!b.victory||quality!=='史诗'&&quality!=='传奇')return pool;
 // Append the chapter's old weapon candidates; never change the indices of bounty boxes.
 const styles=kind==='staff'?['FIR','THU'] as const:kind==='sword'?['WAR'] as const:['BOW'] as const;
 const extra=styles.flatMap(style=>bossRandomPool(b.chapter,quality==='传奇'?2:1,style)).filter(id=>EQUIPMENT[id].kind===kind);
 return Array.from(new Set(pool.concat(extra)));
};
const spirits=(stars:number)=>SPIRIT_BESTIARY.filter(e=>e.stars===stars).sort((a,b)=>a.tile-b.tile);
const candidates=(b:GuildBox,r:GuildDraw)=>weapons(b,r).filter((_,i)=>r.mask&(1<<i));

export function lockBounty(s:GameState,b:GuildBox,rolls:number[],reserved:Set<string>,weapon?:WeaponType){
 const r:GuildDraw={...(b.category==='spiritBox'?{spiritRule:2}:{}),rolls,index:0,bow:false,mask:0,paid:false};
 if(b.category==='weaponBox'){
  if(!weapon)throw Error('Choose a weapon before rolling');
  r.weapon=weapon;
  if(b.victory)r.counter=nextCounter(s);
  const pool=weapons(b,r);
  pool.forEach((id,i)=>{if(!equipmentDropBlocked(s,id)&&!reserved.has(id))r.mask|=1<<i;});
  if(!r.mask&&b.victory)pool.forEach((id,i)=>{if(!reserved.has(id))r.mask|=1<<i;});
  if(!r.mask)r.mask=(1<<pool.length)-1;
 }
 return r;
}
export function bountyChoices(b:GuildBox,r:GuildDraw){
 const p=contents(b,r);
 if(b.category==='stoneBox'&&p.chooseStat)return GEM_STATS.length;
 if(b.category==='weaponBox'&&p.chooseWeapon)return candidates(b,r).length;
 return 1;
}
export function validBountyDraw(b:GuildBox,r:GuildDraw){
 if(b.category==='spiritBox'?r.spiritRule!==2:'spiritRule' in r)return false;
 if(r.bow!==false||!Number.isInteger(r.mask)||!Number.isInteger(r.index)||r.index<0)return false;
 if(b.category==='weaponBox'){
  if(!r.weapon||!WEAPON_TYPES.includes(r.weapon)||r.mask<1||r.mask>=1<<weapons(b,r).length)return false;
 }else if(r.weapon!==undefined||r.mask!==0||r.duplicate)return false;
 return r.index<bountyChoices(b,r);
}
export function bountyLoot(seed:number,key:string,b:GuildBox,r:GuildDraw){
 const p=contents(b,r),bank:Record<string,number>={},gems:number[]=[];
 const pick=(n:number)=>Math.floor(equipmentRandomWord(seed,key+':content')*n/4294967296);
 let spirit:SpiritEntry|undefined,item='';
 if(b.category==='stoneBox'){
  const stat=GEM_STATS[p.chooseStat?r.index:pick(GEM_STATS.length)];
  bank[gemBankKey(stat,p.stoneTier)]=p.stones*GEM_POLICY.exchangeUnits;
  for(let i=0;i<p.stones;i++)gems.push(p.stoneTier);
 }else if(b.category==='spiritBox'){
  const pool=spirits(p.stars);
  spirit=pool[pick(pool.length)];
 }else{
  const pool=candidates(b,r);
  item=pool[p.chooseWeapon?r.index:pick(pool.length)];
 }
 return {quality:p.quality,item,bank,gems,spirit,pieces:spirit?p.pieces:0,gold:0,iron:0,runes:0,cores:0,healthPotions:0,
  chooseGem:b.category==='stoneBox'&&p.chooseStat,chooseItem:b.category==='weaponBox'&&p.chooseWeapon};
}
