import type {AreaDef} from '../../../core/Contracts';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

// The regional formations are completed and placed by MonsterEcology.
export const RIVER_HUNTING_GROUNDS:Record<string,{level:number;packs:string[][]}>={
 B02:{level:21,packs:[['BEAST_HOUND','BEAST_SPITTER','BEAST_HOUND'],['BEAST_THORN_ALPHA','BEAST_HOUND','BEAST_SPITTER']]},
 B07:{level:23,packs:[['BEAST_IRON_HIDE','BEAST_HOUND','BEAST_SPITTER'],['BEAST_SCREE_HOUND','BEAST_HOUND','BEAST_SPITTER']]},
 'U2-02':{level:25,packs:[['BEAST_CAVE_SPIDER','BEAST_ROCK_SCORPION','BEAST_SPITTER'],['BEAST_THORN_ALPHA','BEAST_CAVE_SPIDER','BEAST_SPITTER']]},
 B13:{level:27,packs:[['BEAST_BRAMBLE_BOAR','BEAST_HOUND','BEAST_SPITTER'],['BEAST_THORN_ALPHA','BEAST_HOUND','BEAST_SPITTER']]},
 B16:{level:30,packs:[['BEAST_ASH_ALPHA','BEAST_SCREE_HOUND','BEAST_SPITTER'],['BEAST_IRON_HIDE','BEAST_BRAMBLE_BOAR','BEAST_SPITTER']]},
};

export function installRiverEncounters(areas:Record<string,AreaDef>){
 const levels:Record<string,number>={B02:21,B17:21,B06:22,B07:22,B08:23,'U2-05':23,'U2-02':24,'U2-03':24,'U2-06':25,
  'U2-07':26,'U2-09':26,B12:26,B13:27,B14:27,B18:27,B09:28,B11:29,B16:30,B10:MAIN_STORY_BOSSES.ash.level};
 for(const [id,level] of Object.entries(levels)){
  areas[id].recommendedLevel=level;
  for(const enemy of areas[id].enemies)if(enemy.bossId!==MAIN_STORY_BOSSES.sails.id)enemy.level=level;
 }
}
