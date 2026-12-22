import {gemRegions} from '../../gems/runtime/GemArtwork';

// The nine-slice rim and the two sheets stay in the on-demand treasure bundle.
export const REWARD_RIM='ui/treasure-v2/double-gold-reward-v1';
type Region={path:string;rect:readonly [number,number,number,number]};
export const rewardRegions:Record<string,Region>={...gemRegions};
export const rewardArt=(name:string)=>'ui/reward-art/'+name;
export const challengeBadge=(index:number)=>'ui/boss-badge/'+index;
const badgeSize=192;
for(let i=0;i<3;i++)rewardRegions[challengeBadge(i)]={path:'ui/boss-challenge/badges',rect:[badgeSize*i,0,badgeSize,badgeSize]};
const tiles:Record<string,Region['rect']>={
 drills:[11,20,174,151],gold:[196,33,151,123],key:[369,16,161,158],map:[541,28,175,139],
 letter:[12,201,167,130],die:[209,192,125,151],iron:[371,194,164,149],runes:[560,187,139,163],
 cores:[14,359,155,168],stone:[187,359,162,165],xp:[359,359,169,170],blueprint:[536,358,183,167],
};
for(const [name,rect] of Object.entries(tiles))rewardRegions[rewardArt(name)]={path:'ui/treasure-v2/reward-items',rect};
['ferry','castle','vault','forge'].forEach((name,i)=>{
 rewardRegions[rewardArt(name)]={path:'ui/treasure-v2/reward-scenes',rect:[0,192*i+1,1152,190]};
});
