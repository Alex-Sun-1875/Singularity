import {attributePointBudget} from '../data/CampaignProgression';
import {attackRangeText,damageRangeText,ELEMENTS,playerDamageTakenMultiplier,defenseRating} from '../../combat/data/CombatBalance';
import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {recommendedAttributeSpend,resourceForFamily,resourceProfile,stormWardBonus,skillResourceText,resourceCostText} from '../../combat/common/ClassResource';
import {Label,Node,ScrollView,Vec2} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {Hud} from '../../app/Hud';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {COMBAT_LOADOUTS,professionAcceptsItem,type CombatFamily} from '../common/CombatLoadouts';
import {ATTRIBUTES,SKILL_RANK_COSTS,skillPlanRemaining,type Attribute} from '../common/Progression';
import {COMBAT_SKILLS,COMBAT_SKILL_LIST,type CombatStyle} from '../../combat/data/PureSkills';
import {COMBAT_SKILL_ICONS} from '../../combat/runtime/CombatSkillIcons';
import {skillRoleLabel,skillRankFacts} from '../../combat/runtime/CombatSkillDescription';
import {EQUIPMENT} from '../../equipment/data/Equipment';
import {preparationText as t} from '../locales';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PreparationControls as Controls} from '../../shared/ui/PreparationControls';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';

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
function art(ui:RpgPanel,id:string,x:number,y:number,w:number,h:number,sliced=false){return P.art(ui,ui.panel,id,ui.x(x),ui.y(y),w,h,sliced);}
function rule(ui:RpgPanel,x:number,y:number,w:number){return P.rule(ui,ui.panel,ui.x(x),ui.y(y),w);}
function skillIcon(ui:RpgPanel,parent:Node,id:string,x:number,y:number,size:number){const path=COMBAT_SKILL_ICONS[id];return Controls.icon(ui,parent,path?'ui/combat-relief/'+path:undefined,x,y,size,'PreparationSkillIcon:'+id);}
function plaque(ui:RpgPanel,value:string,x:number,y:number,w:number,size=16){return Controls.identity(ui,{value,x,y,width:w,fontSize:size});}

