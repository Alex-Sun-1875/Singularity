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
import type {BountyNotice} from '../common/MercenaryContracts';
import type {SpecialQuestNotice} from '../common/AdventureJournal';
import {journalUiText as T} from '../locales/AdventureJournalUiText';

export type QuestTrackerLine='area'|'objective'|'quest-route'|'quest-distance'|'quest-progress';
interface QuestTrackerLayout {left:number;top:number;width:number;scale:number;hit:number;expanded:boolean;portraitGap:number;portraitBottom:number}
const COLLAPSED_HEIGHT=35,EXPANDED_HEIGHT=56;

interface NoticeRow {button:Node;title:Label;status:Label;action:Label}

/** Main tracker and optional, independently actionable notices below it. */
export class QuestTracker {
 readonly root:Node;
 readonly textButton:Node;
 readonly navigationButton:Node;
 readonly actionLabel:Label;
 private readonly specialRow:NoticeRow;
 private readonly bountyRow:NoticeRow;
 private specialNotice?:SpecialQuestNotice;
 private bounty?:BountyNotice;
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
  hud.fixedHudText(this.lines['quest-distance']);
  this.actionLabel=this.buildActionLabel(this.navigationButton,'出发',0);
  this.specialRow=this.buildNotice('SpecialQuestNotice',()=>{
   const notice=this.specialNotice;if(notice)hud.actions.click(notice.artifact?'special-quest:'+notice.id:'special-quests');
  });
  this.specialRow.action.node.name='SpecialQuestAction';
  this.bountyRow=this.buildNotice('BountyNotice',()=>hud.actions.click('bounty-notice'));
  this.positionContent();this.setFeedback('state.idle');
 }

 get expanded(){return this.opened;}
 get noticeButton(){return this.specialRow.button;}
 get bountyButton(){return this.bountyRow.button;}
 private get height(){return (this.opened?EXPANDED_HEIGHT:COLLAPSED_HEIGHT)*this.layout.scale;}
 private get noticeGap(){return this.layout.portraitGap/2;}
 // Reserve the full stack once so a new notice never shifts a held joystick.
 get noticeBottom(){
  const {top,scale,hit}=this.layout,faceHeight=COLLAPSED_HEIGHT*scale;
  return top-2*(faceHeight+this.noticeGap)+this.noticeGap/2-Math.max(hit,faceHeight+this.noticeGap);
 }

 setExpanded(expanded:boolean):void {
  if(this.opened===expanded)return;
  this.opened=expanded;
  const {left,top,width}=this.layout,height=this.height;
  this.root.setPosition(left+width/2,top-height/2);
  this.root.getComponent(DoubleGoldFrame)!.resize(width,height);
  this.positionContent();
 }

 setNotices(notice?:SpecialQuestNotice,count=0,bounty?:BountyNotice):void {
  const changed=!!this.specialNotice!==!!notice||!!this.bounty!==!!bounty;
  this.specialNotice=notice;this.bounty=bounty;
  if(notice){
   const status=T(notice.artifact?'artifactShort':'secretShort')+(count>1?` +${count-1}`:'');
   this.fillNotice(this.specialRow,notice.title,status,T('specialView'),'text.normal',notice.artifact?'quality.artifact':'quality.epic','state.idle');
  }
  if(bounty){
   const role:FeedbackRole=bounty.ready&&bounty.travel==='idle'?'state.success':`state.${bounty.travel}`;
   this.fillNotice(this.bountyRow,bounty.title,bounty.status,bounty.action,role,role,role);
  }
  if(changed)this.positionContent();
 }

 private buildNotice(name:string,click:()=>void):NoticeRow {
  const {width,scale,hit}=this.layout,{actionX,actionWidth}=this.columns,height=COLLAPSED_HEIGHT*scale;
  const button=this.hud.node(name,this.hud.root,0,0,width,Math.max(height,hit));
  const face=this.hud.node(name+'Face',button,0,0,width,height);this.buildFrame(face,height);
  button.addComponent(Button).transition=Button.Transition.NONE;
  button.addComponent(BlockInputEvents);button.on(Button.EventType.CLICK,click);
  ButtonSurface.attach(button,{parent:face,after:face.getChildByName('SharedGoldFrame')!,x:actionX,width:actionWidth-12*scale,height:height-12*scale,radius:M.radius.compact*this.logicalPixel,overlay:true});
  const caption=()=>{
   const label=this.hud.text(button,'',0,0,1,11*scale,C.ink,18*scale);
   applyRpgFont(label);label.enableWrapText=false;label.overflow=Label.Overflow.CLAMP;label.lineHeight=label.fontSize*1.2;
   return label;
  };
  const title=caption(),status=caption(),action=this.buildActionLabel(button,'',actionX);
  status.horizontalAlign=Label.HorizontalAlign.RIGHT;
  button.active=false;
  return {button,title,status,action};
 }

 private fillNotice(row:NoticeRow,title:string,status:string,action:string,titleRole:FeedbackRole,statusRole:FeedbackRole,actionRole:FeedbackRole):void {
  const {textWidth,textX}=this.columns,scale=this.layout.scale;
  // Keep the starred guild name and daily count together on narrow phone layouts.
  const compact=row===this.bountyRow&&this.statusWidth(title+status,11)+4*scale>textWidth;
  const size=compact?10:11,gap=(compact?3:4)*scale;
  const statusWidth=Math.min(textWidth-gap,this.statusWidth(status,size)),titleWidth=textWidth-statusWidth-gap;
  const place=(label:Label,x:number,w:number,value:string,role:FeedbackRole)=>{
   label.fontSize=size*scale;label.lineHeight=label.fontSize*1.2;
   label.node.setPosition(x,0);label.node.getComponent(UITransform)!.setContentSize(w,18*scale);
   label.string=fitRpgLine(value,w,label.fontSize);F.tint(label,role);
  };
  place(row.title,textX-(textWidth-titleWidth)/2,titleWidth,title,titleRole);
  place(row.status,textX+(textWidth-statusWidth)/2,statusWidth,status,statusRole);
  row.action.string=action;F.tint(row.action,actionRole);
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
  const gap=this.noticeGap,pitch=height+gap;
  const special=this.noticeButton.active=!this.opened&&!!this.specialNotice;
  const bounty=this.bountyButton.active=!this.opened&&!!this.bounty;
  // Use the midpoint of each painted gap as a shared touch boundary. Only
  // the outside edges can grow into free space without stealing a neighbour's taps.
  const placeNotice=(button:Node,row:number,last:boolean)=>{
   const touchHeight=last?Math.max(hit,pitch):pitch;
   button.setPosition(this.layout.left+width/2,this.layout.top-height/2-row*pitch);
   const transform=button.getComponent(UITransform)!;
   transform.setContentSize(width,touchHeight);
   transform.setAnchorPoint(.5,1-pitch/(2*touchHeight));
  };
  if(special)placeNotice(this.noticeButton,1,!bounty);
  if(bounty)placeNotice(this.bountyButton,special?2:1,true);
  this.textButton.setPosition(textX,0);
  this.navigationButton.setPosition(actionX,0);
  const placeControl=(node:Node,w:number,h:number)=>{
   const transform=node.getComponent(UITransform)!;
   if(special||bounty){
    const available=this.layout.portraitBottom-8*scale-this.layout.top+height+gap/2;
    const touchHeight=Math.min(h,Math.max(height,available));
    transform.setContentSize(w,touchHeight);
    transform.setAnchorPoint(.5,pitch/(2*touchHeight));
   }else{
    transform.setContentSize(w,h);
    transform.setAnchorPoint(.5,Math.max(.5,1-height/(2*h)));
   }
  };
  placeControl(this.textButton,textWidth,Math.max(hit,height-12*scale));
  placeControl(this.navigationButton,hit,hit);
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
  this.hud.fixedHudText(label);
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
