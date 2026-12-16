import {BlockInputEvents,Color,Label,Node,sys,UITransform} from 'cc';
import type {Hud} from '../../app/Hud';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {GoldPanelShell} from '../../shared/ui/GoldPanelShell';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {EquipmentArt} from '../../equipment/runtime/EquipmentArt';
import {equipmentTypeName} from '../../equipment/runtime/EquipmentPresentation';
import {GEM_STAT_NAMES,GEM_STATS,gemName} from '../../data/gems/Gems';
import {mountGemArtwork} from '../../gems/runtime/GemArtwork';
import {qualityBands} from '../../data/treasure/ChestRewards';
import type {ChestRemainder} from '../common/TreasureRules';
import type {TreasureChestView} from '../common/TreasureSystem';
import {treasureText as T,type TreasureTextKey} from '../locales/TreasureText';
import {chestArt,chestWidth} from './ChestArt';

/** Chest preview and receipt. The shared D20 overlay presents rolls. */
export class TreasurePanel {
 constructor(private readonly hud:Hud){}
 private safe(){
  const {width,height}=this.hud,safe=sys.getSafeAreaRect(false);
  const left=Math.max(-width/2,safe.x-width/2),right=Math.min(width/2,safe.x+safe.width-width/2);
  const bottom=Math.max(-height/2,safe.y-height/2),top=Math.min(height/2,safe.y+safe.height-height/2);
  return {left,right,bottom,top,x:(left+right)/2,y:(bottom+top)/2,width:right-left,height:top-bottom};
 }
 private label(parent:Node,name:string,value:string,x:number,y:number,w:number,h:number,size:number,color=C.ink,center=false,wrap=false){
  const u=this.hud.uiUnit,l=this.hud.text(parent,value,x,y,w,size*u,color,h);
  l.node.name=name;l.lineHeight=size*u*1.25;l.enableWrapText=wrap;l.overflow=Label.Overflow.CLAMP;
  if(center)l.horizontalAlign=Label.HorizontalAlign.CENTER;
  applyRpgFont(l);return l;
 }
 private tile(parent:Node,name:string,x:number,y:number,w:number,h:number,fill:Color,line:Color=C.line){
  const u=this.hud.uiUnit,n=this.hud.node(name,parent,x,y,w,h),g=n.addComponent(CompactGraphics);
  g.fillColor=fill;g.roundRect(-w/2,-h/2,w,h,4*u);g.fill();
  g.strokeColor=line;g.lineWidth=.7*u;g.roundRect(-w/2,-h/2,w,h,4*u);g.stroke();return n;
 }
 private action(parent:Node,option:{id:string;label:string},x:number,y:number,w:number,primary=true){
  const u=this.hud.uiUnit,h=48*u,action='choice:'+option.id,n=this.hud.node(action,parent,x,y,w,h);
  n.addComponent(GoldMenuButton).configure({label:option.label,width:w,height:h,unit:u,visualHeight:38*u,fontSize:14*u,skin:primary?'rpg-button-gold-v3':'rpg-button-dark-v3',ink:primary?C.dark:C.ink},()=>this.hud.actions.click(action));
  return n;
 }
 private backdrop(){
  this.hud.clearModal();
  const {width,height}=this.hud,root=this.hud.node('TreasureOverlay',this.hud.modal,0,0,width,height);
  root.addComponent(BlockInputEvents);
  const g=root.addComponent(CompactGraphics);g.fillColor=new Color(18,13,11,150);g.rect(-width/2,-height/2,width,height);g.fill();
  return root;
 }

