import {UI_METRICS} from '../shared/ui/UiMetrics';
import {BUILD_PROFILE} from '../shared/BuildProfile';
import {viewportMetrics} from '../platform/ViewportMetrics';
import {platformStorage} from '../platform/PlatformStorage';
import {currentLocale,type GameLocale} from '../shared/i18n/Localization';
import {skillWeaponRequirement} from '../combat/common/SkillWeapons';
import {CompactMask as Mask} from '../shared/ui/CompactMask';
import type {LocalMapCapture} from '../navigation/runtime/LocalMapCapture';
import {CompactGraphics} from '../shared/ui/CompactGraphics';
import {backpackNotice} from '../treasure/common/BackpackChests';
import {LabelVariants} from '../shared/ui/LabelVariants';
import {applyRpgFont,fitRpgLine} from '../shared/ui/RpgFont';
import {Node,Graphics,Label,Sprite,SpriteFrame,UITransform,Canvas,Camera,Layers,Color,Mat4,Vec2,Vec3,view,ResolutionPolicy,EventTouch,sys,director,Sorting2D,ButtonComponent as Button,BlockInputEvents} from 'cc';
import type {GameSession} from '../core/GameSession';
import type {Automation,NavigationTarget} from '../automation/common/Automation';
import type {JourneyGuidance} from '../journey/common/JourneyGuide';
import {journeyText} from '../journey/locales';
import {QuestTracker,type QuestTrackerLine} from '../journey/runtime/QuestTracker';
import {encounterText} from '../chapters/chapter-02/locales/ChapterTwoEncounterText';
import {AREAS} from '../data/world/WorldData';
import {EQUIPMENT,type ItemDef} from '../data/equipment/Equipment';
import {MapPanel} from '../navigation/runtime/MapPanel';
import {directionArrow} from '../navigation/common/DirectionArrow';
import {AdventureJournalPanel,type JournalOpenOptions} from '../journey/runtime/AdventureJournalPanel';
import {bountyNotice,guildName,type BountyTravel} from '../journey/common/MercenaryContracts';
import {specialQuestNotices} from '../journey/common/AdventureJournal';
import {HUD_FEEDBACK_PREFIX,UiSkin} from '../shared/ui/UiSkin';
import {FeedbackView as F} from '../shared/ui/FeedbackView';
import {navigationFeedback,playerHealthFeedbackRole,type FeedbackRole} from '../shared/ui/FeedbackPalette';
import {UI_COLORS as C,UI_DESIGN_SIZE,UI_HUD_INSETS} from '../shared/ui/UiTheme';
import {UiChrome,UI_FRAME_LAYOUT} from '../shared/ui/UiChrome';
import {GoldPanelHeader} from '../shared/ui/GoldPanelHeader';
import {spiritText} from '../pets/locales/SpiritBestiaryText';
import {GoldMenuButton} from '../shared/ui/GoldMenuButton';
import {htmlPhonePreview} from '../platform/html/HtmlPreview';
import {startMenuText} from '../journey/locales/StartMenuText';
import type {HairstyleOption} from '../actors/runtime/Hairstyles';
import {MiniMap,MINIMAP_RENDER_ORDER} from '../navigation/runtime/MiniMap';
import {COMBAT_SKILLS} from '../data/combat/PureSkills';
import {COMBAT_SKILL_ICONS} from '../combat/runtime/CombatSkillIcons';
import {skillRoleLabel,skillRankFacts} from '../combat/runtime/CombatSkillDescription';
import {assignedLoadout} from '../progression/common/CombatLoadouts';
import {progressionView} from '../progression/common/Progression';
import {MenuPanel,type MenuChoice,type MenuRow,type MenuPresentation} from '../shared/ui/MenuPanel';
import {AutomationHud,type AutomationExperience,type AutomationHudState} from '../automation/runtime/AutomationHud';
import {EquipmentPickupNotice} from '../equipment/runtime/EquipmentPickupNotice';
import {BossNotice} from '../combat/runtime/BossNotice';
import type {BossFieldNotice} from '../combat/common/BossDirectory';
import type {TrainingRange} from '../debug/common/TrainingRange';
import {trainingText} from '../debug/locales';
import {TrainingStatsHud} from '../debug/runtime/TrainingRangeView';
import {SUPPLIES,SUPPLY_ICON_ANGLE} from '../data/equipment/Supplies';
import {resourceProfile,skillResourceText} from '../combat/common/ClassResource';

export interface HudActions {click(action:string):void;touch(control:string,phase:'start'|'move'|'end'|'cancel',event:EventTouch):void;navigate(target:NavigationTarget):void;previewTravel?(id:string):void;}
const TITLES:Record<string,string>={attack:'攻击',dash:'闪避',combat0:'单体',combat1:'进阶',combat2:'自保',combat3:'群攻',ultimate:'终极',interact:'交互',map:'地图',inventory:'背包',bosses:'首领与精英','spirit-bestiary':spiritText('title'),checks:'技能',settings:'设置',supplies:'补给',pause:'暂停','potion-health':'生命药','potion-resource':'资源药','skill-heal':'灵泉复苏',rest:'补给'};
const POTION_ART:Record<string,string>=Object.fromEntries(Object.values(SUPPLIES).map(supply=>[supply.icon,supply.groundArt]));
const COMBAT_ARC_SPAN=102*Math.PI/180,COMBAT_ARC_CENTER=Math.PI*.75;
const COOLDOWN_SWEEP_STEPS=96;
const arrivedAtGuide=(guide:JourneyGuidance|null)=>!!guide&&!guide.blocked&&!guide.hops&&guide.distance<=1.35;
const MOBILE_SKILL_HIT=60,MOBILE_COMBAT_CLEARANCE=4.1,SKILL_UPGRADE_FEEDBACK_SECONDS=1.5,COMBAT_PRESS_SECONDS=.12;
// Cocos design units. Keep the portrait, metal rim and experience arc concentric.
const PORTRAIT_DIAMETER=68,PORTRAIT_RIM_RADIUS=PORTRAIT_DIAMETER/2+3,PORTRAIT_XP_RADIUS=PORTRAIT_RIM_RADIUS+2,PORTRAIT_XP_STROKE=2;
const KEYS:Record<string,string>={attack:'J',dash:'空格',combat0:'Q',combat1:'E',combat2:'R',combat3:'T',ultimate:'G',interact:'F',map:'M',inventory:'B',checks:'C',pause:'Esc','potion-health':'5','potion-resource':'6','skill-heal':'7'};

