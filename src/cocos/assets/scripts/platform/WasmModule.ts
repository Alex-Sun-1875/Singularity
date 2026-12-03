import {isHtmlRuntime,minigamePlatform} from './RuntimePlatform';
import {loadHtmlWasm} from './html/HtmlPlatform';

type SubpackageAPI={loadSubpackage(options:{name:string;success:()=>void;fail:(error:unknown)=>void}):unknown};
export async function loadPackagedWasm(path:string,subpackage:string,imports:WebAssembly.Imports):Promise<WebAssembly.Instance>{
 if(isHtmlRuntime)return loadHtmlWasm(path,imports);
 const runtime=minigamePlatform?.wasmRuntime();
 if(!runtime?.instantiate)throw new Error('WebAssembly is unavailable');
 const host=minigamePlatform.readAPI<SubpackageAPI>();
 if(!host?.loadSubpackage)throw new Error('Minigame WASM subpackage loading is unavailable');
 await new Promise<void>((resolve,reject)=>host.loadSubpackage({name:subpackage,success:resolve,fail:reject}));
 return(await runtime.instantiate(path,imports)).instance;
}
