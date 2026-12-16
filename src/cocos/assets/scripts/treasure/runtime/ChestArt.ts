import type {ChestTier} from '../../data/treasure/TreasureCatalog';

// The width stays fixed when the lid opens. The source image supplies the height.
const tiers={
 1:{key:'chest-bronze',width:.94},
 2:{key:'chest-silver',width:1.00},
 3:{key:'chest',width:1.08}, // The opening guide shows this exact gold chest.
 4:{key:'chest-dragon',width:1.15},
 5:{key:'chest-divine',width:1.22},
} as const;

export const chestWidth=(tier:ChestTier)=>tiers[tier].width;
export const chestArt=(tier:ChestTier,opened:boolean)=>
 'ui/treasure-v2/'+tiers[tier].key+(opened?'-open':'-closed');
