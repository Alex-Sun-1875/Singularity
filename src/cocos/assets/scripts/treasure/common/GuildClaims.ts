import type {GameSession} from '../../core/GameSession';
import {AREAS} from '../../data/world/WorldData';
import {GEM_STAT_NAMES,GEM_STATS,gemName} from '../../data/gems/Gems';
import {GUILD_TIERS} from '../../data/automation/GuildRewards';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {GOLD_PENDING_LIMIT} from '../../data/economy/Economy';
import {pendingGold,creditGold} from '../../economy/common/GoldWallet';
import {creditSpirit,TRACKED_MAP,guildVault,guildSource,trackedMap,discovery,discover,settleDiscovery,opening,openGuildBox,boxChoices,guildPayout,type GuildBox,type GuildDraw} from './GuildVault';
import {WEAPON_TYPES} from '../../data/treasure/BountyChests';
import {spiritNotes} from '../../pets/locales/SpiritBestiaryText';
import {chestLabel,spiritPieceLabel,mercenaryText as T} from '../../journey/locales/MercenaryText';

// Presentation data belongs to the live dialogue, never to save files or the award ledger.
export const vaultReceipts=new WeakMap<object,{id:string;box?:GuildBox}>();
export const VAULT_ROLL='mercenary:vault-roll',VAULT_LOOT='mercenary:vault-loot';
type Host={game:GameSession;changed():void;grant(item:string,source:string):void;emit(type:string,text?:string):void;
 show(id:string,title:string,body:string,options:[string,string][]):void};
