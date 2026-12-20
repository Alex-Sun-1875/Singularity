import {BlockInputEvents,ButtonComponent as Button,Color,Label,Node,UITransform} from 'cc';
import type {Hud} from '../../app/Hud';
import type {RpgPanel} from '../../shared/ui/RpgPanel';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {itemForgingView} from '../../crafting/common/EquipmentForging';
import {forgingAffixText} from '../../data/crafting/EquipmentForging';
import {itemGemView} from '../../gems/common/GemWorkshop';
import {gemName,gemValueText} from '../../data/gems/Gems';
import {COMBAT_LOADOUTS,professionAcceptsItem} from '../../progression/common/CombatLoadouts';
import {type EquipmentSlot,type ItemDef} from '../../data/equipment/Equipment';
import {equipmentChangeReason,equipmentText} from '../locales';
import {EquipmentArt} from './EquipmentArt';
import {equipmentBasePresentation,EQUIPMENT_SLOT_NAMES,equipmentTypeName} from './EquipmentPresentation';

const openCards=new WeakMap<Hud,()=>void>();
export function dismissEquipmentPropertyCard(hud:Hud){
 const close=openCards.get(hud);if(!close)return false;close();return true;
}

/** Character and backpack cards share the back action and leave the sheet mounted. */
export function equipmentOverlay(ui:RpgPanel,name:string,cleanup?:()=>void){
 const {hud}=ui;
 dismissEquipmentPropertyCard(hud);
 const layer=hud.node(name+'Overlay',hud.modal,0,0,hud.width,hud.height);
 // This shield covers the whole HUD, including the area outside the sheet. The
 // release that dismisses the card is consumed before any underlying control.
 const shade=hud.node(name+'Backdrop',layer,0,0,hud.width,hud.height);
 shade.addComponent(BlockInputEvents);shade.addComponent(Button).transition=Button.Transition.NONE;
 const dim=shade.addComponent(CompactGraphics);
 dim.fillColor=new Color(C.background.r,C.background.g,C.background.b,D.shell.backdropAlpha);
 dim.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);dim.fill();
 let closed=false;
 const close=()=>{if(closed)return;closed=true;openCards.delete(hud);hud.modalDisposers.delete(close);cleanup?.();layer.active=false;layer.destroy();};
 openCards.set(hud,close);hud.modalDisposers.add(close);shade.on(Button.EventType.CLICK,close);
 return {layer,close};
}
export function backpackPropertyCard(ui:RpgPanel,inlay:Node){
 const {hud,scale:u}=ui;
 const clip=inlay.getComponent(UITransform)!,mark=hud.node('PropertySelection',inlay,0,0,clip.width,clip.height),edge=mark.addComponent(CompactGraphics);
 const {layer,close}=equipmentOverlay(ui,'EquipmentProperty',()=>mark.destroy());
 const rim=2*u;edge.lineWidth=rim;edge.strokeColor=F.color('selection.highlight',200);
 edge.roundRect(-clip.width/2+rim,-clip.height/2+rim,clip.width-2*rim,clip.height-2*rim,4*u);edge.stroke();

 const unit=ui.logicalPixel,gap=ui.gap,pad=Math.max(11*u,8*unit),ratio=ui.hit/D.interaction.hitLogical;
 const transform=layer.getComponent(UITransform)!,origin=transform.convertToNodeSpaceAR(ui.panel.worldPosition),point=transform.convertToNodeSpaceAR(inlay.worldPosition);
 const bounds={left:origin.x-ui.width/2+gap,right:origin.x+ui.width/2-gap,top:origin.y+ui.bodyTop+gap/2,bottom:origin.y-ui.height/2+gap};
 const halfSlot=clip.width*inlay.worldScale.x/(2*layer.worldScale.x),halfSlotY=clip.height*inlay.worldScale.y/(2*layer.worldScale.y);
 const leftRoom=point.x-halfSlot-gap-bounds.left,rightRoom=bounds.right-point.x-halfSlot-gap,sideRoom=Math.max(leftRoom,rightRoom);
 const minW=2*pad+Math.max(2*ui.hit+gap,180*unit),idealW=Math.max(minW,2*ui.footerButtonWidth+gap+2*pad);
 const w=Math.min(idealW,bounds.right-bounds.left,sideRoom>=minW?sideRoom:Infinity),inner=w-2*pad;
 const card=hud.node('EquipmentPropertyCard',layer,0,0,w,1);card.addComponent(BlockInputEvents);
 const place=(h:number)=>{
  const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
  const openRight=rightRoom>=w&&(leftRoom<w||point.x>=origin.x);
  let cx=openRight?point.x+halfSlot+gap+w/2:point.x-halfSlot-gap-w/2,cy=point.y+halfSlotY-h/2;
  if(sideRoom<w){cx=point.x;cy=point.y<origin.y?point.y+halfSlotY+gap+h/2:point.y-halfSlotY-gap-h/2;}
  card.setPosition(clamp(cx,bounds.left+w/2,bounds.right-w/2),clamp(cy,bounds.bottom+h/2,bounds.top-h/2));
  card.getComponent(UITransform)!.setContentSize(w,h);
  UiSkin.panel(card,w,h,C.background,'panel',false,D.frame.pixelScaleLogical*ratio*.72);
 };
 return {card,inner,gap,close,place,maxHeight:bounds.top-bounds.bottom};
}

