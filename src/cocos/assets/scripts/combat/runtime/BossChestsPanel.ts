import {Node} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {BOUNTY_WEAPONS,WEAPON_TYPES,type WeaponType} from '../../data/treasure/BountyChests';
import {GEM_STATS,GEM_STAT_NAMES} from '../../data/gems/Gems';
import {mercenaryText} from '../../journey/locales/MercenaryText';
import {name,spiritPortrait} from '../../pets/runtime/SpiritSheet';
import type {BossBox,Victory} from '../../treasure/common/BossVault';
import {fixedBonuses,remainingBossBoxes,unopenedVictories} from '../../treasure/common/BossClaims';
import {opening,guildSource,boxChoices,guildPayout,type GuildDraw} from '../../treasure/common/GuildVault';
import {chestArt} from '../../treasure/runtime/ChestArt';
import {gearReward,gemBank,materials,rewardIcon,showRewardPanel,type RewardItem} from '../../shared/ui/RewardPanel';
import type {D20RollPanel} from '../../dice/runtime/D20RollPanel';
import {challengeText as t,difficultyText} from '../locales/BossChallengeText';
import {ChallengeSheet,chiefName,gold,grade,gradeColors,muted} from './BossChallengePanel';

type Page='won'|'bag'|'choose'|'roll'|'pick'|'result';
export class BossChestsPanel {
 private page:Page;
 private batch:BossBox[]=[];
 private weapon:WeaponType='sword';
 private choices:Record<string,number>={};
 private selected=-1;
 private error='';
 constructor(readonly game:GameSession,private win:Victory,readonly fromBag:boolean){
  this.page=fromBag?'bag':'won';
 }
 private get s(){return this.game.state;}
 private get available(){return remainingBossBoxes(this.s,this.win);}
 private draw(b:BossBox){return opening(this.s,b.id)!;}
 private get next(){return this.batch.find(b=>this.choices[b.id]===undefined&&boxChoices(b,this.draw(b))>1);}
 private get title(){return chiefName(this.win.boss)+'　·　'+difficultyText(this.win.difficulty);}
 private get rolling(){return this.page==='roll';}
 private reward(hud:Hud,b:BossBox,r:GuildDraw):RewardItem{
  const {loot,duplicate}=guildPayout(this.s,b,r);
  if(duplicate)return materials(loot)[0];
  if(loot.spirit)return {label:t('fragments',{name:name(loot.spirit)}),quantity:loot.pieces,portrait:spiritPortrait(hud,loot.spirit)};
  if(loot.item)return {...gearReward(loot.item),quantity:1};
  return gemBank(loot.bank)[0];
 }
 private results(hud:Hud){
  const items:RewardItem[]=[];
  for(const b of this.batch){
   const r=this.draw(b),key=guildSource(b.id);
   items.push(this.reward(hud,b,r));
   for(const bonus of fixedBonuses(this.s,b))if(this.s.receipts['grant:'+bonus.source+':'+bonus.item])items.push(gearReward(bonus.item,t('fixed')));
   if(r.addition)items.push(this.s.receipts['grant:'+key+':'+r.addition]?gearReward(r.addition,t('extra')):{...materials({runes:1})[0],group:t('extra')});
  }
  return items;
 }
 private settle(save:()=>boolean){
  if(this.next){this.page='pick';this.selected=-1;return;}
  if(this.game.bossChests({kind:'claim',id:this.win.id,boxes:this.batch.map(b=>b.id),choices:this.choices},save)){
   this.page='result';
  }else{
   this.error=t('failed');this.page='bag';
  }
 }
 action(key:string,save:()=>boolean,die:D20RollPanel):'dismiss'|'refresh'|'wait'{
  const [cmd,arg]=key.split(':');
  this.error='';
  if(this.rolling){
   if(cmd==='reveal'&&die.finished(this.win.id)){
    die.clear();this.batch.sort((a,b)=>Math.max(...this.draw(b).rolls)-Math.max(...this.draw(a).rolls));this.settle(save);
    return 'refresh';
   }
   die.skip();return 'wait';
  }
  if(cmd==='back'){
   if(this.page==='choose'||this.page==='pick')this.page=this.fromBag?'bag':'won';
   else return 'dismiss';
  }else if(this.page==='won'||this.page==='bag'){
   const list=this.available;
   if(cmd==='switch'){
    const wins=unopenedVictories(this.s),i=wins.findIndex(w=>w.id===this.win.id);
    this.win=wins[(i+(arg==='prev'?wins.length-1:1))%wins.length];
   }else if(cmd==='open'){
    this.choices={};this.selected=-1;this.weapon='sword';
    this.batch=arg==='all'?list:list.filter(b=>b.id===arg);
    if(!this.batch.length)return 'wait';
    if(this.batch.every(b=>this.draw(b)))this.settle(save);
    else this.page='choose';
   }
  }else if(this.page==='choose'){
   if(cmd==='type'&&WEAPON_TYPES[+arg])this.weapon=WEAPON_TYPES[+arg];
   if(cmd==='roll'){
    const boxes=this.batch.filter(b=>!this.draw(b)).map(b=>b.id);
    if(!this.game.bossChests({kind:'open',id:this.win.id,boxes,weapon:this.weapon},save))this.error=t('failed');
    else this.page='roll';
   }
  }else if(this.page==='pick'){
   const box=this.next!;
   if(cmd==='select'&&Number.isInteger(+arg)&&+arg>=0&&+arg<boxChoices(box,this.draw(box)))this.selected=+arg;
   if(cmd==='accept'&&this.selected>=0){this.choices[box.id]=this.selected;this.settle(save);}
  }else if(cmd==='done'){
   if(!this.available.length)return 'dismiss';
   this.page='bag';
  }
  return 'refresh';
 }
 render(hud:Hud,die:D20RollPanel){
  if(!this.rolling)die.clear();
  if(this.page==='result'){
   const items=this.results(hud);
   if(items.length>3||items.some(r=>r.group)){
    showRewardPanel(hud,{title:t('claimed'),scene:'forge',heading:this.title,items,actions:[{action:'chief:done',label:t(this.available.length?'next':'ok')}]});
    return;
   }
  }
  const ui=new ChallengeSheet(hud,626,346,'BossChest-'+this.page);
  const bottom=334-ui.hit/2,heading=(text:string)=>ui.heading(text,313,109,555,212);
  const pos=(i:number,n:number,pitch=184)=>313+(i-(n-1)/2)*pitch;
  const icon=(item:RewardItem,x:number,y:number,size:number)=>rewardIcon(ui.node('PrizeIcon',x,y,size,size),item,size*ui.u);
  if(this.page==='won'||this.page==='bag'){
   const won=this.page==='won',list=this.available,wins=unopenedVictories(this.s);
   ui.banner(t(won?'victory':'bag'),won?'castle':'vault');
   const index=wins.findIndex(v=>v.id===this.win.id);
   heading(!won&&wins.length>1?this.title+'　'+(index+1)+' / '+wins.length:this.title);
   if(!won&&wins.length>1){
    for(const [x,action,glyph] of [[39,'prev','‹'],[587,'next','›']] as const){
     ui.text(glyph,x,110,40,27,gold);ui.touch('switch:'+action,x,110,ui.hit,ui.hit);
    }
   }
   const step=Math.min(181,510/list.length),gap=10*hud.uiUnit/ui.u;
   // Keep the entire row clear of both the paging arrows and the footer.
   const top=!won&&wins.length>1?110+ui.hit/2+gap:122;
   const end=Math.min(270,bottom-ui.hit/2-gap);
   list.forEach((b,i)=>{
    const x=pos(i,list.length,step),draw=this.draw(b);
    if(b.tier===5)ui.image('ui/treasure-v2/choice-light',x,177,162,114);
    ui.image(chestArt(b.tier,!!draw),x,174,135,94);
    ui.text(t(b.category!),x,237,154,17);
    ui.text(draw?t('pending'):grade(b.tier),x,260,155,15,gradeColors[b.tier]);
    ui.touch('open:'+b.id,x,(top+end)/2,step-14,end-top);
   });
   ui.button('back',t(won?'store':'return'),193,bottom,220);
   ui.button('open:all',list.every(b=>this.draw(b))?t('take'):list.length===1?t('open'):t('openAll',{n:list.length}),433,bottom,220,true);
  }else if(this.page==='choose'){
   const b=this.batch.find(b=>b.category==='weaponBox'&&!this.draw(b));
   const single=this.batch.find(x=>!this.draw(x))!;
   ui.banner(b?t('choose'):t(single.category!), 'vault');
   heading(grade((b??single).tier)+(b?' '+t('weaponBox'):''));
   if(b)WEAPON_TYPES.forEach((kind,i)=>{
    const x=pos(i,3,159);
    ui.card(x,188,142,113,this.weapon===kind);
    icon(gearReward(BOUNTY_WEAPONS.神器[kind][i===1?1:0]),x,175,77);
    ui.text(mercenaryText(kind),x,228,124,17);
    ui.touch('type:'+i,x,188,142,113);
   });
   else ui.image(chestArt(single.tier,false),313,188,170,115);
   const hint=this.batch.length>1?t('together',{n:this.batch.length}):t(b?'single':single.category==='stoneBox'?'gem':'pet');
   ui.text(this.error||hint,313,264,524,14,muted);
   ui.button('back',t('return'),193,bottom,220);ui.button('roll',t('roll'),433,bottom,220,true);
  }else if(this.page==='roll'){
   ui.banner(t('roll'),'vault');
   const batch=this.batch.map(b=>this.draw(b).rolls);
   const reveal=ui.node('Reveal',313,173,626,346);
   const lucky=batch.some(r=>r.length===2),width=558;
   const crest=lucky?ui.image('ui/treasure-v2/lucky-crest',313,88,183,36).node:undefined;
   const host=ui.node('BossDice',313,181,width,102);
   this.batch.forEach((b,i)=>{
    const x=pos(i,batch.length,Math.min(width/batch.length,lucky?254:186));
    ui.text(t(b.category!),x,118,168,16,gold);
    const r=this.draw(b),reward=this.reward(hud,b,r);
    ui.text(boxChoices(b,r)>1?t('select'):reward.label+' ×'+(reward.quantity??1),x,267,175,15,inkFor(b),reveal);
   });
   ui.button('reveal',t('result'),313,bottom,280,true,false,reveal);
   ui.root.on(Node.EventType.TOUCH_END,()=>die.skip());
   die.rollChests(host,width*ui.u,102*ui.u,ui.u,this.win.id,batch,reveal,crest);
  }else if(this.page==='pick'){
   const b=this.next!,r=this.draw(b),n=boxChoices(b,r),gem=b.category==='stoneBox';
   ui.banner(t(gem?'chooseGem':'chooseGear'),gem?'forge':'vault');heading(grade(b.tier)+' '+t(b.category!));
   const step=Math.min(172,571/n);
   for(let i=0;i<n;i++){
    const x=pos(i,n,step),item=this.reward(hud,b,{...r,index:i,paid:true,duplicate:false});
    ui.card(x,198,step-12,131,this.selected===i);icon(item,x,185,80);
    ui.text(gem?GEM_STAT_NAMES[GEM_STATS[i]]:item.label,x,240,step-18,15);
    ui.touch('select:'+i,x,198,step-12,131);
   }
   ui.button('back',t('return'),193,bottom,220);
   ui.button('accept',t('confirm'),433,bottom,220,true,this.selected<0);
  }else{
   const items=this.results(hud);
   ui.banner(t('claimed'),'forge');heading(this.title);
   items.forEach((item,i)=>{
    const x=pos(i,items.length);
    icon(item,x,178,item.portrait?86:93);
    ui.text(item.label,x,239,174,16,item.equipment?gold:gradeColors[3]);
    ui.text((item.value?item.value+'　':'')+'×'+(item.quantity??1),x,263,166,17,gold);
   });
   ui.button('done',t(this.available.length?'next':'ok'),313,bottom,280,true);
  }
  if(this.error&&this.page==='bag')ui.text(this.error,313,78,522,14,gold);
  ui.finish();
 }
}
const inkFor=(b:BossBox)=>b.category==='weaponBox'?gold:gradeColors[3];
