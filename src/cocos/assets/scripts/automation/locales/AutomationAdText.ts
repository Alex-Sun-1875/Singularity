import {registerMessages} from '../../shared/i18n/Localization';
const zh={
 title:'自动操作时长',
 description:'完整观看一次广告，任务、挂机、悬赏共用时长增加30分钟。只在实际运行时计时，暂停和后台不计时；剩余时长会保存。',
 remaining:'剩余 {time}，自动操作共用。',
 watch:'观看广告 · 解锁30分钟',startQuest:'开始任务',startBounty:'开始悬赏',startIdle:'开始挂机',cancel:'暂不开启',
 loading:'正在准备广告…',completed:'已解锁30分钟，时长已保存。',skipped:'广告未完整观看，未增加时长。',
 failed:'暂时没有可播放的广告，请稍后重试。',interrupted:'广告加载已中断，请返回后重新选择观看。',
 unconfigured:'自动操作的广告解锁暂未开放。',unsupported:'当前平台暂不支持激励视频广告。',
 read:'自动操作时长暂时无法读取，原记录已保留。请重试读取。',
 save:'时长保存尚未完成，请重试保存；无需再次观看广告。',retry:'重试保存／读取',
 expired:'任务、挂机、悬赏共用时长已用完。再次点击任一模式，可观看广告解锁30分钟。',
};
const en:Record<keyof typeof zh,string>={
 title:'Automation time',
 description:'Watch a full ad to unlock 30 shared minutes of quests, hunting and bounties. Time is used only while running; pauses and background time are excluded. Unused time is saved.',
 remaining:'{time} remaining, shared by quests, hunting and bounties.',
 watch:'Watch ad · Unlock 30 min',startQuest:'Start auto quests',startBounty:'Start bounty',startIdle:'Start hunting',cancel:'Not now',
 loading:'Preparing ad…',completed:'30 minutes unlocked and saved.',skipped:'Ad closed early. No time was added.',
 failed:'No ad is available right now. Please try again later.',interrupted:'Ad loading was interrupted. Choose to watch again after returning.',
 unconfigured:'Ad unlocks are not open yet.',unsupported:'Rewarded video is unavailable on this platform.',
 read:'Automation time could not be read. The original record is preserved. Please retry.',
 save:'Time has not finished saving. Retry saving without watching another ad.',retry:'Retry save / load',
 expired:'Automation time has run out. Tap any mode to watch an ad and unlock 30 minutes.',
};
const translate=registerMessages('automationAds',zh,en);
export const automationAdText=(key:keyof typeof zh,values:Record<string,string|number>={})=>translate(key,values,'zh-CN');
export function automationTimeLabel(seconds:number){const s=Math.max(0,Math.ceil(seconds));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
