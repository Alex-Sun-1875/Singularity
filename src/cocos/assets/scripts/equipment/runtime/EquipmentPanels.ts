import {attackRangeText,ELEMENTS,playerDamageTakenMultiplier,defensePenetration,defenseRating} from '../../data/combat/CombatBalance';
import {attributeValue,characterStats} from '../common/CharacterStats';
import {showCharacterBonuses} from './CharacterBonusPanel';
import {resourceProfile} from '../../combat/common/ClassResource';
import {Label,Node,ScrollView,TransformBit,UITransform,Vec2} from 'cc';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import type {GameSession} from '../../core/GameSession';
import {ATTRIBUTES,type Attribute} from '../../progression/common/Progression';
import {EQUIPMENT,equipmentGrowthStats,equipmentWeaponStrength,equipmentAttackRange,isEpicOrHigher,type EquipmentSlot,type ItemDef} from '../../data/equipment/Equipment';
import {STAR_BRACERS} from '../../data/equipment/FieldQuestEquipment';
import {EquipmentArt} from './EquipmentArt';
import {showEquipmentPropertyCard} from './EquipmentPropertyCard';
import {mountHomewardRing} from './HomewardRingDisplay';
import {equippedDefense,equippedPenetration,itemResistance} from '../common/EquipmentDice';
import {equipmentAfterChange} from '../common/EquipmentChange';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {itemForgingView} from '../../crafting/common/EquipmentForging';
import {forgingAffixText} from '../../data/crafting/EquipmentForging';
import {EQUIPMENT_SLOT_ICONS,EQUIPMENT_SLOT_NAMES,equipmentTypeName,equipmentBasePresentation} from './EquipmentPresentation';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {equipmentIconFrame} from './EquipmentIconFrame';
import type {Hud} from '../../app/Hud';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import {equipmentText as et,equipmentChangeReason} from '../locales';
import {COMBAT_LOADOUTS,professionAcceptsItem} from '../../progression/common/CombatLoadouts';
import {preparationText as pt} from '../../progression/locales';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PreparationControls as Controls} from '../../shared/ui/PreparationControls';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';
import {itemGemView} from '../../gems/common/GemWorkshop';
import {gemName,gemValueText} from '../../data/gems/Gems';
type Filter='all'|'weapon'|'armor'|'jewelry';
type View={selected:string;filter:Filter;scope:'current'|'all';inspecting?:boolean;overviewScroll?:number;scroll?:number;slot?:EquipmentSlot;equipmentNotice?:string;preparing?:string;draft?:Record<Attribute,number>;token?:string;notice?:string};
const views=new WeakMap<GameSession,View>();
export const isBackpackPage=(menu:string)=>menu==='inventory'||menu==='equipment'||menu==='inventory-supplies'||menu==='inventory-materials'||menu==='inventory-chests'||menu.startsWith('inventory-chests:')||menu==='inventory-maps';
const names:Record<Attribute,string>={strength:'力量',dexterity:'敏捷',intellect:'智力',vitality:'体质'};
function state(g:GameSession){let v=views.get(g);if(!v){v={selected:g.state.equipment.weapon,filter:'all',scope:'all'};views.set(g,v);}return v;}
export function beginEquipmentVisit(g:GameSession){const v=state(g);v.scope='all';v.inspecting=false;v.overviewScroll=0;v.scroll=0;v.filter='all';v.slot=undefined;v.selected=g.state.equipment.weapon;v.equipmentNotice='';}
export function selectEquipmentSocket(g:GameSession,slot:string){if(!Object.prototype.hasOwnProperty.call(EQUIPMENT_SLOT_NAMES,slot))return;const v=state(g),key=slot as EquipmentSlot;v.slot=key;v.inspecting=false;v.overviewScroll=0;v.scroll=0;v.selected=g.state.equipment[key]??'';v.filter=key==='weapon'||key==='offhand'?'weapon':key.startsWith('ring')||key==='necklace'?'jewelry':'armor';v.equipmentNotice='';}
export function selectEquipmentCategory(g:GameSession,filter:string){if(!['all','weapon','armor','jewelry'].includes(filter))return;const v=state(g);v.filter=filter as Filter;v.overviewScroll=0;v.scroll=0;v.slot=undefined;v.selected='';v.equipmentNotice='';}
export function inspectEquipmentInBag(g:GameSession,id:string){
 if(!g.state.inventory[id]||!EQUIPMENT[id]||EQUIPMENT[id].kind==='spell')return;
 const v=state(g);if(!backpackItems(g,v).includes(id)){selectEquipmentCategory(g,'all');v.scope='all';}
 v.selected=id;v.inspecting=true;v.scroll=0;v.equipmentNotice='';
}
export function discardAttributePreview(g:GameSession){const v=views.get(g);if(v){delete v.draft;delete v.token;delete v.notice;}}
export function recordEquipmentChange(g:GameSession,id:string,notice:string){const v=state(g);v.selected=id;v.equipmentNotice=notice;}
export function recordEquipmentPreparing(g:GameSession,id?:string){state(g).preparing=id;}
function text(ui:RpgPanel,value:string,x:number,y:number,w:number,h:number,size=14,color=C.ink){return ui.text(ui.panel,value,ui.x(x),ui.y(y),w*ui.scale,h*ui.scale,color,size*ui.scale);}
const percentText=(value:number)=>`${(value*100).toFixed(1)}%`;
const reductionText=(rating:number)=>percentText(1-playerDamageTakenMultiplier(rating));
function characterLoadout(ui:RpgPanel,center:Node,filterSlot?:EquipmentSlot,beforeInspect?:()=>void){
 const {game,hud,scale:u}=ui,layout=D.characterSheet,compact=!ui.referenceLayout;
 const rect=center.getComponent(UITransform)!,gap=compact?ui.gap:3*u,fullWidth=rect.width,fullHeight=rect.height;
 const fourAcross=4*ui.hit+3*ui.gap,fourHigh=4*ui.hit+3*gap;
 const width=fullWidth-(compact?Math.min(8*u,Math.max(2*u,fullWidth-fourAcross)):8*u);
 const h=fullHeight-(compact?Math.min(8*u,Math.max(2*u,fullHeight-fourHigh)):8*u);
 const stageW=fullWidth/u-4,stageH=fullHeight/u-4;
 const captionH=compact?0:Math.max(layout.slotCaption*u,ui.minFont)*D.typography.lineHeight+2*u;
 const naturalFigure=P.characterFigureWidth(stageW,stageH)*u;
 const besideWidth=(width-naturalFigure-2*ui.gap-4*u)/4;
 const rowBudget=(h-3*gap)/4;
 const w=compact?Math.min(D.compactSheet.socketFaceLogical*ui.hit/D.interaction.hitLogical,rowBudget,Math.max(ui.hit,besideWidth)):Math.max(ui.hit,layout.railWidth*u);
 const maxFace=compact?w-2*u:D.sheetDetail.skillIcon*u;
 const rowH=compact?w:Math.min(rowBudget,Math.max(ui.hit,maxFace+captionH));
 const face=Math.min(maxFace,w-2*u,rowH-captionH)*(compact?D.compactSheet.equipmentIconScale:1),step=rowH+gap;
 // On a narrow phone the weapon sockets can share the lowest row beneath the
 // boots. Keep the figure and the painted pedestal on the same centre line.
 const sharedRow=compact&&width+.001*u>=4*w+3*ui.gap;
 const floor=sharedRow&&besideWidth<w?(stageH-h/u)/2+rowH/u+2:0;
 const {figureWidth}=P.characterStage(ui,center,0,0,stageW,stageH,floor);
 // Move both hand slots together with their hit areas and keep the pair symmetric.
 const handInset=compact?Math.min(ui.gap/2,Math.max(0,(w-face)/2)):0;
 const socket=(host:Node,slot:EquipmentSlot,x:number,y:number,w:number,rowH:number,face:number,faceY=captionH/2)=>{
  const item=EQUIPMENT[game.state.equipment[slot]??''];
  const btn=ui.button(host,'',x,y,w,'inventory-slot:'+slot,true,false,rowH,()=>{
   beforeInspect?.();
   if(item)showEquipmentPropertyCard(ui,frame.content,item,slot);
   else hud.actions.click('inventory-slot:'+slot);
  },'catalog');
  const frame=equipmentIconFrame(btn,face,face,{scale:u,quality:item?.quality,selected:filterSlot===slot,appearance:'preparation',wornRadius:compact?D.compactSheet.equipmentCornerRadiusLogical*ui.logicalPixel:undefined});
  frame.host.setPosition(0,faceY);
  if(item)EquipmentArt.slotIcon(frame.content,item,face-4*u,face-4*u);
  else if(slot==='offhand')P.art(ui,frame.content,'empty-offhand',0,0,face*.78/u,face*.78/u);
  else UiSkin.sprite(frame.content,'ui/icons/'+EQUIPMENT_SLOT_ICONS[slot],face*.64,face*.64,F.color('text.disabled',180));
  if(!compact){
   const caption=sheetLabel(ui,btn,EQUIPMENT_SLOT_NAMES[slot],0,-(face+2*u)/2,w,layout.slotCaption,filterSlot===slot?F.color('state.selected'):item?C.ink:C.muted);
   caption.enableOutline=true;caption.outlineColor=C.dark;caption.outlineWidth=u;
  }
 };
 const armour:EquipmentSlot[]=['head','chest','hands','feet'],jewellery:EquipmentSlot[]=['necklace','ringLeft','ringRight'];
 const desired=Math.max((figureWidth+w)/2+3*u,(w+ui.gap)/2,width*D.dressingRoom.weaponOffset);
 const offset=Math.min(sharedRow?(width-3*w)/2-ui.gap:(width-w)/2,desired);
 const railBottom=!sharedRow&&offset>width/2-1.5*w-ui.gap?rowH+ui.gap:0;
 const topMargin=(fullHeight-h)/2,armourLift=compact?Math.min(topMargin,D.compactSheet.bootLiftLogical*ui.hit/D.interaction.hitLogical)+ui.wornSocketRise:0;
 const slack=(rowH-face)/2,firstArmour=Math.max(-slack,-armourLift),faceStep=(slack-firstArmour)/(armour.length-1);
 const rail=(slots:EquipmentSlot[],side:number)=>{
  const railH=slots.length*step-gap,x=side*(width-w)/2;
  const railY=compact?(h-railH)/2:railBottom/2;
  const lift=side<0?armourLift:Math.min(armourLift,topMargin);
  const content=hud.node(side<0?'ArmourSockets':'JewellerySockets',center,x,railY+lift+railH/2,w,railH);
  content.getComponent(UITransform)!.setAnchorPoint(.5,1);
  // Both columns use the head-to-boots pitch. Align the jewellery to those rows
  // as far as its full touch targets and the portrait's top edge allow.
  const first=side<0?firstArmour:Math.min(firstArmour+armourLift-lift,slack-(slots.length-1)*faceStep);
  slots.forEach((slot,i)=>{
   const faceY=compact?first+i*faceStep:captionH/2;
   socket(content,slot,0,-rowH/2-i*step,w,rowH,face,faceY);
  });
 };
 rail(armour,-1);rail(jewellery,1);
 const handX=Math.max((w+ui.gap)/2,offset-handInset);
 const dock=hud.node('WeaponSockets',center,0,(-h+rowH)/2,2*handX+w,rowH);
 socket(dock,'weapon',-handX,0,w,rowH,face);socket(dock,'offhand',handX,0,w,rowH,face);
}
function wornSheetLayout(ui:RpgPanel){
 const minimumSideWidth=(D.inventory.columns*ui.hit+(D.inventory.columns-1)*ui.gap)/ui.scale+12;
 const {info,portrait,side}=D.characterSheet;
 // The boots and both hand slots share the bottom row. Reserve four touch
 // targets in both axes. On short displays only the portrait enters the footer.
 const minimum=4*ui.hit+3*ui.gap+2*ui.scale;
 const extra=ui.referenceLayout?0:Math.max(0,minimum/ui.scale-portrait[1]);
 const bottom=ui.referenceLayout?ui.bodyBottom:Math.min(ui.bodyBottom,ui.bodyTop-minimum);
 const middleWidth=portrait[1]+extra,sideWidth=side[1]-extra/2;
 // Widen the backpack rail before wrapping its filters. Leave room for all
 // four touch targets in the shared equipment portrait.
 const sideTransfer=Math.min(Math.max(0,minimumSideWidth-sideWidth),Math.max(0,middleWidth-minimum/ui.scale));
 const middle=[portrait[0]-extra/2,middleWidth-sideTransfer] as const;
 const footerSpace=bottom<ui.bodyBottom?{center:{left:ui.x(middle[0])-ui.gap,right:ui.x(middle[0]+middle[1])+ui.gap}}:undefined;
 return {info:[info[0],info[1]-extra/2] as const,portrait:middle,side:[side[0]+extra/2-sideTransfer,sideWidth+sideTransfer] as const,bottom,footerSpace};
}
function sheetColumn(ui:RpgPanel,position:readonly [number,number],name:string,bottom=ui.bodyBottom){
 const panel=ui.column(...position,name,bottom);
 Controls.cardBackground(ui,panel,position[1],(ui.bodyTop-bottom)/ui.scale);return panel;
}
function sheetLabel(ui:RpgPanel,parent:Node,value:string,x:number,y:number,w:number,size:number,color=C.ink){
 const u=ui.scale,label=ui.text(parent,value,x,y,w,(size+6)*u,color,size*u);
 label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;return label;
}
/** Shared by the character and backpack sheets. Row geometry is in artwork units. */
function characterSummary(ui:RpgPanel,left:Node,p:ReturnType<GameSession['progressionView']>,sheet?:{primary:Attribute;switches:((current:boolean)=>void)[]}){
 const {game,scale:u}=ui,s=game.state,layout=D.characterSheet,bag=!sheet;
 const leftW=left.getComponent(UITransform)!.width/u,plate=layout.nameplate,plateW=leftW-2*plate.inset,plateY=plate.top+plate.height/2;
 const classY=plate.top+plate.height+12,barY=classY+19,ruleY=barY+13,headingY=ruleY+12;
 const w=leftW-20,h=ui.bodyHeight/u,rowsTop=headingY+12;
 const bottomInset=35;
 // Reserve the attack and armour line before enabling scrolling on shorter screens.
 const compact=h-rowsTop-bottomInset<4*layout.attributeRowMin+12,gap=compact?2:4;
 const rowH=Math.max(compact?D.typography.number+5:layout.attributeRowMin,Math.min(layout.attributeRowMax,(h-rowsTop-bottomInset-3*gap)/4));
 const end=rowsTop+4*rowH+3*gap,stats=ui.scroll(left,0,0,plateW*u,ui.bodyHeight,(end+34)*u,2*u);
 const label=(value:string,x:number,y:number,width:number,size:number,color=C.ink)=>sheetLabel(ui,stats,value,x*u,-y*u,width*u,size,color);
 P.art(ui,stats,'identity',0,-plateY*u,plateW,plate.height,true);
 const name=pt('hero',{name:game.heroName,level:p.level});
 label(name+(bag?'':'  ›'),0,plateY,plateW-2*D.identity.textInset,plate.font).overflow=Label.Overflow.SHRINK;
 if(!bag)ui.button(stats,'',0,-ui.hit/2,plateW*u,'name:edit',true,false,ui.hit,undefined,'catalog');
 const job=label(pt(`name.${s.combat.family}`),bag?0:-32,classY,bag?w:w-76,D.sheetDetail.body,F.color(D.colorRoles.selected));
 if(!bag){job.horizontalAlign=Label.HorizontalAlign.LEFT;job.overflow=Label.Overflow.SHRINK;}
 const capped=p.level>=p.maxLevel;
 ui.progress(stats,0,-barY*u,(w-12)*u,14*u,bag?(capped?1:p.xp):s.player.hp,bag?(capped?1:p.xpToNext):s.player.maxHp,!bag);
 label(bag?(capped?'等级已满':`经验 ${p.xp} / ${p.xpToNext}`):`${Math.ceil(s.player.hp)} / ${s.player.maxHp}`,0,barY,w-14,D.typography.small);
 P.rule(ui,stats,0,-ruleY*u,w);
 label(pt('sheet.core'),-w/4+(bag?0:7),headingY,w/2,D.typography.rowTitle).horizontalAlign=Label.HorizontalAlign.LEFT;
 const points=P.badge(ui,stats,pt('sheet.unspent',{points:p.unspentPoints}),(w/2-32)*u,-(bag?headingY:classY)*u,64,'gold');
 points.getComponentInChildren(Label)!.overflow=Label.Overflow.SHRINK;
 const primary=sheet?.primary??resourceProfile(s).attribute;
 ATTRIBUTES.forEach((key,i)=>{
  const y=rowsTop+rowH/2+i*(rowH+gap),iconH=Math.min(rowH-2,layout.attributeIcon);
  P.art(ui,stats,'attribute-row',0,-y*u,w,rowH,true);
  P.art(ui,stats,'attribute-'+key,(-w/2+23)*u,-y*u,layout.attributeIcon,iconH,'contain');
  if(sheet){
   if(key===primary){
    const x=(-w/2+5)*u,mark=ui.hud.node('PrimaryAttribute',stats,x,-y*u,16*u,18*u);
    const ink=mark.addComponent(CompactGraphics);
    ink.fillColor=C.panel;ink.strokeColor=C.gold;ink.lineWidth=u;
    ink.roundRect(-7.5*u,-9*u,15*u,18*u,3*u);ink.fill();ink.stroke();
    label(pt('sheet.primary'),x/u,y,16,12,C.goldLight).overflow=Label.Overflow.SHRINK;
   }
   const name=label(names[key],-w/2+57,y,40,D.typography.rowTitle,key===primary?C.goldLight:C.ink);
   name.horizontalAlign=Label.HorizontalAlign.LEFT;name.overflow=Label.Overflow.SHRINK;
   const amount=attributeValue(p.baseAttributes[key],p.attributes[key]);
   sheet.switches.push(Controls.statAmount(ui,stats,amount,(w/2-12)*u,-y*u,(w-90)*u,rowH*u,16*u,true));
   return;
  }
  label(names[key],-w/2+66,y,44,D.typography.rowTitle).horizontalAlign=Label.HorizontalAlign.LEFT;
  const bonus=p.equipmentAttributes[key],tag=[key===primary?pt('attribute.primary'):'',bonus?`+${bonus}`:''].filter(Boolean).join(' · ');
  if(tag){
   const tagStart=86,tagEnd=w-42;
   const sub=label(tag,(-w+tagStart+tagEnd)/2,y,tagEnd-tagStart,D.typography.small,F.color(D.colorRoles.selected));
   sub.horizontalAlign=Label.HorizontalAlign.LEFT;sub.overflow=Label.Overflow.SHRINK;
  }
  label(String(p.attributes[key]),w/2-22,y,36,D.typography.sideTab).horizontalAlign=Label.HorizontalAlign.RIGHT;
 });
 P.rule(ui,stats,0,-(end+5)*u,w);
 if(bag){
  label(`攻击 ${attackRangeText(p.attackPower)}`,-w/4,end+20,w/2,D.sheetDetail.body);
  label(`护甲 ${Number(p.defense.armor.toFixed(1))}`,w/4,end+20,w/2,D.sheetDetail.body);
 }else{
  let current=false;
  const mode=label(pt('current'),w/4,headingY,w/2-12,D.typography.small,C.muted);
  mode.horizontalAlign=Label.HorizontalAlign.RIGHT;mode.node.active=false;
  ui.button(stats,'',0,-(rowsTop+end)*u/2,w*u,'character:values',true,false,(end-rowsTop)*u,()=>{
   current=!current;mode.node.active=current;
   for(const toggle of sheet.switches)toggle(current);
  },'catalog');
  label(resourceProfile(s).name,-w/4,end+20,w/2,D.sheetDetail.body);
  label(`${Math.floor(s.player.focus)} / ${s.player.maxFocus}`,w/4,end+20,w/2,D.sheetDetail.body,F.color(D.colorRoles.selected));
 }
}
export function renderCharacterStats(hud:Hud,game:GameSession){
 const p=game.progressionView(),s=game.state,ui=new RpgPanel(hud,game,'character','CharacterStatsPanel',true),u=ui.scale;
 const {info,portrait,side,bottom,footerSpace}=wornSheetLayout(ui);
 const left=sheetColumn(ui,info,'CharacterCoreAttributes'),center=sheetColumn(ui,portrait,'CharacterPortrait',bottom),right=sheetColumn(ui,side,'CharacterCombatOverview');
 const {primary,rows,details}=characterStats(s,p),switches:((current:boolean)=>void)[]=[];
 characterLoadout(ui,center);characterSummary(ui,left,p,{primary,switches});
 const detail=D.sheetDetail,w=side[1]-16,h=ui.bodyHeight/u;
 const label=(value:string,x:number,y:number,width:number,size:number,color=C.ink)=>sheetLabel(ui,right,value,x*u,(h/2-y)*u,width*u,size,color);
 const show=()=>showCharacterBonuses(ui,details);
 const top=label(pt('sheet.title'),-w/4,17,w/2,D.typography.rowTitle,C.goldLight);
 top.horizontalAlign=Label.HorizontalAlign.LEFT;top.isBold=true;
 label(pt('sheet.details'),w/4,17,w/2-8,14,C.gold).horizontalAlign=Label.HorizontalAlign.RIGHT;
 ui.button(right,'',0,ui.bodyHeight/2-ui.hit/2,w*u,'character:bonuses',true,false,ui.hit,show,'catalog');
 P.rule(ui,right,0,(h/2-33)*u,w);
 const count=5,skillSize=Math.min(detail.skillIcon,w/count),skillGap=Math.min(detail.skillGap,(w-count*skillSize)/(count-1));
 const buildTop=h-skillSize-30,rowsTop=36,rowsH=buildTop-rowsTop-3;
 const list=Controls.statList(ui,right,h/2-rowsTop,w,rowsH,rows,{visibleRows:7,switches});
 const viewH=list.parent!.getComponent(UITransform)!.height;
 ui.button(list,'',0,-viewH/2,w*u,'character:bonus-rows',true,false,viewH,show,'catalog');
 P.rule(ui,right,0,(h/2-buildTop)*u,w);
 label('当前构筑',-w/4,buildTop+13,w/2,D.typography.rowTitle).horizontalAlign=Label.HorizontalAlign.LEFT;
 const experience=label(p.level>=p.maxLevel?'等级已满':`经验 ${p.xp} / ${p.xpToNext}`,w/4,buildTop+13,w/2,D.typography.small,C.muted);
 experience.horizontalAlign=Label.HorizontalAlign.RIGHT;experience.overflow=Label.Overflow.SHRINK;
 [...s.combat.activeSlots,s.combat.ultimate].slice(0,count).forEach((id,i)=>{
  if(id)Controls.icon(ui,right,'ui/combat-relief/'+COMBAT_SKILL_ICONS[id],(i-(count-1)/2)*(skillSize+skillGap)*u,(-h/2+5+skillSize/2)*u,skillSize,'PreparationSkillIcon:'+id);
 });
 ui.footer(game.equipmentAvailability().reason,[{label:'背包',action:'inventory'},{label:'属性加点',action:'allocation:attributes',primary:true},{back:true,label:'返回旅途',action:'close'}],undefined,footerSpace);
}
/** Inventory illustrations stay in the approved painted style; world-model thumbnails remain separate. */
function equipmentTile(ui:RpgPanel,node:Node,item:ItemDef|undefined,w:number,h:number,selected=false,emptyStar=false){
 const frame=equipmentIconFrame(node,w,h,{scale:ui.scale,quality:item?.quality,selected,emptyStar,appearance:'preparation'});
 const iconSize=Math.min(w,h)-4*ui.scale;
 if(item)EquipmentArt.slotIcon(frame.content,item,iconSize,iconSize);
 return frame;
}

