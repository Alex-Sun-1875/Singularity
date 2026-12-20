import type {GameState} from '../../core/GameSession';
import {auditSpirits,type SpiritCollection} from '../../pets/common/SpiritContract';
export {spiritTarget,spiritProgress,fuseSpirit,type SpiritCollection} from '../../pets/common/SpiritContract';
import {WELCOME_STACKS,giftStacks,type WelcomeStack} from '../../data/treasure/WelcomeChests';
import {boxChoices,creditSpirit,guildLoot,guildSource,guildVault,opening,openGuildBox,stackedBoxes} from '../../treasure/common/GuildVault';
import {GEM_POLICY} from '../../data/gems/Gems';
import {grantTreasureGems} from '../../gems/common/GemWorkshop';

export function validateSpirits(s:GameState,fromBoxes:SpiritCollection['fragments']){
 auditSpirits(s.spirits,fromBoxes);
}

export type WelcomeAction={kind:'open';count:1|10}|{kind:'pick';position:number;index:number}|{kind:'confirm';position:number}|{kind:'resume'};

export function welcomeStack(s:GameState,stack:WelcomeStack,available=!!s.opening.chestGift){
 const {boxes}=stack;
 let spent=0;
 while(spent<boxes.length&&s.receipts[guildSource(boxes[spent].id)]!==undefined)spent++;
 const last=spent?opening(s,boxes[spent-1].id):undefined;
 const batch=last?boxes.slice(last.first!,spent).map(box=>({box,draw:opening(s,box.id)!})):[];
 const unpaid=batch.filter(({draw})=>!draw.paid);
 const needsResume=unpaid.some(({box,draw})=>boxChoices(box,draw)===1);
 return {...stack,spent,remaining:available?boxes.length-spent:0,batch,pending:unpaid.length>0,pendingCount:unpaid.length,needsResume};
}
export function backpackStack(s:GameState,stack:WelcomeStack,contracts=guildVault(s,-1).boxes){
 return welcomeStack(s,stackedBoxes(s,stack,contracts),true);
}
export function welcomeView(s:GameState){
 const stacks=giftStacks(s.opening).map(stack=>welcomeStack(s,stack));
 const total=(name:WelcomeStack['category'])=>stacks.reduce((n,row)=>n+(row.category===name?row.remaining:0),0);
 return {stacks,gems:total('stoneBox'),pets:total('spiritBox'),fragments:s.spirits?.fragments??{}};
}

// All mutations are made on the session's disposable copy. The receipt must
// precede the gem transaction so that ledger replay can verify its source.
function deposit(s:GameState,{box,draw}:ReturnType<typeof welcomeStack>['batch'][number]){
 if(draw.paid)return false;
 const key=guildSource(box.id),loot=guildLoot(s,box,draw);
 s.receipts[key]=JSON.stringify({...draw,paid:true,duplicate:false});
 if(!loot.spirit)return grantTreasureGems(s,key);
 creditSpirit(s,loot.spirit,loot.pieces);
 return true;
}

export function changeWelcome(s:GameState,id:string,action:WelcomeAction){
 const template=WELCOME_STACKS.find(row=>row.id===id);
 if(!template)return false;
 const {boxes,spent,remaining,batch,pending,needsResume}=backpackStack(s,template);
 if(action.kind==='open'){
  const {count}=action;
  if(pending||(count!==1&&count!==10)||count>remaining)return false;
  if(template.category==='stoneBox'&&s.gems.transactions.length+count>GEM_POLICY.ledgerLimit)return false;
  for(const box of boxes.slice(spent,spent+count)){
   const draw={...openGuildBox(s,box),first:spent};
   if(boxChoices(box,draw)>1)s.receipts[guildSource(box.id)]=JSON.stringify(draw);
   else if(!deposit(s,{box,draw}))return false;
  }
  return true;
 }
 if(!pending)return false;
 // Saves from before automatic settlement can still contain a whole unpaid batch.
 if(action.kind==='resume'){
  return needsResume&&batch.every(entry=>entry.draw.paid||boxChoices(entry.box,entry.draw)>1||deposit(s,entry));
 }
 if(needsResume||!Number.isInteger(action.position))return false;
 const entry=batch[action.position];
 if(!entry||entry.draw.paid)return false;
 const {box,draw}=entry,choices=boxChoices(box,draw);
 if(choices<2)return false;
 if(action.kind==='confirm')return deposit(s,entry);
 if(action.kind!=='pick'||!Number.isInteger(action.index)||action.index<0||action.index>=choices)return false;
 s.receipts[guildSource(box.id)]=JSON.stringify({...draw,index:action.index});
 return true;
}
