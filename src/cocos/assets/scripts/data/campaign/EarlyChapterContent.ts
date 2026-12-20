import type {AreaDef,EnemySpawn,Point} from '../../core/Contracts';
import type {CampaignEventDef,CampaignChoiceDef} from './CampaignEvents';
import {registerEarlyChapterText,type EarlyChapterMessage} from '../../campaign/locales/EarlyChapterText';
import {isEarlyStateProp} from '../../campaign/common/EarlyChapterState';
import {CHAPTER_EXPEDITIONS,expeditionClueId,expeditionEventId,expeditionPoint} from '../chapters/chapter-02/ChapterExpeditions';

type Extra=Omit<Partial<CampaignEventDef>,'id'|'area'|'label'|'description'|'objectiveHint'>&{objectiveHint?:readonly [string,string]};
const messages:EarlyChapterMessage[]=[];
const names=new Map<object,{label:string;description?:string;objectiveHint?:string}>();
const message=(key:string,zh:string,en:string)=>{messages.push({key,zh,en});return zh;};
const flag=(id:string)=>'early:'+id;
const choice=(event:string,id:string,label:string,body:string,english:string,englishBody:string,sets:string[]=[],retry=false):CampaignChoiceDef=>({id,label:message(event+'.'+id+'.label',label,english),text:message(event+'.'+id+'.body',body,englishBody),sets,...(retry?{retry:true}:{})});
function event(id:string,area:string,label:string,description:string,english:string,englishBody:string,extra:Extra={}):CampaignEventDef {
 const result:CampaignEventDef={id,area,label:message(id+'.title',label,english),description:message(id+'.body',description,englishBody),sets:[flag(id)],...extra,objectiveHint:extra.objectiveHint?message(id+'.objectiveHint',...extra.objectiveHint):undefined};
 names.set(result,{label:id+'.title',description:id+'.body',objectiveHint:extra.objectiveHint?id+'.objectiveHint':undefined});return result;
}
const side=(...args:Parameters<typeof event>)=>{const result=event(...args);result.optional=true;return result;};
const controls=(id:string,correct:{label:string;body:string;en:string;enBody:string},wrong:{label:string;body:string;en:string;enBody:string}):CampaignChoiceDef[]=>[
 choice(id,'safe',correct.label,correct.body,correct.en,correct.enBody),
 choice(id,'retry',wrong.label,wrong.body,wrong.en,wrong.enBody,[],true),
];
export interface EarlySideQuest {id:string;chapter:number;name:string;reward:string;steps:readonly string[]}
export const EARLY_SIDE_EVENTS:CampaignEventDef[]=[
 side('side-lantern-request','S06','艾娜：营地的第二盏灯','奥林回营后，艾娜发现旧诱兽线仍指向帐篷背面。她不希望父亲再次独自去守路，请你们一起核验新的值守路线。','Eina: The camps second lamp','After Orins return, Eina finds an old lure line still pointing at the camp. Check a new watch route together.',{requires:['dg:letter-complete'],at:{x:22,z:-12},actor:'early-npc-eina',actorModel:'npc-eina'}),
 side('side-lantern-trail','S19','沿旧诱兽线走到断结处','线头没有断在树林里，而是被刻意绕回营地方向。先清出仍守着线头的掠食者，再拆开旧绳结。','Follow the old lure line','The line was deliberately turned toward camp. Clear its predators and untie the old knot.',{requires:[flag('side-lantern-request')],defeatIds:['early-lantern-a','early-lantern-b'],at:{x:24,z:-8}}),
 side('side-lantern-lamp','S06','在河堤一侧点起新的值守灯','回到河堤边实际核验灯架朝向。朝住棚照射会暴露住处，向路面低照才能看清来者而不引兽。','Place the new watch lamp on the levee','Aim the lamp low along the road rather than exposing the tents.',{requires:[flag('side-lantern-trail')],at:{x:-24,z:12},choices:controls('side-lantern-lamp',{label:'压低灯罩，只照河堤路面',body:'路面亮起，帐篷仍藏在树影里。艾娜可以和奥林轮换值守。',en:'Lower the shade toward the levee',enBody:'The road is lit while the tents remain screened.'},{label:'把灯直照所有住棚',body:'这样会把营地暴露给山路。把灯压低，先照清实际要走的路。',en:'Light every tent directly',enBody:'That exposes the camp. Lower the shade toward the road.'})}),
 side('side-lantern-settle','S06','艾娜和奥林共同排下值守','奥林把旧弓放在桌上，艾娜把两人的班次写在同一页。你可以先安排夜间轮替，也可以先培训营地的其他人，报酬相同。','Agree a shared watch with Eina and Orin','They write both names on one watch list. Choose rotations or training first; the reward is equal.',{requires:[flag('side-lantern-lamp')],at:{x:22,z:-12},experience:420,gold:110,iron:8,runes:1,choices:[choice('side-lantern-settle','rotation','先安排轮替，不让一个人独守','两人的班次交错，灯架旁留下可供后来者使用的值守簿。','Arrange alternating watches','The lamp now has a shared watch register.',['early:lantern-rotation']),choice('side-lantern-settle','teach','先教会其他营地居民换灯和值守','备用灯芯和换班方法交给营地保管，奥林不用再独自承担整夜。','Train more camp residents first','Spare wicks and watch instructions are shared.',['early:lantern-training'])]}),
 side('side-water-request','S01-T6','归来工匠：让水轮重新转动','获释工匠回镇后发现磨坊仍靠人力舀水。先去检查河槽与轴座；修好工位由工匠自己使用，不把他们重新编成征工队。','Returning workers: Turn the wheel again','The mill still relies on hand-carried water. Inspect its channel and axle without conscripting the workers again.',{requires:['workers_returned'],at:{x:22,z:12},actor:'early-npc-millwright',actorModel:'npc-millwright'}),
 side('side-water-channel','S07','清出检修水槽的异物','潮湿的水槽里有新结的蛛网。清理检修口的异兽后，从地面闸台移开卡住转轮的旧木块。','Clear the inspection channel','Clear the new spiders and remove the old timber from the ground-level sluice.',{requires:[flag('side-water-request')],defeatIds:['early-water-a','early-water-b'],at:{x:-24,z:12}}),
 side('side-water-turn','S07','按回退刻线试转水轮','闸口、轴座与出水槽已经分开。先用低水位试转一周，再决定优先恢复磨粉还是公共清水，两边最终都能修好。','Test the wheel at low water','Turn it once at low water before choosing which service to restore first.',{requires:[flag('side-water-channel')],at:{x:24,z:12},choices:controls('side-water-turn',{label:'低水位试转，确认轴座没有偏摆',body:'水轮沿白线完整转过一周，轴座没有再次偏摆。可以安全恢复使用。',en:'Test one low-water turn and check the axle',enBody:'The wheel turns once without axle movement.'},{label:'直接全开闸门冲动卡轴',body:'轴座还没有完成试验，全开会再度卡住。退回低水位刻线重试。',en:'Open the sluice fully to force the axle',enBody:'The axle has not been tested. Return to low water and try again.'})}),
 side('side-water-settle','S01-T6','让修复顺序由使用者决定','工匠拿着试转记录回到广场。优先磨粉或清水只是顺序选择，公共工位与返程路都保留。','Let the users set the repair order','Flour or clean water comes first, but both services and the return route remain available.',{requires:[flag('side-water-turn')],at:{x:22,z:12},experience:520,gold:130,iron:10,runes:1,choices:[choice('side-water-settle','flour','先恢复公共磨粉','磨坊开始接收居民的谷物，清水槽列入下一批修复。','Restore public milling first','Residents can use the mill; the water channel follows.',['early:water-flour']),choice('side-water-settle','water','先恢复公共清水','清水槽先向居民开放，磨粉工位保留修复记录。','Restore clean water first','The public water channel opens; milling follows.',['early:water-clean'])]}),
 side('side-valley-request','S05','夜祈：侧谷不再封死','兽群离开以后，侧谷仍有被污染的旧猎桩。夜祈请你复核两种不同的兽迹，再处理残留风险。','Nightqi: Keep the side valley open','Old corrupted stakes remain after the herds departure. Compare two kinds of tracks before acting.',{requires:['field:hunt-complete'],at:{x:22,z:12}}),
 side('side-valley-tracks','S08','区分幼兽足迹与掠食者拖痕','幼兽朝外坡走，拖痕却围着残留猎桩打转。把仍守着猎桩的掠食者赶开后，封住污染源而不是封死整条路。','Separate young tracks from predator marks','Clear the predators circling the stakes and isolate the source rather than blocking the valley.',{requires:[flag('side-valley-request')],defeatIds:['early-valley-a','early-valley-b'],at:{x:-24,z:12}}),
 side('side-valley-mark','S19','给后来者留下能复查的标记','站在侧谷出口核验两条分流线。保留公共通行线，藏身位置由沿线居民决定是否公开。','Mark a route others can verify','Verify both diversion lines at the exit, keeping private shelters off the public route.',{requires:[flag('side-valley-tracks')],at:{x:-24,z:12},choices:[choice('side-valley-mark','public','公开安全通行线，保留住处隐私','公共标记避开了藏身处，后来者仍能找到安全通路。','Publish the safe path and keep shelters private','The public marks avoid private shelters.',['early:valley-private']),choice('side-valley-mark','agree','征得同意后登记接应点','你只登记愿意公开的接应点，没有把住处当成猎物线索。','Register only agreed receiving points','Only volunteered receiving points are recorded.',['early:valley-agreed'])]}),
 side('side-valley-settle','S05','夜祈把新通路画回猎图','夜祈把先前放行兽群或清理蚀痕的记录都保留下来。侧谷的安全线不会因为你换了一种解释就消失。','Nightqi updates the hunting map','Both earlier solutions remain on record, while the new safe passage stays open.',{requires:[flag('side-valley-mark')],at:{x:22,z:12},experience:460,gold:120,iron:9,runes:1}),
 side('side-repairs-request','H01','伊妲和布伦：第一批修复完成以后','第一批优先工单完成了，另一处仍在等待。两位工匠请你先把未完成的支护和照明分开核验，不让“优先”变成“永远不修”。','Ida and Bren: After the first repairs','Verify the remaining support and lighting work so lower priority does not become permanent neglect.',{requires:['chapter2-side:forge:complete','dg:lamp-complete'],at:{x:24,z:12},actor:'early-npc-repairs',actorModel:'npc-ida'}),
 side('side-repairs-support','H04','在未完成的采坑支架上补做试验','新结巢的异兽堵住了待修支架。清出现场后固定近侧卡位，远端仍保留可返回的检修面。','Finish the support test','Clear the newly nested beasts and secure the near support while keeping the service return route.',{requires:[flag('side-repairs-request')],defeatIds:['early-repairs-a','early-repairs-b'],at:{x:24,z:12}}),
 side('side-repairs-lamp','H03','用独立余热线恢复备用灯','采坑安全后，从工位的备用灯架确认独立供能。只接余热支路，不把照明重新绑在军械抽取线上。','Restore the backup lamp on its own line','Connect the waste-heat branch without tying the lamps to military extraction again.',{requires:[flag('side-repairs-support')],at:{x:24,z:-12},choices:controls('side-repairs-lamp',{label:'接上独立余热支路，再试断主线',body:'主抽取线断开后灯仍亮着，备用照明通过了可复核的试验。',en:'Connect waste heat, then test with the main draw off',enBody:'The lamp stays on after the main draw is disconnected.'},{label:'把灯重新接回最大抽取总线',body:'这样会重复原来的超载。沿灯架下方标记找到独立支路。',en:'Reconnect the lamp to maximum extraction',enBody:'That repeats the old overload. Find the separate marked branch.'})}),
 side('side-repairs-settle','H01','把两处都修好的结果交给工匠','伊妲把原工单的“优先”改成“已完成”，布伦把备用灯交给轮班者。你选择把下一批余料先放公共工具台或撤离亭，结果都会公开登记。','Report both repairs complete','Both work orders are complete. Place the next supplies at the public bench or evacuation shelter.',{requires:[flag('side-repairs-lamp')],at:{x:24,z:12},experience:1900,gold:240,iron:18,runes:4,cores:1,choices:[choice('side-repairs-settle','tools','把余料放公共工具台','工位和采坑都已恢复，公共工具台获得了下一次修理的余料。','Store spare supplies at the shared bench','The shared bench holds supplies for the next repair.',['early:repairs-tools']),choice('side-repairs-settle','shelter','把余料放撤离亭','两处修复都已完成，撤离亭保留了紧急维护的余料。','Store spare supplies at the evacuation shelter','The shelter holds supplies for emergency maintenance.',['early:repairs-shelter'])]}),
 side('side-ledger-request','H01','塔克：更正押运簿的那一页','军械原账已经追回，矿工的名字却仍留在旧罪责栏。塔克请你找出被覆盖的旧货号，并保护愿意当面核验的人。','Tarek: Correct the escort ledger','The recovered ledger has not yet cleared the miners names. Verify the covered cargo number with a protected witness.',{requires:['field:arms-complete'],at:{x:-24,z:12},actor:'early-npc-ledger',actorModel:'npc-tarek'}),
 side('side-ledger-number','H04','从货箱铆钉下读出原始编号','新的矿工姓名刻在薄木片上，旧货号却压在铆钉下面。先比对两端编号，保留覆盖片作为证据。','Read the original number beneath the rivet','Compare both ends of the crate and preserve the overlaid name plate as evidence.',{requires:[flag('side-ledger-request')],at:{x:-24,z:12},choices:controls('side-ledger-number',{label:'保留覆盖片，记录铆钉下的旧编号',body:'两个货号连在同一批转运记录上，矿工姓名是后来加上的。',en:'Keep the overlay and record the original number',enBody:'Both numbers belong to one transfer; the miners names were added later.'},{label:'刮掉所有编号，只留矿工姓名',body:'删去编号就无法复核原账。保留覆盖片，回到铆钉两端核验。',en:'Erase the numbers and keep only the names',enBody:'The original ledger needs those numbers. Preserve both layers and try again.'})}),
 side('side-ledger-witness','H17','保护核验者走完原转运面','核验者要在废窑原转运面指认旧货位。清出新聚集的岩蝎后，站到他能同时看见原货位和退路的一侧，再保存证词。','Protect the verification at the kiln','Clear the new scorpions and preserve the account from a position with both cargo site and fallback visible.',{requires:[flag('side-ledger-number')],defeatIds:['early-ledger-a','early-ledger-b'],at:{x:24,z:12}}),
 side('side-ledger-settle','H01','在押运簿上公开更正姓名','原货号、覆盖片与现场证词已经吻合。先公开更正或先让矿工各持副本，都不改变同一份报酬。','Correct the names in the escort ledger','The cargo number, overlay and witness now agree. Publish the correction or distribute copies first.',{requires:[flag('side-ledger-witness')],at:{x:-24,z:12},experience:2100,gold:260,iron:18,runes:4,cores:1,choices:[choice('side-ledger-settle','public','先在山驿公开更正','塔克当众划去错误罪责，原姓名与更正日期同时保留，后来者能复查这次修正。','Publish the correction at the inn','The false accusation is struck through with its correction date retained.',['early:ledger-public']),choice('side-ledger-settle','copies','先把完整副本交给矿工','矿工各自保留证据，押运簿随后公开更正，任何一方都不能独自抹去记录。','Give the miners complete copies first','The miners retain copies before the public correction.',['early:ledger-copies'])]}),
];
const quest=(id:string,chapter:number,name:string,english:string,steps:string[]):EarlySideQuest=>{
 const result={id,chapter,name:message(id+'.name',name,english),reward:message(id+'.reward','经验、金币与分级培养补给；按各步真实来源结算','XP, gold and graded cultivation supplies from real step rewards'),steps};names.set(result,{label:id+'.name'});return result;
};
export const EARLY_SIDE_QUESTS:EarlySideQuest[]=[
 quest('side-lantern',1,'营地的第二盏灯','The Camps Second Lamp',['side-lantern-request','side-lantern-trail','side-lantern-lamp','side-lantern-settle']),
 quest('side-water',1,'让水轮重新转动','Turn the Wheel Again',['side-water-request','side-water-channel','side-water-turn','side-water-settle']),
 quest('side-valley',1,'侧谷不再封死','Keep the Side Valley Open',['side-valley-request','side-valley-tracks','side-valley-mark','side-valley-settle']),
 quest('side-repairs',2,'第一批修复完成以后','After the First Repairs',['side-repairs-request','side-repairs-support','side-repairs-lamp','side-repairs-settle']),
 quest('side-ledger',2,'更正押运簿的那一页','Correct the Escort Ledger',['side-ledger-request','side-ledger-number','side-ledger-witness','side-ledger-settle']),
];

