import {gearReward,materials,showRewardPanel} from '../../shared/ui/RewardPanel';
import {REWARD_RIM} from '../../shared/ui/RewardAtlas';
import {rewardText as R} from '../../shared/i18n/RewardText';
import {BlockInputEvents,Color,isValid,Label,type Node,Size,SpriteFrame,UITransform,sys} from 'cc';
import {FlatActors} from '../../actors/runtime/FlatActors';
import {FlatCharacterPreview} from '../../actors/runtime/FlatCharacterPreview';
import type {EnemyState,GameSession} from '../../core/GameSession';
import {BOSS_LOOT_POLICY,bossRewardKind,type BossDiceView} from '../../equipment/common/BossLoot';
import {encounterText as text} from '../../chapters/chapter-02/locales/ChapterTwoEncounterText';
import {bossText as tr} from '../locales/bosses';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../../data/campaign/Campaign';
import {EQUIPMENT,type ItemDef} from '../../data/equipment/Equipment';
import {EquipmentArt} from '../../equipment/runtime/EquipmentArt';
import {equipmentIconFrame} from '../../equipment/runtime/EquipmentIconFrame';
import {equipmentBasePresentation,equipmentTypeName} from '../../equipment/runtime/EquipmentPresentation';
import {itemForgingView} from '../../crafting/common/EquipmentForging';
import {itemGemView} from '../../gems/common/GemWorkshop';
import type {D20RollPanel} from '../../dice/runtime/D20RollPanel';
import {TREASURE_ART} from '../../treasure/runtime/TreasureDie';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {GoldPanelShell} from '../../shared/ui/GoldPanelShell';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {UiChrome} from '../../shared/ui/UiChrome';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {preparationSkinAsset} from '../../shared/ui/PreparationTheme';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import type {Hud} from '../../app/Hud';

const percent=(value:number)=>Number((value*100).toFixed(3));
export function eliteRewardText(){
 return text('boss.eliteRules',{epic:percent(BOSS_LOOT_POLICY.epic),pity:BOSS_LOOT_POLICY.epicPity});
}
export function randomBossRewardText(chapter:number){
 if(chapter<=2)return text('boss.earlyDice',{epic:BOSS_LOOT_POLICY.epicPity,artifact:percent(BOSS_LOOT_POLICY.artifact)});
 return text('boss.randomRules')+'\n'+text('boss.randomRates',{epic:percent(BOSS_LOOT_POLICY.epic),legendary:percent(BOSS_LOOT_POLICY.legendary),artifact:percent(BOSS_LOOT_POLICY.artifact)})+'\n'+text('boss.randomPity',{epic:BOSS_LOOT_POLICY.epicPity,legendary:BOSS_LOOT_POLICY.legendaryPity});
}
export function bossRewardSummary(enemy:string|Pick<EnemyState,'bossId'>){
 const kind=bossRewardKind(enemy);
 return kind==='fixed'?text('boss.fixedShort'):kind==='random'?text('boss.randomShort'):kind==='elite'?text('boss.eliteShort'):'';
}

export const bossDiceName=(view:BossDiceView)=>(CAMPAIGN_ENEMY_TEMPLATES[view.bossId]?.name??view.bossId).split('·').pop()!;

const DISMISS='boss-dice:leave';

const hex=(value:string)=>new Color().fromHEX(value);
/** Drawn from the equipment reward reference, with separate colors for each text role. */
const EQUIPMENT_LOOT_COLORS={
 panel:hex('#201912'),artWell:hex('#181310'),artBorder:hex('#d09f65c2'),
 header:hex('#c9a375'),source:hex('#d3b693'),name:hex('#f4e2c2'),quality:hex('#e9a66a'),
 type:hex('#c7b092'),unique:hex('#bda17d'),section:hex('#bc966b'),stat:hex('#d5c2a4'),
 value:hex('#f1dfc4'),effectName:hex('#efc390'),effectBody:hex('#e6d3b5'),cooldown:hex('#bb9d79'),
 effectFill:new Color(33,24,17,182),effectBorder:new Color(118,81,55,143),effectAccent:new Color(157,106,64,233),
 loreLabel:hex('#bf936b'),lore:hex('#d1ba9a'),stored:hex('#bcbf93'),buttonInk:hex('#25170f'),secondaryInk:hex('#dbc2a0'),
};
const P=EQUIPMENT_LOOT_COLORS;
const LEATHER='ui/quiet-bronze/leather-inset-v8';
const LEATHER_TINT=new Color(255,255,255,66);


