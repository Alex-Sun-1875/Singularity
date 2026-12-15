import {registerMessages} from '../../shared/i18n/Localization';
import {CHAPTER_EXPEDITIONS} from '../../chapters/chapter-02/data/ChapterExpeditions';
import type {HighlandBlueprintPiece} from '../../chapters/chapter-02/data/HighlandBlueprints';

const zh={
 blueprintChest:'密封图纸匣',blueprintOpen:'打开图纸匣',
 blueprintGuaranteed:'固定获得{piece}，另有一项随机材料或补给。',blueprintRecovered:'找到图纸 · {piece}',
 bronze:'青铜宝箱',silver:'白银宝箱',gold:'黄金宝箱',dragon:'龙纹宝箱',divine:'神铸宝箱',
 trace:'异样的土石',traceBody:'这片土石有挪动过的痕迹。可以沿接缝仔细搜查。',
 rank:'{rank}阶 · {name}',found:'发现{name}，靠近后可以调查与开启。',searched:'你拨开土石，找到了{name}。',
 spot:'察迹',survey:'调查机关',disarm:'拆除陷阱',lock:'巧手开锁',force:'暴力破障',
 checkTitle:'{name} · {action}',spotPrompt:'观察土层、墙缝和箱体留下的痕迹。',surveyPrompt:'核对锁具和机关，成功可识别陷阱并为开锁取得优势。',
 disarmPrompt:'拆除箱体的触发装置。接受失败会触发一次陷阱，装备与线索仍然保留。',
 lockPrompt:'拨动锁芯。首次投掷消耗1套工具；余烬重掷不再消耗工具，自然20返还工具。',
 forcePrompt:'撬开箱体。成功会损失25%的金币与废铁，装备、宝石和线索完整保留。',
 success:'行动成功，结果已记录。',failure:'行动失败。可使用余烬重掷，或接受结果后选择其他方法。',
 help:'已核对的藏宝线索',inspect:'调查锁具与机关',search:'仔细搜查',methods:'选择开箱方式',back:'返回',leave:'暂时离开',
 key:'使用对应钥匙',kit:'使用工匠解锁器',tools:'开锁工具 {tools} · 解锁器 {kits}',
 body:'{lore}\n\n锁具难度 {dc} · {trap}\n{reward}\n{tools}',
 trapUnknown:'机关尚未查明',trapNone:'未发现陷阱',trapArmed:'已发现陷阱 · 尚未解除',trapSafe:'陷阱已解除',trapSpent:'陷阱已触发，现已失效',
 rewardLow:'金币、废铁与生命药',rewardSilver:'金币、废铁与生命药，有机会获得宝石',rewardMid:'宝石、金币与锻造材料',rewardHigh:'宝石、金币与锻造材料',rewardTop:'宝石 ×2、金币与锻造材料',
 opened:'宝箱已经开启，每个旅程仅结算一次。',pending:'材料或补给库存已满，剩余物资保留在箱内。',claim:'领取剩余物资',
 received:'开启{name}：金币 {gold}、废铁 {iron}、符纹 {runes}、核心 {cores}。',gemReceived:'获得{tier}级宝石 ×{count} · {stat}',
 duplicate:'重复装备转为金币 {gold}、废铁 {iron}。',trapHit:'箱内机关触发，生命减少{damage}；陷阱已失效，宝物保留。',
 noTools:'开锁工具不足。可在石桥镇铁匠街购买，也可尝试其他方法。',noKits:'需要先在铁匠街取得工匠解锁器。',
 lockedMethod:'这次方法的结果已确定，请换一种方法或寻找钥匙。',unavailable:'请靠近目标、结束战斗后再操作。',
 chainGate:'封印尚未解除，请先核对这条寻宝记录中的全部线索。',
 station:'洛恩的寻宝工具台',stationBody:'工具台提供野外开锁工具和封装解锁器。解锁器可以确定性开启箱锁，箱内陷阱仍需另外处理。\n{tools}',
 buyTools:'购买3套开锁工具 · 15金币',buyKits:'购买1个工匠解锁器 · 60金币',noGold:'金币不足或工具库存已满。',purchased:'寻宝工具已放入行囊。',
 lore:'旧主人将这份物资留在此处。',clueRead:'寻宝线索已记入地图／任务 → 寻宝。',clueOrder:'先找到前一条线索，再来核对这里。',
 ledgerFull:'宝石记录已满，本箱尚未结算，请先整理记录。',
 military:'失落的军饷',military0:'潮湿的军需残页',military1:'桥墩上的三道刻线',military2:'老兵的封蜡钥匙',
 militaryText0:'旧军需簿提到南渡码头的一份军饷。先到南渡码头，寻找桥墩上的三道刻线。',
 militaryText1:'三道刻线与旧水位对应。下一处线索在废磨坊村，留意刻有盾徽的旧封蜡。',
 militaryText2:'盾徽封蜡里藏着钥匙。沿水轮院绕到磨坊西侧，军饷就收在背风处的暗格里。',
 forge:'矿火的遗产',forge0:'工匠的折页',forge1:'料架上的检修记号',forge2:'机首后的工具签',
 forgeText0:'折页记下一份未取回的矿工遗产。去断岳高地的工位附近，核对旧料架。',
 forgeText1:'检修记号指向机首驻守的矿场，工具签记录着最后一道锁的开启顺序。',
 forgeText2:'工具签背面压着旧工位号。沿上层绞盘井架绕到东侧，能找到藏着遗产的龙纹宝箱。',
 forgeLead:'一页未入账的工票',forgeLeadDirection:'在断岳山驿的旧工具台旁找一张折起的工票。',
 forgeLeadNearby:'旧工具台旁露出一角折页，上面的工号没抄进现行名册。',
 forgeLeadChoice:'拿到抄件的矿工认出了原货号，想起山驿旧工具台旁还夹着一份折页。',
 oath:'神铸者的遗匣',oath0:'断镐石场的誓印拓片',oath1:'采掘廊的双重铭文',oath2:'绞盘井的封印钥',
 oathText0:'拓片描绘一只由神铸者封存的遗匣。去断链矿廊寻找一正一反两行誓印。',
 oathText1:'两行铭文拼出悬链绞盘井的封印结构。遗匣需要最后的封印钥，单凭运气无法越过封印。',
 oathText2:'三条证据相互吻合，封印已解除。沿绞盘井底房的外墙绕到东侧，留意贴墙堆积的岩屑。',
 oathLead:'星沉井',oathLeadDirection:'辨认三短一长的检修记号，在附近的石屑里找一张旧拓片。',
 oathLeadNearby:'检修记号旁的石屑里夹着一张拓片，边角有道写反的刻痕。',
 oathLeadTask:'旧哨卫看守的支架上，多了一道倒写的刻痕。',
 oathGallerySearch:'在矿廊里留意一正一反两行誓印，走近后核对铭文。',
 oathWinchSearch:'留意井底通道边的旧封印，找找与拓片刻纹相合的封印钥。',
 artifactClue:'在现场寻找{name}。',artifactClueRecorded:'已记录 · {name}',artifactDestination:'目的地',artifactHint:'现场提示',artifactProgress:'线索 {found} / {total}',
 artifactResume:'返回探索',artifactTravel:'自动前往',artifactTravelHint:'抵达地图入口后，自行调查',artifactHere:'已在目的地 · 可继续调查',artifactChapterLocked:'第二章开放后可继续调查。',
 leadStatus:'待查证',leadFound:'发现线索 · {name}，已记入寻宝。',
 journal:'寻宝',clueSection:'已获得的线索',next:'下一步',rewardSection:'宝藏',complete:'宝藏已开启',ongoing:'正在寻宝',
 knownChest:'已发现 · {name}',siteHint:'寻找环境痕迹，靠近后可察迹或主动搜查。',
 chainNext:'前往{area}，寻找{name}。',unknown:'未探索区域仅显示方位，抵达后再定位线索。',
 chestSource:'{name} · 宝箱探索',result:'本次收获',
 inspectChest:'调查宝箱',rollOpen:'掷骰开箱',reveal:'查看战利品',returnExplore:'返回探索',
 diceQuality:'按骰面获得装备',included:'随箱获得',faceRange:'{from}–{to} 点',faceSingle:'{score} 点',
 stageOpened:'已开启',stageLocked:'封印中',stageUnsealed:'封印已解',clueProgress:'藏宝线索 {found} / {total}',
 mechanismGate:'先按上一条线索操作机关，再清理守卫。',
 awardRecorded:'本次战利品已结算',duplicateAward:'重复装备已折为材料',noEquipment:'本次获得物资',gemPending:'部分宝石已转入待领',
 coin:'金币',iron:'废铁',rune:'符纹',core:'核心',health:'生命药',walletFull:'待领金币已满，请先整理后再开箱。',
};
const en:Record<keyof typeof zh,string>={
 blueprintChest:'Sealed blueprint case',blueprintOpen:'Open blueprint case',
 blueprintGuaranteed:'Contains {piece} and one random material or supply reward.',blueprintRecovered:'Blueprint recovered · {piece}',
 bronze:'Bronze Chest',silver:'Silver Chest',gold:'Gold Chest',dragon:'Dragonmark Chest',divine:'Godforged Chest',
 trace:'Disturbed earth',traceBody:'The soil and stones have been shifted. Search along the seams.',rank:'Tier {rank} · {name}',found:'Discovered {name}. Approach to investigate.',searched:'You uncovered {name}.',
 spot:'Notice traces',survey:'Inspect mechanism',disarm:'Disarm trap',lock:'Pick lock',force:'Force open',checkTitle:'{name} · {action}',
 spotPrompt:'Look for traces in the soil and stonework.',surveyPrompt:'Study the lock. Success reveals traps and grants advantage on picking it.',disarmPrompt:'Disarm the trigger. Accepting failure activates the trap once; treasure survives.',lockPrompt:'The first roll uses one tool. Inspiration rerolls are free; a natural 20 returns the tool.',forcePrompt:'Success loses 25% of gold and iron. Equipment, gems and clues survive.',success:'Success. Outcome recorded.',failure:'Failed. Spend an Ember to reroll or accept and try another method.',help:'Verified treasure clues',
 inspect:'Inspect the mechanism',search:'Search carefully',methods:'Choose opening method',back:'Back',leave:'Leave for now',key:'Use matching key',kit:'Use locksmith kit',tools:'Lockpicks {tools} · Kits {kits}',body:'{lore}\n\nLock difficulty {dc} · {trap}\n{reward}\n{tools}',trapUnknown:'Mechanism not inspected',trapNone:'No trap found',trapArmed:'Trap detected · Armed',trapSafe:'Trap disarmed',trapSpent:'Trap triggered · Spent',rewardLow:'Gold, scrap and a healing potion',rewardSilver:'Gold, scrap, a healing potion and a chance of a gem',rewardMid:'Gem, gold and forging materials',rewardHigh:'Gem, gold and forging materials',rewardTop:'2 gems, gold and forging materials',opened:'Opened. Each chest rewards once per journey.',pending:'Remaining supplies are kept in the chest while storage is full.',claim:'Collect remaining supplies',received:'Opened {name}: {gold} gold, {iron} iron, {runes} runes, {cores} cores.',gemReceived:'Tier {tier} gem ×{count} · {stat}',duplicate:'Duplicate converted to {gold} gold and {iron} iron.',trapHit:'Trap triggered: lost {damage} HP. The trap is spent and treasure remains.',noTools:'No lockpicks. Buy more at Stonebridge forge or use another method.',noKits:'Buy a locksmith kit at the forge first.',lockedMethod:'This method has a recorded outcome. Try another method or find the key.',unavailable:'Approach the target and leave combat first.',chainGate:'The seal requires all clues from this treasure trail.',station:'Lorn’s treasure tools',stationBody:'Buy field lockpicks and locksmith kits. Kits open locks reliably; traps remain separate.\n{tools}',buyTools:'Buy 3 lockpicks · 15 gold',buyKits:'Buy 1 locksmith kit · 60 gold',noGold:'Insufficient gold or tool storage full.',purchased:'Treasure tools added to your pack.',lore:'The previous owner left these supplies here.',clueRead:'Clue recorded under Map / Quests → Treasure.',clueOrder:'Find the preceding clue first.',ledgerFull:'Gem ledger full. This chest has not been claimed.',
 military:'The Lost Payroll',military0:'Damp quartermaster page',military1:'Three bridge marks',military2:'Veteran’s wax-sealed key',militaryText0:'A ledger mentions lost wages at South Ferry. Find three marks on a bridge support.',militaryText1:'The marks match old flood levels. Search the abandoned mill for a shield-stamped wax seal.',militaryText2:'A key lies inside the shield seal. Go around the mill to the west, where the payroll was tucked away out of the wind.',
 forge:'The Miners’ Legacy',forge0:'Artisan’s folded note',forge1:'Rack maintenance marks',forge2:'The overseer’s tool tag',forgeText0:'The note describes an unclaimed legacy. Inspect the old supply rack in the highlands.',forgeText1:'Maintenance marks point to the guarded mining site. A tool tag records the last lock sequence.',forgeText2:'An old bay number is stamped on the back of the tag. Round the east side of the upper winch frame to find the Dragonmark Chest.',
 forgeLead:'An unregistered work slip',forgeLeadDirection:'Look for a folded work slip beside the old workbench at the highland inn.',forgeLeadNearby:'A folded page peeks out beside the old workbench. Its worker number is missing from the current ledger.',forgeLeadChoice:'A miner recognizes the original cargo number in the copy and recalls a folded page tucked beside the old workbench at the inn.',
 oath:'The Godforger’s Reliquary',oath0:'Quarry oath rubbing',oath1:'Twin gallery inscriptions',oath2:'Winch-shaft seal key',oathText0:'The rubbing depicts a sealed godforged chest. Find two mirrored inscriptions in the mining gallery.',oathText1:'The inscriptions describe the winch-shaft seal. The final key is required to break it.',oathText2:'The evidence matches and the seal lifts. Follow the outside wall of the winch room east and look for stone chips piled against it.',
 oathLead:'Stars in the Well',oathLeadDirection:'Look among the stone chips for a rubbing near three short marks and one long mark.',oathLeadNearby:'A rubbing lies among the stone chips beside the maintenance marks. One of the engravings is reversed.',oathLeadTask:'A reversed engraving marks the support guarded by the old sentinel.',
 oathGallerySearch:'Look for two mirrored oath inscriptions in the mining gallery and approach to read them.',
 oathWinchSearch:'Look near the old seal by the shaft passage for a key that matches the rubbing.',
 artifactClue:'Look for {name} at the site.',artifactClueRecorded:'Recorded · {name}',artifactDestination:'Destination',artifactHint:'Field hint',artifactProgress:'Clues {found} / {total}',
 artifactResume:'Return to search',artifactTravel:'Auto travel',artifactTravelHint:'Search on foot upon reaching the entrance',artifactHere:'Already here · Continue searching',artifactChapterLocked:'Continue the search once Chapter 2 opens.',
 leadStatus:'Unverified',leadFound:'New lead · {name}. Recorded under Treasure.',
 journal:'Treasure',clueSection:'Collected clues',next:'Next step',rewardSection:'Treasure',complete:'Treasure opened',ongoing:'Treasure hunt ongoing',knownChest:'Discovered · {name}',siteHint:'Look for environmental traces. Approach to notice or search.',chainNext:'Travel to {area} and find {name}.',unknown:'Only regional directions are shown until you visit.',chestSource:'{name} · Treasure exploration',result:'Rewards',
 inspectChest:'Inspect chest',rollOpen:'Roll to open',reveal:'View rewards',returnExplore:'Return to journey',
 diceQuality:'Equipment by roll',included:'Also included',faceRange:'{from}–{to}',faceSingle:'{score}',
 stageOpened:'Opened',stageLocked:'Sealed',stageUnsealed:'Seal lifted',clueProgress:'Clues {found} / {total}',
 mechanismGate:'Use the previous clue to operate the mechanism, then clear the guards.',
 awardRecorded:'Rewards recorded',duplicateAward:'Duplicate converted to materials',noEquipment:'Supplies received',gemPending:'Some gems are pending collection',
 coin:'Gold',iron:'Scrap',rune:'Runes',core:'Cores',health:'Potion',walletFull:'Pending gold is full. Collect it before opening the chest.',
};
const translate=registerMessages('treasure',zh,en);
export type ExpeditionTreasureKey=`expedition.${string}.${'title'|'brief'|`clue${number}`|`text${number}`}`;
const fieldZh:Record<string,string>={},fieldEn:Record<string,string>={};
for(const {id,title,briefing,clues} of CHAPTER_EXPEDITIONS){
 const copy={title,brief:briefing,...Object.fromEntries(clues.flatMap((clue,index)=>[[`clue${index}`,clue.title],[`text${index}`,clue.text]]))};
 for(const [key,[zh,en]] of Object.entries(copy)){fieldZh[`expedition.${id}.${key}`]=zh;fieldEn[`expedition.${id}.${key}`]=en;}
}
const fieldText=registerMessages('treasure.field',fieldZh,fieldEn);
type BlueprintPart='title'|'piece'|`clue${number}`|`text${number}`|`hint${number}`;
type BlueprintTreasureKey=`blueprint.${HighlandBlueprintPiece}.${BlueprintPart}`;
const blueprintCopy:Record<HighlandBlueprintPiece,Record<BlueprintPart,readonly [string,string]>>={
 setting:{title:['矿井封签','The mine seal'],piece:['铸坯页','the billet plan'],clue0:['采坑的蜡封登记','Quarry seal ledger'],clue1:['矿井的旧工具签','Old mine tool tag'],
  text0:['坠星那一夜，运进采坑的天铁在账上被刮掉了。蜡封下压着一枚工具签。去封炉矿井核对炉号。','The star iron vanished from the ledger the night it fell. A tool tag lies under the wax. Check its furnace number at the Sealed Mine.'],
  text1:['炉号对上了。炉下传来歌声。「王要一顶冠，她打半弯月……」工具签上果然有道月牙。沿刻痕找石匣。','The number matches. A song rises from below. “The king wanted a crown, she forged a crescent moon…” Follow the crescent cuts to a stone case.'],
  hint0:['在采面找一份带蜡封的旧登记，留意缺掉的那一行。','Look for an old wax-sealed ledger with a missing line at the quarry face.'],
  hint1:['在矿井里找刻着相同炉号的旧工具签，记号在签背面。','Look in the mine for an old tool tag with the matching furnace number and notches on the back.']},
 engraving:{title:['誓廊拓印','The gallery rubbing'],piece:['刻纹页','the engraving plan'],clue0:['誓廊的镜写拓记','Mirrored gallery rubbing'],clue1:['北岗的对照刻板','Matching northern garrison plate'],
  text0:['誓廊里，唯有一个铸工的名字是倒写的。翻过拓纸，半枚月牙正好指向北岗的刻板。','Only one smith signed the gallery wall in reverse. Turn the rubbing over. Its crescent points to a plate at the northern garrison.'],
  text1:['缺角合上了。月牙下刻着她的答复。「陛下若要取回，请到井下问他们。」沿刻线找北岗藏匣。','The pieces fit. Her reply reads, “If Your Majesty wants it back, ask those down the shaft.” Follow the lines to a case at the garrison.'],
  hint0:['在誓廊找一张左右颠倒的拓记。','Look for a reversed rubbing in the oath gallery.'],
  hint1:['在北岗找一块缺角的旧刻板，和镜写拓记比对。','Find the chipped plate at the northern garrison and compare it with the rubbing.']},
 casting:{title:['吊崖旧索','The old cliff rope'],piece:['合炉页','the casting plan'],clue0:['吊崖的缆索结样','Cliff rope knot sample'],clue1:['公署的借存清单','Office storage register'],
  text0:['旧索割出三道深痕，绳结里还嵌着天铁的碎屑。去公署查坠星夜的借存清单。','The rope bears three deep cuts and flecks of star iron. Check the office register for that night.'],
  text1:['「借冠者，井下四十七人。」她用天铁兜住断索，救下整笼矿工。歌的下半阕就写在暗匣图旁。「月送众人还，独留她在山。」','“Forty-seven miners borrowed the crown.” She caught the broken rope in star iron. Beside the sketch of the hidden case, the song ends. “The moon brought them home. She alone stayed in the mountain.”'],
  hint0:['在吊崖找一份缆索绳结样本，留意上面的三道记号。','Look for a rope-knot sample with three marks at the cliff.'],
  hint1:['到公署寻找借存清单，核对坠星那夜的记录。','Find the storage register at the office and check the night of the falling star.']},
};
const blueprintEntries=(locale:0|1)=>Object.fromEntries(Object.entries(blueprintCopy).flatMap(([piece,copy])=>Object.entries(copy).map(([part,text])=>[`blueprint.${piece}.${part}`,text[locale]])));
const blueprintText=registerMessages('treasure.blueprint',blueprintEntries(0),blueprintEntries(1));
export type TreasureTextKey=keyof typeof zh|ExpeditionTreasureKey|BlueprintTreasureKey;
export const treasureText=(key:TreasureTextKey,values:Record<string,string|number>={})=>key.startsWith('blueprint.')?blueprintText(key,values,'zh-CN'):key.startsWith('expedition.')?fieldText(key,values,'zh-CN'):translate(key as keyof typeof zh,values,'zh-CN');
