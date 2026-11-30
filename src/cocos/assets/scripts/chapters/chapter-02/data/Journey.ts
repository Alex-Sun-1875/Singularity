import type {JourneyTask} from '../../../journey/data/ChapterJourney';
import {journeyText as tr} from '../../../journey/locales';
import {chapterStoryText} from '../../../journey/locales/ChapterStoryText';
import {CAMPAIGN_PHASES} from '../../../progression/data/CampaignProgression';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

export const CHAPTER_2={id:2,name:chapterStoryText('chapter2.name'),available:true,boss:MAIN_STORY_BOSSES.nailos.id,arena:MAIN_STORY_BOSSES.nailos.area,bossName:'奈洛斯',level:CAMPAIGN_PHASES[1].level,endLevel:CAMPAIGN_PHASES[1].endLevel,story:chapterStoryText('chapter2.story')} as const;

export const CHAPTER_2_TASKS:JourneyTask[]=[
 {id:'highland-front',chapter:2,area:'H01',name:'战火中的山驿',story:'在山驿了解交战方向。阿德里安的军队正在集中工匠与矿械，深城的炉光越来越亮。',goal:'observe',experience:600,gold:40,iron:5},
 {id:'highland-workers',chapter:2,area:'H03',name:'熔镜工位保卫战',story:'击败工匠院的固定敌阵，保住撤离通道。救援之后的征用令揭示了军队的另一面。',goal:'clear',experience:6280,gold:65,iron:7},
 {id:'highland-hunt',chapter:2,area:'H04',name:tr('chapter2.mine.name'),story:tr('chapter2.mine.story'),goal:'encounter',encounterId:'quarry-rescue',experience:9900,gold:85,iron:8},
 {id:'highland-ridge',chapter:2,area:'H07',name:tr('chapter2.ridge.name'),story:tr('chapter2.ridge.story'),goal:'encounter',encounterId:'ridge-post',experience:14600,gold:110,iron:8},
 {id:'highland-oath',chapter:2,area:'U1-06',name:tr('chapter2.oath.name'),story:tr('chapter2.oath.story'),goal:'encounter',encounterId:'oath-array',experience:22050,gold:150,iron:10},
];
