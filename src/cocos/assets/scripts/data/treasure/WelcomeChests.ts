import {WELCOME_ROWS} from '../tables/Balance';

// Signed at the start of chapter one. Only opened chests need save records.
export const CHEST_BATCH_LIMIT=10;
export const chestBatchSize=(remaining:number)=>Math.min(CHEST_BATCH_LIMIT,remaining);

export const WELCOME_STACKS=WELCOME_ROWS.flatMap(row=>
 (['stoneBox','spiritBox'] as const).map(category=>{
  const id=(category==='stoneBox'?'wg':'wp')+row.id;
  const count=category==='stoneBox'?row.stoneBoxes:row.spiritBoxes;
  const boxes=Array.from({length:count},(_,index)=>({
   id:id+'-'+(index+1),tier:row.id,category,level:1,chapter:1,
  }));
  return {id,category,tier:row.id,boxes};
 }));
export type WelcomeStack=typeof WELCOME_STACKS[number];
export const WELCOME_BOXES=new Map(WELCOME_STACKS.flatMap(stack=>stack.boxes.map(b=>[b.id,b] as const)));
export const WELCOME={
 gems:WELCOME_ROWS.reduce((n,row)=>n+row.stoneBoxes,0),
 pets:WELCOME_ROWS.reduce((n,row)=>n+row.spiritBoxes,0),
};
