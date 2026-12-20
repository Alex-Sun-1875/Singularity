import {SPIRIT_ROWS} from '../tables/Balance';

// Spirit IDs and tile indices are stable. The older journey companions have their own PetState.
export const SPIRIT_RULES={rate:2,slots:5,starBonus:20,legendSplit:10} as const;
// Fusion lights the first star. All five stars have the same price within a tier.
export function spiritCosts(tier:number){
 const cost=SPIRIT_ROWS[tier-1].fragmentGoal;
 return [cost,cost,cost,cost,cost] as const;
}
export const spiritPieces=(face:number)=>SPIRIT_ROWS.find(r=>face<=r.boxHigh)!.id;
export const spiritBoost=(stars:number,rank:number)=>(SPIRIT_ROWS[stars-1].standbyBase+rank*SPIRIT_RULES.starBonus)/100;
export const SPIRIT_BESTIARY = [
 {id:'fox',     tile:0,  stars:1, role:'attack'},
 {id:'calico',  tile:1,  stars:1, role:'attack'},
 {id:'hare',    tile:2,  stars:1, role:'guard'},
 {id:'lion',    tile:3,  stars:2, role:'attack'},
 {id:'bull',    tile:4,  stars:2, role:'attack'},
 {id:'stag',    tile:5,  stars:2, role:'guard'},
 {id:'wolf',    tile:6,  stars:2, role:'guard'},
 {id:'leopard', tile:7,  stars:3, role:'attack'},
 {id:'monkey',  tile:8,  stars:3, role:'attack'},
 {id:'bear',    tile:9,  stars:3, role:'guard'},
 {id:'rhino',   tile:10, stars:3, role:'guard'},
 {id:'eagle',   tile:11, stars:4, role:'attack'},
 {id:'hound',   tile:12, stars:4, role:'attack'},
 {id:'unicorn', tile:13, stars:4, role:'guard'},
 {id:'owl',     tile:14, stars:4, role:'guard'},
 {id:'dragon',  tile:15, stars:5, role:'attack'},
 {id:'tiger',   tile:16, stars:5, role:'attack'},
 {id:'turtle',  tile:17, stars:5, role:'guard'},
 {id:'phoenix', tile:18, stars:5, role:'guard'},
 {id:'panda',   tile:19, stars:5, role:'guard'},
] as const;
export type SpiritEntry = typeof SPIRIT_BESTIARY[number];