function rewardPanel(hud:Hud,name:string,layout:'offer'|'equipment'){
 const {width,height,uiUnit:u}=hud,safe=sys.getSafeAreaRect(false);
 const left=Math.max(-width/2,safe.x-width/2),right=Math.min(width/2,safe.x+safe.width-width/2);
 const bottom=Math.max(-height/2,safe.y-height/2),top=Math.min(height/2,safe.y+safe.height-height/2);
 const equipment=layout==='equipment',offer=layout==='offer';
 const safeWidth=right-left;
 const w=Math.min((offer?568:708)*u,safeWidth-24*u,offer?safeWidth*.84:safeWidth);
 const h=Math.min((offer?333:360)*u,top-bottom-18*u);
 const hit=Math.max(48*u,hud.touchTargetSize),gap=8*u,pad=25*u,footerY=-h/2+hit/2+7*u;
 hud.clearModal();
 const backdrop=hud.node('BossLootBackdrop',hud.modal,0,0,width,height);
 backdrop.addComponent(BlockInputEvents);
 const veil=UiSkin.sprite(backdrop,TREASURE_ART+'veil',width,height,equipment?new Color(255,255,255,235):Color.WHITE);
 veil.node.name='BossLootVeil';
 const panel=hud.node(name,backdrop,(left+right)/2,(top+bottom)/2,w,h);
 const shell=panel.addComponent(GoldPanelShell);
 shell.configure({title:tr('loot.title'),width:w,height:h,unit:u,hit,mobile:sys.isMobile,fill:offer?new Color(34,24,17):P.panel,
  frame:offer?{borderSkin:REWARD_RIM,pixelScale:396*u/864,surface:{skin:'leather-inset-v8',tint:new Color(255,245,230,92),inset:5*u}}:
   {pixelScale:17*u/48,surface:{skin:'leather-inset-v8',tint:LEATHER_TINT,inset:9*u}},
  titleRuleOpacity:232,centeredTitle:offer,titleRuleY:(offer?59:49)*u,dismissAction:'boss-dice:close',viewport:hud},action=>hud.actions.click(action));
 const title=panel.getChildByName('MenuTitle')!.getComponent(Label)!;
 title.fontSize=(offer?23:15)*u;title.color=offer?C.goldLight:P.header;
 const bodyTop=h/2-(offer?75:55)*u,bodyBottom=footerY+hit/2+(offer?9:5)*u,bodyH=bodyTop-bodyBottom;
 const inner=w-2*pad,leftW=offer?inner:Math.min(inner*.32,bodyH);
 const rightW=offer?inner:inner-leftW-23*u,bodyX=w/2-pad-rightW/2;
 const art=hud.node(offer?'BossLootTable':'BossLootArtwork',panel,offer?0:-w/2+pad+leftW/2,(bodyTop+bodyBottom)/2,leftW,bodyH);
 const text=(parent:Node,id:string,value:string,x:number,y:number,width:number,size:number,color=C.ink,align=Label.HorizontalAlign.LEFT)=>{
  const label=hud.text(parent,value,x,y,width,size*u,color,size*1.55*u);
  label.node.name=id;applyRpgFont(label);label.horizontalAlign=align;
  label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;label.lineHeight=size*1.4*u;
  return label;
 };
 const buttonW=Math.min((offer?184:158)*u,inner*(offer ? .43 : .29)),primaryX=offer?(buttonW+gap)/2:w/2-pad-buttonW/2;
 const action=(label:string,route:string,primary:boolean,x:number)=>{
  const node=hud.node(route,panel,x,footerY,buttonW,hit);
  const appearance=offer?{primary,pixelScale:.46*u}:
   {skin:primary?'rpg-button-gold-v3':'rpg-button-dark-v3',ink:equipment?(primary?P.buttonInk:P.secondaryInk):(primary?C.dark:C.ink)};
  node.addComponent(GoldMenuButton).configure({label,width:buttonW,height:hit,unit:u,fontSize:14*u,visualHeight:36*u,...appearance},()=>hud.actions.click(route));
 };
 shell.divider(panel,'title',bodyBottom-4*u,inner,0,equipment?214:255);
 const footer=(primary:string,route:string,secondary?:string,status?:string)=>{
  action(primary,route,true,primaryX);
  if(secondary)action(secondary,DISMISS,false,primaryX-buttonW-gap);
  if(status){
   const statusW=inner-buttonW-(secondary?buttonW+gap:0)-gap;
   text(panel,'BossLootStatus',status,-w/2+pad+statusW/2,footerY,statusW,13,equipment?P.stored:C.muted);
  }
 };
 return {panel,art,shell,text,footer,u,w,h,pad,hit,bodyTop,bodyH,bodyX,rightW,leftW};
}

