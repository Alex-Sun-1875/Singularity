import type {Node} from 'cc';
import {UiSkin} from '../../shared/ui/UiSkin';

// Gem color and cut identify tier. The saved stat is independent.
export const gemArtworkPath=(tier:number)=>'equipment/gem-jewels-v1/tier-'+tier;
export function mountGemArtwork(parent:Node,tier:number,size:number){
 const icon=UiSkin.sprite(parent,gemArtworkPath(tier),size,size);icon.node.name='GemCrystalArtwork';return icon.node;
}
