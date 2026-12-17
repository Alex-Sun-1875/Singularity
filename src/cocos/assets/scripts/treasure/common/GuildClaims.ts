import type {GameSession} from '../../core/GameSession';
import {AREAS} from '../../data/world/WorldData';
import {GEM_STAT_NAMES,GEM_STATS,gemName} from '../../data/gems/Gems';
import {GUILD_TIERS} from '../../data/automation/GuildRewards';
import {duplicateGold} from '../../data/treasure/ChestRewards';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {GOLD_PENDING_LIMIT} from '../../data/economy/Economy';
import {pendingGold,creditGold} from '../../economy/common/GoldWallet';
import {equipmentDropBlocked} from '../../equipment/common/EquipmentLootPools';
import {TRACKED_MAP,guildVault,guildSource,trackedMap,discovery,discover,settleDiscovery,opening,openGuildBox,boxChoices,guildLoot,type GuildBox,type GuildDraw} from './GuildVault';
import {mercenaryText as T} from '../../journey/locales/MercenaryText';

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
 h.show(VAULT_ROLL,T('rollMap'),'',[['find:'+id,T('claimBox')]]);
}
function showLoot(h:Host,b:GuildBox,r:GuildDraw){
 const reward=guildLoot(h.game.state,b,r),n=boxChoices(b,r);
 const summary=[T('rollResult',{n:Math.max(...r.rolls)}),reward.quality+' · '+EQUIPMENT[reward.item].name,
  T('extraGold',{n:reward.gold}),reward.iron?T('scrap',{n:reward.iron}):'',reward.runes?T('rune',{n:reward.runes}):'',reward.cores?T('core',{n:reward.cores}):''].filter(Boolean);
 const lines=Array.from(new Set(reward.gems)).map(t=>gemName(t)+' ×'+reward.gems.filter(v=>v===t).length);
 if(reward.chooseGem)lines.push(T('chosen')+' · '+GEM_STAT_NAMES[GEM_STATS[r.index]]);
 const choices:[string,string][]=[['pay:'+b.id,T('claimBox')]];
 if(n>1)choices.push(['next:'+b.id,T('chosen')+' '+(r.index+1)+'/'+n+' ›']);
 choices.push(['leave',T('leave')]);
 h.show(VAULT_LOOT,T(GUILD_TIERS[b.tier]),summary.join(' · ')+'\n'+lines.join(' · '),choices);
 if(h.game.state.dialogue)vaultReceipts.set(h.game.state.dialogue,{id:b.id,box:b});
}
function release(h:Host,b:GuildBox,r:GuildDraw){
 const s=h.game.state,p=s.player,key=guildSource(b.id),loot=guildLoot(s,b,r);
 const duplicate=equipmentDropBlocked(s,loot.item);
 const gold=loot.gold+(duplicate?duplicateGold(loot.gold):0),iron=loot.iron;
 if(gold>GOLD_PENDING_LIMIT-pendingGold(s)||p.iron+iron>9999||p.runes+loot.runes>9999||p.cores+loot.cores>9999)return false;
 // Gem replay checks the committed entitlement. Roll it back if the ledger is full.
 s.receipts[key]=JSON.stringify({...r,paid:true,duplicate});
 if(loot.gems.length&&!h.game.gems.treasureReward(key)){
  s.receipts[key]=JSON.stringify(r);return false;
 }
 creditGold(s,gold);p.iron+=iron;p.runes+=loot.runes;p.cores+=loot.cores;
 if(!duplicate)h.grant(loot.item,key);
 const gems=Object.entries(loot.bank).map(([k,v])=>{const [stat,tier]=k.split(':');return tier+'级'+GEM_STAT_NAMES[stat as keyof typeof GEM_STAT_NAMES]+' ×'+v/5;});
 const text=[duplicate?T('converted',{item:EQUIPMENT[loot.item].name}):EQUIPMENT[loot.item].name,T('extraGold',{n:gold}),iron?T('scrap',{n:iron}):'',loot.runes?T('rune',{n:loot.runes}):'',loot.cores?T('core',{n:loot.cores}):'',...gems].filter(Boolean).join(' · ');
 h.show(VAULT_LOOT,T('claimBox'),text,[['leave',T('done')]]);
 if(s.dialogue)vaultReceipts.set(s.dialogue,{id:b.id,box:b});return true;
}
export function vaultAction(h:Host,action:string,atBoard:boolean){
 const [cmd,id]=action.split(':'),s=h.game.state;
 const week=h.game.bountyLedger().week;
 if(cmd==='find'){
  const found=settleDiscovery(s,id);
  if(!found){h.emit('notice',T('fullBag'));return;}
  h.show(VAULT_LOOT,T('rollMap'),found.tier?T('extra',{box:T(GUILD_TIERS[found.tier])}):T('scrap',{n:1}),[['leave',T('done')]]);
  if(s.dialogue)vaultReceipts.set(s.dialogue,{id});return;
 }
 if(!atBoard)return;
 const vault=guildVault(s,week);
 if(cmd==='track'){
  const m=vault.maps.find(m=>m.id===id);if(!m||discovery(s,id))return;
  s.receipts[TRACKED_MAP]=id;h.changed();
  h.emit('notice',T('foundMap',{area:AREAS[m.area].name}));return;
 }
 const box=vault.boxes.find(b=>b.id===id);if(!box)return;
 const r=opening(s,id);
 if(r?.paid)return;
 if(!r){
  if(cmd!=='open')return;
  openGuildBox(s,box);
  h.show(VAULT_ROLL,T(GUILD_TIERS[box.tier]),'',[['view:'+id,T('claimBox')]]);return;
 }
 if(cmd==='pay'){
  if(!release(h,box,r))h.emit('notice',T('fullBag'));
  return;
 }
 if(cmd==='next'){
  r.index=(r.index+1)%boxChoices(box,r);s.receipts[guildSource(id)]=JSON.stringify(r);
 }
 showLoot(h,box,r);
}
