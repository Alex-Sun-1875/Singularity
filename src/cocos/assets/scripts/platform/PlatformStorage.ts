import {BUILD_PROFILE} from '../shared/BuildProfile';
import {isMinigameRuntime,minigamePlatform} from './RuntimePlatform';
import {htmlStorage} from './html/HtmlPlatform';
import {createMinigameStorage,type PlatformKeyValueStore} from './shared/MinigamePlatform';
export type {PlatformKeyValueStore} from './shared/MinigamePlatform';

const storage=isMinigameRuntime
 ?minigamePlatform?.storage??createMinigameStorage('Unconfigured minigame',()=>undefined)
 :htmlStorage;
/** One namespace for journey saves, preferences, charts and diagnostics alike.
 * A missing host API must fail visibly to SaveStore instead of changing stores. */
export const platformStorage:PlatformKeyValueStore={
 getItem(key){return storage.getItem(BUILD_PROFILE.storagePrefix+key);},
 setItem(key,value){storage.setItem(BUILD_PROFILE.storagePrefix+key,value);},
 removeItem(key){storage.removeItem(BUILD_PROFILE.storagePrefix+key);},
 keys(){const prefix=BUILD_PROFILE.storagePrefix,keys=storage.keys();return prefix?keys.filter(key=>key.startsWith(prefix)).map(key=>key.slice(prefix.length)):keys.filter(key=>!key.startsWith('singularity.dev.'));},
};
