import {boss,event,stage,task,type CampaignStageAction} from '../../../journey/data/CampaignStageDefinition';
import {chestObjectId,clueObjectId,chestSource} from '../../../treasure/data/TreasureCatalog';
import {CHAPTER_EXPEDITIONS,expeditionClueId,expeditionChestId,expeditionEventId} from './ChapterExpeditions';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {gareth,hrag}=MAIN_STORY_BOSSES;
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
 stage('c2-front',2,'战火中的山驿','H01',80,10980,'伊妲的撤离名册少了两个名字。和她、布伦与塔克对照事故记录，决定带哪份证据上路。',[task('H01','highland-front'),event('H01','c2-front-voices')]),
 stage('c2-orders',2,'谁在接收征用令','H01',120,12350,'保全征用令上的封泥和日期，到交接路口问清谁在事故后补写了「全部离场」。',[event('H01','c2-order-seal'),event('H02','c2-order-road'),field('H11','cargo'),field('H11','yard')]),
 stage('c2-workshop',2,'熔镜工位保卫战','H03',300,16900,'击败威胁工匠通道的固定敌阵，保住撤离面。',[task('H03','highland-workers')]),
 stage('c2-stop',2,'先让工位停稳','H03',160,19400,'疏散工人，清理撤离路上的岩兽，再核验东西工位的停机状态。',[event('H03','h03-evacuate'),event('H03','c2-stop-west'),event('H03','c2-stop-east')]),
 stage('c2-heat',2,'一次可以回退的试验','H03',80,19900,'实际转开散热叶片，读取升温与回落刻线，完成可安全回退的试验。',[event('H03','m3-heat-test')]),
 stage('c2-quarry',2,'采坑中的两份证据','H04',200,26600,'先清理制动器附近的野兽，再选择护送证人或保全货签；两种救援都能推进。',[task('H04','highland-hunt'),field('H05','hoist-mark'),field('H05','hoist'),...expedition('balance')]),
 stage('c2-evidence',2,'带走证据之后','H06',200,30200,'按此前选择完成证人接应或货签核验，不要求补做互斥的另一条路线。',[{kind:'event',area:'H06',branch:'quarry'},field('H14','beacon-mark'),field('H14','beacon'),field('H13','carving'),field('H13','inscription'),field('H12','supply'),field('H12','outpost')]),
 stage('c2-post',2,'石梁前哨的抉择','H07',120,30900,'凭证人交涉、用货签切断警报后突破，或进行真实战斗。',[task('H07','highland-ridge')]),
 stage('c2-post-return',2,'前哨放行之后','H07',140,32500,'根据前哨的解决方式，完成接应、军械封存或战损处置。',[event('H07','c2-post-settle')]),
 stage('c2-command',2,'号令与旧档的差异','H07',140,43200,'在石梁前哨对照塔克签过的事故报告与旧军刻令，找出接触中止的条件。',[event('H07','c2-command-source'),field('H15','rope-mark'),field('H15','rope'),field('H16','roadpost'),field('H17','kiln-intake'),field('H17','kiln'),field('H16','road-return'),...expedition('signal')]),
 stage('c2-gareth',2,'沉港骑士·加雷斯',gareth.area,110,44150,'和伊妲商定如何召回失散船客，击败守着旧渡的加雷斯，放走撤离船并取回军令。',[event(gareth.area,'c2-harbor-orders'),boss(gareth.area,gareth.id),event(gareth.area,'c2-gareth-banner')]),
 stage('c2-oath',2,'三誓阵的回应','U1-06',240,50400,'通过机关或战斗解决三誓阵，再清理残余巡检机并核验现场。',[task('U1-06','highland-oath'),event('U1-06','c2-oath-aftermath')]),
 stage('c2-pressure',2,'深炉侧翼的退路','U1-07',220,64200,'逐段泄压停炉，清理堵住退路的怪物，再核验是否能够撤回。',[event('U1-07','u107-pressure'),field('U1-09','winch-mark'),field('U1-09','winch'),...expedition('coldlight'),event('U1-07','c2-pressure-return')]),
 stage('c2-interlock',2,'旧军令与沉钟钥','H08',450,65500,'在断岳前堡与布伦核对加雷斯军令上的联锁图，用奈洛斯留下的沉钟钥开锁。',[event('H08','c2-interlock-check')]),
 stage('c2-bridge',2,'放下矿桥','H08',300,67500,'联锁已开，接回手柄，让矿桥落到军械岸。',[event('H08','h08-lower-bridge')]),
 stage('c2-armory',2,'桥后的武备台','H09',225,68396,'过桥到武备台，取出工匠留下的装备与工艺补给。',[...expedition('bridge'),event('H09','m4-bridge-reward')]),
 stage('c2-hrag',2,'永夜初燃',hrag.area,0,72500,'十八年前，断岳连着七日不见天明。今夜，熄灭多年的第一盏灯又在狼巢亮了。和伊妲、布伦商定救援，从断岳前堡去泄洪闸，击败熄炬狼王·赫拉格，救回母女。',[event('H09','c2-hrag-brief'),boss(hrag.area,hrag.id),event(hrag.area,'c2-hrag-aftermath')]),
 stage('c2-contact',2,'雪尽时','U1-08',480,74200,'在接触台试用撤回信号。灯熄之后，带母女回断岳山驿，更正名册，交接外闸钥匙。',[event('U1-08','m4-contact'),event('U1-08','c2-contact-failsafe'),event('H01','c2-inn-return')]),
];
