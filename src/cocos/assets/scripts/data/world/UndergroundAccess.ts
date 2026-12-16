import type {ExitDef,Obstacle} from '../../core/Contracts';

export type UndergroundAccessKind='cellar-door'|'cellar-stair'|'mine-head'|'mine-ladder';
type Site={kind:UndergroundAccessKind;name:string;verb:string;way:string;yaw:0|180;hintFlag?:string;art?:'bell-sluice'};
export const bellSluiceFooting={inner:1.49,outer:2.39,front:.32,back:-1.54};
export const bellSluiceLamp={x:1.94,z:.36,height:1.01};
export const UNDERGROUND_ACCESS:Readonly<Partial<Record<string,Site>>>={
 'E01-S07':{kind:'cellar-door',name:'水轮地窖',verb:'下石阶',way:'水轮东侧的石拱下面，旧石阶通向暗仓货栈。',yaw:0,hintFlag:'early:c1-mill-rescue'},
 'E01-U1-01':{kind:'cellar-stair',name:'磨坊回程石阶',verb:'上石阶',way:'沿石阶上行，回到断轮磨坊的水轮边。',yaw:0},
 'u1-bell-sluice-U1-01':{kind:'cellar-door',name:'沉钟闸门',verb:'下干阶',way:'暗仓南侧的石阶通向沉钟闸室，查过水轮边的钟声后可打开。',yaw:0,art:'bell-sluice'},
 'u1-bell-sluice-U1-11':{kind:'cellar-stair',name:'暗仓回程石阶',verb:'返回暗仓',way:'沿来时的干阶上行，回到暗仓货栈，水轮地窖仍可返回磨坊。',yaw:0,art:'bell-sluice'},
 'E02-S13':{kind:'mine-head',name:'吊料平台矿梯',verb:'下矿梯',way:'吊料架下的固定梯通向断链矿廊。',yaw:0},
 'E02-U1-03':{kind:'mine-ladder',name:'石场回程矿梯',verb:'攀梯',way:'抓住木架间的梯档，攀回断镐石场。',yaw:180},
};

// The landing is centred in the gap. Solid masonry and timber are at its sides.
export function undergroundAccessPiers(exit:ExitDef):Obstacle[]{
 const site=UNDERGROUND_ACCESS[exit.id];if(!site)return [];
 const rock=site.kind.startsWith('cellar'),direction=site.yaw===180?-1:1;
 if(site.art==='bell-sluice'){
  const {inner,outer,front,back}=bellSluiceFooting;
  return [-1,1].map(side=>({kind:'building',x:exit.x+side*(inner+outer)/2,
   z:exit.z+direction*(front+back)/2,width:outer-inner,depth:front-back,height:2.75}));
 }
 return [-1,1].map(side=>({kind:'building',x:exit.x+side*(rock?1.75:1.65),z:exit.z-direction*(rock?.15:.64),
  width:rock?.48:.30,depth:rock?2.6:.45,height:rock?2.75:3.7}));
}
