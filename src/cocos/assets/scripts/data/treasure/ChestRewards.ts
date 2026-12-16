import type {ChestTier} from './TreasureCatalog';
import {CHEST_ROWS,QUALITY_ROWS} from '../tables/Balance';

export const CHEST_REWARDS=CHEST_ROWS;
export const CHEST_POLICY={forcedShare:.75,duplicateGold:16,duplicateIron:2} as const;
export const BLUEPRINT_EXTRAS=[['iron',4],['runes',2],['cores',1],['healthPotions',2]] as const;

type ChestBand={high:number;quality:typeof QUALITY_ROWS[number]['grade']};
export const CHEST_QUALITY_BANDS:Record<ChestTier,ChestBand[]>={1:[],2:[],3:[],4:[],5:[]};
for(const {tier,high,grade} of QUALITY_ROWS)CHEST_QUALITY_BANDS[tier].push({high,quality:grade});
