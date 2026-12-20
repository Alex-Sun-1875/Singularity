import {registerMessages} from '../../shared/i18n/Localization';

const zh={
 'chapter.title':'第{chapter}章 · {name}',
 'chapter1.name':'护蛋之路',
 'chapter1.story':'护送弥菈和她的包裹，从后半场酒吧赶往关外驯兽营。',
 'upcoming.name':'敬请期待',
 'upcoming.story':'新的旅程正在筹备，故事与任务将在后续版本开放。敬请期待。',
};
const en:Record<keyof typeof zh,string>={
 'chapter.title':'Chapter {chapter} · {name}',
 'chapter1.name':'The Escort',
 'chapter1.story':'Escort Mira and her parcel from the tavern to the camp beyond the pass.',
 'upcoming.name':'Coming soon',
 'upcoming.story':'A new journey is in preparation. Its story and quests will open in a future update. Stay tuned.',
};
const translate=registerMessages('chapter-story',zh,en);
export const chapterStoryText=(key:keyof typeof zh,values:Record<string,string|number>={})=>translate(key,values,'zh-CN');