/** Existing stories gain new physical follow-through without rewriting their
 * old receipts or requiring a previously rewarded ending to be claimed again. */
export const EARLY_EXISTING_SIDE_EVENTS:CampaignEventDef[]=[
 side('field-letter-safe-route','S19','归信：把回营路上的诱索卸下','近侧绳索通向难民道路，先从坡顶卡位卸掉受力，再把绳扣交给奥林保留。拆索不是劝他忘掉过去，而是让这一次可以安全回家。','Letter: Release the lure on the return road','Unload the rope from the upper anchor before removing the knot so this return can be safe.',{requires:['dg:letter-escort'],at:{x:-22,z:8},choices:controls('field-letter-safe-route',{label:'从坡顶卸载，再松开近侧绳扣',body:'绳索松下，回营路不再被拉向兽道。旧结由奥林自己保留。',en:'Unload from above before releasing the near knot',enBody:'The lure no longer pulls toward camp. Orin keeps the old knot.'},{label:'站在绳索下方硬拉',body:'受力方向朝着难民路，硬拉会把索头弹回去。先到坡顶卸载。',en:'Pull from beneath the loaded rope',enBody:'The rope would snap toward the refugee road. Unload it from above first.'})}),
 side('field-letter-family-plan','S06','归信：让艾娜决定接应方式','艾娜把回信折好，要求这次由她确认接应点。你可以先准备药棚或安排同行者，两种方式都尊重奥林自己回营。','Letter: Let Eina choose the reception','Prepare medical shelter or company for the return, while respecting Orins own decision.',{requires:['dg:letter-recipient'],at:{x:24,z:10},choices:[choice('field-letter-family-plan','shelter','先准备药棚，等他自己走回来','药棚准备好了，回信里没有逼迫或原谅的承诺，只有一个可以回来坐下的位置。','Prepare shelter and let him return himself','The shelter promises a place to rest, not forced forgiveness.',['early:letter-shelter']),choice('field-letter-family-plan','company','安排愿意同行的人去迎接','接应者先得到同意再出发，回营不再是奥林一个人的夜路。','Arrange agreed company for the return','A willing companion makes the return a shared road.',['early:letter-company'])]}),
 side('field-hunt-waterline','S08','退路：打开高于蚀痕的侧栏','侧栏的低扣已经被蚀痕覆盖，高扣仍在干燥位置。先沿上坡核对兽迹，再从高扣解除栏门，不把污染带进幼兽的通路。','Way out: Release the dry upper fence','Check the uphill tracks and release the dry upper latch rather than the corrupted low one.',{requires:['field:hunt-tracks'],at:{x:22,z:14},choices:controls('field-hunt-waterline',{label:'从上坡干燥高扣解除侧栏',body:'侧栏朝远离蚀痕的方向打开，幼兽可以沿干坡离开。',en:'Release the dry upper latch from the slope',enBody:'The gate opens away from the corruption.'},{label:'拉开被蚀痕覆盖的低扣',body:'低扣会把蚀痕带向通路。沿上坡找到干燥高扣，再试一次。',en:'Release the corrupted lower latch',enBody:'That would spread corruption onto the path. Find the dry upper latch.'})}),
 side('field-hunt-watch-post','S05','退路：把下一次封路的风险写进猎图','夜祈保留了你前次的处理方式。现在亲自把可通行线与不可设索处分别标在猎图架上，让后来者能够核验而不必重复封谷。','Way out: Mark where traps must not return','Mark the open route and no-trap area separately so later hunters can verify both.',{requires:['field:hunt-complete'],at:{x:-22,z:12},experience:100,gold:25,iron:2}),
 side('field-dawn-rubbing','S12','墓志：用侧光核验被覆盖的姓名','正面刻片只剩最后一笔，侧光还能看见被磨掉的姓氏。走到另一面记录凿痕，不根据后来涂写的战功替死者编造身份。','Epitaph: Verify the covered name in side light','Read the surviving cuts from the opposite angle instead of inventing an identity from later honours.',{requires:['field:dawn-record'],at:{x:-22,z:12},choices:controls('field-dawn-rubbing',{label:'记录原凿痕，把无法确认的部分留空',body:'姓名被核实的部分保留下来，不确定的部分明确留白。守墓人愿意继续找原名册。',en:'Keep verified cuts and leave uncertainty blank',enBody:'Verified letters remain, with uncertainty honestly marked.'},{label:'用最新战功名册补满所有空缺',body:'这份名册比原碑晚了许多年，不能填回原姓名。保留可核验部分即可。',en:'Fill every gap using the newest honours list',enBody:'That list is much newer than the stone and cannot supply the original name.'})}),
 side('field-dawn-bread','S03','墓志：给仍在纪念的人留一条回路','守墓人要把新核验的记录交给一直送面包的人。把原碑记录留在近侧匣中，只在公共栏留下获准公开的副本。','Epitaph: Leave a return path for the living','Preserve the original near the grave and publish only the copy agreed by those who still remember.',{requires:['dg:dawn-complete',flag('field-dawn-rubbing')],at:{x:-22,z:12},experience:120,gold:30,iron:2}),
 side('field-lamp-fallback','H03','灯不可熄：断开主线测试备用灯','备用灯已经扶正，但还要在主抽取线断开时验证。先隔离主线，确认灯亮，再把复位点交给下一班工匠。','Lamp: Test the backup with the main line off','Isolate the main draw, verify the lamp and record the reset for the next shift.',{requires:['dg:lamp-steady'],at:{x:-22,z:12},choices:controls('field-lamp-fallback',{label:'隔离主抽取，保留独立灯线',body:'灯仍然亮着，退路没有中断。下一班能够复现同样的试验。',en:'Isolate extraction and keep the independent lamp line',enBody:'The lamp remains on and the test is repeatable.'},{label:'只看灯亮就跳过断线试验',body:'这无法证明灯已经独立。先隔离主抽取，再读一次灯架的刻线。',en:'Skip isolation because the lamp is on',enBody:'That does not prove independence. Isolate the main draw and inspect again.'})}),
 side('field-lamp-spare','H01','灯不可熄：把备用灯交给值守者','布伦来到山驿后，把第一批备用灯摆在近侧台面。你把接线图移到远侧公共栏，确保下一个需要它的人不用先找到布伦。','Lamp: Share the spare lights at the inn','Place the wiring plan on the public board so the next worker need not find Bren first.',{requires:['dg:lamp-complete',flag('field-lamp-fallback')],at:{x:22,z:12},experience:240,gold:50,iron:4,runes:1}),
 side('field-arms-original-tag','H04','军械：保留被冒用姓名的原标签','货痕记录以后，再从另一侧核对原标签固定孔。保留木片和铆钉次序，避免只带走一份无法与原箱对上的抄件。','Armaments: Preserve the falsely named original tag','Compare the original fasteners and keep their order so the evidence still matches its crate.',{requires:['field:arms-tracks'],at:{x:22,z:14},choices:controls('field-arms-original-tag',{label:'记录两端铆钉次序，再取可拆副片',body:'副片能与原箱固定孔重新吻合，冒用姓名的证据可以复核。',en:'Record fastener order before taking the removable copy',enBody:'The copy can be matched back to the original crate.'},{label:'只折下写着姓名的中间一段',body:'中段脱离固定孔后无法与原箱对应。先保留完整次序再取副片。',en:'Break off only the named middle strip',enBody:'Without its fasteners the strip cannot be matched to the crate.'})}),
 side('field-arms-public-copy','H01','军械：把已经更正的货单留在山驿','追回军械不等于矿工已经不再背责。你把获准公开的货号副本固定在远侧公告栏，原账仍由持有人保管。','Armaments: Leave the corrected cargo copy at the inn','Publish the agreed cargo copy while the holder keeps the original ledger.',{requires:['field:arms-complete',flag('field-arms-original-tag')],at:{x:22,z:12},experience:260,gold:55,iron:4,runes:1}),
 side('field-bell-counterweight','H07','钟响：调整警铃的反向配重','两处钟声不是同一座钟。先按旧钟匠的叉纹找到近侧反向配重，再去阵列前核对它是否仍会误触发。','Toll: Adjust the alarms reversed counterweight','Follow the old fork mark to the near counterweight before checking the array response.',{requires:['field:bell-fork'],at:{x:22,z:14},choices:controls('field-bell-counterweight',{label:'把反向配重停在叉纹之间',body:'警铃不再因采掘震动自己摆动，真正的人为敲击仍能传到山驿。',en:'Set the counterweight between the fork marks',enBody:'Mining tremors no longer ring the alarm, but deliberate strikes still carry.'},{label:'把整个铃锤锁死',body:'锁死会连真正的撤离警报也一起抹掉。只调整反向配重。',en:'Lock the entire bell hammer',enBody:'That would remove real evacuation alarms too. Adjust only the counterweight.'})}),
 side('field-bell-record','H17','钟响：把第十三声留作可复核记录','米洛把停下的军列和仍可敲响的钟分别记下。把近侧校准片放回架上，再把公共调谐法留给后来者。','Toll: Preserve the thirteenth strike as a record','Keep the stopped march and working public bell as separate records, with a repeatable tuning method.',{requires:['field:bell-complete',flag('field-bell-counterweight')],at:{x:22,z:12},experience:300,gold:60,iron:4,runes:1}),
 side('side-forge-bench-test','H01','工坊：当面试用修复后的公共工具台','伊妲的优先工单已经结清。沿台面试用固定钳与安全卡销，再把可重复试验的方法挂在另一侧，而不是只说工坊开门了。','Workshop: Test the repaired public bench','Test the vice and safety pin, then leave repeatable instructions on the other side of the bench.',{requires:['chapter2-side:forge:complete'],at:{x:22,z:12},experience:320,gold:65,iron:5,runes:1}),
 side('side-orders-isolate-test','U1-07','炉卫：从只读侧实测控制隔离','封存核心或保存只读记录后，再从外侧试读一次。记录能够读取，控制口却仍隔离；不同意旧命令不需要重新启动炉卫。','Sentinel: Verify the read-only isolation','Test from the outer read side. The record is readable while the control port remains isolated.',{requires:['chapter2-side:orders:complete'],at:{x:22,z:12},experience:360,gold:70,iron:5,runes:1,choices:controls('side-orders-isolate-test',{label:'只读核验，保留控制隔离',body:'读取结束后隔离仍在，任何人都不能用这份记录再次下令。',en:'Verify read-only access and keep control isolated',enBody:'Isolation remains after reading. The record grants no command authority.'},{label:'为了确认记录先恢复控制口',body:'恢复控制不是读取的必要条件。回到外侧只读面即可核验。',en:'Restore control to test the record',enBody:'Control is unnecessary for reading. Use the outer read-only face.'})}),
 side('side-bridge-return-check','H07','桥前：沿已安排的近侧路线实走一遍','居民或货运优先安排已经记录。走到近侧回程牌核验净宽和会车点，保留另一类通行者的后续安排，不把近路当成已放下的主桥。','Bridge: Walk the assigned near-side return','Verify clear width and passing points while keeping the other route scheduled and the main bridge status honest.',{requires:['chapter2-side:bridge:complete'],at:{x:22,z:12},experience:340,gold:65,iron:5,runes:1}),
];

