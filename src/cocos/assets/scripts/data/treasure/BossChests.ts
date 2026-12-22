import {BOSS_LOOT_POLICY} from '../equipment/BossDrops';
import type {ChestTier} from './TreasureCatalog';
import type {ChestType,BOUNTY_WEAPONS} from './BountyChests';

export type Difficulty=0|1|2;
export type BossQuality=keyof typeof BOUNTY_WEAPONS;
export const DIFFICULTIES=[0,1,2] as const;
export const BOSS_DAMAGE=[100,125,150] as const;
export const BOSS_BOXES:readonly ChestType[]=['weaponBox','stoneBox','spiritBox'];
// Each row covers one independent D20. Column zero represents no chest.
export const BOSS_DROPS=[
 [[0,5,5,5,4,1],[14,3,2,1,0,0],[16,2,1,1,0,0]],
 [[0,2,4,6,6,2],[11,3,3,2,1,0],[14,2,2,1,1,0]],
 [[0,1,2,4,10,3],[8,2,3,3,3,1],[12,2,2,2,1,1]],
] as const;
export function bossBoxTier(d:Difficulty,category:ChestType,face:number){
 const row=BOSS_DROPS[d][BOSS_BOXES.indexOf(category)];
 return row.findIndex(n=>(face-=n)<=0) as ChestTier|0;
}
export type BossCounter=[sequence:number,epicMisses:number,legendMisses:number];
export function bossWeaponQuality(t:ChestTier,f:number,chapter:number,prior?:BossCounter):BossQuality {
 const q=t===1?f<=10?'普通':f<=19?'精良':'稀有':t===2?f<=15?'精良':'稀有':t===3?f<=5?'精良':'稀有':
  t===4?f<=10?'稀有':'史诗':f>16?'神器':chapter>2?'传奇':'史诗';
 if(!prior||q==='神器'||q==='传奇')return q;
 if(chapter>2&&prior[2]>=BOSS_LOOT_POLICY.legendaryPity-1)return '传奇';
 return prior[1]>=BOSS_LOOT_POLICY.epicPity-1?'史诗':q;
}
export function bossChances(d:Difficulty,chapter:number){
 const chance=BOSS_DROPS[d].map(row=>100-5*row[0]);
 const quality:Record<BossQuality,number>={普通:0,精良:0,稀有:0,史诗:0,传奇:0,神器:0};
 for(let drop=1;drop<=20;drop++){
  const t=bossBoxTier(d,'weaponBox',drop);
  if(t)for(let face=1;face<=20;face++)quality[bossWeaponQuality(t,face,chapter)]+=.25;
 }
 return {chance,quality,three:chance[1]*chance[2]/100,high:quality.史诗+quality.传奇+quality.神器};
}