/** Inspect in place. The underlying sheet, filters and all scroll offsets stay mounted. */
export function showEquipmentPropertyCard(ui:RpgPanel,inlay:Node,item:ItemDef,target?:EquipmentSlot){
 const {hud,game,scale:u}=ui,s=game.state,iv=game.itemView(item.id);
 const worn=target&&s.equipment[target]===item.id?target:(Object.keys(EQUIPMENT_SLOT_NAMES) as EquipmentSlot[]).find(slot=>s.equipment[slot]===item.id);
 const change=game.equipmentChange(item.id,target),fit=professionAcceptsItem(s.combat.family,item.id);
 const removeSlot=worn&&(!target||target===worn)?worn:undefined,removal=removeSlot?game.equipmentRemoval(item.id,removeSlot):undefined;
 const forge=itemForgingView(s,item.id)!,gems=itemGemView(s,item.id),base=equipmentBasePresentation(item,s.progression.level,iv.acquisitionSource);
 const rows=base.stats.filter(row=>!['等级要求','最大生命','护甲'].includes(row.label));
 if(iv.maxHp)rows.push({label:'最大生命',value:'+'+Number(iv.maxHp.toFixed(1))});
 if(iv.armor)rows.push({label:'护甲',value:'+'+Number(iv.armor.toFixed(1))});
 rows.push({label:'强化等级',value:`＋${forge.rank} / ＋${forge.cap}`});
 if(gems.eligible)rows.push({label:'宝石孔',value:`${gems.sockets.slice(0,gems.opened).filter(Boolean).length} 已镶 · ${gems.opened} / ${gems.capacity} 已开`});
 const notes=[...forge.affixes.map(forgingAffixText),...gems.sockets.slice(0,gems.opened).flatMap(g=>g?[gemName(g.tier)+' · '+gemValueText(g.stat,g.tier,g.units)]:[]),
  base.description].filter(Boolean).join('\n');
 const {card,inner,gap,close,place,maxHeight}=backpackPropertyCard(ui,inlay);
 const lineH=Math.max(18*u,ui.minFont*1.4),rowH=Math.max(21*u,ui.minFont*1.65);
 const hint=removal&&!removal.available?removal.reason:undefined;
 const headH=Math.max(82*u,lineH*3+14*u),footH=ui.hit+4*u+(hint?lineH:0);
 const note=notes?ui.text(card,notes,0,0,inner,22*u,C.muted,13*u):undefined;
 if(note){note.horizontalAlign=Label.HorizontalAlign.LEFT;note.verticalAlign=Label.VerticalAlign.TOP;note.overflow=Label.Overflow.RESIZE_HEIGHT;note.updateRenderData(true);}
 const noteH=note?.node.getComponent(UITransform)!.height??0,rowsH=rows.length*rowH,scrollH=rowsH+(note?noteH+16*u:0)+4*u;
 const h=Math.min(maxHeight,headH+scrollH+footH+10*u),bodyH=h-headH-footH-10*u;
 place(h);
 const w=card.getComponent(UITransform)!.width;
 const top=h/2,left=-inner/2,quality=F.color(qualityFeedbackRole(item.quality));
 // One static mesh, with the item's rarity strongest at the top lip.
 const wash=hud.node('PropertyRarityWash',card,0,0,w,headH).addComponent(CompactGraphics);
 const inset=4*u,band=headH/24;
 for(let i=0;i<24;i++){wash.fillColor=new Color(quality.r,quality.g,quality.b,Math.round(68*(1-i/24)**1.4));
  wash.rect(-w/2+inset,top-inset-(i+1)*band,w-2*inset,band);wash.fill();}
 const artSize=headH-12*u,art=hud.node('PropertyItemArt',card,(inner-artSize)/2,top-headH/2,artSize,artSize);
 EquipmentArt.slotIcon(art,item,artSize,artSize);
 const nameW=inner-artSize-gap,nameX=left+nameW/2,titleY=top-headH/2+lineH;
 const caption=(name:string,value:string,y:number,height:number,color:Color,size:number)=>{
  const l=ui.text(card,value,nameX,y,nameW,height,color,size*u);l.node.name=name;l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;l.horizontalAlign=Label.HorizontalAlign.LEFT;return l;};
 caption('PropertyItemName',iv.name,titleY,lineH*1.32,item.quality==='普通'?C.ink:quality,D.sheetDetail.title);
 caption('PropertyItemType',`${item.quality} · ${equipmentTypeName(item)} · Lv${item.requiredLevel??1}`,top-headH/2,lineH,C.muted,13);
 const status=worn?'已穿戴 · '+EQUIPMENT_SLOT_NAMES[worn]:!fit?'其他职业':!change.available?equipmentChangeReason(change):'可穿戴';
 caption('PropertyItemStatus',item.exclusiveFamily?COMBAT_LOADOUTS[item.exclusiveFamily].name+'专属 · '+status:status,top-headH/2-lineH,lineH,worn?F.color('state.selected'):C.ink,13);
 P.rule(ui,card,0,top-headH,inner/u);
 const content=ui.scroll(card,0,top-headH-4*u-bodyH/2,inner,bodyH,scrollH);content.name='PropertyStats';
 rows.forEach(({label,value},i)=>{
  const y=-(i+.5)*rowH,l=ui.text(content,label,-inner*.26,y,inner*.48,rowH,C.muted,13*u),r=ui.text(content,value,inner*.24,y,inner*.52,rowH,C.ink,(i===0?18:15)*u);
  l.horizontalAlign=Label.HorizontalAlign.LEFT;r.horizontalAlign=Label.HorizontalAlign.RIGHT;l.enableWrapText=r.enableWrapText=false;
 });
 if(note){P.rule(ui,content,0,-rowsH-4*u,inner/u);note.node.parent=content;note.node.setPosition(0,-rowsH-12*u-noteH/2);}
 const action=(route:string)=>{close();hud.actions.click(route);};
 const bottom=-h/2+ui.hit/2+4*u,half=Math.min(ui.footerButtonWidth,(inner-gap)/2),first=-(half+gap)/2,second=first+half+gap;
 P.rule(ui,card,0,-h/2+footH+4*u,inner/u);
 if(hint){const l=ui.text(card,hint,0,bottom+(ui.hit+lineH)/2,inner,lineH,C.muted,12*u);l.node.name='PropertyActionHint';l.horizontalAlign=Label.HorizontalAlign.CENTER;l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;}
 const manage='inventory-inspect:'+item.id+(target?':'+target:'');
 ui.button(card,'装备详情',first,bottom,half,'property:details',true,false,ui.hit,()=>action(manage),'footer');
 if(removeSlot&&removal){
  ui.button(card,equipmentText('remove.action'),second,bottom,half,'property:unequip',removal.available,false,ui.hit,()=>action('unequip:'+item.id+':'+removeSlot),'primary');
 }else{
  const equip=fit&&change.available,label=equip?(item.kind==='ring'?'戴到'+EQUIPMENT_SLOT_NAMES[change.slot]:'穿戴装备'):!fit?'切换职业':'暂不可穿戴';
  ui.button(card,label,second,bottom,half,'property:equip',equip||!fit,false,ui.hit,()=>action(!fit?'profession-for:'+item.id:'equip:'+item.id+':'+change.slot),'primary');
 }
}
