import type {GameState} from '../../core/GameSession';
import {EQUIPMENT} from '../../equipment/data/Equipment';
import {REGIONAL_LOOT_POOLS} from '../../campaign/data/CampaignLoot';
import {equipmentD20,equipmentRandomWord} from '../../equipment/common/EquipmentRandom';
import {gemTierForLevel,GEM_STATS,gemBankKey} from '../../gems/data/Gems';
import {CHESTS,TREASURE_TRAILS,TREASURE_POLICY,chestById,chestName,chestSource,treasureCheckId,treasureCheck,trailById,type ChestDef,type ChestTier,type TreasureClue,type TreasureTrail} from '../data/TreasureCatalog';
import {treasureText as T} from '../locales/TreasureText';
import {HIGHLAND_BLUEPRINT_CACHES,highlandPatrolRounds,type HighlandBlueprintCache} from '../../chapters/chapter-02/data/HighlandBlueprints';

export type ChestOpening='roll'|'lock'|'force'|'key'|'kit';
export interface ChestRemainder {iron:number;runes:number;cores:number;healthPotions:number}
export interface ChestRecord {level:number;style:'WAR'|'BOW'|'FIR'|'THU';foundBy:'visible'|'spot'|'search'|'clues'|null;opened:boolean;method:ChestOpening|null;score?:number;duplicate:boolean;left:ChestRemainder}
export interface TreasureState {version:1;tools:number;kits:number;purchases:{tools:number;kits:number};chests:Record<string,ChestRecord>}
export interface ChestReward extends ChestRemainder {gold:number;item:string|null;bank:Record<string,number>;gemTier:number}
export const freshTreasure=():TreasureState=>({version:1,tools:TREASURE_POLICY.initialTools,kits:0,purchases:{tools:0,kits:0},chests:{}});
export const emptyRemainder=():ChestRemainder=>({iron:0,runes:0,cores:0,healthPotions:0});
export const clueKey=(id:string)=>`treasure:clue:${id}`;
export const hasClue=(s:GameState,id:string)=>s.receipts[clueKey(id)]===true;
export const clueSiteUnlocked=(s:GameState,clue:TreasureClue)=>!clue.mechanism||s.receipts['campaign:'+clue.mechanism.clearEvent]===true;
export const trailComplete=(s:GameState,id:string|undefined)=>{
 const trail=id?trailById(id):undefined;
 return !!trail&&(!trail.blueprint||trailDiscovered(s,trail))&&trail.clues.every(c=>hasClue(s,c.id));
};
export function blueprintCollected(s:GameState,blueprint:HighlandBlueprintCache):boolean {
 const record=s.treasure?.chests[blueprint.id];
 return !!record?.opened&&record.method==='key'&&s.receipts[chestSource(blueprint.id)+':opened']==='key';
}
export const highlandBlueprintCount=(s:GameState)=>HIGHLAND_BLUEPRINT_CACHES.filter(blueprint=>blueprintCollected(s,blueprint)).length;
export function blueprintResultText(s:GameState,blueprint:HighlandBlueprintCache){
 return T(blueprintCollected(s,blueprint)?'blueprintRecovered':'blueprintGuaranteed',{piece:T(`blueprint.${blueprint.piece}.piece`)});
}
export const chestFound=(s:GameState,d:ChestDef)=>!!s.treasure?.chests[d.id]?.foundBy;
export type TreasureLeadSource='site'|'event';
export const leadKey=(id:string)=>`treasure:lead:${id}`;
export function recordedLead(s:GameState,trail:TreasureTrail):TreasureLeadSource|undefined {
 const source=s.receipts[leadKey(trail.id)];
 return trail.lead&&(source==='site'||source==='event')?source:undefined;
}
export function validLeadSource(s:GameState,trail:TreasureTrail,source:TreasureLeadSource):boolean {
 const lead=trail.lead,first=trail.clues[0];
 if(!lead||(first.chapter??trail.chapter)===2&&!s.progression.secondChapter)return false;
 if(source==='site')return !lead.eventOnly&&s.flags['visited:'+first.area]===true;
 const {id,choice}=lead.event;
 return s.receipts['campaign:'+id]===true&&(choice===undefined||s.receipts['campaign:choice:'+id]===choice);
}
export function trailDiscovered(s:GameState,trail:TreasureTrail):boolean {
 if(trail.blueprint)return s.progression.secondChapter&&highlandPatrolRounds(s.receipts)>=trail.blueprint.round;
 return !trail.lead||!!recordedLead(s,trail);
}
export const nextHighlandBlueprintTrail=(s:GameState)=>TREASURE_TRAILS.find(trail=>trail.blueprint&&trailDiscovered(s,trail)&&!blueprintCollected(s,trail.blueprint));
export function chestSiteRevealed(s:GameState,d:ChestDef):boolean {
 const trail=d.chain?trailById(d.chain):undefined;
 return !trail?.lead&&!trail?.blueprint||!!trail&&trailDiscovered(s,trail)&&trailComplete(s,trail.id);
}
export const checkPassed=(s:GameState,d:ChestDef,method:Parameters<typeof treasureCheckId>[1])=>s.flags[`check:${treasureCheckId(d.id,method)}:passed`]===true;
export const trapState=(s:GameState,d:ChestDef):'none'|'armed'|'disarmed'|'triggered'=>!d.trap?'none':checkPassed(s,d,'disarm')?'disarmed':s.flags[`check:${treasureCheckId(d.id,'disarm')}:failed`]||s.treasure?.chests[d.id]?.opened?'triggered':'armed';
export const remainingTreasure=(r:ChestRecord)=>Object.values(r.left).some(n=>n>0);
const random=(seed:number,id:string,part:string)=>equipmentRandomWord(seed,`${chestSource(id)}:${part}`)/4294967296;
export const chestScore=(seed:number,id:string)=>equipmentD20(seed,`${chestSource(id)}:opening-d20`);
const BLUEPRINT_EXTRAS=[['iron',4],['runes',2],['cores',1],['healthPotions',2]] as const;

