import type {AreaDef} from '../../../core/Contracts';
import {mercenaryText} from '../../../journey/locales/MercenaryText';
import {area,building,evidence,object,obstacle,p,townRoom} from '../../world/AreaDefinitions';

export const R1_ROADS: [string, string][] = [
  ['S01','S02'], ['S01','S03'], ['S01','S04'], ['S01','S20'],
  ['S02','S18'], ['S02','S19'], ['S03','S04'], ['S03','S19'],
  ['S04','S07'], ['S04','S08'], ['S05','S19'], ['S05','S06'], ['S05','S07'],
  ['S06','S14'], ['S06','S15'], ['S07','S08'], ['S07','S13'], ['S07','S14'], ['S07','S17'],
  ['S08','S09'], ['S08','S11'], ['S09','S10'], ['S09','S20'], ['S10','S11'],
  ['S11','S12'], ['S11','S17'], ['S12','S13'], ['S12','S16'],
  ['S13','S14'], ['S13','S16'], ['S13','S17'], ['S14','S15'], ['S15','S16'],
];

export const BORDER_AREAS: Record<string, AreaDef> = {
  S01: area('S01', '白鹿桥镇','蹄印从酒吧门口穿过集市。石桥边停着两辆车，赫莎在车旁招手。', 'town', 'meadow', 156, 144, p(18,40), [
    building('后半场酒吧', 'inn', -35,-32,22,18,9,'S01-T1',180),
    building('远征行会厅', 'house', 35,32,22,18,8,'S01-T2'),
    building('洛恩铁匠铺', 'workshop', -35,32,22,18,7,'S01-T3'),
    building('南渡转运仓', 'barn', 35,-32,24,18,8,'S01-T4',180),
    building('镇拘留所', 'gate', -10,49,20,10,7,'S01-T5'),
    building('归途广场亭', 'house', -12,-49,14,10,5,'S01-T6',180),
  ], [
    evidence('s01-streets','镇街路牌',-8,0,'南边的路通鹿角湾。要买药去西南角的后半场酒吧，补甲和镶宝石去北边的铁匠铺。'),
    object('s01-cp','白鹿桥镇整备处','checkpoint',0,-12,'长凳与清水旁可以安全整理装备；已领取的物资不会因休整补回。'),
  ], [], [obstacle('tree',-60,48,4,4,8),obstacle('tree',58,-48,4,4,8),obstacle('crate',49,-17,3,4,2)], p(0,-12), true),

  S02: area('S02','鹿角湾','白鹿停在木栈桥上。桥下的倒影里，多出一扇铁门。','town','marsh',132,112,p(25,17),[
    building('河运旧仓','barn',-28,24,24,16,8), building('坡街船工屋','house',29,-22,14,12,6),
    building('栈桥值房','house',-14,-37,13,11,5),
  ],[
    evidence('s02-rope','新系的渡绳',14,-26,'绳股里绞着一撮白毛。船工在柱上刻了支箭，指向东边的林间兽径。'),
  ],[],[obstacle('crate',-44,22,4,5,2),obstacle('tree',47,39,4,4,7)]),

  S03: area('S03','空誓墓园','一道低矮的石墙隔开了农舍和墓园。','wild','meadow',132,120,p(38,28),[
    building('田边农舍','house',-29,-27,18,16,7),building('谷物棚','barn',-44,-24,14,12,5),
    building('墓园守夜屋','ruin',28,29,16,12,4),
  ],[
    evidence('s03-hedge','倒伏的篱笆',-12,27,'最下层的细枝完好无损。有什么东西跃过篱笆，落地时踩翻了另一边的木桩。'),
  ],[],[obstacle('wall',-37,24,18,2,2),obstacle('wall',36,40,20,2,2),obstacle('rock',-46,-39,5,4,2),obstacle('tree',47,-8,4,4,8)]),

  S04: area('S04','血刃隘口','旧税房外的车道通往磨坊，北边另有一条采石路。','wild','stone',144,124,p(46,40),[
    building('桥边扣车棚','barn',-35,27,18,12,6),building('高地守望屋','ruin',34,29,16,14,5),
    building('侧口废税房','house',-34,-28,16,14,6),
  ],[
    evidence('s04-wheel','歪斜的车辙',-12,4,'车轮在这里猛转了半圈。路边的麦袋已经破了，一串小脚印踩着麦粒往磨坊去。'),
    object('s04-cp','隘口安全转角','checkpoint',0,-18,'石壁转角留出清理装备的位置。'),
  ],[],
  [obstacle('rock',-48,3,9,18,6),obstacle('rock',50,22,8,14,6),obstacle('crate',-28,34,3,3,2),obstacle('barrel',28,-12,2,2,2)],p(0,-18),true),

  S05: area('S05','白桦猎场','白桦林里，兽群绕过猎屋，转向北面的水轮。','wild','forest',144,124,p(60,24),[
    building('猎人营屋','house',-31,-27,20,14,6),building('晾皮棚','tent',-44,-23,14,10,4),
    building('岩脊巡林亭','tower',33,28,12,12,10),
  ],[
    evidence('s05-prints','树根间的白毛',17,8,'白毛挂在树根背风的一面。你抬头听了一阵，北边的磨坊竟一点水声也没有。'),
  ],[],[obstacle('tree',45,-37,4,4,10),obstacle('tree',-47,41,4,4,11),obstacle('tree',47,13,5,5,12),obstacle('rock',36,-40,8,5,3)]),

  S06: area('S06','芦苇避居营','芦苇丛深处的高台上，避雨屋还生着火。','camp','marsh',126,108,p(73,10),[
    building('西侧食棚','tent',-24,-21,7,6,3),building('共用修补棚','tent',29,-19,7,6,3),
    building('高台避雨屋','house',-26,24,18,14,6),building('芦苇藏物棚','tent',31,7,13,10,4),
  ],[
    evidence('s06-bowls','门外的空碗',-12,5,'半碗清水旁放着切碎的肉。最靠近棚屋的是狼印，旁边还有几枚很小的鹿蹄印。'),
  ],[],[obstacle('tree',-45,-36,4,4,8),obstacle('crate',-39,25,3,4,2)]),

  S07: area('S07','断轮磨坊','水轮卡住了。一个孩子抓着轮轴，脚下的水越涨越高。','town','forest',156,144,p(60,52),[
    building('废磨坊与水轮','mill',-52.5,39.5,13,11,9),building('旧驿房','inn',35,31,24,18,8),
    building('空置村舍','house',-35,-30,22,16,7),building('村口小工棚','workshop',33,-27,13,11,5),
  ],[
    evidence('s07-latch','磨坊地窖的插销',-11,31,'这边能拉开插销。石阶下的暗仓还有一条旧矿道，能绕到峭壁洞窟。'),
  ],[],
  [obstacle('crate',48,27,3,4,2),obstacle('barrel',17,-16,2,2,2),obstacle('tree',58,-47,4,4,9)]),

  S08: area('S08','陷井谷','采坑边的高道通往松岬哨塔。','wild','stone',148,136,p(43,67),[
    building('旧采坑吊棚','workshop',-33,-28,20,14,6),building('高道警戒残屋','ruin',32,31,15,12,5),
    building('誓痕隐龛背墙','ruin',-33,30,18,12,4),
  ],[
    evidence('s08-fault','采坑边的石屑',20,-25,'石屑还在往下滚。隔着山谷，你看见哨塔上有人连挥了三次火把。'),
  ],[],
  [obstacle('rock',-39,1,13,14,6),obstacle('rock',43,40,8,9,5),obstacle('rock',-54,-42,7,12,5)]),

  S09: area('S09','关外驯兽营','营地的灯还亮着。弥菈终于敢放下手里的包裹。','camp','meadow',156,144,p(23,72),[
    building('驯兽营库房','barn',-35,32,24,18,8),building('验蛋棚','tent',35,32,22,18,6),
    building('西侧兽帐','tent',-35,-31,22,16,6),building('东侧兽帐','tent',35,-31,22,16,6),
  ],[
    evidence('s09-lamp','帐边的灯',34.5,22.4,'灯下压着一张纸条。“若听到三声轻响，别敲回去。它会以为你是它妈妈。”'),
  ],[],
  [obstacle('crate',-49,32,4,6,2),obstacle('barrel',8,17,2,2,2),obstacle('wall',49,28,3,22,3)]),

  S10: area('S10','裂隘关','两座关墙之间，守门人正给最后一辆马车放行。','camp','stone',144,136,p(24,91),[
    building('北岭关墙西段','gate',-29,30,28,12,10),building('北岭关墙东段','gate',29,30,28,12,10),
    building('扣货值房','house',-31,-31,18,14,7),building('哨关修整棚','tent',32,-31,18,14,5),
  ],[
    evidence('s10-pillar-marks','石墩上的撞痕',-11,-12,'两排新鲜的齿痕留在横杆内侧。守门人说，是一头狼咬开了拴马的绳子。'),
    object('s10-cp','关前安全转角','checkpoint',0,-23,'石墙挡住了风，适合停下来整备。'),
  ],[],
  [obstacle('pillar',-3,0,1.4,1.4,2.8),obstacle('pillar',3,0,1.4,1.4,2.8),obstacle('barrel',19,13,2,2,2)],p(0,-23),true),

  S11: area('S11','松岬哨塔','哨塔下的路往西折向裂隘关。','ruin','stone',132,124,p(52,87),[
    building('松岬塔基','tower',-30,40,13,11,14),building('塔旁守夜屋','house',-44,34,15,12,6),
    building('断桥旧亭','ruin',-24,-29,12,10,4),
  ],[
    evidence('s11-fire','熄灭的火盆',-14,18,'炭灰还是热的。守望人把最后几根引火木带下了塔，给过关的人照路。'),
  ],[],[obstacle('rock',45,-24,8,14,5),obstacle('wall',29,41,20,2,2),obstacle('tree',-48,41,4,4,8)]),

  S12: area('S12','铁誓残院','石廊穿过坍塌的礼堂，另一端可以看见采石场。','ruin','stone',144,132,p(77,78),[
    building('坍塌礼堂','ruin',-32,30,28,20,10),building('誓院记录侧室','ruin',33,30,22,16,6),
    building('南侧檐廊残段','ruin',-34,-14,24,10,5),
  ],[
    evidence('s12-light','檐下的灯油',-12,4,'油碟边有一圈干净的爪印。风吹过石廊时，灯芯微微发红。'),
  ],[],
  [obstacle('rock',-45,-28,9,10,4),obstacle('wall',-34,43,30,2,3),obstacle('rock',46,43,6,6,4)]),

  S13: area('S13','断镐石场','从吊料平台放下矿梯，可以走进断链矿廊。','wild','stone',148,136,p(80,57),[
    building('露天采面旧支架','workshop',-33,31,24,18,8),building('工役登记棚','house',34,31,20,16,6),
    building('吊料机房','workshop',34,-30,20,16,7),
  ],[
    evidence('s13-rope','磨亮的绞把',-33,15,'绞把旁有人写下了下井的路。先下矿梯，再沿西廊走，暗仓那边有出口。'),
  ],[],
  [obstacle('rock',-48,-25,9,22,7),obstacle('crate',47,-30,4,5,2),obstacle('rock',48,44,7,8,6)]),

  S14: area('S14','湿林庄园','潮湿的围墙里，庄园的账房还亮着灯。','town','marsh',156,140,p(88,30),[
    building('湿林主宅','house',-35,32,26,20,11),building('独立账房','house',35,32,22,18,7),
    building('林边马厩','barn',-35,-31,24,16,8),building('庄园守门屋','gate',35,-31,20,14,7),
  ],[
    evidence('s14-note','潮湿的纸条',15,0,'“粮车留在门外。让孩子先进来。”落款被水泡开了。'),
  ],[],
  [obstacle('wall',-54,29,2,32,3),obstacle('wall',54,29,2,32,3),obstacle('tree',57,-45,4,4,10)]),

  S15: area('S15','古渠泵院','古渠的水位还在上涨，堤顶留着一条干路。','ruin','marsh',144,124,p(93,12),[
    building('古渠泵屋','workshop',-31,-29,18,13,7),building('堤路检修所','house',32,28,20,16,6),
    building('废水闸塔','tower',-42,-1,10,9,11),
  ],[
    evidence('s15-water','堤边刻线',-14,2,'今天的刻线比昨天高了一掌。上游漂下来一块刻着麦穗的木片。'),
  ],[],[obstacle('rock',48,41,8,7,4),obstacle('crate',-47,28,3,4,2)]),

  S16: area('S16','断岳驿口','山路沿驿亭向远处延伸。','wild','stone',144,128,p(96,67),[
    building('东境驿亭','inn',-31,29,22,18,7),building('石料称重棚','workshop',32,29,20,16,6),
    building('废关检查屋','gate',31,-29,18,14,7),
  ],[
    evidence('s16-post','驿亭路牌',-12,5,'“山路封闭。等驯兽师的灯号。”牌下挂着一串还没发出的铜铃。'),
  ],[],[obstacle('rock',-49,-30,8,16,6),obstacle('tree',48,-43,4,4,8)]),

  S17: area('S17','峭壁洞窟','崖边有一扇石门，门闩在洞厅一侧。','ruin','stone',128,120,p(64,70),[
    building('崖侧残亭','ruin',-28,-28,20,14,5),building('洞口石门框','gate',29,28,20,14,9),
    building('观察者旧旁屋','house',-28,29,18,14,6),
  ],[
    evidence('s17-door','石门的缝隙',15,23,'石缝里透出一丝风。得从暗仓走进鸣岩洞厅，才能从里面拉开石门。'),
  ],[],[obstacle('rock',44,-25,12,26,8),obstacle('rock',-43,1,9,16,6),
   obstacle('cave-pier',-8.2,-15.4,4.4,8.7,5.5),obstacle('cave-pier',8.4,-10.3,4.2,9.2,6.1),obstacle('cave-pier',8.9,29.8,3.7,7,5.2)]),

  S18: area('S18','残旗军需站','军需站废弃后，赶路的人把这里当成了临时驿场。','ruin','meadow',128,112,p(11,12),[
    building('废军需仓','barn',-28,26,24,18,8),building('车道小值房','house',29,26,18,14,6),
    building('旧修车棚','workshop',29,-26,18,14,6),
  ],[
    evidence('s18-mark','仓门旁的记号',-13,0,'一根木炭画出两只鹿角。最后一笔朝下，指向鹿角湾的木栈桥。'),
  ],[],[obstacle('crate',-43,24,4,5,2),obstacle('tree',-43,-35,4,4,9),obstacle('wall',30,39,20,2,3)]),

  S19: area('S19','林间兽径','几行兽迹从林间穿过，绕开了高坡下的猎屋。','wild','forest',144,128,p(45,18),[
    building('高坡箭位残棚','ruin',-32,30,20,14,5),building('幸存者藏身猎屋','house',32,-29,18,14,6),
    building('路旁破车棚','barn',-32,-30,20,14,6),
  ],[
    evidence('s19-survivor','猎屋门前的麦粒',32,-18,'一串被踩扁的麦粒通往白桦猎场。木门背后，有人轻轻插上了门闩。'),
  ],[],
  [obstacle('tree',47,34,4,4,11),obstacle('tree',-48,-42,4,4,10),obstacle('rock',47,-39,7,6,4),obstacle('barrel',22,22,2,2,2)]),

  S20: area('S20','铁脊观察台','山脊上能望见镇街和营地之间的旧车道。','wild','stone',128,120,p(8,65),[
    building('铁脊旧警戒屋','house',-28,28,20,16,7),building('山脊观察残塔','tower',29,28,14,14,12),
    building('背风修路棚','workshop',-28,-27,18,14,5),
  ],[
    evidence('s20-sign','山脊路标',-13,25,'“兽潮过境。进营先到裂隘关领路条。”字迹旁盖着狼爪印。'),
  ],[],[obstacle('rock',44,-25,10,20,7),obstacle('rock',-43,1,8,14,5)]),

  'S01-T1': townRoom('S01-T1','后半场酒吧','炉边还坐着几个赶夜路的人。弥菈把一件布包放在吧台上，等你接下护送的差事。',17,14,'news',[
    {id:'journey-board:S01-T1',action:'journey_board',label:mercenaryText('sign'),description:mercenaryText('boardHelp'),x:-3.35,z:-5.12,radius:1.35},
    object('s01-supplies','布兰 · 药剂与补给','merchant',5.2,-1.75,'布兰从吧台下取出一瓶红药：“出门前补齐药水吧，护具也在这里。”',{actor:'shop-npc-supplies',actorModel:'npc-bran',merchant:'supplies',staffPosition:p(4.84,-4.82)}),
    object('t1-mira','弥菈 · 护送委托','offer',-4.65,-1.1,'弥菈把包裹往里挪了挪。“我们得在天黑前赶到关外驯兽营。”',{actor:'mira',merchant:'mira',staffPosition:p(-4.65,-4.31)}),
    object('t1-lockbox','拆械 · 遗落的铜簧匣','dice_check',6.8,2.05,'无人认领的铜簧匣；沿旧痕拆解锁舌，失败不影响委托。',{check:'inn-lockbox'}),
  ],[
    obstacle('counter',4.84,-3.4,5.35,1.28,1.12),
    obstacle('counter',-4.64,-2.89,4.8,1.26,1.08),
    obstacle('desk',4.85,4.84,4.46,2.14,1.22),
  ],[]),

  'S01-T2': townRoom('S01-T2','远征行会厅','行会在这里登记路况和失物。',14,12,'news',[
    evidence('t2-board','行会告示',-4,2.92,'南渡的船都停了。谁要去磨坊，沿着鹿角湾东侧的林径走。'),
  ],[
    obstacle('desk',-4.1,4.2,3.8,1,.88),obstacle('shelf',-4.3,5.05,3.65,.52,1.85),
    obstacle('desk',4.05,4.2,3.7,1,.88),obstacle('shelf',4.3,5.05,3.65,.52,1.85),
    obstacle('counter',-4.65,-3.55,3.25,1.08,1.04),obstacle('bench',4.25,-3.55,2.9,.72,.48),
  ],[]),

  'S01-T3': townRoom('S01-T3','洛恩铁匠铺','洛恩守着炉火，琳娜在另一边打磨宝石。',19,15,'ens',[
    object('s01-jeweler','琳娜 · 宝石与镶嵌','merchant',4.75,0,'琳娜逐颗标明宝石属性和金币价格。购入的宝石可无损拆卸，培养不因换装丢失。',{actor:'shop-npc-jeweler',actorModel:'npc-linna',merchant:'jeweler',staffPosition:p(4.75,-2.45)}),
    object('t3-lorn','洛恩 · 铁匠','merchant',-3.95,.2,'洛恩把锤子放在砧边。“要出远门？先让我看看你的武器。”',{actor:'lorn',merchant:'lorn',staffPosition:p(-2.25,-1.3)}),
    evidence('t3-note','修车账本',0,4,'今天送来三根一模一样的断轴。洛恩在每个名字后面写着“先修，回来再付”。'),
  ],[
    obstacle('forge',-5.45,-2.28,4.65,2.9,4.3),
    obstacle('jewel-bench',5.9,-5.15,4.35,1.85,1.85),obstacle('counter',5.25,-1.4,5.65,1.32,1.12),
    obstacle('desk',4.7,5.55,4,1.25,.92),obstacle('shelf',7.55,5.9,1.45,.8,1.85),
    obstacle('crate',-7.4,5.35,1.65,1.4,1.05),obstacle('shelf',-5.95,-5.95,3.2,.85,1.65),
  ],[]),

  'S01-T4': townRoom('S01-T4','南渡转运仓','河岸仓院里堆着来不及装船的麦袋。',18,14,'ens',[
    evidence('t4-watergate','水门边的刻线',-4.15,-3.7,'退水线下还贴着一枚白色鳞片。弯腰再看，原来只是一片被磨得很薄的贝壳。'),
  ],[
    obstacle('counter',-4.65,4.65,4.95,1.12,1.05),obstacle('shelf',-5.7,5.97,4.4,.72,1.85),
    obstacle('shelf',5.1,5.85,5.35,.94,2.15),obstacle('crate',6.15,4.15,2.25,1.4,1.15),
    obstacle('crate',4.05,4.35,1.4,1.3,.85),obstacle('crate',5.65,-4.55,2,1.65,1.35),
    obstacle('barrel',7.45,-4.75,.92,.92,1.2),obstacle('barrel',6.8,-3.13,.85,.85,1.05),
  ],[],'marsh'),

  'S01-T5': townRoom('S01-T5','镇拘留所','值房后面的旧牢门敞开着。',13,11,'wns',[
    evidence('t5-registry','值房登记簿',-3.8,2.4,'最后一栏写着“借出毛毯十七条”。往下是几个孩子画的小人。'),
  ],[
    obstacle('desk',-3.75,3.75,3.35,.98,.88),obstacle('bench',3.85,4.1,2.5,.7,.48),
    obstacle('shelf',4.3,-3.55,2.85,.85,1.7),obstacle('bench',-4.55,-2.75,1.65,.65,.46),
  ],[obstacle('bars',2.05,3.35,.24,3.5,2.3),obstacle('bars',4.9,1.55,2.15,.24,2.3)],'stone'),

  'S01-T6': townRoom('S01-T6','归途广场亭','广场亭里留了几张空椅子。',20,16,'nws',[
    evidence('t6-return','回返记录',-5.1,3.4,'找回家人的人用炭笔把名字圈起来。纸面上有大大小小十几个圆。'),
  ],[
    obstacle('desk',-5.65,4.9,5,1.2,.9),obstacle('shelf',-6.25,6.8,4.4,.75,1.7),
    obstacle('desk',6.4,-4.3,4.65,1.2,.88),obstacle('bench',6.45,-5.85,4.35,.68,.48),
    obstacle('shelf',7.1,5.25,3.8,.82,1.55),obstacle('bench',-6.4,-5.35,3.75,.75,.48),
  ],[],'meadow'),

  'U1-01': area('U1-01','暗仓货栈','暗仓的西廊通向鸣岩洞厅，东廊接矿道。','underground','cave',136,116,p(60,52),[
    building('旧账架室','house',-30,27,22,16,5),building('看守卸货房','workshop',31,27,22,16,6),
    building('侧道货物棚','barn',31,-28,22,16,6),
  ],[
    evidence('u101-ledger','潮湿的货单',-30,15,'一批旧铁门经这里送往沉钟闸室。收货人一栏画着一只手。'),
  ],[],
  [obstacle('rock',-47,-26,9,24,6),obstacle('crate',45,28,4,6,3)]),

  'U1-11': area('U1-11','沉钟闸室','南侧干阶通向旧排水绞盘，东面有一条水渠。','underground','cave',96,112,p(6.12,47.46),[
    building('沉钟闸架','ruin',19,39,10,6,5),building('旧排水绞盘','workshop',-23,37,7,5,4),
  ],[
    evidence('u111-reflection','绞盘下的水光',-23,31,'绞盘上已经没有铁链，水里却垂着一道链影。你伸手一碰，影子碎成几片。'),
    object('u111-stair-rest','闸室入口的石阶平台','checkpoint',5,-43,'入口的石壁挡住了闸室里的动静，可以在灯下整备，再沿原路回暗仓。'),
  ],[],[
    obstacle('rock',-24,-39,25,30,6),obstacle('rock',24,-39,25,30,6),
    obstacle('rock',-40,10,14,60,7),obstacle('rock',43,18,9,62,7),obstacle('rock',-29,48,19,10,7),
    obstacle('rock',-4,52,25,6,7),obstacle('rock',24,51,23,8,7),
    obstacle('pillar',-11,12,1.4,1.4,2.2),obstacle('pillar',11,12,1.4,1.4,2.2),
  ],p(0,-45),true),

  'U1-02': area('U1-02','鸣岩洞厅','水滴声从高低错落的岩台之间传来。','underground','cave',128,116,p(64,70),[
    building('旧测声棚','workshop',-28,27,20,14,5),building('通地表的石门基座','gate',35,24,14,10,9),
    building('岩台避风小室','ruin',-28,-27,18,14,5),
  ],[
    evidence('u102-ramp','岩台间的干坡',-12,-24,'坡上的碎石是干的。一串湿脚印沿坡而下，朝暗仓的方向去了。'),
    evidence('u102-mark','洞厅刻箭',-15,4,'箭头指向东北的石门。门闩松动了，可以从这里推开。'),
  ],[],[obstacle('rock',43,-24,12,22,8),obstacle('rock',-43,0,9,18,5)]),

  'U1-03': area('U1-03','断链矿廊','支架间的矿道通往暗仓，北侧有一架固定梯。','underground','cave',144,116,p(80,57),[
    building('西段支护工房','workshop',-33,27,24,16,6),building('矿梯机台','tower',33,27,16,16,10),
    building('东段旧工具间','house',33,-27,22,16,5),
  ],[
    evidence('u103-mark','矿工的记号',-14,0,'“上面的梯子收走了就往西走。暗仓南边的石阶通磨坊。”'),
  ],[],
  [obstacle('rock',-49,-27,10,24,7),obstacle('wall',34,42,22,2,4)]),

  'U1-04': area('U1-04','余火居所','避难的人在旧工房里摆了长桌。','underground','warm',144,128,p(68,62),[
    building('工匠共用厨房','house',-33,30,24,18,6),building('值守居所','house',34,30,24,18,7),
    building('测绘与修补间','workshop',35,-18,18,12,6),building('工匠旧卧房','house',-38,-23,17,12,6),
  ],[
    evidence('u104-warm','炉边的水壶',11,6,'壶身烫手。有人把一条湿透的小围巾搭在了炉边。'),
    object('u104-cp','工匠公共空地整备','checkpoint',0,-12,'公共空地可安全整备和保存，火炉里还有炭。'),
  ],[],[obstacle('crate',-49,28,4,5,2)],p(0,-12),true),

  'U1-05': area('U1-05','铁锁监区','铁栏背后传来细小的抓挠声。','underground','cave',148,128,p(72,58),[
    building('西侧囚工房','gate',-34,30,26,18,7),building('监工值房','house',35,30,24,18,7),
    building('强制工作带','workshop',35,-30,26,18,7),building('检修工具小室','house',-34,-29,20,16,5),
  ],[
    evidence('u105-paw','栏杆下的油布',-34,17,'一只田鼠正费力地把油布拖过栏杆。你抬起布角，它叼着一截麦穗钻了过去。'),
  ],[],
  [obstacle('crate',49,28,4,5,3),obstacle('barrel',9,22,2,2,2),obstacle('rock',-52,-30,7,18,6)]),

};
