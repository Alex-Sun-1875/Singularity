import type {Building} from '../../core/Contracts';

// Actual walking metres for compact and vertical silhouettes. A side post
// shares neither the footprint of a city gate nor the width of its staircase.
type Parcel=readonly [width:number,depth:number,height:number,style:Building['style']];
const crownParcels={
 'crown-night-gate':[13,7.6,11,'gate'],
 'crown-night-tower':[6.4,5.8,12,'tower'],
 'crown-night-arcade':[12,5.2,7.2,'gate'],
 'crown-night-hall':[11.6,7.6,9.4,'house'],
 'crown-night-house':[7.3,6,8.4,'house'],
 'crown-night-forge':[10,7,8.4,'workshop'],
 'crown-night-kiosk':[4.3,3.2,5.5,'house'],
 'crown-night-store':[10.8,7.3,9,'barn'],
 'crown-night-archive':[12.6,8.2,11.8,'house'],
 'crown-night-treasury':[10,7,8,'barn'],
 'crown-night-pavilion':[9.4,6.6,8.1,'tent'],
 'crown-night-barracks':[9,6.2,5.9,'tent'],
 'crown-night-hoist':[10,7,9,'workshop'],
 'crown-night-pump':[8,6.3,8.6,'workshop'],
 'crown-night-prison':[11.6,8.2,10,'house'],
 'crown-night-shrine':[7.6,6,8,'house'],
} as const satisfies Record<string,Parcel>;
export const facadeParcels:Readonly<Partial<Record<string,Parcel>>>={
 ...crownParcels,
 'river-chapel':[9,6.4,9,'house'],
 'vault-pump':[9.8,7,7.5,'workshop'],
 'town-booth':[5,3.8,4.5,'house'],
 'pillar':[3,2.6,5,'ruin'],
 'tower-small':[6,5,8,'tower'],
};