function homewardRingHeader(ui:RpgPanel,detail:Node,item:ItemDef,view:ReturnType<GameSession['itemView']>,rank:number,top:number,bottom:number){
 const u=ui.scale,heroHeight=Math.min(118,(bottom-top)*.43),headY=ui.y(top)-ui.bodyY;
 const caption=(parent:Node,value:string,x:number,y:number,w:number,size:number,color=C.ink)=>{
  const l=ui.text(parent,value,x*u,y*u,w*u,22*u,color,size*u);
  l.horizontalAlign=Label.HorizontalAlign.CENTER;l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;return l;
 };
 mountHomewardRing(detail,item,0,headY-(heroHeight/2+4)*u,248*u,heroHeight*u,u);
 const base=headY/u-heroHeight-4;
 caption(detail,view.name,0,base-18,242,D.sheetDetail.title,C.goldLight).node.name='EquipmentDetailTitle';
 const enhancement=rank?'+'+rank+'    ':'';
 caption(detail,`${item.quality} · ${equipmentTypeName(item)}    ${enhancement}Lv${item.requiredLevel}`,0,base-40,242,13,C.gold);
 const stats=[{label:'最大生命',value:view.maxHp,icon:'stat-life'},{label:'护甲',value:view.armor,icon:'stat-plan'}];
 stats.forEach((stat,index)=>{
  const x=index===0?-63:63,card=ui.hud.node('HomewardRingStat:'+stat.icon,detail,x*u,(base-68)*u,120*u,31*u);
  const g=card.addComponent(CompactGraphics);g.fillColor=C.button;g.roundRect(-60*u,-15.5*u,120*u,31*u,4*u);g.fill();
  P.art(ui,card,stat.icon,-43*u,0,18,18);
  const label=caption(card,stat.label,-4,0,58,12);label.horizontalAlign=Label.HorizontalAlign.LEFT;
  const value=caption(card,`+${Number(stat.value.toFixed(1))}`,37,0,42,15,C.goldLight);value.horizontalAlign=Label.HorizontalAlign.RIGHT;
 });
 return top+heroHeight+91;
}
const BACKPACK_CATEGORIES:readonly [Filter,string][]=[['all','全部'],['weapon','武器'],['armor','防具'],['jewelry','饰品']];
function backpackItems(game:GameSession,v:View){
 const s=game.state,all=v.scope==='all';
 return Object.keys(s.inventory).filter(id=>s.inventory[id]>0&&EQUIPMENT[id]&&EQUIPMENT[id].kind!=='spell').filter(id=>all||professionAcceptsItem(s.combat.family,id))
  .filter(id=>{const d=EQUIPMENT[id];return v.filter==='all'||v.filter==='weapon'&&['weapon','offhand'].includes(d.slot)||v.filter==='armor'&&d.kind==='armor'&&d.slot!=='offhand'||v.filter==='jewelry'&&['ring','necklace'].includes(d.kind);})
  .filter(id=>!v.slot||(EQUIPMENT[id].kind==='ring'?v.slot==='ringLeft'||v.slot==='ringRight':EQUIPMENT[id].slot===v.slot))
  .sort((x,y)=>{const order=(id:string)=>{const d=EQUIPMENT[id];return d.slot==='weapon'?(all&&id===s.equipment.weapon?-1:0):({head:1,chest:2,hands:3,feet:4,necklace:all?6:5,ringLeft:all?5:6,ringRight:all?5:6,offhand:7,spell:8} as Record<string,number>)[d.slot]??8;};return order(x)-order(y)||x.localeCompare(y);});
}

