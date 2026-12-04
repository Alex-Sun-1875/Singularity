import {BlockInputEvents,ButtonComponent as Button,Color,Label,Node,UITransform} from 'cc';
import type {Hud} from '../../app/Hud';
import type {RpgPanel} from '../../shared/ui/RpgPanel';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {itemForgingView} from '../../crafting/common/EquipmentForging';
import {forgingAffixText} from '../../crafting/data/EquipmentForging';
import {itemGemView} from '../../gems/common/GemWorkshop';
import {gemName,gemValueText} from '../../gems/data/Gems';
import {professionAcceptsItem} from '../../progression/common/CombatLoadouts';
import {bonusText,itemGearBonus} from '../common/EquipmentDice';
import {equipmentWeaponStrength,type EquipmentSlot,type ItemDef} from '../data/Equipment';
import {equipmentChangeReason} from '../locales';
import {EquipmentArt} from './EquipmentArt';
import {equipmentBasePresentation,EQUIPMENT_SLOT_NAMES,equipmentTypeName} from './EquipmentPresentation';

const openCards=new WeakMap<Hud,()=>void>();
export function dismissEquipmentPropertyCard(hud:Hud){
 const close=openCards.get(hud);if(!close)return false;close();return true;
}

/** Inspect in place. The underlying sheet, filters and all scroll offsets stay mounted. */
export function showEquipmentPropertyCard(ui:RpgPanel,anchor:Node,inlay:Node,item:ItemDef,target?:EquipmentSlot){
 const {hud,game,scale:u}=ui,s=game.state,iv=game.itemView(item.id);
 const worn=target&&s.equipment[target]===item.id?target:(Object.keys(EQUIPMENT_SLOT_NAMES) as EquipmentSlot[]).find(slot=>s.equipment[slot]===item.id);
 const change=game.equipmentChange(item.id,target),fit=professionAcceptsItem(s.combat.family,item.id);
 const forge=itemForgingView(s,item.id)!,gems=itemGemView(s,item.id),base=equipmentBasePresentation(item,s.progression.level,iv.acquisitionSource);
 const rows=base.stats.filter(row=>!['等级要求','最大生命','护甲'].includes(row.label));
 if(item.slot==='weapon')rows.unshift({label:'武器强度',value:String(equipmentWeaponStrength(item.id,s.progression.level))});
 if(iv.maxHp)rows.push({label:'最大生命',value:'+'+Number(iv.maxHp.toFixed(1))});
 if(iv.armor)rows.push({label:'护甲',value:'+'+Number(iv.armor.toFixed(1))});
 rows.push({label:'强化等级',value:`＋${forge.rank} / ＋${forge.cap}`});
 if(gems.eligible)rows.push({label:'宝石孔',value:`${gems.sockets.slice(0,gems.opened).filter(Boolean).length} 已镶 · ${gems.opened} / ${gems.capacity} 已开`});
 const notes=[...forge.affixes.map(forgingAffixText),...gems.sockets.slice(0,gems.opened).flatMap(g=>g?[gemName(g.tier)+' · '+gemValueText(g.stat,g.tier,g.units)]:[]),
  bonusText(itemGearBonus(s,item.id)),base.description].filter(Boolean).join('\n');
 dismissEquipmentPropertyCard(hud);
 const layer=hud.node('EquipmentPropertyOverlay',hud.modal,0,0,hud.width,hud.height);
 const shade=hud.node('EquipmentPropertyBackdrop',layer,0,0,hud.width,hud.height),ink=shade.addComponent(CompactGraphics);
 ink.fillColor=new Color(C.dark.r,C.dark.g,C.dark.b,88);ink.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);ink.fill();
 shade.addComponent(BlockInputEvents);shade.addComponent(Button).transition=Button.Transition.NONE;
 const highlight=P.art(ui,inlay,'selection-inlay',0,0,inlay.getComponent(UITransform)!.width/u,inlay.getComponent(UITransform)!.height/u).node;
 highlight.setSiblingIndex(0);
 const close=()=>{openCards.delete(hud);hud.modalDisposers.delete(close);highlight.destroy();layer.active=false;layer.destroy();};
 openCards.set(hud,close);hud.modalDisposers.add(close);shade.on(Button.EventType.CLICK,close);

 const w=Math.min(312*u,ui.width-2*ui.gap),pad=17*u,inner=w-2*pad,ratio=ui.hit/D.interaction.hitLogical;
 const rowH=Math.max(24*u,ui.minFont*1.75),headH=Math.max(78*u,ui.hit+16*u),footH=ui.hit+10*u;
 const card=hud.node('EquipmentPropertyCard',layer,0,0,w,1);card.addComponent(BlockInputEvents);
 const note=notes?ui.text(card,notes,0,0,inner,22*u,C.muted,13*u):undefined;
 if(note){note.horizontalAlign=Label.HorizontalAlign.LEFT;note.verticalAlign=Label.VerticalAlign.TOP;note.overflow=Label.Overflow.RESIZE_HEIGHT;note.updateRenderData(true);}
 const noteH=note?.node.getComponent(UITransform)!.height??0,rowsH=rows.length*rowH,scrollH=rowsH+(note?noteH+18*u:0)+4*u;
 // Align to the top of the sheet columns. Taller cards extend to the lower lip
 // and scroll internally, leaving the page title and tabs unobstructed.
 const desiredH=headH+footH+scrollH+12*u;
 const h=desiredH<=ui.bodyHeight?desiredH:ui.bodyTop+ui.height/2-8*u,bodyH=h-headH-footH-12*u;
 const shell=ui.panel.parent!,align=anchor.worldPosition.x>ui.panel.worldPosition.x?-1:1;
 card.setPosition(shell.position.x+align*((ui.width-w)/2-10*u),shell.position.y+ui.bodyTop-h/2);
 card.getComponent(UITransform)!.setContentSize(w,h);UiSkin.panel(card,w,h,C.background,'panel',false,D.frame.pixelScaleLogical*ratio,D.frame.asset);
 const top=h/2,left=-inner/2;
 const art=hud.node('PropertyItemArt',card,left+24*u,top-headH/2,48*u,48*u);EquipmentArt.icon(art,item,48*u,48*u);
 const titleLeft=left+57*u,titleRight=w/2-ui.hit-8*u,titleW=titleRight-titleLeft;
 const title=ui.text(card,iv.name,titleLeft+titleW/2,top-headH/2+16*u,titleW,27*u,F.color(qualityFeedbackRole(item.quality)),18*u);
 title.node.name='PropertyItemName';title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;title.horizontalAlign=Label.HorizontalAlign.LEFT;
 const meta=ui.text(card,`${item.quality} · ${equipmentTypeName(item)} · Lv${item.requiredLevel??1}`,titleLeft+titleW/2,top-headH/2-5*u,titleW,19*u,C.muted,12*u);
 meta.enableWrapText=false;meta.horizontalAlign=Label.HorizontalAlign.LEFT;meta.overflow=Label.Overflow.SHRINK;
 GoldPanelHeader.attach(card,{width:w,unit:ratio,centerY:top-headH/2,hit:ui.hit,viewport:hud,action:'property:close',inset:4*u},close);
 P.rule(ui,card,0,top-headH,inner/u+8);
 const content=ui.scroll(card,0,top-headH-5*u-bodyH/2,inner,bodyH,scrollH);content.name='PropertyStats';
 rows.forEach(({label,value},i)=>{
  const y=-(i+.5)*rowH,l=ui.text(content,label,-inner*.26,y,inner*.48,rowH,C.muted,13*u),r=ui.text(content,value,inner*.24,y,inner*.52,rowH,C.ink,15*u);
  l.horizontalAlign=Label.HorizontalAlign.LEFT;r.horizontalAlign=Label.HorizontalAlign.RIGHT;l.enableWrapText=r.enableWrapText=false;
 });
 if(note){P.rule(ui,content,0,-rowsH-4*u,inner/u);note.node.parent=content;note.node.setPosition(0,-rowsH-12*u-noteH/2);}
 const action=(route:string)=>{close();hud.actions.click(route);};
 const bottom=-h/2+footH/2+2*u,half=(inner-ui.gap)/2;
 const status=worn?'已穿戴 · '+EQUIPMENT_SLOT_NAMES[worn]:!fit?'其他职业':!change.available?equipmentChangeReason(change):'可穿戴';
 const manage='inventory-inspect:'+item.id+(target?':'+target:'');
 ui.button(card,'装备详情',-(half+ui.gap)/2,bottom,half,'property:details',true,false,ui.hit,()=>action(manage),'footer');
 if(worn&&(!change.available||!fit)){
  ui.button(card,'同部位装备',(half+ui.gap)/2,bottom,half,'property:alternatives',true,false,ui.hit,()=>action('inventory-slot:'+worn),'primary');
 }else{
  const equip=fit&&change.available,label=equip?(item.kind==='ring'?'戴到'+EQUIPMENT_SLOT_NAMES[change.slot]:'穿戴装备'):!fit?'切换职业':'暂不可穿戴';
  ui.button(card,label,(half+ui.gap)/2,bottom,half,'property:equip',equip||!fit,false,ui.hit,()=>action(!fit?'profession-for:'+item.id:'equip:'+item.id+':'+change.slot),'primary');
 }
 // Keep the wearing state independent from rarity, selection and the item name.
 const statusText=ui.text(card,status,titleLeft+titleW/2,top-headH/2-23*u,titleW,18*u,worn?F.color('state.selected'):C.muted,12*u);
 statusText.horizontalAlign=Label.HorizontalAlign.LEFT;statusText.enableWrapText=false;statusText.overflow=Label.Overflow.SHRINK;
}
