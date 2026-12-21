import {registerMessages} from '../../shared/i18n/Localization';

const name='兽潮之夜',englishName='Night of the Beast Tide';
export const firstChapter={
 zh:{name,title:'第一章 · '+name},
 en:{name:englishName,title:'Chapter One · '+englishName},
};

const zh={
 'chapter.title':'第{chapter}章 · {name}',
 'chapter1.name':firstChapter.zh.name,
 'chapter1.story':'护送弥菈和她的包裹，从后半场酒吧赶往关外驯兽营。',
 'chapter2.name':'群山战火',
 'chapter2.story':'征用令把工匠推向深城，旧军令又把撤离船扣在岸边。核验征用令、停稳工位，弄清加雷斯一直在为谁守船。用他留下的军令和沉钟钥放下矿桥，守住赫拉格追来的最后一道闸，再决定怎样与核心交谈。',
 'chapter3.name':'沉钟回响',
 'chapter3.active':'山驿的撤离名册上有个孩子签了两次名。循空船查到沉钟禁域，击退渊潮巨兽，救出船客。赶在焚潮统领烧掉货单前夺回宝匣。',
 'chapter3.story':'第三章「沉钟回响」将在后续版本开放。',
 'upcoming.name':'敬请期待',
 'upcoming.story':'新的旅程正在筹备，故事与任务将在后续版本开放。敬请期待。',
};
const en:Record<keyof typeof zh,string>={
 'chapter.title':'Chapter {chapter} · {name}',
 'chapter1.name':firstChapter.en.name,
 'chapter1.story':'Escort Mira and her parcel from the tavern to the camp beyond the pass.',
 'chapter2.name':'War in the Highlands',
 'chapter2.story':'A requisition drives workers toward the Deep City while an old order keeps the evacuation boats ashore. Verify the order, stop the workshop and learn whom Gareth was keeping the boats for. His order and the mill key will lower the bridge. Hold the final sluice against Hrag and decide how to speak with the core.',
 'chapter3.name':'Echoes of the Sunken Bell',
 'chapter3.active':'A child has signed the evacuation roll twice. Follow the empty ship to the Sunken Bell Sanctuary. Defeat the Abyssal Tidebeast, rescue the passengers and reclaim the manifest before the Ash Tide Commander burns it.',
 'chapter3.story':'Chapter 3\'s story and quests are in preparation. The pet system is planned to open with this chapter\'s release. Stay tuned.',
 'upcoming.name':'Coming soon',
 'upcoming.story':'A new journey is in preparation. Its story and quests will open in a future update. Stay tuned.',
};
const translate=registerMessages('chapter-story',zh,en);
export const chapterStoryText=(key:keyof typeof zh,values:Record<string,string|number>={})=>translate(key,values,'zh-CN');
