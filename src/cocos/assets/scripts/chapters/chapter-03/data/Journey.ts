import type {JourneyTask} from '../../../journey/data/ChapterJourney';
import {chapterStoryText as text} from '../../../journey/locales/ChapterStoryText';
import {CAMPAIGN_PHASES} from '../../../progression/data/CampaignProgression';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {ash}=MAIN_STORY_BOSSES;
export const CHAPTER_3={id:3,name:text('chapter3.name'),available:true,boss:ash.id,arena:ash.area,bossName:'焚潮统领',level:CAMPAIGN_PHASES[1].endLevel,endLevel:CAMPAIGN_PHASES[2].endLevel,story:text('chapter3.active')} as const;
export const CHAPTER_3_TASKS:JourneyTask[]=[
 {id:'river-wind',chapter:3,area:'B02',name:'风道上的两行脚印',story:'山驿送来的船客名单里，有个孩子被记了两次。击退北岸风道的截路人，沿泥地里的脚印找出船客的去向。',goal:'clear',experience:1200,gold:50,iron:5},
 {id:'river-roll',chapter:3,area:'B03',name:'归帆镇的空船',story:'在镇口比对两张船票。一张湿透了，另一张还沾着灯坊的新墨。',goal:'observe',experience:950,gold:45,iron:5},
 {id:'river-bells',chapter:3,area:'B07',name:'逆风的钟声',story:'清除钟基外的守兵。每次钟响，旧堂脚下就多出一盏船灯。',goal:'clear',experience:1450,gold:85,iron:7},
 {id:'river-stairs',chapter:3,area:'U2-05',name:'钟底的干阶',story:'击退封住下殿的守卫，护送记录员从干阶撤离。',goal:'clear',experience:1800,gold:90,iron:8},
 {id:'river-reeds',chapter:3,area:'B13',name:'芦苇里的回声',story:'在芦苇迷湾击退八只游荡兽，给躲在水道边的船客让出退路。',goal:'hunt',kills:8,experience:2000,gold:110,iron:9},
 {id:'river-seals',chapter:3,area:'B09',name:'被涂黑的封签',story:'清除仓院的押运队，找到被刮去名字的货签，查清是谁把活人当成了货物。',goal:'clear',experience:2200,gold:120,iron:10},
 {id:'river-home',chapter:3,area:'B03',name:'只点一次名',story:'把宝匣里的名册交还归帆镇。让船客自己应答，抹去灯影替人留下的重复签名。',goal:'observe',experience:1300,gold:135,iron:12},
];
