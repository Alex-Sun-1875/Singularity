import {UI_METRICS as M} from '../../shared/ui/UiMetrics';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {BlockInputEvents,ButtonComponent as Button,Label,Node,UITransform} from 'cc';
import type {Hud} from '../../app/Hud';
import {DoubleGoldFrame} from '../../shared/ui/DoubleGoldFrame';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import type {FeedbackRole} from '../../shared/ui/FeedbackPalette';
import {applyRpgFont,fitRpgLine} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {UI_ANTIQUE_METAL} from '../../shared/ui/UiChrome';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {bindButtonFeedback,type ButtonFeedback} from '../../shared/ui/ButtonFeedback';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';
import type {SpecialQuestNotice} from '../common/AdventureJournal';
import {journalUiText as T} from '../locales/AdventureJournalUiText';

export type QuestTrackerLine='area'|'objective'|'quest-route'|'quest-distance'|'quest-progress';
interface QuestTrackerLayout {left:number;top:number;width:number;scale:number;hit:number;expanded:boolean;portraitGap:number;portraitBottom:number}
const COLLAPSED_HEIGHT=35,EXPANDED_HEIGHT=56;

/** Main quest disclosure and a shortcut to discovered special quests. */
export class QuestTracker {
 readonly root:Node;
 readonly textButton:Node;
 readonly navigationButton:Node;
 readonly noticeButton:Node;
 readonly actionLabel:Label;
 private readonly noticeLabel:Label;
 private readonly noticeStatus:Label;
 private specialNotice?:SpecialQuestNotice;
 private opened:boolean;
 private readonly lines:Record<QuestTrackerLine,Label>;
 private readonly values:Record<QuestTrackerLine,string>={area:'',objective:'','quest-route':'','quest-distance':'','quest-progress':''};
 private readonly columns:{actionWidth:number;actionX:number;textWidth:number;textX:number};
 private role:FeedbackRole|null=null;
 private readonly buttonFeedback:ButtonFeedback[]=[];
 private readonly logicalPixel:number;

 constructor(private readonly hud:Hud,private readonly layout:QuestTrackerLayout){
  this.logicalPixel=viewportMetrics.logicalPixel(hud.height);
  this.opened=layout.expanded;
  const {left,top,width,scale,hit}=layout,height=this.height;
  const actionWidth=Math.max(52*scale,hit+4*scale),actionX=width/2-actionWidth/2;
  const textLeft=-width/2+10*scale,textRight=actionX-hit/2-8*scale;
  this.columns={actionWidth,actionX,textWidth:textRight-textLeft,textX:(textLeft+textRight)/2};
  this.root=hud.node('QuestSummary',hud.root,left+width/2,top-height/2,width,height);
  this.buildFrame(this.root,height);
  this.root.addComponent(BlockInputEvents);
  this.textButton=this.flatAction('QuestToggle',()=>this.setExpanded(!this.opened));
  this.navigationButton=this.flatAction('journey-toggle-navigation',()=>hud.actions.click('journey-toggle-navigation'));
  const line=(key:QuestTrackerLine)=>{
   const label=hud.text(this.textButton,'',0,0,1,1,C.ink,1);label.node.name='Quest:'+key;
   applyRpgFont(label);label.enableWrapText=false;label.overflow=Label.Overflow.CLAMP;
   hud.labels.set(key,label);return label;
  };
  this.lines={area:line('area'),objective:line('objective'),'quest-route':line('quest-route'),'quest-distance':line('quest-distance'),'quest-progress':line('quest-progress')};
  // Digits, m/km and the blocked caption form a small, fixed-size alphabet.
  this.lines['quest-distance'].cacheMode=Label.CacheMode.CHAR;
  this.actionLabel=this.buildActionLabel(this.navigationButton,'出发',0);
  const noticeHeight=COLLAPSED_HEIGHT*scale,noticeHit=Math.max(noticeHeight,hit);
  this.noticeButton=hud.node('SpecialQuestNotice',hud.root,left+width/2,0,width,noticeHit);
  const face=hud.node('SpecialQuestNoticeFace',this.noticeButton,0,0,width,noticeHeight);
  this.buildFrame(face,noticeHeight);
  const button=this.noticeButton.addComponent(Button);button.transition=Button.Transition.NONE;
  this.noticeButton.addComponent(BlockInputEvents);
  this.noticeButton.on(Button.EventType.CLICK,()=>{
   const notice=this.specialNotice;if(notice)hud.actions.click(notice.artifact?'special-quest:'+notice.id:'special-quests');
  });
  ButtonSurface.attach(this.noticeButton,{parent:face,after:face.getChildByName('SharedGoldFrame')!,x:actionX,width:actionWidth-12*scale,height:noticeHeight-12*scale,radius:M.radius.compact*this.logicalPixel,overlay:true});
  this.noticeLabel=hud.text(this.noticeButton,'',0,0,1,11*scale,C.ink,18*scale);
  this.noticeStatus=hud.text(this.noticeButton,'',0,0,1,11*scale,C.ink,18*scale);
  for(const label of [this.noticeLabel,this.noticeStatus]){applyRpgFont(label);label.enableWrapText=false;label.overflow=Label.Overflow.CLAMP;label.lineHeight=label.fontSize*1.2;}
  this.noticeStatus.horizontalAlign=Label.HorizontalAlign.RIGHT;
  const noticeAction=this.buildActionLabel(this.noticeButton,T('specialView'),actionX);
  noticeAction.node.name='SpecialQuestAction';
  F.tint(this.noticeLabel,'text.normal');F.tint(noticeAction,'state.idle');
  this.noticeButton.active=false;
  this.positionContent();this.setFeedback('state.idle');
 }