// Keep the three story landmarks first. Workshops share service yards,
// shops sit on the square and the palace guard leaves the centre open.
// Drawing, parcels and entrances all read the same ordered street plan.
type CrownFacade=keyof typeof crownParcels extends `crown-night-${infer Name}`?Name:never;
type CrownPlot=readonly [name:string,facade:CrownFacade|null,x:number,z:number];
export const crownBlocks:Readonly<Record<string,readonly CrownPlot[]>>={
 F01:[
  ['外集住屋','house',-31,27],['征工车棚','store',-44,25],['城防令告示亭','kiosk',34,-3],
  ['织工家','house',-10,-46],['布行','kiosk',9,-41],['茶商','house',18,-44],
  ['河运栈','store',31,-45],['钱庄','treasury',-33,-41],['商队棚','pavilion',-47,-41],
  ['小食铺','kiosk',-22,-15],['杂货铺','house',-32,-16],['谷物行','store',47,-4],
  ['香料摊','kiosk',23,-4],['集市长棚','pavilion',29,24],['市集住户','house',42,25],
  ['灯油商','kiosk',-20,28],
 ],
 F02:[
  ['流火街工坊','forge',-34,22],['工匠家属住屋','house',34,23],['接应院门','arcade',-35,-2],
  ['炉工屋','house',-10,-44],['柴炭铺','kiosk',10,-41],['炭仓','store',21,-42],
  ['工匠会所','hall',-28,-45],['铁料库','store',-42,-45],['煤铺','kiosk',-47,-1],
  ['工徒屋','house',-23,-2],['匠人长屋','house',25,-13],['风箱铺','forge',37,-13],
  ['临街柜台','kiosk',47,-11],['熔料栈','store',-48,22],['钉匠铺','kiosk',-23,24],
  ['配件行','house',46,22],
 ],
 F03:[
  ['黑冠西门楼','gate',-38,20],['通行登记房','house',-24,22],['西门侧岗','tower',-50,19],
  ['西关岗楼','tower',-10,-43],['关税所','house',10,-44],['押运仓','store',22,-45],
  ['西关廊','arcade',-24,-44],['巡夜屋','house',-37,-43],['车马棚','store',-49,-43],
  ['西口商亭','kiosk',-26,-14],['寄存所','house',-37,-15],['外城值房','tower',43,-13],
  ['关前商铺','kiosk',31,-12],['旅商行栈','store',35,23],['驿馆','hall',49,22],
 ],
 F04:[
  ['铁锁工位','forge',-33,31],['备用镜组室','treasury',-47,30],['检修安全房','house',30,25],
  ['材料行','store',-12,-45],['工伤值室','house',10,-43],['倒链车间','hoist',23,-44],
  ['冷却间','pump',-37,-26],['炉料库','store',-50,-25],['工头住屋','house',-31,-5],
  ['日工铺','kiosk',-21,-4],['账库','treasury',32,-12],['铁件仓','store',46,-12],
  ['吊料房','hoist',45,23],
 ],
 F05:[
  ['黑旗兵棚','barracks',-36,23],['旧营办公间','pavilion',-50,24],['营后见证室','house',34,-17],
  ['外岗','tower',10,-45],['卫队帐','barracks',-11,-43],['粮秣棚','store',-25,-44],
  ['宿营帐','barracks',32,-41],['哨帐','barracks',44,-42],['驿骑帐','pavilion',-41,-13],
  ['马料棚','store',-28,-14],['小营帐','barracks',47,-16],['东岗','tower',37,25],
  ['传令棚','barracks',25,26],
 ],
 F06:[
  ['黑印文书院','archive',-40,35],['征掘令正本室','treasury',-54,34],['侧道读刻亭','kiosk',27,20],
  ['借阅亭','kiosk',-9,-41],['誊录房','house',10,-44],['封文库','treasury',23,-44],
  ['西侧书廊','arcade',-33,-35],['档室','hall',-48,-36],['抄录人家','house',-27,-7],
  ['装订坊','house',-38,-7],['审阅庭','hall',35,-11],['书吏亭','kiosk',46,-9],
  ['内库','treasury',40,18],['侧院廊','arcade',-25,36],
 ],
 F07:[
  ['东仓旧库','store',-37,29],['暗街接应屋','house',-49,27],['实走出口亭','arcade',34,-21],
  ['货单亭','kiosk',9,-41],['夜班房','house',-10,-44],['旧料仓','store',-23,-44],
  ['暗街南仓','store',22,-44],['报价亭','kiosk',45,-20],['驿夫小屋','house',-30,-11],
  ['西库','store',-43,-12],['装车棚','hoist',35,26],['过磅房','house',47,27],
  ['夜市摊','kiosk',-25,31],
 ],
 F08:[
  ['铁旗岗楼','tower',-30,21],['警戒镜棚','pavilion',33,22],['盾阵值房','barracks',46,24],
  ['传令室','house',10,-44],['西旗营','barracks',-12,-44],['旗库','treasury',-25,-44],
  ['军议房','hall',34,-33],['东旗塔','tower',48,-32],['司仪亭','pavilion',-31,-14],
  ['巡防廊','arcade',-45,-14],['队列值房','barracks',-42,21],
 ],
 F09:[
  ['西境弩台机房','hoist',-40,27],['西台值守棚','tower',-27,29],['固定销安全亭','barracks',-52,26],
  ['西墙角楼','tower',10,-44],['巡检屋','house',-10,-43],['机具仓','store',-23,-44],
  ['西侧吊楼','hoist',-39,-16],['修缮间','house',-52,-15],['备班帐','barracks',31,-22],
  ['物资仓','store',44,-22],['内墙哨楼','tower',35,24],
 ],
 F10:[
  ['东境弩台机房','hoist',40,27],['东台值守棚','barracks',26,29],['拆机安全亭','tower',51,26],
  ['东墙岗所','tower',-10,-44],['机师值房','house',11,-44],['东库','store',23,-44],
  ['巡查屋','house',35,-14],['备用机房','hoist',48,-15],['守夜帐','barracks',-32,-19],
  ['指挥帐','pavilion',-45,-19],['望楼','tower',-39,25],
 ],
 F11:[
  ['凌城连廊','arcade',-38,27],['天穹侧龛','shrine',38,29],['墙路岗房','tower',-51,26],
  ['廊下灯亭','shrine',-10,-44],['内城卫塔','tower',11,-43],['西廊','arcade',-27,-44],
  ['佑民堂','hall',33,-27],['旧院廊','arcade',48,-26],['祭司屋','house',-37,-11],
  ['侧龛','shrine',-25,-10],['连廊东段','arcade',52,28],
 ],
 F12:[
  ['决战整备亭','pavilion',-29,23],['双台核验室','hall',-43,24],['返回外城门房','gate',36,-27],
  ['行医帐','pavilion',-11,-43],['补缀棚','barracks',11,-43],['寄物屋','house',22,-44],
  ['运粮仓','store',-38,-20],['集结帐','barracks',-25,-19],['门边值房','tower',49,-26],
  ['传令官邸','hall',36,26],['起誓亭','pavilion',23,27],
 ],
 F13:[
  ['黑冠号令台',null,-38,29],['内弩口机房','hoist',32,28],['决战庭卫房','tower',44,27],
  ['左仪门','tower',-12,-44],['右仪门','tower',12,-44],['左仪廊','arcade',-26,-44],
  ['右仪廊','arcade',26,-44],['宫廷左卫','hall',-45,-17],['宫廷右卫','hall',45,-17],
 ],
 F14:[
  ['黑冠军械主库','treasury',-37,24],['同侧绞盘房','hoist',-51,23],['终誓侧格室','shrine',34,25],
  ['仓前岗楼','tower',-11,-44],['领料房','house',10,-43],['领用柜','kiosk',19,-42],
  ['机修棚','forge',-35,-24],['炭库','store',-48,-24],['转运吊房','hoist',35,-12],
  ['备用仓','store',49,-12],['计件屋','house',-25,25],['库卫塔','tower',45,25],
 ],
 F15:[
  ['黑冠档案楼','archive',-35,30],['现行征令室','treasury',36,26],['回访阅卷房','hall',-50,30],
  ['卷宗收发屋','house',-10,-44],['对勘亭','kiosk',9,-41],['抄写员家','house',19,-43],
  ['装订厅','hall',-35,-26],['档库','treasury',-49,-26],['簿册亭','kiosk',-25,-7],
  ['旁听廊','arcade',32,-14],['侧档库','treasury',46,-15],['值勤屋','house',49,27],
 ],
 F16:[
  ['干壕检修门','gate',-32,-11],['外城坡亭','pavilion',34,15],['旧渠检修屋','pump',44,-35],
  ['护壕瞭望台','tower',10,-44],['水工棚','barracks',-11,-43],['堤下泵房','pump',-41,-37],
  ['库车棚','store',32,-35],['验水屋','house',46,14],
 ],
 F17:[
  ['铁棘扣押房','prison',-40,28],['检修侧箱棚','store',38,27],['坡上约谈亭','pavilion',-26,29],
  ['检修棚','hoist',12,-44],['押送值房','house',-10,-43],['班房','store',-23,-44],
  ['牢门外哨','tower',-38,-13],['寄存仓','store',-51,-14],['修理屋','house',35,-18],
  ['排水间','pump',47,-18],['轮班帐','pavilion',51,29],
 ],
};

