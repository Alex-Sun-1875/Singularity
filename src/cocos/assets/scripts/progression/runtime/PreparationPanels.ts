import {attributePointBudget} from '../../data/progression/CampaignProgression';
import {attackRangeText,damageRangeText,ELEMENTS,playerDamageTakenMultiplier,defenseRating} from '../../data/combat/CombatBalance';
import {recommendedAttributeSpend,resourceForFamily,resourceProfile,stormWardBonus,skillResourceText,resourceCostText} from '../../combat/common/ClassResource';
import {Label,Node,ScrollView,UITransform,Vec2} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {Hud} from '../../app/Hud';
import {fitRpgLine} from '../../shared/ui/RpgFont';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {COMBAT_LOADOUTS,professionAcceptsItem,type CombatFamily} from '../common/CombatLoadouts';
import {ATTRIBUTES,SKILL_RANK_COSTS,skillPlanRemaining,type Attribute} from '../common/Progression';
import {COMBAT_SKILLS,COMBAT_SKILL_LIST,type CombatStyle} from '../../data/combat/PureSkills';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import {skillRoleLabel,skillRankFacts} from '../../combat/runtime/CombatSkillDescription';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {preparationText as t} from '../locales';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PreparationControls as Controls} from '../../shared/ui/PreparationControls';
import {allocationRailLayout,PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';

const FAMILIES=Object.keys(COMBAT_LOADOUTS) as CombatFamily[];
type Draft={attributes:Record<Attribute,number>;learned:Record<string,number>;attributeToken:string;skillToken:string;family:CombatStyle;selected:string;notice:string;skillScroll?:number};
type ProfessionPreview={family:CombatFamily;weapon?:string;token?:string;busy:boolean;notice:string};
const drafts=new WeakMap<GameSession,Draft>(),professions=new WeakMap<GameSession,ProfessionPreview>();
function draft(game:GameSession):Draft {
 let v=drafts.get(game);const s=game.state;
 if(!v){v={attributes:{...s.progression.attributes},learned:{...s.progression.learned},attributeToken:game.attributePlanToken(),skillToken:game.skillPlanToken(),family:s.combat.family,selected:COMBAT_LOADOUTS[s.combat.family].activeSlots[0]!,notice:''};drafts.set(game,v);}
 if(v.attributeToken!==game.attributePlanToken()){v.attributes={...s.progression.attributes};v.attributeToken=game.attributePlanToken();v.notice=t('allocation.stale');}
 if(v.skillToken!==game.skillPlanToken()){v.learned={...s.progression.learned};v.skillToken=game.skillPlanToken();v.notice=t('allocation.stale');}
 return v;
}
export function hasPreparationPreview(game:GameSession){const v=drafts.get(game);return !!v&&(v.attributeToken===game.attributePlanToken()&&ATTRIBUTES.some(k=>v.attributes[k]!==game.state.progression.attributes[k])||v.skillToken===game.skillPlanToken()&&Object.keys(v.learned).some(k=>v.learned[k]!==game.state.progression.learned[k]));}
export function discardPreparationPreview(game:GameSession){drafts.delete(game);}
export function beginAllocation(game:GameSession,skill?:string){const v=draft(game);v.notice='';if(skill&&COMBAT_SKILLS[skill]){v.family=COMBAT_SKILLS[skill].style;v.selected=skill;}else{v.family=game.state.combat.family;v.selected=COMBAT_LOADOUTS[game.state.combat.family].activeSlots[0]!;}}
export function browseAllocationFamily(game:GameSession,family:CombatStyle){if(![...FAMILIES,'COM'].includes(family))return;const v=draft(game);v.family=family;v.skillScroll=0;v.selected=COMBAT_SKILL_LIST.find(s=>s.style===family)!.id;}
export function resetAllocationPreview(game:GameSession,scope:string){const v=draft(game);if(scope==='attributes')v.attributes={strength:10,dexterity:10,intellect:10,vitality:10};else if(scope==='recommended'){
  const left=attributePointBudget(game.state.progression.level)-ATTRIBUTES.reduce((sum,k)=>sum+v.attributes[k]-10,0);
  const {primary,secondary,primaryPoints,secondaryPoints}=recommendedAttributeSpend(game.state.combat.family,left);
  v.attributes[primary]+=primaryPoints;v.attributes[secondary]+=secondaryPoints;
 }else for(const skill of COMBAT_SKILL_LIST)if(v.learned[skill.id]&&(scope==='all'||skill.style===v.family))v.learned[skill.id]=1;v.notice=t('allocation.preview');}
export function chooseProfession(game:GameSession,family=game.state.combat.family,weapon?:string){if(!FAMILIES.includes(family))family=game.state.combat.family;professions.set(game,{family,weapon,busy:false,notice:''});}
export function professionPreview(game:GameSession){if(!professions.has(game))chooseProfession(game);return professions.get(game)!;}
export function professionBusy(game:GameSession,busy:boolean,notice=''){const v=professionPreview(game);v.busy=busy;v.notice=notice;}

function text(ui:RpgPanel,value:string,x:number,y:number,w:number,h=24,size=14,color=C.ink,parent=ui.panel){return ui.text(parent,value,ui.x(x),ui.y(y),w*ui.scale,h*ui.scale,color,size*ui.scale);}
function center(ui:RpgPanel,value:string,x:number,y:number,w:number,h=24,size=14,color=C.ink){const l=text(ui,value,x,y,w,h,size,color);l.horizontalAlign=Label.HorizontalAlign.CENTER;return l;}
function top(ui:RpgPanel){return (ui.height/2-ui.bodyTop)/ui.scale;}
function bottom(ui:RpgPanel){return (ui.height/2-ui.bodyBottom)/ui.scale;}
function height(ui:RpgPanel){return ui.height/ui.scale;}
function pane(ui:RpgPanel,left:number,w:number,name:string){return ui.column(left,w,name);}
function art(ui:RpgPanel,id:string,x:number,y:number,w:number,h:number,mode:true|'contain'='contain'){return P.art(ui,ui.panel,id,ui.x(x),ui.y(y),w,h,mode);}
function rule(ui:RpgPanel,x:number,y:number,w:number){return P.rule(ui,ui.panel,ui.x(x),ui.y(y),w);}
function skillIcon(ui:RpgPanel,parent:Node,id:string,x:number,y:number,size:number){const path=COMBAT_SKILL_ICONS[id];return Controls.icon(ui,parent,path?'ui/combat-relief/'+path:undefined,x,y,size,'PreparationSkillIcon:'+id);}
function plaque(ui:RpgPanel,value:string,x:number,y:number,w:number,size=16){return Controls.identity(ui,{value,x,y,width:w,fontSize:size});}

export function renderProfessionPanel(hud:Hud,game:GameSession){
 const v=professionPreview(game),ui=new RpgPanel(hud,game,'profession','ProfessionPanel',true),u=ui.scale,gap=ui.gap/u,a=top(ui),b=bottom(ui),current=game.state.combat.family;
 const layout=D.layouts.profession;pane(ui,...layout.portrait,'ProfessionPortrait');const heroTop=a,heroH=b-heroTop-48;P.characterStage(ui,ui.panel,ui.x(103),ui.y(heroTop+heroH/2),Math.min(layout.portrait[1]-8,heroH*435/560),heroH);plaque(ui,t('hero',{name:game.heroName,level:game.state.progression.level}),102,b-32,174,15.5);
 if(ui.referenceLayout)P.caption(ui,ui.panel,t('currentProfession',{name:''}),t(`name.${current}`),ui.x(102),ui.y(b-10),200);else center(ui,t('currentProfession',{name:t(`name.${current}`)}),102,b-10,200,22,12.5,F.color('state.selected'));
 const cardW=(layout.cards.width-gap)/2,cardH=Math.min(layout.cards.maxHeight,(b-a-gap)/2),cardTop=(a+b-2*cardH-gap)/2,left=layout.cards.left;
 FAMILIES.forEach((family,i)=>{
  const cx=left+cardW/2+i%2*(cardW+gap),cy=cardTop+cardH/2+Math.floor(i/2)*(cardH+gap),selected=v.family===family;
  Controls.professionCard(ui,{x:cx,y:cy,width:cardW,height:cardH,action:'ProfessionCard:'+family,enabled:!v.busy,selected,
   run:()=>{v.family=family;if(v.weapon&&!professionAcceptsItem(family,v.weapon))v.weapon=undefined;v.notice='';renderProfessionPanel(hud,game);},
   image:D.artwork.familyPaintings[family],title:t(`name.${family}`),description:t(`role.${family}`),
   badge:current===family||selected?{label:t(current===family?'current':'preview'),tone:current===family?'teal':'gold'}:undefined});
 });
 const detail=pane(ui,...layout.detail,'ProfessionPreviewDetail');ui.drape(detail,layout.detail[1]*u,ui.bodyHeight);
 const Y=(y:number)=>!ui.referenceLayout?a+12+(y-56)*(b-a-30)/272:ui.referenceY(y);
 const change=game.combatLoadoutChange(v.family,v.weapon);v.token=change.token;
 const detailStyle=D.sheetDetail,same=v.family===current&&change.weapon===game.state.equipment.weapon;
 const title=text(ui,t(`name.${v.family}`),682,Y(66),178,30,detailStyle.title);
 title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;
 P.badge(ui,ui.panel,t(v.family===current?'current':'preview'),ui.x(808),ui.y(Y(66)),48,v.family===current?'teal':'gold');
 rule(ui,710,Y(89),236);text(ui,t(`role.${v.family}`),710,Y(107),234,26,detailStyle.body);rule(ui,710,Y(123),236);
 const weapon=UiSkin.asset(ui.panel,D.artwork.mainWeaponIcons[v.family],detailStyle.inlineIcon*u,detailStyle.inlineIcon*u,'contain');weapon.node.setPosition(ui.x(606),ui.y(Y(142)));
 text(ui,t('profession.weapon',{name:t(`weapon.${v.family}`)}),729,Y(142),218,25,detailStyle.body);
 const primary=t(`attribute.${resourceForFamily(v.family).attribute}`);
 art(ui,'stat-power',606,Y(169),19,20);text(ui,t('profession.primary',{name:primary}),729,Y(169),218,25,14.5,F.color('state.selected'));rule(ui,710,Y(183),236);
 [...(change.activeSlots??[]),change.ultimate].forEach((id,i)=>{if(id)skillIcon(ui,ui.panel,id,ui.x(606+i*(detailStyle.skillIcon+detailStyle.skillGap)),ui.y(Y(225)),detailStyle.skillIcon);});
 rule(ui,710,Y(272),236);art(ui,'info',606,Y(292),16,17);
 text(ui,t('previewOnly'),730,Y(292),214,26,14);
 const extra=change.offhand?t('profession.offhand',{name:EQUIPMENT[change.offhand].name}):!same&&change.available&&change.weapon?t('profession.useWeapon',{name:game.itemView(change.weapon).name}):'';
 if(extra){
  const hint=text(ui,extra,710,b-12,236,23,D.typography.small,C.gold);
  hint.enableWrapText=false;hint.overflow=Label.Overflow.SHRINK;
 }
 ui.footer(v.busy?t('profession.loading'):v.notice||(!change.available?change.reason:t('profession.ready')),[{label:t('profession.cancel'),action:'ProfessionCancel',enabled:!v.busy&&!same,run:()=>{chooseProfession(game);renderProfessionPanel(hud,game);}},{label:same?t('profession.noChange'):t('profession.apply',{name:t(`name.${v.family}`).slice(0,2)}),action:'profession-apply',enabled:!v.busy&&!same&&change.available,primary:true},{label:t('return'),action:'close',enabled:!v.busy}]);
}

/** Both allocation views keep the mode switches and point counter in the same slots. */
function allocationSidebar(ui:RpgPanel,game:GameSession,tab:'attributes'|'skills',remaining:number,spent:number,canAllocate:boolean){
 const v=draft(game),u=ui.scale,skill=tab==='skills';
 const [left,span]=D.layouts.allocation.sidebar,s=D.allocationRail;
 const {width:w,hit,gap,nameH,jobH,crest,middleH,viewH,contentH:h,useFooter}=allocationRailLayout(ui);
 const column=ui.column(left,span,'AllocationSidebar',ui.bodyTop-viewH*u);
 const parent=ui.scroll(column,(s.outerInset-s.innerInset)*u/2,0,w*u,viewH*u,h*u);
 (['attributes','skills'] as const).forEach((id,i)=>Controls.tab(ui,parent,{
  x:0,y:-hit/2-i*(hit+gap),width:w,edge:i===0?'bottom':'top',action:'AllocationTab:'+id,label:t(`allocation.${id}`),selected:id===tab,
  run:()=>ui.hud.actions.click('allocation:'+id),
 }));
 const cy=-(2*(hit+gap)+middleH/2);
 for(const edge of [-1,1])P.rule(ui,parent,0,(cy+edge*(middleH+gap)/2)*u,w*.91);
 const current=game.state.combat.family;
 if(skill){
  const family=ui.button(parent,'',0,cy*u,w*u,'AllocationFamily',true,false,middleH*u,()=>ui.hud.showList(
   t('allocation.familyTitle'),t('allocation.familyHint'),[...FAMILIES,'COM' as const].map(f=>({label:t(`name.${f}`),detail:f===current?t('current'):'',action:'allocation-browse:'+f})),
   [{back:true,label:t('back'),action:'allocation:skills'}],0,{management:true}),'catalog');
  const kind={WAR:'war',BOW:'bow',THU:'thu',FIR:'fir',COM:undefined}[v.family];
  const artH=kind?Math.min(52,middleH-24):0;
  if(kind){
   const motif=UiSkin.asset(family,'rpg-profession-'+kind+'-v1',(w-12)*u,artH*u,'contain');
   motif.node.setPosition(0,11*u);
  }
  ui.feedback(family,w*u,middleH*u,0,family.children[family.children.length-1],F.color('control.hover',78));
  const label=ui.text(family,t(`name.${v.family}`)+'  ›',0,-artH*u/2,(w-6)*u,22*u,C.gold,D.typography.footer*Math.max(u,ui.logicalPixel));
  label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
 }else{
  const pad=2*ui.logicalPixel/u,base=cy+(jobH-crest-pad)/2;
  P.art(ui,parent,'crest-sword',0,(base+(nameH+crest)/2+pad)*u,crest*s.crestAspect,crest,'contain');
  P.art(ui,parent,'identity',0,base*u,w*.92,nameH,true);
  const name=ui.text(parent,t('hero',{name:game.heroName,level:game.state.progression.level}),0,base*u,(w*.92-7)*u,nameH*u,C.ink,D.typography.identity*u);
  name.horizontalAlign=Label.HorizontalAlign.CENTER;name.enableWrapText=false;name.overflow=Label.Overflow.SHRINK;
  P.caption(ui,parent,t('currentProfession',{name:''}),t(`name.${current}`),0,(base-(nameH+jobH)/2)*u,w,Math.max(D.caption.font,ui.minFont/u));
 }
 const before=skill?game.state.progression.skillPoints:game.state.progression.unspentPoints;
 const title=t(skill?'allocation.remainingSkills':'allocation.remainingAttributes',{before,after:remaining});
 const fits=fitRpgLine(title,(w-D.counter.titleInset)*u,D.counter.titleFont*Math.max(u,ui.logicalPixel))===title;
 Controls.pointCounter(ui,parent,{x:0,y:-h+hit/2,width:w,action:'AllocationRespec',enabled:canAllocate,
  title:fits?title:t('allocation.remainingShort',{before,after:remaining}),
  subtitle:t(skill?'allocation.skillSpent':'allocation.attributeSpent',{count:spent}),
  run:()=>ui.hud.show(t('allocation.respecTitle'),t('allocation.respecHint'),[...(!skill?[...(remaining>0?[{label:t('allocation.previewSuggested'),action:'allocation-reset:recommended'}]:[]),{label:t('allocation.respecAttributes'),action:'allocation-reset:attributes'}]:[{label:t('allocation.respecFamily'),action:'allocation-reset:family'},{label:t('allocation.respecAll'),action:'allocation-reset:all'}]),{label:t('cancel'),action:'allocation:'+tab}],false,{management:true})});
 return useFooter?{statusOffset:span*u}:undefined;
}
function rankFacts(skill:typeof COMBAT_SKILL_LIST[number],rank:typeof COMBAT_SKILL_LIST[number]['ranks'][number],intellect:number){
 const values:{label:string;value:number;suffix:string;icon:string}[]=[];
 const add=(label:string,value:number|undefined,suffix='',icon='stat-target')=>{if(typeof value==='number'&&value>0)values.push({label,value,suffix,icon});};
 if(skill.activation==='automatic'){add('强化合计',Number((rank.maxDamagePerTargetS*100).toFixed(1)),'%');add('触发间隔',rank.cooldownSeconds,'秒');return values;}
 if(skill.id==='BOW_06'){add('回程伤害',Math.round(rank.maxDamagePerTargetS*100)-rank.upgradeEffects!.outboundDamagePercent,'%');add('回程减速',Math.round(rank.slowPercent!*100),'%','stat-radius');return values;}
 if(rank.maxDamagePerTargetS>0&&skill.damageRole!=='support'){add('单敌合计',Number((rank.maxDamagePerTargetS*100).toFixed(1)),'%');add('冷却',rank.cooldownSeconds,'秒');return values;}
 if(skill.id==='COM_02'){add('治疗合计',rank.healMaxHpPercent,'%','stat-life');add('冷却',rank.cooldownSeconds,'秒');return values;}
 if(skill.id==='BOW_07'){add(t('fact.damage'),Number((rank.maxDamagePerTargetS*100).toFixed(1)),'%');add('撤离',rank.moveMetres,'米','stat-radius');}
 else if(skill.id==='THU_06'){add('移速',Math.round((rank.speedPercent??0)*100),'%','stat-radius');add('首击减伤',Number((Math.min(.5,(rank.reductionPercent??0)+stormWardBonus(intellect))*100).toFixed(1)),'%','stat-life');}
 else if(skill.id==='BOW_02'){add(t('fact.chainTargets'),rank.targetLimit??undefined);add(t('fact.radius'),rank.radiusMetres,'米','stat-radius');}
 else{add(t('fact.targets'),rank.targetLimit??undefined);add(t('fact.radius'),rank.radiusMetres,'米','stat-radius');add(t('fact.range'),rank.rangeMetres,'米','stat-radius');add(t('fact.shield'),rank.shieldMaxHpPercent,'%','stat-life');add(t('fact.angle'),rank.geometry?.angleDegrees,'°','stat-radius');add(t('fact.break'),rank.breakPower);add(t('fact.damage'),rank.maxDamagePerTargetS*100,'%');}
 return values.slice(0,2);
}
export function renderAllocationPanel(hud:Hud,game:GameSession,tab:'attributes'|'skills'='attributes',offset={rows:0,changes:0}){
 let rowsScroll:ScrollView|undefined,changesScroll:ScrollView|undefined;
 const access=game.allocationAvailability(),safe=access.available;
 const v=draft(game),ui=new RpgPanel(hud,game,'allocation',tab==='attributes'?'AttributeAllocationPanel':'SkillAllocationPanel',true),u=ui.scale,hu=ui.hit/u,gap=ui.gap/u,a=top(ui),b=bottom(ui),refresh=()=>{if(tab==='skills')v.skillScroll=rowsScroll?.getScrollOffset().y??0;renderAllocationPanel(hud,game,tab,{rows:rowsScroll?.getScrollOffset().y??0,changes:changesScroll?.getScrollOffset().y??0});};
 const original=game.state.progression,remaining=tab==='attributes'?attributePointBudget(original.level)-ATTRIBUTES.reduce((n,k)=>n+v.attributes[k]-10,0):skillPlanRemaining(original,v.learned)??0,pending=tab==='attributes'?ATTRIBUTES.some(k=>v.attributes[k]!==original.attributes[k]):Object.keys(v.learned).some(k=>v.learned[k]!==original.learned[k]),spent=(tab==='attributes'?original.unspentPoints:original.skillPoints)-remaining;
 const skillMode=tab==='skills',layout=D.layouts.allocation;
 const footerLayout=allocationSidebar(ui,game,tab,remaining,spent,safe);
 const rowsLayout=skillMode?layout.skillRows:layout.attributeRows,detailLayout=skillMode?layout.skillDetail:layout.attributeDetail,middle=pane(ui,rowsLayout[0],rowsLayout[1],'AllocationRows'),right=pane(ui,detailLayout[0],detailLayout[1],'AllocationBenefits');ui.drape(right,detailLayout[1]*u,ui.bodyHeight);
 if(!skillMode){
  const resource=resourceProfile(game.state),beforeView=game.progressionView(),afterView=game.progressionView(v.attributes);
  const rowGap=Math.max(D.attributeRow.gap,gap),available=b-a;
  const visible=ui.referenceLayout?4:Math.max(1,Math.min(4,Math.floor((available+rowGap+.001)/(hu+rowGap))));
  const fit=(available-(visible-1)*rowGap)/visible;
  const rowH=Math.max(hu,visible===4?Math.min(D.attributeRow.maxHeight,fit):fit),step=rowH+rowGap;
  const groupH=visible*step-rowGap;
  const group=!ui.referenceLayout?ui.scroll(middle,0,(available-groupH)*u/2,rowsLayout[1]*u,groupH*u,(4*step-rowGap)*u):undefined;
  if(group){group.name='AllocationAttributeRows';rowsScroll=group.parent?.parent?.getComponent(ScrollView)??undefined;if(offset.rows)rowsScroll?.scrollToOffset(new Vec2(0,offset.rows),0);}
  ATTRIBUTES.forEach((key,i)=>{
   const cy=a+rowH/2+i*step,before=original.attributes[key],after=v.attributes[key],change=(delta:number)=>{v.attributes[key]+=delta;v.notice=t('allocation.preview');refresh();};
   Controls.attributeRow(ui,{y:group?cy-a:cy,list:group,height:rowH,label:t(`attribute.${key}`),icon:'attribute-'+key,before:beforeView.attributes[key],after:afterView.attributes[key],
    primaryLabel:key===resource.attribute?t('attribute.primary'):undefined,
    decrease:{action:'AllocationAttribute:'+key+':-1',enabled:safe&&after>10,run:()=>change(-1)},
    increase:{action:'AllocationAttribute:'+key+':1',enabled:safe&&remaining>0,run:()=>change(1)}});
  });
  const w=detailLayout[1]-24,h=b-a,topY=h/2,titleH=30;
  const heading=ui.text(right,t('allocation.benefits'),0,(topY-titleH/2)*u,w*u,titleH*u,C.ink,21*u);
  heading.horizontalAlign=Label.HorizontalAlign.LEFT;
  P.rule(ui,right,0,(topY-titleH)*u,w);
  const before=beforeView,after=afterView;
  const rating=(value:number)=>String(Number(value.toFixed(2)));
  const reduction=(rating:number)=>((1-playerDamageTakenMultiplier(rating))*100).toFixed(1);
  const elemental=(view:typeof before)=>ELEMENTS.map(element=>reduction(defenseRating(view.defense,element))+'%');
  const metrics=[
   {name:t('panel.attackPower'),icon:'stat-power',before:attackRangeText(before.attackPower),after:attackRangeText(after.attackPower)},
   {name:t('allocation.maxHp'),icon:'stat-life',before:String(before.maxHp),after:String(after.maxHp)},
   {name:t('panel.baseDamage'),icon:'stat-weapon',before:damageRangeText(before.baseDamage),after:damageRangeText(after.baseDamage)},
   {name:t('allocation.resourceMax',{name:resource.name}),icon:'stat-plan',before:String(before.maxResource),after:String(after.maxResource)},
   {name:t('allocation.accuracy'),icon:'stat-target',before:rating(before.accuracy),after:rating(after.accuracy)},
   {name:t('allocation.evasion'),icon:'stat-radius',before:rating(before.evasion),after:rating(after.evasion)},
   {name:t('allocation.critChance'),icon:'criticalChance',before:before.criticalChance.toFixed(2)+'%',after:after.criticalChance.toFixed(2)+'%'},
   {name:t('allocation.physicalReduction'),icon:'armor',before:reduction(before.defense.armor)+'%',after:reduction(after.defense.armor)+'%'},
  ];
  const oldElements=elemental(before),newElements=elemental(after),same=(values:string[])=>values.every(value=>value===values[0]);
  if(same(oldElements)&&same(newElements)){
   metrics.push({name:t('allocation.elementalReduction'),icon:'armor',before:oldElements[0],after:newElements[0]});
  }else{
   const names=['allocation.fireReduction','allocation.lightningReduction','allocation.arcaneReduction'] as const;
   names.forEach((name,i)=>metrics.push({name:t(name),icon:'armor',before:oldElements[i],after:newElements[i]}));
  }
  const growth=t('allocation.primaryGrowth',{value:5-Math.max(0,after.attributes[resource.attribute]-10)%5});
  const noteH=Math.max(34,2.65*ui.minFont/u),listTop=topY-titleH-5;
  const changes=Controls.statList(ui,right,listTop,w,h-titleH-noteH-12,metrics.map(r=>({name:r.name,icon:r.icon,before:r.before,value:r.after})));
  changesScroll=changes.parent?.parent?.getComponent(ScrollView)??undefined;
  if(offset.changes)changesScroll?.scrollToOffset(new Vec2(0,offset.changes),0);
  P.rule(ui,right,0,(-topY+noteH+3)*u,w);
  P.art(ui,right,'info',(-w/2+7)*u,(-topY+noteH/2)*u,14,14,'contain');
  ui.text(right,growth,9*u,(-topY+noteH/2)*u,(w-20)*u,noteH*u,C.muted,D.typography.small*u);
 }else{
  const skills=COMBAT_SKILL_LIST.filter(s=>s.style===v.family);if(!skills.some(s=>s.id===v.selected))v.selected=skills[0].id;
  const headingY=!ui.referenceLayout?a+11:ui.referenceY(54);const cx=rowsLayout[0]+rowsLayout[1]/2;rule(ui,cx-122,headingY,100);rule(ui,cx+122,headingY,100);center(ui,v.family===game.state.combat.family?t('allocation.mainSkills'):t(`name.${v.family}`),cx,headingY,140,22,D.typography.rowTitle);
  const listTop=!ui.referenceLayout?a+28:ui.referenceY(72),available=b-listTop,minHeight=Math.max(hu,D.skillRow.height);
  const targetH=ui.listRowHeight(available*u,skills.length,minHeight*u)/u,rowH=targetH+gap;
  const list=ui.scroll(middle,0,ui.y((listTop+b)/2)-ui.bodyY,rowsLayout[1]*u,available*u,(skills.length*rowH-gap)*u);
  list.name='AllocationSkillListContent';rowsScroll=list.parent!.parent!.getComponent(ScrollView)!;
  if(v.skillScroll)rowsScroll.scrollToOffset(new Vec2(0,v.skillScroll),0);
  const selection=Controls.skillSelection(ui,v,showDetail);
  skills.forEach((skill,i)=>{
   const rank=v.learned[skill.id]??0,old=original.learned[skill.id]??0,path=COMBAT_SKILL_ICONS[skill.id];
   selection.add(skill.id,Controls.skillRow(ui,list,{x:0,y:-targetH/2-i*rowH,height:targetH,action:'AllocationSkill:'+skill.id,run:()=>{v.skillScroll=rowsScroll!.getScrollOffset().y;selection.select(skill.id);},
    selected:skill.id===v.selected,changed:rank!==old,title:skill.name,
    level:rank?(old===rank?`${rank}级${skill.type==='ultimate'?'（'+t('allocation.ultimate')+'）':''}`:`${old} → ${rank}级`):t('allocation.locked',{level:skill.unlockLevel}),
    iconPath:path?'ui/combat-relief/'+path:undefined,iconName:'PreparationSkillIcon:'+skill.id}));
  });
  function showDetail(layer:Node){
   const detailText=(value:string,x:number,y:number,w:number,h:number,size:number,color=C.ink)=>text(ui,value,x,y,w,h,size,color,layer);
   const detailArt=(id:string,x:number,y:number,w:number,h:number,mode:true|'contain'='contain')=>P.art(ui,layer,id,ui.x(x),ui.y(y),w,h,mode);
   const detailRule=(x:number,y:number,w:number)=>P.rule(ui,layer,ui.x(x),ui.y(y),w);
   const skill=COMBAT_SKILLS[v.selected],rank=v.learned[skill.id]??0,old=original.learned[skill.id]??0,cost=SKILL_RANK_COSTS[rank+1]??0,current=skill.ranks[Math.max(0,old-1)],preview=skill.ranks[Math.max(0,rank-1)],next=skill.ranks[rank],investment=rank*(rank-1)/2-old*(old-1)/2;
   const Y=(y:number)=>!ui.referenceLayout?a+14+(y-56)*.76:ui.referenceY(y);
   const name=detailText(skill.name,653,Y(66),124,34,21);
   const level=detailText(rank?(old===rank?`${rank}级 / 5级`:`${old}级 → ${rank}级 / 5级`):t('allocation.locked',{level:skill.unlockLevel}),774,Y(66),110,28,14,F.color('state.selected'));level.horizontalAlign=Label.HorizontalAlign.RIGHT;
   for(const title of [name,level]){title.enableWrapText=false;title.overflow=Label.Overflow.SHRINK;}
   detailArt('skill-cost',710,Y(101),176,24,true);detailText(investment?t('allocation.upgrade',{count:investment}):rank<5?t('allocation.costShort',{count:cost}):t('allocation.maxed'),710,Y(101),170,26,16,C.gold).horizontalAlign=Label.HorizontalAlign.CENTER;
   const intellect=game.progressionView().attributes.intellect,facts=rankFacts(skill,current,intellect),after=rankFacts(skill,preview,intellect);
   facts.forEach((fact,i)=>{const y=Y(132+i*32);detailArt(fact.icon,604,y,20,20);detailText(fact.label,662,y,80,28,15);const val=detailText(`${fact.value}${fact.suffix} → ${after[i]?.value??fact.value}${fact.suffix}`,766,y,126,28,17,rank!==old?F.color('state.selected'):C.ink);val.horizontalAlign=Label.HorizontalAlign.RIGHT;val.enableWrapText=false;val.overflow=Label.Overflow.SHRINK;if(i===0)detailRule(710,y+12,238);});
   detailRule(710,Y(180),238);
   const stepY=!ui.referenceLayout?b-hu/2-25:ui.referenceY(256),descTop=Y(180)+5;
   const viewportH=Math.max(18,Math.floor((stepY-hu/2-gap-descTop)/18)*18);
   const description=[skillRoleLabel(skill),...skillRankFacts(skill,preview,game.skillDamageRange(skill.id,preview.maxDamagePerTargetS)),resourceCostText(skill),skillResourceText(skill.mechanic??preview.upgradeEffect??preview.evolution??'')].join('\n');
   const desc=ui.text(layer,description,0,0,238*u,viewportH*u,C.ink,D.typography.body*u);
   desc.verticalAlign=Label.VerticalAlign.TOP;desc.lineHeight=18*u;desc.overflow=Label.Overflow.RESIZE_HEIGHT;desc.updateRenderData(true);
   const descH=desc.node.getComponent(UITransform)!.height;
   const content=ui.scroll(layer,right.position.x,ui.y(descTop+viewportH/2),244*u,viewportH*u,descH);
   desc.node.parent=content;desc.node.setPosition(0,-descH/2);
   for(const delta of [-1,1]){
    const x=710+delta*(Math.max(hu,D.attributeRow.referenceButtonWidth)+gap)/2;
    const enabled=safe&&rank>0&&(delta<0?rank>1:rank<5&&remaining>=cost);
    P.step(ui,delta<0?'−':'+',ui.x(x)/u,ui.y(stepY)/u,'AllocationRank:'+delta,enabled,()=>{
     const plan={...v.learned,[skill.id]:rank+delta};
     if(skillPlanRemaining(original,plan)!==null){v.learned=plan;v.notice=t('allocation.preview');refresh();}
    },ui.referenceLayout?D.attributeRow.referenceButtonWidth:D.compactAttribute.stepWidth,layer);
   }
  }
  const hintY=ui.referenceLayout?ui.referenceY(300):b-10;
  art(ui,'info',601,hintY,16,17);
  const hint=text(ui,t('allocation.free'),721,hintY,216,20,11.5,C.ink);
  hint.enableWrapText=false;hint.overflow=Label.Overflow.SHRINK;
 }
 const ready=t(tab==='attributes'&&remaining>0?'allocation.attributeReady':'allocation.ready');
 ui.footer(!safe?access.reason:v.notice||(pending?t('allocation.preview'):ready),[{label:t('allocation.undo'),action:'AllocationUndo',enabled:pending,run:()=>{if(tab==='attributes')v.attributes={...original.attributes};else v.learned={...original.learned};v.notice='';refresh();}},{label:t(tab==='attributes'?'allocation.applyAttributes':'allocation.applySkills'),action:'AllocationApply',enabled:safe&&pending&&remaining>=0,primary:true,run:()=>{
  if(!game.allocationAvailability().available){refresh();return;}
  const ok=tab==='attributes'?game.applyAttributePlan(v.attributes,v.attributeToken):game.applySkillPlan(v.learned,v.skillToken);
  if(ok){v.attributeToken=game.attributePlanToken();v.skillToken=game.skillPlanToken();v.attributes={...game.state.progression.attributes};v.learned={...game.state.progression.learned};v.notice=t('allocation.saved');hud.actions.click('allocation-saved');}else{discardPreparationPreview(game);draft(game).notice=t('allocation.stale');refresh();}
 }},{label:t('return'),action:'close'}],undefined,footerLayout);
}
