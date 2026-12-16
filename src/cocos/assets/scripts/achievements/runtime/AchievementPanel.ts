import {UI_METRICS as M} from '../../shared/ui/UiMetrics';
import {Button,Color,Label,ScrollView,UITransform,Vec2,type Node} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {currentLocale} from '../../shared/i18n/Localization';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {PreparationControls} from '../../shared/ui/PreparationControls';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {HIGHLAND_BLUEPRINT_CACHES} from '../../data/chapters/chapter-02/HighlandBlueprints';
import {achievementProgress} from '../common/AchievementProgress';
import {ACHIEVEMENTS,type AchievementGrade,type AchievementId} from '../../data/achievements/AchievementCatalog';
import {achievementText as text} from '../locales/AchievementText';

const chest='ui/treasure-v2/chest-open';
const icons:Record<AchievementId,string>={
 FirstJourneyTask:'ui/quiet-bronze/prep-stat-plan-v5',
 FirstTreasureChest:chest,
 FiveTreasureChests:chest,
 FieldHunter:'ui/quiet-bronze/prep-stat-target-v5',
 GreyCaptainDefeated:'ui/quiet-bronze/prep-stat-weapon-v5',
 BridgeWardenDefeated:'ui/quiet-bronze/prep-crest-sword-v5',
 TreasureTrailCompleted:'ui/quiet-bronze/prep-stat-source-v5',
 HomewardBlueprintSet:'ui/quiet-bronze/prep-item-ring-v2',
};
export const ACHIEVEMENT_ICONS=Object.values(icons);

type AchievementFilter='all'|AchievementGrade;
type Achievement=typeof ACHIEVEMENTS[number];
const FILTERS:readonly AchievementFilter[]=['all','common','rare','epic','legendary'];
type GridView=`${AchievementFilter}:${'grid'|'split'}`;
interface ViewState {filter:AchievementFilter;selected?:AchievementId;offsets:Map<GridView,number>}
const views=new WeakMap<GameSession,ViewState>();

function drawCard(ui:RpgPanel,parent:Node,{id,target,grade}:Achievement,count:number,x:number,y:number,w:number,h:number,unit:number,english:boolean,selected:boolean,select:()=>void):void {
 const complete=count===target;
 const card=ui.hud.node('AchievementCard:'+id,parent,x,y,w,h);
 const radius=M.radius.card*ui.logicalPixel,ink=card.addComponent(CompactGraphics);
 ink.fillColor=selected?F.color('selection.surface'):complete?C.button:C.panel;
 ink.roundRect(-w/2,-h/2,w,h,radius);ink.fill();
 ink.strokeColor=selected?F.color('selection.edge'):new Color(C.line.r,C.line.g,C.line.b,complete?200:130);
 ink.lineWidth=.75*unit;ink.roundRect(-w/2,-h/2,w,h,radius);ink.stroke();
 const button=card.addComponent(Button);
 button.transition=Button.Transition.NONE;
 ButtonSurface.attach(card,{width:w,height:h,radius,overlay:true});
 card.on(Button.EventType.CLICK,select);

 const inset=M.space.section*unit,left=-w/2+inset,right=w/2-inset;
 const headY=h/2-(english?24:22)*unit;
 PreparationControls.icon(ui,card,icons[id],left+14*unit,headY,28*unit/ui.scale);
 const titleLeft=left+35*unit,gradeW=(english?55:26)*unit;
 const titleW=right-gradeW-6*unit-titleLeft;
 const title=ui.text(card,text(id),titleLeft+titleW/2,headY,titleW,(english?38:21)*unit,C.ink,15*unit);
 title.enableWrapText=english;
 const gradeLabel=ui.text(card,text(`grade.${grade}`),right-gradeW/2,headY,gradeW,18*unit,F.color(`quality.${grade}`),11*unit);
 gradeLabel.horizontalAlign=Label.HorizontalAlign.RIGHT;gradeLabel.enableWrapText=false;

 const goalTop=h/2-(english?45:37)*unit,goalH=goalTop+h/2-29*unit;
 const goal=ui.text(card,text(`${id}.goal`,{target}),0,goalTop-goalH/2,w-2*inset,goalH,F.color('text.preparation'),12*unit);
 goal.verticalAlign=Label.VerticalAlign.TOP;

 const progressY=-h/2+12*unit;
 if(target>1){
  const numberW=36*unit,barW=w-2*inset-numberW-8*unit,barH=4*unit;
  const track=ui.hud.node('CardProgress',card,left+barW/2,progressY,barW,barH).addComponent(CompactGraphics);
  track.fillColor=F.color('text.secondary',52);
  track.roundRect(-barW/2,-barH/2,barW,barH,1.5*unit);track.fill();
  const fillW=barW*count/target;
  if(fillW>0){
   track.fillColor=F.color(complete?'state.success':'state.ready');
   track.roundRect(-barW/2,-barH/2,fillW,barH,Math.min(1.5*unit,fillW/2));track.fill();
  }
  const label=ui.text(card,text('count',{count,target}),right-numberW/2,progressY,numberW,16*unit,F.color(complete?'state.success':'text.preparationAccent'),11*unit);
  label.horizontalAlign=Label.HorizontalAlign.RIGHT;label.enableWrapText=false;
  return;
 }
 const color=F.color(complete?'state.success':'text.secondary');
 ink.fillColor=color;ink.circle(left+2.4*unit,progressY,2.25*unit);ink.fill();
 const width=w-2*inset-10*unit;
 ui.text(card,text(complete?'unlocked':'locked'),left+10*unit+width/2,progressY,width,16*unit,color,11*unit);
}

