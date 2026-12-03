import {game,Game} from 'cc';
import type {KeyValueStore} from '../persistence/common/SaveStore';
import {MinigameLogin,type MinigameLoginAPI,type LoginConfig} from './shared/MinigameLogin';
import {MinigameUpdates,type MinigameUpdateManager} from './shared/MinigameUpdates';
import {MinigameScreenAwake,type MinigameScreenAPI} from './shared/MinigameScreenAwake';
import {localOnlyAchievements,unconfiguredRewardedVideo,type AchievementReporter} from './shared/NativeFeatures';
import {HtmlScreenAwake} from './html/HtmlScreenAwake';
import type {ScreenAwake} from './shared/ScreenAwake';
import {isMinigameRuntime,isHtmlRuntime,minigamePlatform} from './RuntimePlatform';
import {platformStorage} from './PlatformStorage';

export type MemoryWarning={level?:number};
type MinigameAPI=MinigameLoginAPI&MinigameScreenAPI&{getUpdateManager?():MinigameUpdateManager;onMemoryWarning?(listener:(warning?:MemoryWarning)=>void):void;offMemoryWarning?(listener:(warning?:MemoryWarning)=>void):void};

export class PlatformServices implements KeyValueStore {
 private readonly host=minigamePlatform?.readAPI<MinigameAPI>();
 readonly auth:MinigameLogin;
 readonly updates:MinigameUpdates;
 readonly achievements:AchievementReporter;
 readonly rewardedVideo=minigamePlatform?.createRewardedVideo?.()??unconfiguredRewardedVideo();
 constructor(changed:()=>void=()=>{}){
  const config:LoginConfig=minigamePlatform?.loginConfig()??{timeoutMs:12000};
  this.auth=new MinigameLogin(this.host,isMinigameRuntime&&!config.guestTest,config,()=>{
   if(this.auth.state.status==='logging-in')this.achievements.resetLogin();
   changed();
  });
  this.achievements=minigamePlatform?.createAchievements?.(config,()=>this.auth.state.status==='platform-ready')??localOnlyAchievements;
  this.updates=new MinigameUpdates(this.host,changed);
 }
 getItem(key:string):string|null{return platformStorage.getItem(key);}
 setItem(key:string,value:string):void{platformStorage.setItem(key,value);}
 removeItem(key:string):void{platformStorage.removeItem(key);}
 keys():string[]{return platformStorage.keys();}
 lifecycle(hide:()=>void,show:()=>void):()=>void {
   const screen:ScreenAwake=isMinigameRuntime?new MinigameScreenAwake(this.host):isHtmlRuntime?new HtmlScreenAwake():{setForeground:()=>{},dispose:()=>{}};
   let listening=true;
   const onHide=()=>{if(!listening)return;this.achievements.setForeground(false);this.rewardedVideo.setForeground(false);screen.setForeground(false);hide();};
   const onShow=()=>{if(!listening)return;this.achievements.setForeground(true);this.rewardedVideo.setForeground(true);screen.setForeground(true);show();};
   game.on(Game.EVENT_HIDE,onHide);game.on(Game.EVENT_SHOW,onShow);
   screen.setForeground(true);
   return ()=>{if(!listening)return;listening=false;game.off(Game.EVENT_HIDE,onHide);game.off(Game.EVENT_SHOW,onShow);this.achievements.dispose();screen.dispose();};
 }
 /** iOS does not supply Android's numeric warning level. Keep the exact
  * listener for official unsubscription and tolerate older host libraries. */
 memoryPressure(listener:(warning?:MemoryWarning)=>void):()=>void {
  const host=this.host;if(!host?.onMemoryWarning||!host.offMemoryWarning)return ()=>{};
  try{host.onMemoryWarning(listener);}catch{return ()=>{};}
  return ()=>{try{host.offMemoryWarning(listener);}catch{/* Host teardown must remain safe. */}};
 }
}