interface Investigation {id:string;chapter:1|2;area:string;name:string;english:string;lead:string;leadEn:string;action:string;actionEn:string;answer:string;answerEn:string;wrong:string;wrongEn:string;requires?:string[]}
/** Each discovery requires two separated control faces, not a single sign click. */
export const EARLY_INVESTIGATIONS:Investigation[]=[
 {id:'crossing-bell',chapter:1,area:'S02',name:'渡口的反向警铃',english:'The Crossings Reversed Alarm',lead:'近侧铃绳连到河堤，远侧铃锤却朝山路。先把断绳位置记下，再去远侧铃座核对方向。',leadEn:'Record the broken near rope, then inspect the far bell facing the mountain road.',action:'远侧铃锤上有朝河堤的旧箭头。沿旧箭头复位，警铃才不会把人引回兽道。',actionEn:'Restore the hammer along its old levee arrow so the alarm does not send people into the herd.',answer:'按旧箭头朝河堤复位',answerEn:'Restore it toward the levee',wrong:'把铃锤朝兽道转到底',wrongEn:'Turn it toward the herd road'},
 {id:'mill-pressure',chapter:1,area:'S07',name:'磨坊的第三道刻线',english:'The Mills Third Safety Mark',lead:'近侧石槽有三道水线，第三道被新木板遮住。记录低水位后，到另一侧读被遮住的限位。',leadEn:'Record low water at the near trough, then inspect the covered limit on the far side.',action:'第三线对应的是检修回退，不是最大出力。把限位锁在第三线以下再试转。',actionEn:'The third mark is the service fallback, not maximum output. Lock below it before testing.',answer:'锁在检修回退刻线以内',answerEn:'Lock inside the service fallback',wrong:'把闸门推到最大出力',wrongEn:'Push the gate to maximum output'},
 {id:'camp-nameplates',chapter:1,area:'S06',name:'没有被划掉的姓名',english:'Names That Remain',lead:'旧配给牌把姓名盖成了人数。拿近侧班次板与远处旧药包的签名核对，不把药包当作战利品。',leadEn:'Compare the shift board with signatures on the far medical packs without taking them.',action:'药包签名与旧班次吻合。保留两层记录，向营地登记台说明更正依据。',actionEn:'The signatures match the old shifts. Preserve both layers when recording the correction.',answer:'保留原姓名并附更正日期',answerEn:'Keep original names with a correction date',wrong:'刮掉姓名只留下人数',wrongEn:'Erase the names and keep the count'},
 {id:'ridge-trap',chapter:1,area:'S08',name:'猎栏上的第二个绳扣',english:'The Hunters Second Knot',lead:'近侧绳扣是新扎的，远侧旧扣已经能松开。先看清绳索受力方向，再从另一侧检修扣操作。',leadEn:'Check the rope load at the near knot, then approach the old release on the far side.',action:'只有远侧旧扣能卸掉受力。先松旧扣，再拆新索，避免封住幼兽的坡道。',actionEn:'Release the old loaded knot before removing the new line, keeping the slope open.',answer:'先卸旧扣受力，再拆新索',answerEn:'Unload the old knot before removing the new line',wrong:'直接拉紧新索封住坡道',wrongEn:'Tighten the new line across the slope'},
 {id:'detention-ink',chapter:1,area:'S09',name:'扣押令下的第二层墨迹',english:'The Orders Second Ink Layer',lead:'原令下方还有一层收工记录。先在近侧读清班次，再到侧光位置比较墨迹年代。',leadEn:'Read the near shift record, then compare ink layers from the side-light position.',action:'新墨把已收工改成待押运。应保存原令与两角度记录，而不是把最显眼的一层当作全部事实。',actionEn:'New ink changed released into detained. Preserve both angles of the original.',answer:'同时保存原件与侧光记录',answerEn:'Keep the original and side-light record',wrong:'只抄最上面新写的待押运',wrongEn:'Copy only the new detention line'},
 {id:'support-measure',chapter:1,area:'U1-03',name:'两段可折返的测距线',english:'Two Reversible Survey Lines',lead:'近侧测距线止于固定梯，另一段止于当前地面。分别实走两个端点，不能把未放下的梯当成通路。',leadEn:'Walk the two survey endpoints without treating the raised ladder as a usable route.',action:'两条线都能返回当前地面。只标记可实际折返的线路，把固定梯留作尚未开通的记录。',actionEn:'Mark only routes that return to the current floor and record the raised ladder as unavailable.',answer:'记录当前可折返的地面线',answerEn:'Record the reversible floor route',wrong:'把尚未放下的梯标成捷径',wrongEn:'Mark the raised ladder as a shortcut'},
 {id:'table-bread',chapter:1,area:'U1-04',name:'长桌两端的新面包',english:'Fresh Bread at Both Ends',lead:'桌上的面包和求援信都指向近日。先核对信日期，再在另一端记录每天送食物的人留下的记号。',leadEn:'Compare the letter date with fresh delivery marks at the other end of the table.',action:'每天的记号没有中断。记录仍然活着的人与近期需求，不用碑上的旧结论覆盖眼前事实。',actionEn:'The daily marks never stopped. Record the living people and current needs.',answer:'把近日求援与送食记录并列',answerEn:'Compare the recent appeal with food deliveries',wrong:'仅按旧墓碑判定桌边无人',wrongEn:'Dismiss the table using only the old grave'},
 {id:'return-tools',chapter:1,area:'S01-T6',name:'工位上成对的工具',english:'Tools Shared on Equal Terms',lead:'两套工具的编号被换成了同一个征工标记。先核对近侧归还单，再到远侧工具架分开登记。',leadEn:'Compare the return slip with the far tool rack before separating the two sets.',action:'工具有各自的持有人。先恢复各自编号，再登记愿意共用的部分，公共工位不等于没收。',actionEn:'Restore each owners number before recording voluntarily shared tools.',answer:'恢复持有人编号，再登记自愿共用',answerEn:'Restore ownership before recording shared tools',wrong:'把全部工具改成征用公物',wrongEn:'Mark every tool as requisitioned property',requires:['workers_returned']},
 {id:'inn-route',chapter:2,area:'H01',name:'山驿图上的两种箭头',english:'Two Arrows on the Inn Map',lead:'军械车和撤离者的箭头被画在同一条窄路。近侧核对车宽，再到远侧退路牌比较净宽。',leadEn:'Compare wagon width with the clear width of the far evacuation route.',action:'退路容得下人却容不下重车。分开标记两条路线，不把居民赶进军械车道。',actionEn:'The fallback fits people but not heavy wagons. Mark the routes separately.',answer:'居民走退路，重车留在承重路',answerEn:'Keep residents on the fallback and wagons on the heavy road',wrong:'让两队同时挤进窄路',wrongEn:'Send both groups down the narrow road'},
 {id:'seal-date',chapter:2,area:'H02',name:'封印背面的日期',english:'The Date Behind the Seal',lead:'近侧封蜡写着签发日，背面木牌记着班组成立日。分别观察两处，不拆毁封扣。',leadEn:'Inspect the issue date and the crew formation date without breaking the seal.',action:'班组晚于原令，说明封印曾被换过。把两种日期并列，不用新日期回填旧令。',actionEn:'The crew postdates the order. Preserve both dates rather than backdating the record.',answer:'并列两日期，保留换印疑点',answerEn:'Keep both dates and record the changed seal',wrong:'把原令日期直接改成新日期',wrongEn:'Rewrite the old order with the new date'},
 {id:'lamp-branch',chapter:2,area:'H03',name:'只需要一点余热的灯',english:'A Lamp That Needs Only Waste Heat',lead:'近侧灯线细而稳定，远侧军用抽取线粗且发热。沿两条管线各走一遍，确认它们不是一条总线。',leadEn:'Trace the thin lamp line and hot military extraction line as two separate branches.',action:'照明能独立接余热。先分线再关军用抽取，不能为了停机让矿道全黑。',actionEn:'Separate the waste-heat lamp branch before stopping military extraction.',answer:'保留灯线，断开军用抽取',answerEn:'Keep the lamp branch and stop military extraction',wrong:'两条管线一起拔掉',wrongEn:'Disconnect both lines together'},
 {id:'brake-return',chapter:2,area:'H04',name:'制动器的回退标记',english:'The Brakes Fallback Mark',lead:'近侧刻线写着承载，远侧刻线写着回退。实走两端确认后，才能在载荷仍在时选择动作。',leadEn:'Inspect the load and fallback marks at opposite brake ends before acting.',action:'先把制动卡入承载位，再沿回退线缓释，才能给井下保留可重试的操作。',actionEn:'Engage the load brake before releasing along the fallback line.',answer:'先承载制动，再沿回退缓释',answerEn:'Engage the load brake before controlled release',wrong:'把载荷直接推向无标记侧',wrongEn:'Push the load to the unmarked side'},
 {id:'hoist-latch',chapter:2,area:'H05',name:'井架两层安全锁',english:'The Hoists Two Safety Locks',lead:'近侧是停机卡位，远侧才是井口锁。两处都要看清，不能隔着井口操作。',leadEn:'Inspect the ground stop and the far shaft lock from their actual control positions.',action:'机器先停在卡位，再从本侧打开井锁。先开锁会让上方载荷继续移动。',actionEn:'Stop the machine in its ground lock before opening the shaft lock.',answer:'先停机固定，再开井锁',answerEn:'Lock the machine before opening the shaft',wrong:'保持转动直接开井锁',wrongEn:'Open the shaft while the hoist is moving'},
 {id:'witness-seat',chapter:2,area:'H06',name:'证词登记屋的空椅子',english:'The Empty Witness Chair',lead:'近侧登记栏只留岗位，远侧退路图却留着每个人的姓名。把两处核对，允许证人选择是否留下。',leadEn:'Compare job-only registration with named return routes and preserve each witness choice.',action:'当事人选择离开也可保留已同意的证词。登记的是证据范围，不是对人的扣押。',actionEn:'A witness can leave while preserving agreed testimony. Registration is not detention.',answer:'记录证词范围，保留离开权利',answerEn:'Record testimony scope and the right to leave',wrong:'把证人按岗位编号留在屋内',wrongEn:'Hold the witness under a job number'},
 {id:'alarm-splice',chapter:2,area:'H07',name:'警报线上的新接头',english:'A New Joint on the Alarm Line',lead:'近侧接头通值守屋，远侧新接头通军械场。先核对两端走向，再判断哪条线会把工人误报为入侵者。',leadEn:'Trace the watchhouse and new armaments alarm branches before identifying the false trigger.',action:'只隔离把工位连进军械警报的支路，公共警报仍可用于真正的撤离。',actionEn:'Isolate the false workshop branch while retaining the public evacuation alarm.',answer:'隔离错误支路，保留公共警报',answerEn:'Isolate the wrong branch and keep public alarms',wrong:'把公共警报与错误线一起切掉',wrongEn:'Cut every alarm branch'},
 {id:'bridge-load',chapter:2,area:'H08',name:'矿桥近岸的限载刻线',english:'The Bridges Near-Side Load Mark',lead:'近侧绞盘和远侧承重牌标注不同单位。先实走近岸控制面，再读同侧回程牌，不能把桥后当作捷径。',leadEn:'Inspect the near winch and return plate without pretending the unopened bridge is a shortcut.',action:'先按同侧手柄放桥，再按承重牌分批通行。桥未放下时不登记另一岸已经可达。',actionEn:'Lower the bridge from the near handle, then cross within the load limit.',answer:'按实际放桥状态登记通行',answerEn:'Record passage only after the bridge is lowered',wrong:'把未放的桥直接标成通路',wrongEn:'Mark the raised bridge as passable'},
 {id:'armory-seal',chapter:2,area:'H09',name:'武备台的双份封签',english:'The Armorys Two Seals',lead:'近侧封签说明奖包来源，远侧副签说明唯一领取。核对两处，再恢复已经松开的封扣。',leadEn:'Compare the reward-source seal and unique-claim copy before securing the loose clasp.',action:'同一首胜和同一武备台不因为读两张签而变成两份奖励。记录唯一来源，保留复查副本。',actionEn:'Two seals do not create two rewards. Preserve the unique source and a review copy.',answer:'登记同一唯一来源，不重复拆奖包',answerEn:'Record one unique source without another claim',wrong:'把副签当成第二份奖包',wrongEn:'Treat the copy as a second reward',requires:['m4_bridge_open']},
 {id:'oath-limits',chapter:2,area:'U1-06',name:'三誓阵被折起的半句',english:'The Folded Half of the Oath',lead:'第一面原刻说保护工位，另一面说明接触可以中止。两处都读完，才能恢复完整限制。',leadEn:'Inspect both the workshop protection clause and cancellation clause before restoring the oath.',action:'保留两条限制，现场错误允许重试。服从旧誓不意味着任何新命令都自动成立。',actionEn:'Keep both limits and retry errors. An old oath does not validate every new order.',answer:'合并保护与可中止两条原刻',answerEn:'Keep both protection and cancellation clauses',wrong:'删掉可中止，只留服从命令',wrongEn:'Delete cancellation and keep only obedience'},
 {id:'furnace-cold',chapter:2,area:'U1-07',name:'炉槽外侧的冷白刻线',english:'The Furnaces Outer White Mark',lead:'近侧温度线与外侧回退轮读数不同。分别核验后，确认回退轮不是重新加压的开关。',leadEn:'Compare near temperature marks and the outer fallback wheel, which is not a repressurisation switch.',action:'把回退轮停在隔离位，保留照明余热；不把炉中留守者当作供能材料。',actionEn:'Keep the fallback at isolation while retaining lamp heat, without treating the sentinel as fuel.',answer:'隔离抽取，保留可返回的余热支路',answerEn:'Isolate extraction and retain reversible lamp heat',wrong:'把回退轮强推到最大加压',wrongEn:'Force the fallback wheel to maximum pressure'},
 {id:'contact-stop',chapter:2,area:'U1-08',name:'接触台外的断开面',english:'The Contacts Outer Disconnect',lead:'接触面和断开面在两侧，必须实际走到断开面。先观察近侧灯线，再沿外侧走到冷白标记。',leadEn:'Walk from the contact face to the opposite disconnect, checking the lamp line on the way.',action:'断开的是接触，不是所有人的退路。确认声音停止、灯仍亮，才把中止方法写进记录。',actionEn:'Disconnect contact while keeping the route lit. Verify voice off and lamps on before recording.',answer:'断接触，保照明，实测可返回',answerEn:'Disconnect contact, retain lights and test the return',wrong:'切掉照明后声称接触已安全',wrongEn:'Cut the lights and call the contact safe'},
];
export const EARLY_EXPLORATION_EVENTS:CampaignEventDef[]=EARLY_INVESTIGATIONS.flatMap((d,index)=>{
 const first='explore-'+d.id+'-survey',last='explore-'+d.id+'-operate';
 return [
  side(first,d.area,d.name+' · 近侧核验',d.lead,d.english+' · Near inspection',d.leadEn,{requires:d.requires??[],at:{x:-20,z:-6},experience:0}),
  side(last,d.area,d.name+' · 远侧操作',d.action,d.english+' · Far control',d.actionEn,{requires:[flag(first)],at:{x:20,z:10},experience:d.chapter===1?90:260,gold:d.chapter===1?18:35,iron:d.chapter===1?2:3,...(index%3===0?{runes:1}:{}),choices:controls(last,{label:d.answer,body:'操作与两处可复查的刻线一致，现场状态已经保存；重访不会再次领取。',en:d.answerEn,enBody:'The operation matches both inspected marks. Its saved outcome cannot be claimed again.'},{label:d.wrong,body:'这与近侧核验的信息不符。保留当前进度，重新检查两处刻线后可重试。',en:d.wrongEn,enBody:'That conflicts with the near inspection. Keep your progress and inspect both marks before retrying.'})}),
 ];
});

