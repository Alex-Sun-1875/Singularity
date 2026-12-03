import {assetManager} from 'cc';
import {isHtmlRuntime} from '../RuntimePlatform';
import type {PlatformKeyValueStore} from '../shared/MinigamePlatform';

function requireHtmlStorage(){
 if(!isHtmlRuntime)throw new Error('HTML storage is unavailable on this runtime');
 // At the quota, browsers can still read old saves after the Cocos startup write probe fails.
 return globalThis.localStorage;
}
export const htmlStorage:PlatformKeyValueStore={
 getItem(key){return requireHtmlStorage().getItem(key);},
 setItem(key,value){requireHtmlStorage().setItem(key,value);},
 removeItem(key){requireHtmlStorage().removeItem(key);},
 keys(){
  const storage=requireHtmlStorage(),keys:string[]=[];
  for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key!==null)keys.push(key);}
  return keys;
 },
};

export async function loadHtmlWasm(path:string,imports:WebAssembly.Imports):Promise<WebAssembly.Instance>{
 const runtime=globalThis.WebAssembly;
 if(!runtime?.instantiate)throw new Error('WebAssembly is unavailable');
 const bytes=await new Promise<ArrayBuffer>((resolve,reject)=>assetManager.downloader.download(path,path,'.bin',{maxRetryCount:1},(error,data:ArrayBuffer)=>error?reject(error):resolve(data)));
 return(await runtime.instantiate(bytes,imports)).instance;
}
