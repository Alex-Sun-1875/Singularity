import {BOUNTY_LEVEL,BOUNTY_LIMIT} from '../../data/automation/AutomationPolicy';
import {ESCORT_PAY} from '../../data/chapters/chapter-01/EggRoad';
import {GUIDE_TOPICS,type GuideTopic} from '../../data/chapters/chapter-01/OpeningJourney';
import {tacticsText} from '../../combat/locales/TacticsText';
import {spiritLabels} from '../../pets/locales/SpiritBestiaryText';
import {SPIRIT_RULES} from '../../data/pets/SpiritBestiary';
import {SPIRIT_ROWS} from '../../data/tables/Balance';
import {WELCOME} from '../../data/treasure/WelcomeChests';

export const guideText={
 index:'玩法目录',previous:'上一页',next:'下一页',help:'旅途手册',hint:'可在「设置 → 操作」回看。',
 entry:'玩法介绍',entryDetail:'旅途手册 · 回看九项玩法',
 lockbox:'遗落的铜簧匣',lockboxReward:'12 枚金币和 2 块废铁',inspect:'查看匣中物品',dismiss:'收起',
 trialHint:'体验不会消耗宝箱或发放奖励',
 loading:[
  '在后半场酒吧找弥菈接下护送委托，就能在悬赏公告板签单。',
  '打开铜簧匣失败时，可以花 1 点余烬再试。直接离开也不影响护送。',
  '在任务日志选中主线，查看下一步要去的地点。',
  '在背包的「宝箱」页开悬赏箱，在「藏宝图」页追踪地点。红点提示有箱可开或奖励可领。',
  '在「背包 → 宝箱」开灵宠宝箱，集齐碎片后点小地图上的金色兽爪合成灵兽。',
 ],
};
interface GuideCopy {name:string;summary:string;title:string;caption:string;intro:string;facts:[[string,string],[string,string]]}
const pages:Record<GuideTopic,GuideCopy>={
 story:{
  name:'护送委托',summary:'接下委托，追查沿途线索',title:'在后半场酒吧见弥菈',caption:'第一章 · 护蛋之路',
  intro:`弥菈要在天黑前把包裹送到关外驯兽营。\n收下 ${ESCORT_PAY.advance} 枚金币订金，出门去白鹿桥镇找赫莎。`,
  facts:[['调查','跟着主线提示，走近目标交谈或查看痕迹。'],['交差',`穿过裂隘关，在营地找弥菈领余款 ${ESCORT_PAY.balance} 枚金币。`]],
 },
 combat:{
  name:'实时战斗',summary:'瞄准、闪避与反击',title:'躲过这一击，再出手',caption:'实时战斗 · 闪避反击',
  intro:'左手推摇杆走位，右手点普攻或技能。\n敌人蓄力时先看攻击方向，闪到侧面再反击。',
  facts:[['瞄准','默认轻点技能自动锁敌，按住拖动可手动瞄准。'],['取消','想取消施法，把手指拖进取消区再松开。']],
 },
 bounty:{
  name:'行会悬赏',summary:'公告板签单，回酒吧交差',title:'在酒吧的公告板签单',caption:'后半场酒吧 · 悬赏公告板',
  intro:'接下护送委托后，到悬赏公告板挑一份差事。\n按提示完成目标，再回酒吧找弥菈交差。',
  facts:[['通缉','制伏目标后靠近拘捕，再回去领赏。'],['领宝箱','交差后到「背包 → 宝箱」开箱，无需钥匙。']],
 },
 pets:{
  name:'灵兽合成',summary:'开灵宠宝箱，收集碎片',title:'集齐碎片，合成灵兽',caption:'启程赠礼 · 灵宠宝箱',
  intro:'在「背包 → 宝箱」打开灵宠宝箱。\n每箱随机获得对应品阶灵兽的 1～5 片碎片。',
  facts:[['查进度','点小地图上沿的金色兽爪，打开灵兽宝鉴查看碎片。'],['合成','集齐同种碎片后点「合成」并确认，多余碎片保留。']],
 },
 treasure:{
  name:'寻宝与探险',summary:'试开铜簧匣，探访地窖',title:'试试酒吧里的铜簧匣',caption:'后半场酒吧 · 铜簧匣',
  intro:'走到遗落的铜簧匣旁，点「打开铜簧匣」。\n拆开锁舌能拿到旅费，没打开也能照常护送。',
  facts:[['再试','失败后可花 1 点余烬再试，点「继续」接受结果。'],['探路','到断轮磨坊拉开插销，可以下地窖探索地下通道。']],
 },
 hunt:{
  name:'野外狩猎',summary:'躲避冲撞，击破猎群',title:'别让猎群把你围住',caption:'林间兽径 · 沿途猎群',
  intro:'从鹿角湾进入林间兽径，留意兽群后方的苔囊吐兽。\n边移动边避开它的喷射，绕到侧面优先解决它。',
  facts:[['躲冲撞','棘牙野猪低头刨地时，向侧面闪开，等它停下再打。'],['拾取','击败敌人后靠近掉落物，点「拾取」收进背包。']],
 },
 growth:{
  name:'装备与成长',summary:'加点、强化与镶嵌',title:'先比较，再换装备',caption:'装备与成长 · 初始武器',
  intro:'拿到装备后，在背包里对比新旧装备的属性。\n想继续用手里的武器，可以强化它或镶嵌宝石。',
  facts:[['加点','升级后到成长属性和战斗技能页面分配点数。'],['镶嵌','从灵石宝箱获得宝石，选有空孔的装备镶嵌。']],
 },
 dice:{
  name:'奖励与掉落',summary:'开箱体验与幸运之戒',title:'黄金宝箱',caption:'黄金宝箱',
  intro:'宝箱品质决定奖励范围。\n幸运之戒可提高收益，神铸宝箱除外。',
  facts:[['启程赠礼','在「背包 → 宝箱」开灵石宝箱或灵宠宝箱。'],['悬赏宝箱','悬赏交差后宝箱存入背包。打开宝箱即可查看奖励。']],
 },
 navigation:{
  name:'导航与挂机',summary:'自动赶路与手动接管',title:'选好目标再出发',caption:'区域地图 · 任务追踪',
  intro:'点主线追踪，角色会沿路赶往下一处调查地点。\n想自己走时，推一下摇杆就能接管。',
  facts:[['自动','选「人物」推进任务，选「悬赏」连续接单。'],['挂机','在有猎物的场景开启，角色会在当地战斗并拾取。']],
 },
};

