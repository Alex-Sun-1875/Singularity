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
import {gearReward,gemBank,materials,showRewardPanel} from '../../shared/ui/RewardPanel';
import {rewardText as R} from '../../shared/i18n/RewardText';
import {rewardArt} from '../../shared/ui/RewardAtlas';
import {GEM_STAT_NAMES,GEM_STATS} from '../../data/gems/Gems';
import {qualityBands} from '../../data/treasure/ChestRewards';
import type {TreasureChestView} from '../common/TreasureSystem';
import {treasureText as T} from '../locales/TreasureText';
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
  if(view.reward&&(view.stage==='loot'||view.stage==='choice'))return this.loot(view);
  const u=this.hud.uiUnit,safe=this.safe(),w=Math.min(688*u,safe.width-20*u),h=Math.min(342*u,safe.height-22*u);
  const root=this.backdrop(),panel=this.hud.node('TreasureChestFrame',root,safe.x,safe.y,w,h);
  const shell=panel.addComponent(GoldPanelShell);
  shell.configure({title:view.title,width:w,height:h,hit:48*u,unit:u,mobile:this.hud.touchTargetSize>=48,titleRuleY:56*u,fill:C.panel,viewport:this.hud,dismissAction:'choice:leave'},action=>this.hud.actions.click(action));
  const gap=15*u,bodyWidth=w-30*u,bodyHeight=h-71*u,leftWidth=bodyWidth*.43,rightWidth=bodyWidth-leftWidth-gap;
  const heroX=-w/2+15*u+leftWidth/2,bodyY=h/2-58*u-bodyHeight/2,textX=heroX+leftWidth/2+gap+rightWidth/2;
  const stage=this.tile(panel,'TreasureChestArtwork',heroX,bodyY,leftWidth,bodyHeight,new Color(25,21,19),new Color(96,67,39));
  const tier=view.chest.blueprint?3:view.chest.tier,path=chestArt(tier,false);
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
  const status=view.sealed?T('stageLocked'):view.chest.sealed?T('stageUnsealed'):'';
  if(status)this.label(stage,'TreasureStage',status,leftWidth*.27,bodyHeight/2-18*u,leftWidth*.40,18*u,11,C.goldLight,true);
  this.label(stage,'TreasureStory',view.clues?view.story:view.title,0,-bodyHeight/2+32*u,leftWidth-14*u,23*u,14,C.goldLight,true);
  if(view.clues)this.label(stage,'TreasureClueProgress',T('clueProgress',view.clues),0,-bodyHeight/2+13*u,leftWidth-12*u,18*u,11,C.muted,true);
  const content=this.hud.node('TreasureContents',panel,textX,bodyY,rightWidth,bodyHeight);
  if(view.blueprintText)this.blueprintPreview(content,view,rightWidth,bodyHeight);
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

 private loot(view:TreasureChestView){
  const reward=view.reward!,choosing=view.stage==='choice';
  const items=[...reward.item&&!view.duplicate?[gearReward(reward.item)]:[],
   ...gemBank(reward.bank,view.pendingBank),...materials(reward,{...view.left,gold:view.heldGold})];
  if(view.blueprintText)items.unshift({label:view.blueprintText,icon:rewardArt('blueprint')});
  const choice=reward.chooseGem?T('chooseStat')+' · '+GEM_STAT_NAMES[GEM_STATS[view.choiceIndex]]:T('chooseGear');
  const note=[view.heldGold?R.wallet:'',view.duplicate&&T('duplicateAward'),Object.values(view.left).some(n=>n>0)&&T('pending'),view.pendingGems&&T('gemPending')].filter(Boolean).join(' ');
  showRewardPanel(this.hud,{scene:'vault',title:R.box,source:view.title,items,rolls:view.rolls,score:view.score??undefined,
   heading:choosing?R.preview:R.received,note:choosing?choice:note,
   actions:view.options.map(o=>({action:'choice:'+o.id,label:o.label}))});
 }
}
