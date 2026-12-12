import {GameSession,validateSnapshot,type GameState} from '../../core/GameSession';
import type {WorldQuery} from '../../core/Contracts';
import {OldTreasureProgressError} from '../../treasure/common/TreasureRules';
import {achievementProgress} from '../../achievements/common/AchievementProgress';
import {decodeJourneySnapshot,encodeJourneySnapshot,refreshReloadedEncounters} from './JourneySnapshot';

/** New campaign rules use their own slots; historical saves are not migrated. */
export const CAMPAIGN_SAVE_PREFIX='sword-fire.campaign90-v1';

export interface KeyValueStore {getItem(key:string):string|null;setItem(key:string,value:string):void}
export interface SaveResult {ok:boolean;error?:string;warning?:string}
export interface LoadResult {session:GameSession|null;warning?:string}
interface Envelope {version:1|2;revision:number;payload:unknown;hash:string}
const BACKUP_NAME_ATTEMPTS=16;
/** Detect incomplete/corrupt storage writes; this is an integrity check, not encryption. */
export function checksum(payload:string):string {let h=2166136261;for(let i=0;i<payload.length;i++){h^=payload.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}

/** Alternating verified whole-state commits. No pointer file can invalidate both slots. */
export class SaveStore {
 private loaded=false;
 private blocked=false;
 private revision=0;
 private backupSequence=0;
 private pending:{text:string;slot:string;revision:number;stateRevision:number}|null=null;
 private lastWarning:string|undefined;
 constructor(private storage:KeyValueStore,private prefix=CAMPAIGN_SAVE_PREFIX){}
 private key(slot:string){return `${this.prefix}.${slot}`;}
 private read(slot:string):string|null{
  const raw=this.storage.getItem(this.key(slot));
  if(raw!==null&&typeof raw!=='string')throw new Error('Invalid local storage response');
  return raw;
 }
 private inspect():{snapshot:GameState|null;warning?:string}{
  let best:GameState|null=null,revision=0,oldTreasureRevision=0;const problems:string[]=[];
  for(const slot of ['a','b']){
   let raw:string|null;
   try{raw=this.read(slot);}catch{problems.push(slot);continue;}
   if(raw===null)continue;
   let slotRevision=0;
   try{
    if(raw.length>2_000_000)throw new Error('size');
    const e:Envelope=JSON.parse(raw);
    if(!e||Object.keys(e).sort().join(',')!=='hash,payload,revision,version'||!Number.isSafeInteger(e.revision)||e.revision<1||typeof e.hash!=='string')throw new Error('envelope');
    const content=e.version===1&&typeof e.payload==='string'?e.payload:e.version===2?JSON.stringify(e.payload):undefined;
    if(content===undefined||checksum(content)!==e.hash)throw new Error('envelope');
    slotRevision=e.revision;
    const snapshot:unknown=e.version===1?JSON.parse(content):decodeJourneySnapshot(e.payload);validateSnapshot(snapshot);
    if(e.revision>revision){best=snapshot;revision=e.revision;}
   }catch(error){
    if(error instanceof OldTreasureProgressError)oldTreasureRevision=Math.max(oldTreasureRevision,slotRevision);
    else problems.push(slot);
   }
  }
  const restart=oldTreasureRevision>0&&oldTreasureRevision>=revision;
  this.revision=Math.max(revision,oldTreasureRevision);this.blocked=restart||problems.length>0;this.loaded=true;
  const warning=restart?'旧档的高阶寻宝进度不符合当前规则，请重新开始旅程。':this.blocked?'存档损坏、版本未知或无法读取：原始内容已保留，自动保存暂停。可继续最近完整进度；明确新建旅程会先备份旧档。':undefined;
  this.lastWarning=warning;return {snapshot:restart?null:best,warning};
 }
 load(world:WorldQuery):LoadResult{
  const found=this.inspect();
  const session=found.snapshot?GameSession.restore(found.snapshot,world):null;
  if(session)refreshReloadedEncounters(session.state);
  return {session,warning:found.warning};
 }
 write(session:GameSession):SaveResult{
  if(!this.loaded)this.inspect();
  if(this.blocked)return {ok:false,error:this.lastWarning??'原始存档已保留，请明确选择新建旅程。'};
  try{
   // A failed attempt never advances revision. Replace that alternate slot's
   // pending bytes with the latest whole snapshot; the last verified slot stays intact.
   session.state.achievements=achievementProgress(session.state);
   // Drop saved per-attack markers, while preserving reward receipts.
   for(const key in session.state.receipts){
    if(/^(?:basic|count|use):(?:action|projectile):\d+$/.test(key))delete session.state.receipts[key];
   }
   const payload=encodeJourneySnapshot(session.prepareSnapshot());
   const content=JSON.stringify(payload);
   validateSnapshot(decodeJourneySnapshot(JSON.parse(content)));
   const revision=this.revision+1;
   // Reuse the validated bytes and hash without serializing the whole snapshot again.
   const text=`{"version":2,"revision":${revision},"payload":${content},"hash":"${checksum(content)}"}`;
   this.pending={text,slot:revision%2?'a':'b',revision,stateRevision:payload.revision};
   const pending=this.pending;
   this.storage.setItem(this.key(pending.slot),pending.text);
   if(this.read(pending.slot)!==pending.text)return {ok:false,error:'保存未通过写后校验；进度仍在当前会话，正在等待重试。'};
   this.revision=pending.revision;this.pending=null;
   if(session.state.revision===pending.stateRevision)session.dirty=false;
   return {ok:true};
  }catch{return {ok:false,error:'本地保存失败；进度仍在当前会话，请重试保存。'};}
 }
 /** Only call after the player's explicit New Journey action. Every original is backed up first. */
 startFresh(session:GameSession):SaveResult{
  if(!this.loaded)this.inspect();
  try{
   const snapshot=session.snapshot();validateSnapshot(snapshot);
   const originals:{slot:string;raw:string}[]=[];
   for(const slot of ['a','b']){const raw=this.read(slot);if(raw!==null)originals.push({slot,raw});}
   const now=Date.now();let batch:string|undefined;
   for(let attempt=0;attempt<BACKUP_NAME_ATTEMPTS;attempt++){
    const candidate=`backup-${now}-${++this.backupSequence}`;
    if(originals.every(o=>this.read(`${candidate}-${o.slot}`)===null)){batch=candidate;break;}
   }
   if(!batch)return {ok:false,error:'无法为旧档创建新备份，原始存档未改动。请重试。'};
   for(const o of originals){const slot=`${batch}-${o.slot}`;this.storage.setItem(this.key(slot),o.raw);if(this.read(slot)!==o.raw)return {ok:false,error:'旧档备份未通过校验，原始存档未改动。'};}
   const {blocked,pending,lastWarning}=this;
   this.blocked=false;this.pending=null;this.lastWarning=undefined;
   // Commit both slots so the preceding journey cannot return as a fallback.
   const first=this.write(session);
   if(!first.ok){this.blocked=blocked;this.pending=pending;this.lastWarning=lastWarning;return first;}
   const mirror=this.write(session);
   return mirror.ok?mirror:{ok:true,warning:'新旅程已安全保存；第二份镜像写入失败，将在下一次保存重试。旧档备份仍保留。'};
  }catch{return {ok:false,error:'无法备份旧档。请检查本地存储是否可用、空间是否充足。原始存档未改动。'};}
 }
 get recoveryRequired(){return this.blocked;}
}
