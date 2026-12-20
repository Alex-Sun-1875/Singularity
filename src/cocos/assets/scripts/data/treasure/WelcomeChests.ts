import {WELCOME_ROWS} from '../tables/Balance';

// Signed at the start of chapter one. Only opened chests need save records.
const stacks=(legacy:boolean)=>WELCOME_ROWS.flatMap(row=>
 (['stoneBox','spiritBox'] as const).map(category=>{
  const id=(category==='stoneBox'?'wg':'wp')+row.id;
  const count=category==='stoneBox'?row.stoneBoxes:legacy?20:row.spiritBoxes;
  const boxes=Array.from({length:count},(_,index)=>({
   id:id+'-'+(index+1),tier:row.id,category,level:1,chapter:1,
  }));
  return {id,category,tier:row.id,boxes};
 }));
// Keep pre-contract box IDs and batch offsets when loading already issued gifts.
export const WELCOME_STACKS=stacks(false);
const LEGACY_STACKS=stacks(true);
export const giftStacks=(opening:{spiritGift?:2})=>opening.spiritGift===2?WELCOME_STACKS:LEGACY_STACKS;
export type WelcomeStack=typeof WELCOME_STACKS[number];
export const WELCOME_BOXES=new Map(WELCOME_STACKS.flatMap(stack=>stack.boxes.map(b=>[b.id,b] as const)));
const legacyBoxes=new Map(LEGACY_STACKS.flatMap(stack=>stack.boxes.map(b=>[b.id,b] as const)));
export const welcomeBox=(opening:{spiritGift?:2},id:string)=>(opening.spiritGift===2?WELCOME_BOXES:legacyBoxes).get(id);
export const WELCOME={
 gems:WELCOME_ROWS.reduce((n,row)=>n+row.stoneBoxes,0),
 pets:WELCOME_ROWS.reduce((n,row)=>n+row.spiritBoxes,0),
};
