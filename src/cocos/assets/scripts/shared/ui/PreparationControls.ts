import {UI_METRICS as M} from './UiMetrics';
import {Color,Label,Node,Sprite,UITransform} from 'cc';
import type {RpgPanel} from './RpgPanel';
import {PreparationSkin as P} from './PreparationSkin';
import {PANEL_CORNERS,PREPARATION_DESIGN as D,preparationSkinAsset,type PreparationSkinName} from './PreparationTheme';
import {ButtonSurface} from './ButtonSurface';
import {UiSkin} from './UiSkin';
import {UI_COLORS as C} from './UiTheme';
import {FeedbackView as F} from './FeedbackView';

export interface PreparationAction {action:string;enabled?:boolean;run:()=>void}
interface StatAmount {value:string;bonus?:string;current?:string}
export interface PreparationStat extends StatAmount {name:string;before?:string;icon:string}
interface Position {x:number;y:number}
function text(ui:RpgPanel,value:string,x:number,y:number,w:number,h:number,size:number,color=C.ink,align=Label.HorizontalAlign.LEFT){
 const label=ui.text(ui.panel,value,ui.x(x),ui.y(y),w*ui.scale,h*ui.scale,color,size*ui.scale);label.horizontalAlign=align;return label;
}

/** Native Cocos compositions. Pages supply live data and actions; this owns appearance. */
export class PreparationControls {
 /** Keep the suffix attached to the value, even when the serif font finishes loading later. */
 static statAmount(ui:RpgPanel,parent:Node,amount:StatAmount,right:number,y:number,width:number,height:number,size:number,accent=false){
  const make=(text:string,color:Color)=>{
   const label=ui.text(parent,text,right,y,width,height,color,size);
   label.node.getComponent(UITransform)!.setAnchorPoint(1,.5);
   label.horizontalAlign=Label.HorizontalAlign.RIGHT;label.enableWrapText=false;
   return label;
  };
  const base=make(amount.value,accent?C.goldLight:C.ink);
  base.node.name='StatValue';base.overflow=Label.Overflow.SHRINK;base.isBold=accent;
  const delta=amount.bonus?make(amount.bonus,F.color(D.colorRoles.selected)):undefined;
  const align=()=>{
   const space=delta?.node.active?delta.node.getComponent(UITransform)!.width+size*.42:0;
   base.node.setPosition(right-space,y);
   base.node.getComponent(UITransform)!.width=Math.max(1,width-space);
  };
  if(delta){
   delta.node.name='StatBonus';delta.overflow=Label.Overflow.NONE;
   delta.node.on(Node.EventType.SIZE_CHANGED,align);delta.updateRenderData(true);align();
  }
  return (current:boolean)=>{
   base.string=current?amount.current??amount.value:amount.value;
   if(delta){delta.node.active=!current;align();}
  };
 }
 /** Names and numbers share a baseline and type size. Long pairs get a second line. */
 static statList(ui:RpgPanel,parent:Node,top:number,width:number,height:number,rows:PreparationStat[],options?:{visibleRows:number;switches:((current:boolean)=>void)[]}){
  const u=ui.scale,s=D.statList,font=Math.max(s.font,ui.minFont/u),start=-width/2+s.icon+s.iconGap,end=width/2-2;
  // The bundled serif uses a narrow decimal point and range dash. Keep two
  // ordinary percentages on one line, with a little room for raster rounding.
  const measure=(v:string)=>2+Array.from(v).reduce((n,c)=>n+(/\s|[.,]/.test(c)?.36:/[0-9–+\-]/.test(c)?.60:
   c==='%'?.96:/[MWmw]/.test(c)?1.06:c.charCodeAt(0)>127?1.02:.68),0)*font;
  const prepared=rows.map(r=>{
   const changed=r.before!==undefined&&r.before!==r.value,after=measure(r.value),old=changed?measure(r.before!):0,arrow=changed?measure('→')+2*s.arrowGap:0;
   const length=r.bonus?Math.max(measure(r.current??''),after+measure(r.bonus)+font*.42):old+arrow+after;
   const lines=measure(r.name)+s.columnGap+length>end-start?2:1;
   return {r,changed,arrow,after,length,lines};
  });
  const count=prepared.reduce((n,r)=>n+r.lines,0),minPitch=Math.max(s.minPitch,font*D.typography.lineHeight+1);
  const fit=Math.min(options?.visibleRows??Infinity,Math.max(1,Math.floor(height/minPitch)));
  let visible=0;
  for(const {lines} of prepared){if(visible+lines>fit)break;visible+=lines;}
  visible=Math.max(1,visible);
  const pitch=Math.min(s.maxPitch,height/visible),viewH=pitch*visible;
  const root=ui.scroll(parent,0,(top-viewH/2)*u,width*u,viewH*u,pitch*count*u);
  root.name='StatRows';
  const line=(v:string,l:number,r:number,y:number,align:Label['horizontalAlign'],color=C.ink)=>{
   const lab=ui.text(root,v,(l+r)*u/2,-y*u,(r-l)*u,pitch*u,color,s.font*u);
   lab.horizontalAlign=align;lab.enableWrapText=false;
  };
  let y=pitch/2;
  for(const {r,changed,arrow,after,length,lines} of prepared){
   const id=r.icon.startsWith('stat-')?preparationSkinAsset(r.icon):'rpg-stat-'+r.icon+'-v3';
   const path=r.icon==='accuracy'?'ui/icons/attack':'ui/quiet-bronze/'+id;
   this.icon(ui,root,path,(-width/2+s.icon/2)*u,-y*u,s.icon);
   line(r.name,start,lines===2?end:end-length-s.columnGap,y,Label.HorizontalAlign.LEFT);
   const at=y+(lines-1)*pitch,right=Label.HorizontalAlign.RIGHT;
   if(changed){
    line(r.before!,end-length,end-after-arrow,at,right);
    line('→',end-after-arrow,end-after,at,Label.HorizontalAlign.CENTER,C.muted);
   }
   if(r.bonus){
    const toggle=this.statAmount(ui,root,r,end*u,-at*u,Math.min(length,end-start)*u,pitch*u,s.font*u);
    options?.switches.push(toggle);
   }else line(r.value,end-after,end,at,right,changed?F.color(D.colorRoles.selected):C.ink);
   y+=lines*pitch;
  }
  return root;
 }
 static identity(ui:RpgPanel,options:Position&{value:string;width:number;fontSize?:number;height?:number;textWidth?:number;labelHeight?:number;skin?:PreparationSkinName}){
  const {x,y,width,value}=options,h=options.height??D.identity.height;
  const image=P.art(ui,ui.panel,options.skin??'identity',ui.x(x),ui.y(y),width,h);
  const label=text(ui,value,x,y,options.textWidth??width-D.identity.textInset,options.labelHeight??D.identity.labelHeight,options.fontSize??D.typography.identity,C.ink,Label.HorizontalAlign.CENTER);
  return {image,label};
 }
 static tab(ui:RpgPanel,parent:Node,options:Position&PreparationAction&{label:string;width:number;selected:boolean;edge:'top'|'bottom'}){
  const u=ui.scale,s=D.tab,n=ui.button(parent,'',options.x*u,options.y*u,options.width*u,options.action,options.enabled!==false,false,ui.hit,()=>{
   if(options.selected)return;
   // The outgoing page stays visible while cold artwork loads.
   label.string=options.label+'…';label.color=F.color('state.ready');
   options.run();
  },'catalog');
  const faceH=Math.min(ui.hit,s.height*Math.max(ui.logicalPixel,u));
  P.art(ui,n,options.selected?'side-tab-selected':'side-tab',0,0,options.width,faceH/u,true);
  const size=Math.max(D.typography.sideTab*u,D.typography.footer*ui.logicalPixel);
  const label=ui.text(n,options.label,0,0,(options.width-s.textInset)*u,s.labelHeight*u,options.selected?F.color(D.colorRoles.selected):C.ink,size);
  label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
  // Align the visible faces to the adjoining edges without shifting the touch targets.
  const offset=(options.edge==='top'?1:-1)*(ui.hit-faceH)/2;
  for(const child of n.children)child.setPosition(child.position.x,child.position.y+offset);
  return n;
 }
 static cardBackground(ui:RpgPanel,parent:Node,width:number,height:number,selected=false){
  P.art(ui,parent,'card',0,0,width,height,true);if(selected)P.art(ui,parent,'card-selected',0,0,width+D.card.selectedExtraWidth,height+D.card.selectedExtraHeight,true);
 }
 static rowBackground(ui:RpgPanel,parent:Node,width:number,height:number,selected=false){
  return this.listSurface(ui,parent,width,height,selected,M.radius.compact);
 }
 static skillRowBackground(ui:RpgPanel,parent:Node,width:number,height:number,selected:boolean){
  return this.listSurface(ui,parent,width,height,selected,M.radius.card);
 }
 private static listSurface(ui:RpgPanel,parent:Node,width:number,height:number,selected:boolean,radius:number){
  const w=width*ui.scale,h=height*ui.scale,r=radius*ui.logicalPixel;
  const skin=UiSkin.asset(parent,preparationSkinAsset(selected?'book-row-selected':'book-row'),w,h,true,r/PANEL_CORNERS.rowSource);
  const inset=1.5*ui.logicalPixel;
  ButtonSurface.attach(parent,{width:w-2*inset,height:h-2*inset,radius:r-inset,overlay:true,pressedFill:F.color('control.hover',78),after:skin.node});
  return skin;
 }
 static icon(ui:RpgPanel,parent:Node,path:string|undefined,x:number,y:number,size:number,name?:string){
  if(!path)return;
  const w=size*ui.scale,tile=path.startsWith('ui/combat-relief/rpg-')||path==='ui/quiet-bronze/'+preparationSkinAsset('locked-skill');
  const pixel=tile?Math.min(PANEL_CORNERS.logical*ui.logicalPixel/PANEL_CORNERS.skillSource,w/(2*PANEL_CORNERS.skillSlice)):undefined;
  const image=UiSkin.sprite(parent,path,w,w,Color.WHITE,tile?true:'contain',pixel);if(name)image.node.name=name;image.node.setPosition(x,y);return image;
 }
 static filterTab(ui:RpgPanel,parent:Node,label:string,x:number,y:number,width:number,action:string,selected:boolean,run:()=>void,inactiveColor=C.ink){
  const tab=ui.tab(parent,label,x,y,width,action,false,0,run);
  const text=tab.getComponentInChildren(Label)!;
  text.fontSize=D.typography.footer*Math.max(ui.logicalPixel,ui.scale);
  text.lineHeight=text.fontSize*D.typography.lineHeight;
  text.enableWrapText=false;text.overflow=Label.Overflow.SHRINK;
  text.color=selected?F.color(D.colorRoles.selected):inactiveColor;
  if(selected)P.art(ui,tab,'active',0,-12*Math.max(ui.logicalPixel,ui.scale),Math.min(58,width/ui.scale),5);
 }
 static professionCard(ui:RpgPanel,options:Position&PreparationAction&{width:number;height:number;selected:boolean;image:string;title:string;description:string;badge?:{label:string;tone:'gold'|'teal'}}){
  const u=ui.scale,s=D.professionCard,w=options.width,h=options.height,n=ui.button(ui.panel,'',ui.x(options.x),ui.y(options.y),w*u,options.action,options.enabled!==false,false,h*u,options.run,'catalog');
  this.cardBackground(ui,n,w,h,options.selected);
  const painting=UiSkin.asset(n,options.image,(w-s.artInset)*u,h*s.artHeight*u,'contain');painting.node.setPosition(0,h*s.artY*u);
  const title=ui.text(n,options.title,0,h*s.titleY*u,(w-2*D.contentInsets.text)*u,s.titleHeight*u,options.selected?F.color(D.colorRoles.selected):C.ink,s.titleFont*u);title.horizontalAlign=Label.HorizontalAlign.CENTER;
  P.rule(ui,n,0,h*s.ruleY*u,w-2*D.contentInsets.rule);
  const detail=ui.text(n,options.description,0,h*s.descriptionY*u,(w-2*D.contentInsets.text)*u,s.descriptionHeight*u,C.ink,s.descriptionFont*u);detail.horizontalAlign=Label.HorizontalAlign.CENTER;
  for(const line of [title,detail]){line.enableWrapText=false;line.overflow=Label.Overflow.SHRINK;}
  if(options.badge)P.badge(ui,n,options.badge.label,(w/2-s.badgeRight)*u,(h/2-s.badgeTop)*u,s.badgeWidth,options.badge.tone);return n;
 }
 static attributeRow(ui:RpgPanel,options:{y:number;height:number;label:string;primaryLabel?:string;icon:string;before:number;after:number;decrease:PreparationAction;increase:PreparationAction;centerX?:number;list?:Node}){
  const u=ui.scale,s=D.attributeRow,cx=options.centerX??s.centerX,y=options.y,before=options.before,after=options.after,x=(offset:number)=>cx+offset;
  if(options.list){
   const m=D.compactAttribute,root=options.list,left=-s.width/2,right=s.width/2,hit=ui.hit/u,gap=ui.gap/u;
   const plus=right-m.sideInset-hit/2,minus=plus-hit-gap;
   P.art(ui,root,'attribute-row',0,-y*u,s.width,options.height,true);
   P.art(ui,root,options.icon,(left+10+m.iconWidth/2)*u,-y*u,m.iconWidth,Math.min(options.height-8,m.iconWidth),'contain');
   const nameX=left+16+m.iconWidth,valueL=nameX+m.nameWidth+3,valueR=minus-hit/2-5;
   const put=(v:string,l:number,r:number,dy:number,size:number,color=C.ink,align=Label.HorizontalAlign.LEFT)=>{
    const lab=ui.text(root,v,(l+r)*u/2,(-y+dy)*u,(r-l)*u,(size+6)*u,color,size*u);
    lab.horizontalAlign=align;lab.enableWrapText=false;
   };
   put(options.label,nameX,valueL,options.primaryLabel?7:0,D.typography.rowTitle);
   if(options.primaryLabel)put(options.primaryLabel,nameX,valueL,-10,D.typography.small,F.color(D.colorRoles.selected));
   const amountW=Math.max(22,3+String(after).length*D.typography.rowTitle*.65);
   if(before!==after)put(`${before} →`,valueL,valueR-amountW-3,0,D.typography.rowTitle,C.ink,Label.HorizontalAlign.RIGHT);
   put(String(after),valueR-amountW,valueR,0,D.typography.rowTitle,before===after?C.ink:F.color(D.colorRoles.selected),Label.HorizontalAlign.RIGHT);
   [options.decrease,options.increase].forEach((act,i)=>P.step(ui,i?'+':'−',i?plus:minus,-y,act.action,act.enabled!==false,act.run,m.stepWidth,root));
   return;
  }
  const image=P.art(ui,ui.panel,'attribute-row',ui.x(cx),ui.y(y),s.width,options.height,true);
  P.art(ui,ui.panel,options.icon,ui.x(x(s.iconX)),ui.y(y),s.iconWidth,s.iconHeight,'contain');
  text(ui,options.label,x(s.nameX),y-(options.primaryLabel?s.primaryNameRise:0),s.nameWidth,s.nameHeight,D.typography.attributeName,C.ink,Label.HorizontalAlign.CENTER);
  if(options.primaryLabel)text(ui,options.primaryLabel,x(s.nameX),y+s.primaryLabelOffset,s.nameWidth,s.primaryLabelHeight,D.typography.small,F.color(D.colorRoles.selected),Label.HorizontalAlign.CENTER);
  P.separator(ui,ui.panel,ui.x(x(s.separatorX)),ui.y(y),s.separatorHeight);
  text(ui,String(before),x(s.beforeX),y,s.beforeWidth,s.nameHeight,D.typography.number,C.ink,Label.HorizontalAlign.RIGHT);
  text(ui,'→',x(s.arrowX),y,s.arrowWidth,s.nameHeight,s.arrowFont,C.ink,Label.HorizontalAlign.CENTER);
  text(ui,String(after),x(s.afterX),y,s.afterWidth,s.nameHeight,D.typography.number,before!==after?F.color(D.colorRoles.selected):C.ink,Label.HorizontalAlign.RIGHT);
  if(after!==before)text(ui,`(${after>before?'+':''}${after-before})`,x(s.deltaX),y,s.deltaWidth,s.nameHeight,D.typography.delta,C.gold,Label.HorizontalAlign.CENTER);
  [options.decrease,options.increase].forEach((action,i)=>P.step(ui,i?'+' :'−',ui.referenceLayout?x(s.referenceButtonX)+i*s.referenceButtonStep:x(s.compactButtonX)+i*(Math.max(D.step.width,ui.hit/u)+ui.gap/u),y,action.action,action.enabled!==false,action.run,ui.referenceLayout?s.referenceButtonWidth:D.step.width));
  return image;
 }
 /** Reuse the two equal-size row skins and native scroll position. Only the detail changes. */
 static skillSelection(ui:RpgPanel,view:{selected:string},render:(layer:Node)=>void){
  const frames=new Map<string,Node>();
  const layer=ui.hud.node('SkillDetailContent',ui.panel,0,0,ui.width,ui.height);
  render(layer);
  return {
   add(id:string,frame:Sprite){frames.set(id,frame.node);},
   select(id:string){
    if(id===view.selected)return;
    const active=frames.get(view.selected)!,inactive=frames.get(id)!;
    const from=active.parent!,to=inactive.parent!,a=active.getSiblingIndex(),b=inactive.getSiblingIndex();
    active.parent=to;inactive.parent=from;
    active.setSiblingIndex(b);inactive.setSiblingIndex(a);
    frames.set(view.selected,inactive);frames.set(id,active);view.selected=id;
    layer.destroyAllChildren();layer.removeAllChildren();
    render(layer);
   },
  };
 }
 static skillRow(ui:RpgPanel,parent:Node,options:Position&PreparationAction&{height:number;title:string;level:string;selected:boolean;changed:boolean;iconPath?:string;iconName?:string}){
  const u=ui.scale,s=D.skillRow,n=ui.button(parent,'',options.x*u,options.y*u,s.width*u,options.action,options.enabled!==false,false,options.height*u,options.run,'catalog');
  const frame=this.skillRowBackground(ui,n,s.width,options.height,options.selected);
  this.icon(ui,n,options.iconPath,s.iconX*u,0,s.iconSize,options.iconName);
  const title=ui.text(n,options.title,s.nameX*u,0,s.nameWidth*u,s.labelHeight*u,C.ink,D.typography.rowTitle*u);title.enableWrapText=false;
  const level=ui.text(n,options.level,s.levelX*u,0,s.levelWidth*u,s.labelHeight*u,options.changed?F.color(D.colorRoles.selected):C.ink,s.levelFont*u);level.horizontalAlign=Label.HorizontalAlign.RIGHT;level.enableWrapText=false;level.overflow=Label.Overflow.SHRINK;return frame;
 }
 static pointCounter(ui:RpgPanel,parent:Node,options:Position&PreparationAction&{width:number;title:string;subtitle:string}){
  const u=ui.scale,s=D.counter,w=options.width,h=Math.min(ui.hit,48*Math.max(u,ui.logicalPixel));
  const n=ui.button(parent,'',options.x*u,options.y*u,w*u,options.action,options.enabled!==false,false,ui.hit,options.run,'catalog');
  P.art(ui,n,'point-counter',0,0,w,h/u,true);
  const title=ui.text(n,options.title,0,h/4,(w-s.titleInset)*u,s.labelHeight*u,C.ink,s.titleFont*Math.max(u,ui.logicalPixel));
  const cost=ui.text(n,options.subtitle,0,-h/4,(w-s.costInset)*u,s.labelHeight*u,C.ink,s.costFont*Math.max(u,ui.logicalPixel));
  for(const label of [title,cost]){
   label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
  }
  return n;
 }
}
