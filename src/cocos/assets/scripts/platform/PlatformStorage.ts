import {BUILD_PROFILE} from '../shared/BuildProfile';
import {isMinigameRuntime,minigamePlatform} from './RuntimePlatform';
import {htmlStorage} from './html/HtmlPlatform';
import {createMinigameStorage,type PlatformKeyValueStore} from './shared/MinigamePlatform';
export type {PlatformKeyValueStore} from './shared/MinigamePlatform';

const storage=isMinigameRuntime
 ?minigamePlatform?.storage??createMinigameStorage('Unconfigured minigame',()=>undefined)
 :htmlStorage;
function scoped(prefix:string,readOnly=false):PlatformKeyValueStore {
 const allowed=(key:string)=>!!prefix||!/^singularity\.(dev|test)\./.test(key);
 const writable=(key:string)=>{if(readOnly||!allowed(key))throw new Error('Protected storage scope');};
 return {
  getItem:key=>allowed(key)?storage.getItem(prefix+key):null,
  setItem(key,value){writable(key);storage.setItem(prefix+key,value);},
  removeItem(key){writable(key);storage.removeItem(prefix+key);},
  keys:()=>storage.keys().filter(key=>key.startsWith(prefix)&&allowed(key)).map(key=>key.slice(prefix.length)),
 };
}
export const platformStorage=scoped(BUILD_PROFILE.storagePrefix);
export function testStorage(scope:'quick'|'legacy'){
 if(BUILD_PROFILE.name!=='test'||!BUILD_PROFILE.quickVerification)throw new Error('Test storage unavailable');
 return scope==='legacy'?scoped('',true):scoped('singularity.test.quick.');
}
