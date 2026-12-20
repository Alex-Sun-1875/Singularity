import {viewportMetrics} from '../../platform/ViewportMetrics';
import {CompactMask as Mask} from './CompactMask';
import {CompactGraphics} from './CompactGraphics';
import {_decorator,EventTouch,BlockInputEvents,ButtonComponent as Button,Color,Graphics,Label,Node,ScrollView,ScrollBar,Sprite,SpriteFrame,Texture2D,Vec2,builtinResMgr,sys,UITransform} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {Hud} from '../../app/Hud';
import {UiSkin} from './UiSkin';
import {UI_COLORS as C} from './UiTheme';
import {FeedbackView as F} from './FeedbackView';
import {applyRpgFont} from './RpgFont';
import {UiChrome,UI_PANEL_HEADER as H} from './UiChrome';
import {GoldPanelHeader} from './GoldPanelHeader';
import {PreparationSkin as P} from './PreparationSkin';
import {DoubleGoldFrame} from './DoubleGoldFrame';
import {backpackTabNotices} from '../../treasure/common/BackpackChests';
import {PREPARATION_DESIGN as D,servicePanelSize} from './PreparationTheme';
import {ButtonSurface} from './ButtonSurface';
export type RpgTab='character'|'appearance'|'equipment'|'packSupplies'|'packMaterials'|'packChests'|'packMaps'|'catalog'|'profession'|'allocation'|'skills'|'forge'|'gems'|'achievements';
type NavigationTab=[RpgTab,string,string];
const TABS:NavigationTab[]=[['character','人物','attributes'],['profession','职业','profession'],['allocation','加点','allocation:attributes'],['skills','技能','checks'],['achievements','成就','achievements'],['appearance','外观','appearance']];
const BAG_TABS:NavigationTab[]=[['equipment','装备','inventory'],['packSupplies','补给','inventory-supplies'],['packMaterials','材料','inventory-materials'],['packChests','宝箱','inventory-chests'],['packMaps','藏宝图','inventory-maps']];
export interface RpgFooterAction {label:string;action:string;enabled?:boolean;primary?:boolean;run?:()=>void;back?:boolean}
let scrollbarFrame:SpriteFrame|undefined;
const currentTouch=new Vec2(),initialTouch=new Vec2();
/** Cocos cancels a child button after seven design units, even on a fitted list.
 * Ignore finger jitter in screen pixels before native scrolling takes over. */