export function renderProfessionPanel(hud:Hud,game:GameSession){
 const v=professionPreview(game),ui=new RpgPanel(hud,game,'profession','ProfessionPanel',true),u=ui.scale,gap=ui.gap/u,a=top(ui),b=bottom(ui),current=game.state.combat.family;
 const layout=D.layouts.profession;pane(ui,...layout.portrait,'ProfessionPortrait');const heroTop=a,heroH=b-heroTop-48;P.characterStage(ui,ui.panel,ui.x(103),ui.y(heroTop+heroH/2),Math.min(layout.portrait[1]-8,heroH*435/560),heroH);plaque(ui,t('hero',{level:game.state.progression.level}),102,b-32,174,15.5);
 if(ui.referenceLayout)P.caption(ui,ui.panel,t('currentProfession',{name:''}),t(`name.${current}`),ui.x(102),ui.y(b-10),200);else center(ui,t('currentProfession',{name:t(`name.${current}`)}),102,b-10,200,22,12.5,F.color('state.selected'));
 const cardW=(layout.cards.width-gap)/2,cardTop=ui.referenceLayout?ui.referenceY(layout.cards.referenceTop):a,cardH=Math.min(layout.cards.maxHeight,(b-cardTop-gap)/2),left=layout.cards.left;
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
 const detailStyle=D.sheetDetail;
 text(ui,t(`name.${v.family}`),710,Y(66),234,34,detailStyle.title);P.badge(ui,ui.panel,t(v.family===current?'current':'preview'),ui.x(808),ui.y(Y(66)),48,'gold');
 rule(ui,710,Y(89),236);text(ui,t(`role.${v.family}`),710,Y(107),234,26,15.5);rule(ui,710,Y(123),236);
 const weapon=UiSkin.asset(ui.panel,D.artwork.mainWeaponIcons[v.family],detailStyle.inlineIcon*u,detailStyle.inlineIcon*u,false);weapon.node.setPosition(ui.x(606),ui.y(Y(142)));
 text(ui,t('profession.weapon',{name:t(`weapon.${v.family}`)}),729,Y(142),218,25,detailStyle.body);
 const primary=t(`attribute.${resourceForFamily(v.family).attribute}`);
 art(ui,'stat-power',606,Y(169),19,20);text(ui,t('profession.primary',{name:primary}),729,Y(169),218,25,14.5,F.color('state.selected'));rule(ui,710,Y(183),236);
 [...(change.activeSlots??[]),change.ultimate].forEach((id,i)=>{if(id)skillIcon(ui,ui.panel,id,ui.x(606+i*(detailStyle.skillIcon+detailStyle.skillGap)),ui.y(Y(225)),detailStyle.skillIcon);});
 rule(ui,710,Y(272),236);art(ui,'info',606,Y(292),16,17);
 text(ui,t('previewOnly'),730,Y(292),214,26,14);
 const extra=change.offhand?t('profession.offhand',{name:EQUIPMENT[change.offhand].name}):change.weapon?t('profession.useWeapon',{name:game.itemView(change.weapon).name}):change.reason;
 if(change.offhand||!change.available)text(ui,extra,710,b-10,236,18,11.5,C.muted);
 const same=v.family===current&&change.weapon===game.state.equipment.weapon;
 ui.footer(v.busy?t('profession.loading'):v.notice||(!change.available?change.reason:t('profession.ready')),[{label:t('profession.cancel'),action:'ProfessionCancel',enabled:!v.busy,run:()=>{chooseProfession(game);renderProfessionPanel(hud,game);}},{label:same?t('profession.noChange'):t('profession.apply',{name:t(`name.${v.family}`).slice(0,2)}),action:'profession-apply',enabled:!v.busy&&!same&&change.available,primary:true},{label:t('return'),action:'close',enabled:!v.busy}]);
}

/** Stack the original artwork in reading order. Only the left column may
 * extend into the vacant part of the footer on short landscape displays. */
