import type {Node} from 'cc';
import type {GemStat} from '../../data/gems/Gems';
import {UiSkin} from '../../shared/ui/UiSkin';
import {gemArtworkPath} from './GemArtwork';

export function mountGemArtwork(parent:Node,tier:number,stat:GemStat,size:number){
 const icon=UiSkin.sprite(parent,gemArtworkPath(tier,stat),size,size);
 icon.node.name='GemCrystalArtwork';
 return icon.node;
}