@_decorator.ccclass('PanelScrollView')
class PanelScrollView extends ScrollView {
 tapSlop=0;
 protected _onTouchMoved(event:EventTouch,captureListeners?:Node[]){
  const touch=event.touch;
  if(this.tapSlop&&!this._touchMoved&&touch&&Vec2.distance(touch.getUILocation(currentTouch),touch.getUIStartLocation(initialTouch))<=this.tapSlop)return;
  super._onTouchMoved(event,captureListeners);
 }
 static attach(host:Node,hud:Hud){
  const scroll=host.addComponent(PanelScrollView);
  if(sys.isMobile)scroll.tapSlop=D.interaction.tapSlopLogical*viewportMetrics.logicalPixel(hud.height);
  return scroll;
 }
}
export class RpgPanel {
 private readonly header:GoldPanelHeader;
 readonly headerY:number;readonly referenceLayout:boolean;readonly wornSocketRise:number;readonly logicalPixel:number;
 readonly panel:Node;readonly width:number;readonly height:number;readonly hit:number;readonly gap:number;readonly font:number;readonly minFont:number;readonly margin:number;readonly bodyTop:number;readonly bodyBottom:number;readonly footerY:number;readonly scale:number;readonly mobile=sys.isMobile;
 constructor(readonly hud:Hud,readonly game:GameSession,active:RpgTab,name:string,readonly expanded=false,title?:string,hasFooter=true,dismissOnBackdrop=true,returnAction?:string){
  hud.clearModal();const backdrop=hud.node('RpgBackdrop',hud.modal,0,0,hud.width,hud.height);backdrop.addComponent(BlockInputEvents);const dark=backdrop.addComponent(CompactGraphics);dark.fillColor=new Color(C.background.r,C.background.g,C.background.b,D.shell.backdropAlpha);dark.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);dark.fill();
  if(dismissOnBackdrop){const dismiss=backdrop.addComponent(Button);dismiss.transition=Button.Transition.NONE;backdrop.on(Button.EventType.CLICK,()=>hud.actions.click('close'));}
  const safe=sys.getSafeAreaRect(false),left=-hud.width/2+safe.x,right=left+safe.width,bottom=-hud.height/2+safe.y,top=bottom+safe.height;
  const screenUnit=viewportMetrics.logicalPixel(hud.height);
  this.logicalPixel=screenUnit;
  const sheet=active!=='forge'&&active!=='gems';
  const compact=sheet&&safe.width>safe.height&&(this.mobile||safe.width<D.shell.referenceMinWidthLogical*screenUnit);
  const edge=D.compactSheet.edgeLogical*screenUnit;
  if(compact){
   this.height=safe.height-2*edge;
   this.width=Math.min(safe.width-2*edge,this.height*D.compactSheet.maxAspect);
  }else{
   const frame=servicePanelSize(safe,screenUnit);
   this.width=frame.width;this.height=frame.height;
  }
  this.scale=this.width/D.canvas.width;
  this.referenceLayout=!this.mobile&&this.width>=D.shell.referenceMinWidthLogical*screenUnit;
  // At larger sizes chrome, targets and card details grow with the artwork.
  const ratio=Math.max(screenUnit,this.width/D.shell.referenceMinWidthLogical);
  this.hit=D.interaction.hitLogical*ratio;this.gap=D.interaction.gapLogical*ratio;this.minFont=D.typography.minimumLogical*ratio;this.font=Math.max(D.typography.body*this.scale,this.minFont);this.margin=D.shell.margin*this.scale;
  const centerX=compact?Math.max(left+edge+this.width/2,Math.min(0,right-edge-this.width/2)):(left+right)/2;
  const shell=hud.node('RpgDialog',hud.modal,centerX,(top+bottom)/2,this.width,this.height);shell.addComponent(BlockInputEvents);
  const skinScale=D.frame.pixelScaleLogical*ratio;UiSkin.panel(shell,this.width,this.height,C.background,'panel',false,skinScale);
  this.panel=hud.node(name,shell,0,0,this.width,this.height);this.panel.addComponent(BlockInputEvents);
  const mask=this.panel.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;const clip=mask.subComp as Graphics,inset=D.frame.clipInsetSource*skinScale;
  clip.clear();clip.roundRect(-this.width/2+inset,-this.height/2+inset,this.width-2*inset,this.height-2*inset,D.frame.clipRadiusSource*skinScale);clip.fill();
  shell.getComponent(DoubleGoldFrame)!.bringBorderToFront();
  if(this.expanded){const material=hud.node('PreparationMaterial',this.panel,0,0,this.width,this.height),g=material.addComponent(CompactGraphics);g.fillColor=C.background;g.rect(-this.width/2,-this.height/2,this.width,this.height);g.fill();P.art(this,material,'surface',0,0,D.canvas.width,this.height/this.scale);}
  // Small native scrolls stay inside the metal band and clear the existing controls.
  if(!this.expanded){const engraving=hud.node('RpgDialogInnerEngraving',shell,0,0,this.width-4*ratio,this.height-4*ratio),unit=.4*ratio;engraving.setScale(unit,unit,1);UiChrome.frame(engraving,(this.width-4*ratio)/unit,(this.height-4*ratio)/unit);}
  const headerHeight=(sheet?D.navigationHeader.height:H.height)*ratio;
  const headerY=this.height/2-(sheet?D.navigationHeader.hitCenter:H.height/2)*ratio,headerBottom=this.height/2-headerHeight;
  // Slim visible chrome; independent 48px targets still clear the first body row.
  const faceY=this.height/2-headerHeight/2;
  if(this.expanded)P.art(this,this.panel,'header',0,faceY,D.canvas.width,headerHeight/this.scale);
  // The armour rail on the two equipment overviews uses four logical pixels
  // of header clearance. Move only the tab hit boxes; their artwork stays put.
  this.wornSocketRise=!this.referenceLayout&&!title&&(active==='character'||active==='equipment')?D.compactSheet.additionalBootLiftLogical*screenUnit:0;
  this.headerY=headerY;
  // Keep header content clear of the host menu even when the dismiss control moved left.
  const rightLimit=GoldPanelHeader.contentRight(hud,shell.position,headerY,this.hit,this.gap);
  this.navigation(active,headerY+this.wornSocketRise,faceY,ratio,rightLimit,title);
  this.header=GoldPanelHeader.attach(this.panel,{width:this.width,unit:ratio,hit:this.hit,centerY:headerY,glyphOffsetY:faceY-headerY,viewport:hud,action:returnAction??'close',dismissSide:returnAction?'left':'auto'},()=>hud.actions.click(returnAction??'close'));
  this.footerY=-this.height/2+this.gap+this.hit/2;this.bodyTop=Math.min(headerBottom,headerY-this.hit/2)-this.gap;this.bodyBottom=hasFooter?this.footerY+this.hit/2+this.gap:-this.height/2+this.gap;
  this.divider(this.panel,headerBottom);if(hasFooter)this.divider(this.panel,this.bodyBottom-this.gap/2);
 }
 private navigation(active:RpgTab,hitY:number,y:number,ratio:number,rightLimit:number,title?:string):void {
  const {header,typography,colorRoles}=D,u=this.scale;
  const bag=BAG_TABS.some(([id])=>id===active),workshop=active==='forge'||active==='gems';
  const tabs=bag?this.hud.trainingRange?BAG_TABS.slice(0,3):BAG_TABS:this.hud.trainingRange?TABS.filter(([id])=>id!=='achievements'):TABS;
  if(workshop||active==='catalog'){
   const edge=this.hit+this.gap+H.inset*ratio,left=-this.width/2+edge,right=Math.min(this.width/2-edge,rightLimit);
   const goldW=Math.min(125*u,(right-left)*.28),textW=Math.max(1,workshop?this.x(260)-left:right-left-goldW-this.gap);
   const caption=this.text(this.panel,title??(active==='forge'?'洛恩的锻炉':'宝石工坊'),left+textW/2,y,textW,30*u,C.gold,21*u);
   caption.node.name='StandalonePanelTitle';caption.enableWrapText=false;caption.overflow=Label.Overflow.SHRINK;caption.horizontalAlign=Label.HorizontalAlign.LEFT;
   if(active==='catalog')return;
   const coin=UiSkin.asset(this.panel,D.artwork.coin,header.coinSize*u,header.coinSize*u,false);
   coin.node.name='RpgHeaderCoin';coin.node.setPosition(right-goldW+header.coinSize*u/2,y);
   const balanceW=goldW-header.coinSize*u-6*u;
   const balance=this.text(this.panel,String(this.game.state.player.gold).replace(/\B(?=(\d{3})+(?!\d))/g,','),right-balanceW/2,y,balanceW,26*u,C.gold,header.goldFont*u);
   balance.node.name='RpgHeaderGold';balance.enableWrapText=false;balance.overflow=Label.Overflow.SHRINK;
   return;
  }
  const gap=Math.max(header.tabMinimumGap*u,this.gap),count=tabs.length,minWidth=count*this.hit+(count-1)*gap;
  const dismissEdge=H.inset*ratio+this.hit,closeInset=dismissEdge+this.gap;
  const decorationGap=header.decorationGapLogical*ratio,rightDismissEdge=Math.min(this.width/2-dismissEdge,rightLimit);
  const logoWidth=this.expanded?header.logoWidth:header.compactLogoWidth,halfLogo=logoWidth*u/2;
  const logoX=Math.max(this.x(header.logoX),-this.width/2+closeInset+halfLogo);
  const logoSeparatorX=Math.max(this.x(header.leftSeparatorX),logoX+halfLogo+this.gap/2);
  const balanceOffset=(header.goldX-header.coinX)*u,halfBalance=header.goldWidth*u/2;
  const coinX=Math.min(this.x(header.coinX),rightDismissEdge-decorationGap-balanceOffset-halfBalance);
  const balanceX=coinX+balanceOffset;
  const preferred=(this.expanded?header.tabWidth:68)*u;
  // Reserve the same space on both sides of the panel midpoint, even when one
  // sheet has fewer tabs or omits the coin counter.
  const coinLeft=coinX-header.coinSize*u/2;
  const trailingGap=Math.max(gap,Math.min(header.trailingGapLogical*ratio,coinLeft-minWidth/2));
  let halfLane=Math.min(-logoSeparatorX-gap/2,coinLeft-trailingGap);
  if(2*halfLane>=minWidth){
   if(this.expanded){
    if(bag){
     const caption=title??'背包',iconW=title?0:22*u,left=logoX-halfLogo,w=logoWidth*u-iconW;
     if(iconW)UiSkin.sprite(this.panel,'ui/icons/inventory',17*u,17*u,C.gold).node.setPosition(left+8.5*u,y);
     const label=this.text(this.panel,caption,left+iconW+w/2,y,w,27*u,C.gold,typography.navigation*u);
     label.node.name='StandalonePanelTitle';label.horizontalAlign=Label.HorizontalAlign.LEFT;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
    }else P.art(this,this.panel,'logo',logoX,y,header.logoWidth,header.logoHeight).node.name='RpgHeaderLogo';
    P.separator(this,this.panel,logoSeparatorX,y,header.separatorHeight);
    const separatorX=Math.max(this.x(header.rightSeparatorX),balanceX+halfBalance+decorationGap/2);
    P.separator(this,this.panel,Math.min(separatorX,rightDismissEdge-decorationGap/2),y,header.separatorHeight);
   }else UiSkin.asset(this.panel,'rpg-logo-v2',logoWidth*u,header.compactLogoHeight*u,false).node.setPosition(logoX,y);
   const coin=UiSkin.asset(this.panel,D.artwork.coin,header.coinSize*u,header.coinSize*u,false);
   coin.node.setPosition(coinX,y);coin.node.name='RpgHeaderCoin';
   const gold=this.text(this.panel,String(this.game.state.player.gold).replace(/\B(?=(\d{3})+(?!\d))/g,','),balanceX,y,header.goldWidth*u,26*u,C.gold,header.goldFont*u);
   gold.node.name='RpgHeaderGold';
   gold.enableWrapText=false;gold.overflow=Label.Overflow.SHRINK;
  }else{
   halfLane=Math.max(1,Math.min(this.width/2-closeInset,rightLimit));
  }
  const available=2*halfLane,w=Math.max(this.hit,Math.min(preferred,(available-(count-1)*gap)/count));
  const span=tabs.length*(w+gap)-gap;
  let parent=this.panel,firstX=(w-span)/2,tabY=hitY;
  if(span>available+.01){
   const strip=this.hud.node('RpgTabScroll',this.panel,0,hitY,available,this.hit);
   const viewport=this.hud.node('Viewport',strip,0,0,available,this.hit);
   viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
   const content=this.hud.node('RpgTabs',viewport,-available/2,0,span,this.hit);
   content.getComponent(UITransform)!.setAnchorPoint(0,.5);
   const scroll=PanelScrollView.attach(strip,this.hud);scroll.content=content;scroll.vertical=false;scroll.horizontal=true;scroll.cancelInnerEvents=true;
   const index=tabs.findIndex(tab=>tab[0]===active);
   scroll.scrollToOffset(new Vec2(Math.min(span-available,Math.max(0,(index+.5)*(w+gap)-available/2)),0),0);
   parent=content;firstX=w/2;tabY=0;
  }
  const badges=bag&&!this.hud.trainingRange?backpackTabNotices(this.game.state):undefined;
  tabs.forEach(([id,title,action],index)=>{
   const button=this.tab(parent,title,firstX+index*(w+gap),tabY,w,action,false,y-hitY);
   const label=button.getComponentInChildren(Label)!;
   label.fontSize=Math.max(this.minFont,(this.expanded?typography.navigation:16)*u*this.textScale);
   label.lineHeight=label.fontSize*typography.lineHeight;
   label.color=id===active?F.color(this.expanded?colorRoles.selected:'state.running'):this.expanded?F.color(colorRoles.ink):C.ink;
   if(this.referenceLayout)button.getComponent(UITransform)!.height=header.referenceHitHeight*u;
   if((id==='packChests'||id==='packMaps')&&badges?.[id])
    this.hud.chestNotice(button,Math.min(w/2-3*ratio,title.length*label.fontSize/2+7*ratio),y-hitY+8*ratio,ratio);
   if(id!==active)return;
   const underlineY=y-hitY-(this.referenceLayout?header.underlineOffset*u:12*ratio);
   const ruleWidth=Math.min(header.underlineWidth,(w+gap/2)/u);
   if(this.expanded)P.art(this,button,'active',0,underlineY,ruleWidth,header.underlineHeight);
   else UiSkin.asset(button,'rpg-active-rule-v4',ruleWidth*u,7.8*u,false).node.setPosition(0,underlineY);
  });
 }
 get footerButtonWidth(){return D.footer.buttonWidth*this.actionScale;}
 private get actionScale(){return Math.max(this.scale,this.logicalPixel);}
 get textScale(){return this.expanded?1:.92;}
 x(value:number){return -this.width/2+value*this.scale;}
 y(value:number){return this.height/2-value*this.scale;}
 get bodyHeight(){return this.bodyTop-this.bodyBottom;}
 get bodyY(){return (this.bodyTop+this.bodyBottom)/2;}
 /** Fit whole rows into a list at rest, retaining the touch gap when scrolled. */
 listRowHeight(viewHeight:number,count:number,minimum=this.hit):number {
  const min=Math.max(this.hit,minimum),visible=Math.max(1,Math.floor((viewHeight+this.gap)/(min+this.gap)));
  return count>=visible?Math.max(min,(viewHeight+this.gap)/visible-this.gap):min;
 }
 get contentTop(){return (this.height/2-this.bodyTop)/this.scale;}
 get contentBottom(){return (this.height/2-this.bodyBottom)/this.scale;}
 /** Keep approved body coordinates below the current shared Header and above the footer. */
 referenceY(value:number){return this.contentTop+(value-D.shell.contentTop)*(this.contentBottom-this.contentTop)/(D.shell.contentBottom-D.shell.contentTop);}
 column(left:number,w:number,name:string,bottom=this.bodyBottom){const n=this.surface(this.panel,this.x(left+w/2),(this.bodyTop+bottom)/2,w*this.scale,this.bodyTop-bottom,C.background);n.name=name;return n;}
 text(parent:Node,value:string,x:number,y:number,w:number,h=38,color=C.ink,size=this.font){const actual=Math.max(size*this.textScale,this.minFont),tone=this.expanded&&color===C.ink?F.color(D.colorRoles.ink):this.expanded&&color===C.gold?F.color(D.colorRoles.accent):color,label=this.hud.text(parent,value,x,y,w,actual,tone,Math.max(h,actual*D.typography.lineHeight));applyRpgFont(label);label.lineHeight=actual*D.typography.lineHeight;label.enableWrapText=true;label.overflow=Label.Overflow.CLAMP;return label;}
 surface(parent:Node,x:number,y:number,w:number,h:number,fill=C.panel){const n=this.hud.node('RpgSurface',parent,x,y,w,h),g=n.addComponent(CompactGraphics);g.fillColor=this.expanded?C.background:fill;g.rect(-w/2,-h/2,w,h);g.fill();if(this.expanded){P.art(this,n,'surface',0,0,w/this.scale,h/this.scale);g.strokeColor=C.line;g.lineWidth=.45*this.scale;g.moveTo(-w/2,-h/2);g.lineTo(-w/2,h/2);g.stroke();}else{UiSkin.asset(n,'rpg-material-v3',w,h,false).color=new Color(255,255,255,235);UiSkin.asset(n,'rpg-inner-frame-v3',w,h,false);}return n;}
 divider(parent:Node,y:number){P.art(this,parent,'shell-rule',0,y,D.canvas.width,D.decoration.ruleHeight);}
 drape(parent:Node,w:number,h:number){if(this.expanded){P.art(this,parent,'smoke',w/2-D.decoration.smokeWidth/2*this.scale,h/2-D.decoration.smokeHeight/2*this.scale,D.decoration.smokeWidth,D.decoration.smokeHeight);return;}const s=UiSkin.asset(parent,'rpg-drape-v3',44*this.scale,h,false);s.node.setPosition(w/2-22*this.scale,0);}
 tab(parent:Node,title:string,x:number,y:number,w:number,action:string,selected=false,offset=0,run?:()=>void,plate=false,tone:'gold'|'quiet'='gold'){const n=this.hud.node(action,parent,x,y,w,this.hit),b=n.addComponent(Button);b.transition=Button.Transition.NONE;let artwork:Node|undefined;if(plate){const s=UiSkin.asset(n,selected?tone==='quiet'?'rpg-tab-selected-v3':'rpg-button-gold-v3':'rpg-button-dark-v3',w,26*this.scale,true);s.node.setPosition(0,offset);artwork=s.node;}this.feedback(n,w-4*this.scale,22*this.scale,offset,artwork);const l=this.text(n,title,0,offset,w-12,28*this.scale,plate&&selected&&tone!=='quiet'?C.dark:C.ink,15*this.scale);l.horizontalAlign=Label.HorizontalAlign.CENTER;n.on(Button.EventType.CLICK,()=>run?run():this.hud.actions.click(action));return n;}
 feedback(node:Node,width:number,height:number,y=0,after?:Node,pressedFill?:Color){return ButtonSurface.attach(node,{pressedFill,width:Math.max(1,width-4*this.scale),height:Math.max(1,height-4*this.scale),y,radius:3*this.scale,overlay:true,after});}
 button(parent:Node,title:string,x:number,y:number,w:number,action:string,enabled=true,selected=false,h=this.hit,run?:()=>void,style?:'primary'|'footer'|'catalog'|'step'|'attribute'){
  const n=this.hud.node(action,parent,x,y,w,h),b=n.addComponent(Button);b.transition=Button.Transition.NONE;b.interactable=enabled;const vh=style==='step'?24*this.scale:style==='primary'||style==='footer'?Math.min(h,D.footer.buttonHeight*this.actionScale):h,vw=style==='step'?26*this.scale:w;
  if(style==='attribute'){const skin=UiSkin.asset(n,'rpg-attribute-plus-v4',25.6*this.scale,24.7*this.scale,false);if(!enabled)skin.color=F.color('text.disabled',220);}else if(style!=='catalog'){const skin=this.expanded?P.art(this,n,style==='primary'&&enabled?'button-gold':'button-dark',0,0,vw/this.scale,vh/this.scale,true):UiSkin.asset(n,style==='primary'&&enabled?'rpg-button-gold-v3':'rpg-button-dark-v3',vw,vh,true);if(!enabled)skin.color=new Color(255,255,255,185);}
  if(selected&&style!=='primary'){const sw=Math.max(1,vw-4*this.scale),sh=Math.max(1,vh-4*this.scale);if(this.expanded)P.art(this,n,'card-selected',0,0,sw/this.scale,sh/this.scale,true);else UiSkin.asset(n,'rpg-selection-frame-v3',sw,sh,true);}
  if(style==='attribute')this.feedback(n,25.6*this.scale,24.7*this.scale,0,n.children[0]);
  else if(style!=='catalog')this.feedback(n,vw,vh,0,n.children[0]);
  else this.feedback(n,vw,Math.min(h,32*this.scale));
  const l=this.text(n,style==='attribute'?'':title,0,0,vw-8,vh-4,enabled?(style==='primary'?C.dark:C.ink):F.color('text.disabled'),style==='step'?21*this.scale:style==='primary'||style==='footer'?D.typography.footer*this.actionScale:15*this.scale);l.horizontalAlign=Label.HorizontalAlign.CENTER;
  if(style==='footer'||style==='primary'){l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;}
  n.on(Button.EventType.CLICK,()=>{if(enabled){if(run)run();else this.hud.actions.click(action);}});return n;
 }
 rule(parent:Node,y:number,w:number){const g=this.hud.node('RpgRule',parent,0,y,w,2).addComponent(CompactGraphics);g.strokeColor=C.line;g.lineWidth=.65*this.scale;g.moveTo(-w/2,0);g.lineTo(-3*this.scale,0);g.moveTo(3*this.scale,0);g.lineTo(w/2,0);g.stroke();g.strokeColor=C.gold;const r=1.6*this.scale;g.moveTo(0,r);g.lineTo(r,0);g.lineTo(0,-r);g.lineTo(-r,0);g.close();g.stroke();}
 scroll(parent:Node,x:number,y:number,w:number,h:number,contentHeight:number,scrollbarOffset?:number){return RpgPanel.scroll(this.hud,parent,x,y,w,h,contentHeight,this.scale,scrollbarOffset);}
 static scroll(hud:Hud,parent:Node,x:number,y:number,w:number,h:number,contentHeight:number,scale:number,scrollbarOffset=3.5*scale){
  const host=hud.node('RpgScroll',parent,x,y,w,h),viewport=hud.node('Viewport',host,0,0,w,h);viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
  const content=hud.node('Content',viewport,0,h/2,w,Math.max(h,contentHeight));content.getComponent(UITransform)!.setAnchorPoint(.5,1);
  const overflow=contentHeight>h+scale,scroll=PanelScrollView.attach(host,hud);scroll.content=content;scroll.horizontal=false;scroll.vertical=overflow;scroll.cancelInnerEvents=true;
  if(overflow){
   // Outside the clipped content: the last inventory column keeps its full hit area.
   const track=hud.node('RpgScrollbar',host,w/2+scrollbarOffset,0,2*scale,h),g=track.addComponent(CompactGraphics);g.fillColor=new Color(C.line.r,C.line.g,C.line.b,100);g.roundRect(-scale,-h/2,2*scale,h,scale);g.fill();
   if(!scrollbarFrame){scrollbarFrame=new SpriteFrame();scrollbarFrame.packable=false;scrollbarFrame.texture=builtinResMgr.get<Texture2D>('white-texture');}
   const handle=hud.node('ScrollHandle',track,0,0,2*scale,24*scale).addComponent(Sprite);handle.spriteFrame=scrollbarFrame;handle.sizeMode=Sprite.SizeMode.CUSTOM;handle.color=C.gold;
   const bar=track.addComponent(ScrollBar);bar.handle=handle;bar.direction=1;bar.enableAutoHide=false;scroll.verticalScrollBar=bar;
  }
  return content;
 }
 progress(parent:Node,x:number,y:number,w:number,h:number,value:number,max:number,health=false){const host=this.hud.node('RpgProgress',parent,x,y,w,h),g=host.addComponent(CompactGraphics);g.fillColor=C.dark;g.strokeColor=C.gold;g.lineWidth=.6*this.scale;g.roundRect(-w/2,-h/2,w,h,2*this.scale);g.fill();g.stroke();if(health){const s=UiSkin.asset(host,'bar-health-fill',w-2*this.scale,h-2*this.scale,false);F.bar(s,value,max,'health.player');}else{g.fillColor=C.gold;g.roundRect(-w/2+this.scale,-h/2+this.scale,Math.max(.1,(w-2*this.scale)*Math.min(1,value/Math.max(1,max))),h-2*this.scale,this.scale);g.fill();}return host;}
 footer(status:string,buttons:RpgFooterAction[],statusAction?:string,layout?:{center?:{left:number;right:number};statusOffset?:number}){
  const clearance=layout?.center,offset=layout?.statusOffset??0;
  const back=buttons.find(b=>b.back)??buttons.find(b=>b.action==='close');
  if(back)this.header.setAction(back.action,back.run??(()=>this.hud.actions.click(back.action)),back.enabled!==false);
  buttons=buttons.filter(b=>!b.back&&b.action!=='close');
  const right=this.width/2-(this.expanded?D.footer.rightInset:14)*this.scale;
  const available=clearance?right-clearance.right:this.width*.76;
  const gapTotal=Math.max(0,buttons.length-1)*this.gap;
  const buttonW=Math.min(this.footerButtonWidth,(available-gapTotal)/Math.max(1,buttons.length));
  let x=right-buttons.length*buttonW-gapTotal;
  const visualOffset=0,fire=UiSkin.asset(this.panel,D.artwork.campfire,(this.expanded?D.footer.fire.width:38)*this.scale,(this.expanded?D.footer.fire.height:34)*this.scale,false);fire.node.setPosition(this.x(this.expanded?D.footer.fire.x:40)+offset,this.footerY+visualOffset);
  const statusX=(this.expanded?D.footer.statusX:62)+offset/this.scale,sw=clearance?clearance.left-this.x(statusX):Math.max(90*this.scale,x-this.x(statusX)-10*this.scale),statusHost=this.hud.node(statusAction??'FooterStatus',this.panel,this.x(statusX)+sw/2,this.footerY,sw,this.hit);
  const units=Array.from(status).reduce((n,c)=>n+(/\s/.test(c)?.3:c==='·'||c==='，'?.35:c.charCodeAt(0)<128?.54:1),0),statusFont=Math.max(D.footer.statusMinFont,Math.min(D.footer.statusMaxFont,sw/this.scale/Math.max(1,units))),textWidth=units*statusFont*this.scale;
  const actualFont=Math.max(statusFont*this.scale*this.textScale,this.minFont);
  const statusText=clearance&&units*actualFont>sw?status.replace(' · ','\n'):status;
  this.text(statusHost,statusText,0,visualOffset,sw,layout?this.hit:(textWidth>sw?statusFont*2.6:28)*this.scale,C.ink,statusFont*this.scale);
  if(statusAction){const b=statusHost.addComponent(Button);b.transition=Button.Transition.NONE;statusHost.on(Button.EventType.CLICK,()=>this.hud.actions.click(statusAction));}
  const flourishLeft=Math.max(this.x(194.5),this.x(statusX)+textWidth+8*this.scale),flourishRight=x-10*this.scale;
  if(!clearance&&flourishRight-flourishLeft>70*this.scale){const line=UiSkin.asset(this.panel,D.artwork.footerRule,flourishRight-flourishLeft,11.4*this.scale,false);line.node.name='FooterFlourish';line.node.setPosition((flourishLeft+flourishRight)/2,this.footerY+visualOffset);}
  buttons.forEach(b=>{const node=this.button(this.panel,b.label,x+buttonW/2,this.footerY,buttonW,b.action,b.enabled!==false,!!b.primary,this.hit,b.run,b.primary?'primary':'footer');
   node.children.forEach(c=>c.setPosition(c.position.x,c.position.y+visualOffset,c.position.z));x+=buttonW+this.gap;
  });
 }
}
