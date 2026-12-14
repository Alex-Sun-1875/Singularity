import {registerMessages} from '../../shared/i18n/Localization';

const zh={
 'chapter.title':'第{chapter}章 · {name}',
 'chapter1.name':'兽潮之夜',
 'chapter1.story':'磨坊断灯，河边还有人等着撤离。听弥菈和守夜人商量救援，再循钟声从地窖下到沉钟闸室。击败奈洛斯、取回闸钥后，回磨坊点灯。循着灰披营地的扣押令找到伊芙琳，听她和弥菈说出各自隐瞒的约定。最后把工匠带出地牢，和莫德兰在裂隘关做个了结。',
 'chapter2.name':'群山战火',
 'chapter2.story':'征用令把工匠推向深城，旧军令又把撤离船扣在岸边。核验征用令、停稳工位，弄清加雷斯一直在为谁守船。用他留下的军令和磨坊闸钥放下矿桥，守住赫拉格追来的最后一道闸，再决定怎样与核心交谈。',
 'chapter3.name':'沉钟回响',
 'chapter3.active':'山驿的撤离名册上有个孩子签了两次名。循空船查到沉钟禁域，击退渊潮巨兽，救出船客。赶在焚潮统领烧掉货单前夺回宝匣。',
 'chapter3.story':'第三章的故事与任务正在筹备，宠物系统计划随本章正式开放。敬请期待。',
 'upcoming.name':'敬请期待',
 'upcoming.story':'新的旅程正在筹备，故事与任务将在后续版本开放。敬请期待。',
};
const en:Record<keyof typeof zh,string>={
 'chapter.title':'Chapter {chapter} · {name}',
 'chapter1.name':'Night of the Beast Tide',
 'chapter1.story':'The mill lights are out and people on the riverbank are waiting to leave. Hear out Mira and the night watch, then follow the bell through the cellar into the Drowned Bell Chamber. Face Nailos, recover the key and return to relight the mill. A detention order leads to Evelyn and a promise she and Mira have kept hidden. Lead the workers out of the cells and face Mordran at the pass.',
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