// Paved cross streets run along the shopfronts. The third coordinate
// locates their junction with the main approach from the arrival square.
// The open camps and the dry moat retain their less regular walking trails.
type Street=readonly [west:number,z:number,junction:number,east:number];
export const crownStreets:Readonly<Partial<Record<string,readonly Street[]>>>={
 F01:[[-47,-34,0,31],[-32,-8,-4,-4],[-4,3,-4,47],[-44,34,2,42]],
 F02:[[-42,-35,0,21],[1,-6,1,47],[-47,4,1,1],[-48,30,2,46]],
 F03:[[-49,-37,0,22],[-37,-7,2,43],[-50,30,-2,49]],
 F04:[[-12,-36,0,23],[-50,-19,-5,-5],[-5,-5,-5,46],[-31,1,-5,-5],[-47,38,1,1]],
 F06:[[-9,-36,0,23],[-48,-29,0,0],[-38,0,0,46],[0,26,0,40],[-54,42,0,0]],
 F07:[[-23,-36,0,22],[2,-14,2,45],[-43,-4,2,2],[-49,36,-3,47]],
 F08:[[-25,-37,0,0],[0,-26,0,48],[-45,-7,0,0],[-42,31,0,46]],
 F09:[[-23,-37,0,10],[-52,-9,0,0],[-52,35,-6,-6]],
 F10:[[-10,-37,0,23],[0,-7,0,48],[6,35,6,51]],
 F11:[[-27,-37,0,11],[0,-19,0,48],[-37,-4,0,0],[-51,35,0,52]],
 F12:[[-11,-36,0,22],[1,-20,1,49],[-38,-12,1,1],[-43,33,1,36]],
 F13:[[-26,-37,0,26],[-45,-10,0,45]],
 F14:[[-11,-36,0,19],[-48,-17,-2,-2],[-2,-5,-2,49],[-51,32,-2,45]],
 F15:[[-10,-37,0,19],[-49,-19,0,0],[0,-8,0,46],[-50,37,0,49]],
 F17:[[-23,-36,0,12],[-51,-6,0,47]],
};