type ChestEquipmentQuality='普通'|'精良'|'稀有';
export const CHEST_QUALITY_BANDS:Readonly<Record<ChestTier,readonly {high:number;quality:ChestEquipmentQuality}[]>>={
 1:[{high:12,quality:'普通'},{high:20,quality:'精良'}],
 2:[{high:6,quality:'普通'},{high:16,quality:'精良'},{high:20,quality:'稀有'}],
 3:[{high:10,quality:'精良'},{high:20,quality:'稀有'}],
 4:[{high:4,quality:'精良'},{high:20,quality:'稀有'}],
 5:[{high:20,quality:'稀有'}],
};

/** D20 openings use the shown quality bands. Other methods use a seeded roll. */
export function chestReward(seed:number,d:ChestDef,r:Pick<ChestRecord,'level'|'score'>):ChestReward {
 if(d.blueprint){
  const [kind,amount]=BLUEPRINT_EXTRAS[Math.floor(random(seed,d.id,'blueprint-extra')*BLUEPRINT_EXTRAS.length)];
  return {...emptyRemainder(),[kind]:amount,gold:0,item:null,bank:{},gemTier:1};
 }
 const n=random(seed,d.id,'quality');
 const scored=r.score!==undefined,score=r.score??Math.floor(n*20)+1,bands=CHEST_QUALITY_BANDS[d.tier];
 const quality=!scored&&d.tier===1?(n<.25?'普通':'精良'):!scored&&d.tier===2?(n<.35?'稀有':'精良'):bands.find(b=>score<=b.high)?.quality;
 const candidates=quality==='普通'?Object.values(EQUIPMENT):(REGIONAL_LOOT_POOLS[d.chapter===1?'R1':'R2']??[]).map(v=>EQUIPMENT[v.id]);
 const pool=Array.from(new Set(candidates.filter(item=>!item.id.startsWith('OPEN_')&&item.quality===quality&&(item.requiredLevel??item.level)<=d.chapter*10).map(item=>item.id))).sort();
 const pays=scored||d.tier>=3||random(seed,d.id,'equipment')<(d.tier===2?.7:.4),item=pays&&pool.length?pool[Math.min(pool.length-1,Math.floor(random(seed,d.id,'item')*pool.length))]:null;
 if((scored||d.tier>=3)&&!item)throw new Error('Missing treasure reward pool '+d.id);
 const gemTier=Math.max(1,Math.min(gemTierForLevel(r.level),gemTierForLevel(d.chapter*10),Math.ceil(d.tier/2))),bank:Record<string,number>={};
 if(d.tier>=3||d.tier===2&&random(seed,d.id,'gem')<.35){const stat=GEM_STATS[Math.floor(random(seed,d.id,'gem-stat')*GEM_STATS.length)];bank[gemBankKey(stat,gemTier)]=d.tier===5?10:5;}
 return {gold:[0,8,16,30,60,100][d.tier]*d.chapter,iron:[0,1,2,3,5,8][d.tier],runes:Math.max(0,d.tier-2),cores:d.tier===5?1:0,healthPotions:d.tier<=2?1:0,item,bank,gemTier};
}
export function materialReward(seed:number,d:ChestDef,r:ChestRecord):ChestReward {
 const reward=chestReward(seed,d,r);
 if(r.method==='force'){reward.gold=Math.floor(reward.gold*.75);reward.iron=Math.floor(reward.iron*.75);}
 if(r.duplicate){reward.gold+=d.tier*16;reward.iron+=d.tier*2;}
 return reward;
}
export function treasureGemGift(s:GameState,source:string):{bank:Record<string,number>;level:number;stage:number}|null {
 const d=CHESTS.find(d=>chestSource(d.id)===source),r=d&&s.treasure?.chests[d.id];
 if(!d||!r?.opened||s.receipts[`${source}:opened`]!==r.method)return null;
 return {bank:chestReward(s.seed,d,r).bank,level:r.level,stage:gemTierForLevel(r.level)};
}
export function validTreasureEquipmentSource(s:GameState,id:string,source:string):boolean {
 const d=CHESTS.find(d=>chestSource(d.id)===source),r=d&&s.treasure?.chests[d.id];
 return !!d&&!!r?.opened&&!r.duplicate&&s.receipts[`${source}:opened`]===r.method&&chestReward(s.seed,d,r).item===id;
}
export function treasureEquipmentSourceLabel(s:GameState,id:string):string|undefined {
 const source=s.provenance[id],d=CHESTS.find(d=>chestSource(d.id)===source);return d&&validTreasureEquipmentSource(s,id,source)?T('chestSource',{name:chestName(d)}):undefined;
}
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const keys=(v:object,k:string[])=>Object.keys(v).sort().join()===k.slice().sort().join();
const integer=(n:unknown,max:number,min=0):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;

