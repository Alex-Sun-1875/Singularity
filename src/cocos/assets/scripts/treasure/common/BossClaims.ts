import type {GameSession,GameState} from '../../core/GameSession';
import {mainStoryBoss} from '../../data/chapters/MainStoryBosses';
import {WEAPON_TYPES,type WeaponType} from '../../data/treasure/BountyChests';
import {mainBossEquipment,mainBossEquipmentSource} from '../../equipment/common/BossLoot';
import {equipmentDropBlocked} from '../../equipment/common/EquipmentLootPools';
import {opening,openGuildBox,guildSource,boxChoices} from './GuildVault';
import {releaseBox} from './GuildClaims';
import {victories,victory,victoryBoxes,type BossBox,type Victory} from './BossVault';

export type BossChestCommand=
 |{kind:'open';id:string;boxes:string[];weapon?:WeaponType}
 |{kind:'claim';id:string;boxes:string[];choices:Record<string,number>};

export function remainingBossBoxes(s:GameState,v:Victory){
 return victoryBoxes(s,v).filter(b=>!opening(s,b.id)?.paid);
}
export function unopenedVictories(s:GameState){
 return victories(s).reverse().filter(v=>remainingBossBoxes(s,v).length);
}
export function bossChestCount(s:GameState){
 return victories(s).reduce((sum,v)=>sum+remainingBossBoxes(s,v).length,0);
}
export function fixedBonuses(s:GameState,b:BossBox){
 const v=b.victory;
 if(b.category!=='weaponBox'||v.cycle||!mainStoryBoss(v.boss)?.final)return [];
 return mainBossEquipment(b.chapter,v.style).map(r=>{
  const source=mainBossEquipmentSource(b.chapter,r.group);
  return {source,item:String(s.receipts[source])};
 });
}
// GameSession executes this on a private candidate state. A failed save or a
// full material stack cannot leave a partially paid batch in the live game.
export function changeBossChests(game:GameSession,cmd:BossChestCommand,grant:(id:string,key:string)=>void){
 const s=game.state,v=victory(s,cmd.id);if(!v||!cmd.boxes.length)return false;
 const batch=victoryBoxes(s,v).filter(b=>cmd.boxes.includes(b.id));
 if(batch.length!==cmd.boxes.length)return false;
 for(const b of batch){
  const r=opening(s,b.id);
  if(cmd.kind==='open'){
   if(r||b.category==='weaponBox'&&(!cmd.weapon||!WEAPON_TYPES.includes(cmd.weapon)))return false;
   openGuildBox(s,b,b.category==='weaponBox'?cmd.weapon:undefined);
   continue;
  }
  if(!r||r.paid)return false;
  const n=boxChoices(b,r),choice=cmd.choices[b.id]??(n===1?0:-1);
  if(!Number.isInteger(choice)||choice<0||choice>=n)return false;
  r.index=choice;
  if(!releaseBox({game,grant},b,r))return false;
  for(const fixed of fixedBonuses(s,b))if(!equipmentDropBlocked(s,fixed.item))grant(fixed.item,fixed.source);
  if(r.addition){
   if(!equipmentDropBlocked(s,r.addition))grant(r.addition,guildSource(b.id));
   else{
    if(s.player.runes>=9999)return false;
    s.player.runes++;
   }
  }
 }
 return true;
}
