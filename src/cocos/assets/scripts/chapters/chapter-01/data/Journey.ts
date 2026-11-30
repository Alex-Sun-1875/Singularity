import type {JourneyTask} from '../../../journey/data/ChapterJourney';
import {journeyText as tr} from '../../../journey/locales';
import {chapterStoryText} from '../../../journey/locales/ChapterStoryText';
import {CAMPAIGN_PHASES} from '../../../progression/data/CampaignProgression';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

export const CHAPTER_1={id:1,name:chapterStoryText('chapter1.name'),available:true,boss:MAIN_STORY_BOSSES.mordran.id,arena:MAIN_STORY_BOSSES.mordran.area,bossName:'莫德兰',level:CAMPAIGN_PHASES[0].level,endLevel:CAMPAIGN_PHASES[0].endLevel,story:chapterStoryText('chapter1.story')} as const;

export const CHAPTER_1_TASKS:JourneyTask[]=[
 {id:'border-traces',chapter:1,area:'S02',name:'暮色下的足迹',story:'兽群正朝石桥镇迁徙。观察渡口留下的爪痕与带有冠、龙纹样的古代矛尖，确认来自山林的共同威胁。',goal:'observe',experience:400,gold:20,iron:5},
 {id:'border-mill',chapter:1,area:'S07',name:'夺回断轮磨坊',story:'清除磨坊的固定守军，恢复居民可以使用的外围据点。地下传来的脚步声不属于这支驻军。',goal:'clear',experience:1000,gold:40,iron:7},
 {id:'border-hunt',chapter:1,area:'S08',name:'猎场反击',story:'击败此地6只游荡怪，压住向镇外道路涌来的兽群。之前已经完成的真实狩猎同样计入。',goal:'hunt',kills:6,experience:1200,gold:45,iron:7},
 {id:'border-camp',chapter:1,area:'S09',name:'灰披营地攻坚',story:'击败营地固定守军，夺下前往裂隘关的接近面。无需替军队运送物资换取参战资格。',goal:'clear',experience:1500,gold:55,iron:8},
 {id:'border-watch',chapter:1,area:'U1-03',name:'初醒的旧军',story:tr('chapter1.watch.story'),goal:'clear',experience:1900,gold:65,iron:8},
];