export function guildRollView(game:GameSession){
 const s=game.state,d=s.dialogue;
 if(d?.id!==VAULT_ROLL)return;
 const id=d.options[0]?.id.split(':')[1];if(!id)return;
 const rolls=(d.options[0].id.startsWith('find:')?discovery(s,id):opening(s,id))?.rolls;
 return rolls&&{id:VAULT_ROLL+id,rolls,action:d.options[0].id,title:d.speaker};
}
export function guildMapTarget(game:GameSession){
 if(!game.state.receipts[TRACKED_MAP])return;
 const m=trackedMap(game.state,game.bountyLedger().week);
 if(m)return {area:m.area,point:AREAS[m.area].spawn,label:T('investigateMap'),guildSiteId:'guild-map:'+m.id,sideQuest:true};
}
export function searchGuildMap(h:Host,id:string){
 const s=h.game.state,m=trackedMap(s,h.game.bountyLedger().week);
 if(m?.id!==id||!discover(s,m))return;
 h.show(VAULT_ROLL,T('rollMap'),'',[['find:'+id,T('viewLoot')]]);
}
function showLoot(h:Host,b:GuildBox,r:GuildDraw){
 const {loot:reward,duplicate}=guildPayout(h.game.state,b,r),n=boxChoices(b,r);
 const summary=[duplicate?T('converted',{item:EQUIPMENT[reward.item].name}):reward.item?reward.quality+' · '+EQUIPMENT[reward.item].name:'',
  reward.spirit?spiritPieceLabel(reward.spirit.stars,spiritNotes[reward.spirit.id].name)+' ×'+reward.pieces:'',
  reward.gold?T('extraGold',{n:reward.gold}):'',reward.iron?T('scrap',{n:reward.iron}):'',reward.runes?T('rune',{n:reward.runes}):'',reward.cores?T('core',{n:reward.cores}):''].filter(Boolean);
 const lines=Array.from(new Set(reward.gems)).map(t=>gemName(t)+' ×'+reward.gems.filter(v=>v===t).length);
 if(reward.chooseGem)lines.push(T('chosen')+' · '+GEM_STAT_NAMES[GEM_STATS[r.index]]);
 const choices:[string,string][]=[];
 if(!r.paid&&n>1)choices.push(['pay:'+b.id,T('confirmChoice')],['next:'+b.id,T('chosen')+' '+(r.index+1)+'/'+n+' ›']);
 choices.push(['leave',T(r.paid?'done':'leave')]);
 h.show(VAULT_LOOT,chestLabel(b.tier,b.category),summary.join(' · ')+'\n'+lines.join(' · '),choices);
 if(h.game.state.dialogue)vaultReceipts.set(h.game.state.dialogue,{id:b.id,box:b});
}
export function releaseBox(h:Pick<Host,'game'|'grant'>,b:GuildBox,r:GuildDraw){
 if(r.paid)return false;
 const s=h.game.state,p=s.player,key=guildSource(b.id);
 const {loot,duplicate}=guildPayout(s,b,r),{gold,iron}=loot;
 if(gold>GOLD_PENDING_LIMIT-pendingGold(s)||p.iron+iron>9999||p.runes+loot.runes>9999||p.cores+loot.cores>9999)return false;
 // Gem replay checks the committed entitlement. Roll it back if the ledger is full.
 s.receipts[key]=JSON.stringify({...r,paid:true,duplicate});
 if(loot.gems.length&&!h.game.gems.treasureReward(key)){
  s.receipts[key]=JSON.stringify(r);return false;
 }
 creditGold(s,gold);p.iron+=iron;p.runes+=loot.runes;p.cores+=loot.cores;
 if(loot.spirit)creditSpirit(s,loot.spirit,loot.pieces);
 if(loot.item&&!duplicate)h.grant(loot.item,key);
 return true;
}
export function vaultAction(h:Host,action:string){
 const [cmd,id,choice]=action.split(':'),s=h.game.state;
 const week=h.game.bountyLedger().week;
 if(cmd==='find'){
  const found=settleDiscovery(s,id);
  if(!found){h.emit('notice',T('fullBag'));return;}
  h.show(VAULT_LOOT,T('rollMap'),found.tier?T('extra',{box:T(GUILD_TIERS[found.tier])}):T('scrap',{n:1}),[['leave',T('done')]]);
  if(s.dialogue)vaultReceipts.set(s.dialogue,{id});return;
 }
 const vault=guildVault(s,week);
 if(cmd==='track'){
  const m=vault.maps.find(m=>m.id===id);if(!m||discovery(s,id))return;
  s.receipts[TRACKED_MAP]=id;h.changed();
  h.emit('notice',T('foundMap',{area:AREAS[m.area].name}));return;
 }
 const box=vault.boxes.find(b=>b.id===id);if(!box)return;
 const r=opening(s,id);
 if(r?.first!==undefined)return;
 if(r?.paid){
  // Only the dice screen can reveal an already settled box. Never grant again.
  if(cmd==='view')showLoot(h,box,r);
  return;
 }
 if(!r){
  const title=chestLabel(box.tier,box.category);
  if(cmd==='open'&&box.category==='weaponBox'){
   const choices:[string,string][]=WEAPON_TYPES.map(kind=>['weapon:'+id+':'+kind,T(kind)]);
   h.show(VAULT_LOOT,title,T('pickWeapon'),[...choices,['leave',T('leave')]]);return;
  }
  const weapon=WEAPON_TYPES.find(type=>type===choice);
  if(box.category==='weaponBox'?cmd!=='weapon'||!weapon:cmd!=='open')return;
  const draw=openGuildBox(s,box,weapon);
  if(boxChoices(box,draw)===1)releaseBox(h,box,draw);
  h.show(VAULT_ROLL,title,'',[['view:'+id,T('viewLoot')]]);return;
 }
 // A reveal is read-only. Retry a blocked or legacy award only on reopening.
 if(cmd==='pay'||cmd==='open'&&boxChoices(box,r)===1){
  const paid=releaseBox(h,box,r);
  if(!paid&&cmd==='pay')h.emit('notice',T('fullBag'));
  showLoot(h,box,paid?opening(s,id)!:r);return;
 }
 if(cmd==='next'){
  r.index=(r.index+1)%boxChoices(box,r);s.receipts[guildSource(id)]=JSON.stringify(r);
 }
 showLoot(h,box,r);
}