// In each area's authored landmark order. A null entry is an existing
// modelled portal or palace. Keep the navigation footprints and entrances.
export const regionalFacades:Readonly<Partial<Record<string,readonly (string|null)[]>>>={
 S02:['river-warehouse','river-fisher','river-customs'],
 S03:['town-cottage','town-granary','river-chapel'],
 S04:['highland-depot','highland-bastion','ruin'],
 S05:['river-lodge','highland-depot','tower-small'],
 S06:['market-bread','market-cloth','river-fisher','town-granary'],
 S07:['river-mill','river-inn','town-cottage','highland-depot'],
 S08:['highland-headframe','ruin','gothic-angel'],
 S09:['river-warehouse','crown-pavilion','tent','tent'],
 S10:['highland-bastion','highland-bastion','river-customs','highland-depot'],
 S11:['tower','river-lodge','ruin'],
 S12:['gothic-nave','river-chapel','gothic-arcade'],
 S13:['highland-headframe','highland-registry','highland-crane'],
 S14:['river-inn','river-customs','town-granary','river-lodge'],
 S15:['river-pump','highland-depot','tower'],
 S16:['highland-inn','highland-depot','ruin'],
 S17:['ruin',null,'vault-home'],
 S18:['river-warehouse','highland-bastion','highland-depot'],
 S19:['ruin','river-lodge','highland-depot'],
 S20:['highland-bastion','ruin','highland-depot'],

 B01:['highland-mine-gate','river-customs','tent'],
 B02:['river-fisher','tower-small','pillar'],
 B03:['river-customs','river-inn','river-fisher'],
 B04:['highland-kiln','river-pump','river-warehouse'],
 B05:['river-inn','river-lodge','town-granary'],
 B06:['highland-depot','river-warehouse','highland-registry'],
 B07:['gothic-bell','tower','town-booth'],
 B08:[null,'river-customs','river-chapel'],
 B09:['river-warehouse','river-customs','town-booth'],
 B10:['river-warehouse','highland-crane','river-customs'],
 B11:['highland-crane','highland-winch','river-customs'],
 B12:['river-pump','town-booth','river-warehouse'],
 B13:['river-fisher','river-lodge','tower-small'],
 B14:['shipwreck','tent','highland-depot'],
 B15:['town-cottage','river-lodge','pillar'],
 B16:['river-fisher','river-customs','river-inn'],
 B17:['gothic-tomb','gothic-angel','river-pump'],
 B18:['river-inn','river-customs','town-booth'],

 ...Object.fromEntries(Object.entries(crownBlocks).map(([id,plots])=>
  [id,plots.map(([,key])=>key?'crown-night-'+key:null)])),

 'U1-06':[null,'vault-mirror','vault-prison'],
 'U1-07':['vault-furnace','vault-pump','vault-hoist'],
 'U1-08':[null,'vault-prison','vault-shrine'],
 'U1-09':['vault-hoist','vault-stairs','vault-pump'],
 'U1-10':['vault-stairs','vault-shrine','vault-home'],
 'U1-11':['vault-pump','vault-hoist'],
 'U2-01':['vault-pump','vault-prison','vault-bedroom'],
 'U2-02':['vault-stairs','vault-mirror','vault-pump'],
 'U2-03':['vault-hoist','vault-pump','vault-stairs'],
 'U2-04':['vault-home','vault-library','vault-tools'],
 'U2-05':['gothic-bell','vault-shrine','vault-stairs'],
 'U2-06':['vault-library','vault-survey','vault-home'],
 'U2-07':[null,'vault-survey','gothic-orrery'],
 'U2-08':['gothic-prison','vault-home','vault-library'],
 'U2-09':['vault-pump','vault-prison','vault-stairs'],
};

