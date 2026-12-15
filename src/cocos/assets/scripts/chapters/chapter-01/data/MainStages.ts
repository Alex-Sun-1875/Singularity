import {action,boss,event,stage,task} from '../../../journey/data/CampaignStageDefinition';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {nailos,mordran}=MAIN_STORY_BOSSES;

export const CHAPTER_1_STAGES=[
 stage('c1-traces',1,'暮色下的足迹','S02',20,160,'兽群逃离群山。核对渡口痕迹，并亲手为居民确定安全的撤离方向。',[task('S02','border-traces'),event('S02','c1-warning')]),
 stage('c1-mill',1,'夺回断轮磨坊','S07',60,560,'夺回磨坊后，危险还没有结束。救出被困者，检查地下异响与磨坊的损伤。',[task('S07','border-mill'),event('S07','c1-mill-rescue')]),
 stage('c1-herd',1,'猎场反击','S08',83,1110,'阻止先头兽群冲入道路，再处理迁徙中的现场危机。真实狩猎累计继续有效。',[task('S08','border-hunt'),event('S08','c1-herd-crossing')]),
 stage('c1-nailos',1,'沉钟石像鬼·奈洛斯',nailos.area,35,1320,'先商量怎样撤出河边居民，再从水轮地窖经暗仓进入沉钟闸室。击败奈洛斯并取回闸钥，原路返回磨坊，给运粮车点亮夜路。',[
  event('S07','c1-sluice-council'),event('S07','c1-nailos-trail'),boss(nailos.area,nailos.id),event(nailos.area,'c1-nailos-key'),event('S07','c1-mill-relight'),
 ]),
 stage('c1-camp',1,'灰披营地攻坚','S09',128,1960,'击破营地守军后核验扣押名册，追查工匠被送去了哪里。',[task('S09','border-camp'),event('S09','c1-detention-roll')]),
 stage('c1-letter',1,'原信上的近日日期','S04',53,2310,'遗物匣里不止有星片。亲自读信，核对近期求援与十八年前的阵亡记录。',[action('S04','recover','recovered'),action('S04','letter','read_letter')]),
 stage('c1-sentinel',1,'初醒的旧军','U1-03',128,3160,'从断镐石场的吊料平台下矿梯，或从断轮磨坊的水轮地窖经暗仓进入矿廊。通过警戒组后，核验遗卫留下的命令。',[task('U1-03','border-watch'),event('U1-03','c1-old-sentinel')]),
 stage('c1-table',1,'阵亡者的晚饭','U1-04',150,4160,'在长桌听取伊芙琳与弥菈各自的解释。可以追问，也可以保持独立行动。',[action('U1-04','meeting','meeting'),event('U1-04','c1-table-truth')]),
 stage('c1-cells',1,'监区的两种接近法','U1-05',105,4860,'核验监区路线，选择击败守卫或从检修侧廊拆除诱片，真正释放工匠。',[event('U1-05','c1-cell-route'),action('U1-05','release_workers','workers_released')]),
 stage('c1-exit',1,'真正离开扣押间','U1-05',150,8000,'先清理撤离通道，再核验出口锚点和安全线，最后带获释工匠离开。',[event('U1-05','c1-exit-anchor'),event('U1-05','c1-exit-test'),{kind:'exit',area:'U1-05',flag:'workers_departed'}]),
 stage('c1-captain',1,'无冕王的遗诏',mordran.area,120,8800,'无冕王临终前，把最后一道诏令刻在了麦穗纹的背面。百年来无人读过它。如今，封关者胸前正有一穗金麦。去裂隘关，击败裂隘铁侯·莫德兰。',[boss(mordran.area,mordran.id)]),
 stage('c1-gate',1,'亲手抬起横杆','S10',135,9700,'金麦背后的遗诏只有一行。「城外尚有一人，城门便不得落锁。」抬起横杆，让工匠回家，取回「未熄之誓」。',[action('S10','captain_gate','gate_raised')]),
 stage('c1-return',1,'传火人','S01-T6',135,10600,'把磨坊的火带回石桥镇，安顿工匠。回到地下长桌，问伊芙琳，谁还在等十八年前那班换岗人。',[event('S01-T6','c1-town-return'),event('U1-04','c1-renewed-oath')]),
];
