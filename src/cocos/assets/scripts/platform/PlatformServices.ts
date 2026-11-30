import {game, Game} from 'cc';
import type {KeyValueStore} from '../persistence/common/SaveStore';
import {TapLogin,type TapLoginAPI} from './TapLogin';
import {TAP_AUTH_CONFIG} from './TapAuthConfig';
import {TapUpdates,type TapUpdateManager} from './TapUpdates';
import {BUILD_PROFILE} from '../shared/BuildProfile';
import {TapScreenAwake,type TapScreenAPI} from './TapScreenAwake';
import {HtmlScreenAwake} from './HtmlScreenAwake';
import type {ScreenAwake} from './ScreenAwake';
import {isTapMinigame,isHtmlRuntime,readTapAPI} from './RuntimePlatform';
import {platformStorage} from './PlatformStorage';
import {TapRewardedVideo,type TapRewardedVideoAPI} from './TapRewardedVideo';
import {TAP_AD_CONFIG} from './TapAdConfig';
import {TapAchievements,type TapAchievementAPI} from './TapAchievements';

export type MemoryWarning={level?:number};
type TapAPI=TapLoginAPI&TapScreenAPI&TapRewardedVideoAPI&TapAchievementAPI&{getUpdateManager?():TapUpdateManager;onMemoryWarning?(listener:(warning?:MemoryWarning)=>void):void;offMemoryWarning?(listener:(warning?:MemoryWarning)=>void):void};
/** Both platforms run identical rules; only persistence/lifecycle cross this boundary. */
export class PlatformServices implements KeyValueStore {
 readonly tap=readTapAPI<TapAPI>();
 readonly auth:TapLogin;
 readonly updates:TapUpdates;
 readonly achievements:TapAchievements;
 // Lazy native creation: the disabled entry never requests or loads an ad.
 readonly rewardedVideo=new TapRewardedVideo(this.tap,TAP_AD_CONFIG);
 constructor(changed:()=>void=()=>{}){
  const guestTest=isTapMinigame&&BUILD_PROFILE.name==='test'&&(globalThis as any).__SINGULARITY_GUEST_TEST__===true;
  this.auth=new TapLogin(this.tap,isTapMinigame&&!guestTest,{...TAP_AUTH_CONFIG,guestTest},()=>{
   if(this.auth.state.status==='logging-in')this.achievements.resetLogin();
   changed();
  });
  this.achievements=new TapAchievements(isTapMinigame&&!guestTest&&BUILD_PROFILE.name!=='dev'?this.tap:undefined,()=>this.auth.state.status==='platform-ready');
  this.updates=new TapUpdates(this.tap,changed);
 }
 getItem(key:string):string|null{return platformStorage.getItem(key);}
 setItem(key:string,value:string):void{platformStorage.setItem(key,value);}
 removeItem(key:string):void{platformStorage.removeItem(key);}
 keys():string[]{return platformStorage.keys();}
 lifecycle(hide:()=>void,show:()=>void):()=>void {
   // Build/runtime selection is explicit: a browser never invokes TapTap screen APIs.
   const screen:ScreenAwake=isTapMinigame?new TapScreenAwake(this.tap):isHtmlRuntime?new HtmlScreenAwake():{setForeground:()=>{},dispose:()=>{}};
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
  const tap=this.tap;if(!tap?.onMemoryWarning||!tap.offMemoryWarning)return ()=>{};
  try{tap.onMemoryWarning(listener);}catch{return ()=>{};}
  return ()=>{try{tap.offMemoryWarning(listener);}catch{/* Host teardown must remain safe. */}};
 }
}