/** Warm the equipment shown on entry. Further rows acquire their frames when mounted. */
export function backpackEntryArt(game:GameSession){
 const v=state(game),items=backpackItems(game,v).slice(0,D.inventory.columns*4);
 if(v.inspecting&&v.selected&&!items.includes(v.selected))items.push(v.selected);
 return {items,inspecting:!!v.inspecting};
}

function mountBackpackRows(content:Node,scroll:ScrollView,count:number,columns:number,pitch:number,height:number,offset:number,mount:(index:number)=>Node){
 const cells=new Map<number,Node>(),maximum=scroll.getMaxScrollOffset().y;
 let previousStart=-1,previousEnd=-1;
 const refresh=()=>{
  const top=Math.max(0,Math.min(maximum,scroll.getScrollOffset().y));
  const start=Math.max(0,Math.floor(top/pitch)-1)*columns;
  const end=Math.min(count,(Math.ceil((top+height)/pitch)+1)*columns);
  if(start===previousStart&&end===previousEnd)return;
  previousStart=start;previousEnd=end;
  for(const [i,node] of cells)if(i<start||i>=end){node.active=false;node.removeFromParent();node.destroy();cells.delete(i);}
  for(let i=start;i<end;i++){
   let node=cells.get(i);
   if(!node){node=mount(i);cells.set(i,node);}
   node.setSiblingIndex(i-start);
  }
 };
 if(offset)scroll.scrollToOffset(new Vec2(0,Math.min(maximum,offset)),0);
 refresh();
 // Includes inertia and immediate programmatic scrolling after restoring a page.
 content.on(Node.EventType.TRANSFORM_CHANGED,(bits:TransformBit)=>{if(bits&TransformBit.POSITION)refresh();});
}

