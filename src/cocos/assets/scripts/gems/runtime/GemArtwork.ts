import {GEM_STATS,GEM_TIERS,type GemStat} from '../../data/gems/Gems';

export const GEM_ATLAS='equipment/gem-jewels-v2';
export const gemArtworkPath=(tier:number,stat:GemStat)=>GEM_ATLAS+'/'+stat+'-'+tier;

// Rows select crystal color, columns select the cut and metalwork.
const tile=200,offset=12;
export const gemRegions:Record<string,{path:string;rect:readonly [number,number,number,number]}>={};
GEM_STATS.forEach((stat,row)=>GEM_TIERS.forEach((tier,column)=>{
 gemRegions[gemArtworkPath(tier,stat)]={path:GEM_ATLAS,rect:[offset+tile*column,offset+tile*row,tile,tile]};
}));
