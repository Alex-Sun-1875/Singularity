import type {Hud} from '../../app/Hud';
import type {GameSession,GameState} from '../../core/GameSession';
import {bountyLedger,bountyRoll,type BountyReceipt} from '../../automation/common/Bounty';
import {legendary,isGuildJob} from '../../data/automation/GuildPostings';
import {GUILD_TIERS,WEEKLY_ORDERS,GUILD_MAP_LEVEL,guildTier,type GuildTier} from '../../data/automation/GuildRewards';
import {spiritNotes} from '../../pets/locales/SpiritBestiaryText';
import {spiritPortrait} from '../../pets/runtime/SpiritBestiaryPanel';
import {RESULT,guildName} from '../../journey/common/MercenaryContracts';
import {chestLabel,spiritPieceLabel,mercenaryText as T} from '../../journey/locales/MercenaryText';
import {rewardText as R} from '../../shared/i18n/RewardText';
import {rewardArt} from '../../shared/ui/RewardAtlas';
import {gearReward,gemBank,materials,showRewardPanel,type RewardView,type RewardItem} from '../../shared/ui/RewardPanel';
import {VAULT_LOOT,vaultReceipts} from '../common/GuildClaims';
import {bountyBox,boxChoices,guildPayout,guildSource,opening,discovery} from '../common/GuildVault';
import {chestArt} from './ChestArt';

function deposit(tier:GuildTier):RewardItem[]{
 const label=T(GUILD_TIERS[tier]);
 return [{icon:chestArt(tier,false),label,group:R.stored},{icon:rewardArt('key'),label:label+'专钥',group:R.stored}];
}
export function bountyView(s:GameState,b:BountyReceipt,heldGold=0):RewardView{
 const draw=bountyRoll(s.seed,b,b.outcome),ledger=bountyLedger(s,b.day),kind=b.kind;
 const box=bountyBox(b);
 const items:RewardItem[]=[];
 if(box)items.push({icon:chestArt(box.tier,false),label:chestLabel(box.tier,box.category),quantity:1,group:R.stored});
 items.push(...materials({drills:1,gold:draw.gold},{gold:heldGold}));
 const bonus=b.guild&&!legendary(kind)&&ledger.ordinary===WEEKLY_ORDERS;
 if(bonus&&s.progression.level>=GUILD_MAP_LEVEL)items.push({label:T('mapReward'),icon:rewardArt('map'),group:R.stored});
 const letter=isGuildJob(kind)&&ledger.completed[kind]===3?T(`${kind}Client`):undefined;
 const note=[heldGold?R.wallet:'',b.outcome==='lost'&&R.lost,bonus&&s.progression.level<GUILD_MAP_LEVEL&&T('mapPending',{level:GUILD_MAP_LEVEL})].filter(Boolean).join(' ');
 return {scene:'ferry',title:R.bounty,source:guildName(b),items,letter,note,
  actions:[{action:'choice:leave',label:R.continue}]};
}
export function showGuildReward(hud:Hud,game:GameSession,heldGold=0,fromBackpack=false){
 const s=game.state,d=s.dialogue;
 if(d?.id===RESULT){
  for(let i=s.gems.transactions.length-1;i>=0;i--){
   const t=s.gems.transactions[i];
   if(t.bounty){showRewardPanel(hud,bountyView(s,t.bounty,heldGold));return true;}
  }
 }
 if(d?.id!==VAULT_LOOT)return false;
 const data=vaultReceipts.get(d);if(!data)return false;
 const {id,box}=data,actions=d.options.map(o=>({label:o.id==='leave'&&d.options.length===1?fromBackpack?'返回背包':R.continue:o.label,action:'choice:'+o.id}));
 if(!box){
  const find=discovery(s,id);if(!find)return false;
  const score=Math.max(...find.rolls),tier=guildTier('room',score);
  showRewardPanel(hud,{title:R.map,scene:'vault',items:tier?deposit(tier):materials({iron:1}),actions});
 }else{
  const r=opening(s,id);if(!r)return false;
  const {loot,duplicate}=guildPayout(s,box,r),blocked=!r.paid&&boxChoices(box,r)===1;
  const tx=r.paid&&s.gems.transactions.find(t=>t.kind==='loot'&&t.source===guildSource(id));
  const items:RewardItem[]=[...(duplicate||!loot.item?[]:[gearReward(loot.item)]),...gemBank(loot.bank,tx?s.gems.pendingSources?.[tx.request]:undefined),
   ...materials(loot,{gold:heldGold})];
  if(loot.spirit)items.push({label:spiritPieceLabel(loot.spirit.stars,spiritNotes[loot.spirit.id].name),quantity:loot.pieces});
  showRewardPanel(hud,{title:R.box,scene:'vault',source:chestLabel(box.tier,box.category),
   portrait:loot.spirit?spiritPortrait(hud,loot.spirit):undefined,items,
   heading:r.paid?R.received:blocked?R.pending:R.preview,note:[blocked&&T('fullBag'),duplicate&&T('converted',{item:gearReward(loot.item).label}),heldGold?R.wallet:''].filter(Boolean).join(' '),actions});
 }
 return true;
}
