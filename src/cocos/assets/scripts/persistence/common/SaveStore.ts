import {QUICK_TEST,QUICK_ID,locator,verification,type Locator} from '../../debug/common/QuickState';
// Creator 3.8 treats the standalone fflate .js export as CommonJS. Three ships
// the same MIT-licensed browser module in an explicitly ESM package.
import {deflateSync,inflateSync,strFromU8,strToU8} from '../../../../node_modules/three/examples/jsm/libs/fflate.module.js';
import {GameSession,validateSnapshot,type GameState} from '../../core/GameSession';
import type {WorldQuery} from '../../core/Contracts';
import {achievementProgress} from '../../achievements/common/AchievementProgress';
import {ACHIEVEMENTS} from '../../data/achievements/AchievementCatalog';
import {decodeJourneySnapshot,encodeJourneySnapshot,refreshReloadedEncounters} from './JourneySnapshot';

/** New campaign rules use their own slots; historical saves are not migrated. */
export const CAMPAIGN_SAVE_PREFIX='sword-fire.egg-road-v2';

export interface KeyValueStore {
 getItem(key:string):string|null;
 setItem(key:string,value:string):void;
 keys?():string[];
 removeItem?(key:string):void;
}
export interface SaveResult {ok:boolean;error?:string;warning?:string}
export interface LoadResult {session:GameSession|null;warning?:string}
interface Envelope {version:2;revision:number;payload:unknown;hash:string;savedAt?:number}
export const HISTORY_LIMIT=3;
export interface SaveEntry {
 id:string;time:number;current:boolean;
 detail?:{area:string;name?:string;level:number;family?:GameState['combat']['family'];hair:string;seconds:number;gold:number;status:GameState['status'];opening:boolean};
}
export interface SaveCatalog {quick:boolean;limit:number;entries:SaveEntry[];stamp:string;recovery:boolean;backedUp:boolean}
export type SaveCommand='copy'|'delete'|'load';
interface Backup {slot:string;time:number;sequence:number}
interface Original {slot:string;raw:string}
const MAX_SLOT_LENGTH=2_000_000;
const PACKED='deflate-v2';
/** Detect incomplete/corrupt storage writes; this is an integrity check, not encryption. */
export function checksum(payload:string):string {let h=2166136261;for(let i=0;i<payload.length;i++){h^=payload.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}

function outOfSpace(error:unknown):boolean{
 const e=error as {name?:string;message?:string;errMsg?:string}|null;
 return /quota|storage (?:is )?full|exceed.*(?:limit|size)|(?:limit|size).*exceed|空间不足|存储已满/i.test(
  [e?.name,e?.message,e?.errMsg,typeof error==='string'?error:''].join(' '));
}

// Only pack when space is tight. Keep the complete v2 envelope and its original hash.
// Put bytes 0..31 at U+0100..011F to avoid six-character JSON control escapes.
// Each stored character still has the original byte in its low eight bits.
function packSlot(text:string):string{
 const bytes=strToU8(text),data=strFromU8(deflateSync(bytes,{level:4}),true)
  .replace(/[\x00-\x1f]/g,c=>String.fromCharCode(256+c.charCodeAt(0)));
 const packed=JSON.stringify([PACKED,bytes.length,checksum(data),data]);
 return packed.length<text.length?packed:text;
}
function readEnvelope(raw:string):Envelope{
 if(raw.length>MAX_SLOT_LENGTH)throw new Error('size');
 const value=JSON.parse(raw);
 if(!Array.isArray(value))return value;
 const [format,length,hash,data]=value;
 if(value.length!==4||format!==PACKED||!Number.isSafeInteger(length)||length<1||length>3*MAX_SLOT_LENGTH||
    typeof data!=='string'||/[^\x20-\u011f]/.test(data)||checksum(data)!==hash)throw new Error('packed envelope');
 // One extra byte detects overflow without allowing an unbounded inflate on a damaged slot.
 const bytes=inflateSync(strToU8(data,true),{out:new Uint8Array(length+1)});
 if(bytes.length!==length)throw new Error('packed size');
 const text=strFromU8(bytes);
 if(text.length>MAX_SLOT_LENGTH)throw new Error('size');
 return JSON.parse(text);
}

// The quick header has its own checksum. It remains readable when a new
// ruleset can no longer decode the snapshot. Normal readers reject this format.
function quickHeader(raw:string):Locator{
 const end=raw.indexOf('\n'),text=raw.slice(12,end);
 if(!raw.startsWith('Q1:')||end<12||end>32768||checksum(text)!==raw.slice(3,11))throw new Error('quick header');
 const info=JSON.parse(text) as Locator;
 if(info.version!==1||!Number.isSafeInteger(info.revision)||!Number.isInteger(info.level)||typeof info.area!=='string'||
  !['WAR','BOW','FIR','THU'].includes(info.family)||!Array.isArray(info.path)||!info.path.every(id=>typeof id==='string')||
  !Array.isArray(info.completed)||!info.completed.every(id=>typeof id==='string')||!info.timers||typeof info.timers!=='object')throw new Error('quick location');
 return info;
}
function verifiedSlot(raw:string,quick=false){
 const info=quick&&QUICK_TEST?quickHeader(raw):null;
 const e=readEnvelope(info?raw.slice(raw.indexOf('\n')+1):raw);
 if(info&&info.revision!==e.revision)throw new Error('quick revision');
 const fields=e?.savedAt===undefined?'hash,payload,revision,version':'hash,payload,revision,savedAt,version';
 if(!e||e.version!==2||Object.keys(e).sort().join(',')!==fields||!Number.isSafeInteger(e.revision)||e.revision<1||typeof e.hash!=='string')throw new Error('envelope');
 const content=JSON.stringify(e.payload);
 if(content===undefined||checksum(content)!==e.hash)throw new Error('envelope');
 const snapshot=decodeJourneySnapshot(e.payload);validateSnapshot(snapshot);
 if(quick?!info||!verification(snapshot):Object.keys(snapshot.receipts).some(k=>k.startsWith('quick:')))throw new Error('journey scope');
 const time=e.savedAt??0;
 return {snapshot,revision:e.revision,time:Number.isSafeInteger(time)&&time>0&&time<=8640000000000000?time:0};
}

/** Alternating verified whole-state commits. No pointer file can invalidate both slots. */
export class SaveStore {
 private loaded=false;
 private blocked=false;
 private packed=false;
 private revision=0;
 private liveHash='';
 private pending:{text:string;slot:string;revision:number;stateRevision:number}|null=null;
 private lastWarning:string|undefined;
 constructor(private storage:KeyValueStore,private prefix=CAMPAIGN_SAVE_PREFIX,private quick=false){
  if(quick&&!QUICK_TEST)throw new Error('Unsupported journey');
 }
 private get historyLimit(){return this.quick?1:HISTORY_LIMIT;}
 location():Locator|undefined{
  if(!this.quick)return;
  let best:Locator|undefined;
  for(const slot of ['a','b']){
   try{const info=quickHeader(this.read(slot)??'');if(!best||info.revision>best.revision)best=info;}catch{/* The other slot may still have a verified location. */}
  }
  return best;
 }
 private key(slot:string){return `${this.prefix}.${slot}`;}
 private read(slot:string):string|null{
  const raw=this.storage.getItem(this.key(slot));
  if(raw!==null&&typeof raw!=='string')throw new Error('Invalid local storage response');
  return raw;
 }
 private history():Backup[]{
  if(!this.storage.keys||!this.storage.removeItem)throw new Error('Backup storage unavailable');
  const prefix=this.key(''),entries:Backup[]=[];
  for(const key of new Set(this.storage.keys())){
   if(!key.startsWith(prefix))continue;
   const slot=key.slice(prefix.length),match=/^backup-(0|[1-9]\d*)-([1-9]\d*)-[ab]$/.exec(slot);
   if(!match)continue;
   const time=Number(match[1]),sequence=Number(match[2]);
   if(Number.isSafeInteger(time)&&Number.isSafeInteger(sequence))entries.push({slot,time,sequence});
  }
  entries.sort((a,b)=>b.time-a.time||b.sequence-a.sequence);
  // Earlier releases archived both slots together. Keep the newest valid
  // revision when the retention boundary passes through such a pair.
  for(let i=1;i<Math.min(entries.length,this.historyLimit+1);i++){
   const a=entries[i-1],b=entries[i];
   if(a.time!==b.time||a.sequence!==b.sequence)continue;
   const rank=(entry:Backup)=>{
    const raw=this.read(entry.slot);
    try{return raw===null?0:verifiedSlot(raw,this.quick).revision;}catch{return 0;}
   };
   if(rank(b)>rank(a))[entries[i-1],entries[i]]=[b,a];
  }
  return entries;
 }
 private removeSlot(slot:string){
  this.storage.removeItem!(this.key(slot));
  if(this.read(slot)!==null)throw new Error('Backup removal failed');
 }
 private archive(originals:Original[],protectedSlot?:string){
  if(!originals.length)return;
  // A normal journey takes just one history slot. Never discard an unknown
  // original, or treat two different journeys as revisions of the same one.
  if(originals.length===2){
   try{
    const [a,b]=originals.map(o=>verifiedSlot(o.raw,this.quick));
    if(a.snapshot.seed===b.snapshot.seed&&a.snapshot.receipts[QUICK_ID]===b.snapshot.receipts[QUICK_ID])originals=[originals[b.revision>a.revision?1:0]];
   }catch{/* Preserve both raw originals for recovery. */}
  }
  const history=this.history(),latest=history[0];
  // A failed first commit leaves the old journey active. Reuse the verified
  // backup on retry instead of rotating another journey out of history.
  if(latest&&history.length<=this.historyLimit&&originals.every(original=>history.some(entry=>
   entry.time===latest.time&&entry.sequence===latest.sequence&&entry.slot.endsWith('-'+original.slot)&&this.read(entry.slot)===original.raw
  )))return;
  const time=Math.max(Date.now(),latest?.time??0),sequence=latest?.time===time?latest.sequence+1:1;
  if(!Number.isSafeInteger(sequence))throw new Error('Backup sequence exhausted');
  const copies=originals.map(o=>({slot:`backup-${time}-${sequence}-${o.slot}`,raw:o.raw}));
  if(copies.some(o=>this.read(o.slot)!==null))throw new Error('Backup name in use');
  // Stage and verify before retiring old history. If storage is already full,
  // only borrow space from the entries that would expire on this rotation.
  const keep=Math.max(0,this.historyLimit-copies.length-(protectedSlot?1:0));
  const expired=history.filter(entry=>entry.slot!==protectedSlot).slice(keep),displaced:Original[]=[];
  const retire=()=>{
   const {slot}=expired.pop()!,raw=this.read(slot);if(raw===null)return;
   this.removeSlot(slot);displaced.push({slot,raw});
  };
  try{
   for(const {slot,raw} of copies){
    for(;;){
     try{this.storage.setItem(this.key(slot),raw);break;}
     catch(error){if(!outOfSpace(error)||!expired.length)throw error;retire();}
    }
    if(this.read(slot)!==raw)throw new Error('Backup verification failed');
   }
   while(expired.length)retire();
  }catch(error){
   for(const {slot} of copies)if(this.read(slot)!==null)this.removeSlot(slot);
   for(const {slot,raw} of displaced)this.storage.setItem(this.key(slot),raw);
   throw error;
  }
 }
 private readLive(){
  let best:GameState|null=null,revision=0,hash='',packed=false,blocked=false;
  for(const slot of ['a','b']){
   try{
    const raw=this.read(slot);if(raw===null)continue;
    const saved=verifiedSlot(raw,this.quick);
    if(saved.revision>revision){best=saved.snapshot;revision=saved.revision;hash=checksum(raw);packed=raw.startsWith('[');}
   }catch{blocked=true;}
  }
  return {best,revision,hash,packed,blocked};
 }
 private inspect():{snapshot:GameState|null;warning?:string}{
  const {best,revision,hash,packed,blocked}=this.readLive();
  this.revision=revision;this.liveHash=hash;this.packed=packed;this.blocked=blocked;this.loaded=true;
  if(!this.quick&&!this.blocked&&this.storage.keys&&this.storage.removeItem){
   try{for(const {slot} of this.history().slice(this.historyLimit).reverse())this.removeSlot(slot);}
   catch{/* Retry on the next load. History maintenance must not block a valid journey. */}
  }
  const warning=this.blocked?'存档损坏、版本未知或无法读取：原始内容已保留，自动保存暂停。可继续最近完整进度；明确新建旅程会先备份旧档。':undefined;
  this.lastWarning=warning;return {snapshot:best,warning};
 }
 load(world:WorldQuery):LoadResult{
  const found=this.inspect();
  const session=found.snapshot?GameSession.restore(found.snapshot,world):null;
  if(session)refreshReloadedEncounters(session.state);
  return {session,warning:found.warning};
 }
 /** Other tabs can start, load or delete a journey while this title is idle. */
 titleChanged():boolean{
  const {revision,hash,blocked}=this.readLive();
  return revision!==this.revision||hash!==this.liveHash||blocked!==this.blocked;
 }
 write(session:GameSession):SaveResult{
  if(!this.loaded)this.inspect();
  if(this.blocked)return {ok:false,error:this.lastWarning??'原始存档已保留，请明确选择新建旅程。'};
  if(this.quick?!verification(session.state):Object.keys(session.state.receipts).some(k=>k.startsWith('quick:')))return {ok:false,error:'旅程与存档空间不匹配。'};
  let writing=false;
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
   const text=`{"version":2,"revision":${revision},"savedAt":${Date.now()},"payload":${content},"hash":"${checksum(content)}"}`;
   if(text.length>MAX_SLOT_LENGTH)return {ok:false,error:'存档超过读取上限，已保留上次进度。请勿关闭游戏。'};
   const location=this.quick?JSON.stringify(locator(session.state,revision)):'';
   const data=this.quick?'Q1:'+checksum(location)+':'+location+'\n'+packSlot(text):this.packed?packSlot(text):text;
   this.pending={text:data,slot:revision%2?'a':'b',revision,stateRevision:payload.revision};
   const pending=this.pending;
   writing=true;
   try{this.storage.setItem(this.key(pending.slot),pending.text);}
   catch(error){
    if(this.quick||this.packed||!outOfSpace(error))throw error;
    pending.text=packSlot(text);
    if(pending.text===text)throw error;
    this.storage.setItem(this.key(pending.slot),pending.text);
   }
   if(this.read(pending.slot)!==pending.text)return {ok:false,error:'保存未通过写后校验；进度仍在当前会话，正在等待重试。'};
   this.packed=pending.text.startsWith('[');
   this.revision=pending.revision;this.liveHash=checksum(pending.text);this.pending=null;
   if(session.state.revision===pending.stateRevision)session.dirty=false;
   return {ok:true};
  }catch(error){
   if(!writing){
    const reason=error instanceof Error&&/^[\u4e00-\u9fffA-Za-z0-9 ]{1,24}$/.test(error.message)?error.message:'进度校验失败';
    return {ok:false,error:`${reason}，请保留当前会话并重试保存。`};
   }
   return {ok:false,error:outOfSpace(error)?'本地存储空间不足，请保留游戏数据，腾出空间后重试。':'本地读写失败，请检查存储权限后重试。进度仍在当前会话。'};
  }
 }
 /** Only call after the player's explicit New Journey action. */
 startFresh(session:GameSession):SaveResult{return this.replaceJourney(session);}
 private replaceJourney(session:GameSession,protectedSlot?:string):SaveResult{
  if(!this.loaded)this.inspect();
  try{
   const snapshot=session.snapshot();validateSnapshot(snapshot);
   if(this.quick!==verification(snapshot))return {ok:false,error:'旅程与存档空间不匹配。'};
   const originals:Original[]=[];
   for(const slot of ['a','b']){const raw=this.read(slot);if(raw!==null)originals.push({slot,raw});}
   this.archive(originals,protectedSlot);
   const {blocked,pending,lastWarning}=this;
   this.blocked=false;this.pending=null;this.lastWarning=undefined;
   // Commit both slots so the preceding journey cannot return as a fallback.
   const first=this.write(session);
   if(!first.ok){this.blocked=blocked;this.pending=pending;this.lastWarning=lastWarning;return first;}
   const mirror=this.write(session);
   return mirror.ok?mirror:{ok:true,warning:'新旅程已安全保存；第二份镜像写入失败，将在下一次保存重试。旧档备份仍保留。'};
  }catch{return {ok:false,error:'无法备份旧档。请检查本地存储是否可用、空间是否充足。原始存档未改动。'};}
 }
 // This scan only runs in the title menu. Never keep decoded worlds in the UI.
 private scan(){
  const entries:SaveEntry[]=[],sources=new Map<string,Original>(),signatures:string[]=[];
  let best:ReturnType<typeof verifiedSlot>|undefined,recovery=false;
  const originals:Original[]=[];
  const describe=(source:Original,time:number,current:boolean,saved?:ReturnType<typeof verifiedSlot>)=>{
   const id=current?'current':source.slot,s=saved?.snapshot;
   sources.set(id,source);
   entries.push({id,time,current,detail:s?{area:s.area,level:s.progression.level,family:s.opening.step==='complete'?s.combat.family:s.opening.family,
    name:s.opening.name,hair:s.opening.hair,seconds:s.time,gold:s.player.gold,status:s.status,opening:s.opening.step!=='complete'}:undefined});
  };
  const read=(slot:string)=>{
   const raw=this.read(slot);
   if(raw===null)return;
   signatures.push(slot+':'+checksum(raw));
   let saved:ReturnType<typeof verifiedSlot>|undefined;
   try{saved=verifiedSlot(raw,this.quick);}catch{/* Keep damaged files visible and removable. */}
   return {source:{slot,raw},saved};
  };
  let active:Original|undefined;
  for(const slot of ['a','b']){
   const entry=read(slot);if(!entry)continue;
   originals.push(entry.source);
   if(!entry.saved)recovery=true;
   else if(!best||entry.saved.revision>best.revision){best=entry.saved;active=entry.source;}
  }
  if(originals.length)describe(active??originals[0],best?.time??0,true,best);
  for(const backup of this.history().slice(0,this.historyLimit)){
   const entry=read(backup.slot);
   if(entry)describe(entry.source,backup.time,false,entry.saved);
  }
  const latest=entries.find(entry=>!entry.current);
  const backedUp=!!(active&&latest&&latest.id.endsWith('-'+active.slot)&&sources.get(latest.id)?.raw===active.raw);
  return {catalog:{entries,stamp:signatures.join('|'),recovery,backedUp},sources,originals,best};
 }
 preview(id:string,stamp:string,world:WorldQuery){
  const {catalog,sources}=this.scan(),source=sources.get(id);
  if(stamp!==catalog.stamp||!source)throw new Error('存档已变化，请重新选择。');
  const session=GameSession.restore(verifiedSlot(source.raw,this.quick).snapshot,world);
  refreshReloadedEncounters(session.state);return session;
 }
 catalog():SaveCatalog{return {...this.scan().catalog,quick:this.quick,limit:this.historyLimit};}
 manage(command:SaveCommand,id:string,stamp:string,world:WorldQuery):SaveResult&{session?:GameSession}{
  try{
   // Re-read before acting. Another tab may have replaced or rotated the selection.
   const {catalog,sources,originals,best}=this.scan(),source=sources.get(id);
   if(stamp!==catalog.stamp||!source)return {ok:false,error:'存档已变化，请重新选择。'};
   const current=id==='current';
   if(command==='delete'){
    if(!current)this.removeSlot(source.slot);
    else{
     // Remove the fallback first. Never leave an old mirror as a new journey.
     const other=originals.find(item=>item!==source);
     if(other)this.removeSlot(other.slot);
     try{this.removeSlot(source.slot);}
     catch(error){if(other)this.storage.setItem(this.key(other.slot),other.raw);throw error;}
     this.pending=null;this.packed=false;this.inspect();
    }
    return {ok:true};
   }
   if(command==='copy'){
    if(!current||!best||catalog.recovery)return {ok:false,error:'当前存档不完整，无法备份。'};
    this.archive([source]);return {ok:true};
   }
   if(command!=='load')return {ok:false,error:'无法进行此操作。'};
   const saved=verifiedSlot(source.raw,this.quick);
   const session=GameSession.restore(saved.snapshot,world);
   refreshReloadedEncounters(session.state);
   this.inspect();
   if(current)return {ok:true,session,warning:this.lastWarning};
   // Achievements are lifetime bests. Inventory and quest state belong to this save.
   if(best){
    const progress=achievementProgress(best.snapshot);
    for(const {id:key} of ACHIEVEMENTS){
     const value=progress[key]??0;
     if(value>(session.state.achievements[key]??0))session.state.achievements[key]=value;
    }
   }
   const result=this.replaceJourney(session,source.slot);
   return result.ok?{...result,session}:result;
  }catch{return {ok:false,error:'存档操作失败，请检查存储空间或重新读取列表。'};}
 }
 get recoveryRequired(){return this.blocked;}
}
