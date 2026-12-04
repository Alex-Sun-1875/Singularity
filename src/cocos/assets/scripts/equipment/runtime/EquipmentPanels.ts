import {ELEMENTS,playerDamageTakenMultiplier,defensePenetration,defenseRating} from '../../combat/data/CombatBalance';
import {resourceProfile} from '../../combat/common/ClassResource';
import {Label,Node,ScrollView,UITransform,Vec2} from 'cc';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import type {GameSession} from '../../core/GameSession';
import {ATTRIBUTES,type Attribute} from '../../progression/common/Progression';
import {EQUIPMENT,equipmentGrowthStats,equipmentWeaponStrength,isEpicOrHigher,type EquipmentSlot,type ItemDef} from '../data/Equipment';
import {HIGHLAND_PATROL_RING} from '../data/FieldQuestEquipment';
import {EquipmentArt} from './EquipmentArt';
import {showEquipmentPropertyCard} from './EquipmentPropertyCard';
import {mountHomewardRing} from './HomewardRingDisplay';
import {equippedDefense,equippedPenetration,itemResistance} from '../common/EquipmentDice';
import {equipmentAfterChange} from '../common/EquipmentChange';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {itemForgingView} from '../../crafting/common/EquipmentForging';
import {forgingAffixText} from '../../crafting/data/EquipmentForging';
import {EQUIPMENT_SLOT_ICONS,EQUIPMENT_SLOT_NAMES,equipmentTypeName,equipmentBasePresentation} from './EquipmentPresentation';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {equipmentIconFrame} from './EquipmentIconFrame';
import type {Hud} from '../../app/Hud';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import {equipmentText as et,equipmentChangeReason} from '../locales';
import {professionAcceptsItem} from '../../progression/common/CombatLoadouts';
import {preparationText as pt} from '../../progression/locales';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PreparationControls as Controls} from '../../shared/ui/PreparationControls';
import {PREPARATION_DESIGN as D,preparationSkinAsset} from '../../shared/ui/PreparationTheme';
import {itemGemView} from '../../gems/common/GemWorkshop';
import {gemName,gemValueText} from '../../gems/data/Gems';
type Filter='all'|'weapon'|'armor'|'jewelry';
type View={selected:string;filter:Filter;scope:'current'|'all';inspecting?:boolean;overviewScroll?:number;scroll?:number;slot?:EquipmentSlot;equipmentNotice?:string;preparing?:string;draft?:Record<Attribute,number>;token?:string;notice?:string};
const views=new WeakMap<GameSession,View>();
export const isBackpackPage=(menu:string)=>menu==='inventory'||menu==='equipment'||menu==='inventory-supplies'||menu==='inventory-materials';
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
 const {game,hud,scale:u}=ui,layout=D.characterSheet,width=(layout.portrait[1]-8)*u;
 const w=Math.max(ui.hit,layout.railWidth*u),h=ui.bodyHeight-8*u;
 const {figureWidth}=P.characterStage(ui,center,0,0,layout.portrait[1]-4,ui.bodyHeight/u-4);
 const captionH=Math.max(layout.slotCaption*u,ui.minFont)*D.typography.lineHeight;
 const gap=ui.mobile?ui.gap:3*u,maxFace=D.sheetDetail.skillIcon*u;
 // Size both rails to whole rows. Keep the last caption fully visible at rest.
 const minRow=Math.max(ui.hit,32*u+captionH+2*u);
 const visible=Math.max(1,Math.min(4,Math.floor((h+gap)/(minRow+gap))));
 const rowH=Math.min((h-(visible-1)*gap)/visible,Math.max(ui.hit,maxFace+captionH+2*u));
 const face=Math.min(maxFace,w-2*u,rowH-captionH-2*u),step=rowH+gap;
 const offset=Math.max((figureWidth+w)/2+3*u,(w+ui.gap)/2,width*D.dressingRoom.weaponOffset);
 // Narrow safe areas keep the full weapon targets and clear the boots by ending the rails above them.
 const railBottom=offset>width/2-1.5*w-ui.gap?rowH+ui.gap:0;
 const railRows=Math.max(1,Math.min(visible,Math.floor((h-railBottom+gap+.001*u)/step)));
 const socket=(host:Node,slot:EquipmentSlot,x:number,y:number)=>{
   const item=EQUIPMENT[game.state.equipment[slot]??''];
   const btn=ui.button(host,'',x,y,w,'inventory-slot:'+slot,true,false,rowH,()=>{
    beforeInspect?.();
    if(item)showEquipmentPropertyCard(ui,btn,frame.content,item,slot);
    else hud.actions.click('inventory-slot:'+slot);
   },'catalog');
   const size=face;
   const frame=equipmentIconFrame(btn,size,size,{scale:u,quality:item?.quality,selected:filterSlot===slot,appearance:'preparation'});
   frame.host.setPosition(0,(captionH+2*u)/2);
   if(item)EquipmentArt.rawIcon(frame.content,item,size-4*u,size-4*u);
   else if(slot==='offhand')P.art(ui,frame.content,'empty-offhand',0,0,size*.68/u,size*.78/u);
   else UiSkin.sprite(frame.content,'ui/icons/'+EQUIPMENT_SLOT_ICONS[slot],size*.56,size*.56,F.color('text.disabled',150));
   const caption=sheetLabel(ui,btn,EQUIPMENT_SLOT_NAMES[slot],0,-(size+2*u)/2,w,layout.slotCaption,filterSlot===slot?F.color('state.selected'):item?C.ink:C.muted);
   caption.enableOutline=true;caption.outlineColor=C.dark;caption.outlineWidth=u;
 };
 const rail=(slots:EquipmentSlot[],side:number)=>{
  const listH=slots.length*step-gap,x=side*(width-w)/2,railH=Math.min(railRows,slots.length)*step-gap;
  const content=ui.scroll(center,x,railBottom/2,w,railH,listH,2*u);
  content.name=side<0?'ArmourSockets':'JewellerySockets';
  slots.forEach((slot,i)=>socket(content,slot,0,-rowH/2-i*step));
 };
 rail(['head','chest','hands','feet'],-1);
 rail(['necklace','ringLeft','ringRight'],1);
 const dock=hud.node('WeaponSockets',center,0,(-h+rowH)/2,2*offset+w,rowH);
 socket(dock,'weapon',-offset,0);socket(dock,'offhand',offset,0);
}
function sheetColumn(ui:RpgPanel,position:readonly [number,number],name:string){
 const panel=ui.column(...position,name);
 Controls.cardBackground(ui,panel,position[1],ui.bodyHeight/ui.scale);return panel;
}
function sheetLabel(ui:RpgPanel,parent:Node,value:string,x:number,y:number,w:number,size:number,color=C.ink){
 const u=ui.scale,label=ui.text(parent,value,x,y,w,(size+6)*u,color,size*u);
 label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;return label;
}
/** Shared by the character and backpack sheets. Row geometry is in artwork units. */
function characterSummary(ui:RpgPanel,left:Node,bag:boolean){
 const {game,scale:u}=ui,s=game.state,p=game.progressionView(),layout=D.characterSheet;
 const plate=layout.nameplate,plateW=layout.info[1]-2*plate.inset,plateY=plate.top+plate.height/2;
 const classY=plate.top+plate.height+12,barY=classY+19,ruleY=barY+13,headingY=ruleY+12;
 const w=layout.info[1]-20,h=ui.bodyHeight/u,rowsTop=headingY+12,gap=4;
 const rowH=Math.max(layout.attributeRowMin,Math.min(layout.attributeRowMax,(h-rowsTop-35-3*gap)/4));
 const end=rowsTop+4*rowH+3*gap,stats=ui.scroll(left,0,0,plateW*u,ui.bodyHeight,(end+(bag?34:8))*u,2*u);
 const label=(value:string,x:number,y:number,width:number,size:number,color=C.ink)=>sheetLabel(ui,stats,value,x*u,-y*u,width*u,size,color);
 P.art(ui,stats,'identity',0,-plateY*u,plateW,plate.height,true);
 label(pt('hero',{level:p.level}),0,plateY,plateW-2*D.identity.textInset,plate.font);
 label(pt(`name.${s.combat.family}`),0,classY,w,D.sheetDetail.body,F.color(D.colorRoles.selected));
 const capped=p.level>=p.maxLevel;
 ui.progress(stats,0,-barY*u,(w-12)*u,14*u,bag?(capped?1:p.xp):s.player.hp,bag?(capped?1:p.xpToNext):s.player.maxHp,!bag);
 label(bag?(capped?'等级已满':`经验 ${p.xp} / ${p.xpToNext}`):`${Math.ceil(s.player.hp)} / ${s.player.maxHp}`,0,barY,w-14,D.typography.small);
 P.rule(ui,stats,0,-ruleY*u,w);
 label('核心属性',-w/4,headingY,w/2,D.typography.rowTitle).horizontalAlign=Label.HorizontalAlign.LEFT;
 P.badge(ui,stats,`余点 ${s.progression.unspentPoints}`,(w/2-32)*u,-headingY*u,64,'gold');
 const primary=resourceProfile(s).attribute;
 ATTRIBUTES.forEach((key,i)=>{
  const y=rowsTop+rowH/2+i*(rowH+gap),iconH=Math.min(rowH-2,layout.attributeIcon);
  P.art(ui,stats,'attribute-row',0,-y*u,w,rowH,true);
  P.art(ui,stats,'attribute-'+key,(-w/2+23)*u,-y*u,layout.attributeIcon,iconH);
  label(names[key],-w/2+66,y,44,D.typography.rowTitle).horizontalAlign=Label.HorizontalAlign.LEFT;
  const bonus=p.equipmentAttributes[key],tag=[key===primary?pt('attribute.primary'):'',bonus?`+${bonus}`:''].filter(Boolean).join(' · ');
  if(tag){
   const tagStart=86,tagEnd=w-42;
   const sub=label(tag,(-w+tagStart+tagEnd)/2,y,tagEnd-tagStart,D.typography.small,F.color(D.colorRoles.selected));
   sub.horizontalAlign=Label.HorizontalAlign.LEFT;sub.overflow=Label.Overflow.SHRINK;
  }
  label(String(p.attributes[key]),w/2-22,y,36,D.typography.number).horizontalAlign=Label.HorizontalAlign.RIGHT;
 });
 if(bag){
  P.rule(ui,stats,0,-(end+5)*u,w);
  label(`攻击 ${Number(p.attackPower.toFixed(1))}`,-w/4,end+20,w/2,D.sheetDetail.body);
  label(`护甲 ${Number(p.defense.armor.toFixed(1))}`,w/4,end+20,w/2,D.sheetDetail.body);
 }
}
export function renderCharacterStats(hud:Hud,game:GameSession){
 const p=game.progressionView(),s=game.state,ui=new RpgPanel(hud,game,'character','CharacterStatsPanel',true),u=ui.scale;
 const resource=resourceProfile(s);
 const {info,portrait,side}=D.characterSheet;
 const left=sheetColumn(ui,info,'CharacterCoreAttributes'),center=sheetColumn(ui,portrait,'CharacterPortrait'),right=sheetColumn(ui,side,'CharacterCombatOverview');
 characterLoadout(ui,center);characterSummary(ui,left,false);
 const detail=D.sheetDetail,w=side[1]-16,h=ui.bodyHeight/u;
 const label=(value:string,x:number,y:number,width:number,size:number,color=C.ink)=>sheetLabel(ui,right,value,x*u,(h/2-y)*u,width*u,size,color);
 label('战斗概览',0,17,w,detail.title);
 P.rule(ui,right,0,(h/2-33)*u,w);
 const defense=p.defense,stats=[
  [pt('panel.attackPower'),p.attackPower.toFixed(1),'power'],
  ['技能威力',p.baseSkillPower.toFixed(1),'power'],
  ['护甲／物理减伤',`${Number(defense.armor.toFixed(1))} / ${reductionText(defense.armor)}`,'armor'],
  ['火／雷／奥减伤',ELEMENTS.map(element=>reductionText(defenseRating(defense,element))).join(' / '),'armor'],
  ['防御穿透',percentText(p.penetration),'accuracy'],
  ['暴击率／暴伤',`${p.criticalChance.toFixed(1)}% / ${p.criticalDamage.toFixed(0)}%`,'criticalChance'],
  ['命中／闪避',`${p.accuracy.toFixed(1)} / ${p.evasion.toFixed(1)}`,'accuracy'],
  ['移动速度',p.movementSpeed.toFixed(1),'speed'],
  [resource.name,`${Math.floor(s.player.focus)}/${s.player.maxFocus}`,'power'],
 ];
 const count=5,skillSize=Math.min(detail.skillIcon,w/count),skillGap=Math.min(detail.skillGap,(w-count*skillSize)/(count-1));
 const buildTop=h-skillSize-30,rowsTop=36,rowsH=buildTop-rowsTop-3;
 const visibleRows=Math.max(1,Math.min(stats.length,Math.floor(rowsH/18)));
 const pitch=Math.min(25,rowsH/visibleRows),listH=pitch*visibleRows;
 const overview=ui.scroll(right,0,(h/2-rowsTop-listH/2)*u,w*u,listH*u,pitch*stats.length*u);
 stats.forEach(([name,value,icon],i)=>{
  const y=-(i+.5)*pitch*u,size=Math.min(detail.inlineIcon,pitch-1)*u;
  const skin=icon==='accuracy'?UiSkin.sprite(overview,'ui/icons/attack',size,size):UiSkin.asset(overview,'rpg-stat-'+icon+'-v3',size,size,false);
  skin.node.setPosition((-w/2+detail.inlineIcon/2)*u,y);
  const start=detail.inlineIcon+2,nameW=96;
  const key=sheetLabel(ui,overview,name,(-w/2+start+nameW/2)*u,y,nameW*u,detail.body);
  key.horizontalAlign=Label.HorizontalAlign.LEFT;key.overflow=Label.Overflow.SHRINK;
  const valueW=w-start-nameW-2;
  const val=sheetLabel(ui,overview,value,(w-valueW)*u/2,y,valueW*u,detail.body);
  val.horizontalAlign=Label.HorizontalAlign.RIGHT;val.overflow=Label.Overflow.SHRINK;
 });
 P.rule(ui,right,0,(h/2-buildTop)*u,w);
 label('当前构筑',-w/4,buildTop+13,w/2,D.typography.rowTitle).horizontalAlign=Label.HorizontalAlign.LEFT;
 const experience=label(p.level>=p.maxLevel?'等级已满':`经验 ${p.xp} / ${p.xpToNext}`,w/4,buildTop+13,w/2,D.typography.small,C.muted);
 experience.horizontalAlign=Label.HorizontalAlign.RIGHT;experience.overflow=Label.Overflow.SHRINK;
 [...s.combat.activeSlots,s.combat.ultimate].slice(0,count).forEach((id,i)=>{
  if(id)Controls.icon(ui,right,'ui/combat-relief/'+COMBAT_SKILL_ICONS[id],(i-(count-1)/2)*(skillSize+skillGap)*u,(-h/2+5+skillSize/2)*u,skillSize,'PreparationSkillIcon:'+id);
 });
 ui.footer(game.equipmentAvailability().reason,[{label:'背包',action:'inventory'},{label:'外观发型',action:'appearance'},{label:'属性加点',action:'allocation:attributes',primary:true},{back:true,label:'返回旅途',action:'close'}]);
}
/** Inventory illustrations stay in the approved painted style; world-model thumbnails remain separate. */
function paintedEquipment(parent:Node,item:ItemDef|undefined,slot:EquipmentSlot,w:number,h:number,ghost=false){
 const kind=item?(['sword','bow','staff'].includes(item.kind)?item.kind:item.kind==='ring'?'ring':item.slot):slot==='weapon'?'sword':slot.startsWith('ring')?'ring':slot;
 const id=item?.id==='W01'?preparationSkinAsset('item-common-sword'):item?.id==='W03'?preparationSkinAsset('item-steel-sword'):item?.id==='W09'?preparationSkinAsset('item-blue-bow'):item?.id==='W12'?preparationSkinAsset('item-lightning-staff'):kind==='offhand'?D.artwork.offhand:preparationSkinAsset('item-'+kind),art=UiSkin.asset(parent,id,w,h,false);
 if(ghost)art.color=F.color('text.disabled',90);
 return art;
}
function equipmentTile(ui:RpgPanel,node:Node,item:ItemDef|undefined,w:number,h:number,selected=false,emptyStar=false){
 const frame=equipmentIconFrame(node,w,h,{scale:ui.scale,quality:item?.quality,selected,emptyStar,appearance:'preparation'});
 const iconSize=Math.min(w,h)-4*ui.scale;
 if(item?.id===HIGHLAND_PATROL_RING)EquipmentArt.rawIcon(frame.content,item,iconSize,iconSize);
 else if(item)paintedEquipment(frame.content,item,item.slot as EquipmentSlot,iconSize,iconSize);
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
 caption(detail,view.name,0,base-18,242,22,C.goldLight).node.name='EquipmentDetailTitle';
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

function renderBackpackOverview(hud:Hud,game:GameSession,v:View,ids:string[]){
 const ui=new RpgPanel(hud,game,'equipment','BackpackPanel',true),s=game.state,u=ui.scale;
 const {info,portrait,side}=D.characterSheet;
 const left=sheetColumn(ui,info,'BackpackCharacterSummary'),center=sheetColumn(ui,portrait,'BackpackDoll'),right=sheetColumn(ui,side,'BackpackItemGrid');
 const redraw=()=>renderEquipmentPanel(hud,game);
 const line=(parent:Node,value:string,x:number,y:number,w:number,size:number,color=C.ink)=>sheetLabel(ui,parent,value,x,y,w,size,color);

 characterSummary(ui,left,true);

 const step=ui.hit+ui.gap;
 characterLoadout(ui,center,v.slot,()=>{v.overviewScroll=scroll.getScrollOffset().y;});

 const gridW=(side[1]-12)*u,controlTop=ui.bodyHeight/2,toolbarY=controlTop-ui.hit/2;
 P.rule(ui,right,0,controlTop-ui.hit-2*u,gridW/u);
 const pick=(key:Filter)=>{selectEquipmentCategory(game,key);redraw();};
 const categoryTab=(label:string,x:number,w:number,action:string,current:boolean,run:()=>void)=>{
  const tab=ui.tab(right,label,x,toolbarY,w,action,false,0,run);
  tab.getComponentInChildren(Label)!.color=current?C.goldLight:C.muted;
  if(current)P.art(ui,tab,'active',0,-12*u,Math.min(44,w/u),4);
 };
 if(gridW>=4*ui.hit+3*ui.gap){
  const tabW=(gridW-3*ui.gap)/4;
  BACKPACK_CATEGORIES.forEach(([key,label],i)=>categoryTab(label,-gridW/2+tabW/2+i*(tabW+ui.gap),tabW,'inventory-category:'+key,v.filter===key,()=>pick(key)));
 }else{
  const index=BACKPACK_CATEGORIES.findIndex(([key])=>key===v.filter);
  categoryTab(v.slot?EQUIPMENT_SLOT_NAMES[v.slot]:'类别 · '+BACKPACK_CATEGORIES[index][1],0,gridW,'inventory-category:cycle',true,()=>pick(v.slot?'all':BACKPACK_CATEGORIES[(index+1)%BACKPACK_CATEGORIES.length][0]));
 }
 const gridH=ui.bodyHeight-step-4*u,columns=Math.max(1,Math.min(D.inventory.columns,Math.floor((gridW+ui.gap)/step)));
 const cell=Math.min(Math.max(ui.hit,64*u),(gridW-(columns-1)*ui.gap)/columns),pitch=cell+ui.gap,firstX=-(columns-1)*pitch/2;
 const rows=Math.max(1,Math.ceil(ids.length/columns));
 const grid=ui.scroll(right,0,controlTop-step-gridH/2,gridW,gridH,rows*pitch-ui.gap);
 grid.name='EquipmentGridContent';grid.parent!.name='EquipmentGridViewport';
 const scroll=grid.parent!.parent!.getComponent(ScrollView)!;
 if(v.overviewScroll)scroll.scrollToOffset(new Vec2(0,v.overviewScroll),0);
 const worn=new Set(Object.values(s.equipment));
 ids.forEach((id,i)=>{
  const item=EQUIPMENT[id],x=firstX+i%columns*pitch,y=-cell/2-Math.floor(i/columns)*pitch;
  const button=ui.button(grid,'',x,y,cell,'inventory:item:'+id,true,false,cell,()=>{
   v.overviewScroll=scroll.getScrollOffset().y;showEquipmentPropertyCard(ui,button,frame.content,item,v.slot);
  },'catalog');
  const size=cell-4*u,frame=equipmentIconFrame(button,size,size,{scale:u,quality:item.quality,appearance:'preparation'});
  EquipmentArt.rawIcon(frame.content,item,size-5*u,size-5*u);
  if(worn.has(id))P.badge(ui,button,'已穿',0,-cell/2+10*u,31,'teal',16);
  if(s.inventory[id]>1){const count=line(button,'×'+s.inventory[id],0,cell/2-10*u,cell-10*u,11);count.horizontalAlign=Label.HorizontalAlign.RIGHT;count.enableOutline=true;count.outlineColor=C.dark;count.outlineWidth=2;}
 });
 if(ids.length){
  for(let i=ids.length;i<rows*columns;i++){
   const node=hud.node('BackpackEmptyCell',grid,firstX+i%columns*pitch,-cell/2-Math.floor(i/columns)*pitch,cell,cell);
   equipmentIconFrame(node,cell-4*u,cell-4*u,{scale:u,appearance:'preparation'});
  }
 }else line(grid,v.slot?et('slot.empty',{slot:EQUIPMENT_SLOT_NAMES[v.slot]}):pt(v.scope==='all'?'inventory.emptyAll':'inventory.empty'),0,-cell/2,gridW,14,C.muted);
 const count=` · ${v.slot?EQUIPMENT_SLOT_NAMES[v.slot]:'装备'} ${ids.length}件`;
 ui.footer(`金币 ${s.player.gold}${count}`,[{label:v.scope==='all'?'仅看本职业':'显示所有职业',action:'inventory:scope-toggle',run:()=>{
  v.scope=v.scope==='all'?'current':'all';v.overviewScroll=0;redraw();
 }},{label:'人物详情',action:'attributes'},{back:true,label:'返回旅途',action:'close'}]);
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
 const inset=14,width=bagWidth-2*inset,toolbarY=ui.y(a+hu/2),scopeW=Math.max(74,hu);
 const categoryW=(width-2*(scopeW+gap)-3*gap)/4;
 BACKPACK_CATEGORIES.forEach(([key,label],i)=>{
  ui.tab(ui.panel,label,ui.x(inset+categoryW/2+i*(categoryW+gap)),toolbarY,categoryW*u,'inventory-category:'+key,v.filter===key,0,()=>{
   selectEquipmentCategory(game,key);renderEquipmentPanel(hud,game);
  },true,'quiet');
 });
 (['current','all'] as const).forEach((scope,i)=>{
  ui.tab(ui.panel,scope==='current'?'本职业':'所有职业',ui.x(bagWidth-inset-(1.5-i)*scopeW-(1-i)*gap),toolbarY,scopeW*u,'inventory:scope:'+scope,v.scope===scope,0,()=>{
   v.scope=scope;v.scroll=0;v.selected='';v.equipmentNotice='';renderEquipmentPanel(hud,game);
  },true,'quiet');
 });
 const columns=Math.max(2,Math.min(5,Math.floor((width+gap)/(Math.max(hu,96)+gap))));
 const cellW=(width-(columns-1)*gap)/columns,iconSize=Math.min(57,cellW-10),targetH=Math.max(hu,iconSize+31),rowH=targetH+gap;
 const gridTop=a+hu+gap,gridH=b-gridTop-4,rows=Math.ceil(ids.length/columns);
 const grid=ui.scroll(bag,0,ui.y(gridTop+gridH/2)-ui.bodyY,width*u,gridH*u,Math.max(0,rows*rowH-gap)*u);
 grid.name='EquipmentGridContent';grid.parent!.name='EquipmentGridViewport';
 const scroll=grid.parent!.parent!.getComponent(ScrollView)!;if(v.scroll)scroll.scrollToOffset(new Vec2(0,v.scroll),0);
 ids.forEach((id,i)=>{
  const item=EQUIPMENT[id],n=ui.button(grid,'',(-width/2+cellW/2+i%columns*(cellW+gap))*u,(-targetH/2-Math.floor(i/columns)*rowH)*u,cellW*u,'inventory:item:'+id,true,false,targetH*u,()=>{
   v.scroll=scroll.getScrollOffset().y;v.selected=id;v.equipmentNotice='';renderEquipmentPanel(hud,game);
  },'catalog');
  const tile=equipmentTile(ui,n,item,cellW*u,iconSize*u,v.selected===id);tile.host.setPosition(0,12*u);
  const title=ui.text(n,item.name,0,-(targetH/2-13)*u,(cellW-6)*u,22*u,F.color(qualityFeedbackRole(item.quality)),14*u);
  title.horizontalAlign=Label.HorizontalAlign.CENTER;title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
  if(worn.has(id))P.badge(ui,n,et('badge.equipped'),(-cellW/2+24)*u,(iconSize/2+4)*u,45,'teal',13);
  if(s.inventory[id]>1){
   const count=ui.text(n,'×'+s.inventory[id],(cellW/2-17)*u,(iconSize/2+4)*u,31*u,18*u,C.ink,12*u);
   count.node.name='InventoryCount:'+id;count.horizontalAlign=Label.HorizontalAlign.RIGHT;count.enableOutline=true;count.outlineColor=C.dark;count.outlineWidth=2;
  }
 });
 if(!v.selected){text(ui,v.slot?et('slot.empty',{slot:EQUIPMENT_SLOT_NAMES[v.slot]}):pt(all?'inventory.emptyAll':'inventory.empty'),706,170,250,70,18,C.muted).horizontalAlign=Label.HorizontalAlign.CENTER;ui.footer(pt('inventory.default'),[{label:pt('inventory.viewAll'),action:'inventory:show-all',enabled:!all||!!v.slot,run:()=>{v.scope='all';v.scroll=0;v.slot=undefined;v.filter='all';renderEquipmentPanel(hud,game);}},{label:et('action.select'),action:'inventory:equip',enabled:false,primary:true},overview]);return;}
 const item=EQUIPMENT[v.selected],change=game.equipmentChange(item.id,v.slot),foreign=!professionAcceptsItem(family,item.id),view=itemForgingView(s,item.id)!,iv=game.itemView(item.id),exceptional=item.quality==='传奇'||item.quality==='神器',staff=item.kind==='staff'&&!exceptional;
 const homeward=item.id===HIGHLAND_PATROL_RING;
 const homewardDetailTop=homeward?homewardRingHeader(ui,detail,item,iv,view.rank,a,b):undefined;
 const role=qualityFeedbackRole(item.quality);
 const artScale=reference?1:(b-a)/310,art=(name:string,x:number,y:number,w:number,h:number)=>P.art(ui,ui.panel,name,ui.x(x),ui.y(Y(y)),w,h*artScale),rule=(y:number)=>P.rule(ui,ui.panel,ui.x(710),ui.y(Y(y)),238),L=(value:string,x:number,y:number,w:number,size=15,color=C.ink,h=25)=>text(ui,value,x,Y(y),w,h,size,color);
 if(!homeward){
 if(exceptional){
  const artifact=item.quality==='神器',w=244,h=92*artScale,host=new Node('EquipmentInspection:'+item.quality);host.layer=ui.panel.layer;ui.panel.addChild(host);host.setPosition(ui.x(709),ui.y(Y(81)));host.addComponent(UITransform).setContentSize(w*u,h*u);
  const frame=equipmentIconFrame(host,w*u,h*u,{quality:item.quality,scale:u,ornamentScale:artifact?2:1});
  const glow=new Node('EquipmentQualityGlow');glow.layer=host.layer;frame.content.addChild(glow);const g=glow.addComponent(CompactGraphics),radius=Math.min(w,h)*.47*u;
  for(let i=8;i>0;i--){g.fillColor=F.color(role,(artifact?6:4)+(8-i)*2);g.circle(0,0,radius*i/8);g.fill();}
  g.strokeColor=F.color(role,artifact?155:95);g.lineWidth=.65*u;g.circle(0,0,radius*.8);g.stroke();if(artifact){g.circle(0,0,radius*.95);g.stroke();}
  const staffArt=item.kind==='staff',image=staffArt?(item.weaponFamily?.includes('雷')?'item-lightning-staff':'inspect-staff'):item.kind==='sword'?'inspect-sword':item.kind==='bow'?'rpg-profession-bow-v1':'item-'+(item.kind==='ring'?'ring':item.slot);
  if(item.kind==='bow'){UiSkin.asset(frame.content,image,(w-30)*u,(h-10)*u,false);}else P.art(ui,frame.content,image,0,0,staffArt?(h-10)*1.2:item.kind==='sword'?w-22:72,staffArt?h-10:item.kind==='sword'?h-8:72*artScale);
  const accent=new Node('EquipmentQualityHalo');accent.layer=host.layer;frame.content.addChild(accent);const halo=accent.addComponent(CompactGraphics);halo.strokeColor=F.color(role,artifact?155:105);halo.lineWidth=(artifact?1.1:.7)*u;halo.circle(0,0,radius*.8);halo.stroke();if(artifact){halo.circle(0,0,radius*.95);halo.stroke();}
  halo.fillColor=F.color(role,220);for(let i=0;i<(artifact?3:1);i++){const cx=(w/2-16-i*10)*u,cy=(h/2-13)*u,r=3*u;halo.moveTo(cx,cy+r);halo.lineTo(cx+r*.6,cy);halo.lineTo(cx,cy-r);halo.lineTo(cx-r*.6,cy);halo.close();halo.fill();}
  const badge=P.badge(ui,frame.content,item.quality,(-w/2+30)*u,(h/2-13)*u,48,'gold',18),mark=badge.children.map(n=>n.getComponent(Label)).find((label):label is Label=>!!label)!;mark.node.name='EquipmentInspectionQuality';mark.color=F.color(role);
 }else if(staff)art('inspect-staff',770,94,143,120);else if(item.kind==='sword')art(item.id==='W01'?'inspect-common-sword':'inspect-sword',709,81,266,92);else if(item.kind==='bow'){const s=UiSkin.asset(ui.panel,'rpg-profession-bow-v1',250*u,92*u*artScale,false);s.node.setPosition(ui.x(709),ui.y(Y(81)));}else art('item-'+(item.kind==='ring'?'ring':item.slot),707,80,87,82);
 const title=L(iv.name,staff?652:709,staff?68:146,staff?146:250,staff?23:23.5);title.node.name='EquipmentDetailTitle';title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
 const subtitle=L(`${item.quality} · ${equipmentTypeName(item)}`,staff?652:709,staff?109:171,staff?146:250,14);
 F.tint(title,role);
 F.tint(subtitle,role);
 const suitable=item.kind==='sword'?'破军':item.kind==='bow'?'逐风':item.kind==='staff'?(exceptional?'法师':'烈焰 / 雷霆'):pt('common');P.badge(ui,ui.panel,pt('inventory.suitable',{name:suitable}),ui.x(staff?649:785),ui.y(Y(staff?138:154)),staff?136:86,staff?'gold':'teal');rule(staff?171:185);
 }
 const lines:{label:string;value:string;icon:string}[]=homeward?[]:[item.weaponGrowth
  ?{label:et('growth.level'),value:`Lv${p.level} / ${p.maxLevel}`,icon:'stat-level'}
  :{label:'等级要求',value:`Lv${item.requiredLevel??1}`,icon:'stat-level'}];
 const compare=(before:string,after:string)=>before===after?after:`${before} → ${after}`;
 const comparable=!foreign&&(change.available||change.block==='busy');
 if(item.slot==='weapon'){
  const power=equipmentWeaponStrength(item.id,p.level),current=equipmentWeaponStrength(s.equipment.weapon,p.level);
  lines.push({label:'武器强度',value:comparable?compare(String(current),String(power)):String(power),icon:'stat-weapon'});
  if(item.weaponGrowth&&item.growthAttribute){
   const attribute=names[item.growthAttribute],growth=equipmentGrowthStats(item.id,p.level);
   lines.push({label:et('growth.attribute',{attribute}),value:`+${growth.attribute}`,icon:'stat-plan'});
   if(p.level<p.maxLevel){
    const next=equipmentGrowthStats(item.id,p.level+1);
    lines.push({label:et('growth.nextLevel'),value:et('growth.nextStats',{power:next.power,attribute,value:next.attribute}),icon:'stat-upgrade'});
   }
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
 const detailTop=homewardDetailTop??Y(staff?180:194),detailHeight=(b-detailTop-6)*u,rowHeight=Math.max(22*u,Math.max(15*u,ui.minFont)*D.typography.lineHeight+4*u);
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
 lines.forEach((line,i)=>{const y=-cursor-rowHeight/2;P.art(ui,content,line.icon,-108*u,y,18,19);const label=ui.text(content,line.label+(line.value?'：'+line.value:''),17*u,y,218*u,rowHeight,C.ink,15*u);label.node.name='EquipmentDetailStat:'+i;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;cursor+=rowHeight;});
 if(effect){cursor+=12*u;effect.node.parent=content;effect.node.setPosition(0,-cursor-effectHeight/2);cursor+=effectHeight;}
 cursor+=7*u;P.rule(ui,content,0,-cursor,238);cursor+=9*u;source.node.parent=content;source.node.setPosition(12*u,-cursor-sourceHeight/2);P.art(ui,content,foreign?'info':'stat-source',-108*u,-cursor-source.lineHeight/2,19,17);cursor+=sourceHeight+8*u;
 if(cap){cap.node.parent=content;cap.node.setPosition(0,-cursor-capHeight/2);}
 const access=game.equipmentAvailability(),blocked=change.block&&change.block!=='equipped',label=foreign?pt('profession.choose'):v.preparing?et('action.preparing'):change.available?(item.kind==='ring'?et(change.slot==='ringRight'?'action.rightRing':'action.leftRing'):et('action.equip')):et(change.block==='equipped'?'action.equipped':change.block==='level'?'action.level':change.block==='two-handed'?'action.offhand':'action.blocked');
 const status=v.preparing?et('notice.loading'):v.equipmentNotice||(!access.available?access.reason:foreign?pt('inventory.browse'):blocked?equipmentChangeReason(change):change.offhand?et('notice.twoHanded'):v.slot?et('slot.target',{slot:EQUIPMENT_SLOT_NAMES[v.slot]}):pt(all?'inventory.browse':'inventory.default'));
 const protectedItem=isEpicOrHigher(item.quality);
 const dismantlingAction=(s.inventory[item.id]??0)>1?`dismantle-preview:one:${item.id}:inventory`:'dismantle:'+item.id;
 ui.footer(status,[{label:'前往铁匠',action:'service-go:lorn:'+item.id,enabled:!hud.trainingRange&&!v.preparing},{label,action:foreign?'profession-for:'+item.id:'inventory:equip',enabled:!v.preparing&&(foreign||change.available),primary:true,run:()=>hud.actions.click(foreign?'profession-for:'+item.id:'equip:'+item.id+(v.slot?':'+v.slot:''))},...(gems.eligible?[{label:'前往珠宝商',action:'service-go:jeweler:'+item.id,enabled:!hud.trainingRange&&!v.preparing}]:[]),{label:et(protectedItem?'dismantle.protected':'dismantle.action'),action:dismantlingAction,enabled:!protectedItem&&!v.preparing},overview]);
}
