import type {CampaignEventDef} from '../../../campaign/data/CampaignEvents';
import {registerMessages} from '../../../shared/i18n/Localization';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {gareth,nailos}=MAIN_STORY_BOSSES;
const text=registerMessages('highland-main-boss-story',{
 'orders.title':'读沉渡泊桩上的封航令',
 'orders.body':'撤离船被铁缆拴在浅滩。负责护送它们的加雷斯沉入旧渡后，仍按最后一道封航令守在此处。船工已经退进棚里，等你夺回他鞍侧的军令。',
 'banner.title':'取回军令，放走撤离船',
 'banner.body':'军令背面抄着潮闸的联锁图。剪开铁缆让工匠离岸，再带图去断岳前堡。沉钟泄洪闸可以从前堡的检修路进入。',
 'key.title':'从沉钟支架取下联锁闸钥',
 'key.body':'钟声停止。奈洛斯仍守着旧军交给它的闸钥，直到最后一刻。把闸钥带回前堡，解除联锁后，矿桥才会落到军械岸。',
},{
 'orders.title':'Read the passage order at the mooring',
 'orders.body':'Iron cables hold the evacuation boats on the shoal. Gareth drowned escorting them and still enforces the last order closing the crossing. The boatmen wait for you to recover the order from his saddle.',
 'banner.title':'Recover the order and free the boats',
 'banner.body':'The order has a sluice interlock diagram on its back. Cut the cables to let the workers leave, then take the diagram to the fortress. Its service path leads to the Drowned Bell Sluice.',
 'key.title':'Take the interlock key from the bell frame',
 'key.body':'The bell falls silent. Nailos guarded the key to the end. Bring it back to the fortress, release the interlock and lower the bridge to the armory shore.',
});
export const GARETH_BANNER='highland:gareth-banner';
export const NAILOS_KEY='highland:nailos-key';
export const HIGHLAND_MAIN_BOSS_EVENTS:CampaignEventDef[]=[
 {id:'c2-harbor-orders',area:gareth.area,label:text('orders.title'),description:text('orders.body'),
  at:{x:-22,z:-18},sets:['highland:harbor-orders']},
 {id:'c2-gareth-banner',area:gareth.area,label:text('banner.title'),description:text('banner.body'),
  at:{x:20,z:9},requires:['highland:harbor-orders','boss_defeated:'+gareth.id],sets:[GARETH_BANNER]},
 {id:'c2-nailos-key',area:nailos.area,label:text('key.title'),description:text('key.body'),
  at:{x:16,z:21},requires:['boss_defeated:'+nailos.id],sets:[NAILOS_KEY]},
];
