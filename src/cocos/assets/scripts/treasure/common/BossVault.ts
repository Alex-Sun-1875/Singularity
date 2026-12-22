import type {GameState,EnemyState} from '../../core/GameSession';
import {MAIN_STORY_BOSSES,mainStoryBoss} from '../../data/chapters/MainStoryBosses';
import {BOSS_BOXES,DIFFICULTIES,bossBoxTier,bossWeaponQuality,type BossCounter,type Difficulty} from '../../data/treasure/BossChests';
import {equipmentD20} from '../../equipment/common/EquipmentRandom';
import type {LootStyle} from '../../data/equipment/EquipmentLifecycle';
import type {GuildBox,GuildDraw} from './GuildVault';

const prefix='victory:';
const EPIC='boss:v3:epic-misses',LEGEND='boss:v3:legend-misses',DRAWS='boss:v3:draws';
export type Victory={id:string;boss:string;difficulty:Difficulty;cycle:number;level:number;style:LootStyle;firstEpic:boolean};
export type BossBox=GuildBox&{victory:Victory};
const winId=(boss:string,cycle:number)=>'c'+boss+'-'+cycle;
export function victory(s:GameState,id:string):Victory|undefined{
 const data=s.receipts[prefix+id];
 return typeof data==='string'?JSON.parse(data):undefined;
}
export function victories(s:GameState){
 return Object.keys(s.receipts).filter(k=>k.startsWith(prefix)).map(k=>victory(s,k.slice(prefix.length))!);
}
export function unlockedDifficulty(s:GameState,boss:string):Difficulty{
 const def=mainStoryBoss(boss);
 if(!def)return 0;
 if(victories(s).some(v=>v.boss===boss&&v.difficulty>=1))return 2;
 return s.flags['boss_defeated:'+boss]||s.receipts['kill:'+def.area+':'+def.spawn]?1:0;
}
export function recordVictory(s:GameState,e:EnemyState,style:LootStyle){
 const boss=e.bossId!,cycle=e.respawnCount??0,id=winId(boss,cycle),difficulty=e.bossDifficulty??0;
 const firstEpic=difficulty===2&&!victories(s).some(v=>v.boss===boss&&v.difficulty===2);
 const win:Victory={boss,cycle,id,difficulty,style,firstEpic,level:s.progression.level};
 s.receipts[prefix+id]=JSON.stringify(win);
 return win;
}
// Seed, life and category are immutable. No UI action, equipment change or save reload can reroll a drop.
export function victoryBoxes(s:GameState,v:Victory):BossBox[]{
 const chapter=mainStoryBoss(v.boss)!.chapter;
 return BOSS_BOXES.flatMap((category,i)=>{
  const id=v.id+'-'+i,tier=bossBoxTier(v.difficulty,category,equipmentD20(s.seed,'victory-drop:'+id));
  return tier?[{id,category,tier,level:v.level,chapter,victory:v}]:[];
 });
}
export function bossBoxById(s:GameState,id:string){
 const v=victory(s,id.slice(0,-2));
 return v&&victoryBoxes(s,v).find(box=>box.id===id);
}
export const nextCounter=(s:GameState):BossCounter=>[Number(s.receipts[DRAWS]??0)+1,Number(s.receipts[EPIC]??0),Number(s.receipts[LEGEND]??0)];
function after(b:GuildBox,r:GuildDraw):BossCounter{
 const [seq,epic,legend]=r.counter!;
 const q=bossWeaponQuality(b.tier,Math.max(...r.rolls),b.chapter,r.counter);
 const high=q==='神器'||q==='传奇';
 return [seq,high||q==='史诗'?0:epic+1,b.chapter<=2?legend:high?0:legend+1];
}
export function advanceCounter(s:GameState,b:GuildBox,r:GuildDraw){
 [s.receipts[DRAWS],s.receipts[EPIC],s.receipts[LEGEND]]=after(b,r);
}
export function validateVictories(s:GameState){
 const fail=():never=>{throw Error('无效的首领宝箱记录')};
 const clears=new Map<string,Difficulty>(),seen=new Set<number>();
 let latest:BossCounter|undefined;
 for(const b of Object.values(MAIN_STORY_BOSSES)){
  const enemy=(b.area===s.area?s.enemies:s.encounters[b.area])?.find(e=>e.bossId===b.id);
  if(enemy?.bossDifficulty!==undefined&&(!DIFFICULTIES.includes(enemy.bossDifficulty)||!enemy.respawnCount||enemy.bossDifficulty>unlockedDifficulty(s,b.id)))fail();
 }
 // Storage adapters can reorder object keys. Unlocks depend on encounter order.
 const rows=Object.keys(s.receipts).filter(k=>k.startsWith(prefix)).map(key=>({key,v:victory(s,key.slice(prefix.length))??fail()}));
 for(const {key,v} of rows.sort((a,b)=>a.v.cycle-b.v.cycle)){
  const b=mainStoryBoss(v.boss)??fail();
  const last=Number(s.receipts['boss:v3:'+b.area+':'+b.spawn+':life']??-1);
  const best=clears.get(b.id)??0;
  if(v.id!==winId(b.id,v.cycle)||key!==prefix+v.id||!DIFFICULTIES.includes(v.difficulty)||!Number.isInteger(v.cycle)||v.cycle<0||v.cycle>last||
     !s.receipts['kill:'+b.area+':'+b.spawn]||!['WAR','BOW','FIR','THU'].includes(v.style)||!Number.isInteger(v.level)||v.level<1||v.level>s.progression.level||
     (!v.cycle&&v.difficulty!==0)||v.difficulty>best+1||v.firstEpic!==(best<2&&v.difficulty===2))fail();
  if(v.difficulty>best)clears.set(b.id,v.difficulty);
  const box=victoryBoxes(s,v)[0],data=s.receipts['guild-box:'+box.id];
  if(data===undefined)continue;
  const r=JSON.parse(String(data)) as GuildDraw,a=r.counter??fail();
  if(!Array.isArray(a)||a.length!==3||!a.every(n=>Number.isSafeInteger(n)&&n>=0)||!a[0]||a[1]>9||a[2]>49||seen.has(a[0]))fail();
  seen.add(a[0]);if(!latest||latest[0]<a[0])latest=after(box,r);
 }
 return latest;
}