export function backpackSheet(ui:RpgPanel,slot?:EquipmentSlot,beforeInspect?:()=>void){
 const gridInset=6*ui.scale;
 const {info,portrait,side,bottom,footerSpace}=wornSheetLayout(ui);
 const left=sheetColumn(ui,info,'BackpackCharacterSummary'),center=sheetColumn(ui,portrait,'BackpackDoll',bottom),right=sheetColumn(ui,side,'BackpackItemGrid');
 characterSummary(ui,left,ui.game.progressionView());
 characterLoadout(ui,center,slot,beforeInspect);
 return {right,gridW:side[1]*ui.scale-2*gridInset,footerSpace};
}

type BackpackGrid<T>={
 name:string;
 categories:readonly (readonly [string,string])[];
 filter:string;
 select:(key:string)=>void;
 items:readonly T[];
 empty:string;
 offset?:number;
 itemId:(item:T)=>string;
 quality:(item:T)=>string;
 inspect:(item:T,inlay:Node,offset:number)=>void;
 decorate:(item:T,button:Node,content:Node,size:number,cell:number)=>void;
};

export function renderBackpackGrid<T>(ui:RpgPanel,right:Node,gridW:number,options:BackpackGrid<T>){
 const {hud,scale:u}=ui,{categories,items}=options,controlTop=ui.bodyHeight/2,step=ui.hit+ui.gap;
 const columns=Math.max(1,Math.min(D.inventory.columns,Math.floor((gridW+ui.gap+.01*u)/step)));
 const tabColumns=columns>=categories.length?categories.length:Math.min(2,columns);
 const tabW=(gridW-(tabColumns-1)*ui.gap)/tabColumns,tabRows=Math.ceil(categories.length/tabColumns);
 const toolbarHeight=tabRows*step-ui.gap;
 P.rule(ui,right,0,controlTop-toolbarHeight-2*u,gridW/u);
 categories.forEach(([key,label],i)=>{
  const current=options.filter===key,x=-gridW/2+tabW/2+(i%tabColumns)*(tabW+ui.gap),y=controlTop-ui.hit/2-Math.floor(i/tabColumns)*step;
  Controls.filterTab(ui,right,label,x,y,tabW,'inventory-category:'+key,current,()=>options.select(key));
 });
 const cell=Math.min(Math.max(ui.hit,64*u),(gridW-(columns-1)*ui.gap)/columns),pitch=cell+ui.gap,firstX=-(columns-1)*pitch/2;
 const gridTop=toolbarHeight+ui.gap,available=ui.bodyHeight-gridTop-4*u;
 const visibleRows=Math.max(1,Math.min(3,Math.floor((available+ui.gap+.01*u)/pitch)));
 const gridH=Math.max(1,Math.min(available,visibleRows*pitch-ui.gap));
 const rows=Math.max(1,Math.ceil(items.length/columns));
 // Keep the first and last resting positions aligned to complete, tappable rows.
 const grid=ui.scroll(right,0,controlTop-gridTop-available/2,gridW,gridH,rows*pitch-ui.gap);
 grid.name=options.name+'GridContent';grid.parent!.name=options.name+'GridViewport';
 const scroll=grid.parent!.parent!.getComponent(ScrollView)!;
 if(items.length)mountBackpackRows(grid,scroll,rows*columns,columns,pitch,gridH,options.offset??0,i=>{
  const item=items[i],x=firstX+i%columns*pitch,y=-cell/2-Math.floor(i/columns)*pitch,size=cell-4*u;
  if(!item){
   const node=hud.node('BackpackEmptyCell',grid,x,y,cell,cell);
   equipmentIconFrame(node,size,size,{scale:u,appearance:'preparation'});
   return node;
  }
  const button=ui.button(grid,'',x,y,cell,options.itemId(item),true,false,cell,()=>{
   options.inspect(item,frame.content,scroll.getScrollOffset().y);
  },'catalog');
  const frame=equipmentIconFrame(button,size,size,{scale:u,quality:options.quality(item),appearance:'preparation'});
  options.decorate(item,button,frame.content,size,cell);
  return button;
 });
 else sheetLabel(ui,grid,options.empty,0,-cell/2,gridW,14,C.muted);
 return scroll;
}

