import type {GameState} from '../../core/GameSession';
import {EQUIPMENT,MERCHANTS} from '../equipment/Equipment';
import {SUPPLIES,type SupplyId} from '../equipment/Supplies';
import {GEM_STATS,GEM_TIERS,GEM_POLICY,GEM_SYNTHESIS_SUCCESS_PERCENT,gemName,gemValueText,type GemStat} from '../gems/Gems';
import {GEM_PRICES,GEM_TRADE_LEVELS,GEM_TRADE_CHAPTERS,SHOP_PRICES} from '../economy/Economy';
import {playableArea,chapterForArea} from '../journey/ChapterJourney';

export interface ShopProduct {id:string;kind:'equipment'|'gem'|'drills'|'supply';name:string;description:string;price:number;level:number;chapter:number;item?:string;stat?:GemStat;tier?:number;supply?:SupplyId}
export const SHOP_SERVICES:Record<string,{area:string;objectId:string;label:string;service:string;public?:boolean;gems?:boolean;supplies?:boolean}>={
 supplies:{area:'S01-T1',objectId:'s01-supplies',label:'布兰 · 旅店药柜',service:'药水与护具',public:true,supplies:true},
 jeweler:{area:'S01-T3',objectId:'s01-jeweler',label:'琳娜 · 宝石商',service:'宝石与镶嵌',public:true,gems:true},
 mira:{area:'S01-T1',objectId:'t1-mira',label:'弥菈',service:'契约探险装备'},
 lorn:{area:'S01-T3',objectId:'t3-lorn',label:'洛恩',service:'装备强化与材料合成',public:true},
 nightqi:{area:'S09',objectId:'camp-nightqi',label:'夜祈',service:'猎装与狩猎委托'},
 severin:{area:'H02',objectId:'h02-severin',label:'瑟维恩',service:'宝石与法术饰品',gems:true},
 ada:{area:'room-S02-0',objectId:'resident-room-S02-0',label:'渡运商·艾妲琳',service:'渡口护具与补给',supplies:true},
 hess:{area:'room-S05-0',objectId:'resident-room-S05-0',label:'皮货商·赫斯',service:'轻便皮甲'},
 messe:{area:'room-S14-1',objectId:'resident-room-S14-1',label:'估价师·梅瑟',service:'林地指环与宝石',gems:true},
 cora:{area:'room-H01-1',objectId:'resident-room-H01-1',label:'药材商·珂拉',service:'山风饰品与补给',supplies:true},
 duro:{area:'room-H03-0',objectId:'resident-room-H03-0',label:'铜匠·杜洛',service:'深城炉工护具'},
 odan:{area:'room-H14-0',objectId:'resident-room-H14-0',label:'猎契商·奥丹',service:'高地猎装'},
 roy:{area:'room-B06-0',objectId:'resident-room-B06-0',label:'帆布商·萝伊',service:'水手护腕与祭衣'},
 reila:{area:'room-B03-3',objectId:'resident-room-B03-3',label:'船医·芮拉',service:'医舍饰品与补给',supplies:true},
 haisan:{area:'room-B13-H',objectId:'resident-room-B13-H',label:'苇商·海桑',service:'防潮靴与行装'},
 vire:{area:'room-U2-05-K',objectId:'resident-room-U2-05-K',label:'印石商·维蕾',service:'覆文护腕与宝石',gems:true},
 grick:{area:'room-F02-0',objectId:'resident-room-F02-0',label:'炉商·格里克',service:'城防护甲与补给',supplies:true},
 elise:{area:'B03',objectId:'b03-elise',label:'艾莉丝',service:'鉴定与法术防具'},
};
export function shopChapter(s:GameState):number {
 let chapter=playableArea(s.area)?chapterForArea(s.area):1;
 for(const [key,value]of Object.entries(s.flags))if(value&&key.startsWith('visited:')&&playableArea(key.slice(8)))chapter=Math.max(chapter,chapterForArea(key.slice(8)));
 return chapter;
}
export function gemTradeTier(s:GameState):number {const chapter=shopChapter(s);return [1,2,3,4,5].filter(t=>s.progression.level>=GEM_TRADE_LEVELS[t]&&chapter>=GEM_TRADE_CHAPTERS[t]).length;}
export const gemProductId=(stat:GemStat,tier:number)=>`GEM_${stat}_${tier}`;
export function shopProducts(merchant:string):ShopProduct[]{
 const definition=MERCHANTS[merchant],service=SHOP_SERVICES[merchant];if(!definition||!service)return [];
 const products:ShopProduct[]=Object.keys(definition.stock).map(id=>{const d=EQUIPMENT[id];return {id,kind:'equipment',item:id,name:d.name,description:`穿戴需求 Lv${d.requiredLevel??d.level}\n${d.description}`,price:definition.prices[id],level:1,chapter:chapterForArea(service.area)};});
 if(service.supplies)for(const [id,d]of Object.entries(SUPPLIES))products.push({id,kind:'supply',supply:id as SupplyId,name:d.name,description:'旅行途中按需补充；安全整备处仍提供基础配给。',price:SHOP_PRICES.resource,level:1,chapter:1});
 if(service.gems){
  for(const tier of GEM_TIERS)for(const stat of GEM_STATS)products.push({id:gemProductId(stat,tier),kind:'gem',name:gemName(tier),description:`标准宝石1颗 · 晶质5份\n${gemValueText(stat,tier)}\n可无损拆卸。${tier===GEM_TIERS.length?'已达最高级。':`${GEM_POLICY.inputGems} 颗同属性同级合成，成功率 ${GEM_SYNTHESIS_SUCCESS_PERCENT}%。`}`,price:GEM_PRICES[tier],level:GEM_TRADE_LEVELS[tier],chapter:GEM_TRADE_CHAPTERS[tier],stat,tier});
  products.push({id:'DRILLS',kind:'drills',name:'开孔材料',description:'用于开启装备额外孔位，不兑换宝石。任务与首领也可获得。',price:SHOP_PRICES.drills,level:6,chapter:1});
 }
 return products;
}
export const shopProduct=(merchant:string,id:string)=>shopProducts(merchant).find(p=>p.id===id);
