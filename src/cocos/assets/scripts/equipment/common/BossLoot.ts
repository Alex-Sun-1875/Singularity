import {recordVictory,validateVictories,victories,victoryBoxes} from '../../treasure/common/BossVault';
import {opening} from '../../treasure/common/GuildVault';
import {BOSS_LOOT_POLICY} from '../../data/equipment/BossDrops';
export {BOSS_LOOT_POLICY};
import {verification,interval,ROUND,INTERVAL} from '../../debug/common/QuickState';
import {bossDiceReservation,bossRandomPool,equipmentDropBlocked} from './EquipmentLootPools';
export {bossRandomPool} from './EquipmentLootPools';
import {creditGold,pendingGold} from '../../economy/common/GoldWallet';
import {GOLD_PENDING_LIMIT} from '../../data/economy/Economy';
import {equipmentText as tr} from '../locales';
import type {GameState,EnemyState} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {BOSS_RESPAWN_SECONDS,lifecycleGroup,LIFECYCLE_GROUPS,releasedEquipmentChapter,mainBossChapter,type LootStyle} from '../../data/equipment/EquipmentLifecycle';
export {mainBossChapter} from '../../data/equipment/EquipmentLifecycle';
import {chapterForArea,PLAYABLE_CHAPTERS,JOURNEY_TASKS,journeyTaskKey} from '../../data/journey/ChapterJourney';
import {equipmentD20,equipmentRandomWord} from './EquipmentRandom';
import {mainStoryBoss} from '../../data/chapters/MainStoryBosses';
import {hasLuckyRing} from '../../data/equipment/FieldQuestEquipment';

const MAIN_ROLL=9,ELITE_ROLL=10,MAIN_DICE=11,ELITE_DICE=12;
type RollKind=typeof MAIN_ROLL|typeof ELITE_ROLL|typeof MAIN_DICE|typeof ELITE_DICE;
type Meta=[RollKind,number,number,LootStyle,number,number,number,string,string,string,[gold:number,silver:number]?];
interface Host {state():GameState;now():number;grant(id:string,source:string,at:Point):void;collect(id:string,source:string):void;drills(source:string,count:number):boolean;changed():void;emit(type:string,text?:string,extra?:Record<string,unknown>):void}
export interface BossDiceView {source:string;chapter:number;bossId:string;rolls:[gold:number]|[gold:number,silver:number];score:number;main:boolean;tier:number;pity:'epic'|'legendary'|null;epicMisses:number;legendMisses:number;item?:string;duplicate:boolean;gold:number;iron:number;drills:number;revealed:boolean;claimed:boolean}
const CLOCK='boss:v3:clock',EPIC='boss:v3:epic-misses',LEGEND='boss:v3:legend-misses',DRAWS='boss:v3:draws';
const READY_PREFIX='boss:v3:ready:',MAX_BOSS_TIME=1e10;
const styles:LootStyle[]=['WAR','BOW','FIR','THU'];
const owned=(s:GameState,id:string)=>!!s.inventory[id]||!!s.groundLoot?.some(d=>d.item===id)||s.receipts[`growing-owned:${id}`]!==undefined;
const roll=(seed:number,key:string)=>equipmentRandomWord(seed,key)%2147483646+1;
const baseKey=(area:string,id:string)=>`boss:v3:${area}:${id}`;
const isDice=(kind:RollKind)=>kind===MAIN_DICE||kind===ELITE_DICE;
const recordKey=(m:Meta)=>baseKey(m[8],m[9])+(isDice(m[0])?`:dice:${m[1]}`:'');
const expectedRoll=(seed:number,key:string,m:Meta)=>isDice(m[0])?equipmentD20(seed,`${key}:face`):roll(seed,`${key}:${m[1]}:quality`);
const silverRoll=(seed:number,key:string)=>equipmentD20(seed,`${key}:lucky-face`);
function diceTier(seed:number,key:string,m:Meta,score:number){
 const main=m[0]===MAIN_DICE;
 if(main&&score===20){
  // The artifact roll is independent of chapter rewards and profession.
  if(equipmentD20(seed,`${key}:artifact`)<=4)return 3;
  return m[2]<=2?1:2;
 }
 return score>=(main?18:19)?1:0;
}
function recordTier(m:Meta,n:number,seed:number,key:string){
 if(isDice(m[0])){
  const tier=diceTier(seed,key,m,n);
  const legendPity=m[2]>2&&m[0]===MAIN_DICE&&m[5]>=BOSS_LOOT_POLICY.legendaryPity-1;
  return Math.max(tier,legendPity?2:m[4]>=BOSS_LOOT_POLICY.epicPity-1?1:0);
 }
 const chance=n/2147483647;
 if(m[0]===ELITE_ROLL)return chance<BOSS_LOOT_POLICY.epic||m[4]>=BOSS_LOOT_POLICY.epicPity-1?1:0;
 if(m[2]<=2)return bossDropTier(chance,m[4],0,0);
 return bossDropTier(chance,m[4],m[5],.036);
}
const nextLegendMisses=(m:Meta,tier:number)=>m[2]<=2||m[0]===ELITE_ROLL||m[0]===ELITE_DICE?m[5]:tier>=2?0:m[5]+1;
const calendarSeconds=(now:number)=>Math.max(0,Math.min(MAX_BOSS_TIME,(Number.isFinite(now)?now:0)/1000));
export const bossTimeSeconds=(s:GameState,now:number)=>Math.max(Number(s.receipts[CLOCK]??0),Math.floor(calendarSeconds(now)));