function drawDetail(ui:RpgPanel,entry:Achievement,x:number,w:number,h:number,unit:number,english:boolean,collapse:()=>void):void {
 const {id,grade,target}=entry,pane=ui.surface(ui.panel,x,ui.bodyY,w,h);
 pane.name='AchievementDetail';
 const inset=12*unit,closeW=(english?62:48)*unit,titleW=w-2*inset-closeW-ui.gap;
 const titleX=-w/2+inset+titleW/2,headY=h/2-ui.hit/2;
 ui.tab(pane,text('detail.collapse'),w/2-inset-closeW/2,headY,closeW,'achievement-detail:collapse',false,0,collapse);
 const title=ui.text(pane,text(id),titleX,headY+5*unit,titleW,(english?38:23)*unit,C.ink,16*unit);
 title.node.name='AchievementDetailTitle';
 ui.text(pane,text(`grade.${grade}`),titleX,headY-(english?23:15)*unit,titleW,16*unit,F.color(`quality.${grade}`),11*unit);

 const headerH=(english?64:52)*unit,ruleY=h/2-headerH;
 const bodyW=w-2*inset,bodyH=h-headerH-8*unit;
 ui.rule(pane,ruleY,bodyW);
 const rounds=HIGHLAND_BLUEPRINT_CACHES.map(cache=>cache.round).join(english?', ':'、');
 const instructions=ui.text(pane,text(`${id}.how`,{target,rounds}),0,0,bodyW,16*unit,C.ink,13*unit);
 instructions.node.name='AchievementUnlockInstructions';
 instructions.overflow=Label.Overflow.RESIZE_HEIGHT;
 instructions.updateRenderData(true);
 const instructionHeight=instructions.node.getComponent(UITransform)!.height,bodyTop=29*unit;
 const content=ui.scroll(pane,0,ruleY-bodyH/2,bodyW,bodyH,bodyTop+instructionHeight+5*unit);
 ui.text(content,text('detail.how'),0,-14*unit,bodyW,20*unit,C.gold,13*unit);
 instructions.node.setParent(content);
 instructions.node.setPosition(0,-bodyTop-instructionHeight/2);
}

function drawFilters(ui:RpgPanel,filter:AchievementFilter,change:(filter:AchievementFilter)=>void,unit:number,english:boolean):void {
 const gap=ui.gap,gaps=(FILTERS.length-1)*gap,rightInset=17*unit;
 const available=ui.width-(english?157:130)*unit-rightInset;
 const width=Math.max((english?72:48)*unit,Math.min(80*unit,(available-gaps)/FILTERS.length));
 const span=FILTERS.length*width+gaps,visibleWidth=Math.min(span,available);
 const host=ui.hud.node('AchievementFilters',ui.panel,ui.width/2-rightInset-visibleWidth/2,ui.footerY,visibleWidth,ui.hit);
 let parent=host,firstX=(width-span)/2;
 if(span>visibleWidth+.01){
  const viewport=ui.hud.node('Viewport',host,0,0,visibleWidth,ui.hit);
  viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
  parent=ui.hud.node('AchievementFilterTabs',viewport,-visibleWidth/2,0,span,ui.hit);
  parent.getComponent(UITransform)!.setAnchorPoint(0,.5);
  const scroll=host.addComponent(ScrollView);
  scroll.content=parent;scroll.vertical=false;scroll.horizontal=true;scroll.cancelInnerEvents=true;
  const center=FILTERS.indexOf(filter)*(width+gap)+width/2;
  scroll.scrollToOffset(new Vec2(Math.max(0,Math.min(span-visibleWidth,center-visibleWidth/2)),0),0);
  firstX=width/2;
 }
 for(const [index,grade] of FILTERS.entries()){
  const active=grade===filter,labelText=text(grade==='all'?'filter.all':`grade.${grade}`);
  const button=ui.tab(parent,labelText,firstX+index*(width+gap),0,width,'achievement-filter:'+grade,false,0,()=>change(grade));
  if(active){
   const ink=button.addComponent(CompactGraphics);
   ink.fillColor=F.color('selection.surface');
   ink.strokeColor=F.color('selection.edge',178);ink.lineWidth=.7*unit;
   ink.roundRect(-width/2+3*unit,-13*unit,width-6*unit,26*unit,M.radius.compact*ui.logicalPixel);ink.fill();ink.stroke();
  }
  const label=button.getComponentInChildren(Label)!;
  label.color=F.color(grade==='all'?(active?'text.preparation':'text.secondary'):`quality.${grade}`);
  label.fontSize=Math.max(ui.minFont,(english?12:14)*unit);label.lineHeight=label.fontSize*1.3;
  label.enableWrapText=false;label.node.setSiblingIndex(button.children.length-1);
 }
}

