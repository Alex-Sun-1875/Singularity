import {unopenedVictories} from './BossClaims';
import type {GameSession,GameState} from '../../core/GameSession';
import {WELCOME_STACKS} from '../../data/treasure/WelcomeChests';
import {backpackStack} from '../../economy/common/WelcomeDraw';
import {discovery,guildVault,opening,type GuildBox} from './GuildVault';

export const chestTiers=[1,2,3,4,5] as const;
export const chestCategories=['stoneBox','spiritBox','weaponBox'] as const;
export function backpackMaps(s:GameState,week:number){
 const {boxes,maps}=guildVault(s,week);
 const mapBoxes=boxes.filter(b=>!b.category&&!opening(s,b.id)?.paid);
 const held=mapBoxes.filter(b=>opening(s,b.id)).length;
 const pending=held+maps.filter(m=>discovery(s,m.id)).length;
 return {maps,mapBoxes,pending,remaining:mapBoxes.length-held};
}

export function backpackChests(s:GameState,week:number){
 const {boxes}=guildVault(s,week);
 const available=boxes.filter(b=>b.category&&!opening(s,b.id)?.paid);
 const rows=chestCategories.flatMap(category=>chestTiers.map(tier=>{
  const template=WELCOME_STACKS.find(t=>t.category===category&&t.tier===tier);
  const stack=template&&backpackStack(s,template,boxes);
  const held:GuildBox[]=[],unopened:GuildBox[]=[];
  for(const b of available){
   if(b.category!==category||b.tier!==tier)continue;
   const draw=opening(s,b.id);
   if(draw&&draw.first===undefined)held.push(b);
   else if(!draw&&!stack)unopened.push(b);
  }
  const pending=(stack?.pendingCount??0)+held.length;
  const remaining=stack?.remaining??unopened.length;
  const single=stack?.pending?undefined:held[0]??unopened[0];
  return {category,tier,id:template?.id??'ww'+tier,stack,pending,remaining,single};
 }));
 const remaining=rows.reduce((n,r)=>n+r.remaining,0);
 const pending=rows.reduce((n,r)=>n+r.pending,0);
 return {rows,remaining,pending};
}

function giftNotice(s:GameState){
 // Only the last batch can contain an unconfirmed choice, even if its last box was paid.
 return !!s.opening.chestGift&&WELCOME_STACKS.some(({boxes})=>{
  const last=opening(s,boxes[boxes.length-1].id);
  return !last?.paid||boxes.slice(last.first).some(b=>!opening(s,b.id)?.paid);
 });
}
export function backpackTabNotices(s:GameState){
 // Discovery receipts survive a week change. Unsearched weekly maps never light a badge.
 const {boxes,maps}=guildVault(s,-1);
 const packChests=giftNotice(s)||unopenedVictories(s).length>0||boxes.some(b=>b.category&&!opening(s,b.id)?.paid);
 const packMaps=boxes.some(b=>!b.category&&!opening(s,b.id)?.paid)||maps.some(m=>!!discovery(s,m.id));
 return {packChests,packMaps};
}

// Gameplay revision ticks even while walking. Only re-check inventory after
// content changes, and skip the contract ledger while a gift stack is available.
const notices=new WeakMap<GameSession,{revision:number;visible:boolean}>();
export function backpackNotice(game:GameSession){
 const revision=game.contentRevision,cached=notices.get(game);
 if(cached?.revision===revision)return cached.visible;
 const s=game.state;
 const visible=giftNotice(s)||Object.values(backpackTabNotices(s)).some(Boolean);
 notices.set(game,{revision,visible});
 return visible;
}