function showRollOffer(hud:Hud,view:BossDiceView){
 const {art:body,shell,text,footer,u,w,bodyH,rightW}=rewardPanel(hud,'BossLootReady','offer');
 const contentW=rightW-28*u,figureColumnW=Math.min(168*u,contentW*.36),gutter=12*u;
 const tableW=contentW-figureColumnW-gutter,tableX=(figureColumnW+gutter)/2;
 const table=hud.node('BossLootRewardColumns',body,tableX,0,tableW,bodyH);
 const top=bodyH/2,pointsW=52*u,columnGap=52*u;
 const pointsX=(pointsW-tableW)/2,rewardW=tableW-pointsW-columnGap,rewardX=(pointsW+columnGap)/2;
 text(table,'BossLootPointsHeading',tr('loot.points'),pointsX,top-9*u,pointsW,12,C.muted);
 text(table,'BossLootRewardHeading',tr('loot.rewards'),rewardX,top-9*u,rewardW,12,C.muted);
 shell.divider(table,'title',top-19*u,tableW);
 const rows=[
  ['1–6',tr('loot.gold',{count:12}),C.ink],['7–12',tr('loot.iron',{count:3}),C.ink],
  [view.main?'13–17':'13–18',tr('loot.drills',{count:2}),C.ink],
  [view.main?'18–19':'19',tr('loot.epicGear'),F.color('quality.epic')],
  ['20',tr(!view.main?'loot.eliteTop':view.chapter<=2?'loot.earlyTop':'loot.mainTop'),C.goldLight],
 ] as const;
 const pitch=Math.min(27*u,(bodyH-42*u)/rows.length);
 const rowCenter=(index:number)=>top-20*u-(index+.5)*pitch;
 const tableLeft=tableX-tableW/2;
 const figureW=Math.min(156*u,figureColumnW),figureX=(tableLeft-w/2)/2;
 // Center against the table, with the feet kept above the last score row.
 const lastRow=rowCenter(rows.length-1),figureY=(top+lastRow)/2;
 const figureH=Math.min(156*u,top-lastRow-4*u);
 const figure=hud.node('BossLootFullBody',body,figureX,figureY,figureW,figureH);
 const caption=text(body,'BossLootBossName',bossDiceName(view),figureX,figureY-figureH/2-14*u,Math.min(120*u,figureColumnW),15,C.goldLight,Label.HorizontalAlign.CENTER);
 void FlatActors.bossStandingArt(view.bossId).then(art=>{
  if(!art)return;
  const {texture,rect,flipX}=art;
  texture.addRef();
  if(!isValid(figure,true)){texture.decRef();return;}
  const frame=new SpriteFrame();
  frame.reset({texture,rect,originalSize:new Size(rect.width,rect.height)});
  frame.packable=false;frame.flipUVX=flipX;
  const imageHeight=Math.min(figureH,figureW*rect.height/rect.width);
  caption.node.setPosition(figureX,figureY-imageHeight/2-14*u);
  const preview=new FlatCharacterPreview(figure,frame,figureW,figureH);
  hud.modalDisposers.add(()=>{preview.destroy();frame.destroy();texture.decRef();});
 }).catch(error=>console.warn('[Boss loot] Standing art unavailable for '+view.bossId,error));
 rows.forEach(([range,reward,tone],index)=>{
  const y=rowCenter(index);
  text(table,'BossLootPointBand',range,pointsX,y,pointsW,15,tone);
  text(table,'BossLootRewardBand',reward,rewardX,y,rewardW,14,tone);
  if(index<rows.length-1)shell.divider(table,'row',y-pitch/2,tableW);
 });
 const pity=[tr('loot.epicPity',{count:view.epicMisses+1,total:BOSS_LOOT_POLICY.epicPity})];
 if(view.main&&view.chapter<=2)pity.push(tr('loot.earlyBonus'));
 if(view.main&&view.chapter>2)pity.push(tr('loot.legendPity',{count:view.legendMisses+1,total:BOSS_LOOT_POLICY.legendaryPity}));
 text(table,'BossLootGuarantees',pity.join('   ·   '),0,-bodyH/2+10*u,tableW,12,C.muted);
 footer(tr('loot.roll'),'boss-dice:roll',tr('loot.later'));
}

