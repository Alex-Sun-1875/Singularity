import type {CombatFamily} from '../../../progression/common/CombatLoadouts';
import type {ItemDef} from '../../equipment/Equipment';
import {STYLE_WEAPONS} from '../../equipment/WeaponPower';
import {equipmentD20} from '../../../equipment/common/EquipmentRandom';

export const OPENING_SOURCE='opening:weapon:v1';
export const OPENING_HAIR=['dante','curly','nero','vergil'] as const;
export const OPENING_FAMILIES:readonly CombatFamily[]=['WAR','BOW','FIR','THU'];
export const GUIDE_TOPICS=['combat','story','bounty','pets','treasure','hunt','growth','dice','navigation'] as const;
export type GuideTopic=typeof GUIDE_TOPICS[number];
export const DEFAULT_HERO_NAME='拉斐尔';
export const HERO_NAME_LIMIT=6;
// Names are local to a journey. Reject control characters, markup and invisible-only labels.
export function validHeroName(value:unknown):value is string{
 return typeof value==='string'&&value.length<=HERO_NAME_LIMIT&&/^[a-zA-Z0-9\u3400-\u4dbf\u4e00-\u9fff]+(?:·[a-zA-Z0-9\u3400-\u4dbf\u4e00-\u9fff]+)*$/.test(value);
}
export interface OpeningJourney {
 step:'appearance'|'profession'|'weapon'|'result'|'guide'|'complete';
 hair:typeof OPENING_HAIR[number];
 family?:CombatFamily;
 score?:number;
 name?:string;
 topic?:GuideTopic;
 /** Only the first departure grants the welcome chests. */
 chestGift?:true;
 spiritGift?:2;
}
export const OPENING_BANDS=[
 {max:5,quality:'普通'}, {max:18,quality:'精良'}, {max:20,quality:'稀有'},
] as const;
export const openingGrade=(score:number)=>OPENING_BANDS.findIndex(b=>score<=b.max);
export const openingRoll=(seed:number)=>equipmentD20(seed,OPENING_SOURCE);

const weapons:Record<CombatFamily,{names:string[];art:string[]}>={
 WAR:{names:['佣兵长剑','白枝精锻长剑','桥卫长剑'],art:['W01','W01','W02']},
 BOW:{names:['白蜡木短弓','层木猎弓','南渡猎弓'],art:['W07','W07','W08']},
 FIR:{names:['灰木火杖','铜箍火杖','赤晶火杖'],art:['W11','W11','W13']},
 THU:{names:['灰木雷杖','铜箍雷杖','鸣石雷杖'],art:['W11','W11','W13']},
};
// The two common martial weapons are already in the permanent switching kit.
export function openingWeapon(family:CombatFamily,score:number){
 const grade=openingGrade(score);
 if(grade===0&&(family==='WAR'||family==='BOW'))return weapons[family].art[0];
 return 'OPEN_'+family+'_'+grade;
}
export const OPENING_ITEMS:ItemDef[]=OPENING_FAMILIES.flatMap(family=>{
 const {names,art}=weapons[family];
 return OPENING_BANDS.flatMap(({max,quality},index):ItemDef[]=>{
  const id=openingWeapon(family,max);
  if(!id.startsWith('OPEN_'))return [];
  return [{id,name:names[index],...STYLE_WEAPONS[family],quality,slot:'weapon',level:1,requiredLevel:1,
   chapter:1,growthMode:'fixed',power:[0,9,18][index],artSource:art[index],source:'新旅程 · 第一把武器',description:'启程前，白鹿桥镇的军需官交给你的武器。'}];
 });
});

export function advanceOpening(o:OpeningJourney,command:string,seed:number):boolean {
 const hair=OPENING_HAIR.find(h=>command==='hair:'+h),family=OPENING_FAMILIES.find(f=>command==='family:'+f);
 if(o.step==='appearance'&&hair)o.hair=hair;
 else if(o.step==='appearance'&&command==='profession')o.step='profession';
 else if(o.step==='profession'&&family)o.family=family;
 else if(o.step==='profession'&&command==='back')o.step='appearance';
 else if(o.step==='profession'&&o.family&&command==='weapon')o.step='weapon';
 else if(o.step==='weapon'&&command==='back')o.step='profession';
 else if(o.step==='weapon'&&command==='roll'){o.score=openingRoll(seed);o.step='result';}
 else if(o.step==='guide'&&command==='index'&&o.topic)delete o.topic;
 else if(o.step==='guide'&&command==='start'){delete o.topic;o.step='complete';o.chestGift=true;o.spiritGift=2;}
 else if(o.step==='guide'&&command.startsWith('topic:')){
  const topic=GUIDE_TOPICS.find(id=>command==='topic:'+id);
  if(!topic||topic===o.topic)return false;
  o.topic=topic;
 }
 else return false;
 return true;
}

export function validOpening(o:OpeningJourney,seed:number,receipt:unknown):boolean {
 if(!o||Object.keys(o).some(k=>!['step','hair','family','score','topic','name','chestGift','spiritGift'].includes(k))||!OPENING_HAIR.includes(o.hair)||!['appearance','profession','weapon','result','guide','complete'].includes(o.step))return false;
 if('spiritGift' in o&&(o.spiritGift!==2||!o.chestGift))return false;
 if('chestGift' in o&&(o.chestGift!==true||o.step!=='complete'))return false;
 if(o.name!==undefined&&!validHeroName(o.name))return false;
 if(o.topic!==undefined&&(o.step!=='guide'||!GUIDE_TOPICS.includes(o.topic)))return false;
 if(o.family===undefined?o.step!=='appearance'&&o.step!=='profession':!OPENING_FAMILIES.includes(o.family))return false;
 const received=o.step==='guide'||o.step==='complete';
 if(o.score!==((o.step==='result'||received)?openingRoll(seed):undefined))return false;
 return receipt===(received?openingWeapon(o.family!,o.score!):true);
}
