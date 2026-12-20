import {Graphics,Label,Node} from 'cc';
import {CompactMask as Mask} from './CompactMask';
import type {RpgPanel} from './RpgPanel';
import {UiSkin} from './UiSkin';
import {HAIRSTYLE_ICONS} from '../../actors/runtime/Hairstyles';
import {PREPARATION_DESIGN as D,preparationSkinAsset} from './PreparationTheme';
import {UI_COLORS as C} from './UiTheme';
import {FeedbackView as F} from './FeedbackView';

/** Original approved design components, with changing text always drawn by Cocos. */
export class PreparationSkin {
 /** The room fills the viewport; Raphael stands on the dais at the same proportions on every sheet. */
 static characterFigureWidth(w:number,h:number,roomH=Math.max(h,w/D.dressingRoom.roomAspect)){
  const s=D.dressingRoom;
  return Math.min(w*.92,(h*(1-s.headroom)-roomH*s.platformFromBottom)*s.figureAspect);
 }
 static characterStage(ui:RpgPanel,parent:Node,x:number,y:number,w:number,h:number,minFeet=0){
  const u=ui.scale,s=D.dressingRoom,stage=ui.hud.node('RaphaelDressingRoom',parent,x,y,w*u,h*u);
  const mask=stage.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;
  const g=mask.subComp as Graphics;g.clear();g.roundRect(-w*u/2,-h*u/2,w*u,h*u,4*u);g.fill();
  const roomH=Math.max(h,w/s.roomAspect,minFeet/s.platformFromBottom);
  this.art(ui,stage,'dressing-room',0,(roomH-h)*u/2,roomH*s.roomAspect,roomH);
  const feet=roomH*s.platformFromBottom,figureH=this.characterFigureWidth(w,h,roomH)/s.figureAspect;
  const floor=(-h/2+feet)*u;
  const selected=ui.hud.hairstyles.find(style=>style.selected);
  const hair=selected&&HAIRSTYLE_ICONS[selected.id];
  if(hair){
   // Match the opening screen's 300-unit figure and hair anchors.
   const k=figureH*u/300;
   UiSkin.asset(stage,'opening-attire',107.5*k,298.4*k,false).node.setPosition(0,floor+149*k);
   UiSkin.sprite(stage,hair,44.8*k,44.8*k).node.setPosition(-.1*k,floor+277.3*k);
  }else{
   this.art(ui,stage,'dressing-hero',0,floor+figureH*u/2,figureH*s.figureAspect,figureH).node.name='RaphaelCharacterArtwork';
  }
  return {stage,figureWidth:figureH*s.figureAspect*u};
 }
 static art(ui:RpgPanel,parent:Node,id:string,x:number,y:number,w:number,h:number,mode:boolean|'contain'=false){
  const s=UiSkin.asset(parent,preparationSkinAsset(id),w*ui.scale,h*ui.scale,mode,ui.scale*D.canvas.width/D.canvas.sourceWidth);s.node.setPosition(x,y);
  if(x===0&&y===0&&['side-tab','side-tab-selected','card','selection-row','skill-row','point-counter','step','scope-active','chip','button-dark','button-gold'].includes(id))ui.feedback(parent,w*ui.scale,h*ui.scale,0,s.node,
   id.startsWith('side-tab')||id==='point-counter'||id==='step'?F.color('control.hover',78):undefined);
  return s;
 }
 static rule(ui:RpgPanel,parent:Node,x:number,y:number,w:number){return this.art(ui,parent,'rule',x,y,w,D.decoration.ruleHeight);}
 static separator(ui:RpgPanel,parent:Node,x:number,y:number,h:number){const n=ui.hud.node('PreparationSeparator',parent,x,y,h*ui.scale,ui.scale);UiSkin.rule(n,h*ui.scale,ui.scale);n.setRotationFromEuler(0,0,90);return n;}
 static caption(ui:RpgPanel,parent:Node,prefix:string,value:string,x:number,y:number,w:number,size:number=D.caption.font){
  const units=(s:string)=>Array.from(s).reduce((n,c)=>n+(c.charCodeAt(0)<128?D.caption.asciiWidth:1),0),p=units(prefix),v=units(value),font=Math.min(size,w/Math.max(1,p+v)),left=x-(p+v)*font*ui.scale/2;
  for(const [s,cx,width,color] of [[prefix,left+p*font*ui.scale/2,p*font,C.muted],[value,left+(p+v/2)*font*ui.scale,v*font,F.color(D.colorRoles.selected)]] as const){const label=ui.text(parent,s,cx,y,(width+D.caption.labelInset)*ui.scale,D.caption.height*ui.scale,color,font*ui.scale);label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;}
 }
 static badge(ui:RpgPanel,parent:Node,value:string,x:number,y:number,w:number=D.badge.width,tone:'gold'|'teal'='gold',h:number=D.badge.height){
  const host=ui.hud.node('PreparationBadge',parent,x,y,w*ui.scale,h*ui.scale);
  const color=tone==='teal'?F.color(D.colorRoles.selected):C.gold;
  this.art(ui,host,tone==='teal'?'badge-teal':'badge-gold',0,0,w,h,true);
  const text=ui.text(host,value,0,0,(w-D.badge.textInset)*ui.scale,h*ui.scale,color,(h<D.badge.compactHeight?D.badge.compactFont:D.badge.font)*ui.scale);text.horizontalAlign=Label.HorizontalAlign.CENTER;text.enableWrapText=false;return host;
 }
 static step(ui:RpgPanel,value:string,x:number,y:number,action:string,enabled:boolean,run:()=>void,w:number=D.step.width,local?:Node){
  const u=ui.scale,n=ui.button(local??ui.panel,'',local?x*u:ui.x(x),local?y*u:ui.y(y),Math.max(ui.hit,w*u),action,enabled,false,ui.hit,run,'catalog');
  const compact=w===D.compactAttribute.stepWidth,unit=compact?Math.max(ui.logicalPixel,u):u;
  const h=(compact?D.compactAttribute.stepHeight:D.step.height)*unit,skin=this.art(ui,n,'step',0,0,w*unit/u,h/u,true);if(!enabled)skin.color=F.color(D.colorRoles.disabled,D.step.disabledAlpha);
  const label=ui.text(n,value,0,0,(w-D.step.labelInset)*unit,h,enabled?C.gold:F.color(D.colorRoles.disabled),(compact?D.compactAttribute.stepFont:D.step.font)*unit);label.horizontalAlign=Label.HorizontalAlign.CENTER;
  return n;
 }
}