type RewardPanel=ReturnType<typeof rewardPanel>;
type DetailRow={label:string;value:string};

function lootOrigin(view:BossDiceView){
 return bossDiceName(view)+' · '+tr('loot.result',{score:view.score});
}

function resultFooter(footer:RewardPanel['footer'],view:BossDiceView,equipment:boolean){
 if(view.claimed)footer(tr('loot.continue'),DISMISS,undefined,tr(equipment?'loot.stored':'loot.collected'));
 else footer(tr('loot.claim'),'boss-dice:claim',tr('loot.later'),tr('loot.capacity'));
}

function mountEquipmentArt(hud:Hud,ui:RewardPanel,item:ItemDef){
 const {art,u,leftW,bodyH}=ui,height=bodyH-4*u;
 const surface=hud.node('BossLootArtLeather',art,0,0,leftW,height);
 const fill=surface.addComponent(CompactGraphics),inset=2*u;
 fill.fillColor=P.artWell;
 fill.roundRect(-leftW/2+inset,-height/2+inset,leftW-2*inset,height-2*inset,7*u);fill.fill();
 UiSkin.sprite(surface,LEATHER,leftW-15*u,height-15*u,LEATHER_TINT);
 const frame=UiSkin.asset(art,'rpg-equipment-quality-frame-v5',leftW,height,true,12*u/21);
 frame.color=P.artBorder;
 if(item.quality==='传奇'||item.quality==='神器'){
  const corners=hud.node('BossLootCornerwork',art,0,0,leftW,height);
  corners.setScale(.8*u,.8*u,1);
  UiChrome.cornerOrnaments(corners,leftW/(.8*u)-34,height/(.8*u)-34);
 }
 EquipmentArt.rawIcon(art,item,leftW-32*u,height-25*u);
}

