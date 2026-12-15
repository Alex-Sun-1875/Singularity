import type {CampaignEventDef} from '../../../campaign/data/CampaignEvents';
import {registerMessages} from '../../../shared/i18n/Localization';
import {MAIN_STORY_BOSSES,MILL_LIGHTS,NAILOS_TRAIL_OPEN} from '../../data/MainStoryBosses';

const {nailos}=MAIN_STORY_BOSSES;
const mill='S07';
const text=registerMessages('border-main-boss-story',{
 'table.copy':'弥菈把营地的副本铺在长桌上，顺着名字一个个点过去。伊芙琳用拇指压住第三个名字：“他以前修过这里的闸。你拿到的是夜班的转运簿，走检修道也许能赶在换岗前进去。”弥菈将近日的求援信递给你，请你亲自核对落款。',
 'table.witness':'弥菈复述值守军士的话：“第三个人走不了石阶，所以他们改走了检修道。”伊芙琳把面包推到她面前：“十八年前，我也在等一句有人肯作证的话。”弥菈停了一会儿，摊开近日的求援信，让你看清落款。',
 'table.default':'伊芙琳看见你把近日的求援信放回桌上。弥菈说：“出发前我就看过这封信。”伊芙琳问：“那你记不记得签名下面写了几个人还在等？”',
 'cells.recorded':'伊芙琳在名单背面画了监区的两扇门：“受伤的人走检修道。先把卡扣复位，他就能走你进来的那条路。”弥菈留在拐角替你听守卫的脚步。',
 'cells.independent':'弥菈把公开名单钉在拐角：“三个人，谁先找到就报名字。”伊芙琳蹲下来，将检修门的卡扣和正门守卫的换岗方向各指给你看。',
 'cells.default':'伊芙琳指给你看两条能到扣押间的路。先复位检修门的卡扣，再决定走侧廊还是从正面接近。',
 'oath.flame':'伊芙琳用磨坊的火点亮门楣上那盏灯。「传火人把灯挂在这儿，好腾出两只手，把人拉上来。十八年了，今天终于有人接班。」',
 'oath.workbench':'回镇的工匠把刚修好的门闩放在桌上：“镇上让我自己挑了工位，这个先给你们。门从哪边都能打开。”伊芙琳试着拨了两次，叫弥菈把随时退出写进新约。',
 'oath.shelter':'拉斐尔送来休息棚的木牌。第三块是工匠自己挂上的。伊芙琳将木牌转给弥菈看：“他在这里歇一夜，明早去哪由他定。你写新约也照这个来。”',
 'oath.evidence.recorded':'弥菈把自己早已读过求援信这件事写在第一张纸上，另外铺开一张谈高地的安排。',
 'oath.evidence.independent':'你手里的名单和镇上那份一一对得上。弥菈问：“下一步你想跟我们一起，还是各走一条路？”',
 'council.title':'弥菈与守夜工匠：先救哪一边',
 'council.body':'弥菈已经数清了人。检修格里的人出来了，河湾还有一家老小没过堤。“我提灯引路，你们在堤上接。”\n\n守夜工匠正按着被水顶起的闸杆。“他们若走石阶，就得先稳住侧闸。你想逐户敲门，我给你争一点时间。”',
 'council.hint':'和弥菈商量撤离安排',
 'council.lamps.label':'请弥菈沿高堤领人',
 'council.lamps.reply':'弥菈拆下契约袋的铜扣给孩子打信号。守夜工匠把预备的火油让给她，自己留在闸杆旁。河湾一家沿高堤撤出。',
 'council.gate.label':'先帮工匠稳闸，由低处石阶接人',
 'council.gate.reply':'闸杆扣进卡槽，石阶露了出来。弥菈原想上堤，见状便卷起衣袖，踩下最后两级把老人扶上来。',
 'lamps.title':'看看高堤上的两盏灯',
 'lamps.body':'弥菈问最小的孩子还记不记得回家路。孩子指着她留下的铜扣说：“走到会响的那盏灯，再往左。”弥菈便让他带大家走完最后一段。',
 'gate.title':'回到稳住的侧闸',
 'gate.body':'老人听见工匠还在绞闸，把自己的腰带系上闸杆当握绳。“年轻时我就在这儿抬闸。松手换气，下一把我来。”',
 'trail.title':'循钟声查看水轮地窖',
 'trail.body':'河湾的居民都到了高处，水轮早已停下，脚下还在响三短一长。守夜工匠撬开盖板，指着地窖里的泄水支道：“从暗仓拐进去，就是沉钟闸室。”',
 'trail.hint':'在磨坊地窖口查清钟声来处',
 'trail.done':'守夜工匠递来支道的钥匙：“这口钟原来叫人往高处走。旧军改了号令，奈洛斯就一直守着闸。靠两侧的干台走，留心它的钩链。”',
 'key.title':'取下奈洛斯守护的联锁闸钥',
 'key.body':'在地下钟架旁取下联锁闸钥。擦去握柄上的石灰，露出断岳前堡和矿桥的刻图。',
 'key.hint':'在闸室钟架旁取回联锁闸钥',
 'key.done':'钥匙离开铜座，钟摆慢慢停住。带着闸钥沿地窖原路回磨坊，告诉弥菈闸室已经安全。',
 'relight.title':'重新点亮磨坊水渠的火柱',
 'relight.body':'你把闸钥拿给弥菈看。她认出前堡的印记，用灯下的纸拓下刻图。守夜工匠搬出最后一罐灯油，请你扶起沿岸火柱，给运粮车照路。',
 'relight.hint':'回断轮磨坊点亮水渠火柱',
 'relight.done':'粮车循着亮起来的堤岸进村。弥菈提灯照向无人的上游，发现焦黑爪印一路越过倒柱，直往高地去了。',
},{
 'table.copy':'Mira spreads the camp copy on the long table and reads the names out. Evelyn rests her thumb on the third. “He used to repair this gate. That is the night crew’s register. The service passage might get you inside before the shift changes.” Mira hands you the recent appeal, with its signature uncovered.',
 'table.witness':'Mira repeats the watch sergeant’s words. “The third worker couldn’t manage the steps, so they took the service passage.” Evelyn slides the bread toward her. “Eighteen years ago, I was waiting for someone willing to say that out loud.” Mira pauses, then unfolds the recent appeal so you can see the signature.',
 'table.default':'Evelyn watches you put the recent appeal back on the table. “I read it before we set out,” Mira says. Evelyn asks how many people the letter said were still waiting.',
 'cells.recorded':'Evelyn sketches two doors on the back of the list. “The injured worker needs the service passage. Reset the latch and he can leave the same way you came in.” Mira stays at the corner, listening for the guards.',
 'cells.independent':'Mira pins the public list at the corner. “Three people. Whoever gets there first, call them by name.” Evelyn crouches to point out the service latch and the direction of the sentries’ rounds.',
 'cells.default':'Evelyn points out two ways to the holding cells. Reset the service latch before choosing between the side passage and the main approach.',
 'oath.flame':'Evelyn lights the lantern over the door with the mill flame. “We hung it here to keep both hands free to pull people out. My relief came at last. Eighteen years.”',
 'oath.workbench':'One of the workers puts a repaired latch on the table. “The town let me pick my bench. You can have this one. It opens from either side.” Evelyn tries the latch twice and tells Mira to put the right to leave in the new agreement.',
 'oath.shelter':'Raphael brings a wooden tag from the shelter. The third worker hung it himself. Evelyn turns it toward Mira. “He can sleep here tonight and decide where to go in the morning. Give people the same choice in the new agreement.”',
 'oath.evidence.recorded':'Mira records when she first read the appeal. She takes out a separate sheet for plans in the highlands.',
 'oath.evidence.independent':'Your list matches the copy in town name for name. “Do you want us to go together,” Mira asks, “or take separate roads?”',
 'council.title':'Mira and the millkeeper: choose a way out',
 'council.body':'Mira has counted heads. Everyone is out of the inspection chamber, but a family is still stranded at the bend. “I can guide them along the levee with a lamp. Meet us at the top.”\n\nThe millkeeper braces the gate lever as the water pushes it up. “The stone steps are quicker once the side gate is secure. I can buy you time to knock on every door.”',
 'council.hint':'Discuss the evacuation with Mira',
 'council.lamps.label':'Ask Mira to guide the family along the levee',
 'council.lamps.reply':'Mira taps the clasp of her contract pouch to signal the child. The millkeeper gives her the spare lamp oil and stays at the lever. The family makes it out along the levee.',
 'council.gate.label':'Brace the side gate and bring them up the stone steps',
 'council.gate.reply':'The lever catches, and the stone steps emerge. Mira rolls up her sleeves, wades down the last two steps and helps the old man up.',
 'lamps.title':'Check the two lamps on the levee',
 'lamps.body':'Mira asks the youngest child if he knows the way home now. He points to the clasp she left hanging. “Go to the lamp that jingles, then turn left.” Mira asks him to lead everyone the last stretch.',
 'gate.title':'Return to the braced side gate',
 'gate.body':'The old man hears the millkeeper still cranking. He slips his belt around the lever to make a handhold. “I used to lift this gate. Take a breath. I have the next turn.”',
 'trail.title':'Follow the bell to the wheel cellar',
 'trail.body':'The people at the bend are on high ground and the wheel has stopped. Three short tolls and one long still sound from below. The millkeeper lifts the hatch and points to a drain. “Turn off at the storehouse. That passage leads to the Drowned Bell Chamber.”',
 'trail.hint':'Trace the bell at the mill cellar hatch',
 'trail.done':'The millkeeper hands you the side passage key. “The bell used to call people uphill. The old army changed the order, and Nailos has held the gate ever since. Keep to the dry ledges and watch for his hook.”',
 'key.title':'Recover the interlock key Nailos guarded',
 'key.body':'Take the interlock key from the bell frame below the mill. Wipe the lime from its handle to uncover an etching of the Highland Fortress and the mine bridge.',
 'key.hint':'Recover the interlock key beside the bell frame',
 'key.done':'The bell swings to a stop as the key comes free. Take the cellar route back to the mill and tell Mira the chamber is clear.',
 'relight.title':'Relight the torch posts along the millrace',
 'relight.body':'You show Mira the key. She recognizes the fortress stamp and takes a rubbing in the lamplight. The millkeeper brings his last jar of oil and asks you to raise the torch posts for the grain wagons.',
 'relight.hint':'Return to Broken Wheel Mill and relight the torch posts',
 'relight.done':'The grain wagons follow the light into the village. Mira raises the lamp toward the empty riverbank. Scorched claw marks run past the fallen posts and into the highlands.',
});

