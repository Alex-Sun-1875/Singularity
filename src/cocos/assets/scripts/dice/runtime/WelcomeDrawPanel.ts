import type {GameSession,GameState} from '../../core/GameSession';
import type {Hud} from '../../app/Hud';
import {gemBank,showRewardPanel,type RewardAction,type RewardItem} from '../../shared/ui/RewardPanel';
import {welcomeText as t} from '../../shared/i18n/WelcomeDrawText';
import {rewardText as R} from '../../shared/i18n/RewardText';
import {chestBatchSize,WELCOME_STACKS} from '../../data/treasure/WelcomeChests';
import {spiritNotes} from '../../pets/locales/SpiritBestiaryText';
import {spiritPortrait} from '../../pets/runtime/SpiritBestiaryPanel';
import {backpackStack,type WelcomeAction} from '../../economy/common/WelcomeDraw';
import {chestLabel,spiritPieceLabel} from '../../journey/locales/MercenaryText';
import {boxChoices,guildLoot,guildSource,type GuildBox,type GuildDraw} from '../../treasure/common/GuildVault';

function chestReward(hud:Hud,s:GameState,box:GuildBox,draw:GuildDraw):RewardItem{
 const {spirit,bank,pieces}=guildLoot(s,box,draw);
 if(spirit)return {label:spiritPieceLabel(spirit.stars,spiritNotes[spirit.id].name),
  portrait:spiritPortrait(hud,spirit),quantity:pieces};
 return gemBank(bank)[0];
}

export function renderGiftPanel(hud:Hud,game:GameSession,menu:string){
 if(!menu.startsWith('gifts:'))return false;
 const [,id,page,position]=menu.split(':'),template=WELCOME_STACKS.find(row=>row.id===id);
 if(!template||page!=='result')return false;
 const s=game.state,{tier,batch,pendingCount,remaining,category}=backpackStack(s,template);
 if(!batch.length)return false;
 const list='inventory-chests:'+id,base='gifts:'+id+':result',source=chestLabel(tier,category);
 const cmd=(verb:string)=>'gift-'+verb+':'+id+':'+s.revision;
 const pet=category==='spiritBox',choose=pet?t.choosePet:t.chooseGem;
 const single=batch.length===1;
 const selected=position!==undefined?batch[Number(position)]:undefined;
 if(selected&&!selected.draw.paid){
  const {box,draw}=selected,options=boxChoices(box,draw);
  const items=Array.from({length:options},(_,index)=>({
   ...chestReward(hud,s,box,{...draw,index}),
   tile:{action:cmd('pick')+':'+position+':'+index,badge:index===draw.index?t.selected:undefined},
  }));
  showRewardPanel(hud,{title:choose,scene:'vault',source,heading:t.chooseHint,items,actions:[
   {label:t.confirm,action:cmd('confirm')+':'+position},
   single?{label:t.pack,action:list}:{label:t.back,action:base},
  ]});
  return true;
 }

 const order=batch.map(({box,draw},i)=>({box,draw,i,score:Math.max(...draw.rolls)}))
  .sort((a,b)=>b.score-a.score||a.i-b.i);
 const next=order.find(entry=>!entry.draw.paid);
 const items=order.map(({box,draw,i})=>{
  const reward=chestReward(hud,s,box,draw);
  if(!single)reward.tile=draw.paid?{}:{action:base+':'+i,badge:t.select};
  return reward;
 });
 const actions:RewardAction[]=[];
 if(next)actions.push({label:choose,action:base+':'+next.i});
 else{
  // Keep the previous quantity as the primary action.
  const count=chestBatchSize(remaining);
  if(remaining)actions.push({label:t.more(1),action:cmd('open')+':1'});
  if(count>1)actions.splice(single?1:0,0,{label:t.more(count),action:cmd('open')+':'+count});
  if(pet)actions.push({label:t.album,action:'spirit-bestiary'});
 }
 actions.push({label:t.pack,action:list});
 if(!next&&!remaining&&!pet)actions.push({label:R.continue,action:'close'});
 const holds=s.gems.pendingSources;
 const overflow=!pet&&holds&&Object.keys(holds).length&&batch.some(({box})=>{
  const tx=s.gems.transactions.find(t=>t.kind==='loot'&&t.source===guildSource(box.id));
  return tx&&Object.keys(holds[tx.request]??{}).length;
 });
 const subtitle=source+(single?'':' ×'+batch.length)+' · '+t.left(remaining);
 showRewardPanel(hud,{title:R.box,scene:'vault',items,actions,source:subtitle,
  heading:next?t.batchPick(batch.length-pendingCount,pendingCount):overflow?R.preview:R.received,
  note:overflow?t.overflow:undefined});
 return true;
}

export function giftCommand(game:GameSession,menu:string,action:string,save:()=>boolean){
 const [cmd,id,rev,a,b]=action.split(':'),[prefix,current,page,position]=menu.split(':');
 const stack=WELCOME_STACKS.find(row=>row.id===id);
 const grid=prefix==='inventory-chests'&&(!current||current===id);
 const result=prefix==='gifts'&&current===id&&page==='result';
 if(!stack||(!grid&&!result)||game.state.revision!==Number(rev))return;
 let change:WelcomeAction|undefined;
 if(cmd==='gift-open'&&position===undefined&&b===undefined&&String(Number(a))===a)change={kind:'open',count:Number(a)};
 if(result&&position!==undefined&&position===a){
  if(cmd==='gift-pick')change={kind:'pick',position:Number(a),index:Number(b)};
  if(cmd==='gift-confirm')change={kind:'confirm',position:Number(a)};
 }
 if(!change)return;
 if(!game.welcomeChests(id,change,Number(rev),save))return {failed:true};
 const {batch,pending}=backpackStack(game.state,stack);
 const base='gifts:'+id+':result';
 const resultMenu=change.kind==='pick'?menu:pending&&batch.length===1?base+':0':base;
 if(change.kind!=='open')return {resultMenu};
 const first=batch[0],single=batch.length===1;
 const title=chestLabel(stack.tier,stack.category)+(single?'':' ×'+batch.length);
 return {resultMenu,roll:{request:'welcome:'+first.box.id,score:first.draw.rolls[0],second:first.draw.rolls[1],
  batch:single?undefined:batch.map(entry=>entry.draw.rolls).sort((a,b)=>Math.max(...b)-Math.max(...a)),title,label:t.result,resultMenu}};
}
