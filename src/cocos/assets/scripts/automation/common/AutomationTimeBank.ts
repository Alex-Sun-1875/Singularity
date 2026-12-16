import {AUTOMATION_VIDEO_SECONDS} from '../../data/automation/AutomationPolicy';
export {AUTOMATION_VIDEO_SECONDS};
import type {KeyValueStore} from '../../persistence/common/SaveStore';

export const AUTOMATION_TIME_KEY='sword-fire.automation-time.v1';
const REWARD_MS=AUTOMATION_VIDEO_SECONDS*1000,RESERVE_MS=15000;
interface TimeRecord {version:1;grants:number;remainingMs:number}
type SaveFailure='read'|'save'|'';
const valid=(v:any):v is TimeRecord=>!!v&&Object.keys(v).sort().join(',')==='grants,remainingMs,version'&&v.version===1&&Number.isSafeInteger(v.grants)&&v.grants>=0&&Number.isSafeInteger(v.grants*REWARD_MS)&&Number.isSafeInteger(v.remainingMs)&&v.remainingMs>=0&&v.remainingMs<=v.grants*REWARD_MS;

/** Shared by quest automation and idle hunting, independent of journey resets.
 * Use PlatformServices so every read/write inherits the build profile namespace.
 * Reserve time before running; a crash can lose at most 15s but cannot restore
 * already spent time. Normal pauses put the unused reservation back immediately.
 */
export class AutomationTimeBank {
 private record:TimeRecord={version:1,grants:0,remainingMs:0};
 private reservedMs=0;
 private fractionMs=0;
 private pending:{record:TimeRecord;reservedMs:number}|undefined;
 failure:SaveFailure='';
 constructor(private readonly storage:KeyValueStore){this.load();}
 private load(){
  try{
   const raw=this.storage.getItem(AUTOMATION_TIME_KEY),value=raw===null?{version:1,grants:0,remainingMs:0}:JSON.parse(raw);
   if(!valid(value))throw new Error('invalid automation time');
   this.record=value;this.failure='';
  }catch{this.failure='read';}
 }
 get remainingMs(){return this.record.remainingMs+this.reservedMs;}
 get remainingSeconds(){return this.remainingMs/1000;}
 get nextGrant(){return this.record.grants+1;}
 get savePending(){return !!this.pending;}
 get ready(){return !this.failure&&!this.pending;}
 private commit(record:TimeRecord,reservedMs:number){
  this.pending={record,reservedMs};return this.retry();
 }
 /** Retries the same bytes and grant ordinal, never an additional reward. */
 retry():boolean{
  if(this.failure==='read'){this.load();return this.ready;}
  const pending=this.pending;if(!pending)return this.ready;
  try{
   const raw=JSON.stringify(pending.record);
   this.storage.setItem(AUTOMATION_TIME_KEY,raw);
   if(this.storage.getItem(AUTOMATION_TIME_KEY)!==raw)throw new Error('write verification');
   this.record=pending.record;this.reservedMs=pending.reservedMs;this.pending=undefined;this.failure='';return true;
  }catch{this.failure='save';return false;}
 }
 /** Caller captures nextGrant before showing the real ad and calls only for
  * completed videos. Repeated callbacks cannot reuse that ordinal.
  */
 grantCompletedVideo(expectedGrant:number):boolean{
  if(!this.ready||expectedGrant!==this.nextGrant||!Number.isSafeInteger(expectedGrant*REWARD_MS)||!this.flush())return false;
  return this.commit({version:1,grants:expectedGrant,remainingMs:this.record.remainingMs+REWARD_MS},0);
 }
 /** Call only for foreground, unpaused quest/idle execution, using real frame
  * seconds rather than the simulation's 0.1-second clamp. */
 consume(seconds:number):boolean{
  if(!this.ready)return false;
  if(!Number.isFinite(seconds)||seconds<0)return false;
  const elapsedMs=seconds*1000+this.fractionMs;if(!Number.isFinite(elapsedMs))return false;
  let ms=Math.floor(elapsedMs);this.fractionMs=elapsedMs-ms;
  while(ms>0){
   if(!this.reservedMs){
    const reserve=Math.min(RESERVE_MS,this.record.remainingMs);
    if(!reserve)return false;
    if(!this.commit({...this.record,remainingMs:this.record.remainingMs-reserve},reserve))return false;
   }
   const spent=Math.min(ms,this.reservedMs);this.reservedMs-=spent;ms-=spent;
  }
  return this.remainingMs>0;
 }
 flush():boolean{
  if(!this.ready)return false;
  return !this.reservedMs||this.commit({...this.record,remainingMs:this.remainingMs},0);
 }
}
