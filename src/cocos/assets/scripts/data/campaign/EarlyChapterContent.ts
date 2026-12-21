import type {AreaDef,EnemySpawn,Point} from '../../core/Contracts';
import type {CampaignEventDef,CampaignChoiceDef} from './CampaignEvents';
import {registerEarlyChapterText,type EarlyChapterMessage} from '../../campaign/locales/EarlyChapterText';
import {isEarlyStateProp} from '../../campaign/common/EarlyChapterState';
import {CHAPTER_EXPEDITIONS,expeditionClueId,expeditionEventId,expeditionPoint} from '../chapters/chapter-02/ChapterExpeditions';
import {HIGHLAND_FRONT_IDA,HIGHLAND_FRONT_TAREK,HIGHLAND_RETURN_DRILL,HIGHLAND_RETURN_ROTATION,highlandMainStoryDescription} from '../chapters/chapter-02/MainBossStory';
import {BORDER_FOREMAN,MAIN_STORY_BOSS_PACKS} from '../chapters/MainStoryBosses';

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
const main=(...args:Parameters<typeof event>)=>event(...args);
const side=(...args:Parameters<typeof event>)=>{const result=event(...args);result.optional=true;return result;};
const controls=(id:string,correct:{label:string;body:string;en:string;enBody:string},wrong:{label:string;body:string;en:string;enBody:string}):CampaignChoiceDef[]=>[
 choice(id,'safe',correct.label,correct.body,correct.en,correct.enBody),
 choice(id,'retry',wrong.label,wrong.body,wrong.en,wrong.enBody,[],true),
];