const SLUICE_PLAN='border:sluice-plan';
const LEVEE_ROUTE='border:sluice-lamps';
const STAIR_ROUTE='border:sluice-side-gate';
const LEVEE_REPORT='c1-sluice-lamps-report';
const STAIR_REPORT='c1-sluice-gate-report';
const NAILOS_KEY='highland:nailos-key';
const NAILOS_DEFEATED='boss_defeated:'+nailos.id;

export function borderMainStoryInteractionVisible(id:string,flags:Record<string,boolean>):boolean {
 if(id===LEVEE_REPORT)return !!flags[LEVEE_ROUTE];
 if(id===STAIR_REPORT)return !!flags[STAIR_ROUTE];
 return true;
}

export function borderRescueEvidence(flags:Readonly<Record<string,boolean>>):string {
 if(flags['early:detention-witness'])return text('table.witness');
 if(flags['early:detention-copy'])return text('table.copy');
 return text('table.default');
}

export function borderCellApproach(flags:Readonly<Record<string,boolean>>):string {
 if(flags['early:truth-recorded'])return text('cells.recorded');
 if(flags['early:independent-rescue'])return text('cells.independent');
 return text('cells.default');
}

export function borderRescueAgreement(flags:Readonly<Record<string,boolean>>):string {
 const handover=text(flags['early:town-workbench']?'oath.workbench':'oath.shelter');
 const evidence=text(flags['early:truth-recorded']?'oath.evidence.recorded':'oath.evidence.independent');
 return handover+'\n'+text('oath.flame')+'\n'+evidence;
}