export const topics=GUIDE_TOPICS.map(id=>({id,...pages[id]}));

export function guideDetails(id:GuideTopic){
 switch(id){
  case 'story':return '在任务日志查看下一站。沿鹿角湾和林间兽径前往断轮磨坊，放下吊索后继续前往裂隘关。交差后仍能沿原路返回。\n\n键盘操作　N 打开日志，M 打开地图，F 与附近目标交互。';
  case 'combat':return [
   '在「设置 → 操作」切换默认瞄准方式。自动瞄准会选择射程内、无遮挡的最近敌人。按住技能后拖动选点，松开出手。弓可按住普攻蓄力，松手放箭。',
   '想查看招式说明，按住技能、终极或闪避按钮 3.6 秒，手指保持不动。松手关闭说明，不会出招。',
   tacticsText('dodgeHelp'),
   '普攻和闪避不消耗职业资源。技能消耗的体力、专注或法力会逐渐恢复，也可用药水补充。生命药水和职业药水共用冷却时间。',
   '键盘操作　WASD 移动，Shift 慢行，J 或鼠标左键普攻，空格闪避。Q、E、T 释放普通技能，R 自保，G 释放终极技能。按住技能键用鼠标瞄准，Esc 或右键取消。5、6 使用药水，7 使用灵泉复苏。',
  ].join('\n\n');
  case 'bounty':return `${BOUNTY_LEVEL} 级起可签单，每天最多交差 ${BOUNTY_LIMIT} 单。通缉得灵宝宝箱，狩猎得灵宠宝箱，寻物得灵石宝箱。\n\n在「自动」里选「悬赏」，可连续接单并自动交差。`;
  case 'pets':return '宝箱品质决定灵兽品阶，点数决定同名碎片数量（1～5 片）。\n'+
   SPIRIT_ROWS.map(r=>spiritLabels.tiers[r.id-1]+' '+r.fragmentGoal+' 片').join('，')+'。\n合成即一星，每次升星与合成消耗相同。从零到五星共需合成用量的 5 倍。未合成也能用 2 片同名碎片换 1 片同品阶碎片。最多可备战 '+SPIRIT_RULES.slots+' 只，加入备战后加成生效。';
  case 'treasure':return '铜簧匣里有'+guideText.lockboxReward+'，只能领取一次。点「继续」确认后，结果会保留。\n\n键盘操作　Enter 或空格继续调查，G 采用可用线索，R 消耗余烬再试。';
  case 'hunt':return '棘丛幼兽会贴身撕咬。边后退边攻击，把它们引出兽群，给自己留出闪避的空地。\n\n出发前可以找后半场酒吧的布兰购买药水和护具。到了关外驯兽营，可以找夜祈补给。';
  case 'growth':return '脱战后可以切换职业、调整装备，或重新分配属性点和技能点。开灵宝宝箱前先选武器类型，再开箱查看品质。\n\n键盘操作　B 打开背包，V 查看成长属性，C 查看战斗技能。';
  case 'dice':return `首次启程赠送 ${WELCOME.gems} 个灵石宝箱、${WELCOME.pets} 个灵宠宝箱。选好品质后，可开 1 个或 10 个。\n\n开箱后奖励自动入账。标有「自选」的奖励由你选择宝石属性或武器，确认后入账。\n\n开局的黄金宝箱仅供体验，不会扣除宝箱或改变已领到的武器。`;
  case 'navigation':return '想去别处，先打开地图查看地点。手动接管后，点「继续」恢复自动操作，点「停止」结束。\n\n挂机只在当前场景寻找猎物。战斗经验达到每日上限后，仍可继续拾取掉落物。';
 }
}
