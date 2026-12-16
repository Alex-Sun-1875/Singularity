import type {Point} from '../../../core/Contracts';

export const HIGHLAND_PATROL_RECORD='highland-patrol:current';
export const HIGHLAND_BLUEPRINT_PIECES=['setting','engraving','casting'] as const;
export type HighlandBlueprintPiece=typeof HIGHLAND_BLUEPRINT_PIECES[number];
type Site={area:string;at:Point};
type Hunt={piece:HighlandBlueprintPiece;round:number;clues:readonly [Site,Site];chest:Point};

// Each trail has two landmarks and one sealed case containing its blueprint page.
const hunts:readonly Hunt[]=[
 {piece:'setting',round:8,clues:[{area:'H04',at:{x:-24,z:10}},{area:'H05',at:{x:16,z:-10}}],chest:{x:-29,z:-27}},
 {piece:'engraving',round:28,clues:[{area:'H13',at:{x:-16,z:8}},{area:'H12',at:{x:14,z:-16}}],chest:{x:-49,z:-28}},
 {piece:'casting',round:48,clues:[{area:'H15',at:{x:-20,z:-4}},{area:'H11',at:{x:-14,z:8}}],chest:{x:-46,z:29}},
];
export const HIGHLAND_BLUEPRINT_CACHES=hunts.map(hunt=>({
 id:`highland-blueprint-${hunt.piece}-1`,piece:hunt.piece,round:hunt.round,
 clues:hunt.clues,area:hunt.clues[1].area,at:hunt.chest,
}));
export type HighlandBlueprintCache=typeof HIGHLAND_BLUEPRINT_CACHES[number];

export function highlandPatrolRounds(receipts:Readonly<Record<string,unknown>>):number {
 const value=receipts?.[HIGHLAND_PATROL_RECORD];
 if(typeof value!=='string')return 0;
 try{const rounds=JSON.parse(value)?.rounds;return Number.isSafeInteger(rounds)&&rounds>0?rounds:0;}catch{return 0;}
}
