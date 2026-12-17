import {STYLE_WEAPONS} from './WeaponPower';
import type {ItemDef} from './Equipment';
import {equipmentText} from '../../equipment/locales';

export const LUCKY_RING='SQ_LUCKY_RING';
export const hasLuckyRing=(equipment:{ringLeft:string|null;ringRight:string|null})=>
 equipment.ringLeft===LUCKY_RING||equipment.ringRight===LUCKY_RING;
export const STAR_BRACERS='SQ_STAR_BRACERS';
export const LUCKY_RING_LEVEL=8;
export const FIELD_QUEST_ITEMS:ItemDef[]=[
 {id:'SQ_LETTER_RING',name:'归信指环',kind:'ring',slot:'ringLeft',level:1,requiredLevel:6,chapter:1,quality:'史诗',growthMode:'fixed',maxHp:18,artSource:'J03',description:'最大生命 +18。老猎人终于收下了营地的回信。',source:'野外支线「未送达的归信」固定奖励'},
 {id:'SQ_HUNT_BOOTS',name:'逐迹护靴',kind:'armor',slot:'feet',level:1,requiredLevel:8,chapter:1,quality:'史诗',growthMode:'fixed',maxHp:20,armor:2,artSource:'A10',description:'最大生命 +20，护甲 +2。沿着兽群离开的方向，留下可以折返的路。',source:'野外支线「兽群最后的退路」固定奖励'},
 {id:'SQ_LAMP_HANDS',name:'守灯护手',kind:'armor',slot:'hands',level:2,requiredLevel:14,chapter:2,quality:'史诗',growthMode:'fixed',maxHp:28,armor:3,artSource:'A09',description:'最大生命 +28，护甲 +3。灯架上的余温留在修理者的手套里。',source:'野外支线「灯不可熄」固定奖励'},
 {id:'SQ_DAWN_NECKLACE',name:'守望者的遗念',kind:'necklace',slot:'necklace',level:1,requiredLevel:8,chapter:1,quality:'传奇',growthMode:'fixed',maxHp:30,armor:2,artSource:'J06',description:'最大生命 +30，护甲 +2。纪念一位为别人撑住闸门的守望者。'},
];
for(const [style,art]of [['WAR','W03'],['BOW','W09'],['FIR','W12'],['THU','W14']] as const){
 const power=59,armor=5;
 FIELD_QUEST_ITEMS.push({id:'SQ_ARMS_'+style,name:'归还者的'+({WAR:'剑',BOW:'弓',FIR:'火杖',THU:'雷杖'}[style]),...STYLE_WEAPONS[style],slot:'weapon',level:2,requiredLevel:16,chapter:2,quality:'史诗',growthMode:'fixed',power,armor,artSource:art,description:`武器强度 ${power}，护甲 +${armor}。追回的军械终于交到了有名字的人手里。`,source:'野外支线「失窃的军械」四流派自选奖励'});
}
for(const item of FIELD_QUEST_ITEMS)item.source=item.quality==='传奇'?equipmentText('source.oldLegend'):equipmentText('loot.randomBossSource',{chapter:item.chapter??1});
FIELD_QUEST_ITEMS.push({
 id:LUCKY_RING,name:'幸运之戒',kind:'ring',slot:'ringLeft',level:1,requiredLevel:LUCKY_RING_LEVEL,chapter:1,quality:'神器',
 growthMode:'fixed',maxHp:36,armor:3,source:'第一章隐藏任务「命运之轮」',
 description:'暴击时，结算后的伤害再翻一倍。首领战利品、悬赏等收益掷骰时额外投出一枚银骰，取最高点数。神铸宝箱始终使用单骰。',
});
FIELD_QUEST_ITEMS.push(
 {id:STAR_BRACERS,name:'陨星护臂',kind:'armor',slot:'hands',artSource:'A12',level:2,requiredLevel:18,chapter:2,quality:'传奇',growthMode:'fixed',maxHp:36,armor:4,
  description:'最大生命 +36，护甲 +4。腕甲内侧留着一行倒写的铸工名。',source:'第二章「熔炉下的挽歌」· 高地巡猎后在洛恩铁匠铺合铸'},
);