interface EarlyPack {area:string;requires:string[];enemies:EnemySpawn[]}
const pack=(area:string,requires:string[],prefix:string,templateId:string,level:number):EarlyPack=>({area,requires,enemies:[{id:'early-'+prefix+'-a',kind:'raider',templateId,contentId:templateId,level,x:-24,z:18},{id:'early-'+prefix+'-b',kind:'raider',templateId,contentId:templateId,level,x:-19,z:19}]});
const pacingPack=(area:string,eventId:string,requires:string[],level:number,at:Point,templates:string[]):EarlyPack=>({
 area,requires,enemies:templates.map((templateId,index)=>({
  id:`early-pacing-${eventId}-${index+1}`,kind:'raider',templateId,contentId:templateId,level,
  x:at.x+(index%3-1)*6,z:at.z+Math.floor(index/3)*15,
 })),
});
const pacingPacks:Record<string,EarlyPack>={};
export function pacingFightEnemies(eventId:string):readonly EnemySpawn[]{
 return pacingPacks[eventId]?.enemies??[];
}
export function validatePacingFightProgress(receipts:Record<string,string|number|boolean>):void {
 for(const [eventId,fight] of Object.entries(pacingPacks)){
  const resolved=`campaign:${eventId}`;
  if(receipts[resolved]===true&&fight.enemies.some(enemy=>receipts[`kill:${fight.area}:${enemy.id}`]!==true))throw new Error('章节狩猎缺少真实击杀凭证');
 }
}
export const EARLY_CONTENT_PACKS:EarlyPack[]=[
 pack('S19',[flag('side-lantern-request')],'lantern','BEAST_DUSK_HOUND',6),
 pack('S07',[flag('side-water-request')],'water','BEAST_CAVE_SPIDER',6),
 pack('S08',[flag('side-valley-request')],'valley','BEAST_RED_FANG',7),
 pack('H04',[flag('side-repairs-request')],'repairs','BEAST_CAVE_SPIDER',14),
 pack('H17',[flag('side-ledger-number')],'ledger','BEAST_ROCK_SCORPION',16),
];
const packsByEnemy=new Map(EARLY_CONTENT_PACKS.flatMap(p=>p.enemies.map(enemy=>[enemy.id,p] as const)));
const packsByArea=new Map<string,typeof EARLY_CONTENT_PACKS>();
for(const pack of EARLY_CONTENT_PACKS){
 let packs=packsByArea.get(pack.area);
 if(!packs){packs=[];packsByArea.set(pack.area,packs);}
 packs.push(pack);
}
export function earlyEnemyActive(id:string,flags:Record<string,boolean>){
 const pack=packsByEnemy.get(id);
 return !pack||pack.requires.every(key=>flags[key]);
}
export function earlyPendingSpawns(area:AreaDef,flags:Record<string,boolean>,receipts:Record<string,string|number|boolean>,enemies:readonly {id:string;hp?:number;respawnSeconds?:number}[],result:EnemySpawn[]=[]):EnemySpawn[]{
 result.length=0;
 const packs=packsByArea.get(area.id);
 if(!packs)return result;
 let capacity:number|undefined;
 // Check the combat budget only when an enabled pack has an enemy to spawn.
 for(const pack of packs){
  if(!earlyEnemyActive(pack.enemies[0].id,flags))continue;
  const start=result.length;
  for(const enemy of pack.enemies){
   if(!enemies.some(current=>current.id===enemy.id)&&receipts[`kill:${area.id}:${enemy.id}`]!==true)result.push(enemy);
  }
  const pending=result.length-start;
  if(!pending)continue;
  if(capacity===undefined){
   let fixedAlive=0;
   for(const enemy of enemies)if(!enemy.respawnSeconds&&(enemy.hp===undefined||enemy.hp>0))fixedAlive++;
   capacity=Math.max(0,8-fixedAlive);
  }
  if(pending>capacity)result.length=start;
  else capacity-=pending;
  if(capacity===0)break;
 }
 return result;
}
const clearAt=(area:AreaDef,p:Point,radius=1.6)=>Math.abs(p.x)<area.width/2-5&&Math.abs(p.z)<area.depth/2-5&&![...area.obstacles,...area.buildings].some(o=>Math.abs(p.x-o.x)<o.width/2+radius&&Math.abs(p.z-o.z)<o.depth/2+radius)&&area.exits.every(e=>Math.hypot(p.x-e.x,p.z-e.z)>3)&&Math.hypot(p.x-area.spawn.x,p.z-area.spawn.z)>2.5;
/** These workstations were checked against the actual fixed follow camera.
 * A building's painted card extends far outside its logical collision box. */