 get expanded(){return this.opened;}
 get noticeBottom(){
  const {hitTop,hitHeight}=this.noticeBounds(EXPANDED_HEIGHT*this.layout.scale);
  return hitTop-hitHeight;
 }
 private get height(){return (this.opened?EXPANDED_HEIGHT:COLLAPSED_HEIGHT)*this.layout.scale;}
 private stackedTouchAnchor(trackerHeight:number,hitHeight:number){
  const {top,portraitBottom,scale}=this.layout,center=top-trackerHeight/2;
  const clearOfPortrait=1-(portraitBottom-8*scale-center)/hitHeight;
  return Math.max(Math.min(.5,trackerHeight/(2*hitHeight)),clearOfPortrait);
 }
 private noticeBounds(trackerHeight:number){
  const {top,scale,hit,portraitGap}=this.layout,faceHeight=COLLAPSED_HEIGHT*scale;
  const visibleTop=top-trackerHeight-portraitGap/2;
  const controlHeight=Math.max(hit,trackerHeight-12*scale);
  const controlBottom=top-trackerHeight/2-controlHeight*this.stackedTouchAnchor(trackerHeight,controlHeight);
  return {visibleTop,faceHeight,hitHeight:Math.max(hit,faceHeight),hitTop:Math.min(visibleTop,controlBottom-8*scale)};
 }

 setExpanded(expanded:boolean):void {
  if(this.opened===expanded)return;
  this.opened=expanded;
  const {left,top,width}=this.layout,height=this.height;
  this.root.setPosition(left+width/2,top-height/2);
  this.root.getComponent(DoubleGoldFrame)!.resize(width,height);
  this.positionContent();
 }

