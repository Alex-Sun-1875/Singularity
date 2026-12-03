import {createMinigameStorage,type MinigamePlatform,type WasmRuntime} from '../shared/MinigamePlatform';

declare const wx:unknown;
declare const WXWebAssembly:WasmRuntime|undefined;

function readWechatAPI<T>():T|undefined{
 return typeof wx==='undefined'?undefined:wx as T;
}

export const wechatPlatform:MinigamePlatform={
 readAPI:readWechatAPI,
 storage:createMinigameStorage('WeChat',readWechatAPI),
 // This game stores its journey locally and has no server session to restore.
 loginConfig:()=>({timeoutMs:12000,requireFreshCodeOnStart:true}),
 wasmRuntime:()=>typeof WXWebAssembly==='undefined'?undefined:WXWebAssembly,
};
