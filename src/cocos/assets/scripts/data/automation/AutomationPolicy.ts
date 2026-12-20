import {SPIRIT_RULES} from '../pets/SpiritBestiary';
import {BOUNTY_ROWS,CONTRACT_ROWS,SPIRIT_ROWS} from '../tables/Balance';
export const HEALTH_POTION_THRESHOLD=.5;
export const QUEST_BOSS_EVADE_CHANCE=.5;
export const BOSS_FIGHT_INSET=4.5;
export const BOSS_EDGE_INSET=.65;
export const AUTOMATION_VIDEO_SECONDS=30*60;
export const BOUNTY_KINDS=['wanted','hunt'] as const,BOUNTY_POLICIES=['safe','low','best'] as const;

export const BOUNTY_TERMS=CONTRACT_ROWS[0];
export const BOUNTY_LIMIT=BOUNTY_TERMS.dailyLimit,BOUNTY_LEVEL=BOUNTY_TERMS.unlock;
export const BOUNTY_BANDS=BOUNTY_ROWS.map(({one,two,three,four,five})=>{
 const faces=[one,two,three,four,five];
 return faces.flatMap((hi,i)=>hi?[{tier:(i+1) as 1|2|3|4|5,lo:(faces[i-1]??0)+1,hi}]:[]);
});
const spiritBands=SPIRIT_ROWS.map(({ordinaryHigh:hi},i)=>({
 tier:(i+1) as 1|2|3|4|5,lo:i?SPIRIT_ROWS[i-1].ordinaryHigh+1:1,hi
}));
const legendSpiritBands=[
 {tier:4 as const,lo:1,hi:SPIRIT_RULES.legendSplit},
 {tier:5 as const,lo:SPIRIT_RULES.legendSplit+1,hi:20},
];
export const bountyBands=(legend=false,spirit=false)=>spirit?(legend?legendSpiritBands:spiritBands):BOUNTY_BANDS[legend?1:0];
export const bountyTier=(legend:boolean,score:number,spirit=false)=>bountyBands(legend,spirit).find(r=>score<=r.hi)!.tier;