 setSpecialNotice(notice?:SpecialQuestNotice,count=0):void {
  this.specialNotice=notice;
  const visible=!!notice;
  if(this.noticeButton.active!==visible){this.noticeButton.active=visible;this.positionContent();}
  if(!notice)return;
  const {textWidth,textX}=this.columns,scale=this.layout.scale;
  const status=T(notice.artifact?'artifactShort':'secretShort')+(count>1?` +${count-1}`:'');
  const gap=4*scale,statusWidth=Math.min(textWidth-gap,this.statusWidth(status,11));
  const titleWidth=textWidth-statusWidth-gap;
  this.noticeLabel.node.setPosition(textX-(textWidth-titleWidth)/2,0);
  this.noticeLabel.node.getComponent(UITransform)!.setContentSize(titleWidth,18*scale);
  this.noticeLabel.string=fitRpgLine(notice.title,titleWidth,this.noticeLabel.fontSize);
  this.noticeStatus.node.setPosition(textX+(textWidth-statusWidth)/2,0);
  this.noticeStatus.node.getComponent(UITransform)!.setContentSize(statusWidth,18*scale);
  this.noticeStatus.string=fitRpgLine(status,statusWidth,this.noticeStatus.fontSize);
  F.tint(this.noticeStatus,notice.artifact?'quality.artifact':'state.ready');
 }

 setLine(key:QuestTrackerLine,value:string):void {
  value=value.replace(/\n/g,' · ');
  if(this.values[key]===value)return;
  this.values[key]=value;
  // Reserve a separate column so ellipsizing a long name never hides its goal.
  if(key==='quest-distance'||key==='quest-progress')this.positionContent();else this.fitLine(key);
 }

 setFeedback(role:FeedbackRole):void {
  if(this.role===role)return;this.role=role;
  const idle=role==='state.idle';
  F.tint(this.lines.area,idle?'map.task':role);
  F.tint(this.lines.objective,idle?'text.normal':role);
  for(const key of ['quest-route','quest-distance']as const)F.tint(this.lines[key],idle?'text.secondary':role);
  F.tint(this.lines['quest-progress'],idle?'text.normal':role);
  F.tint(this.actionLabel,role);
 }

 setNavigationInteractable(enabled:boolean):void {
  const button=this.navigationButton.getComponent(Button)!;if(button.interactable===enabled)return;
  button.interactable=enabled;this.buttonFeedback.find(feedback=>feedback.node===this.navigationButton)?.refresh();
 }

 private positionContent():void {
  const {width,scale,hit}=this.layout,{textWidth,textX,actionX}=this.columns,height=this.height;
  const {visibleTop,faceHeight,hitHeight,hitTop}=this.noticeBounds(height),noticeY=visibleTop-faceHeight/2;
  this.noticeButton.setPosition(this.layout.left+width/2,noticeY);
  this.noticeButton.getComponent(UITransform)!.setAnchorPoint(.5,1-(hitTop-noticeY)/hitHeight);
  this.textButton.setPosition(textX,0);
  this.textButton.getComponent(UITransform)!.setContentSize(textWidth,Math.max(hit,height-12*scale));
  this.navigationButton.setPosition(actionX,0);this.navigationButton.getComponent(UITransform)!.setContentSize(hit,hit);
  // With two nearby rows, keep their visual spacing independent of the touch bands.
  for(const node of [this.textButton,this.navigationButton]){
   const transform=node.getComponent(UITransform)!;
   const anchor=this.noticeButton.active?this.stackedTouchAnchor(height,transform.height):Math.max(.5,1-height/(2*transform.height));
   transform.setAnchorPoint(.5,anchor);
  }
  const progress=this.values['quest-progress'],statusKey=progress?'quest-progress':'quest-distance';
  const statusSize=progress?11:9.5,status=this.values[statusKey];
  const statusWidth=status?this.statusWidth(status,statusSize):0;
  const titleWidth=statusWidth&&(!this.opened||progress)?textWidth-statusWidth-4*scale:textWidth;
  const place=(key:QuestTrackerLine,x:number,y:number,w:number,size:number,h:number,active=true)=>{
   const label=this.lines[key];label.fontSize=size*scale;label.lineHeight=label.fontSize*1.2;
   label.node.setPosition(x,y*scale);label.node.getComponent(UITransform)!.setContentSize(w,h*scale);label.node.active=active;
   this.fitLine(key);
  };
  place('area',0,15.33,textWidth,9.5,13,this.opened);
  place('objective',-(textWidth-titleWidth)/2,0,titleWidth,this.opened?12.5:11,18);
  place('quest-route',0,-15.33,textWidth,9.5,13,this.opened);
  place('quest-distance',textWidth/2-statusWidth/2,0,statusWidth,9.5,14,!this.opened&&!progress&&!!statusWidth);
  place('quest-progress',textWidth/2-statusWidth/2,0,statusWidth,11,18,!!progress);
  for(const feedback of this.buttonFeedback)feedback.refresh();
 }

