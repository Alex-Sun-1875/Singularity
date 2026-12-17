import type {GameState} from '../../core/GameSession';
import type {GameEvent} from '../../core/Contracts';
import {DELIVER} from '../common/MercenaryContracts';
import {pendingGold} from '../../economy/common/GoldWallet';
import {JOURNEY_TASKS} from '../../data/journey/ChapterJourney';
import {CAMPAIGN_EVENTS} from '../../data/campaign/CampaignEvents';
import {CAMPAIGN_STAGES} from '../../data/journey/CampaignStages';
import {materialName,materialStock} from '../../crafting/common/CultivationRewards';
import {rewardArt} from '../../shared/ui/RewardAtlas';
import {gearReward,materials,gemBank,type RewardView} from '../../shared/ui/RewardPanel';
import {rewardText as T} from '../../shared/i18n/RewardText';

/** Capture only interaction boundaries. Level caps and full stacks can reduce a listed reward. */
export function questBalance(s:GameState){
 const {gold,iron,runes,cores,healthPotions,manaPotions}=s.player;
 return {gold,iron,runes,cores,healthPotions,manaPotions,held:pendingGold(s),xp:s.progression.totalXp,
  stones:[1,2,3,4,5].map(tier=>materialStock(s,tier)),drills:s.gems.drills,bank:{...s.gems.bank}};
}
export function questReward(s:GameState,before:ReturnType<typeof questBalance>,events:GameEvent[],fallback:string):RewardView|undefined{
 const quest=events.find(e=>e.type==='quest'||e.type==='reward'&&e.id===DELIVER);
 if(!quest||events.some(e=>e.type==='travel'||e.type==='retry'))return;
 const now=questBalance(s),held=Math.max(0,now.held-before.held);
 const delta=(key:'gold'|'iron'|'runes'|'cores'|'healthPotions'|'manaPotions'|'xp'|'drills')=>Math.max(0,now[key]-before[key]);
 const items=materials({xp:delta('xp'),gold:delta('gold')+held,iron:delta('iron'),runes:delta('runes'),cores:delta('cores'),
  healthPotions:delta('healthPotions'),manaPotions:delta('manaPotions'),drills:delta('drills')},{gold:held});
 for(const e of events)if(e.type==='item'&&!e.lootId)items.push({...gearReward(String(e.id)),quantity:Number(e.value)||1});
 now.stones.forEach((count,index)=>{
  const quantity=count-before.stones[index];
  if(quantity>0)items.push({icon:rewardArt('stone'),label:materialName(index+1),quantity});
 });
 const gems:Record<string,number>={};
 for(const [key,n] of Object.entries(now.bank))if(n>(before.bank[key]??0))gems[key]=n-(before.bank[key]??0);
 items.push(...gemBank(gems));
 if(!items.length)return;
 const id=String(quest.id),source=JOURNEY_TASKS.find(t=>t.id===id)?.name??CAMPAIGN_EVENTS[id]?.label??CAMPAIGN_STAGES.find(t=>t.id===id)?.name??fallback;
 return {title:id===DELIVER?T.bounty:T.quest,scene:id===DELIVER?'ferry':'castle',source,items,note:held?T.wallet:undefined,actions:[{label:T.continue,action:'close'}]};
}
