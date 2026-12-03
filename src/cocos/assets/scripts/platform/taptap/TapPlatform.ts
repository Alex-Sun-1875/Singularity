import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {createMinigameStorage,type MinigamePlatform,type WasmRuntime} from '../shared/MinigamePlatform';
import {TapAchievements,type TapAchievementAPI} from './TapAchievements';
import {TAP_AD_CONFIG} from './TapAdConfig';
import {TAP_AUTH_CONFIG} from './TapAuthConfig';
import {TapRewardedVideo,type TapRewardedVideoAPI} from './TapRewardedVideo';

function readTapAPI<T>():T|undefined{return (globalThis as {tap?:T}).tap;}
type MenuChanges={
 onMenuButtonBoundingClientRectWeightChange?(listener:()=>void):void;
 offMenuButtonBoundingClientRectWeightChange?(listener:()=>void):void;
};

export const tapPlatform:MinigamePlatform={
 readAPI:readTapAPI,
 storage:createMinigameStorage('TapTap',readTapAPI),
 loginConfig(){
  const guestTest=BUILD_PROFILE.name==='test'&&(globalThis as {__SINGULARITY_GUEST_TEST__?:boolean}).__SINGULARITY_GUEST_TEST__===true;
  return {...TAP_AUTH_CONFIG,guestTest};
 },
 wasmRuntime:()=>(globalThis as unknown as {WebAssembly?:WasmRuntime}).WebAssembly,
 automationAdsEnabled:BUILD_PROFILE.name==='release',
 createRewardedVideo:()=>new TapRewardedVideo(readTapAPI<TapRewardedVideoAPI>(),TAP_AD_CONFIG),
 createAchievements:(login,ready)=>new TapAchievements(login.guestTest||BUILD_PROFILE.name==='dev'?undefined:readTapAPI<TapAchievementAPI>(),ready),
 watchMenuChanges(invalidate){
  const host=readTapAPI<MenuChanges>();
  if(!host?.onMenuButtonBoundingClientRectWeightChange||!host.offMenuButtonBoundingClientRectWeightChange)return;
  try{
   host.onMenuButtonBoundingClientRectWeightChange(invalidate);
   return ()=>host.offMenuButtonBoundingClientRectWeightChange!(invalidate);
  }catch{return;}
 },
};