export const BORDER_MAIN_BOSS_EVENTS:CampaignEventDef[]=[
 {
  id:'c1-sluice-council',area:mill,actor:'early-npc-mill-mira',actorModel:'mira',at:{x:-4,z:15},
  get label(){return text('council.title');},
  get description(){return text('council.body');},
  get objectiveHint(){return text('council.hint');},
  requires:['early:c1-herd-crossing'],sets:[SLUICE_PLAN],
  choices:[
   {
    id:'levee-lamps',sets:[LEVEE_ROUTE],
    get label(){return text('council.lamps.label');},
    get text(){return text('council.lamps.reply');},
   },
   {
    id:'side-gate',sets:[STAIR_ROUTE],
    get label(){return text('council.gate.label');},
    get text(){return text('council.gate.reply');},
   },
  ],
 },
 {
  id:LEVEE_REPORT,area:mill,at:{x:6,z:28},requires:[LEVEE_ROUTE],optional:true,
  get label(){return text('lamps.title');},
  get description(){return text('lamps.body');},
  get completionText(){return this.description;},
 },
 {
  id:STAIR_REPORT,area:mill,at:{x:-7,z:27},requires:[STAIR_ROUTE],optional:true,
  get label(){return text('gate.title');},
  get description(){return text('gate.body');},
  get completionText(){return this.description;},
 },
 {
  id:'c1-nailos-trail',area:mill,at:{x:-8,z:34},requires:[SLUICE_PLAN],sets:[NAILOS_TRAIL_OPEN],
  get label(){return text('trail.title');},
  get description(){return text('trail.body');},
  get objectiveHint(){return text('trail.hint');},
  get completionText(){return text('trail.done');},
 },
 {
  id:'c1-nailos-key',area:nailos.area,at:{x:14,z:28},requires:[NAILOS_DEFEATED],sets:[NAILOS_KEY],
  get label(){return text('key.title');},
  get description(){return text('key.body');},
  get objectiveHint(){return text('key.hint');},
  get completionText(){return text('key.done');},
 },
 {
  id:'c1-mill-relight',area:mill,at:{x:-14,z:39},requires:[NAILOS_KEY],sets:[MILL_LIGHTS],
  get label(){return text('relight.title');},
  get description(){return text('relight.body');},
  get objectiveHint(){return text('relight.hint');},
  get completionText(){return text('relight.done');},
 },
];
