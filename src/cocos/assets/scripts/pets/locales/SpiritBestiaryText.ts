import {registerMessages} from '../../shared/i18n/Localization';
import type {SpiritEntry} from '../../data/pets/SpiritBestiary';

const zh={
 tier1:'灵兽',tier2:'珍兽',tier3:'玄兽',tier4:'圣兽',tier5:'神兽',
 fragments:'碎片 {count}/{required} 片',missing:'还差 {count} 片',ready:'已集齐',owned:'已拥有',left:'剩余 {count} 片碎片',
 fuse:'合成{name}',confirm:'确认合成',back:'返回宝鉴',
 cost:'消耗 {required} 片{name}碎片，获得 {stars} 星{name}。\n合成后剩余 {left} 片。每种灵兽只能合成一次。',
 failed:'操作未完成，碎片已保留。请重新打开宝鉴后再试。',
 collection:'已拥有 {owned}/{count} 种 · 可合成 {ready} 种',
 cancel:'取消',title:'灵兽宝鉴', entry:'合成、契约升星与同品阶碎片兑换，共 {count} 种灵兽', attack:'攻击型', guard:'防御型',
 story:'旅途见闻', loading:'正在翻开图鉴…', retry:'重新载入插画',
};
const tr=registerMessages('spirit-bestiary',zh,{
 tier1:'Spirit',tier2:'Rare',tier3:'Mystic',tier4:'Sacred',tier5:'Divine',
 fragments:'Fragments {count}/{required}',missing:'Need {count} more',ready:'Ready',owned:'Owned',left:'{count} fragments left',
 fuse:'Combine {name}',confirm:'Confirm',back:'Back to bestiary',
 cost:'Use {required} {name} fragments to unlock the {stars}-star {name}.\nYou will have {left} left. Each spirit can be unlocked once.',
 failed:'Unable to save. Your fragments were kept. Check device storage and try again.',
 collection:'Owned {owned}/{count} · Ready {ready}',
 cancel:'Cancel',title:'Spirit Bestiary',entry:'Collect fragments to unlock {count} spirits',attack:'Attack',guard:'Defense',
 story:'Field notes',loading:'Opening the bestiary…',retry:'Reload illustrations',
});
const tierKeys=['tier1','tier2','tier3','tier4','tier5'] as const;
export const spiritTierLabel=(tier:number)=>tr(tierKeys[tier-1]);
// Number the tiers in the bestiary and its guide only. Fragments have no contract stars.
const tiers=tierKeys.map((key,i)=>'一二三四五'[i]+'阶·'+zh[key]);
export const spiritText=(key:keyof typeof zh,values:Record<string,string|number>={})=>tr(key,values,'zh-CN');

// Preparation pages use the Chinese edition. Keep the young dragon's true name for the story reveal.
export const spiritNotes:Record<SpiritEntry['id'],{name:string;story:string}>={
 fox:{name:'赤狐',story:'鹿角湾涨潮了。赤狐叼着幼崽游上岸，抖了抖尾巴，又一头扎回水里。'},
 calico:{name:'锦猫',story:'工匠院里，锦猫把前爪伸进了通风口。格栅下，一只沾满黑灰的手轻轻握住了它。'},
 hare:{name:'雪兔',story:'雪地上出现了一串黑脚印。循着雪兔留下的煤灰，工匠们找到了被雪埋住的通风口。'},
 lion:{name:'狂狮',story:'王陵前少了一头石狮。断墙后，一头鬃毛打了结的伤狮正等着最后一个追兵靠近。'},
 bull:{name:'蛮牛',story:'车轭刚解开，蛮牛就撞进两面盾牌的接缝。跑出十几步，它又回头吼了一声，催车夫跟上。'},
 stag:{name:'碧鹿',story:'潮水退了，碧鹿却还在海面上奔跑。凯尔循着蹄下溅起的水花，画出了藏在海里的石梯。'},
 wolf:{name:'苍狼',story:'苍狼已经跑出了包围圈。听到身后那声低吼，它又折了回来，一口咬住追兵的披风。'},
 leopard:{name:'银豹',story:'弓手盯紧了巷口。弓弦才拉满，头顶的帆布忽然一沉，一双银白的爪子从背后按住了弓背。'},
 monkey:{name:'灵猴',story:'灵猴踩着追兵的头盔抢回了求援旗。它把旗子往肩上一披，摊开手掌向炉工讨赏。'},
 bear:{name:'岩熊',story:'王陵石门就要合上，门缝里那块灰岩却打了个喷嚏。等幼崽都钻过去，岩熊才收回爪子。'},
 rhino:{name:'铁犀',story:'黑冠城里，铁犀冲散拒马，木桩上留下半截断角。后来，守军顺着那条路撤出了伤车。'},
 eagle:{name:'雷鹫',story:'一声长啸掠过城墙，卫兵纷纷扔下铁盾。第一道闪电落下时，盾牌下露出了旧水道的入口。'},
 hound:{name:'三头犬',story:'有人朝门廊丢了块肉。左边的头叼住了肉，中间的还在睡，右边那双眼睛却一直盯着他。'},
 unicorn:{name:'独角兽',story:'赶车人看见雪地上落了一弯月亮，抬头却是黑夜。最后一辆伤车旁，独角兽正慢慢低下头。'},
 owl:{name:'夜枭',story:'夜枭低低掠过，翼尖扫去伤员靴上的黑霜。追兵撞进它留下的夜雾，脚步越来越慢。'},
 dragon:{name:'巨龙',story:'酒馆里的人都叫它小黑。每当那只倒扣的杯子响起，它就从炉边钻出来，伸爪敲回两声。'},
 tiger:{name:'白虎',story:'雪线上只有一行往山上去的虎爪印。枪尖刚探进风雪，白虎已经沿着原来的脚印扑了回来。'},
 turtle:{name:'玄龟',story:'赤狐每救回一只幼崽，水里的大石头就往岸边挪一点。最后一只上岸，玄龟才探出头换气。'},
 phoenix:{name:'凤凰',story:'炉工抱着徒弟走出火门，肩上还落着一根火羽。直到他摸到徒弟的鼻息，那点火光才暗下去。'},
 panda:{name:'熊猫',story:'弩机齐响，熊猫一掌拍出了一堵竹墙。伤车刚过，它就坐回墙根，专挑最嫩的竹笋掰。'},
};

