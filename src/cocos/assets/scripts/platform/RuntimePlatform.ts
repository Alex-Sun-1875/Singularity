import {sys} from 'cc';
import {MINIGAME} from 'cc/env';
import {tapPlatform} from './taptap/TapPlatform';
import {wechatPlatform} from './wechat/WechatPlatform';

/** Both hosts use Cocos wechatgame. Each packager writes its destination
 * before the first module executes. Host globals are accessed only after selection. */
const target=MINIGAME?(globalThis as {__SINGULARITY_MINIGAME_TARGET__?:string}).__SINGULARITY_MINIGAME_TARGET__:undefined;
export const isMinigameRuntime=MINIGAME;
export const isTapMinigame=target==='taptap';
export const isWechatMinigame=target==='wechat';
export const isHtmlRuntime=!MINIGAME&&sys.isBrowser;
export const minigamePlatform=isTapMinigame?tapPlatform:isWechatMinigame?wechatPlatform:undefined;
export const automationAdsEnabled=minigamePlatform?.automationAdsEnabled===true;