/** Main-route actions supplement the ten stable Journey task receipts. */
export const EARLY_MAIN_EVENTS:CampaignEventDef[]=[
 main('c2-front-voices','H01','问清末班工匠去了哪里','伊妲：「熔镜事故那晚，我在驿门接人。末班有两个名字没人应。」\n塔克：「我签的是车数，交回来的报告上却写着『全部离场』。」布伦把驿图转过来，点了点工位和军械共用的线路：「灯一灭，末班的人怎么走？」','Find out what happened to the last shift','Ida: “I met the evacuees at the inn the night the mirror failed. Two people on the last shift never answered.”\nTarek: “I signed for the wagons. The report that came back said ‘all clear.’” Bren turns the map and traces the power line shared by the workshop and the armory. “How were they supposed to get out when the lights died?”',{requires:['journey:task:highland-front'],at:{x:22,z:-12},choices:[
  choice('c2-front-voices','ida','请伊妲带上撤离名册','伊妲圈出末班两个空格：「交接岗留过一盏灯。去问守灯的人。」','Ask Ida to bring the evacuation list','Ida circles two blanks on the last shift. “The handover post kept a lamp lit. Ask the person who tended it.”',[HIGHLAND_FRONT_IDA]),
  choice('c2-front-voices','tarek','请塔克带上他签过的事故报告','塔克把报告折到签名那一页：「我跟你走。那晚漏问的话，到了路口我来问。」','Ask Tarek to bring the report he signed','Tarek folds the report open at his signature. “I’ll go with you. At the road I’ll ask what I should have asked that night.”',[HIGHLAND_FRONT_TAREK]),
 ]}),
 main('c2-order-seal','H01','比对征用令的日期与封印','征用令上的班组印记晚于签发日期。保留封扣和两个日期，才能在路口问清是谁改了报告。','Compare the order date and seal','The crew’s seal was made after the order was issued. Keep the seal and both dates so the road watch can identify the amendment.',{requires:[flag('c2-front-voices')],at:{x:-24,z:-8},descriptionFor:flags=>highlandMainStoryDescription('c2-order-seal',flags),choices:controls('c2-order-seal',{label:'保留封扣，分别记录两处日期',body:'封扣和两个日期都留了下来。布伦指出押运车的交接点，叫你去找当晚留守的人。',en:'Preserve the seal and record both dates',enBody:'Both dates and the seal survive intact. Bren marks the wagon handover and tells you who was on watch.'},{label:'先撕去错印再核对',body:'伊妲按住纸角：「这是末班的章。刮了它，谁都能说那页早就写好了。」',en:'Tear off the mistaken stamp first',enBody:'Ida presses down the corner. “That was the last shift’s seal. Scrape it off and anyone could claim the entry was written before the accident.”'})}),
 main('c2-order-road','H02','在交接路口核验原令','拾荒兽围着一辆熄火的货车。清出道路后，和当晚留守的工匠核对新封泥、出车时间和漏记的两个人。','Verify the order at the handover road','Scavengers circle an abandoned wagon. Clear the road, then ask the worker on watch about the new seal, when the wagon left, and the two people missing from the report.',{requires:[flag('c2-order-seal')],defeatIds:['early-order-a','early-order-b'],at:{x:22,z:-12}}),
 main('c2-stop-west','H03','先断开西侧过载镜组','西侧镜架的红色读数来自军用抽取线，出口灯只需要少量余热。先断开军用抽取，再固定镜架，避免让整个撤离通道陷入黑暗。','Disconnect the west military draw','The military circuit is overloaded, while the exit lamps need only waste heat. Disconnect the military draw first.',{requires:['journey:task:highland-workers'],at:{x:-22,z:8},choices:controls('c2-stop-west',{label:'切断军用抽取，保留出口照明',body:'过载读数下降，出口灯仍然亮着。工匠可以沿灯架离开。',en:'Disconnect military extraction and keep the exit lights',enBody:'The overload falls while the exit lights remain on.'},{label:'把军用和照明总线同时切断',body:'工位会失去全部照明。先按管线标记分开两条支路，再重新操作。',en:'Cut both power branches at once',enBody:'That would darken the evacuation route. Separate the two marked branches first.'})}),
 main('c2-stop-east','H03','从另一侧确认工位已经停稳','西侧停机后，走到东侧读取残余压力。把释放轮停在回退刻线，不追求把压力强行压到零；工位必须还能安全恢复。','Verify the workshop from the east','Read the residual pressure from the other side and stop at the reversible mark rather than forcing it to zero.',{requires:[flag('c2-stop-west')],at:{x:24,z:12}}),
 main('c2-witness-safe','H06','把证人交给他认可的接应者','证人拒绝再被当作征用名单的一项。请他自己核对接应者，确认能从同一条路返回，再交出你记录的口述副本。','Let the witness choose the receiving party','Ask the witness to verify the receiving party and return route before sharing a copy of the testimony.',{requiresReceipts:{'chapter2:quarry-rescue:choice':'witness'},at:{x:22,z:-10},sets:[flag('c2-witness-safe'),'early:main-c2-evidence-safe']}),
 main('c2-ledger-safe','H07','让货签在现场得到公开核验','货签记着不存在的班次和同一批被重复征用的工具。把副本给工匠保留，再让前哨值守者核对原件，不要求销毁证据才放行。','Verify the cargo tags openly','Let the workers keep a copy, then compare the tags with the outposts records without destroying the evidence.',{requiresReceipts:{'chapter2:quarry-rescue:choice':'ledger'},at:{x:-24,z:10},sets:[flag('c2-ledger-safe'),'early:main-c2-evidence-safe']}),
 main('c2-post-settle','H07','前哨放行以后仍要有人接应','无论你通过交涉、切警报还是战斗进入前哨，留在近侧的人仍需要明确去向。把撤离人数与封存军械分开登记，再恢复一条回程线。','Settle the outpost after passage','After parley, sabotage or battle, separate the evacuation list from sealed armaments and reopen a return line.',{requires:['journey:task:highland-ridge'],at:{x:24,z:12},choices:[choice('c2-post-settle','people','先安排居民接应，再封存军械','近侧居民有了不穿过军械场的接应点。军械另行封存，不再混入人员名单。','Arrange reception before sealing the armaments','Residents have a receiving point away from the armaments yard.',['early:post-people']),choice('c2-post-settle','isolate','先隔离异常军械，再开放接应线','异常军械被隔离在值守者看得到的位置，居民沿另一侧返回。两条记录都保留。','Isolate unstable armaments before opening reception','Armaments are isolated under observation while residents use the other route.',['early:post-isolate'])]}),
 main('c2-command-source','H07','查清谁在停机后要求继续抽取','布伦从石柜里找到两份记录。旧刻写着「留出口灯，人员先行。外侧可以中止接触」。事故报告在「全部离场」后添了「继续抽取」，用的正是路口核过的末班印。\n塔克指着自己的签名：「这句话让值守的人继续拉电。把我的签名和旧刻一起抄下来。」','Find who ordered extraction to continue','Bren finds two records in the cabinet. The old engraving reads, “Keep the exit lamps lit. People leave first. Contact can be ended from outside.” The accident report adds “continue extraction” after “all clear,” under the seal checked at the road.\nTarek points to his own signature. “The watch kept the power on because of that line. Copy my signature alongside the old order.”',{requires:[flag('c2-post-settle')],at:{x:-22,z:-8},choices:controls('c2-command-source',{label:'把旧刻和带签名的加注一并抄下',body:'伊妲抄下旧刻上的撤离和中止条件。塔克在自己的签名旁补上末班漏记的两个人。布伦说，照旧刻的限制去试三誓阵。',en:'Copy the engraving and the signed amendment',enBody:'Ida copies the old evacuation and withdrawal terms. Tarek adds the two omitted names beside his signature. Bren will test those terms at the array.'},{label:'只摘下「继续抽取」那一句',body:'布伦指向两处刻痕：「那句是后来加的。再看看旧刻，三誓阵认的是上面原有的命令。」',en:'Copy only “continue extraction”',enBody:'Bren points between the two records. “That was added later. Read the old engraving again. The array answers to the orders cut there.”'})}),
 main('c2-oath-aftermath','U1-06','让阵列停止后的现场回应选择','停机或战斗都已经解决了阵列。现在确认工位照明、通道与旧记录仍能分别保存，避免把击败守卫当作完成所有善后。','Inspect the array after resolution','After shutdown or battle, preserve the lighting, passage and records as separate outcomes.',{requires:['journey:task:highland-oath'],at:{x:22,z:-8},choices:[choice('c2-oath-aftermath','seal','封住危险供能，保留通道','危险的抽取线被封住，工位通道仍可折返，旧记录保存在只读侧。','Seal the unsafe draw while retaining passage','Unsafe extraction is sealed, with passage and read-only records retained.',['early:oath-sealed']),choice('c2-oath-aftermath','record','保留隔离的只读供能记录','你保留只读记录，同时把控制侧隔离；这份记录不授予任何人的控制权。','Keep isolated read-only power records','The control side is isolated. Read-only records grant no control over the sentinels.',['early:oath-read-only'])]}),
 main('c2-pressure-return','U1-07','从退路核验泄压能否真正回退','泄压后沿侧廊走到回退轮，分别核验关闭与恢复两道刻线。中止不会伤害工位，也不会把留守者重新锁进炉内。','Test pressure recovery from the fallback','Walk to the return wheel and verify shutdown and restoration marks without trapping anyone in the furnace.',{requires:['u107_furnace_stopped',flag('c2-oath-aftermath')],at:{x:24,z:12}}),
 main('c2-contact-failsafe','U1-08','试拉外闸，让出口灯继续亮','核心重复了旧名册上的错字。伊妲收起纸，请你在外侧试拉闸柄，看看声音能否停下、出口灯能否继续亮。','Test the outside lever and keep the lamps lit','The core repeats a misspelled name from the old roll. Ida asks you to pull the outside lever and check that the voice stops while the exit lamps stay lit.',{requires:['m4_contact'],at:{x:24,z:12},descriptionFor:flags=>highlandMainStoryDescription('c2-contact-failsafe',flags),choices:[
  choice('c2-contact-failsafe','pause','拉闸结束接触，暂不约下次','闸柄落下。那个名字只念到一半，出口灯还亮着。伊妲合上记录簿，把排期那格留空。','End contact and leave the next session unscheduled','The lever drops. The name cuts off halfway through while the exit lamps stay lit. Ida closes the log with the next session blank.',['early:contact-paused']),
  choice('c2-contact-failsafe','consent','拉闸结束接触，下次到场后重新问过每个人','闸柄落下，声音停了，出口灯还亮。布伦在下一页写下：「有人喊停，外闸照拉。要重开，先问过每个人。」','End contact and ask for everyone’s consent next time','The lever drops. The voice stops and the exit lamps stay lit. Bren writes, “If anyone calls stop, pull the outside lever. Ask everyone before opening contact again.”',['early:contact-consent']),
 ]}),
 main('c2-inn-return','H01','更正事故记录，交接外闸钥匙','塔克带回那份写着「全部离场」的原报告，伊妲逐行读回撤离名单。布伦把外闸钥匙放到桌上，等你和大家定下值守的人。','Correct the accident record and hand over the outside key','Tarek brings back the original “all clear” report and Ida reads back the evacuation roll. Bren sets the outside gate key on the table and waits for everyone to agree who keeps it.',{requires:[flag('c2-contact-failsafe'),flag('c2-pressure-return'),'early:main-c2-evidence-safe'],at:{x:22,z:-12},descriptionFor:flags=>highlandMainStoryDescription('c2-inn-return',flags),experience:1600,gold:220,iron:16,runes:4,cores:1,choices:[
  choice('c2-inn-return','rotation','请伊妲和塔克先排起双人轮班','伊妲和塔克各守一处，任何一人都可以叫停。布伦看着他们交接了第一班钥匙。','Put Ida and Tarek on the first shared watch','Ida and Tarek watch separate posts and either can call a stop. Bren oversees the first handoff of the key.',[HIGHLAND_RETURN_ROTATION]),
  choice('c2-inn-return','drill','让守灯人保管钥匙，请她和女儿带大家演练','守灯人拿走钥匙。她女儿报灯号，塔克试闸，伊妲沿还亮着的灯清点回程的人。','Give the key to the lamplighter and let her family lead a drill','The lamplighter takes the key. Her daughter calls the signal, Tarek tests the lever, and Ida counts everyone along the lit return route.',[HIGHLAND_RETURN_DRILL]),
 ]}),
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

const fieldPoint=(id:string,area:string,after:string,at:Point,zh:[string,string],en:[string,string],control?:[Parameters<typeof controls>[1],Parameters<typeof controls>[2]])=>
 main(id,area,...zh,...en,{requires:[after],at,...(control?{choices:controls(id,...control)}:{})});

/** Short field actions connect the active fronts and the evacuation work. */
EARLY_MAIN_EVENTS.push(
 fieldPoint('c2-field-cargo','H11',flag('c2-order-road'),{x:-26,z:-12},['查铁契公署的两套货号','路口原令写的是器械，公署却把轮值工匠列进了同一批次。核对外墙货牌，追查交接簿。'],['Read the two freight numbers','The order lists machines. The yard tags put workers in the same shipment. Read the tags before checking the register.']),
 fieldPoint('c2-field-yard','H11',flag('c2-field-cargo'),{x:26,z:12},['清出公署交接院，保留原簿','在交接院击退看守与游荡兽，再比对原簿的空栏和实际货位。把工匠从器械转运项中分开。'],['Secure the contract yard and retain the register','Clear the guards and wildlife, then compare empty ledger entries with the marked bays. Separate workers from machinery transfers.']),
 fieldPoint('c2-field-hoist-mark','H05','journey:task:highland-hunt',{x:-23,z:11},['沿井架读停机卡位','抬升回程仍被载荷压着。先观察近侧停机刻线，再绕到井口侧检查避让槽。'],['Inspect the hoist stop mark','The return path is still loaded. Read the near stop mark before checking the recess at the shaft.']),
 fieldPoint('c2-field-hoist','H05',flag('c2-field-hoist-mark'),{x:24,z:-12},['打开封炉矿井的检修面','击退井架下的兽群和矿械，确认载荷已停在白线，再开放井侧检修面。'],['Open the mine service landing','Drive off the beasts and machinery. Confirm that the load rests within the white line before opening the service landing.'],[
  {label:'先落卡销固定载荷，再开检修面',body:'载荷固定，检修面朝远离井口的一侧打开。',en:'Pin the load, then open the service landing',enBody:'The load is pinned and the landing opens away from the shaft.'},
  {label:'先打开检修面，再尝试卡住载荷',body:'载荷仍在移动。先用白线旁的卡销固定。',en:'Open the landing before pinning the load',enBody:'The load is still moving. Secure the pin beside the white mark first.'},
 ]),
 fieldPoint('c2-field-beacon-mark','H14','early:main-c2-evidence-safe',{x:-24,z:-9},['找到岩林中断掉的路标','从工匠留下的记号找到受损的避难方向牌。油灯还亮着，破坏集中在支路接头。'],['Find the broken sign in the ridge woods','Follow the workers marks to the shelter sign. Its lamp still works. The damage is at the branch fitting.']),
 fieldPoint('c2-field-beacon','H14',flag('c2-field-beacon-mark'),{x:24,z:13},['清理岩林岔口并复位路标','清除岔口的两群游荡怪，转回受损的路标，给撤离者留出避开军车的方向。'],['Clear the ridge junction and reset the sign','Clear both groups of wildlife. Turn the damaged sign back so evacuees can avoid the army wagons.']),
 fieldPoint('c2-field-carving','H13',flag('c2-field-beacon'),{x:-24,z:-11},['从风蚀石廊读第一段誓文','新令牌只抄了高处的末行。沿保护工匠的原刻寻找下半段，记下证据的石面位置。'],['Read the first oath in the wind-cut gallery','The new token quotes only the upper line. Record the original worker-protection clause and where it is carved.']),
 fieldPoint('c2-field-inscription','H13',flag('c2-field-carving'),{x:24,z:12},['清出石廊远端，完成誓文拓记','击退远端游荡群，从背风面拓下能中止接触的原文，另记现代供能批注。'],['Clear the far gallery and copy the oath','Drive off the wildlife. Copy the original right to end contact and record the modern power annotation separately.']),
 fieldPoint('c2-field-supply','H12',flag('c2-field-inscription'),{x:-24,z:12},['核对北岗的临时军需签','同一箱零件在北岗签成了两班矿工。读出两个出发点，去装卸面保住原签。'],['Check the north-post freight tags','One crate has been logged as two mining crews. Read both dispatch points and recover the original tags at the loading yard.']),
 fieldPoint('c2-field-outpost','H12',flag('c2-field-supply'),{x:24,z:-12},['清出北岗装卸面，留下公开副本','击退装卸面警戒组和附近游荡兽，核对铆钉下的原号，把证据抄在值守台。'],['Clear the north-post loading yard and leave a public copy','Defeat the yard guard and nearby wildlife. Match the riveted number and leave a copy with the watch.']),
 fieldPoint('c2-field-rope-mark','H15',flag('c2-command-source'),{x:-24,z:-12},['看清吊崖货索和撤离索','两条索在崖边交叉，只有靠山一条留有独立锚扣。标出受力方向，再去远端固定撤离索。'],['Distinguish the freight and evacuation ropes','The two lines cross at the cliff. Only the uphill line has a separate anchor. Read the load direction before securing the far end.']),
 fieldPoint('c2-field-rope','H15',flag('c2-field-rope-mark'),{x:24,z:13},['夺回远端锚扣，接上撤离索','清理堵在吊崖锚点的怪群并打退巡逻兵。使用独立锚扣，把撤离索从货索上解开。'],['Clear the far anchor and secure the evacuation line','Clear the creatures and drive off the patrol. Secure the evacuation line to its independent anchor.']),
 fieldPoint('c2-field-roadpost','H16',flag('c2-field-rope'),{x:-24,z:12},['沿古道路碑核对送令方向','路碑的老刻线指向回程，补画的新箭头却指向废窑。保留两重描线，沿新线找供能分支。'],['Read the dispatch directions on the old road','The original road mark points back, while the new arrow points to the kiln. Record both and trace the new power branch.']),
 fieldPoint('c2-field-kiln-intake','H17',flag('c2-field-roadpost'),{x:-22,z:-15},['观察废窑新旧两条引火槽','冷灰覆盖着旧槽，新槽还残留军用抽取的红渣。沿残渣找源头，保留旧槽供回撤照明。'],['Compare old and new kiln channels','The old channel holds cold ash. Red slag marks the military branch. Trace it while preserving the old lighting line.']),
 fieldPoint('c2-field-kiln','H17',flag('c2-field-kiln-intake'),{x:24,z:-12},['击退东窑敌群，封存抽取支线','在东侧清出窑口兽群和控制面。把新支线封在红线外，带着证据从古道回撤。'],['Clear the east kiln and isolate extraction','Clear the wildlife and control point on the east side. Seal the new branch outside the red mark and take the evidence back along the old road.']),
 fieldPoint('c2-field-road-return','H16',flag('c2-field-kiln'),{x:22,z:-10},['更新古道的回撤记号','带回东侧接头实样，划清已停机的窑口与北侧兽穴。把可回撤的一侧留给后面的工匠。'],['Update the old roads return marks','Bring back the east junction sample. Mark the shut kiln and the northern den separately so workers can take the safe return.']),
 fieldPoint('c2-field-winch-mark','U1-09','u107_furnace_stopped',{x:-24,z:-10},['到悬链井核对回程井标','炉槽已降压。沿旧工作道到悬链井，先看负载牌与应急照明，找出不会重新加压的回程。'],['Check the return marks at the winch shaft','The furnace is depressurised. Read the shaft load plate and emergency lamps before opening a route that leaves it that way.']),
 fieldPoint('c2-field-winch','U1-09',flag('c2-field-winch-mark'),{x:24,z:12},['清出悬链井，试开回程拉杆','清理井台的巡检机与野兽，再试开回程拉杆，确认照明保持、旧炉读数不升。'],['Clear the winch platform and test its return lever','Clear the machines and wildlife, then test the return lever. Check that the lamps stay on and furnace pressure stays down.'],[
  {label:'接应急余热线，再轻拉回程杆',body:'灯亮，回程杆可动，旧炉没有重新加压。',en:'Connect emergency heat and ease the return lever',enBody:'The lamp stays on, the lever moves, and furnace pressure holds.'},
  {label:'重新接通炉压，强行拉开回程杆',body:'炉压开始上升。松杆，切换到应急余热线。',en:'Reconnect furnace pressure and force the lever',enBody:'Pressure begins to rise. Release the lever and switch to emergency heat.'},
 ]),
);

for(const expedition of CHAPTER_EXPEDITIONS){
 const {id,title,briefing,briefingAt,opensAfter,clues,controls:sites}=expedition;
 const brief=expeditionEventId(id,'brief');
 EARLY_MAIN_EVENTS.push(main(brief,clues[0].area,title[0],briefing[0],title[1],briefing[1],{requires:[opensAfter],at:expeditionPoint(briefingAt)}));
 for(const [index,site] of sites.entries()){
  const area=clues[index+1].area,controlId=expeditionEventId(id,'control-'+index),clearId=expeditionEventId(id,'clear-'+index);
  const choices=controls(controlId,
   {label:site.right[0],body:site.result[0],en:site.right[1],enBody:site.result[1]},
   {label:site.wrong[0],body:site.retry[0],en:site.wrong[1],enBody:site.retry[1]});
  EARLY_MAIN_EVENTS.push(
   main(controlId,area,site.title[0],site.prompt[0],site.title[1],site.prompt[1],{at:expeditionPoint(site.at),requires:[flag(brief)],requiresReceipts:{['treasure:clue:'+expeditionClueId(id,index)]:true},choices}),
   main(clearId,area,site.clearTitle[0],site.response[0],site.clearTitle[1],site.response[1],{at:expeditionPoint(site.responseAt),requires:[flag(controlId)]}),
  );
 }
}

interface EarlyPack {area:string;requires:string[];enemies:EnemySpawn[]}
const pack=(area:string,requires:string[],prefix:string,templateId:string,level:number):EarlyPack=>({area,requires,enemies:[{id:'early-'+prefix+'-a',kind:'raider',templateId,contentId:templateId,level,x:-24,z:18},{id:'early-'+prefix+'-b',kind:'raider',templateId,contentId:templateId,level,x:-19,z:19}]});
const pacingPack=(area:string,eventId:string,requires:string[],level:number,at:Point,templates:string[]):EarlyPack=>({
 area,requires,enemies:templates.map((templateId,index)=>({
  id:`early-pacing-${eventId}-${index+1}`,kind:'raider',templateId,contentId:templateId,level,
  x:at.x+(index%3-1)*6,z:at.z+Math.floor(index/3)*15,
 })),
});
const pacingPacks:Record<string,EarlyPack>={
 'c2-stop-west':pacingPack('H03','c2-stop-west',['journey:task:highland-workers'],12,{x:-3,z:13},['BEAST_SCREE_HOUND','BEAST_SCREE_HOUND','BEAST_ASH_SPITTER','BEAST_ASH_SPITTER']),
 'c2-quarry-survey':pacingPack('H04','c2-quarry-survey',[],14,{x:-12,z:-16},['BEAST_SCREE_HOUND','BEAST_SCREE_HOUND','MACHINE_CINDER_CRAWLER','MACHINE_CINDER_CRAWLER']),
 'c2-oath-aftermath':pacingPack('U1-06','c2-oath-aftermath',['journey:task:highland-oath'],17,{x:18,z:9},['MACHINE_CINDER_CRAWLER','MACHINE_CINDER_CRAWLER','MACHINE_SCRAP_SCARAB','MACHINE_SCRAP_SCARAB','MACHINE_SCRAP_SCARAB']),
 'c2-pressure-return':pacingPack('U1-07','c2-pressure-return',['u107_furnace_stopped'],18,{x:13,z:12},['MACHINE_CINDER_CRAWLER','MACHINE_CINDER_CRAWLER','BEAST_ASH_SPITTER','BEAST_ASH_SPITTER']),
};
const fieldPack=(area:string,eventId:string,after:string,level:number,at:Point,templates:string[]):EarlyPack=>({
 ...pacingPack(area,eventId,[flag(after)],level,at,templates),
});
Object.assign(pacingPacks,{
 'c2-field-yard':fieldPack('H11','c2-field-yard','c2-field-cargo',12,{x:18,z:4},['R2-2','R2-1','R2-3','R2-3']),
 'c2-field-hoist':fieldPack('H05','c2-field-hoist','c2-field-hoist-mark',14,{x:19,z:-12},['MACHINE_CINDER_CRAWLER','MACHINE_SCRAP_SCARAB','MACHINE_SCRAP_SCARAB','R2-3']),
 'c2-field-outpost':fieldPack('H12','c2-field-outpost','c2-field-supply',15,{x:18,z:-6},['R2-2','R2-4','R2-1','R2-3']),
 'c2-field-rope':fieldPack('H15','c2-field-rope','c2-field-rope-mark',17,{x:18,z:9},['R2-2','R2-1','R2-3','R2-3']),
 'c2-field-kiln':fieldPack('H17','c2-field-kiln','c2-field-kiln-intake',17,{x:17,z:-12},['MACHINE_CINDER_CRAWLER','MACHINE_CINDER_CRAWLER','BEAST_ASH_SPITTER','BEAST_ROCK_SCORPION']),
 'c2-field-winch':fieldPack('U1-09','c2-field-winch','c2-field-winch-mark',18,{x:18,z:10},['MACHINE_CINDER_CRAWLER','MACHINE_SCRAP_SCARAB','R2-4','BEAST_ASH_SPITTER']),
});
for(const {id,clues,controls:sites} of CHAPTER_EXPEDITIONS)for(const [index,site] of sites.entries()){
 const controlId=expeditionEventId(id,'control-'+index),eventId=expeditionEventId(id,'clear-'+index);
 pacingPacks[eventId]={...pacingPack(clues[index+1].area,eventId,[flag(controlId)],site.guardLevel,expeditionPoint(site.guardAt),[...site.guards])};
}
export function pacingFightEnemies(eventId:string):readonly EnemySpawn[]{
 return pacingPacks[eventId]?.enemies??[];
}
export function validatePacingFightProgress(receipts:Record<string,string|number|boolean>):void {
 for(const [eventId,fight] of Object.entries(pacingPacks)){
  const resolved=eventId==='c2-quarry-survey'?'chapter2:quarry-rescue:survey':`campaign:${eventId}`;
  if(receipts[resolved]===true&&fight.enemies.some(enemy=>receipts[`kill:${fight.area}:${enemy.id}`]!==true))throw new Error('章节狩猎缺少真实击杀凭证');
 }
}
export const EARLY_CONTENT_PACKS:EarlyPack[]=[
 ...MAIN_STORY_BOSS_PACKS,
 // The high road stays optional. The sentry and the two guards defend
 // different bends, away from the packs on the valley floor.
 {area:'S08',requires:[],enemies:[
  {id:'s08-pass-warden',kind:'raider',templateId:'R1-1',contentId:'R1-1',level:4,x:35,z:-5},
  {id:'s08-pit-archer',kind:'archer',templateId:'R1-4',contentId:'R1-4',level:4,x:15,z:-6},
  {id:'campaign-S08-R1-1-3',kind:'raider',templateId:'R1-1',contentId:'R1-1',level:4,x:14,z:-10},
 ]},
 pack('S19',[flag('side-lantern-request')],'lantern','BEAST_DUSK_HOUND',6),
 pack('S07',[flag('side-water-request')],'water','BEAST_CAVE_SPIDER',6),
 pack('S08',[flag('side-valley-request')],'valley','BEAST_RED_FANG',7),
 pack('H02',[flag('c2-order-seal')],'order','BEAST_SCREE_HOUND',11),
 pack('H04',[flag('side-repairs-request')],'repairs','BEAST_CAVE_SPIDER',14),
 pack('H17',[flag('side-ledger-number')],'ledger','BEAST_ROCK_SCORPION',16),
 ...Object.values(pacingPacks),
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
 return !pack||pack.requires.every(key=>flags[key])||id===BORDER_FOREMAN.spawn&&!!flags['egg-road-delivery'];
}
export function earlyPendingSpawns(area:AreaDef,flags:Record<string,boolean>,receipts:Record<string,string|number|boolean>,enemies:readonly {id:string;bossId?:string;hp?:number;respawnSeconds?:number}[],result:EnemySpawn[]=[]):EnemySpawn[]{
 result.length=0;
 const packs=packsByArea.get(area.id);
 if(!packs)return result;
 let capacity:number|undefined;
 // Check the combat budget only when an enabled pack has an enemy to spawn.
 for(const pack of packs){
  if(!earlyEnemyActive(pack.enemies[0].id,flags))continue;
  const start=result.length;
  for(const enemy of pack.enemies){
   if(!enemies.some(current=>current.id===enemy.id||enemy.bossId&&current.bossId===enemy.bossId)&&receipts[`kill:${area.id}:${enemy.id}`]!==true)result.push(enemy);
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
 'c1-town-return':{x:-6.7,z:-3.9},'side-water-request':{x:6.3,z:1.65},'side-water-settle':{x:3.6,z:2.75},
 'explore-return-tools-survey':{x:-3.1,z:3.4},'explore-return-tools-operate':{x:7.25,z:4.0},
 'c2-stop-west':{x:-12,z:-4},'c2-stop-east':{x:12,z:-4},'field-lamp-fallback':{x:-12,z:-14},'side-repairs-lamp':{x:12,z:-14},
 'c2-pressure-return':{x:0,z:-4},'c2-contact-failsafe':{x:0,z:-4},'c2-post-settle':{x:0,z:-4},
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
 const all=[...EARLY_MAIN_EVENTS,...EARLY_SIDE_EVENTS,...EARLY_EXISTING_SIDE_EVENTS,...EARLY_EXPLORATION_EVENTS];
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
