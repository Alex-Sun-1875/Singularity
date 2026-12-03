import type {AchievementId} from '../../achievements/data/AchievementCatalog';

interface AchievementListener {
 onAchievementSuccess(code:number,result:{achievementId:string}):void;
 onAchievementFailure(id:string,code:number,message:string):void;
}

interface AchievementManager {
 registerListener(listener:AchievementListener):void;
 unregisterListener(listener:AchievementListener):void;
 unlockAchievement(options:{achievementId:string}):void;
}

export interface TapAchievementAPI {
 createAchievementManager?(options:{toastEnable:boolean}):AchievementManager;
}

/** Retry ordinary unlocks from committed game progress. The native operation is idempotent. */
export class TapAchievements {
 private manager:AchievementManager|undefined;
 private readonly pending=new Set<string>();
 private readonly requested=new Set<string>();
 private readonly confirmed=new Set<string>();
 private foreground=true;
 private disposed=false;
 private nextAttempt=0;
 private retryDelay=15_000;
 private readonly listener:AchievementListener={
  onAchievementSuccess:(_code,result)=>{
   const id=result?.achievementId;
   if(this.disposed||!this.canReport()||!this.requested.delete(id))return;
   this.confirmed.add(id);
   this.pending.delete(id);
  },
  onAchievementFailure:id=>{this.requested.delete(id);},
 };

 constructor(private readonly api:TapAchievementAPI|undefined,private readonly canReport:()=>boolean){}

 queue(ids:readonly AchievementId[]):void {
  if(this.disposed||!this.api?.createAchievementManager)return;
  for(const id of ids){
   if(this.confirmed.has(id)||this.pending.has(id))continue;
   this.pending.add(id);
   this.nextAttempt=0;
   this.retryDelay=15_000;
  }
 }

 setForeground(foreground:boolean):void {
  this.foreground=foreground;
  if(foreground)this.nextAttempt=0;
 }

 /** Login has to establish a new host session. Prior acknowledgments are session-local. */
 resetLogin():void {
  for(const id of this.confirmed)this.pending.add(id);
  this.confirmed.clear();
  this.requested.clear();
  this.nextAttempt=0;
  this.retryDelay=15_000;
 }

 update():void {
  if(this.disposed||!this.foreground||!this.pending.size||!this.canReport())return;
  const now=Date.now();
  if(now<this.nextAttempt)return;
  this.nextAttempt=now+this.retryDelay;
  this.retryDelay=Math.min(300_000,this.retryDelay*2);
  const manager=this.getManager();
  if(!manager)return;
  for(const id of this.pending){
   this.requested.add(id);
   try{manager.unlockAchievement({achievementId:id});}
   catch{this.requested.delete(id);}
  }
 }

 private getManager():AchievementManager|undefined {
  if(this.manager)return this.manager;
  try{
   // Feature detection keeps legacy host libraries working.
   const manager=this.api?.createAchievementManager?.({toastEnable:false});
   if(!manager?.registerListener||!manager.unregisterListener||!manager.unlockAchievement)return;
   manager.registerListener(this.listener);
   this.manager=manager;
   return manager;
  }catch{return;}
 }

 dispose():void {
  this.disposed=true;
  try{this.manager?.unregisterListener(this.listener);}
  catch{/* Host teardown cannot interrupt local saves. */}
  this.manager=undefined;
  this.pending.clear();
  this.requested.clear();
  this.confirmed.clear();
 }
}
