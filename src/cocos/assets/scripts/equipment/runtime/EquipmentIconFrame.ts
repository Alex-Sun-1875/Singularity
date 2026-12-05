import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {Color,Graphics,Node,UITransform} from 'cc';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_ANTIQUE_METAL,UiChrome} from '../../shared/ui/UiChrome';
import {preparationSkinAsset} from '../../shared/ui/PreparationTheme';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';

export type FrameOptions={quality?:string;selected?:boolean;scale?:number;emptyStar?:boolean;appearance?:'quality'|'preparation';ornamentScale?:number;wornRadius?:number};
function node(parent:Node,name:string,w:number,h:number){const n=new Node(name);n.layer=parent.layer;parent.addChild(n);n.addComponent(UITransform).setContentSize(w,h);return n;}

/** One rounded silhouette for gear in inventory, worn sockets, forge and dice rewards. */
export function equipmentIconFrame(parent:Node,w:number,h:number,options:FrameOptions={}){
 const unit=options.scale??1,side=Math.min(w,h),worn=options.wornRadius!==undefined;
 // For worn slots the outer lip is 27 design units at half coverage. Match the nine-slice and its stencil.
 const pixel=worn?Math.min(options.wornRadius!/27,side/64):Math.min(side/128,.62*unit);
 const r=(worn?27.65:15.36)*pixel,under=3.2*pixel;
 const host=node(parent,'EquipmentIconFrame:'+(options.quality??'empty'),w,h);
 // The stencil ends underneath the opaque bevel. Only the filtered texture defines the visible silhouette.
 const cw=w-2*under,ch=h-2*under,content=node(host,'RoundedIconClip',cw,ch),mask=content.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;
 const stencil=mask.subComp as Graphics;stencil.clear();stencil.roundRect(-cw/2,-ch/2,cw,ch,r-under);stencil.fill();
 if(options.quality&&options.appearance==='preparation'){
  UiSkin.sprite(content,'equipment/v3/field-kit-lining',cw,ch).node.name='EquipmentLining';
  if(options.quality==='稀有'||options.quality==='史诗'){
   // Short engraved cuts on opposite shoulders, inside the lip and outside the artwork.
   const engraving=node(content,'EquipmentEngraving',cw,ch).addComponent(CompactGraphics);
   const cut=Math.min(side*.095,7*unit),inset=Math.max(r*.60,3*unit);
   engraving.lineWidth=Math.max(.75*unit,side/105);engraving.strokeColor=F.color(qualityFeedbackRole(options.quality),146);
   for(const direction of [-1,1]){
    const x=direction*(cw/2-inset),y=direction*(ch/2-inset);
    for(let k=0;k<(options.quality==='史诗'?2:1);k++){
     const offset=k*2.8*unit;engraving.moveTo(x-direction*(cut+offset),y);engraving.lineTo(x,y-direction*(cut+offset));
    }
   }
   engraving.stroke();
  }
 }else{
  const background=node(content,'RoundedBackground',cw,ch).addComponent(CompactGraphics);background.fillColor=options.appearance==='preparation'?new Color(30,27,23):C.panel;
  background.rect(-cw/2,-ch/2,cw,ch);background.fill();
 }
 if(options.selected){const inlay=UiSkin.asset(content,preparationSkinAsset('selection-inlay'),w,h,false);inlay.node.name='EquipmentSelectionInlay';}
 if(options.emptyStar){
  const star=node(content,'EmptySlotMotif',w,h).addComponent(CompactGraphics);star.fillColor=new Color(C.line.r,C.line.g,C.line.b,38);
  for(let i=0;i<16;i++){const angle=Math.PI*i/8,radius=Math.min(w,h)*(i%2?.042:.17),x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;if(i)star.lineTo(x,y);else star.moveTo(x,y);}star.close();star.fill();
 }
 // The texture carries the bevel lighting. The native nine-slice keeps it the same width on all four edges.
 const frame=UiSkin.asset(host,preparationSkinAsset(worn?'worn-socket':'socket'),w,h,true,pixel/2);frame.node.name='RoundedEquipmentBorder';
 frame.color=options.appearance==='preparation'?
  options.quality?Color.lerp(new Color(),UI_ANTIQUE_METAL.crest,F.color(qualityFeedbackRole(options.quality)),options.quality==='普通'?.24:.67):UI_ANTIQUE_METAL.inner:
  options.quality?F.color(qualityFeedbackRole(options.quality)):UI_ANTIQUE_METAL.crest;
 if(options.selected){
  const edge=UiSkin.asset(host,preparationSkinAsset(worn?'worn-socket-selected':'socket-selected'),w,h,true,pixel/2);
  edge.node.name='EquipmentSelectionEdge';edge.color=F.color('selection.highlight');
 }
 if(options.quality==='神器'||options.quality==='传奇'){
  // Reuse the approved panel curls verbatim; only their display scale changes.
  const requested=options.ornamentScale??1,ornamentScale=Math.min(w,h)>=72*unit&&Number.isFinite(requested)?Math.max(1,Math.min(2,requested)):1;
  const scale=.5*unit,inset=Math.max(2*unit,r*.32-7*scale),innerW=w-2*inset,innerH=h-2*inset,ornament=node(host,'SharedEquipmentCornerwork',innerW/scale,innerH/scale);
  ornament.setScale(scale,scale,1);UiChrome.cornerOrnaments(ornament,innerW/scale,innerH/scale,ornamentScale);
 }
 // Keep touch feedback inside the bevel without changing the owning button's hit bounds.
 ButtonSurface.attach(parent,{parent:host,after:content,width:cw,height:ch,radius:r-under,overlay:true});
 return {host,content};
}
