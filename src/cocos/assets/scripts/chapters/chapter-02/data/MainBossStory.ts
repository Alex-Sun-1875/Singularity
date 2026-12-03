import type {CampaignEventDef} from '../../../campaign/data/CampaignEvents';
import {registerMessages} from '../../../shared/i18n/Localization';
import {HARBOR_ORDERS,HRAG_HUNT_OPEN,MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {gareth,hrag}=MAIN_STORY_BOSSES;
const text=registerMessages('highland-main-boss-story',{
 'orders.title':'伊妲：谁来点船上的人？',
 'orders.body':'加雷斯曾护送工匠过渡。沉渡那夜，他奉命封航，再也没有回来；现在他仍守着一根根锁船的铁缆。\n伊妲：「这条船要带六个工匠，浅滩上还有人没回来。让我带着名册点人，或是让跑惯夜航的船工吹号。总得让他们知道，船还在等。」',
 'orders.roster.label':'请伊妲去棚下按名点人',
 'orders.roster.text':'伊妲把纸折进袖口：「有人没应声，我就再叫一遍。」',
 'orders.horn.label':'请船工吹回港号',
 'orders.horn.text':'船工吹了三个短音。雾里回了两个，伊妲循声去接人。',
 'banner.title':'取回军令，放走撤离船',
 'banner.body':'加雷斯鞍边的军令写着「封航至换班」。他在背面照着旧刻添了一行：「若换班的人没来，就让工匠先走。」下方画着断岳前堡的联锁图。\n伊妲：「奈洛斯留下的沉钟钥有长短两齿。照这张图，短齿朝前堡的水位线，才转得动锁。等深炉退路查完，我们去试。」',
 'banner.roster':'伊妲：「叫到第六个名字，船才解缆。我把名单挂在棚口，换岗的人也能查。」',
 'banner.horn':'船工：「旧号传到了芦苇滩，两个失散的徒弟都上船了。该让这道号声回来了。」',
 'key.title':'布伦：对准前堡的联锁刻线',
 'key.body':'布伦照着军令压住联锁杆。伊妲把从奈洛斯那里取来的钥匙转了半圈。\n布伦：「锁开了，桥还没动。先接回手柄，等我数到三再放。」',
 'brief.title':'在武备台商定进闸分工',
 'brief.body':'一名船工赶来报信：泄洪闸的守灯人和女儿还困在外廊，而赫拉格已经摸到渠边。\n伊妲想提低灯从外廊接人。布伦主张在干渠拖响铁链，先将狼王引离躲人的梯口。两人约好：无论选哪套办法，队伍都从前堡折回，走闸外检修道。',
 'brief.lamp.label':'让伊妲提低灯接人',
 'brief.lamp.text':'布伦守在回撤梯口，伊妲沿外廊给母女照路。你从闸外拦住赫拉格。',
 'brief.chain.label':'让布伦在干渠拖响铁链',
 'brief.chain.text':'布伦去干渠引开赫拉格，伊妲趁机带母女离开。你从闸外接应布伦。',
 'aftermath.title':'清点闸外的人，恢复退路',
 'aftermath.body':'赫拉格倒下，渠边恢复了水声。伊妲带母女沿石阶上岸，布伦试过回撤梯，又把闸后的暗灯重新挂好。\n布伦：「去接触台前，先约个撤回的信号。熄一盏灯，人和声音都要能退回来。」',
 'aftermath.lamp':'伊妲：「小姑娘把袖口罩在灯上，教我别让光洒到水面。是她先看见了回撤梯。」',
 'aftermath.chain':'布伦：「铁链让我拖断一节。一下就好，姑娘听见动静，带着她娘找到了伊妲。」',
 'seal.ida':'伊妲把撤离名册压在原令旁：「末班少了两个名字。所谓『全部离场』就盖在这道封泥上。先记日期，别刮掉印。」',
 'seal.tarek':'塔克把签过名的事故报告摊开：「这是我的签名。可末班的章比命令还新。把两个日期留下，路口值班的人认得这道印。」',
 'road.ida':'留守工递来两人的出勤条。伊妲把两个名字写回名册。塔克翻过货签：「石梁前哨签收的是两辆车。谁把这个数抄到了撤离报告上？」',
 'road.tarek':'留守工停在签名那栏：「那晚我喊过还有两个人。末班的章跟车去了石梁前哨。」塔克把纸递过去：「请你把这话写在我名字旁边。」',
 'contact.lamp':'伊妲用袖口罩住信号灯，照着闸边小姑娘教她的办法。一旁的出口灯仍亮着。',
 'contact.chain':'布伦朝空廊敲了一下铁环。伊妲扶住外侧闸柄，出口灯依旧亮着。',
 'contact.control':'核心又念了一遍旧名册上的错字。伊妲收起纸：「先拉闸。名字是它听来的，要不要再听下去，由在场的人答。」',
 'return.account':'塔克把写着「全部离场」的原报告钉在更正页旁。伊妲逐行读回撤离名单。布伦把外闸的钥匙放到桌上：「今后谁来守这把钥匙？」',
 'return.pause':'你把接触台的排期留白。伊妲把空白页夹在更正记录里，供来问的人查阅。',
 'return.consent':'你在交接簿的排期栏写下「到场后再问」。布伦把这句抄给下一班。',
 'return.rotation':'伊妲和塔克排下首班。一人守回程灯，一人守外闸；谁先发现危险，谁就能喊停。布伦把钥匙交给两人当面交接。',
 'return.drill':'布伦把钥匙交给守灯人。她的女儿先报灯号，塔克照号试闸，伊妲沿亮着的灯数完回程的人，把试闸结果写进交接簿。',
},{
 'orders.title':'Ida: How do we round up the passengers?',
 'orders.body':'Gareth used to escort the workers across. He was ordered to close the crossing on the night he drowned, and still guards the cables holding the boats fast.\nIda: “Six workers booked passage, and some are still out on the shoal. I can call the roll from the shelter, or the boatman can sound his night signal. They need to know we’re waiting.”',
 'orders.roster.label':'Send Ida to call the roll',
 'orders.roster.text':'Ida folds the list into her sleeve. “I’ll call twice if someone doesn’t answer.”',
 'orders.horn.label':'Ask the boatman to sound the recall',
 'orders.horn.text':'The boatman sounds three short notes. Two answer from the fog, and Ida goes to fetch the passengers.',
 'banner.title':'Recover the order and free the boats',
 'banner.body':'The order at Gareth’s saddle reads “Close the crossing until relief arrives.” Over his sketch of the fortress interlock, he borrowed a line from the old engraving: “If relief never comes, let the workers go first.”\nIda: “The bell key we got from Nailos has two different teeth. The short one goes toward the fortress water mark. We can try it once the furnace retreat is clear.”',
 'banner.roster':'Ida: “We waited for the sixth name before casting off. I’ve hung the list by the shelter so the next watch can check it.”',
 'banner.horn':'Boatman: “The old recall reached the reeds. Both missing apprentices made the boat. It’s good to hear that sound again.”',
 'key.title':'Bren: Line the key up with the interlock mark',
 'key.body':'Bren braces the interlock bar against the diagram. Ida gives the key from Nailos half a turn.\nBren: “The lock is open. Fit the handle back on, then lower the bridge on my count.”',
 'brief.title':'Agree on the sluice rescue at the armory',
 'brief.body':'A boatman brings word that the sluice lamplighter and her daughter are stranded on the outer gallery. Hrag is already at the channel.\nIda wants to lead them along the outside gallery under a low lamp. Bren wants to drag a chain down the dry channel and draw the wolf away from their ladder. They agree to double back through the fortress and enter by the outer service path.',
 'brief.lamp.label':'Ask Ida to guide them by lamplight',
 'brief.lamp.text':'Bren holds the retreat ladder while Ida lights the way. You intercept Hrag outside the sluice.',
 'brief.chain.label':'Ask Bren to draw Hrag with the chain',
 'brief.chain.text':'Bren lures Hrag into the dry channel while Ida leads the pair out. You meet Bren outside the sluice.',
 'aftermath.title':'Account for the survivors and restore the retreat',
 'aftermath.body':'Hrag falls and the sound of the water returns. Ida leads the mother and daughter up the stone steps. Bren tests the ladder and hangs the lamp inside the sluice again.\nBren: “Before we go to the contact station, let’s agree on a signal to pull back. When one lamp goes out, everyone must be able to leave and the voice must stop.”',
 'aftermath.lamp':'Ida: “The girl covered the lamp with her sleeve to keep the light off the water. She was the first one to spot the ladder.”',
 'aftermath.chain':'Bren: “I broke a link on the first pull. One clang was enough for the girl to lead her mother to Ida.”',
 'seal.ida':'Ida lays the evacuation list beside the order. “The last shift is missing two names. ‘All clear’ is stamped right here. Write down the dates before touching the seal.”',
 'seal.tarek':'Tarek spreads out the accident report and taps his signature. “That is mine. But the last shift’s seal is newer than the order. Keep both dates. The road watch knows that stamp.”',
 'road.ida':'The worker hands over two shift slips. Ida writes both names back onto the roll. Tarek turns over the cargo tag. “The outpost signed for two wagons. Who copied that count into the evacuation report?”',
 'road.tarek':'The worker stops at the signature. “I shouted that there were two left. The last shift’s seal went with the wagons to the outpost.” Tarek hands him the sheet. “Write that next to my name.”',
 'contact.lamp':'Ida shades the signal lamp with her sleeve, just as the girl showed her at the sluice. The exit lamp stays lit.',
 'contact.chain':'Bren taps the iron ring once against the empty gallery. Ida takes the outside lever. The exit lamp stays lit.',
 'contact.control':'The core repeats the misspelled name from the old roll. Ida puts the sheet away. “Pull the lever first. It heard the name from someone else. The people in this room decide if we listen again.”',
 'return.account':'Tarek pins the original “all clear” report beside the correction. Ida reads back the names line by line. Bren puts the outside gate key on the table. “Who should keep this now?”',
 'return.pause':'You leave the contact schedule blank. Ida files the empty sheet with the correction, where anyone who asks can see it.',
 'return.consent':'You write “Ask everyone again on arrival” in the watchbook. Bren copies it for the next shift.',
 'return.rotation':'Ida and Tarek sign for the first watch. One holds the return lamp and one the outside lever. Either can call a stop. Bren hands them the key and watches them pass it.',
 'return.drill':'Bren gives the key to the lamplighter. Her daughter calls the signal, Tarek tests the lever, and Ida counts everyone back along the lit route before recording the drill.',
});
export const GARETH_BANNER='highland:gareth-banner';
export const NAILOS_KEY='highland:nailos-key';
export const INTERLOCK_CONFIRMED='highland:interlock-confirmed';
export {HRAG_HUNT_OPEN};
export const HRAG_SLUICE_SAFE='highland:hrag-sluice-safe';
export const HIGHLAND_FRONT_IDA='highland:front-ida-copy';
export const HIGHLAND_FRONT_TAREK='highland:front-tarek-signature';
export const HIGHLAND_RETURN_ROTATION='highland:return-rotation';
export const HIGHLAND_RETURN_DRILL='highland:return-drill';
const HARBOR_ROSTER='highland:harbor-roster';
const HARBOR_HORN='highland:harbor-horn';
const HRAG_LAMP='highland:hrag-lamp';
const HRAG_CHAIN='highland:hrag-chain';
const HRAG_DEFEATED='boss_defeated:'+hrag.id;

export const HIGHLAND_MAIN_BOSS_EVENTS:CampaignEventDef[]=[
 {id:'c2-harbor-orders',area:gareth.area,label:text('orders.title'),description:text('orders.body'),
  at:{x:-22,z:-18},actor:'early-npc-harbor-ida',actorModel:'npc-ida',sets:[HARBOR_ORDERS],choices:[
   {id:'roster',label:text('orders.roster.label'),text:text('orders.roster.text'),sets:[HARBOR_ROSTER]},
   {id:'horn',label:text('orders.horn.label'),text:text('orders.horn.text'),sets:[HARBOR_HORN]},
  ]},
 {id:'c2-gareth-banner',area:gareth.area,label:text('banner.title'),description:text('banner.body'),
  at:{x:20,z:9},requires:[HARBOR_ORDERS,'boss_defeated:'+gareth.id],sets:[GARETH_BANNER]},
 {id:'c2-interlock-check',area:'H08',label:text('key.title'),description:text('key.body'),
  at:{x:22,z:-14},actor:'early-npc-interlock-bren',actorModel:'npc-bren',
  requires:[GARETH_BANNER,NAILOS_KEY,'early:c2-pressure-return'],sets:[INTERLOCK_CONFIRMED]},
 {id:'c2-hrag-brief',area:'H09',label:text('brief.title'),description:text('brief.body'),
  at:{x:9,z:-16},actor:'early-npc-bridge-ida',actorModel:'npc-ida',
  requires:['m4_bridge_reward',INTERLOCK_CONFIRMED],sets:[HRAG_HUNT_OPEN],choices:[
   {id:'lamp',label:text('brief.lamp.label'),text:text('brief.lamp.text'),sets:[HRAG_LAMP]},
   {id:'chain',label:text('brief.chain.label'),text:text('brief.chain.text'),sets:[HRAG_CHAIN]},
  ]},
 {id:'c2-hrag-aftermath',area:hrag.area,label:text('aftermath.title'),description:text('aftermath.body'),
  at:{x:-14,z:25},requires:[HRAG_HUNT_OPEN,HRAG_DEFEATED],sets:[HRAG_SLUICE_SAFE]},
];

export function highlandMainStoryDescription(id:string,flags:Readonly<Record<string,boolean>>):string|undefined {
 if(id==='c2-order-seal'){
  if(flags[HIGHLAND_FRONT_IDA])return text('seal.ida');
  if(flags[HIGHLAND_FRONT_TAREK])return text('seal.tarek');
 }
 if(id==='c2-contact-failsafe'){
  const signal=flags[HRAG_LAMP]?text('contact.lamp'):flags[HRAG_CHAIN]?text('contact.chain'):undefined;
  return signal?`${signal}\n${text('contact.control')}`:undefined;
 }
 if(id==='c2-inn-return'){
  const contact=flags['early:contact-paused']?text('return.pause'):flags['early:contact-consent']?text('return.consent'):undefined;
  return contact?`${contact}\n${text('return.account')}`:text('return.account');
 }
 return undefined;
}

export function highlandMainStoryResponse(id:string,flags:Readonly<Record<string,boolean>>):string|undefined {
 if(id==='c2-order-road'){
  if(flags[HIGHLAND_FRONT_IDA])return text('road.ida');
  if(flags[HIGHLAND_FRONT_TAREK])return text('road.tarek');
 }
 if(id==='c2-gareth-banner'){
  if(flags[HARBOR_ROSTER])return `${text('banner.roster')}\n${text('banner.body')}`;
  if(flags[HARBOR_HORN])return `${text('banner.horn')}\n${text('banner.body')}`;
 }
 if(id==='c2-hrag-aftermath'){
  if(flags[HRAG_LAMP])return `${text('aftermath.lamp')}\n${text('aftermath.body')}`;
  if(flags[HRAG_CHAIN])return `${text('aftermath.chain')}\n${text('aftermath.body')}`;
 }
 if(id==='c2-inn-return'){
  if(flags[HIGHLAND_RETURN_ROTATION])return text('return.rotation');
  if(flags[HIGHLAND_RETURN_DRILL])return text('return.drill');
 }
 return undefined;
}