function compactAllocationRail(ui:RpgPanel,a:number,b:number){
 const spec=D.allocationRail,[left,span]=D.layouts.allocation.attributeSidebar,u=ui.scale,px=ui.logicalPixel/u;
 const w=span-spec.outerInset-spec.innerInset,x=left+spec.outerInset+w/2,hit=ui.hit/u,gap=ui.gap/u;
 const step=hit+gap,first=a+hit/2;
 // Bring the two faces to the adjacent edges of their full touch targets.
 // The rule can sit in the blank margin. Keep the sword below the second target.
 const crestInset=Math.min(14*px,Math.max(4*px,hit-D.tab.height-5*px)),identityTop=a+2*hit+gap-crestInset;
 const plaqueH=Math.max(D.identity.height,ui.minFont/u*1.5),jobH=Math.max(19,ui.minFont/u*D.typography.lineHeight);
 const counterFace=Math.min(hit,Math.max(35*px,48)),pad=2*px;
 const crest=Math.min(spec.maxCrestLogical*px,Math.max(spec.minCrestLogical*px,w*spec.crestWidthFraction/spec.crestAspect));
 const minIdentity=crest+plaqueH+jobH+crestInset+3*pad;
 const end=Math.min((ui.height-ui.gap)/u,Math.max(b,identityTop+minIdentity+pad+counterFace));
 return {x,w,hit,first,step,identityTop,identityBottom:end-counterFace-pad,crestInset,plaqueH,jobH,counterFace,end};
}
function allocationSidebar(ui:RpgPanel,game:GameSession,tab:'attributes'|'skills',remaining:number,spent:number,canAllocate:boolean,rail?:ReturnType<typeof compactAllocationRail>){
 const v=draft(game),u=ui.scale,hu=ui.hit/u,gap=ui.gap/u,a=top(ui),b=bottom(ui),skill=tab==='skills';
 const x=rail?.x??(skill?187:93),w=rail?.w??(skill?96:160);
 const faceH=Math.max(D.tab.height,D.tab.selectedHeight),hitH=ui.referenceLayout?D.tab.referenceHitHeight:hu;
 const slotH=Math.max(hitH,faceH),first=rail?.first??a+slotH/2,step=rail?.step??Math.max(hitH,(D.tab.height+D.tab.selectedHeight)/2)+gap;
 const lift=Math.max(0,ui.referenceY(skill?62:67)-first),Y=(value:number)=>ui.referenceY(value)-lift;
 if(skill){pane(ui,0,132,'AllocationHero');const heroTop=a,h=!ui.referenceLayout?b-a-49:b-heroTop;P.characterStage(ui,ui.panel,ui.x(66),ui.y(heroTop+h/2),Math.min(126,h*276/659),h);if(!ui.referenceLayout){plaque(ui,t('hero',{level:game.state.progression.level}),66,b-32,122,12.5);center(ui,t(`name.${game.state.combat.family}`),66,b-11,124,20,12,F.color('state.selected'));}}
 (['attributes','skills'] as const).forEach((id,i)=>Controls.tab(ui,{
  x,y:first+i*step,width:w,action:'AllocationTab:'+id,label:t(`allocation.${id}`),selected:id===tab,fontSize:skill?15.5:rail?D.typography.sideTab:19,
  faceRise:rail?(i===0?D.tab.selectedHeight-rail.hit:rail.hit-D.tab.height)/2:(slotH-faceH)/2,run:()=>ui.hud.actions.click('allocation:'+id),
 }));
 if(skill){const cy=!ui.referenceLayout?a+hu*2.5+2*gap:Y(174),n=ui.button(ui.panel,'',ui.x(x),ui.y(cy),w*u,'AllocationFamily',true,false,Math.max(ui.hit,46*u),()=>ui.hud.showList(t('allocation.familyTitle'),t('allocation.familyHint'),[...FAMILIES,'COM' as const].map(f=>({label:t(`name.${f}`),detail:f===game.state.combat.family?t('current'):'',action:'allocation-browse:'+f})),[{back:true,label:t('back'),action:'allocation:skills'}]),'catalog');const kind=v.family==='WAR'?'war':v.family==='BOW'?'bow':v.family==='THU'?'thu':'fir',motif=UiSkin.asset(n,'rpg-profession-'+kind+'-v1',90*u,38*u,false);motif.node.setPosition(0,0);if(ui.referenceLayout){plaque(ui,t('hero',{level:game.state.progression.level}),x,Y(214),106,13);P.caption(ui,ui.panel,t('currentProfession',{name:''}),t(`name.${game.state.combat.family}`),ui.x(x),ui.y(Y(237)),108,12);rule(ui,x,Y(258),88);}}
 else if(rail)Controls.crestIdentity(ui,rail,t('hero',{level:game.state.progression.level}),t('currentProfession',{name:''}),t(`name.${game.state.combat.family}`));
 else{rule(ui,x,Y(145),146);art(ui,'crest-sword',x,Y(177),47,51);plaque(ui,t('hero',{level:game.state.progression.level}),x,Y(214),138,14.5);P.caption(ui,ui.panel,t('currentProfession',{name:''}),t(`name.${game.state.combat.family}`),ui.x(x),ui.y(Y(237)),170);rule(ui,x,Y(257),146);}
 const counterH=rail?.hit??(!ui.referenceLayout?hu:Math.max(hu,skill?52:60)),counterY=!ui.referenceLayout?(rail?.end??b)-counterH/2:Y(skill?292:300),before=skill?game.state.progression.skillPoints:game.state.progression.unspentPoints;
 Controls.pointCounter(ui,{x,y:counterY,width:w,height:counterH,faceHeight:rail?.counterFace,variant:skill?'skill':'attribute',action:'AllocationRespec',enabled:canAllocate,
  title:t(skill?'allocation.remainingSkills':rail&&w*u<118*ui.logicalPixel?'allocation.remainingShort':'allocation.remainingAttributes',{before,after:remaining}),subtitle:t(skill?'allocation.skillSpent':'allocation.attributeSpent',{count:spent}),
  run:()=>ui.hud.show(t('allocation.respecTitle'),t('allocation.respecHint'),[...(!skill?[...(remaining>0?[{label:t('allocation.previewSuggested'),action:'allocation-reset:recommended'}]:[]),{label:t('allocation.respecAttributes'),action:'allocation-reset:attributes'}]:[{label:t('allocation.respecFamily'),action:'allocation-reset:family'},{label:t('allocation.respecAll'),action:'allocation-reset:all'}]),{label:t('cancel'),action:'allocation:'+tab}])});
}
function allocationScroll(hud:Hud):ScrollView|undefined {const find=(n:Node):Node|undefined=>n.name==='AllocationSkillListContent'?n:n.children.map(find).find(Boolean);return find(hud.modal)?.parent?.parent?.getComponent(ScrollView)??undefined;}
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
 const v=draft(game),ui=new RpgPanel(hud,game,'allocation',tab==='attributes'?'AttributeAllocationPanel':'SkillAllocationPanel',true),u=ui.scale,hu=ui.hit/u,gap=ui.gap/u,a=top(ui),b=bottom(ui),refresh=()=>{if(tab==='skills')v.skillScroll=allocationScroll(hud)?.getScrollOffset().y??0;renderAllocationPanel(hud,game,tab,{rows:rowsScroll?.getScrollOffset().y??0,changes:changesScroll?.getScrollOffset().y??0});};
 const original=game.state.progression,remaining=tab==='attributes'?attributePointBudget(original.level)-ATTRIBUTES.reduce((n,k)=>n+v.attributes[k]-10,0):skillPlanRemaining(original,v.learned)??0,pending=tab==='attributes'?ATTRIBUTES.some(k=>v.attributes[k]!==original.attributes[k]):Object.keys(v.learned).some(k=>v.learned[k]!==original.learned[k]),spent=(tab==='attributes'?original.unspentPoints:original.skillPoints)-remaining;
 const skillMode=tab==='skills',layout=D.layouts.allocation,sidebar=skillMode?layout.skillSidebar:layout.attributeSidebar;
 const rail=!skillMode&&!ui.referenceLayout?compactAllocationRail(ui,a,b):undefined;
 ui.column(sidebar[0],sidebar[1],'AllocationSidebar',rail?ui.y(rail.end):ui.bodyBottom);allocationSidebar(ui,game,tab,remaining,spent,safe,rail);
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
   {name:t('panel.baseDamage'),icon:'stat-power',before:damageRangeText(before.baseDamage),after:damageRangeText(after.baseDamage)},
   {name:t('allocation.resourceMax',{name:resource.name}),icon:'stat-plan',before:String(before.maxResource),after:String(after.maxResource)},
   {name:t('allocation.accuracy'),icon:'stat-target',before:rating(before.accuracy),after:rating(after.accuracy)},
   {name:t('allocation.evasion'),icon:'stat-radius',before:rating(before.evasion),after:rating(after.evasion)},
   {name:t('allocation.critChance'),icon:'stat-target',before:before.criticalChance.toFixed(2)+'%',after:after.criticalChance.toFixed(2)+'%'},
   {name:t('allocation.physicalReduction'),icon:'stat-plan',before:reduction(before.defense.armor)+'%',after:reduction(after.defense.armor)+'%'},
  ];
  const oldElements=elemental(before),newElements=elemental(after),same=(values:string[])=>values.every(value=>value===values[0]);
  if(same(oldElements)&&same(newElements)){
   metrics.push({name:t('allocation.elementalReduction'),icon:'stat-plan',before:oldElements[0],after:newElements[0]});
  }else{
   const names=['allocation.fireReduction','allocation.lightningReduction','allocation.arcaneReduction'] as const;
   names.forEach((name,i)=>metrics.push({name:t(name),icon:'stat-plan',before:oldElements[i],after:newElements[i]}));
  }
  const growth=t('allocation.primaryGrowth',{value:5-Math.max(0,after.attributes[resource.attribute]-10)%5});
  const noteH=Math.max(34,2.65*ui.minFont/u),listTop=topY-titleH-5;
  const changes=Controls.statList(ui,right,listTop,w,h-titleH-noteH-12,metrics.map(r=>({name:r.name,icon:r.icon,before:r.before,value:r.after})),
   (root,id,x,y,size)=>P.art(ui,root,id,x,y,size,size));
  changesScroll=changes.parent?.parent?.getComponent(ScrollView)??undefined;
  if(offset.changes)changesScroll?.scrollToOffset(new Vec2(0,offset.changes),0);
  P.rule(ui,right,0,(-topY+noteH+3)*u,w);
  P.art(ui,right,'info',(-w/2+7)*u,(-topY+noteH/2)*u,14,14);
  ui.text(right,growth,9*u,(-topY+noteH/2)*u,(w-20)*u,noteH*u,C.muted,D.typography.small*u);
 }else{
  const skills=COMBAT_SKILL_LIST.filter(s=>s.style===v.family);if(!skills.some(s=>s.id===v.selected))v.selected=skills[0].id;
  const headingY=!ui.referenceLayout?a+11:ui.referenceY(54);rule(ui,298,headingY,76);rule(ui,518,headingY,76);center(ui,t('allocation.mainSkills'),408,headingY,300,22,16);
  const listTop=!ui.referenceLayout?a+28:ui.referenceY(72),available=b-listTop,minHeight=Math.max(hu,D.skillRow.height);
  const visible=Math.max(1,Math.floor((available+gap)/(minHeight+gap)));
  const rowH=skills.length>visible?(available+gap)/visible:minHeight+gap,targetH=rowH-gap;
  const list=ui.scroll(middle,0,ui.y((listTop+b)/2)-ui.bodyY,304*u,available*u,(skills.length*rowH-gap)*u);
  list.name='AllocationSkillListContent';if(v.skillScroll)list.parent!.parent!.getComponent(ScrollView)!.scrollToOffset(new Vec2(0,v.skillScroll),0);
  skills.forEach((skill,i)=>{
   const rank=v.learned[skill.id]??0,old=original.learned[skill.id]??0,path=COMBAT_SKILL_ICONS[skill.id];
   Controls.skillRow(ui,list,{x:0,y:-targetH/2-i*rowH,height:targetH,action:'AllocationSkill:'+skill.id,run:()=>{v.selected=skill.id;refresh();},
    selected:skill.id===v.selected,changed:rank!==old,title:skill.name,
    level:rank?(old===rank?`${rank}级${skill.type==='ultimate'?'（'+t('allocation.ultimate')+'）':''}`:`${old} → ${rank}级`):t('allocation.locked',{level:skill.unlockLevel}),
    iconPath:path?'ui/combat-relief/'+path:undefined,iconName:'PreparationSkillIcon:'+skill.id});
  });
  const skill=COMBAT_SKILLS[v.selected],rank=v.learned[skill.id]??0,old=original.learned[skill.id]??0,cost=SKILL_RANK_COSTS[rank+1]??0,current=skill.ranks[Math.max(0,old-1)],preview=skill.ranks[Math.max(0,rank-1)],next=skill.ranks[rank],investment=rank*(rank-1)/2-old*(old-1)/2;
  const Y=(y:number)=>!ui.referenceLayout?a+14+(y-56)*.76:ui.referenceY(y);
  text(ui,skill.name,649,Y(66),130,34,skill.name.length>4?21:24);const level=text(ui,rank?(old===rank?`${rank}级 / 5级`:`${old}级 → ${rank}级 / 5级`):t('allocation.locked',{level:skill.unlockLevel}),777,Y(66),116,28,14,F.color('state.selected'));level.horizontalAlign=Label.HorizontalAlign.RIGHT;
  art(ui,'skill-cost',710,Y(101),176,24,true);center(ui,investment?t('allocation.upgrade',{count:investment}):rank<5?t('allocation.costShort',{count:cost}):t('allocation.maxed'),710,Y(101),170,26,16,C.gold);
  const intellect=game.progressionView().attributes.intellect,facts=rankFacts(skill,current,intellect),after=rankFacts(skill,preview,intellect);
  facts.forEach((fact,i)=>{const y=Y(132+i*32);art(ui,fact.icon,604,y,20,20);text(ui,fact.label,662,y,80,28,15);const val=text(ui,`${fact.value}${fact.suffix} → ${after[i]?.value??fact.value}${fact.suffix}`,768,y,128,28,17,rank!==old?F.color('state.selected'):C.ink);val.horizontalAlign=Label.HorizontalAlign.RIGHT;if(i===0)rule(ui,710,y+12,238);});
  rule(ui,710,Y(180),238);const description=[skillRoleLabel(skill),...skillRankFacts(skill,preview,game.skillDamageRange(skill.id,preview.maxDamagePerTargetS)),resourceCostText(skill),skillResourceText(skill.mechanic??preview.upgradeEffect??preview.evolution??'')].join('\n'),descH=Math.max(42,description.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/17)),0)*18),content=ui.scroll(right,0,ui.y(Y(205)+(!ui.referenceLayout?8:0))-ui.bodyY,244*u,42*u,descH*u),desc=ui.text(content,description,0,-descH*u/2,238*u,descH*u,C.ink,13.5*u);desc.verticalAlign=Label.VerticalAlign.TOP;desc.lineHeight=18*u;
  [-1,1].forEach((delta,i)=>P.step(ui,delta<0?'−':'+',650+i*114,!ui.referenceLayout?b-hu/2-25:ui.referenceY(256),'AllocationRank:'+delta,safe&&rank>0&&(delta<0?rank>1:rank<5&&remaining>=cost),()=>{const plan={...v.learned,[skill.id]:rank+delta};if(skillPlanRemaining(original,plan)!==null){v.learned=plan;v.notice=t('allocation.preview');refresh();}},58));
  art(ui,'info',611,!ui.referenceLayout?b-10:ui.referenceY(300),16,17);text(ui,t('allocation.free'),740,!ui.referenceLayout?b-10:ui.referenceY(300),238,20,11.5,C.ink);
 }
 const ready=t(tab==='attributes'&&remaining>0?'allocation.attributeReady':'allocation.ready');
 ui.footer(!safe?access.reason:v.notice||(pending?t('allocation.preview'):ready),[{label:t('allocation.undo'),action:'AllocationUndo',enabled:pending,run:()=>{if(tab==='attributes')v.attributes={...original.attributes};else v.learned={...original.learned};v.notice='';refresh();}},{label:t(tab==='attributes'?'allocation.applyAttributes':'allocation.applySkills'),action:'AllocationApply',enabled:safe&&pending&&remaining>=0,primary:true,run:()=>{
  if(!game.allocationAvailability().available){refresh();return;}
  const ok=tab==='attributes'?game.applyAttributePlan(v.attributes,v.attributeToken):game.applySkillPlan(v.learned,v.skillToken);
  if(ok){v.attributeToken=game.attributePlanToken();v.skillToken=game.skillPlanToken();v.attributes={...game.state.progression.attributes};v.learned={...game.state.progression.learned};v.notice=t('allocation.saved');hud.actions.click('allocation-saved');}else{discardPreparationPreview(game);draft(game).notice=t('allocation.stale');refresh();}
 }},{label:t('return'),action:'close'}],undefined,rail&&rail.end-b>gap+4*ui.logicalPixel/u?{statusOffset:sidebar[1]*u}:undefined);
}