export function backpackCellQuantity(ui:RpgPanel,button:Node,value:string,cell:number){
 const u=ui.scale,count=sheetLabel(ui,button,value,0,cell/2-10*u,cell-10*u,11);
 count.horizontalAlign=Label.HorizontalAlign.RIGHT;count.enableOutline=true;count.outlineColor=C.dark;count.outlineWidth=2;
}

function renderBackpackOverview(hud:Hud,game:GameSession,v:View,ids:string[]){
 const ui=new RpgPanel(hud,game,'equipment','BackpackPanel',true),s=game.state,u=ui.scale;
 const {right,gridW,footerSpace}=backpackSheet(ui,v.slot,()=>{v.overviewScroll=scroll.getScrollOffset().y;});
 const redraw=()=>renderEquipmentPanel(hud,game),worn=new Set(Object.values(s.equipment));
 const scroll=renderBackpackGrid(ui,right,gridW,{
  name:'Equipment',categories:BACKPACK_CATEGORIES,filter:v.filter,items:ids,offset:v.overviewScroll,
  empty:v.slot?et('slot.empty',{slot:EQUIPMENT_SLOT_NAMES[v.slot]}):pt(v.scope==='all'?'inventory.emptyAll':'inventory.empty'),
  select:key=>{selectEquipmentCategory(game,key);redraw();},
  itemId:id=>'inventory:item:'+id,quality:id=>EQUIPMENT[id].quality,
  inspect:(id,inlay,offset)=>{v.overviewScroll=offset;showEquipmentPropertyCard(ui,inlay,EQUIPMENT[id],v.slot);},
  decorate:(id,button,content,size,cell)=>{
   EquipmentArt.slotIcon(content,EQUIPMENT[id],size-5*u,size-5*u);
   if(worn.has(id))P.badge(ui,button,'已穿',0,-cell/2+10*u,31,'teal',16);
   if(s.inventory[id]>1)backpackCellQuantity(ui,button,'×'+s.inventory[id],cell);
  },
 });
 const count=`${v.slot?EQUIPMENT_SLOT_NAMES[v.slot]:'装备'} ${ids.length} 件`;
 ui.footer(count,[{label:v.scope==='all'?'仅看本职业':'显示所有职业',action:'inventory:scope-toggle',run:()=>{
  v.scope=v.scope==='all'?'current':'all';v.overviewScroll=0;redraw();
 }},{label:'人物详情',action:'attributes'},{back:true,label:'返回旅途',action:'close'}],undefined,footerSpace);
}