function showEquipmentLoot(hud:Hud,game:GameSession,view:BossDiceView,item:ItemDef){
 const ui=rewardPanel(hud,'BossLootResult','equipment');
 const {panel,shell,text,u,w,h,pad,hit,bodyTop,bodyH,bodyX,rightW}=ui;
 const s=game.state,display=game.itemView(item.id);
 mountEquipmentArt(hud,ui,item);
 const originW=Math.min(237*u,w*.35),originRight=w/2-pad-hit;
 text(panel,'BossLootSource',lootOrigin(view),originRight-originW/2,h/2-shell.metrics.titleY,originW,13,P.source,Label.HorizontalAlign.RIGHT);

 text(panel,'BossLootItemName',display.name,bodyX,bodyTop-16*u,rightW,29,P.name);
 const pity=view.pity?tr(view.pity==='epic'?'loot.epicMarker':'loot.legendMarker'):'';
 const unique=item.quality==='传奇'||item.quality==='神器';
 const type=[equipmentTypeName(item),pity].filter(Boolean).join(' · ');
 const typeW=unique?rightW*.67:rightW,qualityW=(item.quality.length*13+7)*u,left=bodyX-rightW/2;
 text(panel,'BossLootItemQuality',item.quality,left+qualityW/2,bodyTop-41*u,qualityW,13,unique?P.quality:F.color(qualityFeedbackRole(item.quality)));
 text(panel,'BossLootItemType',type,left+(typeW+qualityW)/2,bodyTop-41*u,typeW-qualityW,13,P.type);
 if(unique)text(panel,'BossLootUnique',tr('loot.unique'),bodyX+typeW/2,bodyTop-41*u,rightW-typeW,12,P.unique,Label.HorizontalAlign.RIGHT);
 const contentTop=bodyTop-49*u,viewportH=bodyH-(bodyTop-contentTop)-4*u;
 const titleRule=UiSkin.asset(panel,'rpg-equipment-title-rule-v5',rightW,5*u,false);
 titleRule.color=new Color(255,255,255,179);titleRule.node.setPosition(bodyX,contentTop);

 const base=equipmentBasePresentation(item,s.progression.level);
 const stats=base.stats.filter(row=>!['最大生命','护甲'].includes(row.label));
 if(display.maxHp)stats.push({label:'最大生命',value:'+'+Number(display.maxHp.toFixed(1))});
 if(display.armor)stats.push({label:'护甲',value:'+'+Number(display.armor.toFixed(1))});
 const forging=itemForgingView(s,item.id)!,gems=itemGemView(s,item.id);
 const upgrades:DetailRow[]=[
  {label:'强化等级',value:'＋'+forging.rank},
  {label:'上限／极限',value:`＋${forging.cap} / ＋${forging.maximum}`},
  {label:'强化属性',value:`${forging.affixes.length} / ${forging.capacity}`},
 ];
 if(gems.eligible){
  const used=gems.sockets.slice(0,gems.opened).filter(Boolean).length;
  upgrades.push({label:'宝石孔',value:tr('loot.sockets',{used,empty:gems.opened-used,locked:gems.capacity-gems.opened})});
 }
 const rowH=17*u,headingH=17*u,sectionH=headingH+Math.max(stats.length,upgrades.length)*rowH;
 const split=base.description.match(/^([^：:\n]{1,16})[：:]\s*(.+)$/s),description=split?.[2]??base.description;
 const interval=description.match(/，间隔(\d+(?:\.\d+)?)秒(?=[。；]|$)/);
 const effectText=interval?description.replace(interval[0],''):description;
 const measure=(name:string,value:string,width:number,color:Color)=>{
  if(!value)return undefined;
  const note=text(panel,name,value,0,0,width,12,color);
  note.enableWrapText=true;note.verticalAlign=Label.VerticalAlign.TOP;note.overflow=Label.Overflow.RESIZE_HEIGHT;
  note.lineHeight=16*u;note.updateRenderData(true);
  return {note,height:note.node.getComponent(UITransform)!.height};
 };
 const effect=measure('BossLootDescription',effectText,rightW-20*u,P.effectBody);
 const lore=measure('BossLootLore',base.lore,rightW-49*u,P.lore);
 const effectH=effect?effect.height+22*u:0,loreH=lore?lore.height:0;
 const extraH=view.drills?rowH:0;
 const contentH=sectionH+extraH+(effect?effectH+4*u:0)+(lore?loreH+5*u:0)+2*u;
 const content=RpgPanel.scroll(hud,panel,bodyX,contentTop-viewportH/2-4*u,rightW,viewportH,contentH,u);
 const gap=22*u,columnW=(rightW-gap)/2;
 renderEquipmentColumn(ui,content,tr('loot.stats'),stats,-(columnW+gap)/2,columnW,headingH,rowH,true);
 renderEquipmentColumn(ui,content,tr('loot.upgrades'),upgrades,(columnW+gap)/2,columnW,headingH,rowH);
 const separator=UiSkin.asset(content,'settings-footer-rule-v11',4*u,sectionH-6*u,false);
 separator.color=new Color(255,255,255,133);separator.node.setPosition(0,-sectionH/2-3*u);
 let offset=sectionH;
 if(view.drills){
  text(content,'BossLootMaterial',tr('loot.drills',{count:view.drills}),0,-offset-rowH/2,rightW,13,C.goldLight);
  offset+=rowH;
 }
 if(effect){
  offset+=4*u;
  const card=hud.node('BossLootEffect',content,0,-offset-effectH/2,rightW,effectH);
  const mark=card.addComponent(CompactGraphics);
  mark.roundRect(-rightW/2+u,-effectH/2+.5*u,rightW-2*u,effectH-u,4*u);
  mark.fillColor=P.effectFill;mark.fill();
  mark.strokeColor=P.effectBorder;mark.lineWidth=u;mark.stroke();
  mark.strokeColor=P.effectAccent;mark.lineWidth=1.6*u;
  mark.moveTo(-rightW/2+u,-effectH/2+5*u);mark.lineTo(-rightW/2+u,effectH/2-5*u);mark.stroke();
  const lineW=rightW-20*u;
  text(card,'BossLootEffectName',split?.[1]??tr('loot.effect'),-lineW*.20,effectH/2-10*u,lineW*.60,13,P.effectName);
  if(interval)text(card,'BossLootEffectCooldown',tr('loot.cooldown',{seconds:interval[1]}),lineW*.31,effectH/2-10*u,lineW*.38,12,P.cooldown,Label.HorizontalAlign.RIGHT);
  effect.note.node.parent=card;effect.note.node.setPosition(0,-effectH/2+3*u+effect.height/2);
  offset+=effectH;
 }
 if(lore){
  offset+=5*u;
  text(content,'BossLootLoreTitle',tr('loot.lore'),-rightW/2+20*u,-offset-7*u,40*u,12,P.loreLabel);
  lore.note.node.parent=content;lore.note.node.setPosition(24.5*u,-offset-lore.height/2);
 }
 resultFooter(ui.footer,view,true);
}