const STATE_COURTYARD_POINTS:Record<string,Point>={
 'side-water-turn':{x:0,z:-4},'side-lantern-lamp':{x:0,z:-4},
 'side-forge-bench-test':{x:-12,z:-4},'side-repairs-settle':{x:12,z:-4},'side-ledger-settle':{x:0,z:10},
 'side-water-request':{x:6.3,z:1.65},'side-water-settle':{x:3.6,z:2.75},
 'explore-return-tools-survey':{x:-3.1,z:3.4},'explore-return-tools-operate':{x:7.25,z:4.0},
 'field-lamp-fallback':{x:-12,z:-14},'side-repairs-lamp':{x:12,z:-14},

};
export function earlyStateCutoutClear(area:AreaDef,p:Point):boolean {
 // Mirrors FlatWorldLayers' facing-card span for positionCamera's (15,20,18)
 // bearing. Keep a two-metre apron for the device, player and approach point.
 const length=Math.hypot(15,20,18),flat=Math.hypot(15,18),rx=18/flat,rz=-15/flat,ux=-15*20/(flat*length),uz=-18*20/(flat*length),uy=flat/length;
 return area.buildings.every(building=>{
  const dx=p.x-building.x,dz=p.z-building.z,across=dx*rx+dz*rz,up=dx*ux+dz*uz;
  const angle=(building.rotation??0)*Math.PI/180,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  const w=building.width*c+building.depth*s,d=building.depth*c+building.width*s;
  const cardWidth=Math.abs(rx)*w+Math.abs(rz)*d,cardHeight=uy*building.height+Math.abs(ux)*w+Math.abs(uz)*d;
  return Math.abs(across)>cardWidth/2+2||up<-2||up>cardHeight+2;
 });
}
function freePoint(area:AreaDef,desired:Point,occupied:Point[],stateProp=false):Point {
 const candidates=[desired];for(let r=3;r<=50;r+=3)for(let a=0;a<16;a++)candidates.push({x:desired.x+Math.cos(a*Math.PI/8)*r,z:desired.z+Math.sin(a*Math.PI/8)*r});
 const found=candidates.find(p=>clearAt(area,p)&&(!stateProp||earlyStateCutoutClear(area,p))&&occupied.every(other=>Math.hypot(p.x-other.x,p.z-other.z)>3));
 if(!found)throw new Error('No safe early-content point: '+area.id);occupied.push(found);return found;
}
/** Install after the ordinary campaign and ecology. Packs stay dormant until
 * their saved trigger, and their static identities remain available to saves. */