export function renderEquipmentPanel(hud:Hud,game:GameSession){
 const v=state(game),ids=backpackItems(game,v);
 if(!v.inspecting){renderBackpackOverview(hud,game,v,ids);return;}
 const s=game.state,p=game.progressionView(),family=s.combat.family,ui=new RpgPanel(hud,game,'equipment','BackpackPanel',true,'装备详情'),u=ui.scale,hu=ui.hit/u,gap=ui.gap/u,a=ui.contentTop,b=ui.contentBottom,all=v.scope==='all';
 const reference=ui.referenceLayout,Y=(v:number)=>reference?ui.referenceY(v):a+(v-32)*(b-a)/310;
 const detailLayout=D.layouts.equipment.detail,bagWidth=detailLayout[0]-6;
 const bag=ui.column(0,bagWidth,'EquipmentInventory'),detail=ui.column(...detailLayout,'EquipmentDetail');ui.drape(detail,detailLayout[1]*u,ui.bodyHeight);
 const worn=new Set(Object.values(s.equipment));
 const overview={back:true,label:'返回背包',action:'inventory:overview',run:()=>{v.inspecting=false;renderEquipmentPanel(hud,game);}};
 if(!ids.includes(v.selected))v.selected=ids.includes(s.equipment.weapon)?s.equipment.weapon:ids[0]??'';
 const gridStyle=D.equipmentGrid,inset=gridStyle.inset,width=bagWidth-2*inset,toolbarY=ui.y(a+hu/2);
 const tabW=(width-6*gap)/6;
 BACKPACK_CATEGORIES.forEach(([key,label],i)=>{
  Controls.filterTab(ui,ui.panel,label,ui.x(inset+tabW/2+i*(tabW+gap)),toolbarY,tabW*u,'inventory-category:'+key,v.filter===key,()=>{
   selectEquipmentCategory(game,key);renderEquipmentPanel(hud,game);
  });
 });
 P.separator(ui,ui.panel,ui.x(inset+4*(tabW+gap)),toolbarY,20);
 (['current','all'] as const).forEach((scope,i)=>{
  Controls.filterTab(ui,ui.panel,scope==='current'?'本职业':'所有职业',ui.x(bagWidth-inset-(1.5-i)*tabW-(1-i)*gap),toolbarY,tabW*u,'inventory:scope:'+scope,v.scope===scope,()=>{
   v.scope=scope;v.scroll=0;v.selected='';v.equipmentNotice='';renderEquipmentPanel(hud,game);
  });
 });
 const columns=gridStyle.columns,cellW=(width-(columns-1)*gap)/columns;
 const gridTop=a+hu+gap,gridH=b-gridTop-4,rows=Math.ceil(ids.length/columns);
 P.rule(ui,bag,0,ui.y(gridTop-gap/2)-ui.bodyY,width);
 const targetH=Math.min(gridStyle.icon+gridStyle.captionHeight,ui.listRowHeight(gridH*u,Math.max(2,rows),gridStyle.minRow*u)/u);
 const iconSize=Math.min(gridStyle.icon,cellW-10,targetH-gridStyle.captionHeight),rowH=targetH+gap;
 const grid=ui.scroll(bag,0,ui.y(gridTop+gridH/2)-ui.bodyY,width*u,gridH*u,Math.max(0,rows*rowH-gap)*u);
 grid.name='EquipmentGridContent';grid.parent!.name='EquipmentGridViewport';
 const scroll=grid.parent!.parent!.getComponent(ScrollView)!;
 // Carry over a manual scroll, but reveal the selected tile when arriving from another grid.
 const selectedTop=Math.max(0,Math.floor(ids.indexOf(v.selected)/columns))*rowH*u;
 const offset=Math.min(selectedTop,Math.max(v.scroll??0,selectedTop+(targetH-gridH)*u));
 mountBackpackRows(grid,scroll,ids.length,columns,rowH*u,gridH*u,offset,i=>{
  const id=ids[i],item=EQUIPMENT[id],n=ui.button(grid,'',(-width/2+cellW/2+i%columns*(cellW+gap))*u,(-targetH/2-Math.floor(i/columns)*rowH)*u,cellW*u,'inventory:item:'+id,true,false,targetH*u,()=>{
   v.scroll=scroll.getScrollOffset().y;v.selected=id;v.equipmentNotice='';renderEquipmentPanel(hud,game);
  },'catalog');
  const tile=equipmentTile(ui,n,item,iconSize*u,iconSize*u,v.selected===id);tile.host.setPosition(0,(targetH/2-iconSize/2-2)*u);
  const title=ui.text(n,item.name,0,(-targetH/2+31)*u,(cellW-4)*u,22*u,id===v.selected?F.color(D.colorRoles.selected):C.ink,D.typography.footer*u);
  title.horizontalAlign=Label.HorizontalAlign.CENTER;title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
  const caption=ui.text(n,item.quality+(worn.has(id)?' · '+et('badge.equipped'):''),0,(-targetH/2+10)*u,(cellW-4)*u,19*u,F.color(qualityFeedbackRole(item.quality)),12*u);caption.horizontalAlign=Label.HorizontalAlign.CENTER;caption.enableWrapText=false;caption.overflow=Label.Overflow.SHRINK;
  if(s.inventory[id]>1){
   const count=ui.text(n,'×'+s.inventory[id],(cellW/2-17)*u,(targetH/2-10)*u,31*u,18*u,C.ink,12*u);
   count.node.name='InventoryCount:'+id;count.horizontalAlign=Label.HorizontalAlign.RIGHT;count.enableOutline=true;count.outlineColor=C.dark;count.outlineWidth=2;
  }
  return n;
 });
 if(!v.selected){text(ui,v.slot?et('slot.empty',{slot:EQUIPMENT_SLOT_NAMES[v.slot]}):pt(all?'inventory.emptyAll':'inventory.empty'),706,170,250,70,18,C.muted).horizontalAlign=Label.HorizontalAlign.CENTER;ui.footer(pt('inventory.default'),[{label:pt('inventory.viewAll'),action:'inventory:show-all',enabled:!all||!!v.slot,run:()=>{v.scope='all';v.scroll=0;v.slot=undefined;v.filter='all';renderEquipmentPanel(hud,game);}},{label:et('action.select'),action:'inventory:equip',enabled:false,primary:true},overview]);return;}
 const item=EQUIPMENT[v.selected],change=game.equipmentChange(item.id,v.slot),foreign=!professionAcceptsItem(family,item.id),view=itemForgingView(s,item.id)!,iv=game.itemView(item.id),exceptional=item.quality==='传奇'||item.quality==='神器',staff=item.kind==='staff'&&!exceptional;
 const homeward=item.id===STAR_BRACERS;
 const homewardDetailTop=homeward?homewardRingHeader(ui,detail,item,iv,view.rank,a,b):undefined;
 const role=qualityFeedbackRole(item.quality);
 const artScale=reference?1:(b-a)/310,rule=(y:number)=>P.rule(ui,ui.panel,ui.x(710),ui.y(Y(y)),238),L=(value:string,x:number,y:number,w:number,size=15,color=C.ink,h=25)=>text(ui,value,x,Y(y),w,h,size,color);
 if(!homeward){
 if(exceptional){
  const artifact=item.quality==='神器',w=244,h=92*artScale,host=new Node('EquipmentInspection:'+item.quality);host.layer=ui.panel.layer;ui.panel.addChild(host);host.setPosition(ui.x(709),ui.y(Y(81)));host.addComponent(UITransform).setContentSize(w*u,h*u);
  const frame=equipmentIconFrame(host,w*u,h*u,{quality:item.quality,scale:u,ornamentScale:artifact?2:1});
  EquipmentArt.slotIcon(frame.content,item,(w-28)*u,(h-6)*u);
 }else{
  const w=(staff?123:235)*u,h=(staff?110:84)*u*artScale;
  const host=hud.node('EquipmentDetailArt:'+item.id,ui.panel,ui.x(staff?770:709),ui.y(Y(staff?94:81)),w,h);
  EquipmentArt.slotIcon(host,item,w,h);
 }
 const title=L(iv.name,staff?652:709,staff?68:146,staff?146:250,D.sheetDetail.title);title.node.name='EquipmentDetailTitle';title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
 const suitable=item.exclusiveFamily?COMBAT_LOADOUTS[item.exclusiveFamily].name+'专属':item.kind==='sword'?'破军':item.kind==='bow'?'逐风':item.kind==='staff'?(exceptional?'法师':'烈焰 / 雷霆'):pt('common');
 title.color=C.ink;
 const subtitle=L(`${item.quality} · ${equipmentTypeName(item)} · ${suitable}`,staff?652:709,staff?109:171,staff?146:250,14);
 F.tint(subtitle,role);rule(staff?171:185);

 }
 const lines:{label:string;value:string;icon:string}[]=homeward?[]:[{label:'等级要求',value:`Lv${item.requiredLevel??1}`,icon:'stat-level'}];
 const compare=(before:string,after:string)=>before===after?after:`${before} → ${after}`;
 const comparable=!foreign&&(change.available||change.block==='busy');
 if(item.slot==='weapon'){
  const power=equipmentWeaponStrength(item.id,p.level),range=attackRangeText(equipmentAttackRange(item.id,p.level)),current=attackRangeText(equipmentAttackRange(s.equipment.weapon,p.level));
  lines.push({label:'武器攻击',value:comparable?compare(current,range):range,icon:'stat-weapon'});
  if(item.weaponGrowth&&item.growthAttribute){
   const attribute=names[item.growthAttribute],growth=equipmentGrowthStats(item.id,p.level);
   lines.push({label:et('growth.attribute',{attribute}),value:`+${growth.attribute}`,icon:'stat-plan'});
  }
  const penetration=percentText(defensePenetration(power));
  lines.push({label:'防御穿透',value:comparable?compare(percentText(equippedPenetration(s)),penetration):penetration,icon:'stat-weapon'});
 }
 if(!homeward&&iv.maxHp)lines.push({label:'装备生命',value:'+'+iv.maxHp,icon:'stat-life'});
 if(!homeward&&iv.armor)lines.push({label:'装备护甲',value:'+'+Number(iv.armor.toFixed(1)),icon:'stat-plan'});
 const inherent=itemResistance(item.id);
 if(ELEMENTS.some(element=>inherent[element]))lines.push({label:'火／雷／奥抗性',value:ELEMENTS.map(element=>inherent[element]).join(' / '),icon:'stat-plan'});
 if(comparable){
  const before=equippedDefense(s),after=equippedDefense({...s,equipment:equipmentAfterChange(s,change)});
  if(before.armor!==after.armor)lines.push({label:'物理减伤',value:compare(reductionText(before.armor),reductionText(after.armor)),icon:'stat-plan'});
  const labels={fire:'火焰减伤',lightning:'雷电减伤',arcane:'奥术减伤'} as const;
  for(const element of ELEMENTS){
   const current=defenseRating(before,element),projected=defenseRating(after,element);
   if(current!==projected)lines.push({label:labels[element],value:compare(reductionText(current),reductionText(projected)),icon:'stat-plan'});
  }
 }
 const gems=itemGemView(s,item.id);
 lines.push({label:'强化等级',value:'＋'+view.rank,icon:'stat-upgrade'});
 if(gems.eligible){
  const occupied=gems.sockets.slice(0,gems.opened).filter(gem=>!!gem);
  lines.push({label:'宝石孔',value:`已镶 ${occupied.length} · 空孔 ${gems.opened-occupied.length} · 未开 ${gems.capacity-gems.opened}`,icon:'stat-plan'});
  for(const gem of occupied)if(gem)lines.push({label:gemName(gem.tier),value:gemValueText(gem.stat,gem.tier,gem.units),icon:'stat-upgrade'});
 }
 if(view.affixes.length)for(const affix of view.affixes){const full=forgingAffixText(affix),m=full.match(/^(.*?)\s*([+＋][\d.]+%?)$/);lines.push({label:m?.[1]??full,value:m?.[2]??'',icon:'stat-upgrade'});}else if(!foreign)lines.push({label:'强化属性',value:`0／${view.capacity}`,icon:'stat-upgrade'});
 // One measured scroll owns the whole detail body. Fixed source text used to
 // overlap the final stat rows, especially with wrapped acquisition sources.
 const detailTop=homewardDetailTop??Y(staff?180:194),detailHeight=(b-detailTop-6)*u;
 const minimumPitch=Math.max(D.typography.body*u,ui.minFont)*D.typography.lineHeight+4*u;
 // Leave the acquisition note below the fold when the divider would cut its first line.
 const fit=Math.max(1,Math.floor(detailHeight/minimumPitch));
 const rowHeight=detailHeight/(fit>=4&&lines.length===fit-1?lines.length:fit);
 const source=ui.text(detail,foreign?pt('inventory.foreign',{name:pt(`name.${family}`).slice(0,2)}):'来源：'+(iv.acquisitionSource??item.source??'已记录'),12*u,0,218*u,26*u,foreign?C.gold:C.ink,14.5*u);
 source.node.name='EquipmentDetailSource';source.verticalAlign=Label.VerticalAlign.TOP;source.overflow=Label.Overflow.RESIZE_HEIGHT;source.updateRenderData(true);
 const description=exceptional?equipmentBasePresentation(item,p.level).description:'';
 const effect=exceptional?ui.text(detail,homeward?description.slice(description.indexOf('。')+1):description,0,0,238*u,26*u,C.gold,14.5*u):undefined;
 if(effect){effect.node.name='EquipmentDetailUniqueEffect';effect.verticalAlign=Label.VerticalAlign.TOP;effect.overflow=Label.Overflow.RESIZE_HEIGHT;effect.updateRenderData(true);}
 const effectHeight=effect?.node.getComponent(UITransform)!.height??0;
 const sourceHeight=source.node.getComponent(UITransform)!.height,cap=foreign?undefined:ui.text(detail,`当前上限＋${view.cap} · 装备极限＋${view.maximum}`,0,0,238*u,21*u,C.muted,11.5*u);
 if(cap){cap.node.name='EquipmentDetailEnhancementCap';cap.overflow=Label.Overflow.RESIZE_HEIGHT;cap.updateRenderData(true);}
 const capHeight=cap?.node.getComponent(UITransform)!.height??0,contentHeight=lines.length*rowHeight+(effect?effectHeight+12*u:0)+16*u+sourceHeight+8*u+capHeight+4*u;
 const content=ui.scroll(detail,0,ui.y(detailTop)-detailHeight/2-ui.bodyY,252*u,detailHeight,contentHeight);content.name='EquipmentDetailContent';let cursor=0;
 lines.forEach((line,i)=>{const y=-cursor-rowHeight/2;P.art(ui,content,line.icon,-108*u,y,18,19);const label=ui.text(content,line.label+(line.value?'：'+line.value:''),17*u,y,218*u,rowHeight,C.ink,D.typography.body*u);label.node.name='EquipmentDetailStat:'+i;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;cursor+=rowHeight;});
 if(effect){cursor+=12*u;effect.node.parent=content;effect.node.setPosition(0,-cursor-effectHeight/2);cursor+=effectHeight;}
 cursor+=7*u;P.rule(ui,content,0,-cursor,238);cursor+=9*u;source.node.parent=content;source.node.setPosition(12*u,-cursor-sourceHeight/2);P.art(ui,content,foreign?'info':'stat-source',-108*u,-cursor-source.lineHeight/2,19,17);cursor+=sourceHeight+8*u;
 if(cap){cap.node.parent=content;cap.node.setPosition(0,-cursor-capHeight/2);}
 const access=game.equipmentAvailability(),blocked=change.block&&change.block!=='equipped',label=foreign?pt('profession.choose'):v.preparing?et('action.preparing'):change.available?(item.kind==='ring'?et(change.slot==='ringRight'?'action.rightRing':'action.leftRing'):et('action.equip')):et(change.block==='equipped'?'action.equipped':change.block==='level'?'action.level':change.block==='two-handed'?'action.offhand':'action.blocked');
 const status=v.preparing?et('notice.loading'):v.equipmentNotice||(!access.available?access.reason:foreign?pt('inventory.browse'):blocked?equipmentChangeReason(change):change.offhand?et('notice.twoHanded'):v.slot?et('slot.target',{slot:EQUIPMENT_SLOT_NAMES[v.slot]}):pt(all?'inventory.browse':'inventory.default'));
 const protectedItem=isEpicOrHigher(item.quality);
 const dismantlingAction=(s.inventory[item.id]??0)>1?`dismantle-preview:one:${item.id}:inventory`:'dismantle:'+item.id;
 ui.footer(status,[
  {label:et(protectedItem?'dismantle.protected':'dismantle.action'),action:dismantlingAction,enabled:!protectedItem&&!v.preparing},
  {label:'前往铁匠',action:'service-go:lorn:'+item.id,enabled:!hud.trainingRange&&!v.preparing},
  ...(gems.eligible?[{label:'前往珠宝商',action:'service-go:jeweler:'+item.id,enabled:!hud.trainingRange&&!v.preparing}]:[]),
  {label,action:foreign?'profession-for:'+item.id:'inventory:equip',enabled:!v.preparing&&(foreign||change.available),primary:true,run:()=>hud.actions.click(foreign?'profession-for:'+item.id:'equip:'+item.id+(v.slot?':'+v.slot:''))},
  overview,
 ]);
}
