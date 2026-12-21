import type {AreaDef} from '../../../core/Contracts';
import {createDistrict,road} from '../../world/CampaignWorld';
import {visits6} from '../../world/CrownVisits';
import {installPalaceDungeons} from '../../world/PalaceDungeons';
import {installVisits} from '../../world/VisitInteriors';
import {CROWN_DISTRICTS,CROWN_ROADS} from './MapCatalog';

/** Standalone map survey. R4 identifies the city terrain, not a story chapter.
 * Inspect both sides of conditional roads without installing quest gates or rewards. */
export function createCrownAreas(){
 const areas:Record<string,AreaDef>={};
 for(const {id,name,atlas} of CROWN_DISTRICTS){
  areas[id]=createDistrict({id,name,region:'R4'},{...atlas});
 }
 for(const {a,b} of CROWN_ROADS)road(areas,a,b);
 installVisits(areas,visits6);
 installPalaceDungeons(areas);
 return areas;
}