// Local metres, in LANDMARKS order. Berths and hoists flank the working
// decks. Keep the centre of a combat court free and group its service rooms
// into a wing. The five halls retain their own approach and portal axes.
type Site=[x:number,z:number];
export const districtPlots:Readonly<Record<string,readonly [Site,Site,Site]>>={
 B01:[[-40,34],[-25,30],[-24,-31]],
 B02:[[34,-27],[35,16],[-32,-30]],
 B03:[[-33,26],[31,28],[25,-35]],
 B04:[[-39,27],[-24,30],[30,16]],
 B05:[[-34,24],[33,19],[-46,33]],
 B06:[[31,-17],[35,-36],[19,-32]],
 B07:[[-31,35],[30,27],[-33,11]],
 B08:[[-38,29],[38,27],[-50,9]],
 B09:[[39,-30],[40,-6],[26,-32]],
 B10:[[18,-31],[48,0],[-30,-26]],
 B11:[[31,-32],[32,-10],[-30,-23]],
 B12:[[26,-34],[52,-5],[24,-9]],
 B13:[[32,-5],[-34,-25],[-31,23]],
 B14:[[20,-32],[24,5],[20,-9]],
 B15:[[-32,23],[-47,19],[40,-34]],
 B16:[[-15,-34],[18,-10],[34,-12]],
 B17:[[-34,26],[-51,26],[32,-20]],
 B18:[[-31,30],[-46,24],[28,19]],

 'U1-06':[[-38,29],[39,26],[-37,-24]],
 'U1-07':[[-39,29],[34,27],[34,12]],
 'U1-08':[[-38,29],[39,25],[33,-27]],
 'U1-09':[[29,-32],[37,30],[30,-14]],
 'U1-10':[[-33,30],[-29,12],[31,-23]],
 'U2-02':[[-33,30],[27,28],[26,-35]],
 'U2-03':[[28,-10],[28,-34],[-33,-12]],
 'U2-04':[[-31,24],[-46,20],[32,-24]],
 'U2-05':[[-38,29],[38,29],[-38,-27]],
 'U2-06':[[-36,24],[-52,31],[34,24]],
 'U2-07':[[-38,29],[38,28],[29,-34]],
 'U2-08':[[-36,26],[-37,10],[31,26]],
 'U2-09':[[33,-40],[34,-11],[-33,-18]],
};