export class OldTreasureProgressError extends Error {
 constructor(){super('旧档的高阶寻宝进度不符合当前规则');}
}

/** New feature state is optional in earlier saves; all new grants need replayable proofs. */
export function validateTreasure(s:GameState):void {
 const fail=():never=>{throw new Error('无效的宝箱、掷骰或寻宝记录');},t=s.treasure;
 if(!t){if(Object.keys(s.receipts??{}).some(k=>k.startsWith('treasure:'))||Object.keys(s.dice?.records??{}).some(k=>k.startsWith('treasure:')))fail();return;}
 if(!object(t)||!keys(t,['version','tools','kits','purchases','chests'])||t.version!==1||!integer(t.tools,9999)||!integer(t.kits,9999)||!object(t.purchases)||!keys(t.purchases,['tools','kits'])||!integer(t.purchases.tools,100000)||!integer(t.purchases.kits,100000)||!object(t.chests)||Object.keys(t.chests).length>CHESTS.length)fail();
 for(const trail of TREASURE_TRAILS){
  for(const [i,clue]of trail.clues.entries())if(hasClue(s,clue.id)&&(!s.flags['visited:'+clue.area]||!clueSiteUnlocked(s,clue)||trail.clues.slice(0,i).some(c=>!hasClue(s,c.id))||trail.blueprint&&!trailDiscovered(s,trail)))fail();
  if(trail.lead&&s.receipts[leadKey(trail.id)]===undefined&&trail.clues.some(clue=>hasClue(s,clue.id)))throw new OldTreasureProgressError();
 }
 let tools=TREASURE_POLICY.initialTools+t.purchases.tools*3,kits=t.purchases.kits;
 for(const [id,r]of Object.entries(t.chests)){
  const d=chestById(id);if(!d)return fail();if(!object(r)||!keys(r,['level','style','foundBy','opened','method','duplicate','left',...(r.method==='roll'?['score']:[])])||!integer(r.level,s.progression.level,1)||!['WAR','BOW','FIR','THU'].includes(r.style)||![null,'visible','spot','search','clues'].includes(r.foundBy)||typeof r.opened!=='boolean'||typeof r.duplicate!=='boolean'||![null,'roll','lock','force','key','kit'].includes(r.method)||!object(r.left)||!keys(r.left,['iron','runes','cores','healthPotions'])||!s.flags['visited:'+d.area])fail();
  if(r.foundBy&&!chestSiteRevealed(s,d)){if(d.blueprint)fail();throw new OldTreasureProgressError();}
  if(d.blueprint&&((r.foundBy!==null&&r.foundBy!=='clues')||r.duplicate||r.opened&&r.method!=='key'))fail();
  if(r.method==='roll'&&(!r.opened||r.score!==chestScore(s.seed,id)))fail();
  if(r.foundBy==='visible'&&d.hidden||r.foundBy==='spot'&&(d.sealed||!checkPassed(s,d,'spot'))||r.foundBy==='search'&&s.receipts[`${chestSource(id)}:searched`]!==true||r.foundBy==='clues'&&!trailComplete(s,d.chain))fail();
  if(r.foundBy&&!d.hidden&&r.foundBy!=='visible'||r.opened&&(!r.foundBy||d.sealed&&!trailComplete(s,d.chain)))fail();
  const lock=s.dice.records[treasureCheckId(id,'lock')];if(lock){tools--;if(lock.committed&&lock.rolls[lock.rolls.length-1].critical==='success')tools++;}
  if(r.opened){if(s.receipts[`${chestSource(id)}:opened`]!==r.method||!r.method)fail();if(r.method==='lock'&&!checkPassed(s,d,'lock')||r.method==='force'&&(!d.breakable||!checkPassed(s,d,'force'))||r.method==='key'&&!trailComplete(s,d.chain))fail();if(r.method==='kit')kits--;const reward=materialReward(s.seed,d,r);for(const key of Object.keys(r.left) as (keyof ChestRemainder)[])if(!integer(r.left[key],reward[key]))fail();
   const gifts=s.gems.transactions.filter(v=>v.kind==='loot'&&v.source===chestSource(id));if(gifts.length!==(Object.keys(reward.bank).length?1:0))fail();
  }else if(r.method!==null||r.duplicate||Object.values(r.left).some(n=>n!==0)||s.receipts[`${chestSource(id)}:opened`]!==undefined)fail();
 }
 if(t.tools!==tools||t.kits!==kits||['tools','kits'].some(k=>(s.receipts[`treasure:purchase:${k}`]??0)!==t.purchases[k as 'tools'|'kits']))fail();
 for(const [id,r]of Object.entries(s.dice.records))if(id.startsWith('treasure:')){
  const check=treasureCheck(id);if(!check)return fail();const d=check.chest,c=t.chests[d.id];if(!c)return fail();
  if(check.method==='spot'){if(r.rolls.length!==1||!r.committed||r.context.mode!=='normal'||r.context.helpLabel!==null)fail();}
  else {if(!c.foundBy||d.sealed&&!trailComplete(s,d.chain)||check.method==='force'&&!d.breakable||check.method==='disarm'&&(!d.trap||!checkPassed(s,d,'survey')))fail();
   const prepared=check.method!=='survey'&&(checkPassed(s,d,'survey')||trailComplete(s,d.chain));if(r.context.mode==='disadvantage'||r.context.mode==='advantage'&&!prepared)fail();
   if(r.context.helpLabel!==null&&(!d.chain||!trailById(d.chain)?.clues.slice(0,2).every(c=>hasClue(s,c.id))||r.context.helpLabel!==T('help')))fail();
  }
 }
 const active=s.dice.active;
 if(active?.id.startsWith('treasure:')){
  const check=treasureCheck(active.id);if(!check||check.method==='spot')return fail();
  const d=check.chest,r=t.chests[d.id],prepared=check.method!=='survey'&&(checkPassed(s,d,'survey')||trailComplete(s,d.chain));
  if(!r?.foundBy||r.opened||d.sealed&&!trailComplete(s,d.chain)||check.method==='force'&&!d.breakable||check.method==='disarm'&&(!d.trap||!checkPassed(s,d,'survey'))||active.context.mode==='disadvantage'||active.context.mode==='advantage'&&!prepared)return fail();
  if(active.context.helpLabel!==null&&(!d.chain||!trailById(d.chain)?.clues.slice(0,2).every(c=>hasClue(s,c.id))))return fail();
 }
 for(const key of Object.keys(s.receipts))if(key.startsWith('treasure:')){
  if(key.startsWith('treasure:lead:')){
   const trail=trailById(key.slice('treasure:lead:'.length)),source=trail&&recordedLead(s,trail);
   if(!trail||!source||!validLeadSource(s,trail,source))fail();
   continue;
  }
  const valid=TREASURE_TRAILS.some(t=>t.clues.some(c=>key===clueKey(c.id)))||['tools','kits'].some(k=>key===`treasure:purchase:${k}`)||CHESTS.some(d=>key===`${chestSource(d.id)}:opened`&&!!t.chests[d.id]?.opened||key===`${chestSource(d.id)}:searched`&&t.chests[d.id]?.foundBy==='search');if(!valid)fail();
 }
}