export function bossRewardKind(enemyOrBossId:string|{bossId?:string}|undefined):'fixed'|'random'|'elite'|null {
 const id=typeof enemyOrBossId==='string'?enemyOrBossId:enemyOrBossId?.bossId;
 return !id?null:mainBossChapter(id)?'fixed':mainStoryBoss(id)?'random':'elite';
}
export const mainBossEquipmentSource=(chapter:number,group:string)=>`boss:fixed:${chapter}:${group}`;
export function mainBossEquipment(chapter:number,style:LootStyle){return LIFECYCLE_GROUPS.filter(g=>g.chapter===chapter&&g.route==='task'&&g.rewardStage!=='midChapter').map(g=>({group:g.id,item:g.items.find(id=>id.endsWith('_'+style))??g.items[0]}));}
export const chapterTaskEquipmentSource=(task:string,group:string)=>`journey:equipment:${task}:${group}`;
export function chapterTaskEquipment(task:string,style:LootStyle){return LIFECYCLE_GROUPS.filter(g=>g.rewardStage==='midChapter'&&g.rewardTask===task).map(g=>({group:g.id,item:g.items.find(id=>id.endsWith('_'+style))??g.items[0]}));}
export function validChapterTaskEquipmentSource(s:GameState,id:string,source:string):boolean {
 try{const match=/^journey:equipment:([a-z-]+):(LC[12]_T_[EL])$/.exec(source);if(!match||s.receipts[source]!==id||s.receipts[journeyTaskKey(match[1])]!==true)return false;
  const meta=JSON.parse(String(s.receipts[source+':meta']));return Array.isArray(meta)&&meta.length===2&&meta[0]===1&&styles.includes(meta[1])&&chapterTaskEquipment(match[1],meta[1]).some(r=>r.group===match[2]&&r.item===id);
 }catch{return false;}
}
export function validateChapterTaskEquipment(s:GameState){
 for(const key of Object.keys(s.receipts))if(key.startsWith('journey:equipment:')){const source=key.endsWith(':meta')?key.slice(0,-5):key,item=s.receipts[source];if(typeof item!=='string'||!validChapterTaskEquipmentSource(s,item,source)||!s.inventory[item])throw new Error('无效的章节任务装备来源');}
 for(const task of JOURNEY_TASKS)if(s.receipts[journeyTaskKey(task.id)]===true)for(const reward of chapterTaskEquipment(task.id,'WAR'))if(typeof s.receipts[chapterTaskEquipmentSource(task.id,reward.group)]!=='string')throw new Error('缺失的章节任务装备');
}
// The highland finale binds its one artifact to the profession that earned it.
const mainRewardStyle=(s:GameState,chapter:number):LootStyle=>chapter===2?(s.combat.family??'WAR'):bossLootView(s,0).style;
export function mainBossEquipmentView(s:GameState,chapter:number){
 const bossId=PLAYABLE_CHAPTERS.find(c=>c.id===chapter)?.boss,style=mainRewardStyle(s,chapter),rewards=mainBossEquipment(chapter,style).map(reward=>{const source=mainBossEquipmentSource(chapter,reward.group),awarded=typeof s.receipts[source]==='string',item=awarded?String(s.receipts[source]):reward.item;return {group:reward.group,item,awarded,owned:!!s.inventory[item],onGround:s.groundLoot.some(d=>d.source===source&&d.item===item)};});
 return {bossId,style:EQUIPMENT[rewards[0]?.item]?.exclusiveFamily??style,rewards,awarded:rewards.length>0&&rewards.every(r=>r.awarded)};
}
export function bossLootView(s:GameState,now:number,boss?:string){
 const remaining=boss?Math.max(0,Number(s.receipts[READY_PREFIX+boss]??0)-bossTimeSeconds(s,now)):0;
 return {remaining,ready:remaining<=0,epicMisses:Number(s.receipts[EPIC]??0),legendMisses:Number(s.receipts[LEGEND]??0),draws:Number(s.receipts[DRAWS]??0),style:styles.includes(s.receipts['loot:v3:style'] as LootStyle)?s.receipts['loot:v3:style'] as LootStyle:s.combat.family??'WAR' as LootStyle};
}
export function bossDropTier(n:number,epicMisses:number,legendMisses:number,legendaryRate:number=BOSS_LOOT_POLICY.legendary){
 if(n<BOSS_LOOT_POLICY.artifact)return 3;
 if(n<BOSS_LOOT_POLICY.artifact+legendaryRate||legendMisses>=49)return 2;
 if(n<BOSS_LOOT_POLICY.artifact+legendaryRate+BOSS_LOOT_POLICY.epic||epicMisses>=9)return 1;
 return 0;
}
const pool=(meta:Meta,tier:number)=>bossRandomPool(meta[2],tier,meta[3]);
function initialIndex(seed:number,key:string,meta:Meta,tier:number,candidates:string[]){
 const n=roll(seed,`${key}:${meta[1]}:item`)/2147483647;
 if(tier!==3)return Math.min(candidates.length-1,Math.floor(n*candidates.length));
 const weapons=candidates.length-1;return n<.7?Math.floor(n/.7*weapons):weapons;
}
export class BossLoot {
 private diceState?:GameState;
 private pendingDice:string[]=[];
 constructor(private host:Host){}
 private get s(){return this.host.state();}
 view(boss?:string){return bossLootView(this.s,this.host.now(),boss);}
 private get diceQueue():string[]{
  const s=this.s;
  if(this.diceState!==s){
   this.diceState=s;
   this.pendingDice=Object.keys(s.receipts).filter(key=>key.startsWith('boss:v3:')&&key.endsWith(':dice-state')&&s.receipts[key]!==2).map(key=>key.slice(0,-11));
  }
  return this.pendingDice;
 }
 get waitingDice():readonly string[]{return this.diceQueue;}
 diceView(source:string):BossDiceView|null{
  const data=readBossRecord(this.s,source);if(!data||!isDice(data.m[0]))return null;
  return diceView(this.s,source,data);
 }
 claimDice(source:string):BossDiceView|null{
  const view=this.diceView(source);if(!view||view.claimed)return view;
  const s=this.s,state=source+':dice-state';
  s.receipts[state]=1;
  if(view.iron+s.player.iron<=9999&&view.gold<=GOLD_PENDING_LIMIT-pendingGold(s)){
   // The gem ledger verifies this revealed roll before accepting its material grant.
   s.receipts[state]=2;
   if(view.drills&&!this.host.drills(source,view.drills))s.receipts[state]=1;
   else {
    if(view.gold)creditGold(s,view.gold);
    s.player.iron+=view.iron;
    if(view.item){delete s.receipts[bossDiceReservation(view.item)];this.host.collect(view.item,source);}
    this.pendingDice=this.diceQueue.filter(key=>key!==source);
   }
  }
  this.host.changed();this.host.emit('boss_dice_revealed',undefined,{id:source});
  return {...view,revealed:true,claimed:s.receipts[state]===2};
 }
 selectStyle(style:string){if(!styles.includes(style as LootStyle))return false;this.s.receipts['loot:v3:style']=style;this.host.changed();return true;}
 timing(boss:string){
  const s=this.s,remaining=this.view(boss).remaining;
  return {remaining,defeated:s.receipts[READY_PREFIX+boss]!==undefined,
   current:Number(s.receipts[ROUND+boss]??BOSS_RESPAWN_SECONDS),next:interval(s,boss)??BOSS_RESPAWN_SECONDS};
 }
 configureWait(boss:string,seconds:number|'default'|'clear',apply=false){
  const s=this.s;
  if(!verification(s)||!/^([A-Za-z0-9_-]{1,96}|\*)$/.test(boss)||typeof seconds==='number'&&(!Number.isInteger(seconds)||seconds<0||seconds>86400))return false;
  if(seconds==='default')delete s.receipts[INTERVAL+boss];
  else if(seconds!=='clear')s.receipts[INTERVAL+boss]=seconds;
  const now=bossTimeSeconds(s,this.host.now());
  if(apply||seconds==='clear')for(const key of Object.keys(s.receipts)){
   if(!key.startsWith(READY_PREFIX))continue;
   const id=key.slice(READY_PREFIX.length);
   if(boss!=='*'&&boss!==id||Number(s.receipts[key])<=now)continue;
   if(seconds==='clear'){s.receipts[key]=0;continue;}
   const current=this.timing(id),start=Number(s.receipts[key])-current.current;
   if(!Number.isSafeInteger(start)||start<0||start>now+1)continue;
   s.receipts[key]=Math.min(MAX_BOSS_TIME,start+current.next);s.receipts[ROUND+id]=current.next;
  }
  s.receipts[CLOCK]=now;this.host.changed();return true;
 }
 beginRematch(boss:string){const n=bossTimeSeconds(this.s,this.host.now());this.s.receipts[CLOCK]=n;this.host.changed();return this.view(boss).ready;}
 private archive(key:string){
  const s=this.s,previous=s.dropRolls[key];if(!previous||!EQUIPMENT[previous.result])return;
  const item=previous.result,inventory=s.provenance[item]===key,ground=s.groundLoot.some(d=>d.source===key);
  if(!inventory&&!ground)return;const archive=`${key}:owned:${item}`;
  s.dropRolls[archive]={...previous};s.receipts[`roll:${archive}`]=item;s.receipts[`${archive}:meta`]=s.receipts[`${key}:meta`];
  if(inventory){s.provenance[item]=archive;s.receipts[`grant:${archive}:${item}`]=true;if(s.receipts[`growing-owned:${item}`]===key)s.receipts[`growing-owned:${item}`]=archive;}
  for(const d of s.groundLoot)if(d.source===key)d.source=archive;
 }
 private draw(e:EnemyState,chapter:number,kind:RollKind){
  const s=this.s,cycle=e.respawnCount??0,view=this.view();
  const meta:Meta=[kind,cycle,chapter,view.style,view.epicMisses,view.legendMisses,view.draws+1,e.bossId!,s.area,e.id],key=recordKey(meta);
  const dice=isDice(kind);
  if(!dice)this.archive(key);
  const base=expectedRoll(s.seed,key,meta);
  // Save both faces at defeat. Older records have only the original gold face.
  if(dice&&hasLuckyRing(s.equipment))meta[10]=[base,silverRoll(s.seed,key)];
  const n=meta[10]?Math.max(...meta[10]):base,tier=recordTier(meta,n,s.seed,key),candidates=pool(meta,tier);
  let result='none';if(candidates.length){
   const start=initialIndex(s.seed,key,meta,tier,candidates);
   const choices=[...candidates.slice(start),...candidates.slice(0,start)];
   const item=choices.find(id=>!equipmentDropBlocked(s,id));
   if(item){result=item;if(dice)s.receipts[bossDiceReservation(item)]=key;else this.host.grant(item,key,e);}
   else {result=`duplicate:${choices[0]}`;if(!dice){creditGold(s,12+meta[2]*4);s.player.iron=Math.min(9999,s.player.iron+2);}}
  }
  s.dropRolls[key]={roll:n,result};s.receipts[`roll:${key}`]=result;s.receipts[`${key}:meta`]=JSON.stringify(meta);
  if(dice){const pending=this.diceQueue;s.receipts[`${key}:dice-state`]=0;pending.push(key);}
  else s.receipts[`${key}:life`]=cycle;
  s.receipts[EPIC]=tier>=1?0:meta[4]+1;s.receipts[LEGEND]=nextLegendMisses(meta,tier);s.receipts[DRAWS]=meta[6];
  this.host.emit('loot_roll',result,{id:key,tier,epicMisses:s.receipts[EPIC],legendMisses:s.receipts[LEGEND]});
 }
 defeat(e:EnemyState){
  if(!e.bossId||e.hp>0||e.phase!=='dead'||e.diedAt===undefined||e.respawnSeconds||e.trainingEnemy)return false;
  const s=this.s,cycle=e.respawnCount??0,key=baseKey(s.area,e.id);
  if(Number(s.receipts[`${key}:life`]??-1)>=cycle)return false;
  const chapter=e.lootChapter??chapterForArea(s.area),gold=cycle>0?8+chapter*4:0;
  creditGold(s,gold);s.player.iron=Math.min(9999,s.player.iron+2);
  this.host.emit('reward',tr('loot.bossResources',{gold}),{id:key,gold,iron:2});
  const main=mainStoryBoss(e.bossId),inMainArena=main?.area===s.area;
  if(inMainArena&&main.final&&cycle===0){
   const style=mainRewardStyle(s,main.chapter);
   for(const reward of mainBossEquipment(main.chapter,style)){
    const source=mainBossEquipmentSource(main.chapter,reward.group);
    if(s.receipts[source]!==undefined)continue;
    s.receipts[source]=reward.item;s.receipts[source+':meta']=JSON.stringify([1,style,e.id]);
    // Bind the first-clear item now. The weapon chest delivers it on opening.
   }
  }
  if(inMainArena){
   const v=recordVictory(s,e,mainRewardStyle(s,main.chapter));
   this.host.emit('boss_chests',undefined,{id:v.id});
  }else this.draw(e,chapter,ELITE_DICE);
  s.receipts[`${key}:life`]=cycle;
  const now=this.host.now(),observed=bossTimeSeconds(s,now);
  s.receipts[CLOCK]=observed;
  const delay=interval(s,e.bossId)??BOSS_RESPAWN_SECONDS;
  if(verification(s))s.receipts[ROUND+e.bossId]=delay;
  s.receipts[READY_PREFIX+e.bossId]=delay===0?observed:Math.min(MAX_BOSS_TIME,Math.max(observed,Math.ceil(calendarSeconds(now)))+delay);
  this.host.changed();return true;
 }
 rematchLevel(e:{level?:number;bossId?:string}){
  const main=mainStoryBoss(e.bossId);
  if(main)return main.level;
  const chapter=releasedEquipmentChapter(this.s.progression.level),top=chapter*10;
  return Math.max(e.level??1,Math.min(this.s.progression.level,top));
 }
}
export function validMainBossEquipmentSource(s:GameState,id:string,source:string):boolean {
 try{const match=/^boss:fixed:([123]):(LC(?:[12]_T_[EL]|3_T_[EL][12]))$/.exec(source);if(!match||s.receipts[source]!==id)return false;
  const chapter=Number(match[1]),g=lifecycleGroup(match[2]),main=PLAYABLE_CHAPTERS.find(c=>c.id===chapter),raw=s.receipts[source+':meta'];if(!g||g.chapter!==chapter||!main||typeof raw!=='string')return false;
  const meta=JSON.parse(raw);if(!Array.isArray(meta)||meta.length!==3||meta[0]!==1||!styles.includes(meta[1])||typeof meta[2]!=='string')return false;
  const expected=mainBossEquipment(chapter,meta[1]).find(r=>r.group===g.id)?.item;
  if(expected!==id)return false;
  const enemy=(s.area===main.arena?s.enemies:s.encounters[main.arena]??[]).find(e=>e.id===meta[2]);
  return !!enemy&&enemy.bossId===main.boss&&s.receipts[`kill:${main.arena}:${enemy.id}`]===true&&s.flags[`boss_defeated:${main.boss}`]===true&&Number(s.receipts[baseKey(main.arena,enemy.id)+':life']??-1)>=0;
 }catch{return false;}
}
function readBossRecord(s:GameState,source:string){
 try{
  const raw=s.receipts[`${source}:meta`];if(typeof raw!=='string')return null;const m=JSON.parse(raw) as Meta;
  if(!Array.isArray(m)||m.length!==10&&m.length!==11||!Number.isInteger(m[1])||m[1]<0||m[1]>1e7||!PLAYABLE_CHAPTERS.some(c=>c.id===m[2])||!styles.includes(m[3])||!Number.isInteger(m[4])||m[4]<0||m[4]>9||!Number.isInteger(m[5])||m[5]<0||m[5]>49||!Number.isInteger(m[6])||m[6]<1||m[6]>Number(s.receipts[DRAWS]??0)||[m[7],m[8],m[9]].some(v=>typeof v!=='string'||!v))return null;
  const inMainArena=mainStoryBoss(m[7])?.area===m[8];
  if(inMainArena?m[0]!==MAIN_ROLL&&m[0]!==MAIN_DICE:m[0]!==ELITE_ROLL&&m[0]!==ELITE_DICE)return null;
  const key=recordKey(m),r=s.dropRolls[source];if(!r||source!==key&&source!==`${key}:owned:${r.result}`)return null;
  const enemy=(s.area===m[8]?s.enemies:s.encounters[m[8]]??[]).find(e=>e.id===m[9]);
  const lifeKey=isDice(m[0])?baseKey(m[8],m[9]):key;
  if(!enemy||enemy.bossId!==m[7]||Number(s.receipts[`${lifeKey}:life`]??-1)<m[1]||!s.receipts[`kill:${m[8]}:${m[9]}`])return null;
  const base=expectedRoll(s.seed,key,m),faces=m[10];
  if(m.length===11&&(!isDice(m[0])||!Array.isArray(faces)||faces.length!==2||faces[0]!==base||faces[1]!==silverRoll(s.seed,key)))return null;
  const expected=faces?Math.max(...faces):base;if(r.roll!==expected||s.receipts[`roll:${source}`]!==r.result)return null;
  const tier=recordTier(m,expected,s.seed,key);return {m,key,r,tier,candidates:pool(m,tier)};
 }catch{return null;}
}
type BossRecord=NonNullable<ReturnType<typeof readBossRecord>>;
function diceView(s:GameState,source:string,{m,r,tier}:BossRecord):BossDiceView{
 const main=m[0]===MAIN_DICE,score=r.roll,state=s.receipts[source+':dice-state'],duplicate=r.result.startsWith('duplicate:');
 const natural=diceTier(s.seed,source,m,score);
 return {source,chapter:m[2],bossId:m[7],rolls:m[10]??[score],score,main,tier,pity:tier>natural?(tier===2?'legendary':'epic'):null,epicMisses:m[4],legendMisses:m[5],
  item:EQUIPMENT[r.result]?r.result:undefined,duplicate,gold:duplicate?12+m[2]*4:tier===0&&score<=6?12:0,
  iron:duplicate?2:tier===0&&score>=7&&score<=12?3:0,drills:(!main||m[2]<=2)&&score===20||tier===0&&score>=13?2:0,revealed:state===1||state===2,claimed:state===2};
}
export function bossDiceDrills(s:GameState,source:string){
 if(s.receipts[source+':dice-state']!==2)return 0;
 const data=readBossRecord(s,source);
 return data&&isDice(data.m[0])?diceView(s,source,data).drills:0;
}
function validChoice(s:GameState,id:string,data:BossRecord){
 const {m,key,tier,candidates}=data;if(!candidates.includes(id))return false;
 const start=initialIndex(s.seed,key,m,tier,candidates);for(let i=0;i<candidates.length;i++){const candidate=candidates[(start+i)%candidates.length];if(candidate===id)return true;if(!owned(s,candidate)&&s.receipts[bossDiceReservation(candidate)]===undefined)return false;}return false;
}
export function validBossEquipmentSource(s:GameState,id:string,source:string){const data=readBossRecord(s,source);return !!data&&data.r.result===id&&(!isDice(data.m[0])||s.receipts[source+':dice-state']===2)&&validChoice(s,id,data);}
export function validateBossLoot(s:GameState){
 const fail=()=>{throw new Error('无效的Boss战利品或刷新记录');};
 const latestChest=validateVictories(s),pendingFixed=new Set<string>();
 for(const v of victories(s)){
  const b=mainStoryBoss(v.boss)!;
  if(!v.cycle&&b.final&&!opening(s,victoryBoxes(s,v)[0].id)?.paid)
   for(const reward of mainBossEquipment(b.chapter,v.style))pendingFixed.add(mainBossEquipmentSource(b.chapter,reward.group));
 }
 for(const key of Object.keys(s.receipts))if(key.startsWith('boss:fixed:')){const source=key.endsWith(':meta')?key.slice(0,-5):key,item=s.receipts[source];if(typeof item!=='string'||!validMainBossEquipmentSource(s,item,source)||!pendingFixed.has(source)&&!s.inventory[item]&&!s.groundLoot.some(d=>d.item===item&&d.source===source))return fail();}
 for(const main of PLAYABLE_CHAPTERS){const enemy=(s.area===main.arena?s.enemies:s.encounters[main.arena]??[]).find(e=>e.bossId===main.boss);if(enemy&&s.receipts[`kill:${main.arena}:${enemy.id}`]===true)for(const reward of mainBossEquipment(main.id,'WAR')){if(typeof s.receipts[mainBossEquipmentSource(main.id,reward.group)]!=='string')return fail();}}
 for(const [key,value]of Object.entries(s.receipts))if(key.startsWith('boss:v3:')){
  if(key.endsWith(':meta')){if(typeof value!=='string'||value.length>300||!s.dropRolls[key.slice(0,-5)])return fail();continue;}
  const max=key===EPIC?9:key===LEGEND?49:key===DRAWS?1e7:1e10;
  if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>max)return fail();
 }
 if(s.receipts['loot:v3:style']!==undefined&&!styles.includes(s.receipts['loot:v3:style'] as LootStyle))return fail();
 let latest:ReturnType<typeof readBossRecord>=null;
 const reservations=new Map<string,string>(),diceItems=new Set<string>(),diceSources=new Set<string>();
 for(const [source,r]of Object.entries(s.dropRolls))if(source.startsWith('boss:v3:')){
  const data=readBossRecord(s,source);if(!data)return fail();
  if(data.tier===0){if(r.result!=='none')return fail();}
  else if(r.result.startsWith('duplicate:')){const id=r.result.slice(10);if(!data.candidates.every(candidate=>equipmentDropBlocked(s,candidate))||!validChoice(s,id,data))return fail();}
  else if(!EQUIPMENT[r.result]||!validChoice(s,r.result,data))return fail();
  if(isDice(data.m[0])){
   const state=s.receipts[source+':dice-state'];
   if(source!==data.key||state!==0&&state!==1&&state!==2)return fail();
   diceSources.add(source);
   if(EQUIPMENT[r.result]){
    if(diceItems.has(r.result))return fail();diceItems.add(r.result);
    if(state===2){if(s.provenance[r.result]!==source||!s.inventory[r.result])return fail();}
    else {if(owned(s,r.result))return fail();reservations.set(r.result,source);}
   }
   const drills=diceView(s,source,data).drills,grant=s.gems?.grants.find(entry=>entry.source===source);
   if((state===2?drills:0)!==(grant?.drills??0))return fail();
  }
  if(!latest||data.m[6]>latest.m[6])latest=data;
 }
 for(const [id,source] of reservations)if(s.receipts[bossDiceReservation(id)]!==source)return fail();
 for(const [key,value] of Object.entries(s.receipts)){
  if(key.startsWith(bossDiceReservation(''))&&reservations.get(key.slice(bossDiceReservation('').length))!==value)return fail();
  if(key.startsWith('boss:v3:')&&key.endsWith(':dice-state')&&!diceSources.has(key.slice(0,-11)))return fail();
 }
 if(latestChest&&latestChest[0]>(latest?.m[6]??0)){
  if(latestChest[0]!==s.receipts[DRAWS]||latestChest[1]!==s.receipts[EPIC]||latestChest[2]!==s.receipts[LEGEND])return fail();
  return;
 }
 if(latest&&(latest.m[6]!==Number(s.receipts[DRAWS])||Number(s.receipts[EPIC])!==(latest.tier>=1?0:latest.m[4]+1)||Number(s.receipts[LEGEND])!==nextLegendMisses(latest.m,latest.tier)))return fail();
 if(!latest&&Number(s.receipts[DRAWS]??0)!==0)return fail();
}
