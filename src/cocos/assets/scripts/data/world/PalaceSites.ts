import type {Building,Obstacle} from '../../core/Contracts';

export type PalaceKind = 'bell' | 'mirror' | 'command' | 'armory' | 'reflector';
export interface PalaceSite {
 kind:PalaceKind;
 landmark:string;
 width:number; depth:number; height:number;
 observation:string;
}

// The front court shares the existing clue and arrival routes. The building
// dimensions are in walking metres, after ordinary house-size compression.
export const PALACE_SCALE=1.5;
const base={width:20*PALACE_SCALE,depth:14*PALACE_SCALE};
export const PALACE_SITES:Partial<Record<string,PalaceSite>>={
 'U1-06':{kind:'armory',landmark:'三誓陈列厅',...base,height:10.3*PALACE_SCALE,
  observation:'三誓玄铁殿的剑龛从两侧逐级抬高，旧剑的银刃照亮中央走廊，誓文留在剑座下。南侧的三向机关仍可从两翼靠近。'},
 'U1-08':{kind:'reflector',landmark:'天火接触台',...base,height:9.5*PALACE_SCALE,
  observation:'天火引辉宫的白铜叶片斜对中央炉环。廊下能看见折回的冷白炉光，沿干燥的导管道可以走向接触点。白铜拱门下，石阶通往炉底的引光环廊。'},
 B08:{kind:'bell',landmark:'沉钟旧堂',...base,height:11.8*PALACE_SCALE,
  observation:'沉钟会盟殿的两口铜钟分悬两翼，石拱下的旧约铺在双方都能看见的位置。去侧室的回廊通向礼拜干阶。'},
 'U2-07':{kind:'mirror',landmark:'禁域镜阵厅',...base,height:11.3*PALACE_SCALE,
  observation:'双镜星仪宫的两重银环高低相望。移步侧廊，冷光先后照出迁行与静眠的刻图。'},
 F13:{kind:'command',landmark:'黑冠号令台',...base,height:11.4*PALACE_SCALE,
  observation:'黑冠敕令宫的绯红军幔垂在号令廊两侧。两座内弩口俯视石垛之间的空地，冠形垛墙后立着发令的高台。'},
};

// Both accessible vaults have open central aisles. Only solid wings and the
// back of the dais obstruct movement; the arched ribs pass overhead.
export function palaceFootprint(b:Building,site:PalaceSite|undefined):Obstacle[]{
 if(!site||b.name!==site.landmark||site.kind!=='armory'&&site.kind!=='reflector')return [{...b,kind:'building'}];
 const bounds=(x:number,z:number,width:number,depth:number,height:number):Obstacle=>
  ({kind:'building',x:b.x+x*PALACE_SCALE,z:b.z+z*PALACE_SCALE,
    width:width*PALACE_SCALE,depth:depth*PALACE_SCALE,height:height*PALACE_SCALE});
 const blocks=[bounds(0,4.4,18.9,4.75,5.4)];
 if(site.kind==='armory')for(const x of [-8,8])blocks.push(bounds(x,-1.75,3.1,7.8,5.4));
 else for(const x of [-7.25,7.25])for(const z of [-4.25,.3])blocks.push(bounds(x,z,1.35,1.35,4.1));
 return blocks;
}