function renderEquipmentColumn(ui:RewardPanel,content:Node,title:string,rows:DetailRow[],x:number,w:number,headingH:number,rowH:number,showIcons=false){
 const {text,shell,u}=ui;
 // Keep the existing alignment boxes at their displayed size. Rasterize the
 // short serif labels at twice the resolution so thin strokes retain the ink color.
 const line=(id:string,value:string,x:number,y:number,width:number,size:number,color:Color,align=Label.HorizontalAlign.LEFT)=>{
  const caption=text(content,id,value,x,y,width*2,size*2,color,align);
  caption.node.setScale(.5,.5,1);
 };
 line('BossLootSection',title,x,-headingH/2,w,12,P.section);
 const iconSpace=showIcons?16*u:0,left=x-w/2;
 rows.forEach(({label,value},index)=>{
  const y=-headingH-(index+.5)*rowH;
  const labelShare=label==='宝石孔' ? .35 : .46;
  const labelWidth=Math.max(w*labelShare,Math.min(w*.62,(label.length*11+1)*u+iconSpace));
  const valueWidth=w-labelWidth;
  if(showIcons){
   const icon=label==='等级要求'?'stat-level':label==='武器攻击'||label==='防御穿透'?'stat-weapon':'stat-plan';
   const art=UiSkin.asset(content,preparationSkinAsset(icon),12*u,12*u,false);
   art.color=new Color(255,255,255,212);
   art.node.name='BossLootStatIcon';art.node.setPosition(left+6*u,y);
  }
  line('BossLootStat',label,left+(iconSpace+labelWidth)/2,y,labelWidth-iconSpace,13,P.stat);
  line('BossLootValue',value,x+labelWidth/2,y,valueWidth,14,P.value,Label.HorizontalAlign.RIGHT);
  if(index<rows.length-1)shell.divider(content,'row',y-rowH/2,w,x,94);
 });
}

export function showBossDice(hud:Hud,game:GameSession,d20:D20RollPanel,view:BossDiceView,stage:'ready'|'dice'|'result',heldGold=0){
 if(stage==='ready'){showRollOffer(hud,view);return;}
 const item=view.item?EQUIPMENT[view.item]:undefined;
 if(stage==='dice'){
  const [gold,silver]=view.rolls;
  const preview=[...item?[gearReward(item.id)]:[],...materials(view)];
  d20.show(view.source,gold,'boss-dice:result',tr('loot.viewResult'),{rollMs:2050,settledMs:420},tr('loot.title'),silver,undefined,silver!==undefined,preview);
  return;
 }
 const items=[...item?[gearReward(item.id)]:[],...materials(view,{gold:heldGold})];
 const note=[heldGold?R.wallet:'',view.pity&&tr(view.pity==='epic'?'loot.epicMarker':'loot.legendMarker'),view.duplicate&&tr('loot.exhausted'),!view.claimed&&tr('loot.capacity')].filter(Boolean).join(' · ');
 const actions=view.claimed?[{label:tr('loot.continue'),action:DISMISS}]:
  [{label:tr('loot.claim'),action:'boss-dice:claim'},{label:tr('loot.later'),action:DISMISS}];
 showRewardPanel(hud,{title:R.boss,source:bossDiceName(view),rolls:view.rolls,score:view.score,items,note,
  heading:view.claimed?R.received:R.pending,actions:item?[...actions,{label:R.details,action:'reward-details',onClick:()=>showEquipmentLoot(hud,game,view,item)}]:actions});
}
