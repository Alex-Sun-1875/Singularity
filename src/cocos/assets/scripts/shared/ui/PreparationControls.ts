import {UI_METRICS as M} from './UiMetrics';
import {Color,Label,Node} from 'cc';
import type {RpgPanel} from './RpgPanel';
import {PreparationSkin as P} from './PreparationSkin';
import {PANEL_CORNERS,PREPARATION_DESIGN as D,preparationSkinAsset,type PreparationSkinName} from './PreparationTheme';
import {ButtonSurface} from './ButtonSurface';
import {UiSkin} from './UiSkin';
import {UI_COLORS as C} from './UiTheme';
import {FeedbackView as F} from './FeedbackView';

export interface PreparationAction {action:string;enabled?:boolean;run:()=>void}
export interface PreparationStat {name:string;value:string;before?:string;icon:string}
interface Position {x:number;y:number}
function text(ui:RpgPanel,value:string,x:number,y:number,w:number,h:number,size:number,color=C.ink,align=Label.HorizontalAlign.LEFT){
 const label=ui.text(ui.panel,value,ui.x(x),ui.y(y),w*ui.scale,h*ui.scale,color,size*ui.scale);label.horizontalAlign=align;return label;
}

/** Native Cocos compositions. Pages supply live data and actions; this owns appearance. */
export class PreparationControls {
 /** Names and numbers share a baseline and type size. Long pairs get a second line. */
 static statList(ui:RpgPanel,parent:Node,top:number,width:number,height:number,rows:PreparationStat[],
  icon:(root:Node,id:string,x:number,y:number,size:number)=>void){
  const u=ui.scale,s=D.statList,font=Math.max(s.font,ui.minFont/u),start=-width/2+s.icon+s.iconGap,end=width/2-2;
  // The bundled serif uses a narrow decimal point and range dash. Keep two
  // ordinary percentages on one line, with a little room for raster rounding.
  const measure=(v:string)=>2+Array.from(v).reduce((n,c)=>n+(/\s|[.,]/.test(c)?.36:/[0-9–+\-]/.test(c)?.60:
   c==='%'?.96:/[MWmw]/.test(c)?1.06:c.charCodeAt(0)>127?1.02:.68),0)*font;
  const prepared=rows.map(r=>{
   const changed=r.before!==undefined&&r.before!==r.value,after=measure(r.value),old=changed?measure(r.before!):0,arrow=changed?measure('→')+2*s.arrowGap:0;
   const length=old+arrow+after,lines=measure(r.name)+s.columnGap+length>end-start?2:1;
   return {r,changed,arrow,after,length,lines};
  });
  const count=prepared.reduce((n,r)=>n+r.lines,0),minPitch=Math.max(s.minPitch,font*D.typography.lineHeight+1);
  const fit=Math.max(1,Math.floor(height/minPitch));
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
   icon(root,r.icon,(-width/2+s.icon/2)*u,-y*u,s.icon);
   line(r.name,start,lines===2?end:end-length-s.columnGap,y,Label.HorizontalAlign.LEFT);
   const at=y+(lines-1)*pitch,right=Label.HorizontalAlign.RIGHT;
   if(changed){
    line(r.before!,end-length,end-after-arrow,at,right);
    line('→',end-after-arrow,end-after,at,Label.HorizontalAlign.CENTER,C.muted);
   }
   line(r.value,end-after,end,at,right,changed?F.color(D.colorRoles.selected):C.ink);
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
 static crestIdentity(ui:RpgPanel,rail:{x:number;w:number;identityTop:number;identityBottom:number;crestInset:number;plaqueH:number;jobH:number},hero:string,prefix:string,family:string){
  const {x,w,identityTop:top,identityBottom:bottom,crestInset,plaqueH,jobH}=rail,u=ui.scale,px=ui.logicalPixel/u;
  const h=bottom-top,host=ui.hud.node('AllocationIdentity',ui.panel,ui.x(x),ui.y((top+bottom)/2),w*u,h*u);
  const pad=2*px,s=D.allocationRail,crestH=Math.min(s.maxCrestLogical*px,h-plaqueH-jobH-crestInset-3*pad);
  const rest=h-crestInset-crestH-plaqueH-jobH,crestTop=h/2-crestInset-rest*.12,nameTop=crestTop-crestH-rest*.28,jobTop=nameTop-plaqueH-rest*.16;
  P.rule(ui,host,0,(h/2-pad/2)*u,w*.91);
  P.art(ui,host,'crest-sword',0,(crestTop-crestH/2)*u,crestH*s.crestAspect,crestH);
  const nameY=(nameTop-plaqueH/2)*u;
  P.art(ui,host,'identity',0,nameY,w*.88,plaqueH,true);
  const title=ui.text(host,hero,0,nameY,(w*.88-7)*u,plaqueH*u,C.ink,D.typography.identity*u);
  title.horizontalAlign=Label.HorizontalAlign.CENTER;title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
  P.caption(ui,host,prefix,family,0,(jobTop-jobH/2)*u,w,Math.max(D.caption.font,ui.minFont/u));
  P.rule(ui,host,0,(-h/2+pad/2)*u,w*.91);
 }
 static tab(ui:RpgPanel,options:Position&PreparationAction&{label:string;width:number;selected:boolean;fontSize?:number;faceRise?:number}){
  const u=ui.scale,s=D.tab,n=ui.button(ui.panel,'',ui.x(options.x),ui.y(options.y),options.width*u,options.action,options.enabled!==false,false,ui.referenceLayout?s.referenceHitHeight*u:ui.hit,options.run,'catalog');
  P.art(ui,n,options.selected?'side-tab-selected':'side-tab',0,0,options.width,options.selected?s.selectedHeight:s.height,true);
  const label=ui.text(n,options.label,0,0,(options.width-s.textInset)*u,s.labelHeight*u,options.selected?F.color(D.colorRoles.selected):C.ink,(options.fontSize??D.typography.sideTab)*u);label.horizontalAlign=Label.HorizontalAlign.CENTER;
  // Raise the skin, feedback and caption together inside the full touch target.
  if(options.faceRise)for(const child of n.children)child.setPosition(child.position.x,child.position.y+options.faceRise*u,child.position.z);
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
  ButtonSurface.attach(parent,{width:w-2*inset,height:h-2*inset,radius:r-inset,overlay:true,after:skin.node});
  return skin;
 }
 static icon(ui:RpgPanel,parent:Node,path:string|undefined,x:number,y:number,size:number,name?:string){
  if(!path)return;
  const w=size*ui.scale,tile=path.startsWith('ui/combat-relief/rpg-')||path==='ui/quiet-bronze/'+preparationSkinAsset('locked-skill');
  const pixel=tile?Math.min(PANEL_CORNERS.logical*ui.logicalPixel/PANEL_CORNERS.skillSource,w/(2*PANEL_CORNERS.skillSlice)):undefined;
  const image=UiSkin.sprite(parent,path,w,w,Color.WHITE,tile,pixel);if(name)image.node.name=name;image.node.setPosition(x,y);return image;
 }
 static professionCard(ui:RpgPanel,options:Position&PreparationAction&{width:number;height:number;selected:boolean;image:string;title:string;description:string;badge?:{label:string;tone:'gold'|'teal'}}){
  const u=ui.scale,s=D.professionCard,w=options.width,h=options.height,n=ui.button(ui.panel,'',ui.x(options.x),ui.y(options.y),w*u,options.action,options.enabled!==false,false,h*u,options.run,'catalog');
  this.cardBackground(ui,n,w,h,options.selected);
  const painting=UiSkin.asset(n,options.image,(w-s.artInset)*u,h*s.artHeight*u,false);painting.node.setPosition(0,h*s.artY*u);
  const title=ui.text(n,options.title,0,h*s.titleY*u,(w-2*D.contentInsets.text)*u,s.titleHeight*u,options.selected?F.color(D.colorRoles.selected):C.ink,s.titleFont*u);title.horizontalAlign=Label.HorizontalAlign.CENTER;
  P.rule(ui,n,0,h*s.ruleY*u,w-2*D.contentInsets.rule);
  const detail=ui.text(n,options.description,0,h*s.descriptionY*u,(w-2*D.contentInsets.text)*u,s.descriptionHeight*u,C.ink,s.descriptionFont*u);detail.horizontalAlign=Label.HorizontalAlign.CENTER;
  if(options.badge)P.badge(ui,n,options.badge.label,(w/2-s.badgeRight)*u,(h/2-s.badgeTop)*u,s.badgeWidth,options.badge.tone);return n;
 }
 static attributeRow(ui:RpgPanel,options:{y:number;height:number;label:string;primaryLabel?:string;icon:string;before:number;after:number;decrease:PreparationAction;increase:PreparationAction;centerX?:number;list?:Node}){
  const u=ui.scale,s=D.attributeRow,cx=options.centerX??s.centerX,y=options.y,before=options.before,after=options.after,x=(offset:number)=>cx+offset;
  if(options.list){
   const m=D.compactAttribute,root=options.list,left=-s.width/2,right=s.width/2,hit=ui.hit/u,gap=ui.gap/u;
   const plus=right-m.sideInset-hit/2,minus=plus-hit-gap;
   P.art(ui,root,'attribute-row',0,-y*u,s.width,options.height,true);
   P.art(ui,root,options.icon,(left+10+m.iconWidth/2)*u,-y*u,m.iconWidth,Math.min(options.height-8,m.iconWidth));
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
  P.art(ui,ui.panel,options.icon,ui.x(x(s.iconX)),ui.y(y),s.iconWidth,s.iconHeight);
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
 static skillRow(ui:RpgPanel,parent:Node,options:Position&PreparationAction&{height:number;title:string;level:string;selected:boolean;changed:boolean;iconPath?:string;iconName?:string}){
  const u=ui.scale,s=D.skillRow,n=ui.button(parent,'',options.x*u,options.y*u,s.width*u,options.action,options.enabled!==false,false,options.height*u,options.run,'catalog');
  this.skillRowBackground(ui,n,s.width,options.height,options.selected);
  this.icon(ui,n,options.iconPath,s.iconX*u,0,s.iconSize,options.iconName);
  const title=ui.text(n,options.title,s.nameX*u,0,s.nameWidth*u,s.labelHeight*u,C.ink,D.typography.rowTitle*u);title.enableWrapText=false;
  const level=ui.text(n,options.level,s.levelX*u,0,s.levelWidth*u,s.labelHeight*u,options.changed?F.color(D.colorRoles.selected):C.ink,s.levelFont*u);level.horizontalAlign=Label.HorizontalAlign.RIGHT;level.enableWrapText=false;level.overflow=Label.Overflow.SHRINK;return n;
 }
 static pointCounter(ui:RpgPanel,options:Position&PreparationAction&{width:number;height:number;variant:'attribute'|'skill';title:string;subtitle:string;faceHeight?:number}){
  const u=ui.scale,s=D.counter,skill=options.variant==='skill',w=options.width,n=ui.button(ui.panel,'',ui.x(options.x),ui.y(options.y),(skill?s.skillWidth:options.faceHeight?w:w+s.extraWidth)*u,options.action,options.enabled!==false,false,options.height*u,options.run,'catalog');
  if(!skill)P.art(ui,n,'point-counter',0,0,w,options.faceHeight??options.height-s.backgroundInset,true);
  const title=ui.text(n,options.title,0,s.titleY*u,(skill?s.skillTitleWidth:w-s.titleInset)*u,s.labelHeight*u,C.ink,(skill?s.skillTitleFont:s.attributeTitleFont)*u);title.horizontalAlign=Label.HorizontalAlign.CENTER;
  const cost=ui.text(n,options.subtitle,0,s.costY*u,(w-s.costInset)*u,s.labelHeight*u,C.ink,(skill?s.skillCostFont:s.attributeCostFont)*u);cost.horizontalAlign=Label.HorizontalAlign.CENTER;
  if(options.faceHeight){
   const half=options.faceHeight*u/2;
   for(const [label,side] of [[title,1],[cost,-1]] as const){
    label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;label.node.setPosition(0,side*half/2);
   }
   for(const child of n.children)child.setPosition(child.position.x,child.position.y-(options.height-options.faceHeight)*u/2,child.position.z);
  }
  return n;
 }
}
