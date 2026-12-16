import {NAMED_STORIES,STAGE_STORIES} from '../../data/equipment/ItemParameters';
import type {ItemDef} from '../../data/equipment/Equipment';
import {equipmentText as text} from '../locales';
import type {EquipmentMessageKey} from '../locales/zh-CN';

/** Narrative identity is separate from effect text and from acquisition rules. */

/** Display current routes without changing catalogs, drop pools or save proofs. */
export function equipmentStory(item:ItemDef):{lore:string;source:string}{
 const stage=/^LC([1-8])_([TB])_/.exec(item.lifecycleGroup??''),story=NAMED_STORIES[item.id]??(stage?STAGE_STORIES[stage[1]+stage[2]]:undefined);
 const lore=story?text(story):'';
 if(item.acquisitionSource)return {lore,source:item.acquisitionSource};
 if(item.id==='SQ_DAWN_NECKLACE'||stage&&Number(stage[1])<=2&&stage[2]==='B'&&item.quality==='传奇')return {lore,source:text('source.oldLegend')};
 if(stage)return {lore,source:text(stage[2]==='T'?'source.chapterMainBoss':'source.chapterRandom',{chapter:Number(stage[1])})};
 if(item.id==='W06')return {lore,source:text('source.uncrownedOath')};
 if(item.id==='W14')return {lore,source:text('source.skyRift')};
 if(item.id==='L01'||item.id==='L02')return {lore,source:text('source.oldLegend')};
 return {lore,source:item.source??''};
}
