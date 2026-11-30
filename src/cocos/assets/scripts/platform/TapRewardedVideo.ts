/** Official contract: https://developer.taptap.cn/minigameapidoc/dev/api/ad/RewardedVideoAd/ */
export interface RewardedVideoAd {
 load():Promise<void>;
 show():Promise<void>;
 onClose(listener:(result?:{isEnded?:boolean})=>void):void;
 offClose(listener:(result?:{isEnded?:boolean})=>void):void;
 onError(listener:(error:unknown)=>void):void;
 offError(listener:(error:unknown)=>void):void;
 destroy():void;
}
export interface TapRewardedVideoAPI {createRewardedVideoAd?(options:{adUnitId:string}):RewardedVideoAd}
export type RewardedVideoResult='completed'|'skipped'|'failed'|'interrupted'|'unconfigured'|'unsupported'|'busy'|'disposed';
interface Watch {
 phase:'loading'|'showing';
 finish:(result:RewardedVideoResult)=>void;
}

/** One native singleton, one request at a time. HTML supplies no TapTap API.
 * A show/load Promise never awards anything: only onClose({isEnded:true}) does.
 */
export class TapRewardedVideo {
 private ad:RewardedVideoAd|undefined;
 private watching:Watch|undefined;
 private foreground=true;
 private disposed=false;
 constructor(private readonly api:TapRewardedVideoAPI|undefined,private readonly config:{adUnitId:string;loadTimeoutMs:number}){}
 get availability():'available'|'unconfigured'|'unsupported'|'disposed'{
  if(this.disposed)return 'disposed';
  if(!this.config.adUnitId.trim())return 'unconfigured';
  return typeof this.api?.createRewardedVideoAd==='function'?'available':'unsupported';
 }
 get busy(){return !!this.watching;}
 setForeground(foreground:boolean){
  this.foreground=foreground;
  // The native ad itself may background the game after show(). Do not discard
  // a valid close result then. A backgrounded load must never launch a late ad.
  if(!foreground&&this.watching?.phase==='loading')this.watching.finish('interrupted');
 }
 show():Promise<RewardedVideoResult>{
  const availability=this.availability;
  if(availability!=='available')return Promise.resolve(availability);
  if(this.watching)return Promise.resolve('busy');
  if(!this.foreground)return Promise.resolve('interrupted');
  let ad:RewardedVideoAd;
  try{
   ad=this.ad??(this.ad=this.api!.createRewardedVideoAd!({adUnitId:this.config.adUnitId.trim()}));
   if(!ad||(['load','show','onClose','offClose','onError','offError','destroy'] as const).some(key=>typeof ad[key]!=='function'))return Promise.resolve('unsupported');
  }catch{return Promise.resolve('failed');}
  return new Promise(resolve=>{
   let timer:ReturnType<typeof setTimeout>|undefined;
   const close=(result?:{isEnded?:boolean})=>{if(watch.phase==='showing')watch.finish(result?.isEnded===true?'completed':'skipped');};
   const error=()=>watch.finish('failed');
   const watch:Watch={phase:'loading',finish:result=>{
    if(this.watching!==watch)return;
    this.watching=undefined;
    if(timer!==undefined)clearTimeout(timer);
    try{ad.offClose(close);}catch{/* Native teardown may already have occurred. */}
    try{ad.offError(error);}catch{/* Keep the exact listener identities. */}
    resolve(result);
   }};
   this.watching=watch;
   try{
    ad.onClose(close);ad.onError(error);
    const timeout=Number.isFinite(this.config.loadTimeoutMs)?Math.max(1,this.config.loadTimeoutMs):15000;
    timer=setTimeout(()=>watch.finish('failed'),timeout);
    void Promise.resolve().then(()=>{
     if(this.watching===watch)return ad.load();
    }).then(()=>{
     if(this.watching!==watch)return;
     if(!this.foreground){watch.finish('interrupted');return;}
     clearTimeout(timer);timer=undefined;
     watch.phase='showing';
     return ad.show();
    }).catch(()=>watch.finish('failed'));
   }catch{watch.finish('failed');}
  });
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;this.watching?.finish('disposed');
  try{this.ad?.destroy();}catch{/* Native host may already be gone. */}
  this.ad=undefined;
 }
}
