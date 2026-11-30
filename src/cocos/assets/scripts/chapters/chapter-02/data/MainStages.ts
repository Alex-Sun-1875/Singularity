import {boss,event,stage,task,type CampaignStageAction} from '../../../journey/data/CampaignStageDefinition';
import {chestObjectId,clueObjectId,chestSource} from '../../../treasure/data/TreasureCatalog';
import {CHAPTER_EXPEDITIONS,expeditionClueId,expeditionChestId,expeditionEventId} from './ChapterExpeditions';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {gareth,nailos}=MAIN_STORY_BOSSES;
const field=(area:string,id:string):CampaignStageAction=>({...event(area,'c2-field-'+id),field:true});
function expedition(id:string):CampaignStageAction[]{
 const spec=CHAPTER_EXPEDITIONS.find(expedition=>expedition.id===id)!;
 const scene=(area:string,step:string)=>event(area,expeditionEventId(id,step));
 const steps:CampaignStageAction[]=[scene(spec.clues[0].area,'brief')];
 for(const [i,{area}] of spec.clues.entries()){
  if(i>0)steps.push(scene(area,'control-'+(i-1)),scene(area,'clear-'+(i-1)));
  const clue=expeditionClueId(id,i);
  steps.push({kind:'treasure',area,objectId:clueObjectId(clue),treasureReceipt:'treasure:clue:'+clue,treasureKind:'clue'});
 }
 const chest=expeditionChestId(id);
 steps.push({kind:'treasure',area:spec.clues[2].area,objectId:chestObjectId(chest),treasureReceipt:chestSource(chest)+':opened',treasureKind:'chest'});
 return steps.map(step=>({...step,expedition:true}));
}

export const CHAPTER_2_STAGES=[
 stage('c2-front',2,'战火中的山驿','H01',80,10980,'听取工匠、守军和居民的不同处境，确定工位与撤离方向。',[task('H01','highland-front'),event('H01','c2-front-voices')]),
 stage('c2-orders',2,'谁在接收征用令','H01',120,12350,'核验征用令印记，沿道路追查命令的接收者，而非只凭一张公文判断。',[event('H01','c2-order-seal'),event('H02','c2-order-road'),field('H11','cargo'),field('H11','yard')]),
 stage('c2-workshop',2,'熔镜工位保卫战','H03',300,16900,'击败威胁工匠通道的固定敌阵，保住撤离面。',[task('H03','highland-workers')]),
 stage('c2-stop',2,'先让工位停稳','H03',160,19400,'疏散工人，清理撤离路上的岩兽，再核验东西工位的停机状态。',[event('H03','h03-evacuate'),event('H03','c2-stop-west'),event('H03','c2-stop-east')]),
 stage('c2-heat',2,'一次可以回退的试验','H03',80,19900,'实际转开散热叶片，读取升温与回落刻线，完成可安全回退的试验。',[event('H03','m3-heat-test')]),
 stage('c2-quarry',2,'采坑中的两份证据','H04',200,26600,'先清理制动器附近的野兽，再选择护送证人或保全货签；两种救援都能推进。',[task('H04','highland-hunt'),field('H05','hoist-mark'),field('H05','hoist'),...expedition('balance')]),
 stage('c2-evidence',2,'带走证据之后','H06',200,30200,'按此前选择完成证人接应或货签核验，不要求补做互斥的另一条路线。',[{kind:'event',area:'H06',branch:'quarry'},field('H14','beacon-mark'),field('H14','beacon'),field('H13','carving'),field('H13','inscription'),field('H12','supply'),field('H12','outpost')]),
 stage('c2-post',2,'石梁前哨的抉择','H07',120,30900,'凭证人交涉、用货签切断警报后突破，或进行真实战斗。',[task('H07','highland-ridge')]),
 stage('c2-post-return',2,'前哨放行之后','H07',140,32500,'根据前哨的解决方式，完成接应、军械封存或战损处置。',[event('H07','c2-post-settle')]),
 stage('c2-command',2,'号令与旧档的差异','H07',140,43200,'把现代号令与旧档对照，核验供能线索和命令来源。',[event('H07','c2-command-source'),field('H15','rope-mark'),field('H15','rope'),field('H16','roadpost'),field('H17','kiln-intake'),field('H17','kiln'),field('H16','road-return'),...expedition('signal')]),
 stage('c2-gareth',2,'沉港骑士·加雷斯',gareth.area,110,44150,'循旧军的封航令到沉渡旧栈桥，击败加雷斯，放走工匠的撤离船。',[event(gareth.area,'c2-harbor-orders'),boss(gareth.area,gareth.id),event(gareth.area,'c2-gareth-banner')]),
 stage('c2-oath',2,'三誓阵的回应','U1-06',240,50400,'通过机关或战斗解决三誓阵，再清理残余巡检机并核验现场。',[task('U1-06','highland-oath'),event('U1-06','c2-oath-aftermath')]),
 stage('c2-pressure',2,'深炉侧翼的退路','U1-07',220,64200,'逐段泄压停炉，清理堵住退路的怪物，再核验是否能够撤回。',[event('U1-07','u107-pressure'),field('U1-09','winch-mark'),field('U1-09','winch'),...expedition('coldlight'),event('U1-07','c2-pressure-return')]),
 stage('c2-nailos',2,'沉钟石像鬼·奈洛斯',nailos.area,450,67500,'沿前堡检修路进入沉钟泄洪闸。击败奈洛斯，取回控制矿桥的联锁闸钥。',[boss(nailos.area,nailos.id),event(nailos.area,'c2-nailos-key')]),
 stage('c2-bridge',2,'解除联锁，放下矿桥','H08',300,69500,'用沉钟闸钥解除联锁，接回手柄，让矿桥落到军械岸。',[event('H08','h08-lower-bridge')]),
 stage('c2-armory',2,'桥后的武备台','H09',225,71000,'沿用武备台原有的装备与工艺来源，不重复领取。',[...expedition('bridge'),event('H09','m4-bridge-reward')]),
 stage('c2-contact',2,'第一次可中止的接触','U1-08',480,74200,'建立接触并主动验证断开措施，再回山驿交代结果；拒绝核心请求仍能完成本章。',[event('U1-08','m4-contact'),event('U1-08','c2-contact-failsafe'),event('H01','c2-inn-return')]),
];