 show(view:TreasureChestView,areaName:string){
  const u=this.hud.uiUnit,safe=this.safe(),w=Math.min(688*u,safe.width-20*u),h=Math.min(342*u,safe.height-22*u);
  const opened=view.stage==='loot'||view.stage==='choice',root=this.backdrop(),panel=this.hud.node('TreasureChestFrame',root,safe.x,safe.y,w,h);
  const shell=panel.addComponent(GoldPanelShell);
  shell.configure({title:opened?T('result'):view.title,width:w,height:h,hit:48*u,unit:u,mobile:this.hud.touchTargetSize>=48,titleRuleY:56*u,fill:C.panel,viewport:this.hud,dismissAction:opened?undefined:'choice:leave'},action=>this.hud.actions.click(action));
  const gap=15*u,bodyWidth=w-30*u,bodyHeight=h-71*u,leftWidth=bodyWidth*.43,rightWidth=bodyWidth-leftWidth-gap;
  const heroX=-w/2+15*u+leftWidth/2,bodyY=h/2-58*u-bodyHeight/2,textX=heroX+leftWidth/2+gap+rightWidth/2;
  const stage=this.tile(panel,'TreasureChestArtwork',heroX,bodyY,leftWidth,bodyHeight,new Color(25,21,19),new Color(96,67,39));
  const tier=view.chest.blueprint?3:view.chest.tier,path=chestArt(tier,opened);
  const maxWidth=leftWidth*.78*chestWidth(tier)/chestWidth(3);
  // Reuse the opening guide's soft light. Fit the contact shadow to each lid state.
  UiSkin.sprite(stage,'ui/treasure-v2/choice-light',leftWidth,bodyHeight,new Color(204,164,105,60));
  const shadow=UiSkin.sprite(stage,'ui/treasure-v2/shadow',1,1).node;
  const art=UiSkin.sprite(stage,path,1,1).node;
  art.setPosition(0,8*u);
  void UiSkin.frame(path,0,art).then(frame=>{
   if(!art.isValid)return;
   const {width,height}=frame.rect,scale=Math.min(maxWidth/width,bodyHeight*.69/height);
   art.getComponent(UITransform)!.setContentSize(width*scale,height*scale);
   shadow.getComponent(UITransform)!.setContentSize(Math.min(leftWidth,width*scale*1.2),width*scale*.18);
   shadow.setPosition(0,8*u-height*scale*.44);
  }).catch(error=>{if(art.isValid)console.warn('[Treasure] Chest artwork unavailable',path,error);});
  this.label(stage,'TreasureLocation',areaName,-leftWidth*.19,bodyHeight/2-18*u,leftWidth*.56,18*u,11,C.muted);
  const status=view.stage==='choice'?T('faceSingle',{score:view.score!}):opened?T('stageOpened'):view.sealed?T('stageLocked'):view.chest.sealed?T('stageUnsealed'):'';
  if(status)this.label(stage,'TreasureStage',status,leftWidth*.27,bodyHeight/2-18*u,leftWidth*.40,18*u,11,C.goldLight,true);
  this.label(stage,'TreasureStory',view.clues?view.story:view.title,0,-bodyHeight/2+32*u,leftWidth-14*u,23*u,14,C.goldLight,true);
  if(view.clues)this.label(stage,'TreasureClueProgress',T('clueProgress',view.clues),0,-bodyHeight/2+13*u,leftWidth-12*u,18*u,11,C.muted,true);
  const content=this.hud.node('TreasureContents',panel,textX,bodyY,rightWidth,bodyHeight);
  if(opened)this.loot(content,view,rightWidth,bodyHeight);
  else if(view.blueprintText)this.blueprintPreview(content,view,rightWidth,bodyHeight);
  else this.preview(content,view,rightWidth,bodyHeight);
 }

 private blueprintPreview(parent:Node,view:TreasureChestView,w:number,h:number){
  const u=this.hud.uiUnit;
  this.label(parent,'TreasureBlueprint',view.blueprintText!,0,h/2-54*u,w,80*u,16,C.goldLight,true,true);
  const action=view.options.find(option=>option.id==='recover-blueprint');
  if(action)this.action(parent,action,0,-h/2+24*u,w);
 }

 private preview(parent:Node,view:TreasureChestView,w:number,h:number){
  const u=this.hud.uiUnit,top=h/2;
  this.label(parent,'TreasureQualityTitle',T(view.pair?'pairRoll':view.chest.tier===5?'singleDivine':'diceQuality'),0,top-8*u,w,17*u,12,C.goldLight);
  const bands=qualityBands(view.chest.tier),rowH=Math.max(23*u,Math.min(41*u,(h-125*u)/bands.length));
  let from=1;
  bands.forEach((band,index)=>{
   const frame=this.tile(parent,'TreasureQualityBand',0,top-21*u-(index+.5)*rowH,w,rowH-5*u,new Color(47,34,25),C.line);
   const range=from===band.high?T('faceSingle',{score:from}):T('faceRange',{from,to:band.high}),probability=(view.pair?(band.high**2-(from-1)**2)/4:(band.high-from+1)*5)+'%';
   this.label(frame,'TreasureScoreRange',range,-w*.34,0,w*.23,25*u,15,C.goldLight);
   this.label(frame,'TreasureQuality',band.quality,w*.03,0,w*.40,22*u,15,F.color(qualityFeedbackRole(band.quality)));
   this.label(frame,'TreasureChance',probability,w*.39,0,w*.19,22*u,13,C.muted,true);from=band.high+1;
  });
  const extra=top-28*u-bands.length*rowH;
  this.label(parent,'TreasureIncludedTitle',T('included'),0,extra,w,16*u,11,C.goldLight);
  const key=view.sealed?'chainGate':(['rewardLow','rewardSilver','rewardMid','rewardHigh','rewardTop'] as const)[view.chest.tier-1];
  this.label(parent,'TreasureIncluded',T(!view.sealed&&view.chest.tier===5?'divineRoll':key),0,extra-20*u,w,30*u,11,C.ink,false,true);
  const option=view.options.find(o=>o.id==='roll-open');if(option)this.action(parent,option,0,-h/2+24*u,w);
 }