export class Hud {
 private promptHitVersion=0;
 private readonly promptHitTargets:Node[]=[];
 private readonly promptHitGeometry:{node:Node;matrix:Mat4;width:number;height:number;anchorX:number;anchorY:number;layer:number}[]=[];
 private readonly promptHitCamera=new Mat4();
 trainingRange:TrainingRange|undefined;private trainingButton:Node|null=null;
 private trainingStats:TrainingStatsHud|undefined;
 private equipmentNotice=new EquipmentPickupNotice(this);
 private readonly bossNotice=new BossNotice(this);
 private bossMessage:BossFieldNotice|null=null;
 setBossAwareness(notice:BossFieldNotice|null,count:number){
  const cleared=notice===null&&this.bossMessage!==null;
  this.bossMessage=notice;
  const label=this.labels.get('bosses');if(label){label.string=count?String(count):'';label.node.parent!.active=count>0;}
  if(cleared)this.layoutTopMessages();
 }
 get uiUnit(){return this.touchMode?this.height/Math.max(1,viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio)):1.25;}
 private equipmentPickupsAvailable=false;
 showRewardNotice(view:import('../shared/ui/RewardPanel').RewardView){this.equipmentNotice.receipt(view);this.layoutTopMessages();}
 showEquipmentPickup(item:ItemDef,count=1,level?:number){this.equipmentNotice.enqueue(item,count,level);this.layoutTopMessages();}
 clearEquipmentPickups(){this.equipmentNotice.clear();this.layoutTopMessages();}
 get hasPickupNotice(){return this.equipmentNotice.hasNotice;}
 dismissEquipmentDrop(id:string){this.equipmentNotice.dismissDrop(id);this.layoutTopMessages();}
 updateEquipmentPickups(dt:number,available:boolean,game?:GameSession){if(game)this.equipmentNotice.syncGroundLoot(game);this.equipmentPickupsAvailable=available;this.equipmentNotice.update(dt,available&&!this.portrait&&!this.automationExpanded&&!this.modal.children.length);this.layoutTopMessages();}
 private guidance:JourneyGuidance|null=null;private guidanceDirty=true;
 private routeCaption='';private trainingStatsClock=Infinity;
 private trackerGuide:JourneyGuidance|null=null;
 private routeRow:Automation['navigationRow'];
 get navigationRow(){return this.routeRow;}
 setGuidance(guide:JourneyGuidance|null,tracker=guide){
  this.guidance=guide;this.trackerGuide=tracker;this.guidanceDirty=true;
 }
 get activeGuidance(){return this.guidance;}
 get portrait():boolean{return this.width<760;}
 hairstyles:readonly HairstyleOption[]=[];
 reducedMotion=false;
 skillAimMode:'auto'|'manual'='auto';
 flatMode=false;flatPortrait:SpriteFrame|null=null;
 private flatHead:SpriteFrame|null=null;private defaultHead:SpriteFrame|null=null;private portraitImage:Sprite|null=null;
 private headHasCircularAlpha=false;private portraitMask:Mask|null=null;
 readonly modalDisposers=new Set<()=>void>();
 private miniMap:MiniMap|null=null;private portraitRing:Graphics|null=null;private lastHeroName='';private lastExperience=-1;private lastExperienceLevel=-1;
 readonly mapTravel={busy:false,error:''};
 areaSurvey:LocalMapCapture|null=null;
 private mapPanel=new MapPanel(this);private journalPanel:AdventureJournalPanel|undefined;private journalRequest:JournalOpenOptions|undefined;private pixelWidth=0;private pixelHeight=0;
 private safeRevision=-1;private safeGeometry='';private menuGeometry='';
 private readonly characterCacheScale:number;
 private characterCacheEnabled=true;
 private pointerTargets=new Set<Node>();private cooldownLabels=new Map<string,Label>();private cooldownDisplay=new WeakMap<Label,{step:number;whole:boolean}>();private counts=new Map<string,Label>();
 private skillPointMark?:Node;
 private chestMark?:Node;
 chestNotice(parent:Node,x:number,y:number,u:number){
  const mark=this.node('ChestNotice',parent,x,y,0,0),g=mark.addComponent(CompactGraphics);
  g.fillColor=new Color(213,50,26);g.strokeColor=new Color(255,211,130);g.lineWidth=u;
  g.circle(0,0,4.4*u);g.fill();g.stroke();return mark;
 }
 private skillRanks=new Map<string,{tag:Node;label:Label;upgrade:Node;scale:number}>();
 private skillBadgeInk!:CompactGraphics;
 private skillBadgesDirty=false;
 private attackSkillClearances:{x:number;y:number;radiusSquared:number}[]=[];
 private combatHighlights=new Map<string,Node>();
 private combatPress?:{control:string;highlight:Node;held:boolean;remaining:number};
 private actionIcons=new Map<string,Sprite>();private cooldownShades=new Map<string,Node>();private iconPaths=new Map<string,string>();
 private actionDiameters=new Map<string,number>();private showSkillNames=false;
 private skillIconGroup='';private iconGroups=new Map<string,string>();
 private combatControls=new Map<string,Node>();private dashControl:Node|null=null;
 private combatAnchor={x:0,y:0,unit:0,radius:0,bottom:0,joystickRight:0,gap:0};private combatTextScale=1;private supplyBelt:Node|null=null;
 private mobileCombatTouch?:{diameter:number;clearance:number;left:number;right:number;bottom:number;top:number};
 private supplyBeltExpanded=false;
 private attackRangeY=0;private aimCancelGap=12;
 private attackRangeRoot:Node|undefined;private attackRangeText:LabelVariants|undefined;
 private mapDock:Node|null=null;private mapDockHome={x:0,y:0};private mapDockSlots:{node:Node;radius:number}[]=[];
 private captionLane=0;private captionLaneBottom=0;
 private automationHud:AutomationHud|null=null;private automationLabel:Label|null=null;private navigationButton:Node|null=null;
 private questTracker:QuestTracker|null=null;
 private noticeSession?:GameSession;private noticeRevision=-1;private noticeLocale?:GameLocale;
 private noticeDay=-1;private noticeTravel:BountyTravel='idle';private noticeSeconds=0;private noticeBlocked=false;
 private automationState:AutomationHudState&{taskId?:string}={mode:'manual',navigating:false,paused:false,status:''};
 private tooltips=new Map<string,string>();private touchMode=false;private disabledShades=new Map<string,Node>();
 private skillDescription:Node|null=null;
 root:Node;camera:Camera;modal:Node;labels=new Map<string,Label>();width:number=UI_DESIGN_SIZE.width;height:number=UI_DESIGN_SIZE.height;
 health:Sprite;focus:Sprite;joystick:Node;joystickRadius=68;cancel:Node;buttonLabels=new Map<string,Label>();
 constructor(scene:Node,readonly actions:HudActions){
  try{this.showSkillNames=platformStorage.getItem('sword-fire-ui-skill-names')==='1';}catch{/* Cosmetic preferences cannot prevent boot. */}
  view.setDesignResolutionSize(UI_DESIGN_SIZE.width,UI_DESIGN_SIZE.height,ResolutionPolicy.FIXED_HEIGHT);
  this.characterCacheScale=Math.max(1,view.getScaleX());
  this.root=new Node('Canvas');scene.addChild(this.root);this.root.layer=Layers.Enum.UI_2D;
  const canvas=this.root.addComponent(Canvas);this.camera=new Node('UICamera').addComponent(Camera);scene.addChild(this.camera.node);this.camera.node.setPosition(0,0,1000);this.camera.projection=Camera.ProjectionType.ORTHO;this.camera.orthoHeight=UI_DESIGN_SIZE.height/2;this.camera.clearFlags=Camera.ClearFlag.DEPTH_ONLY;this.camera.visibility=Layers.Enum.UI_2D;this.camera.priority=10;canvas.cameraComponent=this.camera;
  this.root.addComponent(UITransform).setContentSize(UI_DESIGN_SIZE.width,UI_DESIGN_SIZE.height);this.modal=new Node('Modal');this.modal.layer=Layers.Enum.UI_2D;this.modal.addComponent(UITransform).setContentSize(UI_DESIGN_SIZE.width,UI_DESIGN_SIZE.height);this.root.addChild(this.modal);this.build();
 }
 get skillNamesVisible():boolean{return this.showSkillNames;}
 get characterCacheAvailable():boolean{return this.characterCacheEnabled;}
 get supplyBeltVisible():boolean{return this.supplyBeltExpanded;}
 toggleSupplyBelt():void{this.supplyBeltExpanded=!this.supplyBeltExpanded;if(this.supplyBelt)this.supplyBelt.active=this.supplyBeltExpanded;if(!this.supplyBeltExpanded)this.hideSkillDescription();}
 get automationView(){return this.automationState;}
 settingsTab:'audio'|'controls'|'journey'='audio';
 get automationExpanded(){return !!this.automationHud?.expanded;}
 placeBossCaption(point:Vec3,halfWidth:number,topOffset:number,previousX:number){
  const header=this.automationHud;
  if(!header?.visible)return;
  const top=point.y+topOffset+8,outer=Math.max(0,this.captionLane-halfWidth);
  // Keep the full name inside the gap between the quest tracker and map tools.
  if(top>this.captionLaneBottom-32&&Math.abs(point.x)>outer){
   const limit=Math.sign(point.x)*outer;
   point.x+=(limit-point.x)*Math.min(1,1+(top-this.captionLaneBottom)/32);
  }
  const overlap=top-header.bottom;
  if(overlap<=-32)return;
  const center=header.root.position.x,edge=header.root.getComponent(UITransform)!.width/2+8+halfWidth;
  if(Math.abs(point.x-center)>=edge)return;
  if(Math.abs(center)+edge>outer){point.y-=Math.max(0,overlap);return;}
  // Ease around the touch area and keep the same side through small camera movements.
  const side=Math.abs(point.x-center)<32&&Math.abs(previousX-center)>32?previousX:point.x;
  point.x+=(center+(side>center?edge:-edge)-point.x)*Math.min(1,1+overlap/32);
 }
 isOverAutomation(point:Vec2){return !!this.automationHud?.contains(point);}
 toggleAutomation(){this.automationHud?.toggle();this.layoutTopMessages();}
 collapseAutomation(){if(!this.automationHud?.expanded)return;this.automationHud.setExpanded(false);this.layoutTopMessages();}
 get touchTargetSize():number{return this.touchMode?Math.max(80,UI_METRICS.touch.minimum*viewportMetrics.logicalPixel(this.height)):44;}
 setSkillNamesVisible(show:boolean):void{
  this.showSkillNames=show;
  for(const [action,label]of this.buttonLabels){
   if(!this.isSkillControl(action))continue;label.node.active=show&&!!this.actionIcons.get(action)?.node.active&&!this.cooldownLabels.get(action)?.node.active;
   const diameter=this.actionDiameters.get(action);if(diameter)this.layoutActionIcon(action,diameter);
  }
  try{platformStorage.setItem('sword-fire-ui-skill-names',show?'1':'0');}catch{/* Keep the chosen presentation for this session. */}
 }
 private isSkillControl(action:string):boolean{return action==='attack'||this.isDescribableSkill(action);}
 isDescribableSkill(action:string):boolean{return action==='dash'||action==='ultimate'||action==='skill-heal'||/^combat\d+$/.test(action);}
 isControlReady(action:string):boolean{const node=this.buttonLabels.get(action)?.node.parent,button=node?.getComponent(Button);return !!node?.activeInHierarchy&&!!button?.enabled&&button.interactable;}
 hideSkillDescription():void{if(this.skillDescription){this.skillDescription.removeFromParent();this.skillDescription.destroy();this.skillDescription=null;}}
 showSkillDescription(game:GameSession,action:string):void{
  this.hideSkillDescription();
  const combat=game.state.combat,loadout=assignedLoadout(combat),slot=Number(action.slice(6));
  const equipped=action==='dash'?'COM_01':action==='skill-heal'?'COM_02':action==='ultimate'?combat.ultimate:combat.activeSlots[slot];
  const id=equipped??(action==='ultimate'?loadout?.ultimate:loadout?.activeSlots[slot]),def=COMBAT_SKILLS[id??''];
  const model=def?game.combatSkillView([def.id])[0]:undefined,rank=def?.ranks[Math.max(0,(model?.rank??1)-1)],resource=resourceProfile(game.state);
  const kind=def?skillRoleLabel(def):'固定技能位';
  const title=def?`${def.name} · ${model?.unlocked?`${model.rank}级`: '未解锁'}`:'空技能位';
  const facts=rank?`冷却 ${model?.cooldownWaived?0:rank.cooldownSeconds}秒 · ${rank.castRangeMetres?`距离 ${rank.castRangeMetres}米 · `:''}${model?.resourceCost?`消耗 ${model.resourceCost}${resource.name}`:'无消耗'}`:'';
  const mechanic=def?skillResourceText(def.mechanic??def.effect??rank?.effect??''):'';
  const effect=rank?.effect&&rank.effect!==mechanic?skillResourceText(rank.effect):'';
  const upgrade=rank?.upgradeEffect?`本阶效果：${skillResourceText(rank.upgradeEffect)}`:'';
  const body=def?[kind,...(rank?skillRankFacts(def,rank):[]),mechanic,effect,upgrade].filter(Boolean).join('\n'):'职业技能固定排列，达到解锁条件后在原位启用。';
  const status=!def?'尚未开放':!model?.unlocked?`角色 Lv.${model?.requiredLevel??def.unlockLevel} 解锁`:!equipped?'尚未开放':!model.compatible?skillWeaponRequirement(def):!model.resourceEnough?`${resource.name}不足，需要 ${model.resourceCost}点`:model.cooldown>0?`剩余冷却 ${model.cooldown.toFixed(1)}秒`:action==='skill-heal'&&game.state.player.hp>=game.state.player.maxHp?'生命已满':action==='skill-heal'&&(combat.buffs.healCount??0)>0?'恢复效果持续中':!model.ready?'技能暂未就绪':'可施放';
  const scale=this.touchMode?this.height/Math.max(1,viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio)):1;
  const safe=sys.getSafeAreaRect(false),inset=8*scale,left=-this.width/2+Math.max(inset,safe.x),right=-this.width/2+Math.min(this.width-inset,safe.x+safe.width),bottom=-this.height/2+Math.max(inset,safe.y),top=-this.height/2+Math.min(this.height-inset,safe.y+safe.height);
  const padding=16*scale,font=13*scale,line=19*scale;
  let width=Math.min(280*scale,right-left),bodyWidth=width-2*padding;
  // Use the engine's own font measurements; preserve readable type while wrapping Chinese and Latin text.
  const panel=this.skillDescription=this.node('SkillDescription',this.root,0,0,width,0);
  const description=this.text(panel,body,0,0,bodyWidth,font,C.ink,line);description.node.name='SkillDescriptionBody';description.overflow=Label.Overflow.RESIZE_HEIGHT;description.enableWrapText=true;description.lineHeight=line;description.verticalAlign=Label.VerticalAlign.TOP;description.updateRenderData(true);
  let bodyHeight=description.node.getComponent(UITransform)!.height,height=130*scale+bodyHeight;
  while(height>top-bottom&&width<right-left){width=Math.min(width+40*scale,right-left);bodyWidth=width-2*padding;description.node.getComponent(UITransform)!.width=bodyWidth;description.updateRenderData(true);bodyHeight=description.node.getComponent(UITransform)!.height;height=130*scale+bodyHeight;}
  panel.getComponent(UITransform)!.setContentSize(width,height);UiSkin.panel(panel,width,height,C.inset,'panel',false,scale);
  // Frame decoration belongs behind the text, and the popup never owns pointer input.
  description.node.setSiblingIndex(panel.children.length-1);
  const text=(name:string,value:string,y:number,size:number,color:Color,h=22*scale)=>{const label=this.text(panel,value,0,y,bodyWidth,size,color,h);label.node.name=name;label.lineHeight=size*1.4;return label;};
  text('SkillDescriptionTitle',title,height/2-25*scale,16*scale,C.gold);
  text('SkillDescriptionFacts',facts||kind,height/2-51*scale,12*scale,C.ink);
  description.node.setPosition(0,height/2-72*scale-bodyHeight/2);
  const state=text('SkillDescriptionStatus',status,-height/2+43*scale,12*scale,C.ink);F.tint(state,model?.ready&&!!equipped&&!(action==='skill-heal'&&(game.state.player.hp>=game.state.player.maxHp||(combat.buffs.healCount??0)>0))?'state.ready':'state.paused');
  text('SkillDescriptionHelp','松开关闭 · 查看后不会施放',-height/2+22*scale,11*scale,C.muted);
  // Stay near the outer edge and above the held button; tall cards move to its left to clear the finger.
  const control=this.buttonLabels.get(action)!.node.parent!,bounds=control.getComponent(UITransform)!,controlPosition=this.root.getComponent(UITransform)!.convertToNodeSpaceAR(control.worldPosition),controlTop=controlPosition.y+bounds.height/2;
  let x=right-width/2,y=Math.min(top-height/2,controlTop+12*scale+height/2);
  if(y-height/2<controlTop+8*scale)x=Math.max(left+width/2,controlPosition.x-bounds.width/2-12*scale-width/2);
  panel.setPosition(x,Math.max(bottom+height/2,y));
 }
 private actionIconY(action:string,diameter:number):number{return action.startsWith('potion-')||this.isSkillControl(action)&&!this.showSkillNames?0:diameter*.14;}
 private actionIconSize(action:string,diameter:number):number{
  if(action.startsWith('potion-')||action==='skill-heal'&&!this.showSkillNames)return diameter*.78;
  if(action==='attack'&&!this.showSkillNames&&this.iconPaths.get(action)?.startsWith('bow'))return diameter*.67;
  return diameter*(this.isSkillControl(action) ? this.showSkillNames ? .44 : this.iconPaths.get(action)?.startsWith('rpg-') ? .75 : .56 : .43);
 }
 private layoutActionIcon(action:string,diameter:number):void {
  const icon=this.actionIcons.get(action),shade=this.cooldownShades.get(action),size=this.actionIconSize(action,diameter),y=this.actionIconY(action,diameter),clip=icon?.node.parent;
  const clipped=clip?.name==='SkillIconClip';
  if(clipped){clip.getComponent(UITransform)!.setContentSize(size,size);clip.setPosition(0,y);}
  for(const node of [icon?.node,shade])if(node){node.getComponent(UITransform)!.setContentSize(size/node.scale.x,size/node.scale.y);node.setPosition(0,clipped?0:y);}
  this.cooldownLabels.get(action)?.node.setPosition(0,y);
 }
 private actionIconPath(action:string,path:string):string{if(action.startsWith('potion-')&&POTION_ART[path])return POTION_ART[path];return action==='bosses'?'ui/boss-awareness/boss-entry':`ui/${this.isSkillControl(action)?'combat-relief':'icons'}/${path}`;}
 /** Borrow concept-art frames from the actor presenter; no UI rebuild or asset ownership transfer. */
 setFlatPortrait(frame:SpriteFrame|null,headFrame?:SpriteFrame){this.flatMode=true;this.flatPortrait=frame;this.flatHead=headFrame??frame;this.headHasCircularAlpha=false;this.refreshPortrait();}
 /** Borrow the painted portrait corresponding to the selected hairstyle. */
 setHeadPortrait(frame:SpriteFrame|null){this.flatHead=frame;this.headHasCircularAlpha=!!frame;this.refreshPortrait();}
 private refreshPortrait(){
  const image=this.portraitImage;if(!image?.isValid)return;
  const frame=[this.flatHead,this.flatPortrait,this.defaultHead].find(frame=>frame?.isValid)??null;
  // Authored HUD portraits contain their crop. Only borrowed actor frames need a stencil.
  if(this.portraitMask)this.portraitMask.enabled=!!frame&&frame!==this.defaultHead&&!(frame===this.flatHead&&this.headHasCircularAlpha);
  image.node.active=!!frame;image.spriteFrame=frame;
  if(frame){const rect=frame.rect,scale=PORTRAIT_DIAMETER/Math.max(1,Math.min(rect.width,rect.height));image.node.getComponent(UITransform)!.setContentSize(rect.width*scale,rect.height*scale);}
 }
 /** Use the UI camera for screen coordinates, including the native viewport and Canvas transform. */
 touchPosition(node:Node,event:EventTouch):Vec3 {const p=event.getLocation(),world=this.camera.screenToWorld(new Vec3(p.x,p.y,0));return node.getComponent(UITransform)!.convertToNodeSpaceAR(world);}
 isJoystickTouch(point:Vec2):boolean {const base=this.joystick?.parent;return !!base?.activeInHierarchy&&!!base.getComponent(UITransform)?.hitTest(point);}
 node(name:string,parent=this.root,x=0,y=0,w=100,h=40):Node {const n=new Node(name);n.layer=Layers.Enum.UI_2D;parent.addChild(n);n.setPosition(x,y);n.addComponent(UITransform).setContentSize(w,h);return n;}
 panel(parent:Node,x:number,y:number,w:number,h:number,fill=C.panel):Node {
  const n=this.node('Panel',parent,x,y,w,h);
  const pixelScale=Math.min(.5,Math.min(w,h)/(2*UI_FRAME_LAYOUT.panelSlice));
  UiSkin.goldFrame(n,w,h,{fill,pixelScale,surface:{skin:'leather-inset-v8',tint:Color.WHITE,inset:5}});
  UiChrome.frame(this.node('FineOrnament',n,0,0,w,h),w,h);return n;
 }
 text(parent:Node,value:string,x:number,y:number,w=320,size=20,color=C.ink,h=42,labelType:typeof Label=Label):Label {const n=this.node('Text',parent,x,y,w,h);const l=n.addComponent(labelType);l.string=value;l.fontSize=size;l.lineHeight=size*1.42;l.color=color;l.fontFamily='Microsoft YaHei';l.horizontalAlign=Label.HorizontalAlign.LEFT;l.verticalAlign=Label.VerticalAlign.CENTER;l.overflow=Label.Overflow.SHRINK;return l;}
 fixedHudText(label:Label):void {
  label.enableWrapText=false;
  label.overflow=Label.Overflow.CLAMP;
  label.cacheMode=this.characterCacheAvailable?Label.CacheMode.CHAR:Label.CacheMode.NONE;
 }
 button(parent:Node,title:string,x:number,y:number,w:number,h:number,action:string,touch=false):Node {
  const n=this.node(action,parent,x,y,w,h);if(parent===this.root)this.pointerTargets.add(n);
  const button=UiSkin.button(n,w,h);
  const label=this.text(n,title,0,0,w-24,this.touchMode?28:18,C.ink,h-8);label.horizontalAlign=Label.HorizontalAlign.CENTER;
  if(touch){this.buttonLabels.set(action,label);for(const [event,phase]of [[Node.EventType.TOUCH_START,'start'],[Node.EventType.TOUCH_MOVE,'move'],[Node.EventType.TOUCH_END,'end'],[Node.EventType.TOUCH_CANCEL,'cancel']]as const)n.on(event,(e:EventTouch)=>{e.propagationStopped=true;if(button.interactable||this.isDescribableSkill(action)||phase==='end'||phase==='cancel')this.actions.touch(action,phase,e);});}
  else n.on(Button.EventType.CLICK,()=>this.actions.click(action));return n;
 }
 /** Keep a generous native hit target around a smaller, polished-gold circular face. */
 private roundButton(action:string,x:number,y:number,hit:number,diameter:number,touch:boolean,iconPath=action,parent=this.root,iconOnly=false,bezelOrder?:number):Node {
  const n=this.node(action,parent,x,y,hit,hit);this.pointerTargets.add(n);
  const mobileCombat=this.touchMode&&parent===this.root;
  if(action!=='attack'||!mobileCombat)this.circularHitArea(n,mobileCombat&&this.isDescribableSkill(action)?undefined:hit);
  const skill=this.isSkillControl(action),combatFace=skill&&action!=='skill-heal',mapTool=iconOnly&&parent.name==='MapTools',face=this.node('ButtonFace',n,0,0,diameter,diameter);
  // Same shadow, halo and bezel, precomposed into one shared sprite. Keep
  // the pressed transform and hit target, with two fewer translucent draws.
  const faceSize=combatFace?diameter*1.6:diameter;
  const bezel=mapTool?UiSkin.sprite(face,HUD_FEEDBACK_PREFIX+'tool-face',diameter,diameter):UiSkin.asset(face,combatFace?'hud-skill-face-v19':'unified-gold-medallion-v13',faceSize,faceSize,false),order=bezelOrder??(combatFace&&parent===this.root?-30:undefined);if(order!==undefined)this.controlOrder(bezel,order);
  // The broad skill bezel includes its engraved scrollwork in the mipmapped skin.
  if(!combatFace&&!mapTool)UiChrome.circleOrnament(this.node('MetalScrollwork',face),diameter/2);
  const clipDiameter=combatFace?diameter*.75:diameter-8; // Keep disabled shading inside the visible bezel.
  // Keep the original visibility/pressed-transform group; its fill is already circular.
  const clip=this.node('RoundButtonClip',face,0,0,clipDiameter,clipDiameter);clip.active=false;
  const button=n.addComponent(Button);button.target=face;button.transition=Button.Transition.SCALE;button.zoomScale=.94;button.duration=.1;
  const label=this.text(n,TITLES[action]??action,0,-diameter*(skill ? .24 : .29),skill?diameter*.6:diameter-12,this.touchMode?22:12,C.ink,this.touchMode?30:18);label.horizontalAlign=Label.HorizontalAlign.CENTER;label.lineHeight=label.fontSize*1.2;
  if(combatFace&&parent===this.root)this.controlOrder(label,-4);
  label.node.active=!iconOnly&&!action.startsWith('potion-')&&(!this.isSkillControl(action)||this.showSkillNames);
  if(touch){this.buttonLabels.set(action,label);for(const [event,phase]of [[Node.EventType.TOUCH_START,'start'],[Node.EventType.TOUCH_MOVE,'move'],[Node.EventType.TOUCH_END,'end'],[Node.EventType.TOUCH_CANCEL,'cancel']]as const)n.on(event,(e:EventTouch)=>{e.propagationStopped=true;if(button.interactable||this.isDescribableSkill(action)||phase==='end'||phase==='cancel')this.actions.touch(action,phase,e);});}
  else n.on(Button.EventType.CLICK,()=>this.actions.click(action));
  if(mapTool){
   const settings=action==='settings',painted=action==='bosses'||action==='spirit-bestiary';
   const size=settings?diameter:diameter*(painted?20/28:.58),key=settings?'settings':action==='bosses'?'boss-entry':iconPath;
   const icon=UiSkin.sprite(n,HUD_FEEDBACK_PREFIX+'tool-'+key,size,size,painted?Color.WHITE:C.ink);
   icon.node.name=settings?'SettingsMark':'ControlIcon';
   if(action==='supplies')icon.node.setRotationFromEuler(0,0,-45);
   this.controlOrder(icon,MINIMAP_RENDER_ORDER.toolIcon);
  }else if(skill||iconPath){
   const iconSize=iconOnly?diameter*(action==='bosses'?20/28:.58):this.actionIconSize(action,diameter);
   // Skill frames load through setActionIcon so an older asynchronous request
   // cannot overwrite a newly assigned skill or fill a now-empty slot.
   const iconY=iconOnly?0:this.actionIconY(action,diameter),iconParent=skill?this.node('SkillIconClip',n,0,iconY,iconSize,iconSize):n;
   // The HUD-specific image owns its circular alpha; no stencil on this subtree.
   const painted=skill||action==='bosses'||action.startsWith('potion-');
   const icon=skill||action.startsWith('potion-')?this.node('ControlIcon',iconParent,0,0,iconSize,iconSize).addComponent(Sprite):UiSkin.sprite(n,this.actionIconPath(action,iconPath),iconSize,iconSize,painted?Color.WHITE:C.ink);
   icon.sizeMode=Sprite.SizeMode.CUSTOM;icon.trim=false;icon.color=painted?Color.WHITE:C.ink;icon.node.name='ControlIcon';icon.node.active=!!iconPath;icon.node.setPosition(0,skill?0:iconY);if(action.startsWith('potion-'))icon.node.setRotationFromEuler(0,0,SUPPLY_ICON_ANGLE);else if(action==='supplies')icon.node.setRotationFromEuler(0,0,-45);
  }
  else{
   const mark=this.node(action==='settings'?'SettingsMark':'PauseMark',n,0,iconOnly?0:diameter*.14,32,32).addComponent(CompactGraphics);mark.strokeColor=C.ink;mark.lineWidth=2.5;
   if(action==='settings'){
    const radius=diameter*(iconOnly ? .26 : .19);for(let i=0;i<32;i++){const a=i*Math.PI/16,r=radius*(i%4<2?1:.76),x=Math.cos(a)*r,y=Math.sin(a)*r;if(i===0)mark.moveTo(x,y);else mark.lineTo(x,y);}mark.close();mark.stroke();mark.circle(0,0,radius*.36);mark.stroke();
   }else for(const x of [-5,5]){mark.moveTo(x,-7);mark.lineTo(x,7);mark.stroke();}
  }
  return n;
 }
 circularHitArea(n:Node,hit?:number):void {
  // Circular targets let an evenly spaced arc stay compact without overlapping
  // rectangular corners stealing touches from the neighbouring skill.
  const transform=n.getComponent(UITransform)!;
  this.localHitArea(n,(x,y)=>{
   const diameter=hit??transform.width;
   return diameter>0&&x*x+y*y<=diameter*diameter/4;
  });
 }
 private localHitArea(n:Node,contains:(x:number,y:number)=>boolean):void {
  const transform=n.getComponent(UITransform)!,rectangleHit=transform.hitTest.bind(transform),point3=new Vec3(),localPoint=new Vec3();
  transform.hitTest=(point,windowId=0)=>{
   if(!rectangleHit(point,windowId))return false;
   point3.set(point.x,point.y,0);this.camera.screenToWorld(point3,localPoint);transform.convertToNodeSpaceAR(localPoint,localPoint);
   return contains(localPoint.x,localPoint.y);
  };
 }
 private cornerAttackHitArea(n:Node,rightLimit:number,bottomLimit:number,scale:number):void {
  // The curved side faces the skill fan. Intersect its straight sides with
  // the actual device insets without moving the button or the curve.
  const right=69.5*scale,bottom=-43*scale,width=158*scale,height=144*scale;
  const left=right-width,top=bottom+height,clippedRight=Math.min(right,rightLimit),clippedBottom=Math.max(bottom,bottomLimit);
  const transform=n.getComponent(UITransform)!,w=clippedRight-left,h=top-clippedBottom;
  transform.setContentSize(w,h);
  transform.setAnchorPoint(-left/w,-clippedBottom/h);
  this.localHitArea(n,(x,y)=>{
   if(((x-right)/width)**2+((y-bottom)/height)**2>1)return false;
   // Subtract the skill circles and their gaps from the outer curve. In the
   // original layout only the main skill and ultimate reach into this zone.
   return this.attackSkillClearances.every(skill=>(x-skill.x)**2+(y-skill.y)**2>=skill.radiusSquared);
  });
 }
 pressCombatControl(control:string):void {
  const highlight=this.combatHighlights.get(control);
  if(!highlight)return;
  this.clearCombatFeedback();
  this.combatPress={control,highlight,held:true,remaining:COMBAT_PRESS_SECONDS};
  highlight.active=true;
 }
 moveCombatPress(control:string,event:EventTouch):void {
  const press=this.combatPress;
  if(press?.control!==control||!press.held)return;
  const target=press.highlight.parent?.parent?.getComponent(UITransform);
  press.highlight.active=target?.hitTest(event.getLocation(),event.windowId)??false;
 }
 releaseCombatPress(control:string,cancelled:boolean):void {
  const press=this.combatPress;
  if(press?.control!==control)return;
  press.held=false;
  if(cancelled||press.remaining<=0||!press.highlight.active)this.clearCombatFeedback();
 }
 clearCombatFeedback():void {
  if(this.combatPress)this.combatPress.highlight.active=false;
  this.combatPress=undefined;
 }
 private addSkillRank(n:Node,diameter:number):void {
  const scale=diameter/52,w=28*scale,h=14*scale,tag=this.node('SkillRank',n,0,-diameter*.42,w,h);
  const label=this.text(tag,'',0,0,w,10*scale,C.ink,h);
  label.horizontalAlign=Label.HorizontalAlign.CENTER;this.fixedHudText(label);tag.active=false;
  this.controlOrder(label,-2);
  const size=15*scale,upgrade=this.node('SkillUpgrade',n,diameter*.36,diameter*.36,size,size);
  upgrade.active=false;this.skillRanks.set(n.name,{tag,label,upgrade,scale});
 }
 private redrawSkillBadges():void {
  if(!this.skillBadgesDirty)return;
  this.skillBadgesDirty=false;
  const ink=this.skillBadgeInk;
  ink.clear();ink.fillColor=C.dark;ink.strokeColor=C.gold;
  // These six controls are direct children of the HUD, like the shared ink.
  // Use their final layout positions so the badges stay aligned after resize.
  for(const {tag,upgrade,scale} of this.skillRanks.values()){
   const position=tag.parent!.position;
   if(tag.active){
    const x=position.x+tag.position.x,y=position.y+tag.position.y;
    ink.lineWidth=.8*scale;
    ink.roundRect(x-14*scale,y-7*scale,28*scale,14*scale,3*scale);ink.fill();ink.stroke();
   }
   if(upgrade.active){
    const x=position.x+upgrade.position.x,y=position.y+upgrade.position.y,half=7.5*scale,arm=3.4*scale;
    ink.lineWidth=scale;
    ink.roundRect(x-half,y-half,2*half,2*half,3*scale);ink.fill();ink.stroke();
    ink.lineWidth=1.4*scale;
    ink.moveTo(x-arm,y);ink.lineTo(x+arm,y);ink.moveTo(x,y-arm);ink.lineTo(x,y+arm);ink.stroke();
   }
  }
 }
 // Negative orders group skill layers behind ordinary HUD/popups, without moving touch nodes.
 private controlOrder(renderer:Sprite|Graphics|Label,order:number){renderer.node.addComponent(Sorting2D).sortingOrder=order;}
 private iconButton(action:string,x:number,y:number,hit:number,diameter:number,touch=true,iconPath=action,parent=this.root):Node {
  const n=this.roundButton(action,x,y,hit,diameter,touch,iconPath,parent),iconSize=this.actionIconSize(action,diameter),iconY=this.actionIconY(action,diameter);
  if(this.isSkillControl(action)){
   const highlight=this.node(action==='attack'?'AttackPressed':'SkillPressed',n.getChildByName('ButtonFace')!);
   const g=highlight.addComponent(CompactGraphics);
   if(parent===this.root)this.controlOrder(g,-21);
   F.ink(g,'control.hover','fill',72);F.ink(g,'control.hover','stroke');g.lineWidth=diameter*.026;
   g.circle(0,0,diameter*.43);g.fill();g.stroke();highlight.active=false;
   this.combatHighlights.set(action,highlight);
   if(parent===this.root&&action!=='attack')this.addSkillRank(n,diameter);
  }
  const icon=(n.getChildByName('SkillIconClip')??n).getChildByName('ControlIcon')!.getComponent(Sprite)!;
  this.actionIcons.set(action,icon);this.iconPaths.set(action,this.isSkillControl(action)||action.startsWith('potion-')?'':iconPath);this.actionDiameters.set(action,diameter);
  if(this.isSkillControl(action)||action.startsWith('potion-'))this.setActionIcon(action,iconPath);
  const shade=this.isSkillControl(action)?UiSkin.sprite(icon.node.parent!,'ui/combat-relief/hud-circular/cooldown',iconSize,iconSize):UiSkin.asset(icon.node.parent!,'mask-cooldown',iconSize,iconSize,false);shade.node.name='CooldownShade';shade.node.setPosition(0,this.isSkillControl(action)?0:iconY);shade.fillType=Sprite.FillType.RADIAL;shade.fillCenter=new Vec2(.5,.5);shade.fillStart=.25;shade.fillRange=-1;shade.type=Sprite.Type.FILLED;shade.node.active=false;this.cooldownShades.set(action,shade.node);
  // Root combat controls share global negative bands. Nested supply skills
  // stay in their parent's normal draw order above the supply panel itself.
  if(this.isSkillControl(action)&&parent===this.root){this.controlOrder(icon,-10);this.controlOrder(shade,-5);}
  const clip=n.getChildByName('ButtonFace')!.getChildByName('RoundButtonClip')!,disabled=this.node('DisabledShade',clip,0,0,diameter,diameter),fill=disabled.addComponent(CompactGraphics),radius=clip.getComponent(UITransform)!.width/2;
  // Same color and 64-sided ellipse as the former Mask+Sprite, in one native draw.
  F.ink(fill,'control.disabled','fill',158);
  for(let i=0;i<64;i++){const angle=i*2*Math.PI/64,x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;if(i)fill.lineTo(x,y);else fill.moveTo(x,y);}fill.close();fill.fill();
  if(this.isSkillControl(action)&&parent===this.root)this.controlOrder(fill,-20);disabled.active=false;this.disabledShades.set(action,disabled);
  const textScale=this.touchMode&&parent===this.root&&this.isSkillControl(action)?this.combatTextScale:1;
  const cd=this.text(n,'',0,iconY,diameter-8,this.touchMode?26*textScale:21,C.ink,diameter-12);cd.horizontalAlign=Label.HorizontalAlign.CENTER;cd.node.active=false;
  cd.enableOutline=true;cd.outlineWidth=2;cd.outlineColor=F.color('text.outline');cd.isBold=true;this.cooldownLabels.set(action,cd);
  const count=this.text(n,'',diameter*.3,diameter*.29,36*textScale,this.touchMode?21*textScale:14,C.gold,28*textScale);count.horizontalAlign=Label.HorizontalAlign.CENTER;count.enableWrapText=false;count.enableOutline=true;count.outlineWidth=2;count.outlineColor=C.dark;this.counts.set(action,count);
  n.on(Node.EventType.MOUSE_ENTER,()=>{if(!this.touchMode&&this.labels.get('hint'))this.labels.get('hint')!.string=this.tooltips.get(action)??TITLES[action];});
  n.on(Node.EventType.MOUSE_LEAVE,()=>{if(!this.touchMode&&this.labels.get('hint'))this.labels.get('hint')!.string='WASD 移动   ·   Shift 慢行   ·   滚轮缩放';});this.layoutActionIcon(action,diameter);return n;
 }
 private build(){
  this.hideSkillDescription();
  const size=view.getVisibleSize();this.width=size.width;this.height=size.height;this.root.getComponent(UITransform)!.setContentSize(this.width,this.height);this.camera.orthoHeight=this.height/2;
  this.touchMode=sys.isMobile;this.pointerTargets.clear();this.cooldownLabels.clear();this.counts.clear();this.buttonLabels.clear();this.actionIcons.clear();this.actionDiameters.clear();this.cooldownShades.clear();this.disabledShades.clear();this.iconPaths.clear();this.iconGroups.clear();this.tooltips.clear();
  this.skillRanks.clear();this.combatHighlights.clear();this.combatPress=undefined;
  this.combatControls.clear();this.attackSkillClearances=[];
  // Enlarge only the seven phone combat controls. Map, quest, joystick and
  // supply targets keep their existing baseline instead of inheriting this size.
  const cssHeight=Math.max(1,viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio)),pixelScale=this.height/cssHeight,touchMin=Math.max(80,48*pixelScale),originalUnit=this.touchMode?Math.max(touchMin,56*pixelScale):64,gap=this.touchMode?8*pixelScale:12;
  const unit=this.touchMode?Math.max(originalUnit,MOBILE_SKILL_HIT*pixelScale):originalUnit;
  this.combatTextScale=this.touchMode?originalUnit/touchMin:1;
  // Safe-area insets already reserve the hardware obstruction. Use a small
  // screen gutter only where it is larger; never add another gutter on top.
  const safe=sys.getSafeAreaRect(false),edge=this.touchMode?UI_HUD_INSETS.information*pixelScale:10,left=-this.width/2+Math.max(edge,safe.x),right=-this.width/2+Math.min(this.width-edge,safe.x+safe.width),top=-this.height/2+Math.min(this.height-edge,safe.y+safe.height),bottom=-this.height/2+Math.max(edge,safe.y);
  const combatEdge=this.touchMode?UI_HUD_INSETS.combat*pixelScale:16,combatRight=Math.min(right,this.width/2-combatEdge),combatBottom=Math.max(bottom,-this.height/2+combatEdge);
  this.mobileCombatTouch=this.touchMode?{
   diameter:unit,clearance:MOBILE_COMBAT_CLEARANCE*pixelScale,
   left:safe.x-this.width/2,right:safe.x+safe.width-this.width/2,
   bottom:safe.y-this.height/2,top:safe.y+safe.height-this.height/2,
  }:undefined;
  // A compact portrait and two bars anchor the left column; the world stays visible below.
  const statsW=this.touchMode?328:280,statsH=116,stats=this.node('HeroStatus',this.root,left+statsW/2,top-statsH/2,statsW,statsH);
  UiSkin.hudCard(stats,statsW,statsH,pixelScale);this.pointerTargets.add(stats);
  // Keep the panel skin and bars adjacent so Cocos can submit the shared atlas once.
  const infoLeft=-statsW/2+102,infoRight=statsW/2-22,barWidth=infoRight-infoLeft,bx=(infoLeft+infoRight)/2;
  this.health=UiSkin.bar(this.node('Health',stats,bx,-2,barWidth,16),barWidth,'health');
  this.focus=UiSkin.bar(this.node('Focus',stats,bx,-39,barWidth,16),barWidth,'focus');
  const outerRadius=PORTRAIT_XP_RADIUS+PORTRAIT_XP_STROKE/2,portraitHit=Math.max(2*outerRadius,this.touchMode?touchMin:0);
  const portrait=this.node('HeroPortrait',stats,-statsW/2+6+outerRadius,0,portraitHit,portraitHit),crop=this.node('PortraitClip',portrait,0,0,PORTRAIT_DIAMETER,PORTRAIT_DIAMETER);
  this.portraitMask=crop.addComponent(Mask);this.portraitMask.type=Mask.Type.GRAPHICS_ELLIPSE;
  const art=this.node('ConceptPortrait',crop,0,0,PORTRAIT_DIAMETER,PORTRAIT_DIAMETER),image=this.portraitImage=art.addComponent(Sprite);image.sizeMode=Sprite.SizeMode.CUSTOM;image.trim=false;this.refreshPortrait();
  // One owner assigns the image. A late default load must not replace a selected hairstyle.
  void UiSkin.frame('portraits/native-raphael',0,image.node).then(frame=>{this.defaultHead=frame;if(this.portraitImage===image&&image.isValid)this.refreshPortrait();}).catch(error=>console.warn('[HUD] Default portrait unavailable:',error));
  this.portraitRing=UiChrome.circle(portrait,PORTRAIT_RIM_RADIUS);this.lastExperience=-1;this.lastExperienceLevel=-1;portrait.on(Node.EventType.TOUCH_END,()=>this.actions.click('attributes'));
  // Keep the original text baseline and left edge; reserve the right corners for the engraving.
  this.labels.set('name',this.text(stats,'',bx-11,39,barWidth-22,this.touchMode?23:18,C.gold,28));this.labels.get('name')!.overflow=Label.Overflow.SHRINK;this.labels.get('name')!.fontFamily='SimSun';this.labels.get('name')!.enableWrapText=false;
  this.labels.set('health',this.text(stats,'',bx,15,barWidth,this.touchMode?21:14,C.ink,28));
  this.labels.set('focus',this.text(stats,'',bx,-22,barWidth,this.touchMode?20:13,C.muted,28));
  this.labels.set('save',this.text(stats,'',infoRight-16,40,32,this.touchMode?18:12,C.muted,24));this.labels.get('save')!.horizontalAlign=Label.HorizontalAlign.RIGHT;
  this.fixedHudText(this.labels.get('save')!);
  // The name and experience can outgrow their column and use native SHRINK.
  // Keep all captions above the bar skins.
  for(const key of ['name','health','focus','save'])this.labels.get(key)!.node.setSiblingIndex(stats.children.length-1);
  const questExpanded=this.questTracker?.expanded??false;
  const questScale=this.touchMode?pixelScale:1.25,portraitGap=this.touchMode?8*pixelScale:6;
  const portraitBottom=stats.position.y+portrait.position.y-portrait.getComponent(UITransform)!.height/2;
  this.questTracker=new QuestTracker(this,{left,top:top-statsH-portraitGap,width:statsW,scale:questScale,hit:this.touchMode?touchMin:48,expanded:questExpanded,portraitGap,portraitBottom});
  this.noticeRevision=-1;this.guidanceDirty=true;this.trainingStatsClock=Infinity;
  this.navigationButton=this.questTracker.navigationButton;this.automationLabel=this.questTracker.actionLabel;
  for(const target of [this.questTracker.root,this.questTracker.textButton,this.navigationButton,this.questTracker.noticeButton,this.questTracker.bountyButton])this.pointerTargets.add(target);
  const toolHit=this.touchMode?touchMin:48,toolFace=this.touchMode?28*pixelScale:32;
  const miniRight=Math.min(this.width/2-10,right),miniTop=Math.min(this.height/2-10,top);
  const attackSize=originalUnit*1.32,skillFace=originalUnit-(this.touchMode?4*pixelScale:4),arcStart=COMBAT_ARC_CENTER+COMBAT_ARC_SPAN/2,arcEnd=COMBAT_ARC_CENTER-COMBAT_ARC_SPAN/2;
  // Anchor the visual attack button using the original layout and insets.
  const maxArcRadius=Math.max((attackSize+originalUnit)/2+gap,(originalUnit+gap)/(2*Math.sin(COMBAT_ARC_SPAN/6)),this.touchMode?(attackSize+skillFace)/2+48*pixelScale:0);
  const ax=combatRight-Math.max(attackSize/2,originalUnit/2+maxArcRadius*Math.max(0,Math.cos(arcEnd))),ay=combatBottom+Math.max(attackSize/2,originalUnit/2+maxArcRadius*Math.max(0,-Math.sin(arcStart)));
  // unified-gold-ring-v16 spans radii 216.5–250.5 in its 512px source.
  // Use the outer gold stroke while keeping the controls overlapping the band;
  // widen their angular spacing rather
  // than pushing them away from the map to fit the native touch targets.
  // Keep the five familiar tools in place. The paw bisects the remaining arc.
  // On short screens six circular targets need at least one target pitch of radius.
  const toolActions=['inventory','checks','settings','bosses','supplies','spirit-bestiary'] as const;
  const rim=247.5/512,orbitRadius=Math.max((this.touchMode?256:240)*rim,toolHit+gap),miniSize=orbitRadius/rim;
  const firstAngle=155*Math.PI/180,toolStep=Math.max(40*Math.PI/180,2*Math.asin((toolHit+gap)/(2*orbitRadius)));
  const mountPoints=toolActions.map((action,i)=>{
   const angle=firstAngle+(action==='spirit-bestiary'?Math.PI+2*toolStep:i*toolStep);
   return {action,x:Math.cos(angle)*orbitRadius,y:Math.sin(angle)*orbitRadius};
  });
  const miniY=miniTop-Math.max(miniSize/2,...mountPoints.map(p=>p.y+toolHit/2));
  let miniX=miniRight-Math.max(miniSize/2,...mountPoints.map(p=>p.x+toolHit/2));
  for(const p of mountPoints){
   const limit=GoldPanelHeader.contentRight(this,{x:0,y:miniY},p.y,toolHit,gap);
   miniX=Math.min(miniX,limit-p.x-toolHit/2);
  }
  const miniHost=this.node('MiniMapHost',this.root,miniX,miniY,miniSize,miniSize);this.circularHitArea(miniHost,miniSize);this.pointerTargets.add(miniHost);this.miniMap=new MiniMap(this,miniHost,0,0,miniSize);
  this.mapDock=miniHost;this.mapDockHome={x:miniX,y:miniY};this.mapDockSlots=[];
  const tools=this.node('MapTools',miniHost,0,0,0,0);
  for(const {action,x,y} of mountPoints){
    const n=this.roundButton(action,x,y,toolHit,toolFace,false,action==='settings'?'':action==='supplies'?'supplies-bottle':action,tools,true,MINIMAP_RENDER_ORDER.toolBezel);this.mapDockSlots.push({node:n,radius:toolHit/2});
    if(action==='bosses'){
     const u=this.touchMode?pixelScale:toolFace/28,badge=this.node('BossCountBadge',n,9.5*u,-9.5*u,11*u,11*u),g=badge.addComponent(CompactGraphics);g.fillColor=C.dark;g.strokeColor=C.gold;g.lineWidth=.75*u;g.circle(0,0,5.5*u);g.fill();g.stroke();
     const count=this.text(badge,'',0,0,11*u,7*u,C.gold,11*u);count.horizontalAlign=Label.HorizontalAlign.CENTER;count.lineHeight=9*u;this.labels.set('bosses',count);
    }
    if(action==='inventory'){this.chestMark=this.chestNotice(n,toolFace*.34,toolFace*.34,this.touchMode?pixelScale:toolFace/28);this.chestMark.active=false;}
    if(action==='checks'){const mark=this.skillPointMark=this.node('SkillPointMark',n,toolFace*.32,toolFace*.32,0,0),g=mark.addComponent(CompactGraphics);g.fillColor=C.gold;g.strokeColor=C.dark;g.lineWidth=2;g.circle(0,0,3*pixelScale);g.fill();g.stroke();mark.active=false;}
    n.on(Node.EventType.MOUSE_ENTER,()=>{const hint=this.labels.get('hint');if(hint&&!this.touchMode)hint.string=action==='supplies'?`药品 · 点击${this.supplyBeltExpanded?'收起':'展开'}药品栏`:TITLES[action];});
    if(action==='checks'){const count=this.text(n,'',toolFace*.42,toolFace*.42,28,this.touchMode?16:11,C.gold,24);count.horizontalAlign=Label.HorizontalAlign.CENTER;count.enableOutline=true;count.outlineColor=C.dark;count.outlineWidth=2;this.labels.set('checks',count);}
  }
  const joyRoom=this.questTracker.noticeBottom-gap-bottom,joySize=Math.min(312,Math.max(280,touchMin*3),joyRoom),joyRadius=joySize*3/7,knobRadius=joyRadius*7/24;
  this.joystickRadius=joyRadius-knobRadius;
  // Enlarge the base and thumb together, anchored close to the safe bottom-left
  // corner; short screens retain a full touch gap below the utility controls.
  const joy=this.node('Move',this.root,left+joySize/2+8,bottom+joySize/2,joySize,joySize);joy.active=this.touchMode;
  const jg=joy.addComponent(CompactGraphics);jg.fillColor=new Color(20,17,13,145);jg.circle(0,0,joyRadius);jg.fill();jg.strokeColor=new Color(218,185,127,165);jg.lineWidth=2;jg.circle(0,0,joyRadius);jg.stroke();jg.strokeColor=new Color(218,185,127,110);jg.circle(0,0,joyRadius*.8);jg.stroke();
  for(const [x,y]of [[0,1],[0,-1],[1,0],[-1,0]]){jg.moveTo(x*joyRadius*.76,y*joyRadius*.76);jg.lineTo(x*joyRadius*.88,y*joyRadius*.88);jg.stroke();}this.joystick=this.node('Thumb',joy,0,0,knobRadius*2,knobRadius*2);const knob=this.joystick.addComponent(CompactGraphics);knob.fillColor=new Color(230,209,169,200);knob.circle(0,0,knobRadius);knob.fill();if(this.touchMode)this.pointerTargets.add(joy);
  // ChapterGame owns movement through Cocos input; node cancellation must not reset that finger.
  // Target sizes are independent of the original medallion positions.
  this.combatAnchor={x:ax,y:ay,unit:originalUnit,radius:maxArcRadius,bottom:combatBottom,joystickRight:left+joySize+8,gap};
  const attackControl=this.iconButton('attack',ax,ay,attackSize,attackSize);
  if(this.touchMode)this.cornerAttackHitArea(attackControl,combatRight-ax,combatBottom-ay,pixelScale);
  this.dashControl=this.iconButton('dash',ax,ay,unit,skillFace);
  for(const action of ['combat0','combat1','combat2','combat3','ultimate']){
   const n=this.iconButton(action,ax,ay,unit,skillFace,true,'');this.combatControls.set(action,n);
   if(action!=='ultimate'){const index=this.text(n,String(Number(action.slice(6))+1),-skillFace*.32,skillFace*.32,24*this.combatTextScale,this.touchMode?17*this.combatTextScale:11,C.muted,24*this.combatTextScale);index.node.name='SkillSlotIndex';index.horizontalAlign=Label.HorizontalAlign.CENTER;this.fixedHudText(index);this.controlOrder(index,-2);}
  }
  // Masks flush Cocos' sorting queue. Keep the ink in the controls' subtree order.
  this.skillBadgeInk=this.node('SkillBadgeInk',this.root).addComponent(CompactGraphics);this.controlOrder(this.skillBadgeInk,-3);
  const supplySlots=['potion-health','potion-resource','skill-heal',null] as const;
  const supplyHit=this.touchMode?touchMin:52,supplyFace=this.touchMode?Math.min(72,supplyHit):48,supplyStep=supplyHit+gap,padding=4*pixelScale;
  const supplies=this.supplyBelt=this.panel(this.root,0,bottom+supplyHit/2+padding,supplySlots.length*supplyHit+(supplySlots.length-1)*gap+2*padding,supplyHit+2*padding,new Color(19,15,11,226));supplies.name='SupplyBelt';this.pointerTargets.add(supplies);
  supplies.active=this.supplyBeltExpanded;
  supplySlots.forEach((action,index)=>{
   const slot=this.node('SupplySlot'+(index+1),supplies,(index-(supplySlots.length-1)/2)*supplyStep,0,supplyHit,supplyHit);
   // Potions use the click path so tapping or cancelling never takes combat control.
   if(action)this.iconButton(action,0,0,supplyHit,supplyFace,action==='skill-heal',action==='skill-heal'?'':action==='potion-health'?'potion-health':'potion-stamina',slot);
   else{
    UiSkin.asset(slot,'unified-gold-medallion-v13',supplyFace,supplyFace,false);
    UiChrome.circleOrnament(this.node('MetalScrollwork',slot),supplyFace/2);
   }
  });
  const lane=Math.min(-(left+statsW)-gap,miniX-orbitRadius-toolHit/2-gap);
  const messageWidth=Math.max(240,Math.min(580,this.width-740));
  this.labels.set('toast',this.text(this.root,'',0,top-72,messageWidth,this.touchMode?24:17,C.ink,70));this.labels.get('toast')!.horizontalAlign=Label.HorizontalAlign.CENTER;
  this.equipmentNotice.mount(Math.min(300*(this.touchMode?pixelScale:1.25),this.labels.get('toast')!.node.getComponent(UITransform)!.width),this.touchMode?pixelScale:1.25);
  const compass=this.text(this.root,'',0,top-22,Math.min(messageWidth,Math.max(0,2*lane)),this.touchMode?21:14,C.gold,36);
  compass.horizontalAlign=Label.HorizontalAlign.CENTER;compass.enableWrapText=false;this.labels.set('compass',compass);
  for(const key of ['toast','compass'])applyRpgFont(this.labels.get(key)!);
  this.labels.set('hint',this.text(this.root,this.touchMode?'':'WASD 移动 · Shift 慢行 · 滚轮缩放',0,bottom+132,Math.max(220,Math.min(480,this.width-600)),12,C.muted,24));this.labels.get('hint')!.horizontalAlign=Label.HorizontalAlign.CENTER;
  this.attackRangeY=bottom+220;
  const rangeWidth=Math.max(260,Math.min(520,this.width-620));
  const rangeRoot=this.attackRangeRoot=this.node('AttackRangeHint',this.root,0,this.attackRangeY,rangeWidth,36);
  this.attackRangeText=new LabelVariants(()=>{
   const label=this.text(rangeRoot,'',0,0,rangeWidth,this.touchMode?22:16,C.ink,36);
   label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableOutline=true;label.outlineWidth=2;label.outlineColor=new Color(9,7,5,240);return label;
  });
  this.labels.set('attack-range',this.attackRangeText.empty);
  this.labels.set('weapon',this.text(this.root,'',ax,bottom-4,unit*2.7,this.touchMode?20:13,C.muted,28));this.labels.get('weapon')!.horizontalAlign=Label.HorizontalAlign.CENTER;
  this.labels.get('weapon')!.node.active=false; // Inventory and the attack tooltip already provide weapon details without a permanent bottom gutter.
  // Native shared glyphs retain stable counters instead of uploading a new
  // whole-label canvas whenever HP, resource, points or cooldown text changes.
  for(const key of ['health','focus','checks']){const label=this.labels.get(key);if(label)this.fixedHudText(label);}
  for(const label of this.cooldownLabels.values())this.fixedHudText(label);
  for(const label of this.counts.values())this.fixedHudText(label);
  for(const key of ['toast','compass','weapon']){const label=this.labels.get(key)!;label.color=key==='compass'?C.route:C.ink;label.enableOutline=true;label.outlineWidth=2;label.outlineColor=new Color(9,7,5,240);}
  this.captionLane=lane;
  this.captionLaneBottom=Math.min(this.questTracker.noticeBottom,miniY-orbitRadius-toolHit/2);
  this.bossNotice.mount(this.touchMode?pixelScale:1.25);
  if(BUILD_PROFILE.trainingRange){
   const trainingHit=this.touchMode?touchMin:48,trainingWidth=this.touchMode?120*pixelScale:160;
   this.trainingButton=this.button(this.root,trainingText('toolbar'),0,top-trainingHit/2,trainingWidth,trainingHit,'training:settings');this.trainingButton.active=false;
   this.trainingStats=new TrainingStatsHud(this,{left,top:top-statsH-portraitGap,width:statsW,scale:questScale,hit:trainingHit});
   this.pointerTargets.add(this.trainingStats.root);
  }
  // Use the safe bottom lane above supplies; an aiming gesture must never
  // place its cancel target over the player at the centre of the screen.
  const cancelH=this.touchMode?touchMin:44,cancelW=this.touchMode?Math.max(220,120*pixelScale):150;
  this.aimCancelGap=gap;
  this.cancel=this.panel(this.root,supplies.position.x,bottom+supplies.getComponent(UITransform)!.height+gap+cancelH/2,cancelW,cancelH,C.danger);this.cancel.name='CancelAim';this.text(this.cancel,'移到此处取消',0,0,cancelW-20,this.touchMode?24:16,C.ink,48).horizontalAlign=Label.HorizontalAlign.CENTER;this.cancel.active=false;this.pointerTargets.add(this.cancel);
  this.layoutCombatControls();
  // Use the actual gap after both the platform menu and the combat fan have moved the map.
  const toolsLeft=miniHost.position.x+Math.min(...mountPoints.map(p=>p.x))-toolHit/2;
  this.automationHud=new AutomationHud(this,this.touchMode?pixelScale:1.25,top,left+statsW+gap,toolsLeft-gap);
  this.modal.setSiblingIndex(this.root.children.length-1);
  if(this.portrait){
   const guard=this.node('RotateToLandscape',this.root,0,0,this.width,this.height),g=guard.addComponent(CompactGraphics);
   g.fillColor=C.background;g.rect(-this.width/2,-this.height/2,this.width,this.height);g.fill();
   guard.addComponent(BlockInputEvents);this.pointerTargets.add(guard);
   this.text(guard,'↻',0,100,200,72,C.gold,110).horizontalAlign=Label.HorizontalAlign.CENTER;
   this.text(guard,'请横屏继续旅途',0,0,this.width-36,25,C.ink,86).horizontalAlign=Label.HorizontalAlign.CENTER;
   this.text(guard,'旋转设备后可继续操作\n旅途会在此暂停',0,-95,this.width-40,17,C.muted,90).horizontalAlign=Label.HorizontalAlign.CENTER;
   const phonePreview=htmlPhonePreview();
   if(phonePreview&&!phonePreview.active){
    const width=Math.min(240,this.width-32),height=Math.max(84,this.touchTargetSize);
    const button=this.node('web-phone-preview',guard,0,-192,width,height).addComponent(GoldMenuButton);
    button.configure({label:startMenuText('phoneMode'),width,height,unit:this.uiUnit,fontSize:24,primary:true},()=>phonePreview.toggle());
   }
  }

 }
 refreshMiniMap(game:GameSession,worldCamera:Camera,paused=false){if(this.trainingRange)return;if(paused)this.miniMap?.refreshContacts(game);else this.miniMap?.update(game,worldCamera,this.guidance);}
 refreshTrainingStats(){if(this.trainingRange&&this.trainingStats?.root.active)this.trainingStats.update(this.trainingRange);}
 update(game:GameSession,worldCamera:Camera,toast:string,save:string,compass='',toastRole:FeedbackRole='text.normal'){
  // Read lightweight progression here; detailed gear-derived attributes belong
  // to the character panel, rather than a full equipment scan every frame.
  const s=game.state,p=s.player,weapon=EQUIPMENT[s.equipment.weapon],growth=s.progression,combat=s.combat;
  const dt=director.getDeltaTime();
  const press=this.combatPress;
  if(press){
   // Even at the end of a long frame, a quick tap gets a visible draw.
   press.remaining-=Math.min(dt,.05);
   if(!press.held&&press.remaining<=0)this.clearCombatFeedback();
  }
  // setAutomation owns final bar visibility; avoid disabling and re-enabling its labels within every training frame.
  const practice=this.trainingRange,showTraining=!!practice&&!this.portrait&&!this.modal.children.length;
  if(this.trainingButton)this.trainingButton.active=showTraining;
  if(this.trainingStats&&this.trainingStats.root.active!==showTraining){this.trainingStats.root.active=showTraining;this.refreshTrainingStats();}
  if(this.questTracker)this.questTracker.root.active=!practice;
  const mini=this.root.getChildByName('MiniMapHost')??this.mapDock?.getChildByName('MiniMapHost');if(mini)mini.active=!practice;
  this.refreshMiniMap(game,worldCamera);this.labels.get('checks')!.string=growth.unspentPoints?String(growth.unspentPoints):'';
  this.labels.get('health')!.string=`生命 ${Math.ceil(p.hp)} / ${p.maxHp}${p.shield>0?` 盾${Math.ceil(p.shield)}`:''}`;
  const resource=resourceProfile(s);this.labels.get('focus')!.string=`${resource.name} ${Math.floor(p.focus)} / ${p.maxFocus}`;F.tint(this.labels.get('focus')!,resource.feedback);this.labels.get('save')!.string=save.startsWith('已保存')?'✓':'·';F.tint(this.labels.get('save')!,save.startsWith('已保存')?'state.success':save==='尚未保存'?'state.failure':'state.idle');
  const heading=this.labels.get('compass')!,navigating=!!this.routeRow&&!this.automationState.paused;
  const headingSize=navigating?this.labels.get('toast')!.fontSize:this.touchMode?21:14;
  if(heading.fontSize!==headingSize){
   heading.fontSize=headingSize;heading.lineHeight=headingSize*1.42;
   heading.color=navigating?C.ink:C.route;
  }
  if(practice){
   this.trainingStatsClock+=dt;
   if(this.trainingStatsClock+1e-6>=.2){this.trainingStatsClock=0;this.refreshTrainingStats();}
  }else if(this.guidanceDirty){
   this.guidanceDirty=false;
   const guide=this.trackerGuide,running=navigating&&this.routeRow==='tracker';
   this.setQuestLine('area',(running&&guide?.hops?AREAS[guide.nextArea??guide.destination.area].name:AREAS[s.area]?.name??s.area)+(guide?.safe?'·安全区':''));
   this.setQuestLine('objective',guide?.instruction??game.objective());
   this.setQuestLine('quest-progress',guide?.blocked?guide.blockage?.summary??journeyText('detail.blocked'):guide?.progress??'');
   this.setQuestLine('quest-route',guide?.blocked?guide.blockage?.reason??encounterText('ui.hudTaskBlocked'):
    guide?.reminder??(running?guide?.detail:undefined)??encounterText('ui.hudTaskOpen'));
   // Use one path sample for both bearing and distance. Only the central caption moves with the player.
   const target=navigating?this.guidance:null;
   this.routeCaption='';
   if(target&&!target.blocked&&target.distance>0){
    const step=target.destination.bountyRoute&&s.bounty&&target.instruction===guildName(s.bounty)?AREAS[target.destination.area].name:target.instruction;
    const distance=target.distance>=1000?`${(target.distance/1000).toFixed(1)}km`:`${Math.ceil(target.distance)}m`;
    const suffix=` ${directionArrow(p,target.bearing,worldCamera.node)} ${distance}`;
    const title=journeyText('navigation.heading',{target:step});
    this.routeCaption=fitRpgLine(title,heading.node.getComponent(UITransform)!.width,heading.fontSize,'…',suffix);
   }
  }
  const caption=navigating?this.routeCaption:compass;
  if(heading.string!==caption)heading.string=caption;
  this.layoutTopMessages();
  this.labels.get('weapon')!.string=weapon?.name??'';this.labels.get('toast')!.string=toast;F.tint(this.labels.get('toast')!,toastRole);const healthRole=playerHealthFeedbackRole(p.hp,p.maxHp);F.tint(this.labels.get('health')!,healthRole==='health.player'?'health.text':healthRole);
  for(const[fill,value,max,role]of [[this.health,p.hp,p.maxHp,'health.player'],[this.focus,p.focus,p.maxFocus,resource.feedback]]as const){F.bar(fill,value,max,role);fill.node.active=value>0;}
  // XP is local to this level, using the same curve as the character panel.
  // Redraw only when progression changes; health updates never touch this ring.
  if(this.portraitRing&&(growth.totalXp!==this.lastExperience||growth.level!==this.lastExperienceLevel||this.lastHeroName!==game.heroName)){
   this.lastHeroName=game.heroName;
   this.lastExperience=growth.totalXp;this.lastExperienceLevel=growth.level;
   const progress=progressionView(growth),full=progress.level>=progress.maxLevel,fraction=full?1:Math.max(0,Math.min(1,progress.xp/progress.xpToNext));
   const experience=full?'已满级':`${progress.xp}/${progress.xpToNext}`;
   this.labels.get('name')!.string=`${game.heroName}·Lv${growth.level}·${experience}`;
   const g=this.portraitRing;g.clear();UiChrome.drawCircle(g,PORTRAIT_RIM_RADIUS);g.lineWidth=PORTRAIT_XP_STROKE;F.ink(g,'reward.experience','stroke');
   if(fraction>0){g.moveTo(0,-PORTRAIT_XP_RADIUS);g.arc(0,0,PORTRAIT_XP_RADIUS,-Math.PI/2,-Math.PI/2+Math.PI*2*fraction,true);g.stroke();}
  }
  if(this.skillPointMark)this.skillPointMark.active=game.state.progression.skillPoints>0;
  if(this.chestMark)this.chestMark.active=!this.trainingRange&&backpackNotice(game);
  const loadout=assignedLoadout(combat);
  this.buttonLabels.get('attack')!.string=weapon?.kind==='bow'?(this.touchMode?'蓄箭':'蓄力箭'):weapon?.kind==='staff'?'杖弹':'攻击';
  this.skillIconGroup=combat.family??'';
  const volleyReady=combat.family==='BOW'&&(combat.buffs.bowVolleyReadyUntil??0)>s.time;
  this.setActionIcon('attack',weapon?.kind==='bow'?(volleyReady?'bow-volley':'bow'):weapon?.kind==='staff'?'staff':'attack');
  if(!this.touchMode)this.tooltips.set('attack',`${weapon?.name??'基础攻击'} · 射程${game.basicAttackProfile().rangeMetres}米 · J / 鼠标左键`);
  for(const [action,label]of this.cooldownLabels){
   if(action==='potion-health'||action==='potion-resource'){
    const health=action==='potion-health',stock=health?p.healthPotions:p[resource.stock],remaining=s.cooldowns.consumable??0,full=health?p.hp>=p.maxHp:p.focus>=p.maxFocus,busy=!!s.action||!!s.dialogue||!!s.dice.active||s.status==='dead';
    this.counts.get(action)!.string=String(stock);this.counts.get(action)!.color=stock>0?C.ink:C.red;
    this.updateCooldownDisplay(action,label,remaining>1e-6?remaining:0,5);
    const icon=this.actionIcons.get(action)!;icon.node.parent!.getComponent(Button)!.interactable=stock>0&&!full&&!busy&&remaining<=1e-6;icon.color=Color.WHITE;this.setDisabledShade(action,stock<=0||full);
    if(action==='potion-resource')this.setActionIcon(action,resource.icon);
    if(!this.touchMode)this.tooltips.set(action,stock<=0?'补给已用尽 · 在安全检查点补满':full?`${health?'生命':resource.name}已满 · 无需使用药水`:health?'5 · 恢复40%生命（至少40点）· 共享5秒药水冷却':`6 · ${resource.potion} · 恢复45%${resource.name}上限 · 共享5秒药水冷却`);continue;
   }
   if(action==='attack'){this.cooldownShades.get(action)!.active=false;this.setDisabledShade(action,false);label.node.active=false;continue;}
   const slot=Number(action.slice(6));
   const equipped=action==='dash'?'COM_01':action==='skill-heal'?'COM_02':action==='ultimate'?combat.ultimate:combat.activeSlots[slot];
   const id=equipped??(action==='ultimate'?loadout?.ultimate:loadout?.activeSlots[slot]),def=COMBAT_SKILLS[id??''],v=id?game.combatSkillStatus(id):undefined;
   const ghost=(action.startsWith('combat')||action==='ultimate')&&!equipped||action==='skill-heal'&&!v?.unlocked;
   const readout=this.skillRanks.get(action);
   if(readout){
    const skillRank=ghost?0:v?.rank??0;
    const ranked=skillRank>0;
    if(ranked)readout.label.string='Lv.'+skillRank;
    const upgradeTime=id?game.automaticSkillUpgradeTime(id):undefined;
    const upgraded=ranked&&upgradeTime!==undefined&&s.time-upgradeTime<SKILL_UPGRADE_FEEDBACK_SECONDS&&s.status!=='dead'&&!this.portrait&&!this.modal.children.length;
    if(readout.tag.active!==ranked||readout.upgrade.active!==upgraded){
     readout.tag.active=ranked;readout.upgrade.active=upgraded;this.skillBadgesDirty=true;
    }
   }
   const rank=def?.ranks[Math.max(0,(v?.rank??1)-1)],remaining=ghost?0:v?.cooldown??0;
   const healBlocked=action==='skill-heal'&&(p.hp>=p.maxHp||(combat.buffs.healCount??0)>0||!!s.action||!!s.dialogue||!!s.dice.active);
   const blocked=ghost||!v?.unlocked||!v.compatible||!v.resourceEnough||healBlocked;
   const name=this.buttonLabels.get(action)!;name.string=ghost?'':def?(this.touchMode?def.name.slice(0,2):def.name):'';name.node.active=!ghost&&this.showSkillNames&&remaining<=1e-6;
   this.counts.get(action)!.string='';
   this.updateCooldownDisplay(action,label,remaining,Math.max(.1,rank?.cooldownSeconds??1));
   const icon=this.actionIcons.get(action)!;icon.node.active=!ghost;name.node.parent!.getComponent(Button)!.interactable=!blocked&&!!v?.ready&&s.status!=='dead';
   this.setDisabledShade(action,blocked&&(action!=='skill-heal'||!ghost));F.tint(icon,blocked?'text.disabled':s.action?.skillId===id?'state.running':'icon.normal');
   this.setActionIcon(action,ghost?'':COMBAT_SKILL_ICONS[id??'']??'');
   if(this.touchMode)continue;
   const reason=!v?.unlocked?`角色Lv${v?.requiredLevel??1}解锁`:!v.compatible?def?skillWeaponRequirement(def):'需要装备对应武器':!v.resourceEnough?`${resource.name}不足，需${v.resourceCost}点；可普攻或使用药水`:remaining>0?'技能冷却中':action==='skill-heal'?p.hp>=p.maxHp?'生命已满':(combat.buffs.healCount??0)>0?'恢复效果持续中':`恢复生命 · 消耗${v.resourceCost}${resource.name}`:`${v.resourceCost?`消耗${v.resourceCost}${resource.name} · `:''}${rank?.castRangeMetres??0}米 · ${this.skillAimMode==='auto'?'轻点锁定最近怪物，拖动手动瞄准':'手动瞄准，松开释放'}`;
   this.tooltips.set(action,`${KEYS[action]} · ${def?.name??'空技能位'} · ${reason}`);
  }
  this.redrawSkillBadges();
 }
 private updateCooldownDisplay(action:string,label:Label,remaining:number,duration:number):void {
  const shade=this.cooldownShades.get(action)!,active=remaining>1e-6,whole=remaining>=1;
  // Round up whole seconds and show tenths during the final second.
  const step=active?Math.ceil(whole?remaining:remaining*10):0;
  const last=this.cooldownDisplay.get(label);
  if(last?.step!==step||last.whole!==whole){
   label.string=active?(whole?String(step):(step/10).toFixed(1)):'';
   this.cooldownDisplay.set(label,{step,whole});
  }
  label.node.active=active;
  if(!active){shade.active=false;return;}
  // Step the display by less than two logical pixels at the edge of a skill icon.
  const sprite=shade.getComponent(Sprite)!,steps=Math.ceil(Math.min(1,remaining/duration)*COOLDOWN_SWEEP_STEPS);
  const fill=-steps/COOLDOWN_SWEEP_STEPS;
  if(sprite.fillRange!==fill)sprite.fillRange=fill;
  shade.active=true;
 }
 private setDisabledShade(action:string,visible:boolean):void {
  const shade=this.disabledShades.get(action)!;
  shade.active=visible;shade.parent!.active=visible;
 }
 private layoutCombatControls():void {
  const arc=['combat0','combat1','combat3','ultimate'];
  const {x,y,unit,radius,bottom,joystickRight,gap}=this.combatAnchor,step=unit+gap;
  const angleStep=COMBAT_ARC_SPAN/(arc.length-1);
  arc.forEach((action,i)=>{
   const angle=COMBAT_ARC_CENTER+COMBAT_ARC_SPAN/2-i*angleStep;
   this.combatControls.get(action)!.setPosition(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius);
  });
  const arcLeft=Math.min(...arc.map(action=>this.combatControls.get(action)!.position.x-unit/2));
  const utilityX=arcLeft-gap-unit/2,utilityY=bottom+unit/2;
  this.dashControl!.setPosition(utilityX,utilityY);
  this.combatControls.get('combat2')!.setPosition(utilityX,utilityY+step);
  this.skillBadgesDirty=true;
  this.redrawSkillBadges();
  this.fitMobileCombatTouchAreas(x,y);
  // Centre the four supply slots as one group. On short screens clamp
  // the complete belt into the free bottom lane between the two thumb controls.
  const belt=this.supplyBelt!,beltSize=belt.getComponent(UITransform)!,laneLeft=joystickRight+gap;
  const laneRight=utilityX-this.dashControl!.getComponent(UITransform)!.width/2-gap;
  const beltX=Math.max(laneLeft+beltSize.width/2,Math.min(0,laneRight-beltSize.width/2));belt.setPosition(beltX,belt.position.y);this.cancel.setPosition(beltX,this.cancel.position.y);
  this.layoutMapDock();
 }
 private fitMobileCombatTouchAreas(attackX:number,attackY:number):void {
  const touch=this.mobileCombatTouch;
  if(!touch)return;
  this.promptHitVersion++;
  const skills=Array.from(this.combatControls.values()).concat(this.dashControl!);
  this.attackSkillClearances=skills.map(skill=>{
   const {x,y}=skill.position;
   let nearest=Infinity;
   for(const other of skills)if(other!==skill)nearest=Math.min(nearest,Math.hypot(x-other.position.x,y-other.position.y));
   const safeRadius=Math.min(x-touch.left,touch.right-x,y-touch.bottom,touch.top-y);
   const diameter=Math.max(0,Math.min(touch.diameter,nearest-touch.clearance,2*safeRadius));
   skill.getComponent(UITransform)!.setContentSize(diameter,diameter);
   return {x:x-attackX,y:y-attackY,radiusSquared:(diameter/2+touch.clearance)**2};
  });
 }
 private layoutMapDock():void {
  const dock=this.mapDock;if(!dock)return;const {gap}=this.combatAnchor,controls=Array.from(this.combatControls.values()).concat(this.dashControl!).filter(n=>n.active);
  // Slide the complete attached compass along the top edge on short screens;
  // never detach a tool or cover a combat control to preserve the decoration.
  let x=this.mapDockHome.x;const y=this.mapDockHome.y;
  for(let attempt=0;attempt<80;attempt++){
   const clear=this.mapDockSlots.every(slot=>controls.every(n=>{
    const radius=n.getComponent(UITransform)!.width/2,p=n.position;
    return Math.hypot(x+slot.node.position.x-p.x,y+slot.node.position.y-p.y)>=slot.radius+radius+gap;
   }));if(clear)break;x-=4;
  }
  dock.setPosition(x,y);
 }
 private setQuestLine(key:QuestTrackerLine,value:string){this.questTracker?.setLine(key,value);}
 setQuestNotices(game:GameSession,visible:boolean,day=-1,travel:BountyTravel='idle'){
  if(!visible){
   if(this.noticeRevision!==-1)this.questTracker?.setNotices();
   this.noticeRevision=-1;this.noticeTravel='idle';return;
  }
  const locale=currentLocale(),b=game.state.bounty,seconds=b?.phase==='pursuit'?Math.ceil(b.remaining):0;
  const blocked=travel==='paused'&&!!this.guidance?.blocked;
  if(this.noticeBlocked===blocked&&this.noticeSession===game&&this.noticeRevision===game.contentRevision&&this.noticeLocale===locale&&
    this.noticeDay===day&&this.noticeTravel===travel&&this.noticeSeconds===seconds)return;
  this.noticeSession=game;this.noticeRevision=game.contentRevision;this.noticeLocale=locale;
  this.noticeDay=day;this.noticeTravel=travel;this.noticeSeconds=seconds;
  this.noticeBlocked=blocked;
  const notices=specialQuestNotices(game),bounty=bountyNotice(game,travel);
  if(blocked&&bounty){
   bounty.status=this.guidance?.blockage?.summary??journeyText('detail.blocked');
   bounty.action=journeyText('block.inspect');
  }
  this.questTracker?.setNotices(notices[0],notices.length,bounty);
 }
 setAutomation(automation:Automation,status:string,visible:boolean,experience:AutomationExperience,waitingMain:boolean){
  const {mode,paused,bossChallenge,navigationRow}=automation,navigating=!!automation.destination;
  const taskId=(automation.destination??automation.pausedDestination)?.taskId;
  if(this.routeRow!==navigationRow||this.automationState.paused!==paused)this.guidanceDirty=true;
  this.routeRow=navigationRow;
  this.automationState.mode=mode;this.automationState.navigating=navigating;this.automationState.status=status;this.automationState.paused=paused;this.automationState.taskId=taskId;this.automationState.experience=experience;
  this.automationState.waitingMain=waitingMain;this.automationState.bossChallenge=bossChallenge;this.automationHud?.update(this.automationState,visible&&!this.trainingRange);
  if(this.navigationButton)this.navigationButton.active=visible&&!this.trainingRange;
  const active=navigationRow==='tracker',guide=this.trackerGuide,blocked=!!guide?.blocked;
  const arrived=!navigationRow&&arrivedAtGuide(guide),waiting=waitingMain&&!navigationRow;
  this.miniMap?.setNavigationFeedback(navigationFeedback({navigating:!!navigationRow&&!paused,paused:!!navigationRow&&paused,arrived:!navigationRow&&arrivedAtGuide(this.guidance),blocked:!!this.guidance?.blocked}).role);
  if(this.automationLabel){
   const inspect=blocked&&!bossChallenge&&(!active||paused);
   const action=waiting?'取消等待':inspect?journeyText('block.inspect'):
    active?(paused?'继续':'停止'):arrived?'抵达':guide?'出发':'';
   if(this.automationLabel.string!==action)this.automationLabel.string=action;
  }
  this.questTracker?.setFeedback(navigationFeedback({navigating:active&&!paused,paused:active&&paused,arrived,blocked}).role);
  this.questTracker?.setNavigationInteractable(active||!!guide||waiting);
 }
 setAimCancelVisible(visible:boolean):void {
  if(this.cancel.active===visible)return;
  this.cancel.active=visible;
  const hint=this.labels.get('hint');if(hint)hint.node.active=!visible;
  const range=this.attackRangeRoot;if(range){const y=visible?Math.max(this.attackRangeY,this.cancel.position.y+this.cancel.getComponent(UITransform)!.height/2+this.aimCancelGap+range.getComponent(UITransform)!.height/2):this.attackRangeY;if(range.position.y!==y)range.setPosition(0,y);}
 }
 setAttackRangeHint(text:string,valid=true){if(this.attackRangeText)this.labels.set('attack-range',this.attackRangeText.set(text,valid?C.ink:C.red));}
 private layoutTopMessages(){
  const u=this.uiUnit,passiveVisible=!this.automationExpanded&&!this.modal.children.length&&!this.trainingRange;
  const base=this.trainingButton?.active?this.trainingButton.position.y-this.trainingButton.getComponent(UITransform)!.height/2-12:this.automationHud?.visible?this.automationHud.bottom-12:this.height/2-22;
  const noticeTop=(this.automationHud?.visible?this.automationHud.visualBottom:base)-8*u;
  this.bossNotice.layout(noticeTop,this.bossMessage,passiveVisible&&!this.portrait);
  const stacked=this.bossNotice.visible,top=stacked?noticeTop-this.bossNotice.height-8*u:base,compass=this.labels.get('compass'),toast=this.labels.get('toast');
  if(compass){compass.node.active=passiveVisible&&!(this.equipmentNotice.dropVisible&&this.equipmentPickupsAvailable);if(compass.node.position.y!==top-18)compass.node.setPosition(0,top-18);}
  if(toast){
   const half=Math.max(35,this.equipmentNotice.hasNotice?this.equipmentNotice.height/2:0),y=stacked?top-(compass?.string?36+8*u:0)-half:top-(compass?.string?83:35);
   const equipmentTop=compass?.string?top-36-8*u:stacked?top:noticeTop;
   this.equipmentNotice.layout(0,equipmentTop-this.equipmentNotice.height/2,this.equipmentPickupsAvailable&&passiveVisible&&!this.portrait);
   toast.node.active=passiveVisible&&!this.equipmentNotice.visible;if(toast.node.position.y!==y)toast.node.setPosition(0,y);
  }
 }
 private setActionIcon(action:string,path:string){
  const group=this.isSkillControl(action)?this.skillIconGroup:'';
  if(this.iconPaths.get(action)===path&&this.iconGroups.get(action)===group)return;
  this.iconPaths.set(action,path);this.iconGroups.set(action,group);
  const icon=this.actionIcons.get(action)!;icon.spriteFrame=null;
  // Retire the previous image after its last draw, including pending requests.
  // Switching professions must not keep every visited atlas on this HUD node.
  UiSkin.releaseOwner(icon.node);
  const diameter=this.actionDiameters.get(action);if(diameter)this.layoutActionIcon(action,diameter);
  if(!path)return;
  void UiSkin.hudSkillFrame(this.actionIconPath(action,path),icon.node,group).then(frame=>{if(icon.isValid&&this.iconPaths.get(action)===path&&this.iconGroups.get(action)===group){if(action.startsWith('potion-'))frame.packable=false;icon.spriteFrame=frame;}}).catch(()=>{});
 }
 isOverUI(screenPoint:Vec2):boolean {if(this.automationHud?.contains(screenPoint)||this.bossNotice.contains(screenPoint))return true;for(const node of this.pointerTargets)if(node.isValid&&node.activeInHierarchy&&node.getComponent(UITransform)?.hitTest(screenPoint))return true;return false;}
 /** Track the active HUD hit geometry used by camera-anchored overlays. */
 worldOverlayLayoutVersion():number {
  const targets=this.promptHitTargets,layout=this.promptHitGeometry;
  targets.length=0;
  for(const node of this.pointerTargets)targets.push(node);
  for(const node of this.automationHud?.hitTargets??[])targets.push(node);
  const boss=this.bossNotice.hitTarget;if(boss)targets.push(boss);
  const projection=this.camera.camera.matViewProjInv;
  let changed=!Mat4.strictEquals(this.promptHitCamera,projection),count=0;
  if(changed)this.promptHitCamera.set(projection);
  for(const node of targets){
   if(!node.isValid||!node.activeInHierarchy)continue;
   const transform=node.getComponent(UITransform);if(!transform)continue;
   const index=count++,prior=layout[index],matrix=node.worldMatrix;
   const {width,height,anchorX,anchorY}=transform,layer=node.layer;
   if(prior?.node===node&&prior.width===width&&prior.height===height&&prior.anchorX===anchorX&&prior.anchorY===anchorY&&prior.layer===layer&&Mat4.strictEquals(prior.matrix,matrix))continue;
   const copy=prior?.matrix??new Mat4();
   layout[index]={node,matrix:copy.set(matrix),width,height,anchorX,anchorY,layer};changed=true;
  }
  if(layout.length!==count){layout.length=count;changed=true;}
  if(changed)this.promptHitVersion++;
  return this.promptHitVersion;
 }
 clearModal(){for(const dispose of Array.from(this.modalDisposers))dispose();this.modalDisposers.clear();this.journalPanel?.hide();this.mapPanel.hide();for(const child of [...this.modal.children])child.destroy();this.modal.removeAllChildren();}
 show(title:string,body:string,buttons:MenuChoice[],wide=false,presentation:MenuPresentation={}){
  new MenuPanel(this,{width:wide?1000:undefined,...presentation}).show(title,body,buttons);
 }
 showList(title:string,subtitle:string,rows:MenuRow[],footer:MenuChoice[],minimumHit=0,presentation:MenuPresentation={}){
  new MenuPanel(this,{placement:'right',...presentation},minimumHit).showList(title,subtitle,rows,footer);
 }
 requestJournal(request:JournalOpenOptions){this.journalRequest={...request};}
 journal(game:GameSession,visited:Record<string,boolean>,options?:JournalOpenOptions){const request=options??this.journalRequest;this.journalRequest=undefined;this.journalPanel??=new AdventureJournalPanel(this,this.mapPanel);this.journalPanel.show(game,visited,request);}
 journalAction(action:string){return this.journalPanel?.handle(action)??false;}
 resumedJournalIllustration(game:GameSession){
  if(this.journalRequest||this.journalMode!=='map')return;
  return this.mapPanel.resumeIllustration(game);
 }
 get journalMode(){return this.journalPanel?.currentMode??'journal';}
 atlas(game:GameSession,visited:Record<string,boolean>,selected?:string){this.journal(game,visited,{mode:'map',...(selected?{entryId:'area:'+selected,area:selected}:{})});}
 atlasKey(code:number):boolean{return this.mapPanel.key(code);}
 // Full-screen layers manage their own lifetime across HUD layout changes.
 isGameplayLayer(child:Node):boolean{
  return child!==this.modal&&child.name!=='JourneyLoading'&&child.name!=='PreparingPage'&&child.name!=='CampaignScene';
 }
 // Button.onDisable restores the child target's scale; disable every nested button before destroying any faces.
 private deactivateControls(node:Node){for(const button of node.getComponentsInChildren(Button))button.enabled=false;node.active=false;}
 resize(){
  const pixels=viewportMetrics.windowSize,changed=pixels.width!==this.pixelWidth||pixels.height!==this.pixelHeight;
  const touchScaleChanged=this.touchMode&&this.pixelHeight>0&&pixels.height!==this.pixelHeight;
  if(changed){
   this.pixelWidth=pixels.width;this.pixelHeight=pixels.height;
   director.root?.resize(pixels.width,pixels.height);
   view.setDesignResolutionSize(UI_DESIGN_SIZE.width,UI_DESIGN_SIZE.height,ResolutionPolicy.FIXED_HEIGHT);
  }
  // Cocos 3.8.8's scene-wide CHAR atlas keys omit the raster scale. Any new
  // glyph would mix with entries drawn at boot, so use whole-label textures
  // until the view returns to the scale that owns the atlas.
  const characterCacheAvailable=Math.max(1,view.getScaleX())===this.characterCacheScale;
  const fontRenderingChanged=characterCacheAvailable!==this.characterCacheEnabled;
  this.characterCacheEnabled=characterCacheAvailable;
  const size=view.getVisibleSize();
  let safeChanged=false,menuChanged=false;
  if(changed||this.safeRevision!==viewportMetrics.revision){
   this.safeRevision=viewportMetrics.revision;
   const r=sys.getSafeAreaRect(false),key=[r.x,r.y,r.width,r.height,viewportMetrics.devicePixelRatio].join(',');
   safeChanged=this.safeGeometry!==key;this.safeGeometry=key;
   const menu=viewportMetrics.menuRect,next=menu?[menu.left,menu.top,menu.right,menu.bottom,menu.windowWidth,menu.windowHeight].join(','):'';
   menuChanged=this.menuGeometry!==next;this.menuGeometry=next;
  }
  if(!fontRenderingChanged&&!touchScaleChanged&&!safeChanged&&!menuChanged&&Math.abs(size.width-this.width)<1&&Math.abs(size.height-this.height)<1){
   this.journalPanel?.refreshLayout();this.mapPanel.refreshLayout();
   return changed&&!!(this.modal.getChildByName('RpgDialog')||this.modal.getChildByName('MerchantInventoryPanel'));
  }
  const obsolete=this.root.children.filter(child=>this.isGameplayLayer(child));
  for(const child of obsolete)this.deactivateControls(child);
  this.miniMap?.destroy();this.miniMap=null;
  for(const child of obsolete)child.destroy();
  this.labels.clear();this.build();return true;
 }
 destroy(){this.deactivateControls(this.root);this.miniMap?.destroy();this.clearModal();this.areaSurvey?.destroy();this.root.destroy();this.camera.node.destroy();}
}