export function installEarlyChapterContent(areas:Record<string,AreaDef>):void {
 const all=[...EARLY_SIDE_EVENTS,...EARLY_EXISTING_SIDE_EVENTS,...EARLY_EXPLORATION_EVENTS];
 for(const area of Object.values(areas)){
  const authored=new Set(all.filter(def=>def.area===area.id).map(def=>'event-'+def.id));
  const occupied:Point[]=area.objects.filter(object=>!authored.has(object.id)).map(object=>({x:object.x,z:object.z}));
  for(const def of all.filter(def=>def.area===area.id)){
   const object=area.objects.find(o=>o.action==='campaign_event'&&o.eventId===def.id);if(!object)continue;
   const desired=STATE_COURTYARD_POINTS[def.id]??def.at??object;
   const at=area.kind==='interior'&&STATE_COURTYARD_POINTS[def.id]?desired:freePoint(area,desired,occupied,isEarlyStateProp(def.id));Object.assign(object,at);def.at={...at};
  }
  for(const p of EARLY_CONTENT_PACKS.filter(p=>p.area===area.id))for(const enemy of p.enemies){
   if(area.enemies.some(e=>e.id===enemy.id))continue;
   const protectedPoints=[...area.exits,...area.objects.filter(object=>object.actor||object.action==='checkpoint')];
   const candidates:Point[]=[enemy];for(let r=3;r<=60;r+=3)for(let a=0;a<16;a++)candidates.push({x:enemy.x+Math.cos(a*Math.PI/8)*r,z:enemy.z+Math.sin(a*Math.PI/8)*r});
   const at=candidates.find(point=>clearAt(area,point)&&Math.hypot(point.x-area.spawn.x,point.z-area.spawn.z)>16&&protectedPoints.every(safe=>Math.hypot(safe.x-point.x,safe.z-point.z)>=10)&&area.enemies.every(other=>Math.hypot(other.x-point.x,other.z-point.z)>3.5));
   if(!at)throw new Error('No safe early-content enemy: '+area.id+'/'+enemy.id);
   Object.assign(enemy,at);area.enemies.push(enemy);
  }
 }
}

const text=registerEarlyChapterText(messages);
for(const [def,keys]of names){(def as {label?:string;name?:string}).label!==undefined?(def as CampaignEventDef).label=text(keys.label,{},'zh-CN'):(def as EarlySideQuest).name=text(keys.label,{},'zh-CN');if(keys.description)(def as CampaignEventDef).description=text(keys.description,{},'zh-CN');if(keys.objectiveHint)(def as CampaignEventDef).objectiveHint=text(keys.objectiveHint,{},'zh-CN');}
