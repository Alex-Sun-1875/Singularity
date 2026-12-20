import {chestPrize} from '../treasure/ChestRewards';
import type {ItemDef,EquipmentSlot} from '../equipment/Equipment';

import {bountyTier} from './AutomationPolicy';
import type {ChestTier} from '../treasure/TreasureCatalog';

export type GuildTier=ChestTier;
export const GUILD_TIERS={1:'bronze',2:'silver',3:'gold',4:'dragon',5:'divine'} as const;
export const WEEKLY_ORDERS=6;
export const GUILD_MAP_LEVEL=6;
export const MAP_ROOMS=['room-S02-0','room-S02-1','room-S04-2','room-S05-0','room-S07-1','room-S11-1','room-S13-1'] as const;
export const guildTier=(source:'ordinary'|'legend'|'room',score:number):GuildTier|0=>
 source!=='room'?bountyTier(source==='legend',score):score<=5?0:score<=12?2:score<=16?3:score<=18?4:5;

const slots:[EquipmentSlot,string,string][]=[
 ['head','先知的凝视','A03'],['chest','不朽王庭','A08'],['hands','巨人之握','A11'],
 ['feet','踏风者','A15'],['offhand','永恒壁垒','W15'],['ringLeft','星辰之约','J04'],
 ['necklace','第二次黎明','J08'],
];
export const GUILD_ITEMS:ItemDef[]=[];
export const GUILD_POOLS={
 '普通':['W01','W07','W11'],
 '精良':['A01','A06','A12','A16','J08','W16'],
 '稀有':['A02','A05','A09','A14','J04','J06','W15'],
 '史诗':[] as string[],'传奇':[] as string[],'神器':[] as string[],
};
export type GuildQuality=keyof typeof GUILD_POOLS;
for(const [index,quality] of (['史诗','传奇','神器'] as const).entries()){
 for(const [slot,label,artSource] of slots){
  if(quality==='神器'&&slot==='necklace'){GUILD_POOLS[quality].push('DG_A02');continue;}
  const id='GUILD_'+(index+1)+'_'+slot.toUpperCase();
  const name=quality==='神器'?label:(index===0?'守夜':'誓约')+({head:'冠',chest:'甲',hands:'护手',feet:'长靴',offhand:'盾',ringLeft:'指环',necklace:'坠饰'} as Partial<Record<EquipmentSlot,string>>)[slot];
  const kind=slot==='ringLeft'?'ring':slot==='necklace'?'necklace':'armor';
  GUILD_ITEMS.push({id,name,artSource,slot,kind,level:1,requiredLevel:6,quality,source:'宝箱',
   description:quality==='神器'?'行会传承，生命随角色等级成长。':'从探索宝箱或行会宝箱中获得。',
   ...(kind==='armor'?{armor:2+index}:{}),...(index===2?{growthMode:'level' as const}:{maxHp:9+index*5})});
  GUILD_POOLS[quality].push(id);
 }
}
export function guildPrize(tier:GuildTier,score:number,level:number){
 return chestPrize(tier,score,level);
}
