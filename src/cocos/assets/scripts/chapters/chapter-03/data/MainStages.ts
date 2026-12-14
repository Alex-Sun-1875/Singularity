import {stage,task,event,boss} from '../../../journey/data/CampaignStageDefinition';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {ash,sails}=MAIN_STORY_BOSSES;

// Older saves received the entire node budget for the mirror event alone.
export const MIRROR_SOURCE='campaign:u207-stop-mirrors';
export const MIRROR_LEGACY_XP=9450;
// Cumulative milestones start at the previous cap. A returning Lv20 player
// can follow the entire route without needing rewards already spent at cap.
export const CHAPTER_3_STAGES=[
 stage('c3-wind',3,'风道上的两行脚印','B02',280,69700,'从山南古道进入北岸风道。击退截路人，查找撤离船上被重复登记的孩子。',[task('B02','river-wind')]),
 stage('c3-roll',3,'归帆镇的空船','B03',350,74600,'到归帆镇验票，再去余烬灯坊遮住反光壶。看看水面上的第二艘船还在不在。',[task('B03','river-roll'),event('B04','b04-mirror-test')]),
 stage('c3-bells',3,'逆风的钟声','B07',500,84200,'扫清钟基的守兵，进沉钟旧堂核对退出协议，找出让旧录音停下来的办法。',[task('B07','river-bells'),event('B08','b08-oath-reading')]),
 stage('c3-descent',3,'钟底的干阶','U2-05',450,93500,'从旧堂下到沉钟下殿，清出通路，读完钟纹下的档案。',[task('U2-05','river-stairs'),event('U2-05','u205-skill-archive')]),
 stage('c3-gate',3,'被水淹过的名字','U2-03',480,102000,'在守库人旧居找回养护簿，前往镇闸广场。可以迎战镇守，也可以直接从内侧泄压。',[event('U2-04','u204-recipe'),event('U2-03','u203-pressure')]),
 stage('c3-archive',3,'凿痕的先后','U2-06',640,116000,'用正光和侧光核对原刻，再比对现代拓本。查清谁在旧誓上添了征用条款。',[event('U2-06','u206-angle-one'),event('U2-06','u206-angle-two'),event('U2-06','m5-archive')]),
 stage('c3-mirrors',3,'渊潮巨兽',sails.area,550,126000,'从侧廊停机或击退守秘者后关闭镜阵，取回原图。返回沉钟禁域，在东北水道击败渊潮巨兽，解开船客的引航索。',[event('U2-07','u207-stop-mirrors'),boss(sails.area,sails.id)]),
 stage('c3-reeds',3,'芦苇里的回声','B13',630,140000,'沿引航索清出芦苇迷湾的撤离路，到沉船墓场复秤。影船没有吃水，真实的船客还在岸上。',[task('B13','river-reeds'),event('B14','q6-weigh')]),
 stage('c3-seals',3,'被涂黑的封签','B09',710,154500,'夺回黑签仓院，核对装载副页和退款原件。封签上的火漆来自怒潮码头。',[task('B09','river-seals'),event('B09','q6-settle')]),
 stage('c3-crane',3,'吊臂下的桥','B11',720,172480,'清理吊臂台的守兵，锁定吊臂，放下通往码头的接近桥。',[event('B11','b11-open-arm')]),
 stage('c3-ash',3,'焚潮统领',ash.area,0,181500,'统领想把最后的原件一并烧掉。击败统领和随从，核验宝匣，再决定保存哪一种印记。',[boss(ash.area,ash.id),event(ash.area,'m6-verify-cargo')]),
 stage('c3-return',3,'只点一次名','B03',320,184150,'回到归帆镇交还名册，让每个船客亲口报出自己的名字。',[task('B03','river-home')]),
];