export function showAchievements(hud:Hud,game:GameSession,revealSelected=false):void {
 let view=views.get(game);
 if(!view){view={filter:'all',offsets:new Map()};views.set(game,view);}
 const state=view,filter=state.filter,best=achievementProgress(game.state);
 const visible=ACHIEVEMENTS.filter(entry=>filter==='all'||entry.grade===filter);
 const ui=new RpgPanel(hud,game,'achievements','AchievementsPanel',true),unit=ui.hit/48;
 const english=currentLocale()==='en',gap=M.space.control*unit,contentWidth=ui.width-2*M.space.panel*unit,visibleHeight=ui.bodyHeight-M.space.section*unit;
 const minimumWidth=(english?223:168)*unit;
 const selected=visible.find(entry=>entry.id===state.selected);
 const detailMin=(english?194:178)*unit,detailGap=M.space.panel*unit;
 const split=!!selected&&contentWidth>=minimumWidth+detailGap+detailMin;
 const detailWidth=split?Math.min(Math.max(detailMin,contentWidth*.36),286*unit,contentWidth-minimumWidth-detailGap):contentWidth;
 const gridWidth=split?contentWidth-detailWidth-detailGap:contentWidth,gridX=split?-(detailWidth+detailGap)/2:0;
 const possibleColumns=Math.max(1,Math.floor((gridWidth+gap)/(minimumWidth+gap)));
 const columns=Math.min(possibleColumns,visible.length<=4?Math.max(1,Math.min(2,visible.length)):4);
 const rows=Math.ceil(visible.length/columns);
 const width=Math.min((gridWidth-(columns-1)*gap)/columns,244*unit);
 const height=Math.max((english?126:98)*unit,Math.min(114*unit,(visibleHeight-gap)/2));
 const contentHeight=Math.max(0,rows*(height+gap)-gap);
 const overflow=contentHeight>visibleHeight+.01;
 const collapse=()=>{state.selected=undefined;showAchievements(hud,game);};
 if(!selected||split){
  let parent=ui.panel,top=ui.bodyY+contentHeight/2,centerX=gridX;
  if(overflow){
   parent=ui.scroll(ui.panel,gridX,ui.bodyY,gridWidth,visibleHeight,contentHeight,split?detailGap/2:undefined);
   parent.name='AchievementCards';
   const scroll=parent.parent!.parent!.getComponent(ScrollView)!;
   const key:GridView=`${filter}:${split?'split':'grid'}`;
   let offset=(state.offsets.get(key)??0)*unit;
   if(revealSelected&&selected){
    const rowTop=Math.floor(visible.indexOf(selected)/columns)*(height+gap);
    offset=Math.min(rowTop,Math.max(offset,rowTop+height-visibleHeight));
   }
   offset=Math.min(contentHeight-visibleHeight,Math.max(0,offset));
   state.offsets.set(key,offset/unit);
   scroll.scrollToOffset(new Vec2(0,offset),0);
   scroll.node.on(ScrollView.EventType.SCROLLING,()=>state.offsets.set(key,scroll.getScrollOffset().y/unit));
   top=0;centerX=0;
  }
  for(const [index,entry] of visible.entries()){
   const row=Math.floor(index/columns),inRow=Math.min(columns,visible.length-row*columns);
   const x=centerX+(index%columns-(inRow-1)/2)*(width+gap),y=top-height/2-row*(height+gap);
   drawCard(ui,parent,entry,best[entry.id]??0,x,y,width,height,unit,english,entry===selected,()=>{
    if(state.selected===entry.id){collapse();return;}
    state.selected=entry.id;showAchievements(hud,game,true);
   });
  }
 }
 if(selected)drawDetail(ui,selected,split?(gridWidth+detailGap)/2:0,detailWidth,visibleHeight,unit,english,collapse);
 const unlocked=visible.filter(({id,target})=>best[id]===target).length;
 ui.footer(text('summary',{count:unlocked,total:visible.length}),[]);
 const flourish=ui.panel.getChildByName('FooterFlourish');
 if(flourish)flourish.active=false;
 drawFilters(ui,filter,grade=>{
  if(grade===state.filter)return;
  state.filter=grade;
  if(grade!=='all'&&selected?.grade!==grade)state.selected=undefined;
  showAchievements(hud,game,!!state.selected);
 },unit,english);
}
