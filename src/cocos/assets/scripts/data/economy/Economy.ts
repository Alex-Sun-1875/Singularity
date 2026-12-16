import {GEM_ROWS,SHOP_ROWS,CHAPTER_ROWS} from '../tables/Balance';
import {CAMPAIGN_PHASES} from '../progression/CampaignProgression';
/** Shared normal-play prices. Build profiles never multiply currency rewards. */
export const GOLD_CAPACITY=9_999_999;
export const GOLD_PENDING_LIMIT=9_000_000_000;
export const GEM_PRICES=[0,...GEM_ROWS.map(r=>r.price)] as const;
export const GEM_SYNTHESIS_FEES=[0,...GEM_ROWS.slice(0,-1).map(r=>r.fee)] as const;
export const GEM_TRADE_LEVELS=[0,...GEM_ROWS.map(r=>r.tradeLevel)] as const;
export const GEM_TRADE_CHAPTERS=[0,...GEM_ROWS.map(r=>r.chapter)] as const;
const {health,resource,drills}=SHOP_ROWS[0];
export const SHOP_PRICES={health,resource,drills} as const;
export const CHAPTER_ECONOMY=CHAPTER_ROWS.map(({id:chapter,total,ordinaryGold},index)=>({
 chapter,released:CAMPAIGN_PHASES[index].released,total,main:total*2/5,boss:total/10,fixed:total/6,exploration:total/3,
 ordinaryGold,
}));