 private statusWidth(value:string,size:number):number {
  return (Array.from(value).reduce((width,c)=>width+(c.charCodeAt(0)<128?.56:1),0)*size+2)*this.layout.scale;
 }

 private buildFrame(node:Node,height:number):void {
  const {width,scale}=this.layout,dividerHeight=24*scale;
  UiSkin.hudCard(node,width,height,this.logicalPixel,'quest');
  const g=this.hud.node('QuestActionDivider',node,width/2-this.columns.actionWidth,0,1,dividerHeight).addComponent(CompactGraphics);
  g.strokeColor=UI_ANTIQUE_METAL.metal;g.lineWidth=.6*scale;
  g.moveTo(0,-dividerHeight/2);g.lineTo(0,dividerHeight/2);g.stroke();
 }

 private buildActionLabel(parent:Node,title:string,x:number):Label {
  const {scale}=this.layout,label=this.hud.text(parent,title,x,0,this.columns.actionWidth-12*scale,12*scale,C.ink,22*scale);
  applyRpgFont(label);label.horizontalAlign=Label.HorizontalAlign.CENTER;
  label.enableWrapText=false;label.overflow=Label.Overflow.CLAMP;label.cacheMode=Label.CacheMode.CHAR;
  return label;
 }

 private fitLine(key:QuestTrackerLine):void {
  const label=this.lines[key];
  label.string=fitRpgLine(this.values[key],label.node.getComponent(UITransform)!.width,label.fontSize);
 }

 private flatAction(name:string,click:()=>void):Node {
  const {scale}=this.layout,n=this.hud.node(name,this.root),button=n.addComponent(Button);
  button.transition=Button.Transition.NONE;n.addComponent(BlockInputEvents);n.on(Button.EventType.CLICK,click);
  const face=this.hud.node('QuestPressedFace',this.root,0,0,1,1).addComponent(CompactGraphics);
  face.node.active=false;
  let painted:{pressed:boolean;width:number;height:number}|undefined;
  const feedback=bindButtonFeedback(n,button,state=>{
   if(!face.isValid)return;
   if(state==='idle'){face.node.active=false;return;}
   // Keep the wash above the baked liner and below the captions after resizing.
   const border=this.root.getChildByName('SharedGoldFrame');if(border)face.node.setSiblingIndex(border.getSiblingIndex()+1);
   const {width,height}=n.getComponent(UITransform)!,column=Math.max(52*scale,this.layout.hit+4*scale),w=name==='journey-toggle-navigation'?Math.min(width,column-12*scale):width,h=Math.min(height,this.height-12*scale);
   face.node.setPosition(n.position.x,n.position.y);
   face.node.active=true;
   const pressed=state==='pressed';
   if(painted?.pressed===pressed&&painted.width===w&&painted.height===h)return;
   painted={pressed,width:w,height:h};
   face.node.getComponent(UITransform)!.setContentSize(w,h);
   face.clear();face.fillColor=F.color(pressed?'control.pressed':'control.hover',pressed?100:40);face.roundRect(-w/2,-h/2,w,h,M.radius.compact*this.logicalPixel);face.fill();
  });this.buttonFeedback.push(feedback);return n;
 }
}