// The in-game preparation menus use Chinese, including the quantity and cost preview.
export const spiritLabels={
 attack:'造成伤害',guard:'受到伤害',beasts:'灵兽',formation:'备战阵容',info:'灵兽详情',synthesis:'灵兽合成',contract:'契约升星',trade:'碎片兑换',
 filters:{all:'全部',attack:'攻击型',guard:'防御型',owned:'已拥有',ready:'可合成',train:'可升星'},
 give:'付出',gain:'获得',change:'更换',enlist:'加入备战',rest:'撤下备战',edit:'调整备战',choose:'选择灵兽',
 teamFull:'备战已满',active:'备战',max:'最大',fill:'补齐',full:'已满星',confirm:'确认兑换',
 confirmTrain:'确认升星',back:'返回宝鉴',done:'已点亮',empty:'暂无符合条件的灵兽',seeAll:'查看全部',goGift:'前往宝箱',
 train:(n:number)=>'升至 '+n+' 星',cost:(n:number)=>n+' 片',rank:(r:number)=>'星级 '+r+' / 5',
 balance:(n:number,after:number)=>'库存 '+n+' → '+after,
 rate:(rate:number)=>'每 '+rate+' 片换 1 片',qty:'兑换数量',
 exchange:(n:number)=>'兑换 '+n+' 片',
 remain:(n:number)=>'还差 '+n+' 片',
 total:(n:number)=>'升到此星需 '+n+' 片',
 spendWarning:(name:string,owned:boolean)=>'兑换后，'+name+(owned?'暂时无法点亮下一星。':'暂时无法合成。'),
 team:(n:number,max:number)=>'备战 '+n+' / '+max,
 bonus:(attack:boolean,n:number)=>(attack?'造成伤害 ':'受到伤害 ')+(n?(attack?'+':'−')+Number(n.toFixed(2))+'%':'—'),
 teamBonus:(a:number,d:number)=>'伤害 +'+Number(a.toFixed(2))+'%    减伤 '+Number(d.toFixed(2))+'%',
 contractCost:(name:string,n:number,cost:number,left:number)=>'用 '+cost+' 片'+name+'碎片升至 '+n+' 星。剩余 '+left+' 片。',
 tradeCost:(a:string,b:string,cost:number,n:number,left:number,total:number)=>'消耗 '+cost+' 片'+a+'碎片，获得 '+n+' 片'+b+'碎片。\n兑换后，'+a+'剩 '+left+' 片，'+b+'有 '+total+' 片。灵兽星级不变。',
 readyToFuse:(name:string)=>name+'碎片已集齐，可以合成',
 readyToTrain:(name:string)=>name+'可以点亮下一星',
 tradeShort:(n:number)=>'至少需要 '+n+' 片同名碎片，可点卡片更换灵兽',
 applied:'备战提供属性加成，可随时撤下',teamHint:'点选灵兽可升星或撤下',teamTotal:'备战合计',
 noTeam:'灵兽加入备战后，属性加成生效',teamTitle:'备战加成',baseToPeak:'1 星至 5 星',preview:(i:number)=>i+' 星效果',quality:'品阶',tiers,shortTier:(tier:number)=>zh[tierKeys[tier-1]],selectStar:'点星查看效果',next:'下一星',
 sources:'获取途径',open:'前往开箱',quick:'前往兑换',progress:'当前星级',unlock:(n:number)=>'合成即一星，满星共需 '+n+' 片',
 collected:'碎片已集齐',gathering:'收集灵兽碎片',stock:(n:number)=>'持有 '+n+' 片',
 shards:(name:string,n:number,max:number)=>name+'碎片   '+n+(max?' / '+max:' 片'),
 left:(n:number,owned:boolean)=>(owned?'点亮':'合成')+'后余 '+n+' 片',
 switchGive:'选择付出的碎片',switchTake:'选择获得的碎片',pickTier:(quality:string)=>quality+'碎片',toContract:'前往升星',toFuse:'前往合成',
 fromDice:(range:string)=>'狩猎悬赏交差掷出 '+range+' 点可获此箱。',
 fromTrade:(n:number,tier:string)=>'每箱随机获得一种'+tier+'的碎片，共 1～5 片。\n同品阶碎片可按 '+n+' 换 1 兑换。',
};