 private loot(parent:Node,view:TreasureChestView,w:number,h:number){
  const reward=view.reward!;
  const u=this.hud.uiUnit,top=h/2,item=reward.item&&!view.duplicate?EQUIPMENT[reward.item]:undefined;
  const artH=Math.min(64*u,h*.28),itemColor=item?F.color(qualityFeedbackRole(item.quality)):C.goldLight;
  const gear=this.tile(parent,'TreasureItem',0,top-artH/2,w,artH,new Color(51,33,24),itemColor);
  if(item){
   const icon=this.tile(gear,'TreasureEquipmentIcon',-w/2+29*u,0,46*u,46*u,C.dark,itemColor);
   EquipmentArt.rawIcon(icon,item,43*u,43*u);
   const textW=w-72*u;
   this.label(gear,'TreasureItemType',item.quality+' · '+equipmentTypeName(item),28*u,artH*.33,textW,16*u,11,itemColor);
   this.label(gear,'TreasureItemName',item.name,28*u,0,textW,23*u,18,itemColor);
   if(view.score!==null)this.label(gear,'TreasureReceiptScore',T('faceSingle',{score:view.score}),28*u,-artH*.31,textW,16*u,11,C.muted);
  }else this.label(gear,'TreasureSupplyTitle',view.blueprintText??T(view.duplicate?'duplicateAward':'noEquipment'),0,0,w-20*u,24*u,15,C.goldLight,true);
  const tiers=Array.from(new Set(reward.gems)),hasGem=tiers.length>0,gemH=hasGem?34*u:0;
  tiers.forEach((tier,i)=>{
   const cell=w/tiers.length,row=this.hud.node('TreasureGem',parent,(i+.5)*cell-w/2,top-artH-5*u-gemH/2,cell,gemH);
   mountGemArtwork(row,tier,25*u).setPosition(-cell/2+15*u,0);
   const text=gemName(tier)+' ×'+reward.gems.filter(t=>t===tier).length;
   this.label(row,'TreasureGemName',text,14*u,0,cell-30*u,21*u,12,C.ink,true);
  });
  const items:[key:TreasureTextKey,amount:number,icon?:string,material?:keyof ChestRemainder][]=[['coin',reward.gold,'ui/quiet-bronze/rpg-coin-v2'],['iron',reward.iron,'ui/quiet-bronze/rpg-iron-v3','iron'],['rune',reward.runes,undefined,'runes'],['core',reward.cores,undefined,'cores'],['health',reward.healthPotions,'ui/icons/potion-health','healthPotions']];
  const rows=items.filter(([,amount])=>amount>0),gap=5*u,cardWidth=(w-(rows.length-1)*gap)/rows.length,spacing=hasGem?10*u:9*u;
  rows.forEach(([key,amount,icon,material],index)=>{
   const card=this.tile(parent,'TreasureMaterial:'+key,(index-(rows.length-1)/2)*(cardWidth+gap),top-artH-gemH-spacing-19*u,cardWidth,38*u,new Color(42,32,24));
   if(icon)UiSkin.sprite(card,icon,16*u,16*u).node.setPosition(-cardWidth/2+12*u,0);
   const x=icon?8*u:0,textW=cardWidth-(icon?21:6)*u;
   this.label(card,'TreasureMaterialName',T(key),x,8*u,textW,15*u,11,C.muted,true);
   this.label(card,'TreasureMaterialAmount',String(amount),x,-8*u,textW,16*u,13,material&&view.left[material]?C.goldLight:C.ink,true);
  });
  const pending=Object.values(view.left).some(n=>n>0),note=pending?T('pending'):view.pendingGems?T('gemPending'):T('awardRecorded');
  const stat=reward.chooseGem?' · '+GEM_STAT_NAMES[GEM_STATS[view.choiceIndex]]:'';
  const choice=reward.chooseGem?T('chooseStat')+stat:reward.chooseItem?T('chooseGear'):'';
  this.label(parent,'TreasureReceiptNotice',view.stage==='choice'?choice:note+stat,0,-h/2+60*u,w,19*u,11,view.stage==='choice'||pending||view.pendingGems?C.goldLight:C.green,false,true);
  const options=view.options,gapActions=8*u,actionW=(w-(options.length-1)*gapActions)/options.length;
  options.forEach((option,index)=>this.action(parent,option,(index-(options.length-1)/2)*(actionW+gapActions),-h/2+24*u,actionW,index===0));
 }
}
