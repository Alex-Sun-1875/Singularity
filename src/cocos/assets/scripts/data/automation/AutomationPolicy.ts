import {BOUNTY_ROWS,CONTRACT_ROWS} from '../tables/Balance';
export const HEALTH_POTION_THRESHOLD=.5;
export const QUEST_BOSS_EVADE_CHANCE=.5;
export const BOSS_FIGHT_INSET=4.5;
export const BOSS_EDGE_INSET=.65;
export const AUTOMATION_VIDEO_SECONDS=30*60;
export const BOUNTY_KINDS=['wanted','hunt'] as const,BOUNTY_POLICIES=['safe','low','best'] as const;

export const BOUNTY_TERMS=CONTRACT_ROWS[0];
export const BOUNTY_LIMIT=BOUNTY_TERMS.dailyLimit,BOUNTY_LEVEL=BOUNTY_TERMS.unlock;
export const BOUNTY_BANDS=BOUNTY_ROWS.map(({level,one,two,three,four,five})=>{
 const faces=[one,two,three,four,five];
 return {level,faces:faces.slice(0,faces.indexOf(20)+1)};
});
