import type {LoginConfig} from './MinigameLogin';
import type {AchievementReporter,PlatformRewardedVideo} from './NativeFeatures';
import type {KeyValueStore} from '../../persistence/common/SaveStore';

export interface PlatformKeyValueStore extends KeyValueStore {removeItem(key:string):void;keys():string[];}
export type WasmRuntime={instantiate(source:ArrayBuffer|string,imports:WebAssembly.Imports):Promise<WebAssembly.WebAssemblyInstantiatedSource>};
export interface MinigamePlatform {
 readAPI<T>():T|undefined;
 readonly storage:PlatformKeyValueStore;
 loginConfig():LoginConfig;
 wasmRuntime():WasmRuntime|undefined;
 readonly automationAdsEnabled?:boolean;
 createRewardedVideo?():PlatformRewardedVideo;
 createAchievements?(login:LoginConfig,ready:()=>boolean):AchievementReporter;
 watchMenuChanges?(invalidate:()=>void):(()=>void)|undefined;
}

interface StorageAPI {
 getStorageSync(key:string):unknown;
 setStorageSync(key:string,value:string):void;
 removeStorageSync(key:string):void;
 getStorageInfoSync():{keys:string[]};
}
/** wx and tap expose the same synchronous key/value methods. Each adapter
 * binds its own API. Missing methods and write failures propagate to SaveStore. */
export function createMinigameStorage(host:string,readAPI:()=>StorageAPI|undefined):PlatformKeyValueStore {
 function requireAPI(method:keyof StorageAPI):StorageAPI{
  const api=readAPI();
  if(typeof api?.[method]!=='function')throw new Error(host+' storage API unavailable: '+method);
  return api;
 }
 return {
  getItem(key){const value=requireAPI('getStorageSync').getStorageSync(key);return typeof value==='string'&&value.length?value:null;},
  setItem(key,value){requireAPI('setStorageSync').setStorageSync(key,value);},
  removeItem(key){requireAPI('removeStorageSync').removeStorageSync(key);},
  keys(){return requireAPI('getStorageInfoSync').getStorageInfoSync().keys;},
 };
}
