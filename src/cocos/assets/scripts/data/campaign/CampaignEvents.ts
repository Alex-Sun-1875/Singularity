import {H03_EQUIPMENT_OPTIONS} from '../equipment/Equipment';
import {CAMPAIGN_LEVEL_LIST} from './Campaign';
import {campaignText} from '../../campaign/locales';
import {GROWING_QUESTS} from '../equipment/GrowingEquipment';
import {CHAPTER_TWO_ACTIONS,chapterTwoEventId,type ChapterTwoActionId} from '../chapters/chapter-02/ChapterTwoEncounters';
import {encounterText} from '../../chapters/chapter-02/locales/ChapterTwoEncounterText';
import {CHAPTER_TWO_SIDE_QUEST_EVENTS} from '../chapters/chapter-02/ChapterTwoSideQuests';
import {EARLY_MAIN_EVENTS,EARLY_EXPLORATION_EVENTS} from './EarlyChapterContent';
import {HIGHLAND_MAIN_BOSS_EVENTS,HRAG_LAMP,HRAG_CHAIN,HRAG_SLUICE_SAFE,INTERLOCK_CONFIRMED,NAILOS_KEY} from '../chapters/chapter-02/MainBossStory';
/** Physical actions and their persistent outcomes. Walking into a region never pays a quest. */
export interface CampaignChoiceDef {id:string;label:string;text:string;sets:string[];retry?:boolean}
export interface CampaignEventDef {
 id:string;area:string;label:string;description:string;requires?:string[];requiresAny?:string[];
 descriptionFor?:(flags:Readonly<Record<string,boolean>>)=>string|undefined;
 at?:{x:number;z:number};actor?:string;actorModel?:string;
 clearEncounter?:boolean;sets?:string[];gold?:number;iron?:number;runes?:number;cores?:number;
 items?:string[];requiredLevel?:number;experienceEvent?:string;experience?:number;
 choices?:CampaignChoiceDef[];peacefulResolution?:boolean;choiceItems?:string[];optional?:boolean;
 confirmLabel?:string;completionText?:string;prerequisiteHints?:Record<string,string>;
 /** Short actionable reminder for the compact quest HUD; full prose stays in the journal. */
 objectiveHint?:string;
 chapterTwoAction?:ChapterTwoActionId;
 /** Exact, content-owned proof requirements for reversible early-chapter actions. */
 requiresReceipts?:Record<string,string|number|boolean>;defeatIds?:string[];
}
const event=(id:string,area:string,label:string,description:string,extra:Omit<CampaignEventDef,'id'|'area'|'label'|'description'>={}):CampaignEventDef=>({id,area,label,description,...extra});
const cargoDescription='击败码头的固定守军后，在同一平台逐一校光、复秤、核对封签，最后打开宝匣。技能外观的两种保存方案互斥且价值相同。';
export const CAMPAIGN_EVENT_LIST:CampaignEventDef[]=[
 ...HIGHLAND_MAIN_BOSS_EVENTS,
 event('h14-cancel-hunt','H14','缴销猎契，撤下督猎封锁','读过被转卖的猎径副图后，将同一份猎契交到岩林登记台，明确沿线藏身处不属于可出售的追猎目标。',{requires:['s14-huntroute'],peacefulResolution:true,sets:['h14_hunt_cancelled'],confirmLabel:campaignText('event.cancelHunt'),completionText:campaignText('event.huntComplete'),prerequisiteHints:{'s14-huntroute':campaignText('event.huntPrerequisite')}}),
 event('b14-return-contract','B14','核对返还凭据，解除打捞封锁','核对归帆镇鉴定过的绳结货号，再将合法返还凭据交给封锁者；同一首领事件不因和平处理少领固定装备。',{requires:['campaign-clue-B03'],peacefulResolution:true,sets:['b14_salvage_released']}),
 event('h03-evacuate','H03','疏散工位，插入固定卡销','先让工匠离开镜架的转动面，再从地面的控制台插入固定卡销；不用指定同伴或消耗材料。',{sets:['h03_workers_safe'],peacefulResolution:true}),
 event('m3-heat-test','H03','转开散热叶片，完成回退试验','在停稳的镜架旁实际转动散热叶片，读取升温与回落的两组刻线。试验可以安全中止；完成后从工匠整理的现有武备中自选一件，其余款式可在高地战利品中寻找。',{requires:['h03_workers_safe',NAILOS_KEY],sets:['m3_heat_test'],gold:180,iron:10,runes:8,choiceItems:[...H03_EQUIPMENT_OPTIONS],experienceEvent:'M3_XP_1',clearEncounter:true}),
 event('h05-stop-hoist','H05','停下采掘机，打开井架安全锁','把采掘机停在标定的地面安全位，再打开上方机械锁。井下的人不能隔墙操作，未开井仍可从山路返回。',{clearEncounter:true,sets:['e05_open'],iron:3,gold:30}),
 event('h07-skill-archive','H07','查阅石柜中的永久技能档案','旧石柜保存的是军中练习记录。按自己的角色等级学习，档案只结算一次经验，不再补充任何战斗符咒。',{experience:450}),
 event('h08-lower-bridge','H08','接回手柄，放下矿桥','布伦已解开联锁。清理绞盘边的桥哨，接回近侧手柄，把矿桥放到军械岸。',{at:{x:59.4,z:-22.4},requires:['m3_heat_test',NAILOS_KEY,INTERLOCK_CONFIRMED],clearEncounter:true,sets:['m4_bridge_open']}),
 event('m4-bridge-reward','H09','打开桥后武备台','站在已放下的桥同岸，解开武备台的封扣；固定装备与工艺自选属于同一个主线奖包。',{requires:['m4_bridge_open'],sets:['m4_bridge_reward'],gold:180,iron:12,runes:4,items:['W03','A05'],choiceItems:['DR2-01','DR2-02','DR2-03','DR2-04'],experienceEvent:'M4_XP_1'}),
 event('u106-stop-array','U1-06',encounterText('action.oath-read.label'),encounterText('action.oath-read.description'),{chapterTwoAction:'oath-read'}),
 event('u107-pressure','U1-07','先护住工位，再泄压停炉','沿检修侧路逐段放开泄压轮，工位后的退路始终保留。停机后巨像失去驱动，不要求用某个职业或稀有物品解锁。',{sets:['u107_furnace_stopped'],peacefulResolution:true}),
 event('m4-contact','U1-08',campaignText('event.firstContactLabel'),campaignText('event.firstContactBody'),{requires:['m4_bridge_reward',HRAG_SLUICE_SAFE],completionText:campaignText('event.firstContactDone'),sets:['m4_contact'],gold:80,iron:4,experienceEvent:'M4_XP_2'}),
 event('u108-exit-check','U1-08','实走迁行口并核验两端安全线','从接触台走到迁行口，核对两侧回退刻线。看过迁行和静眠原图后，最终行动才有可执行的安全方案。',{requires:['m5_archive'],sets:['core_exit_verified']}),
 event('u110-open-exit','U1-10','从内侧解除见日长廊的出口门','用洞内可见的旧门闩打开旱谷出口，再实际踏上采光的平台；首次从地表无法隔门开闩。',{sets:['e07_open'],gold:30}),
 event('b04-mirror-test','B04','校准反光壶，确认影船只是重播','把灯坊的反光壶摆到两道刻线之间，先遮光再重放。校光的结果记录为旁证，不把别人的旧声音当成现在的同意。',{sets:['shadowship_calibrated']}),
 event('b08-oath-reading','B08','读完旧堂的退出协议','核对钟纹旁明确写下的退出条件；拒绝阿德里安的条件不会触发整片地图敌对，地宫干阶仍有原路返回。',{sets:['oath_exit_protocol']}),
 event('b11-open-arm','B11','固定吊臂，放开通往码头的接近桥','把吊臂停在地面的固定卡位，移开接近码头的障碍。操作在本平台完成，失败可以回退，不需要远处再找手柄。',{requires:['m5_archive','core_plans_known','q6_complete'],clearEncounter:true,sets:['harbor_access'],iron:3}),
 event('m6-verify-cargo','B10','校光、复秤并打开完整宝匣',cargoDescription,{
  descriptionFor:flags=>{
   const memory=flags[HRAG_LAMP]?campaignText('event.cargoLamp'):flags[HRAG_CHAIN]?campaignText('event.cargoChain'):undefined;
   return memory?memory+'\n'+cargoDescription:cargoDescription;
  },
  requires:['m5_archive','harbor_access','boss_defeated:BOSS_R3'],clearEncounter:true,sets:['m6_verified'],gold:320,iron:18,items:['W10','J05'],experienceEvent:'M6_XP_1',choices:[
  {id:'preserve','label':'保留完整护符的外观','text':'保存完整护符与鉴定记录，获得核心护持外观；它不提供提前的技能等级。',sets:['cosmetic_core_guard']},
  {id:'study','label':'保存余烬铜芯的外观','text':'完整记录铜芯的构造，获得焚星技能外观；不把非人生命当作战利品。',sets:['cosmetic_cinder_star']},
 ]}),
 event('u203-pressure','U2-03','分区泄压，停下镇守并打开深闸','从内侧安全控制面按刻线释放三段压力，再打开通向前厅的深闸。停机与击败镇守共享首领收据；主线试验始终可重试。',{requires:['m4_contact'],sets:['m5_pressure','u2_deep_gate_open'],peacefulResolution:true,gold:100,iron:6,experienceEvent:'M5_XP_1'}),
 event('u204-recipe','U2-04','查阅养护记录，领取静思银环','退出协议压在养护记录下方。核对守库人的装备养护方法后，领取其保管的静思银环与一次记录整理的酬金。',{gold:40,items:['J04']}),
 event('u205-skill-archive','U2-05','阅读钟纹下的永久技能档案','将钟纹与练习图逐行对照，保存一次档案经验；旧符咒的库存来源已经退役，阅读不会补出消耗品。',{experience:900}),
 event('u206-angle-one','U2-06','从正面读取封炉原刻','站在正面的干石阶上，记录第一层凿痕与日期。当前征用者的侧室不会封住主线原刻。',{sets:['archive_angle_one']}),
 event('u206-angle-two','U2-06','从侧光角度复核被覆写的原刻','绕到侧面干路，让擦过石面的光线显出第二层凿痕；这与正面的读法共同组成可复核的证据。',{sets:['archive_angle_two']}),
 event('m5-archive','U2-06','比较两角度原刻与现代拓本','同时核对两种角度的原刻和瑟维恩的现代拓本，明确封炉决定与当前征用的不同责任。护腕与战靴只按唯一收据领取。',{requires:['m5_pressure','archive_angle_one','archive_angle_two'],sets:['m5_archive'],gold:140,iron:8,runes:4,items:['A11','A16'],choiceItems:['DR3-01','DR3-02','DR3-03','DR3-04','DU2-01','DU2-02','DU2-03','DU2-04'],experienceEvent:'M5_XP_2'}),
 event('u207-stop-mirrors','U2-07','沿侧廊解除镜阵，取迁行与静眠原图','沿两条相通侧廊找到镜阵的安全断开面，关闭供能再取出原图。停机与战斗是同一事件，主线图不以杀死守秘者为条件。',{sets:['u207_mirrors_stopped','core_plans_known'],peacefulResolution:true}),
 event('u209-open-service','U2-09','从地宫内侧打开堡外检修门','解除检修道内侧的旧门扣并走向干壕，出口只到外城地面，不会绕过外弩台、决战庭和军械库。',{clearEncounter:true,sets:['e08_open'],iron:4}),
];
// Small authored investigation rewards use the same persistent transaction as
// main events. Their numbers come from each location's reward field.
for(const level of CAMPAIGN_LEVEL_LIST){
 const gold=Number(/金币(\d+)/.exec(level.reward)?.[1]??0),iron=Number(/铁(\d+)/.exec(level.reward)?.[1]??0);
 if((!gold&&!iron)||['H05','U1-10','U2-03','U2-04','U2-09','B11'].includes(level.id))continue;
 CAMPAIGN_EVENT_LIST.push(event(`investigate-${level.id}`,level.id,`完成现场调查 · ${level.name}`,`${level.objective}。在现场核对可复查的痕迹与退路后结算这一处有限调查奖励；普通回访不会重发。`,{gold,iron,clearEncounter:level.encounter!=='无',...(level.id==='S01-T4'?{at:{x:4.7,z:-2.9}}:{})}));
}
CAMPAIGN_EVENT_LIST.push(
 event('q2-hunter','S19','救护猎人，记录人和古兽的去向','先从侧坡找到受伤猎人，核对沿猎径离开的居民与古兽。保留未同意公开的住处，不用击杀兽群交换好装备。',{sets:['q2_hunter_safe']}),
 event('q2-route','B15','沿旧渠观察迁徙并保存路线版本','沿干岸实看古兽迁徙方向，将猎人的记录与南岸脚印对上；由当事人决定哪一版道路可以交给接应者。',{requires:['q2_hunter_safe'],sets:['q2_route_confirmed'],choices:[{id:'private',label:'保留隐蔽住处','text':'只保存可公开的干岸道路，隐蔽住处留给沿线居民自己决定。',sets:['q2_private_route']},{id:'open',label:'公开已同意的接应道路','text':'只将获得同意的公共接应路线交给同行者，未公开的藏身处继续保密。',sets:['q2_public_route']}]}),
 event('q3-cancel-letter','S18','稳定读取取消信和绳结货号','将残旗军需站的取消信抄件与旧绳结货号分别保存；转运副本不是主箱，也不要求先买任何货物。',{sets:['q3_letter_read']}),
 event('q3-identify','B03','交叉鉴定旧绳与封签','请艾莉丝只对可查验的货号、封签和日期作出鉴定，原信归谁保管由持有人决定；鉴定不要求购买礼袍。',{requires:['q3_letter_read'],sets:['q3_identified']}),
 event('q4-demonstrate','U1-07','完成可复核的炉槽演示','炉槽安全后，把同一组刻线从两个角度重放，记录控制量和回退点；旁观者可以重复核对，而不是只能相信一句解释。',{requiresAny:['u107_furnace_stopped','boss_defeated:ELITE_05'],sets:['q4_demonstrated']}),
 event('q4-evidence','U2-06','保存演示与原刻的反证','将炉槽演示和两角度原刻并列，明确哪些相同、哪些不同。技术推测不能抹掉誓言对当事人的约束。',{requires:['q4_demonstrated','m5_archive'],sets:['q4_evidence']}),
 event('q6-weigh','B14','核对船体潮痕和装载重量','先将船体潮痕与灯坊校光后的影像分开，再复秤能够实际接触的货件；旧影像不替任何藏品持有人作决定。',{requires:['shadowship_calibrated'],sets:['q6_weighed']}),
 event('q6-settle','B09','比较退款原件与装载副页','将稳定校光、复秤和实际船体的记录与退款原件并列，明确归还与收藏的边界；保留完整藏品，账目按唯一收据结清。',{requires:['q6_weighed'],sets:['q6_complete'],gold:160,iron:6,experience:3293,choiceItems:['DR3-04','DU2-04','DR4-04']}),
);
CAMPAIGN_EVENT_LIST.push(...CHAPTER_TWO_ACTIONS.map(action=>event(chapterTwoEventId(action.id),action.area,encounterText(`action.${action.id}.label`),encounterText(`action.${action.id}.description`),{at:action.point,chapterTwoAction:action.id})),...CHAPTER_TWO_SIDE_QUEST_EVENTS,...GROWING_QUESTS,...EARLY_MAIN_EVENTS,...EARLY_EXPLORATION_EVENTS);
export const CAMPAIGN_EVENTS:Record<string,CampaignEventDef>=Object.fromEntries(CAMPAIGN_EVENT_LIST.map(def=>[def.id,def]));
