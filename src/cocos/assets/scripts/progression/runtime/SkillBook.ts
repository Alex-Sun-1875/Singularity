import {skillResourceText,resourceCostText} from '../../combat/common/ClassResource';
import {Label,Node,ScrollView,UITransform,Vec2} from 'cc';
import type {GameSession} from '../../core/GameSession';
import {COMBAT_SKILLS,COMBAT_SKILL_LIST} from '../../data/combat/PureSkills';
import {COMBAT_LOADOUTS,type CombatFamily} from '../common/CombatLoadouts';
import {preparationText} from '../locales';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import type {Hud} from '../../app/Hud';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {renderCharacterStats} from '../../equipment/runtime/EquipmentPanels';
import {UiSkin} from '../../shared/ui/UiSkin';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import {skillRoleLabel,skillRankFacts} from '../../combat/runtime/CombatSkillDescription';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PreparationControls as Controls} from '../../shared/ui/PreparationControls';
import {PREPARATION_DESIGN as D,preparationSkinAsset} from '../../shared/ui/PreparationTheme';

type View={selected:string;activeFamily:CombatFamily;draft?:Record<string,number>;token?:string;notice?:string;scroll?:number};
const views=new WeakMap<GameSession,View>();
/** The app prewarms the small skill catalog before exposing the pages. */
export async function preloadCombatSkillIcons(ids:string[],owner:Node){await Promise.all(ids.filter(id=>COMBAT_SKILL_ICONS[id]).map(id=>UiSkin.frame('ui/combat-relief/'+COMBAT_SKILL_ICONS[id],0,owner)));}
export function discardCombatSkillPreview(game:GameSession){const v=views.get(game);if(v){delete v.draft;delete v.token;v.notice='';}}
function art(ui:RpgPanel,parent:Node,id:string,x:number,y:number,w:number,h:number){const sprite=UiSkin.asset(parent,id,w*ui.scale,h*ui.scale,false);sprite.node.setPosition(x,y);return sprite;}
function skillIcon(ui:RpgPanel,parent:Node,id:string,size:number){
 return Controls.icon(ui,parent,'ui/combat-relief/'+COMBAT_SKILL_ICONS[id],0,0,size,'CombatSkillIcon:'+id)!.node;
}
function pips(ui:RpgPanel,parent:Node,x:number,y:number,rank:number,large=false){
 const node=ui.hud.node('SkillRankPips',parent,x,y,90*ui.scale,14*ui.scale),step=large?16:11;
 for(let i=0;i<5;i++)art(ui,node,i<rank?'rpg-skill-rank-on-v6':'rpg-skill-rank-off-v6',(i-2)*step*ui.scale,0,large?10:8.8,large?10:8.8);
}
function familyPainting(ui:RpgPanel,left:Node,family:CombatFamily,top:number,bottom:number){
 const u=ui.scale,w=174,h=Math.max(1,bottom-top),painting=D.skillPainting;
 const viewport=ui.hud.node('CombatFamilyPainting',left,0,ui.y((top+bottom)/2)-left.position.y,w*u,h*u);
 viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
 // Fit the complete weapon. The mask only trims the extra painted background.
 const size=Math.min(w/painting.artWidth,h/painting.artHeight)*u;
 UiSkin.sprite(viewport,painting.paths[family],painting.width*size,painting.height*size);
}
export function renderCombatPanel(hud:Hud,game:GameSession,tab:'skills'|'growth'='skills'){
 if(tab==='growth'){renderCharacterStats(hud,game);return;}
 const family=game.state.combat.family,previous=views.get(game);
 const v:View=previous?.activeFamily===family?previous:{selected:COMBAT_LOADOUTS[family].activeSlots[0]!,activeFamily:family};
 v.draft={...game.state.progression.learned};v.token=game.skillPlanToken();views.set(game,v);
 const ui=new RpgPanel(hud,game,'skills','CombatPanel',true),u=ui.scale,a=ui.contentTop,b=ui.contentBottom,hu=ui.hit/u,gap=ui.gap/u,compact=!ui.referenceLayout,mainBottom=b-hu-gap;
 // Align the three columns above the fixed loadout strip on every screen.
 const columnBottom=ui.y(mainBottom);
 const left=ui.column(0,190,'CombatFamilySidebar',columnBottom),catalog=ui.column(198,326,'CombatSkillList',columnBottom),detail=ui.column(534,310,'CombatSkillDetail',columnBottom);
 ui.drape(detail,310*u,ui.bodyTop-columnBottom);
 const T=(value:string,x:number,y:number,w:number,h=25,size=14,color=C.ink)=>ui.text(ui.panel,value,ui.x(x),ui.y(y),w*u,h*u,color,size*u);
 const title=T(preparationText(`name.${family}`),95,a+13,174,26,17,C.gold);title.node.name='CombatFamilyTitle';title.horizontalAlign=Label.HorizontalAlign.CENTER;
 P.rule(ui,left,0,ui.y(a+27)-left.position.y,174);
 familyPainting(ui,left,family,a+31,mainBottom-27);
 T(`可用技能点 ${game.state.progression.skillPoints}`,95,mainBottom-13,174,23,13.5,C.gold).horizontalAlign=Label.HorizontalAlign.CENTER;
 const skills=COMBAT_SKILL_LIST.filter(s=>s.style===family),models=game.combatSkillView();if(!skills.some(s=>s.id===v.selected))v.selected=skills[0].id;
 const preset=COMBAT_LOADOUTS[family],slots=[...preset.activeSlots.map((id,i)=>({id,title:['单','进','辅','群'][i]})),{id:preset.ultimate,title:'终'},{id:family+'_P1',title:'被1'},{id:family+'_P2',title:'被2'}];
 const listH=(mainBottom-a)*u,rowH=ui.listRowHeight(listH,skills.length,D.skillRow.height*u)/u,row=rowH+gap;
 const list=ui.scroll(catalog,0,0,316*u,listH,(skills.length*row-gap)*u);list.name='CombatSkillListContent';const scroll=list.parent!.parent!.getComponent(ScrollView)!;if(v.scroll)scroll.scrollToOffset(new Vec2(0,v.scroll),0);
 skills.forEach((skill,i)=>{
  const model=models.find(m=>m.id===skill.id)!,rank=game.state.progression.learned[skill.id]??0,n=ui.button(list,'',0,(-rowH/2-i*row)*u,310*u,'CombatSkill:'+skill.id,true,false,rowH*u,()=>{v.selected=skill.id;v.scroll=scroll.getScrollOffset().y;renderCombatPanel(hud,game);},'catalog');
  const style=D.combatSkillRow,frameHeight=rowH-style.frameInset*2;
  const iconSize=Math.min(compact?D.compactSheet.skillRowIcon:style.iconSize,frameHeight-6);
  const iconX=compact?-style.width/2+8+iconSize/2:style.iconX;
  const nameLeft=compact?Math.max(style.nameX-style.nameWidth/2,iconX+iconSize/2+8):style.nameX-style.nameWidth/2;
  const nameWidth=style.nameX+style.nameWidth/2-nameLeft,nameX=nameLeft+nameWidth/2;
  Controls.skillRowBackground(ui,n,style.width,rowH,v.selected===skill.id);
  skillIcon(ui,n,skill.id,iconSize).setPosition(iconX*u,0);
  const title=ui.text(n,skill.name,nameX*u,style.titleY*u,nameWidth*u,style.titleHeight*u,model.unlocked?C.ink:C.muted,D.typography.rowTitle*u);title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
  ui.text(n,skillRoleLabel(skill),nameX*u,style.roleY*u,nameWidth*u,style.roleHeight*u,C.muted,style.roleFont*u);
  const level=ui.text(n,model.unlocked?`${rank}级`:`Lv.${model.requiredLevel}`,style.levelX*u,0,style.levelWidth*u,style.levelHeight*u,model.unlocked?F.color('text.normal'):C.muted,D.skillRow.levelFont*u);level.horizontalAlign=Label.HorizontalAlign.RIGHT;
 });
 const skill=COMBAT_SKILLS[v.selected],model=models.find(m=>m.id===skill.id)!,rank=game.state.progression.learned[skill.id]??0,current=skill.ranks[Math.max(0,rank-1)],next=skill.ranks[rank];
 skillIcon(ui,ui.panel,skill.id,compact?52:43).setPosition(ui.x(568),ui.y(a+(compact?28:25)));T(skill.name,710,a+15,212,30,21);T(model.unlocked?`${rank}级 / 5级 · ${skillRoleLabel(skill)}`:`Lv.${model.requiredLevel} 开放 · ${skillRoleLabel(skill)}`,714,a+41,218,25,13,C.gold);P.rule(ui,ui.panel,ui.x(690),ui.y(a+57),274);
 const facts=skill.mechanic??skill.effect??current.effect??current.upgradeEffect??current.evolution??'',comparison=next?.upgradeEffect??next?.evolution??(rank>=5?'已达到最高等级':''),description=[...skillRankFacts(skill,current,game.skillDamageRange(skill.id,current.maxDamagePerTargetS)),...(skill.type==='passive'||skill.activation==='automatic'?[]:[`冷却 ${current.cooldownSeconds}秒`]),resourceCostText(skill),'',skillResourceText(facts+(comparison?'\n\n下一阶：'+comparison:''))].join('\n');
 const bodyTop=a+66,bodyH=mainBottom-bodyTop;
 const label=ui.text(detail,description,0,0,274*u,24*u,C.ink,D.typography.body*u);
 label.verticalAlign=Label.VerticalAlign.TOP;label.lineHeight=Math.max(19*u,label.fontSize*D.typography.lineHeight);
 label.overflow=Label.Overflow.RESIZE_HEIGHT;label.updateRenderData(true);
 const textH=label.node.getComponent(UITransform)!.height;
 const lines=Math.floor(bodyH*u/label.lineHeight),viewH=textH>bodyH*u&&lines>0?lines*label.lineHeight:bodyH*u;
 const content=ui.scroll(detail,0,ui.y(bodyTop)-viewH/2-detail.position.y,284*u,viewH,textH+6*u);
 label.node.parent=content;label.node.setPosition(0,-textH/2);
 P.rule(ui,ui.panel,0,ui.y(b-hu-gap/2),806);T('职业固定配置',95,b-hu/2-8,174,22,15,C.gold).horizontalAlign=Label.HorizontalAlign.CENTER;
 T('解锁后原位启用',95,b-hu/2+10,174,16,11.5,C.muted).horizontalAlign=Label.HorizontalAlign.CENTER;
 const stripStart=190,cellW=(D.canvas.width-14-stripStart)/slots.length;
 const slotFace=compact?Math.min(hu-4,cellW-12,D.compactSheet.fixedSkillIcon):42;
 slots.forEach((slot,i)=>{
  const x=stripStart+(i+.5)*cellW;
  const n=hud.node('CombatFixedSlot:'+i,ui.panel,ui.x(x),ui.y(b-hu/2),ui.hit,ui.hit),unlocked=models.find(m=>m.id===slot.id)?.unlocked;
  if(slot.id&&unlocked)skillIcon(ui,n,slot.id,slotFace);else Controls.icon(ui,n,'ui/quiet-bronze/'+preparationSkinAsset('locked-skill'),0,0,slotFace);
  P.badge(ui,n,slot.title,(compact?slotFace/2-5:16)*u,-(compact?slotFace/2-4:17)*u,slot.title.length>1?36:24,'gold',14);
 });
 ui.footer(game.allocationAvailability().reason,[{label:'探索手段',action:'exploration-skills'},{label:'技能加点',action:'allocation-skill:'+skill.id,primary:true},{label:'返回旅途',action:'close'}]);
}
