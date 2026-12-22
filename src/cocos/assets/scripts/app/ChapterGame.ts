import {pendingGold} from '../economy/common/GoldWallet';
import {questBalance,questReward} from '../journey/runtime/QuestReward';
import {rewardArt} from '../shared/ui/RewardAtlas';
import {rewardText as rewardLabels} from '../shared/i18n/RewardText';
import {gemBank,materials,showRewardPanel,type RewardView} from '../shared/ui/RewardPanel';
import {bountyView,showGuildReward} from '../treasure/runtime/GuildReward';
import {QuickPanel} from './QuickPanel';
import {QUICK_TEST,chartId,verification} from '../debug/common/QuickState';
import {duplicateJourney,startCheckpoint} from '../debug/common/QuickJourney';
import {testStorage} from '../platform/PlatformStorage';
import {riverDistrict} from '../data/chapters/chapter-03/RiverFields';
import {visitFor} from '../data/world/VisitCatalog';
import {prepareVisit,prepareRiverField} from '../world/runtime/Riverbend';
import {TreasurePresentation} from '../treasure/runtime/TreasurePresentation';
import {TreasurePanel} from '../treasure/runtime/TreasurePanel';
import {isArtifactClue} from '../data/treasure/TreasureCatalog';
import {HeroNameEditor} from '../progression/runtime/HeroNameEditor';
import {OpeningPanel} from '../progression/runtime/OpeningPanel';
import {OPENING_SOURCE,openingWeapon} from '../data/chapters/chapter-01/OpeningJourney';
import {guildRollView,VAULT_ROLL,VAULT_LOOT} from '../treasure/common/GuildClaims';
import {D20RollPanel} from '../dice/runtime/D20RollPanel';
import {showBossDice} from '../combat/runtime/BossRewardPresentation';
import {journalEntries,journalEntry,specialQuestNotices} from '../journey/common/AdventureJournal';
import {BOARD,INN,MIRA,POSTINGS,GUILD,ROLL,bountyDestination,type BountyTravel,contractDestination} from '../journey/common/MercenaryContracts';
import {mercenaryText} from '../journey/locales/MercenaryText';
import {isGuildJob,legendary} from '../data/automation/GuildPostings';
import {HIGHLAND_ERRAND_DIALOGUE,isHighlandErrand} from '../chapters/chapter-02/common/HighlandErrands';
import {isHighlandPatrol,isHighlandPatrolDialogue} from '../chapters/chapter-02/common/HighlandPatrol';
import {SHOP_SERVICES} from '../data/trading/Shops';
import {tradingText} from '../trading/locales/TradingText';
import {viewportMetrics,retainViewportMetrics} from '../platform/ViewportMetrics';
import {skillWeaponRequirement} from '../combat/common/SkillWeapons';
import {updateJourneyCooldowns} from '../journey/runtime/JourneyPanel';
import {journeyText} from '../journey/locales';
import {BUILD_INFO} from './BuildInfo';
import {worldText} from '../world/locales';
import {PLAYER_RADIUS} from '../data/world/Travel';
import {CAMPAIGN_EVENTS} from '../data/campaign/CampaignEvents';
import {campaignPrerequisiteTargets} from '../campaign/common/CampaignNavigation';
import {PreparationResources} from './PreparationResources';
import {currentLocale,LOCALE_PREFERENCE,setLocale} from '../shared/i18n/Localization';
import {_decorator,Component,Node,Camera,Vec3,Vec4,Quat,Color,DirectionalLight,PhysicsSystem,CapsuleCharacterController,input,Input,EventKeyboard,KeyCode,EventMouse,EventTouch,UITransform,Layers,view,AudioSource,AudioClip,director,Director,tween,Tween,sys,SpriteFrame,Texture2D,Rect,Size,JsonAsset,dynamicAtlasManager} from 'cc';
import {DEV} from 'cc/env';
import {gameResources as resources,usesAssetBundles} from '../shared/assets/GameResources';
import {htmlPreviewOption} from '../platform/html/HtmlPreview';
import type {AreaDef,GameEvent,InputFrame,InteractionDef,ExitDef,Point,WorldQuery} from '../core/Contracts';
import {UNDERGROUND_ACCESS} from '../data/world/UndergroundAccess';
import {GameSession,type GroundLoot} from '../core/GameSession';
import {MELEE_INPUT_BUFFER} from '../combat/common/MeleeCombo';
import {Automation,type AutomationPause,type NavigationTarget} from '../automation/common/Automation';
import {AutomationTimeBank} from '../automation/common/AutomationTimeBank';
import {automationAdText} from '../automation/locales/AutomationAdText';
import {renderAutomationUnlock,type AutomationUnlockView} from '../automation/runtime/AutomationUnlockPanel';
import {automationAdsEnabled} from '../platform/RuntimePlatform';
import {BOUNTY_LEVEL,BOUNTY_LIMIT,bountyReady,bountyRoll} from '../automation/common/Bounty';
import {automationText as autoText} from '../automation/locales';
import {journeyGuidance,resetJourneyGuidance,navigationGuidance,type JourneyGuidance} from '../journey/common/JourneyGuide';
import {directionArrow} from '../navigation/common/DirectionArrow';
import {TaskPresence} from '../journey/runtime/TaskPresence';
import {JOURNEY_TASKS,chapterForArea,playableArea} from '../data/journey/ChapterJourney';
import {SceneInteraction,type SceneInteractionTarget} from '../world/runtime/SceneInteraction';
import {EquipmentArt} from '../equipment/runtime/EquipmentArt';
import {GroundLootPresentation} from '../equipment/runtime/GroundLootPresentation';
import {SUPPLIES,isSupplyId} from '../data/equipment/Supplies';
import {CombatImpactFeedback} from '../combat/runtime/CombatImpactFeedback';
import {enemyProfile} from '../combat/common/EnemyCombat';
import type {BossAppearance} from '../data/combat/EnemyCombat';
import {eventFeedbackRole,qualityFeedbackRole,type FeedbackRole} from '../shared/ui/FeedbackPalette';
import {SaveStore,type SaveCommand} from '../persistence/common/SaveStore';
import {replacementText,showJourneySaves,type SavePanelState} from '../journey/runtime/JourneySavePanel';
import {startMenuText} from '../journey/locales/StartMenuText';
import {achievementProgress,completedAchievements} from '../achievements/common/AchievementProgress';
import type {AchievementId} from '../data/achievements/AchievementCatalog';
import {achievementText} from '../achievements/locales/AchievementText';
import {AutoSavePolicy} from '../persistence/common/AutoSavePolicy';
import {discardCombatSkillPreview} from '../progression/runtime/CombatPanel';
import {SkillEffectDebug} from '../debug/runtime/SkillEffectDebug';
import {BUILD_PROFILE} from '../shared/BuildProfile';
import {TrainingRange,TRAINING_AREA,TRAINING_DISTANCES,TRAINING_MONSTER_COUNTS,type TargetFormation} from '../debug/common/TrainingRange';
import {buildTrainingFloor,renderTrainingMaps,renderTrainingRange,trainingStatsLines} from '../debug/runtime/TrainingRangeView';
import {trainingText} from '../debug/locales';
import {TouchOwnership} from '../shared/input/TouchOwnership';
import {getArea,AREAS} from '../data/world/WorldData';
import {EQUIPMENT,equipmentStackLimit,type EquipmentSlot} from '../data/equipment/Equipment';
import {highlightedEquipment} from '../equipment/common/LootFeedback';
import {dismissEquipmentPropertyCard} from '../equipment/runtime/EquipmentPropertyCard';
import {inspectEquipmentInBag,recordEquipmentChange,recordEquipmentPreparing,beginEquipmentVisit,isBackpackPage,selectEquipmentCategory,selectEquipmentSocket} from '../equipment/runtime/EquipmentPanels';
import {hasPreparationPreview,discardPreparationPreview,beginAllocation,browseAllocationFamily,resetAllocationPreview,chooseProfession,professionPreview,professionBusy} from '../progression/runtime/PreparationPanels';
import {preparationText as pt} from '../progression/locales';
import {weaponCombatFamily,type CombatFamily} from '../progression/common/CombatLoadouts';
import {equipmentText,equipmentChangeReason} from '../equipment/locales';
import {materialName,type DismantlingMode} from '../crafting/common/CultivationRewards';
import {itemForgingView} from '../crafting/common/EquipmentForging';
import {gemText} from '../gems/locales';
import {WELCOME} from '../data/treasure/WelcomeChests';
import {giftCommand} from '../dice/runtime/WelcomeDrawPanel';
import {welcomeText} from '../shared/i18n/WelcomeDrawText';
import {createRedemptionViewState,renderRedemptionMenu,handleRedemptionAction,suspendRedemptionInput,isRedemptionInputFocused,redemptionSavedFeedback} from '../redemption/runtime/RedemptionPanel';
import {redemptionText} from '../redemption/locales';
import {commitSpirit} from '../pets/runtime/SpiritActions';
import {isPetMenu,petCommitRequest,petActionReturnMenu} from '../pets/runtime/PetPanel';
import {petUiText} from '../pets/locales/PetUiText';
import type {GemStat} from '../data/gems/Gems';
import {SceneBuilder} from '../world/runtime/SceneBuilder';
import {MapResources} from '../world/runtime/MapResources';
import {Actors} from '../actors/runtime/Actors';
import {FlatActors} from '../actors/runtime/FlatActors';
import type {NpcConversation} from '../actors/runtime/NpcMotion';
import {PetCompanion} from '../pets/runtime/PetCompanion';
import {Player3DActors} from '../actors/runtime/Player3DActors';
import {FlatWorldPresentation} from '../world/runtime/FlatWorldPresentation';
import {WALKING_VIEW_LAYER} from '../world/runtime/FlatWorldLayers';
import {StonebridgeBlock,inStonebridge,type TownSection} from '../world/runtime/StonebridgeBlock';
import {crossedDoor} from '../world/runtime/DoorThreshold';
import {PortalHud} from '../portals/runtime/PortalHud';
import {PortalPresentation} from '../portals/runtime/PortalPresentation';
import {Effects,type AttackRangePreview} from '../combat/runtime/Effects';
import type {SkillPreview} from '../combat/runtime/NativeSkillVfx';
import {createBossVisuals} from '../chapters/runtime/BossVisualRegistry';
import {PlatformServices} from '../platform/PlatformServices';
import {BackgroundMusic} from '../audio/runtime/BackgroundMusic';
import {CombatAudio} from '../audio/runtime/CombatAudio';
import {Hud} from './Hud';
import {UiSkin} from '../shared/ui/UiSkin';
import {DEFAULT_HAIRSTYLE_ID,HAIRSTYLE_PORTRAITS,headgearHidden,rememberHeadgearHidden,rememberHairstyle} from '../actors/runtime/Hairstyles';
import {renderMenu} from './Menus';
import {CheckpointCompass} from '../navigation/runtime/CheckpointCompass';
import {loadBundleWithDependencies} from '../shared/assets/AssetBundles';
import {DicePanel} from '../dice/runtime/DicePanel';
import {SurfaceMaterials} from '../world/runtime/SurfaceMaterials';
import {navigationText as mapText} from '../navigation/locales';
import {LoadingScreen} from '../loading/runtime/LoadingScreen';
import {startupChapter,StartupChapterPreference} from '../loading/runtime/StartupChapter';
import {showLoginScreen} from '../login/runtime/LoginScreen';
import {adventureJournalRoute} from '../journey/common/AdventureJournalRoutes';
import {LocalCartography} from '../navigation/runtime/LocalCartography';
import {LocalMapCapture} from '../navigation/runtime/LocalMapCapture';
import {prepareNavigationWasm,setComputationWasmEnabled,navigationWasmState} from '../navigation/runtime/NavigationWasm';
import {Navigation} from '../navigation/runtime/Navigation';
import {COMBAT_RULES,COMBAT_SKILLS} from '../data/combat/PureSkills';
import {resourceProfile} from '../combat/common/ClassResource';
import {ATTRIBUTES,allocatedSkillRank,type Attribute} from '../progression/common/Progression';
import {roomCameraFrame,visitCameraFrame} from '../navigation/runtime/RoomCamera';
import {skillFramingPoints,rangedCameraFrame} from '../navigation/runtime/RangedCamera';
import {nearestBoss,bossKind,bossName} from '../combat/common/BossAwareness';
import {BossDirectory} from '../combat/common/BossDirectory';
import {mainStoryBoss} from '../data/chapters/MainStoryBosses';
import {DIFFICULTIES,type Difficulty} from '../data/treasure/BossChests';
import {unlockedDifficulty,victory} from '../treasure/common/BossVault';
import {unopenedVictories} from '../treasure/common/BossClaims';
import {showChallenge} from '../combat/runtime/BossChallengePanel';
import {BossChestsPanel} from '../combat/runtime/BossChestsPanel';
import {BossPanel} from '../combat/runtime/BossPanel';
import {bossText} from '../combat/locales/bosses';
import {EnemyCombatFeedback} from '../combat/runtime/EnemyCombatFeedback';
import {CampaignPresentation} from '../cinematics/runtime/CampaignPresentation';
import type {CampaignBeat} from '../data/cinematics/CampaignScenes';
const {ccclass}=_decorator;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// Keep ordinary exploration comfortable; slow walking retains its own pace.
// Both manual input and automation pass through the session's movement speed.
const MODEL_RUN_SPEED=5.0,MODEL_WALK_SPEED=2.0;
const EXPLORATION_CAMERA_HEIGHT=4.6;
const LAST_QUICK_JOURNEY='sword-fire.last-verification';
@ccclass('ChapterGame')
export class ChapterGame extends Component {
 @_decorator.property(Texture2D) private startupArtwork:Texture2D|null=null;
 session:GameSession;store:SaveStore;platform:PlatformServices;world:SceneBuilder;actors:Actors|FlatActors|Player3DActors;effects:Effects;hud:Hud;dicePanel:DicePanel;camera:Camera;capsule:CapsuleCharacterController;
 private readonly flatMode=usesAssetBundles||htmlPreviewOption('view')==='2d';
 // The painted world uses the native 3D hero by default; sprite comparison is explicit.
 private readonly modelPlayer=this.flatMode&&(usesAssetBundles||htmlPreviewOption('player')!=='2d');
 // The local-only profile lives in memory. Its expanded attribute budget must
 // never enter SaveStore or relax the normal progression validator.
 private readonly skillEffectDebug=new SkillEffectDebug();
 private trainingRange:TrainingRange|undefined;
 private rangeReturn:{session:GameSession;menu:string;saved:string;taskId:string|undefined;warning?:string}|undefined;
 private get skillDebugAvailable(){return !!this.trainingRange;}
 private portalHud:PortalHud|undefined;private flatWorld:FlatWorldPresentation|undefined;private nativePortals:PortalPresentation|undefined;private flatPortrait:SpriteFrame|undefined;private flatHead:SpriteFrame|undefined;
 private hairstyleHeads=new Map<string,SpriteFrame>();
 private hairstyleHeadOwner:Node|undefined;private hairstyleHeadRevision=0;
 private loadingScreen:LoadingScreen;private diceKeys=new Set<number>();private keyLight:DirectionalLight;
 private music:BackgroundMusic|undefined;
 private combatAudio:CombatAudio|undefined;
 private audioFamily:CombatFamily|undefined;
 private campaignView:CampaignPresentation|undefined;
 // Long-lived presenters share callbacks created outside rebuild's async scope.
 // Otherwise their closures can keep previous presenters and whole maps alive.
 private readonly campaignFinished=(id:string)=>{this.session.campaign.finish(id);this.clearInput(false);this.automation.resumeAfter('story');this.save();if((id==='river-home'||id==='early-inn'&&BUILD_PROFILE.name==='release'&&this.session.state.flags['journey:preview-complete'])&&this.automation.mode!=='quest')this.open('journey-finish');};
 private readonly campaignSound=(cue:string)=>this.play(cue==='bells'?'bells':cue==='alarm'?'complete':cue==='command'?'spell':'interact');
 private readonly campaignArmy=(beat:CampaignBeat|undefined,time:number)=>{if(this.actors instanceof FlatActors||this.actors instanceof Player3DActors)this.actors.presentCampaign(beat,time,this.session);};
 private readonly presentationSource=()=>this.actors.playerPresentation();
 private readonly enemyHead=(id:string,out?:Vec3)=>this.actors?.enemyHeadPoint(id,out);
 private readonly enemyHeadOutsideView=(id:string,edgeMargin:number)=>{
  const actors=this.actors;
  return (actors instanceof FlatActors||actors instanceof Player3DActors)&&actors.enemyHeadOutsideView(id,edgeMargin);
 };
 private readonly sceneInteract=(id:string)=>this.click('interact:'+id);
 private keys=new Set<number>();private touches=new TouchOwnership();private heldAttack=false;private mouseAim:number|undefined;private pulse:Partial<InputFrame>={};
 private autoSkillSession?:GameSession;private autoSkillFamily?:string;
 private readonly bosses=new BossDirectory(AREAS);
 private automation=new Automation(this.bosses);
 // Only TapTap release creates the shared clock; HTML/test keep free automation.
 private readonly automationAdsEnabled=automationAdsEnabled;
 private automationTime:AutomationTimeBank|undefined;
 private automationUnlock:AutomationUnlockView|undefined;
 private bossPanel:BossPanel|undefined;
 private bossPanelClock=0;
 private bossDice?:{heldGold?:number;source:string;fromDirectory:boolean;stage:'ready'|'dice'|'result'};
 private bossTravelArea='';
 private automationDismissedTouch=false;
 private petCompanion:PetCompanion|undefined;
 private aiming:string|null=null;private aimTarget:Point|undefined;private compass=new CheckpointCompass(AREAS);private compassText='';private compassTime=0;private encounterTime=.2;private encounterText='';private menu='title';private modalKey='';private loading=false;private failure='';private saved='';private readonly autosave=new AutoSavePolicy();private toastRole:FeedbackRole='text.normal';private toast='';private toastTime=0;private page=0;private merchant='';private visited:Record<string,boolean>={};private cleanup:()=>void;private audio:AudioSource;private sounds=new Map<string,AudioClip>();private lastAimTime=-999;
 private manualSkillAim=false;
 private manualBasicAim=false;
 private aimGesture:{id:number;start:Point;anchor:Point;right:Point;up:Point;scale:number;manual:boolean}|null=null;
 private skillPress:{id:number;control:string;start:Point;elapsed:number;dragged:boolean;inspecting:boolean;usable:boolean}|null=null;
 private combatFocus:{target:Point;skillId:string;rank:number;until:number}|null=null;
 private pendingSkill:{control:string;id:string;target?:Point;until:number}|null=null;
 private manualCameraHeight=EXPLORATION_CAMERA_HEIGHT;private lastCombatSound=-1;
 private readonly innCameraRotation=new Quat();
 private readonly roomCameraRotation=new Quat();private readonly turningCamera=new Quat();
 private readonly previousCameraForward=new Vec3();
 private readonly cameraBoom=Math.hypot(15,19.35,18);
 private roomCameraHeight=EXPLORATION_CAMERA_HEIGHT;
 private followCameraUpY=1;
 private readonly fieldRotation=new Quat();
 private readonly followCameraRotation=new Quat();private readonly followCameraPosition=new Vec3();
 private enemyFeedback:EnemyCombatFeedback|undefined;
 private impact:CombatImpactFeedback|undefined;
 private treasureView:TreasurePresentation|undefined;
 private treasurePanel!:TreasurePanel;
 private d20Panel!:D20RollPanel;
 private opening?:OpeningPanel;
 private nameEditor?:HeroNameEditor;
 private workshopSelection?:{merchant:string;item:string};
 private workshopRoll?:{request:string;score:number;second?:number;batch?:number[][];title?:string;resultMenu:string;label:string};
 private welcomeNotice?:GameSession;
 private guideTime=0;private guideArea='';private trackedTaskId:string|undefined;private sceneInteraction:SceneInteraction|undefined;
 private blockedNavigation:{guide:JourneyGuidance;returnMenu:string}|undefined;
 private groundLootView:GroundLootPresentation|undefined;
 private readonly mapResources=new MapResources();
 private preparationResources:PreparationResources;private preparingPage=false;private pagePreparationRevision=0;
 private bountyCount=0;
 private dailyHud?:ReturnType<GameSession['huntingExperience']>;private dailyHudSession?:GameSession;private dailyHudAge=0;
 private taskPresence:TaskPresence|undefined;
 private authPromptVisible=false;
 private bootPrepared=false;private startupFailure=false;private destroyed=false;private bootPromise:Promise<void>|undefined;private accessPromise:Promise<void>|undefined;
 private background=false;private resetFrameTime=false;private hasJourney=false;private returnToMainMenu=false;private restartError='';
 private savePanel:SavePanelState={};
 private pendingPreparationAction:string|undefined;
 private redemptionView=createRedemptionViewState();
 private redemptionSession:GameSession|undefined;
 private query:WorldQuery={move:(p,d,r)=>this.moveCharacter(p,d,r),visible:(a,b)=>this.world?this.world.visible(a,b):true,height:p=>this.world?.height(p)??0,path:(a,b)=>this.world?.path(a,b)??[],recoverPosition:(p,r,area)=>!area||this.world?.area.id===area?this.world?.recoverPosition(p,r):undefined,inView:p=>this.reinforcementInView(p)};
 private movementCapsuleNeedsSync=true;
 private readonly movementCapsuleCenter=new Vec3();
 private readonly movementCapsuleDelta=new Vec3();
 private reinforcementInView(point:Point){
  if(!this.camera||!this.world)return false;
  const size=viewportMetrics.windowSize,y=this.world.height(point);
  // Check feet and head with a margin for names, the minimap and touch controls.
  for(const height of [.1,2.2]){const p=this.camera.worldToScreen(new Vec3(point.x,y+height,point.z));if(p.z<0||p.z>1||p.x<size.width*.06||p.x>size.width*.94||p.y<size.height*.14||p.y>size.height*.86)return false;}
  return true;
 }
 private moveCharacter(p:Point,d:Point,r:number):Point {
  if(!this.world||d.x===0&&d.z===0)return p;const target=this.world.move(p,d,r),controller=this.capsule;
  if(p!==this.session?.state.player||!controller?.isValid)return target;
  // Rules substep the footprint first; Bullet then resolves the actual capsule
  // against the scene's solid geometry and terrain before rules accept position.
  // SceneBuilder.move already synchronizes edits to static collision. A new
  // capsule still needs its filter applied, and shared town sections can rebase.
  if(this.movementCapsuleNeedsSync||!this.flatMode||this.townBlock){
   PhysicsSystem.instance.syncSceneToPhysics();
   this.movementCapsuleNeedsSync=false;
  }
  const ground=this.world.height(p),dx=target.x-p.x,dz=target.z-p.z;
  const rise=dx!==0||dz!==0?this.world.height(target)-ground:0;
  controller.centerWorldPosition=this.movementCapsuleCenter.set(p.x,ground+.93,p.z);
  controller.move(this.movementCapsuleDelta.set(dx,rise-.02,dz));
  const actual=controller.node.position;
  return this.world.navigation.contactPosition({x:actual.x,z:actual.z},r);
 }
 private previousPhysicsAutoSimulation:boolean|undefined;
 private equipmentPreparing=false;
 private viewportCleanup:(()=>void)|undefined;
 private readonly startupPreference=new StartupChapterPreference();
 private startupStarted=0;
 private traceStartup(stage:string){if(this.startupStarted)console.info('[Startup]',stage,Date.now()-this.startupStarted,'ms');}
 async start(){
  this.startupStarted=Date.now();this.traceStartup('app-start');
  this.viewportCleanup=retainViewportMetrics();
  // Pack original pixels at 1:1; this changes empty atlas capacity, not art size.
  if(dynamicAtlasManager.atlasCount===0)dynamicAtlasManager.textureSize=1280;
  const scene=director.getScene()!;
  this.hud=new Hud(scene,{click:a=>this.click(a),touch:(a,p,e)=>this.touch(a,p,e),navigate:target=>this.startNavigation(target),previewTravel:id=>this.previewWaypoint(id)});
  this.preparationResources=new PreparationResources(this.node);
  this.schedule(()=>{
   if(this.destroyed)return;
   this.mapResources.expirePrediction();
   if(!this.menu&&!this.preparingPage)this.preparationResources.trim();
  },5);
  this.loadingScreen=new LoadingScreen(this.hud,this.startupArtwork);this.dicePanel=new DicePanel(this.hud);this.treasurePanel=new TreasurePanel(this.hud);this.d20Panel=new D20RollPanel(this.hud);
  this.platform=new PlatformServices(()=>{if(!this.platform?.auth.ready||this.updatePromptVisible){this.clearInput(true,'auth');this.campaignView?.suspend();}this.modalKey='';this.renderModal();if(this.platform?.updates.status==='failed')this.say(this.platform.updates.message,8);});
  try{setLocale(this.platform.getItem(LOCALE_PREFERENCE));}catch{/* Story language defaults to Chinese if storage is unavailable. */}
  try{this.hud.reducedMotion=this.platform.getItem('sword-fire-ui-reduced-motion')==='1';}catch{/* Cosmetic preferences cannot prevent boot. */}
  try{this.hud.skillAimMode=this.platform.getItem('sword-fire-skill-aim-mode')==='manual'?'manual':'auto';}catch{/* Use automatic aiming if the preference cannot be read. */}
  this.music=new BackgroundMusic(this.node,this.platform,()=>{this.modalKey='';this.renderModal();});
  this.cleanup=this.platform.lifecycle(()=>this.enterBackground(),()=>this.returnToForeground());
  this.memoryCleanup=this.platform.memoryPressure(warning=>{
   if(this.destroyed)return;
   const device=director.root?.device,record={version:BUILD_INFO.version,area:this.session?.state.area??null,time:Date.now(),level:warning?.level??null,gfxBytes:device?{...device.memoryStatus}:null};
   console.warn('[MemoryPressure]',JSON.stringify(record));
   this.mapResources.trimNeighbors();this.loadingScreen.trimArtwork();
   // Mounted frames have independent leases. Do not invalidate a page handoff in progress.
   this.pendingPressure=this.preparingPage;
   if(!this.pendingPressure)this.preparationResources.trim(true);
   Navigation.resetSearchBackend();
   try{this.platform.setItem('sword-fire-last-memory-warning',JSON.stringify(record));}catch{/* Diagnostics cannot interrupt the journey. */}
   this.save();
  });
  this.renderModal();await this.ensureAccess();
 }
 private enterBackground(){
  if(this.background)return;this.background=true;
  this.automationTime?.flush();
  this.nameEditor?.suspend();this.opening?.suspendName();
  if(this.hud)suspendRedemptionInput(this.hud);
  this.d20Panel?.silence();this.music?.setSuspended(true);this.combatAudio?.setSuspended(true);this.campaignView?.suspend();this.diceKeys.clear();this.clearInput(true,'background');this.hud?.collapseAutomation();this.sceneInteraction?.update(null,true);this.save();
 }
 private returnToForeground(){
  if(!this.background)return;this.background=false;this.resetFrameTime=true;
  const adPlaying=!!this.platform?.rewardedVideo.busy;this.music?.setSuspended(adPlaying);this.combatAudio?.setSuspended(adPlaying);if(this.audioFamily&&!adPlaying)void this.combatAudio?.prepare(this.audioFamily,true);this.diceKeys.clear();this.clearInput();void this.ensureAccess(true);
 }
 private ensureAccess(resume=false):Promise<void>{
  if(this.accessPromise)return this.accessPromise;
  this.accessPromise=(async()=>{
   if(!await this.platform.auth.ensure(resume)||this.destroyed)return;
   if(!this.bootPromise)this.bootPromise=this.bootWorld();
   try{await this.bootPromise;}catch(error){this.showJourneyLoadFailure(error);return;}
   if(!this.destroyed){this.modalKey='';this.renderModal();}
  })().finally(()=>{this.accessPromise=undefined;});return this.accessPromise;
 }
 private showJourneyLoadFailure(error:unknown){
  if(this.destroyed)return;
  console.warn('[Chapter] Journey resource load failed',error);
  this.loadingScreen?.hide();this.loading=false;this.failure='旅途资源载入失败，请检查网络后重试。';
  this.startupFailure=true;this.bootPromise=undefined;this.modalKey='';this.renderModal();
 }
 private async reloadJourney(){
  this.loading=true;
  try{
   this.hud.clearModal();this.loadingScreen.enterArea(AREAS[this.session.state.area]);
   // Draw the loading cover before rebuilding the scene on the main thread.
   await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
   if(this.destroyed)return;
   await this.rebuild();
   if(this.failure)throw new Error(this.failure);
  }catch(error){this.showJourneyLoadFailure(error);}
 }
 private memoryCleanup:()=>void=()=>{};
 private async bootWorld(){
  this.traceStartup('access-ready');
  this.startupFailure=false;this.failure='';
  if(!this.bootPrepared){
   const scene=director.getScene()!;PhysicsSystem.instance.gravity=new Vec3(0,-9.81,0);PhysicsSystem.instance.fixedTimeStep=1/60;
   // Flat scenes use static scenery queries and explicit capsule moves, without dynamic rigid bodies.
   if(this.flatMode){this.previousPhysicsAutoSimulation??=PhysicsSystem.instance.autoSimulation;PhysicsSystem.instance.autoSimulation=false;}
   this.store=new SaveStore(this.platform);const loaded=this.store.load(this.query);
   // Choose the first screen once, before the loading cover comes down.
   // A damaged slot must stay on the recovery path, even if its mirror loads.
   this.hasJourney=!!loaded.session;this.menu='title';
   this.session=loaded.session??new GameSession(Date.now()%2147483646,this.query);if(!loaded.session)this.session.enter(getArea('S01-T1'));if(loaded.warning){this.toast=loaded.warning;this.toastTime=20;this.saved='尚未保存';}
   if(loaded.session)this.syncAchievements(true);
   if(!this.store.recoveryRequired)this.selectStartScreen();
   const cam=new Node('WorldCamera');scene.addChild(cam);this.camera=cam.addComponent(Camera);this.camera.projection=Camera.ProjectionType.ORTHO;this.camera.orthoHeight=4.1;this.camera.near=.1;this.camera.far=160;this.camera.clearColor=new Color(24,23,21);this.camera.visibility=Layers.Enum.DEFAULT|WALKING_VIEW_LAYER|FlatWorldPresentation.terrainLayer;
   cam.lookAt(new Vec3(0,-27,-22));this.fieldRotation.set(cam.rotation);
   // Face the inn squarely so screen-down follows the centre aisle to the street.
   cam.lookAt(new Vec3(0,-11.8,-18));this.innCameraRotation.set(cam.rotation);
   cam.lookAt(new Vec3(-8,-16,-18));this.roomCameraRotation.set(cam.rotation);
   cam.lookAt(new Vec3(-15,-19.35,-18));this.followCameraRotation.set(cam.rotation);this.followCameraUpY=cam.up.y;
   const sun=new Node('Daylight');scene.addChild(sun);sun.setRotationFromEuler(-55,-35,0);const light=sun.addComponent(DirectionalLight);this.keyLight=light;light.color=new Color(255,240,215);light.illuminance=50000;light.shadowEnabled=true;light.shadowDistance=sys.isMobile?28:45;light.shadowNormalBias=.015;light.shadowPcf=sys.isMobile?1:2;if(sys.isMobile)light.csmLevel=1;
   const globals=scene.globals;globals.ambient.skyColor=new Vec4(.75,.79,.84,1);globals.ambient.skyIllum=25000;globals.ambient.groundAlbedo=new Vec4(.43,.43,.42,1);globals.shadows.enabled=false;globals.shadows.type=1;globals.shadows.shadowMapSize=sys.isMobile?1024:2048;globals.skybox.enabled=false;globals.fog.enabled=false;
   if(this.flatMode&&!this.modelPlayer)this.hud.setFlatPortrait(null);this.loadingScreen.show(.04);this.audio=this.node.addComponent(AudioSource);this.combatAudio=new CombatAudio(this.node,this.platform);this.audioFamily=weaponCombatFamily(this.session.state.equipment.weapon,this.session.state.combat);void this.combatAudio.prepare(this.audioFamily);
   for(const id of ['step','hit','spell','interact','complete','bells'])resources.load(`audio/${id}`,AudioClip,(err,clip)=>{if(!err)this.sounds.set(id,clip);});
   input.on(Input.EventType.KEY_DOWN,this.keyDown,this);input.on(Input.EventType.KEY_UP,this.keyUp,this);input.on(Input.EventType.MOUSE_MOVE,this.mouseMove,this);input.on(Input.EventType.MOUSE_DOWN,this.mouseDown,this);input.on(Input.EventType.MOUSE_UP,this.mouseUp,this);input.on(Input.EventType.MOUSE_WHEEL,this.mouseWheel,this);
   for(const type of [Input.EventType.TOUCH_START,Input.EventType.TOUCH_MOVE,Input.EventType.TOUCH_END,Input.EventType.TOUCH_CANCEL] as const)input.on(type,this.movementTouch,this);
   if(DEV)(globalThis as any).__chapter={app:this,areas:AREAS,get state(){return (this as any).app.session.state;},wasm:{setEnabled:setComputationWasmEnabled,inspect:navigationWasmState},inspect:()=>({area:this.session.state.area,actors:this.actors?.inspect(),ready:!!this.actors&&!this.loading&&!this.failure,menu:this.menu,objective:this.session.objective(),errors:this.failure})};
   this.bootPrepared=true;
  }
  this.loading=true;this.loadingScreen.show(.04);
  if(this.hasJourney&&!this.store.recoveryRequired)this.loadingScreen.startJourney(startupChapter(this.session.state));
  else this.loadingScreen.startJourney(1);
  await loadBundleWithDependencies('resources');if(this.destroyed)return;this.traceStartup('base-bundle-ready');this.loadingScreen.show(.16);
  // Hero imports can overlap construction of the painted map. Retain a failed
  // import until the character build consumes it, even if the map finishes later.
  const heroReady=this.modelPlayer?Actors.preload('raphael',this.session.state.equipment.weapon):undefined;
  if(heroReady)void heroReady.catch(()=>{});
  const startup=[
   this.flatMode?Promise.resolve():SurfaceMaterials.load(),SceneBuilder.preload(this.flatMode),Effects.preload(),
  ];
  let ready=0;await Promise.all(startup.map(task=>task.then(()=>{if(!this.startupFailure&&!this.destroyed)this.loadingScreen.show(.16+(++ready)*.44/startup.length);})));
  this.traceStartup('scene-assets-ready');
  if(this.destroyed)return;
  await this.rebuild(false,heroReady);
  if(!this.mainMenuActive){
   if(this.failure)throw new Error(this.failure);
   this.music?.start();
  }
  this.renderModal();
  this.scheduleOnce(()=>{if(!this.destroyed)void prepareNavigationWasm();},.1);
  if(this.menu==='title'&&this.session.state.opening.step==='complete')this.warmCharacterSheet();
  this.traceStartup('interactive');this.startupStarted=0;
  console.log('[Chapter] Cocos first chapter initialized',this.session.state.area);
 }
 private walkingDoor?:ExitDef;
 private townBlock?:StonebridgeBlock;
 private npcInteraction?:InteractionDef;
 private async rebuild(fastTravel=false,heroReady?:Promise<void>){
  // Cover the outgoing world before any teardown or asynchronous field preparation.
  const practice=this.trainingRange;
  let area=practice?.map??getArea(this.session.state.area);
  this.loadingScreen.enterArea(area);
  this.walkingDoor=undefined;this.townBlock?.destroy(this.world);this.townBlock=undefined;
  this.npcInteraction=undefined;
  const firstPageReady=this.menu==='opening'?this.opening?.prepare(this.session.state.opening):
   this.menu==='title'?this.preparationResources.title():undefined;
  this.pagePreparationRevision++;this.preparingPage=false;this.loadingScreen?.uncoverPage();
  this.hud.areaSurvey?.destroy();this.hud.areaSurvey=null;
  this.session.setMovementSpeed(!this.flatMode||this.modelPlayer?MODEL_RUN_SPEED:3.6);
  this.combatFocus=null;
  const retainedPlayer=this.modelPlayer&&this.actors instanceof Player3DActors?this.actors.takePlayer():undefined;
  this.loading=true;this.combatAudio?.clear();this.clearInput(false);this.campaignView?.destroy();this.campaignView=undefined;this.impact?.destroy();this.impact=undefined;this.sceneInteraction?.destroy();this.sceneInteraction=undefined;this.treasureView?.destroy();this.treasureView=undefined;this.groundLootView?.destroy();this.groundLootView=undefined;this.taskPresence?.destroy();this.taskPresence=undefined;this.portalHud?.destroy();this.portalHud=undefined;this.enemyFeedback?.destroy();this.enemyFeedback=undefined;this.actors?.destroy();this.effects?.destroy();this.flatWorld?.destroy();this.flatWorld=undefined;this.nativePortals?.destroy();this.nativePortals=undefined;this.flatPortrait?.destroy();this.flatPortrait=undefined;this.petCompanion?.destroy();this.petCompanion=undefined;this.world?.destroy();
  const entry={x:this.session.state.player.x,z:this.session.state.player.z};
  const district=!practice&&riverDistrict(area.id);
  const visit=!practice&&visitFor(area.id);
  if(district||visit)this.mapResources.select(area,id=>AREAS[id]);
  const field=visit?await prepareVisit(area,visit.style,this.mapResources):district?await prepareRiverField(area,district.key,this.mapResources):undefined;
  if(this.destroyed)return;
  if(field)area=field.area;
  const mountWorld=(definition:AreaDef)=>{
   this.loadingScreen.enterArea(definition);
   this.loadingScreen.show(.64);
   if(!field)this.mapResources.select(practice?{...definition,exits:[]}:definition,id=>AREAS[id]);
   this.world=new SceneBuilder(director.getScene()!,definition,this.flatMode,this.mapResources,field?()=>0:undefined);
   if(field){
    field.draw(this.world);
    this.world.updateHouseWalker(entry.x,entry.z,this.camera,0);
   }
   this.world.syncLiftBridge(this.session.state.flags,this.session.state.time);
  };
  mountWorld(area);
  if(practice){
   if(!practice.placeOnMap((from,to)=>this.world.navigation.visible(from,to,.58)&&this.world.visible(from,to))){
    practice.mapNotice=trainingText('mapNoSite',{map:area.name});
    this.world.destroy();practice.selectMap(TRAINING_AREA.id);area=practice.map;mountWorld(area);
    practice.placeOnMap(()=>true);
   }
   practice.reset();if(practice.gridMap)buildTrainingFloor(this.world);
  }else{
   LocalCartography.setLayout(area.id,this.world.layoutObstacles,this.world.roadNetwork);
   this.session.enter(this.world.area,entry,fastTravel);
  }
  this.automation.refreshArea();resetJourneyGuidance(this.session);this.guideArea='';this.encounterTime=.2;this.encounterText='';this.compassText='';
  let presentationFailure='';
  // Capture environment renderers before starting actors, then overlap their
  // independent resource loads instead of waiting for the entire map first.
  let presentationReady:Promise<void>;
  if(this.flatMode&&!practice?.gridMap){this.flatWorld=new FlatWorldPresentation(this.world,this.camera);presentationReady=this.flatWorld.build().catch(error=>{presentationFailure=String(error);console.error('[Chapter] Map presentation load failed',error);});}
  else{this.nativePortals=new PortalPresentation(this.world,this.camera);presentationReady=this.nativePortals.build().catch(error=>{presentationFailure=String(error);console.error('[Chapter] Waystone presentation load failed',error);});}
  presentationReady=Promise.all([presentationReady,field?undefined:this.world.prepareHouseArt(),this.world.presentation.prepare()]).then(()=>undefined).catch(error=>{presentationFailure=String(error);console.error('[Chapter] Building presentation failed',error);});
  this.actors=this.modelPlayer?new Player3DActors(director.getScene()!,this.world,this.camera,retainedPlayer):this.flatMode?new FlatActors(director.getScene()!,this.world,this.camera):new Actors(director.getScene()!,this.world,false,this.camera);
  this.bindWorldControls();this.configureLighting(area.kind);
  let treasureReady:Promise<void>|undefined;
  if(!practice){
   const treasure=this.treasureView=new TreasurePresentation(this.world,this.camera);
   treasureReady=treasure.build().catch(error=>{presentationFailure=String(error);console.error('[Treasure] Presentation load failed',error);});
  }
  let portraitReady:Promise<void>|undefined;
  const progress=(done:number,total:number)=>{if(!this.destroyed)this.loadingScreen?.show(.68+.30*done/total);};
  try{
   if(this.actors instanceof Player3DActors)await this.actors.build(this.session,progress,heroReady);
   else await this.actors.build(this.session,progress);
   if(this.destroyed)return;
   if(this.actors instanceof FlatActors)await this.prepareFlatPortrait();else portraitReady=this.prepareHairstylePortrait();
   this.failure='';
  }catch(error){this.failure=String(error);console.error('[Chapter] Character presentation load failed',error);}
  await Promise.all([presentationReady,treasureReady]);
  if(!this.destroyed)this.treasureView?.update(this.session);
  this.traceStartup('actors-and-map-ready');const audioFamily=weaponCombatFamily(this.session.state.equipment.weapon,this.session.state.combat);this.audioFamily=audioFamily;if(this.destroyed)return;this.failure=this.failure||presentationFailure;
  // Enable only once real casters exist, before the loading cover is removed.
  // Cocos 3.8.8 otherwise allocates a clear-only map then replaces its color
  // texture on the first size-dirty frame without destroying the old color.
  director.getScene()!.globals.shadows.enabled=true;
  this.bindCampaign();
  this.loadingScreen?.show(.98);this.positionCamera(1);
  await Promise.all([this.effects.prepareShaders(this.session.state.player,this.session),this.enemyFeedback.prepareTextGlyphs(),this.combatAudio?.prepare(audioFamily,true),portraitReady]);
  if(this.destroyed)return;
  this.traceStartup('combat-ready');
  if(!this.failure&&!this.trainingRange){
   this.hud.areaSurvey=new LocalMapCapture(area,this.flatWorld||field?FlatWorldPresentation.terrainLayer:Layers.Enum.DEFAULT,()=>this.flatWorld?.surveyLandmarks(LocalMapCapture.landmarkLayer));
  }
  const block=inStonebridge(area.id)&&!this.trainingRange&&!this.failure
   ?new StonebridgeBlock(director.getScene()!,this.camera,this.flatMode,this.modelPlayer):undefined;
  if(block){
   this.townBlock=block;
   block.mount({world:this.world,flat:this.flatWorld,portals:this.nativePortals,cast:this.actors instanceof Player3DActors?this.actors.cast:this.actors,treasure:this.treasureView},this.session);
  }
  // Prepare only the actual first page alongside the scene, behind the boot cover.
  if(firstPageReady)await firstPageReady;
  if(this.destroyed)return;
  await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));if(this.destroyed)return;this.world.syncPhysics();this.loadingScreen?.hide();this.loading=false;this.modalKey='';this.positionCamera(1);this.renderModal();if(this.flatMode&&!this.trainingRange&&!this.mainMenuActive&&this.menu!=='opening')this.mapResources.prefetch(id=>AREAS[id]);
  if(block&&area.id!=='S01'){
   // Give the landing area and title a draw before starting the next district.
   this.scheduleOnce(()=>{
    if(this.destroyed||this.townBlock!==block)return;
    void block.loadSection('S01',this.session).catch(error=>console.warn('[Stonebridge] Street preload failed',error));
   },.1);
  }
  const arrival=!this.failure&&this.automation.finishEntranceNavigation(area.id);
  if(arrival){this.refreshGuidance();this.say(autoText('navigation.arrived',{target:arrival.label})+'\n'+arrival.entranceHint,6);}
 }
 private bindWorldControls(){
  if(!this.trainingRange)this.portalHud=new PortalHud(this.hud,this.camera,this.world);
  this.sceneInteraction=new SceneInteraction(this.hud,this.camera,this.sceneInteract);
  this.groundLootView=new GroundLootPresentation(this.world,this.camera,this.hud);
  this.taskPresence=new TaskPresence(this.hud,this.camera,this.world);
  this.impact=new CombatImpactFeedback(this.hud,this.camera,this.world,this.enemyHead);this.impact.reducedMotion=this.hud.reducedMotion;
  this.petCompanion=new PetCompanion(this.world);
  this.effects=new Effects(this.world,this.flatMode?this.camera:undefined,this.modelPlayer,this.camera,createBossVisuals);this.actors.reducedMotion=this.hud.reducedMotion;this.effects.reducedMotion=this.hud.reducedMotion;this.effects.setPlayerPresentationSource(this.presentationSource);this.enemyFeedback=new EnemyCombatFeedback(this.hud,this.camera,this.world,this.enemyHead,this.enemyHeadOutsideView);
  const player=this.session.state.player,proxy=new Node('PlayerController');this.world.root.addChild(proxy);proxy.setPosition(player.x,this.world.height(player),player.z);this.capsule=proxy.addComponent(CapsuleCharacterController);this.capsule.radius=PLAYER_RADIUS;this.capsule.height=1.18;this.capsule.center=new Vec3(0,.91,0);this.capsule.stepOffset=.35;this.capsule.slopeLimit=45;this.capsule.setGroup(8);this.capsule.setMask(6);
  this.movementCapsuleNeedsSync=true;
  this.effects.setBossPaintedPointSource((id,name)=>{
   if(this.actors instanceof FlatActors||this.actors instanceof Player3DActors)return this.actors.enemyPaintedPoint(id,name);
  });
  this.visited={};for(const [id,v]of Object.entries(this.session.state.flags))if(id.startsWith('visited:'))this.visited[id.slice(8)]=v;
 }
 private bindCampaign(){
  const storyCast=this.actors instanceof Player3DActors?this.actors.cast:this.actors instanceof FlatActors?this.actors:undefined;
  this.campaignView=new CampaignPresentation(this.hud,this.camera,this.world,this.session,this.campaignFinished,this.campaignSound,this.campaignArmy,storyCast);
 }
 private async loadTownDoorway(block:StonebridgeBlock,id:string){
  this.loading=true;
  this.clearInput(false);
  this.loadingScreen.enterArea(AREAS[id]);
  try{
   const target=await block.loadSection(id,this.session);
   if(!target||this.destroyed||this.townBlock!==block)return;
   this.enterTownSection(target);
   await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
   if(this.destroyed||this.townBlock!==block)return;
   this.loadingScreen.hide();
   this.loading=false;this.modalKey='';this.renderModal();
  }catch(error){
   if(this.destroyed||this.townBlock!==block)return;
   console.warn('[Stonebridge] Doorway load failed; retrying the destination',id,error);
   await this.reloadJourney();
  }
 }
 private enterTownSection(target:TownSection){
  this.walkingDoor=undefined;
  const block=this.townBlock!,previous=this.world.area.id,id=target.world.area.id;
  const before=block.origin(previous)!,after=block.origin(id)!,p=this.session.state.player;
  this.npcInteraction=undefined;this.combatFocus=null;
  this.campaignView?.destroy();this.impact?.destroy();this.sceneInteraction?.destroy();this.groundLootView?.destroy();this.taskPresence?.destroy();this.portalHud?.destroy();this.enemyFeedback?.destroy();this.effects?.destroy();this.petCompanion?.destroy();
  if(this.capsule){this.capsule.enabled=false;this.capsule.node.destroy();}
  if(this.actors instanceof Player3DActors)this.actors.walkInto(target.world,target.cast as FlatActors);else this.actors=target.cast;
  this.world=target.world;this.flatWorld=target.flat;this.nativePortals=target.portals;this.treasureView=target.treasure;
  // activate() immediately culls the room visible from the street. Rebase
  // the camera first so the doorway frame uses the same space as the room.
  const cp=this.camera.node.position;this.camera.node.setPosition(cp.x+before.x-after.x,cp.y+block.heightOffset(previous,id),cp.z+before.z-after.z);
  block.activate(id,this.session);this.world.syncPhysics();this.configureLighting(this.world.area.kind,false);
  this.session.enter(this.world.area,{x:p.x,z:p.z});this.automation.refreshArea();resetJourneyGuidance(this.session);
  this.guideArea='';this.encounterText='';this.compassText='';
  LocalCartography.setLayout(id,this.world.layoutObstacles,this.world.roadNetwork);
  this.bindWorldControls();this.bindCampaign();
  this.actors.update(this.session,0,true);this.flatWorld?.update(this.camera,this.session);this.treasureView?.update(this.session);
  this.hud.areaSurvey?.destroy();
  this.hud.areaSurvey=new LocalMapCapture(this.world.area,this.flatWorld?FlatWorldPresentation.terrainLayer:Layers.Enum.DEFAULT,()=>this.flatWorld?.surveyLandmarks(LocalMapCapture.landmarkLayer));
  this.hud.refreshMiniMap(this.session,this.camera);
  this.automation.finishEntranceNavigation(id);this.modalKey='';this.renderModal();
 }
 private async travelToArea(id:string,bossKey?:string,routed=false):Promise<boolean>{
  const game=this.session,destination=AREAS[id],travel=this.hud.mapTravel;
  if(routed&&(this.menu||!this.automation.active))return false;
  const backgroundTravel=!!bossKey||routed;
  if((!backgroundTravel&&this.menu!=='map'&&this.menu!=='journal')||travel.busy||this.loading||this.failure||this.trainingRange||!destination)return false;
  const reject=(reason:string)=>{if(backgroundTravel)this.say(reason,6);else{travel.error=reason;this.modalKey='';this.renderModal();}return false;};
  if(this.equipmentPreparing||this.preparingPage||this.campaignView?.active)return reject(mapText('map.submitting'));
  const status=game.fastTravelAvailability(destination,bossKey);
  if(!status.available)return reject(status.reason);
  this.predictArea(id);
  // Preserve task intent and external pauses through the travel transaction.
  this.clearInput(false);this.effects?.clear();this.impact?.clear();
  if(!game.fastTravel(destination,bossKey))return false;
  this.automation.pause('menu');
  this.loading=true;travel.busy=true;travel.error='';this.modalKey='';if(backgroundTravel){this.menu='';this.hud.clearModal();}else this.renderModal();
  this.loadingScreen.enterArea(destination);
  try{
   await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
   await this.rebuild(true);
   if(this.destroyed)return false;
   if(this.failure)throw new Error('Destination presentation unavailable');
   game.completeFastTravel(true);travel.busy=false;this.menu='';this.hud.clearModal();
   // Returning to the inn ends the outbound route only after the load commits.
   if(id===INN&&!backgroundTravel)this.automation.stop();
   this.automation.resumeAfter('menu');this.say(mapText('map.arrived',{name:destination.name}),5);this.save();
   return true;
  }catch(error){
   game.completeFastTravel(false);
   if(this.destroyed)return false;
   console.warn('[Map] Fast travel failed; restoring origin',error);
   this.failure='';
   try{await this.rebuild(true);}catch(recoveryError){console.error('[Map] Origin presentation unavailable',recoveryError);this.loadingScreen.hide();this.loading=false;this.failure='旅途资源载入失败，请返回后重试。';}
   travel.busy=false;travel.error=mapText('map.failure');this.menu=routed?'':bossKey?'bosses':'journal';this.modalKey='';
   if(routed&&!this.failure)this.automation.resumeAfter('menu');
   this.renderModal();if(backgroundTravel)this.say(travel.error,6);
   return false;
  }finally{
   game.completeFastTravel(false);travel.busy=false;
  }
 }
 private async prepareHairstylePortrait(){
  const actors=this.actors instanceof Player3DActors?this.actors.player:this.actors instanceof Actors?this.actors:null;
  const id=actors?.playerHairstyles().find(style=>style.selected)?.id??DEFAULT_HAIRSTYLE_ID,path=HAIRSTYLE_PORTRAITS[id];if(!path)return;
  const revision=++this.hairstyleHeadRevision,owner=new Node('SelectedHairstylePortrait');this.node.addChild(owner);
  try{
   const frame=await UiSkin.frame(path,0,owner);if(this.destroyed||revision!==this.hairstyleHeadRevision){owner.destroy();return;}
   const previous=this.hairstyleHeadOwner;this.hairstyleHeadOwner=owner;this.hairstyleHeads.clear();this.hairstyleHeads.set(id,frame);this.refreshHairstylePortrait();
   if(['inventory','attributes','checks'].includes(this.menu)){this.modalKey='';this.renderModal();}previous?.destroy();
  }catch(error){owner.destroy();console.warn('[HUD] Hairstyle portrait unavailable; keeping the current portrait.',error);}
 }
 private refreshHairstylePortrait(){
  const actors=this.actors instanceof Player3DActors?this.actors.player:this.actors instanceof Actors?this.actors:null;
  const id=actors?.playerHairstyles().find(style=>style.selected)?.id??DEFAULT_HAIRSTYLE_ID,frame=this.hairstyleHeads.get(id);
  if(frame)this.hud.setHeadPortrait(frame);else void this.prepareHairstylePortrait();
 }
 private async prepareFlatPortrait(){
  const portrait=(this.actors as FlatActors).playerPortrait();if(!portrait)return;
  const bounds=portrait.bounds,r=portrait.rect;
  const rect=bounds?new Rect(r.x+bounds[0],r.y+bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]):r;
  this.flatPortrait=new SpriteFrame();this.flatPortrait.reset({texture:portrait.texture,rect,originalSize:new Size(rect.width,rect.height)});this.flatPortrait.packable=false;
  this.hud.setFlatPortrait(this.flatPortrait,await this.playerHeadReference());
 }
 private async playerHeadReference():Promise<SpriteFrame>{
  if(!this.flatHead){const texture=await new Promise<Texture2D>((resolve,reject)=>resources.load('flat2d/hero-head-design-reference/texture',Texture2D,(e,a)=>e?reject(e):resolve(a)));this.flatHead=new SpriteFrame();this.flatHead.reset({texture,rect:new Rect(1250,0,502,502),originalSize:new Size(502,502)});this.flatHead.packable=false;}
  return this.flatHead;
 }
 private clearInput(stopAutomation=true,reason:AutomationPause='manual'){if(stopAutomation)this.walkingDoor=undefined;if(stopAutomation)this.automationTime?.flush();this.impact?.clear();this.effects?.clearAim();if(stopAutomation)this.automation.pause(reason);this.keys.clear();this.touches.clear();this.heldAttack=false;this.aiming=null;this.aimGesture=null;this.skillPress=null;this.pendingSkill=null;this.hud?.hideSkillDescription();this.hud?.clearCombatFeedback();this.manualSkillAim=false;this.manualBasicAim=false;this.mouseAim=undefined;this.lastAimTime=-999;this.pulse={};this.session?.cancelInput();this.hud?.joystick?.setPosition(0,0,0);this.hud?.setAimCancelVisible(false);}
 private takeControl(){this.workshopSelection=undefined;this.hud?.collapseAutomation();if(this.automation.active){this.automation.pause('manual');this.session.cancelInput();}}
 private bountyTravel():BountyTravel {
  const a=this.automation;
  if(a.navigationRow!=='bounty')return 'idle';
  return a.paused?'paused':'running';
 }
 private currentGuidance(){
  if(this.trainingRange)return null;
  const task=JOURNEY_TASKS.find(t=>t.id===this.trackedTaskId);
  if(task&&this.session.journey.taskDone(task)){this.trackedTaskId=this.session.journey.currentTask(task.chapter)?.id;if(this.automation.mode==='manual'&&(this.automation.destination?.taskId===task.id||this.automation.pausedDestination?.taskId===task.id))this.automation.stop();}
  const target=this.automation.destination??this.automation.pausedDestination;
  if(target&&!target.journey)return navigationGuidance(this.session,AREAS,this.query,target);
  const order=this.session.state.bounty;
  const map=!target&&this.automation.mode==='manual'&&this.session.mercenaries.mapTarget();
  if(map)return navigationGuidance(this.session,AREAS,this.query,map);
  const signedOrder=order&&(isGuildJob(order.kind)&&!task||bountyReady(order)&&this.session.state.area===INN);
  if(!target&&(this.automation.mode==='bounty'||this.automation.mode==='manual'&&signedOrder))
   return navigationGuidance(this.session,AREAS,this.query,bountyDestination(this.session.state));
  if(!target&&this.automation.mode==='manual'&&this.session.state.area===INN){
   const job=this.session.mercenaries.entries().find(c=>c.ready);
   const mira=job&&contractDestination(this.session.state,job);
   if(mira)return navigationGuidance(this.session,AREAS,this.query,{...mira,sideQuest:true});
  }
  return this.taskGuidance();
 }
 private taskGuidance(){
  return journeyGuidance(this.session,AREAS,this.query,this.trackedTaskId,undefined,undefined,{automatic:this.automation.mode==='quest'});
 }
 private refreshGuidance(){
  const guide=this.currentGuidance();
  // Keep the selected world marker. The inactive task only needs its name
  // and progress, so don't search a second walking path for its caption.
  const tracker=guide?.destination.bountyRoute?journeyGuidance(this.session,AREAS,undefined,this.trackedTaskId):guide;
  this.hud.setGuidance(guide,tracker);
 }
 private startJourneyNavigation(id?:string){
  if(id){const task=JOURNEY_TASKS.find(t=>t.id===id);if(!task||this.session.journey.currentTask(task.chapter)?.id!==id){this.say('请先完成当前阶段，已完成的任务无需再次寻路。');return;}this.trackedTaskId=id;this.session.journey.select('task');}
  const guide=this.taskGuidance();if(!guide)return;
  if(guide.blocked){this.showNavigationBlockage(guide);return;}
  if(guide.destination.taskId)this.trackedTaskId=guide.destination.taskId;
  this.hud.setGuidance(guide);this.guideTime=0;
  if(guide.destination.stageId){this.trackedTaskId=undefined;this.automation.stop();this.click('auto:quest');return;}
  this.startNavigation(guide.destination);
 }
 private showNavigationBlockage(guide:JourneyGuidance){
  this.blockedNavigation={guide,returnMenu:this.menu==='navigation-blocked'?this.blockedNavigation?.returnMenu??'':this.menu};
  this.open('navigation-blocked');
 }
 private async startNavigation(target:NavigationTarget,selection?:{merchant:string;item:string}):Promise<void>{
  if(this.trainingRange)return;
  if(this.loading||this.hud.mapTravel.busy||this.failure||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active||this.campaignView?.active)return;
  const object=target.objectId&&AREAS[target.area]?.objects.find(candidate=>candidate.id===target.objectId);
  if(object&&isArtifactClue(object))return;
  if(target.bossKey){
   let fresh=this.bosses.navigation(this.session,target.bossKey,this.session.state.area===target.area?this.query:undefined);if(!fresh){this.say(bossText('blocked'));return;}
   if(fresh.area!==this.session.state.area){
    if(!(await this.travelToArea(fresh.area,target.bossKey))||this.destroyed)return;
    fresh=this.bosses.navigation(this.session,target.bossKey,this.query);if(!fresh){this.say(bossText('blocked'));return;}
   }
   target={...fresh,bossDifficulty:target.bossDifficulty};
  }
  this.workshopSelection=selection;this.session.endMerchantVisit();
  this.bossTravelArea=this.session.state.area;
  this.clearInput();this.menu='';this.modalKey='';this.hud.clearModal();this.automation.navigate(target,!target.bountyRoute&&this.automation.mode==='quest'&&(!!target.sideQuest||!!target.stageId));this.guideTime=1;this.refreshGuidance();this.say(target.bossLife!==undefined?bossText('engaging',{target:target.label}):journeyText('navigation.takeControl'));
  if(this.background)this.automation.pause('background');else if(!this.platform.auth.ready)this.automation.pause('auth');
 }
 private say(text:string,time=4,role:FeedbackRole='text.normal'){this.toast=text;this.toastTime=time;this.toastRole=role;}
 private committedAchievements:AchievementId[]=[];
 private readonly achievementNotices:AchievementId[]=[];
 private syncAchievements(startup=false):void {
  if(this.swapping||this.trainingRange||verification(this.session.state))return;
  const progress=startup?achievementProgress(this.session.state):this.session.state.achievements;
  const unlocked=completedAchievements(progress);
  if(!startup)this.achievementNotices.push(...unlocked.filter(id=>!this.committedAchievements.includes(id)));
  this.committedAchievements=unlocked;
  this.platform.achievements.queue(unlocked);
 }
 private goHighlandErrand(){
  const view=this.session.highlandErrands.view();if(!view||view.done)return;
  const {area,id}=view.target,object=AREAS[area]?.objects.find(object=>object.id===id);
  if(object&&this.session.interactionVisible(object))void this.startNavigation({area,point:object,label:object.label,objectId:id});
 }
 private goHighlandPatrol(forge=false){
  const patrol=this.session.highlandErrands.patrol;
  if(forge){const view=patrol.forgeView();if(view&&!view.done)void this.startNavigation({area:view.area,point:view.object,label:view.object.label,objectId:view.object.id});return;}
  const target=patrol.target();if(target)void this.startNavigation(target);
 }
 private play(id:string){const clip=this.sounds.get(id);if(clip)this.audio.playOneShot(clip,.35);}
 private updateAudio(dt:number):void{
  const s=this.session?.state,allowed=!!this.platform?.auth.ready&&!!s&&!this.updatePromptVisible&&!this.failure;
  const quiet=!!this.menu||this.loading||!!this.hud?.portrait||!!s?.dialogue||!!s?.dice.active||!!this.campaignView?.active||s?.status==='dead';
  if(s&&allowed){
   const family=weaponCombatFamily(s.equipment.weapon,s.combat);
   if(family!==this.audioFamily){this.audioFamily=family;void this.combatAudio?.prepare(family);}
  }
  this.combatAudio?.update(dt,allowed&&!quiet);
  this.music?.update(dt,allowed,quiet);
 }
 private quickPanel?:QuickPanel;
 private quickReturn?:{session:GameSession;store:SaveStore;has:boolean;saved:string;title:boolean;task?:string;auto:boolean};
 private swapping=false;
 private quickStore(){return new SaveStore(testStorage('quick'),undefined,true);}
 private selectStartScreen(){
  // The title previews the same scene, character and store that Begin will use.
  const last=this.readLastQuick();
  if(last){
   this.quickReturn=this.captureJourney();
   this.session=last.session;this.store=last.store;this.hasJourney=true;
  }
  if(this.session.state.opening.step!=='complete')this.startOpening();
 }
 private readLastQuick(hasNormal=this.hasJourney){
  if(!QUICK_TEST)return;
  try{
   const id=testStorage('quick').getItem(LAST_QUICK_JOURNEY);
   if(!id&&hasNormal)return;
   const store=this.quickStore(),{session}=store.load(this.query);
   if(session&&!store.recoveryRequired&&(!id||chartId(session.state)===id))return {store,session};
  }catch(error){console.warn('[Quick] Cannot read last verification',error);}
 }
 private rememberJourney(id:string){
  if(!QUICK_TEST)return;
  this.modalKey='';
  try{
   const storage=testStorage('quick');
   if(id)storage.setItem(LAST_QUICK_JOURNEY,id);
   else storage.removeItem(LAST_QUICK_JOURNEY);
  }catch(error){
   console.warn('[Quick] Cannot remember selected journey',error);
   this.say('无法记住本次选择，下次可从快速验证手动继续。',6);
  }
 }
 private openQuick(notice=''){
  if(!QUICK_TEST||this.trainingRange||this.failure||this.swapping||!['title','settings','pause'].includes(this.menu))return;
  try{
   const store=this.quickStore(),from=this.menu;
   // On the title, copying a journey must still copy the normal slot.
   const normal=this.mainMenuActive?this.quickReturn:undefined;
   const panel=this.quickPanel=new QuickPanel(normal?.session??this.session,from,normal?.has??this.hasJourney,store.catalog(),store.location());
   panel.notice=notice;
   panel.returnTitle=!!this.quickReturn&&!this.quickReturn.has;
   if(from==='title')this.returnToMainMenu=true;this.clearInput(true,'menu');this.menu='quick';this.modalKey='';this.renderModal();
  }catch(error){
   console.warn('[Quick] storage unavailable',error);this.say('无法读取验证存档，原旅程未改动。');
   this.modalKey='';this.renderModal();
  }
 }
 private switchBlocked(){
  const game=this.session,s=game.state;
  if(this.swapping||this.trainingRange||this.hud.mapTravel.busy||this.campaignView?.active||this.loading||this.failure||this.workshopRoll)return '请先结束当前操作';
  if(s.dialogue||s.dice.active||game.bossLoot.waitingDice.length||game.treasure.chestView())return '请先完成对话、调查或奖励结算';
  if(!game.canApproachInteraction())return '请先脱离战斗并回到安全地点';
  return '';
 }
 private quickAction(key:string){
  const panel=this.quickPanel;if(!QUICK_TEST||!panel||this.swapping||this.trainingRange)return;
  try{
   const command=panel.handle(key);
   if(command==='close'){
    this.quickPanel=undefined;this.menu=panel.from;if(this.menu==='title')this.returnToMainMenu=false;
    if(this.menu==='opening'&&!this.opening)this.startOpening();
    this.modalKey='';this.renderModal();return;
   }
   if(command==='gallery'){panel.picker='';this.menu='equipment-catalog';}
   else if(command==='return'){if(panel.returnTitle){this.quickPanel=undefined;this.open('title');}else void this.leaveQuick();return;}
   else if(['apply','clear','materials','supplies','refill','lucky-ring'].includes(command)){
    if(!panel.active||panel.game!==this.session||!this.session.developmentTools.enabled)return;
    if(this.store.titleChanged())throw Error('存档已变化，请重新打开旅程');
    if(command==='apply'||command==='clear'){
     const ok=this.session.bossLoot.configureWait(panel.boss.id,command==='clear'?'clear':panel.seconds,panel.apply);
     panel.notice=ok?(command==='clear'?'已清除本轮等待 · 首胜奖励不重复结算':'已保存间隔 · 到时可主动挑战'):'间隔无效';
    }else panel.notice=this.session.developmentTools.run(command).message;
    if(!this.save())panel.notice='更改尚未保存，请检查存储空间';
    else{panel.catalog=this.store.catalog();panel.info=this.store.location();}
   }else if(command==='continue'&&panel.active){this.quickPanel=undefined;this.menu='';this.modalKey='';this.hud.clearModal();this.automation.resumeAfter('menu');return;}
   else if(command){
    const blocked=this.switchBlocked();
    if(blocked&&(!this.mainMenuActive||command==='copy'))throw Error(blocked);
    if(!this.mainMenuActive&&this.store.titleChanged())throw Error('存档已变化，请重新打开旅程');
    const store=this.quickStore();
    if(!panel.active&&store.catalog().stamp!==panel.catalog.stamp)throw Error('验证进度已变化，请重新打开面板');
    let game:GameSession;
    if(command==='continue'||command==='backup'){
     const id=command==='continue'?'current':panel.choice.entry?.id;
     if(!id)throw Error('没有可用备份');
     game=store.preview(id,panel.catalog.stamp,this.query);
    }else if(command==='copy'&&panel.canCopy){
     if(this.quickReturn?.store.titleChanged())throw Error('普通存档已变化，请重新打开旅程');
     game=duplicateJourney(panel.game,this.query);
    }
    else{
     const node=command==='start'?panel.node:command==='retry'?panel.retry:command==='recover'?panel.recovery:undefined;
     if(!node)throw Error('没有匹配的安全节点，请重新选择');
     const family=command==='recover'?panel.info!.family:command==='retry'?this.session.state.combat.family??'WAR':panel.family;
     game=startCheckpoint(node,family,this.query,command==='recover'||command==='retry'?panel.info?.timers:undefined);
    }
    if(!this.mainMenuActive&&!this.save())throw Error('当前旅程尚未保存，请先检查存储空间');
    if(this.mainMenuActive&&this.store.titleChanged())throw Error('普通存档已变化，请重新打开旅程');
    if(command==='continue'&&!panel.catalog.recovery)store.load(this.query);
    if(command==='copy'){
     LocalCartography.flush(panel.game);
     const chart=this.platform.getItem('sword-fire-chart:'+panel.game.state.seed);
     if(chart!==null)testStorage('quick').setItem('sword-fire-chart:'+chartId(game.state),chart);
    }
    const stamp=panel.active?this.store.catalog().stamp:panel.catalog.stamp;
    void this.enterQuick(game,store,command!=='continue'||panel.catalog.recovery,stamp);return;
   }
  }catch(error){panel.notice=error instanceof Error?error.message:'操作失败，原档已保留';panel.picker='';panel.confirm='';}
  this.modalKey='';this.renderModal();
 }
 private captureJourney(){
  return {session:this.session,store:this.store,has:this.hasJourney,saved:this.saved,title:this.mainMenuActive,task:this.trackedTaskId,auto:this.automation.mode==='quest'};
 }
 private async mountJourney(state:NonNullable<ChapterGame['quickReturn']>){
  LocalCartography.flush(this.session);this.clearInput();this.automation.stop();this.trackedTaskId=state.task;
  this.hud.clearEquipmentPickups();this.hud.setGuidance(null);this.bossTravelArea='';this.achievementNotices.length=0;
  this.session=state.session;this.store=state.store;this.hasJourney=state.has;this.saved=state.saved;
  this.menu='title';this.returnToMainMenu=false;this.toast='';this.closeOpening();this.modalKey='';
  await this.reloadJourney();
  if(this.failure)throw Error('场景载入失败，未切换进度');
 }
 private async enterQuick(session:GameSession,store:SaveStore,replace:boolean,stamp?:string){
  const previous=this.captureJourney(),origin=this.quickReturn,panel=this.quickPanel;
  this.swapping=true;
  try{
   await this.mountJourney({session,store,has:true,saved:'',title:false,auto:false});
   if(this.destroyed)return;
   if(stamp===undefined?store.titleChanged():store.catalog().stamp!==stamp)throw Error('验证进度已变化，已取消切换');
   if(replace){
    const result=store.startFresh(session);
    if(!result.ok)throw Error(result.error);
    if(result.warning)this.say(result.warning,8);
   }
   this.quickReturn=origin??previous;this.quickPanel=undefined;this.saved='验证进度已保存';this.autosave.committed(true);
   this.rememberJourney(chartId(session.state));
   this.startupPreference.remember(this.platform,session.state);
   this.swapping=false;this.click('begin');
   if(!this.menu&&previous.auto)this.click('auto:quest');
  }catch(error){
   this.quickReturn=origin;
   await this.mountJourney(previous).catch(()=>{});
   const notice=error instanceof Error?error.message:'切换失败，已保留原旅程';
   if(!this.failure&&panel){
    this.menu='quick';this.returnToMainMenu=previous.title;this.quickPanel=panel;
    panel.notice=notice;this.modalKey='';this.renderModal();
   }else if(!this.failure){
    this.swapping=false;this.openQuick(notice);
   }
  }finally{this.swapping=false;}
 }
 private async leaveQuick(){
  const previous=this.quickReturn;
  if(!previous||this.swapping||this.trainingRange)return;
  const error=this.switchBlocked()||(!this.save()?'验证进度尚未保存，暂不能退出':'');
  if(error){if(this.quickPanel){this.quickPanel.notice=error;this.quickPanel.picker='';this.modalKey='';this.renderModal();}else this.say(error);return;}
  if(!previous.has||previous.store.titleChanged()){
   this.readSavePanel(undefined,'请从存档管理选择旅程。');
   this.quickPanel=undefined;this.open('saves');this.returnToMainMenu=true;return;
  }
  const current=this.captureJourney();
  this.swapping=true;
  try{
   await this.mountJourney(previous);
   if(this.destroyed)return;
   this.quickPanel=undefined;this.quickReturn=undefined;this.swapping=false;this.autosave.committed(true);
   this.rememberJourney('');
   this.startupPreference.remember(this.platform,previous.session.state);
   this.modalKey='';this.renderModal();
   if(!this.store.titleChanged()){
    this.click('begin');if(previous.auto&&!this.menu)this.click('auto:quest');
   }
  }catch{
   await this.mountJourney(current).catch(()=>{});
   if(!this.failure){this.menu='pause';this.modalKey='';this.renderModal();this.say('原场景载入失败，请稍后重试');}
  }finally{this.swapping=false;}
 }

 private async enterTrainingRange(){
  if(!BUILD_PROFILE.trainingRange)return;
  if(this.trainingRange){this.open('training-range');return;}
  if(this.failure||this.hud.portrait||this.hud.mapTravel.busy||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active||this.campaignView?.active)return;
  this.clearInput();this.automation.stop();discardCombatSkillPreview(this.session);
  // The independent range retains this exact journey in memory. A blocked
  // or unavailable save must not turn its entry into a silent dead button;
  // keep storage protection and disclose that the journey is not persisted.
  const persisted=this.save(),warning=persisted?undefined:this.toast||trainingText('journeyUnsaved');
  this.rangeReturn={session:this.session,menu:this.menu==='title'?'title':'',saved:this.saved,taskId:this.trackedTaskId,warning};
  this.trainingRange=new TrainingRange(this.query);this.session=this.trainingRange.session;this.trackedTaskId=undefined;this.hud.trainingRange=this.trainingRange;
  if(!persisted)this.trainingRange.returnNotice=trainingText('journeyUnsaved');
  this.hud.clearEquipmentPickups();this.toast='';this.hud.setGuidance(null);this.menu='training-range';this.returnToMainMenu=false;this.music?.start();this.save();
  await this.rebuild();
 }
 private async leaveTrainingRange(){
  const previous=this.rangeReturn;if(!previous)return;
  this.clearInput();this.automation.stop();this.trainingRange=undefined;this.rangeReturn=undefined;
  this.session=previous.session;this.trackedTaskId=previous.taskId;this.saved=previous.saved;this.menu=previous.menu;this.hud.trainingRange=undefined;this.toast='';this.guideArea='';this.hud.setGuidance(null);
  await this.rebuild();
  if(previous.warning)this.say(previous.warning,12);
 }
 private async switchTrainingMap(id:string){
  const range=this.trainingRange;
  if(!range||this.menu!=='training-maps')return;
  const previous=range.map.id;
  if(!range.selectMap(id)){if(id===previous)this.open('training-range');return;}
  range.mapNotice=undefined;
  this.menu='training-range';
  const map=range.map.name;
  try{await this.rebuild();}
  catch(error){this.failure=String(error);console.error('[Training] Map load failed',error);}
  if(!this.destroyed&&this.trainingRange===range&&this.failure&&range.selectMap(previous)){
   range.mapNotice=trainingText('mapFailed',{map});
   await this.rebuild();
  }
 }
 private resetTrainingRange(){
  if(!this.trainingRange)return;this.clearInput();this.enemyFeedback?.clear();this.trainingRange.reset();this.combatAudio?.clear();this.combatFocus=null;this.effects?.clear();this.impact?.clear();this.actors?.update(this.session,0,false,true);this.positionCamera(1);this.say(trainingText('resetNotice'));this.save();
 }
 private saveWarning='';
 private save():boolean{
  if(this.swapping||this.hud?.mapTravel.busy)return false;if(!this.store||!this.session)return true;
  // The title is a read-only preview. Backgrounding another title tab must
  // not write its stale session over a save just loaded or deleted elsewhere.
  if(this.menu==='title'||this.returnToMainMenu)return !this.store.recoveryRequired;
  if(!this.menu&&!this.trainingRange){this.hasJourney=true;this.returnToMainMenu=false;}
  // Just viewing the first page must not create a save or displace an old journey.
  if(!this.hasJourney&&!this.trainingRange)return !this.store.recoveryRequired;
  if(this.trainingRange){this.saved=trainingText('saved');this.session.dirty=false;this.autosave.committed(true);return true;}
  if(this.menu==='opening'&&this.store.titleChanged()){
   this.saveWarning='存档已变化，请重新打开游戏';
   return false;
  }
  const r=this.store.write(this.session);this.saved=r.ok?'已保存 ✓':'尚未保存';this.autosave.committed(r.ok);
  if(r.ok){
   this.startupPreference.remember(this.platform,this.session.state);
   if(this.saveWarning&&this.toast===this.saveWarning){this.toast='';this.toastTime=0;}
   this.saveWarning='';this.syncAchievements();
  }else{
   this.saveWarning=r.error??'本地保存失败';
   this.say(this.saveWarning,8);
  }
  if(this.redemptionView.savePending){
   this.redemptionView.saveFailure=r.ok?'':r.error??redemptionText('reason.failed');
   this.redemptionView.feedback=r.ok?redemptionSavedFeedback():'';
   this.redemptionView.savePending=!r.ok;
   this.menu=r.ok?(this.redemptionView.lastGrantId?'redemption:record:'+this.redemptionView.lastGrantId:'redemption:records'):'redemption:pending';
   this.modalKey='';
  }
  return r.ok;
 }
 private process(events:GameEvent[],saveHandled=false,shopMenu='shop'){
  if(!events.length){
   // Audio follows the equipped family, and impacts remount after HUD rebuilds.
   this.combatAudio?.onEvents(events,this.session);
   this.impact?.onEvents(events,this.session);
   return;
  }
  this.automation.observeLoot(events);
  let saveRequested=this.autosave.observe(events);
  const won=events.find(e=>e.type==='boss_chests');
  if(won?.id){
   saveRequested=true;
   if(!this.trainingRange&&(!this.automation.active||this.automation.bossChallenge))this.victoryNotice={game:this.session,id:won.id};
  }
  const preserveExplorationInspect=events.some(event=>event.type==='experience'&&event.category==='exploration');
  let lastExplorationInspection:GameEvent|undefined,lastLevelUp:GameEvent|undefined;
  this.trainingRange?.observe(events);
  this.combatAudio?.onEvents(events,this.session);
  this.impact?.onEvents(events,this.session);
  this.effects?.onEvents(events,this.session);
  this.enemyFeedback?.onEvents(events,this.session);
  this.actors?.onCombatEvents(events,this.session.state.time);
  const receiptVisible=this.menu==='reward-summary'||this.menu==='boss-dice'||this.menu.startsWith('redemption:')||
   this.session.state.dialogue?.id===VAULT_LOOT||!!this.session.state.dialogue?.id.startsWith('treasure:');
  for(const e of events){
   if(e.type==='hit'&&e.source==='pet'&&e.pet==='ember_fox')this.petCompanion?.onFoxHit(this.session.state.time);
   if(preserveExplorationInspect&&e.type==='inspect'&&e.text)lastExplorationInspection=e;
   if(e.type==='level_up')lastLevelUp=e;
   const item=EQUIPMENT[String(e.type==='loot_drop'?e.item:e.id)];
   if(e.type==='item'&&item){if(e.lootId&&highlightedEquipment(item.quality))this.hud.dismissEquipmentDrop(String(e.lootId));else if(!receiptVisible)this.hud.showEquipmentPickup({...item,source:this.session.itemView(item.id)?.acquisitionSource??item.source},Math.max(1,Number(e.value)||1),this.session.state.progression.level);}
   else if(e.type==='loot_drop'&&item&&highlightedEquipment(item.quality)){/* The authoritative pile owns its 24-second HUD notice. */}
   else if(e.text&&!['miss','loot_roll'].includes(e.type))this.say(e.text,e.type==='inspect'?7:e.type==='level_up'?8:4,item&&['loot_drop','equip'].includes(e.type)?qualityFeedbackRole(item.quality):eventFeedbackRole(e));
   if(e.type==='travel'||e.type==='retry'){
    const block=this.townBlock,id=String(e.to);
    if(e.type==='travel'&&block&&inStonebridge(id)){
     const section=block.section(id);
     if(section)this.enterTownSection(section);else void this.loadTownDoorway(block,id);
    }else void this.rebuild().catch(error=>this.showJourneyLoadFailure(error));
    saveRequested=true;
   }
   if(e.type==='mercenary_progress'){
    saveRequested=true;
    const route=this.automation.destination??this.automation.pausedDestination;
    if(e.id===GUILD){
     if(route?.bountyRoute&&route.guildSiteId&&this.automation.mode==='manual')this.automation.stop();
     this.guideTime=1;
    }
   }
   if(e.type==='guild_run'){
    this.automation.stop();this.menu='';this.hud.clearModal();
    if(this.save())this.click('auto:bounty');else this.say(autoText('bounty.save'),6);
   }
   if(e.type==='mercenary_log'){
    if(e.id===GUILD&&isGuildJob(this.session.state.bounty?.kind))this.trackedTaskId=undefined;
    this.hud.requestJournal({mode:'journal',entryId:String(e.id),filter:'current'});
    this.open('journal');
   }
   if(e.type==='journey_open')this.open('journey');
   if(e.type==='highland_errand_go')this.goHighlandErrand();
   if(e.type==='highland_patrol_go')this.goHighlandPatrol();
   if(e.type==='highland_blueprint_journal'){
    this.hud.requestJournal({mode:'journal',entryId:'treasure-trail:'+e.id,filter:'current'});
    this.open('journal');
   }
   if(e.type==='hunting_open')this.open('hunting');
   if(e.type==='journey_complete')saveRequested=true;
   if(e.type==='shop'){this.merchant=String(e.id);this.open(shopMenu);}
   if(e.type==='complete'){this.open('complete');this.play('complete');saveRequested=true;}
   if(['reward','item','quest','rest','dialogue'].includes(e.type))this.play('interact');
   if(e.type==='campaign_battle')this.play(e.complete?'complete':'interact');
   if(e.type==='check_result')this.play(e.success?'complete':'hit');
   if(e.type==='level_up')this.play('complete');

   if(e.type==='player_control')this.pendingSkill=null;
   if(e.type==='skill_release'){
    const id=String(e.skillId),def=COMBAT_SKILLS[id],rank=Number(e.rank)||1,target=e.to as Point|undefined;
    if(def?.offensive&&target)this.combatFocus={skillId:id,rank,target:{...target},until:this.session.state.time+4};
   }
  }
  // Exploration pays in the same batch; its numeric notices must not replace
  // the story the player just chose to read.
  if(lastExplorationInspection?.text)this.say(lastExplorationInspection.text,7);
  else if(lastLevelUp?.text)this.say(lastLevelUp.text,8,eventFeedbackRole(lastLevelUp));
  // One commit per event batch, even when a kill levels up and grants items.
  if(saveRequested&&!saveHandled)this.save();
 }
 private interaction():{object?:InteractionDef;exit?:ExitDef;loot?:string;dock?:string;prompt?:SceneInteractionTarget}{
  const p=this.session.state.player,a=this.world.area,task=this.trackedTaskId??this.session.journey.currentTask()?.id;
  const lootTarget=(drop:GroundLoot)=>{
   const supply=isSupplyId(drop.item)?SUPPLIES[drop.item]:undefined,item=EQUIPMENT[drop.item];
   return {loot:drop.id,prompt:{id:drop.id,name:supply?`${supply.name} ×${drop.count??1}`:`${item.quality} · ${item.name}`,verb:equipmentText('loot.pickup'),point:drop,height:this.world.height(drop),quality:supply?'普通':item.quality,anchorHeight:supply ? .4 : .8,blocked:!this.session.canPickupLoot(drop)?equipmentText('loot.supplyFull',{count:supply?p[supply.stock]:this.session.state.inventory[drop.item],capacity:supply?supply.capacity:equipmentStackLimit(drop.item)}):undefined,avoid:{point:p,height:this.world.height(p)+1}}};
  };
  const loot=this.session.nearbyLoot()[0];
  if(loot)return lootTarget(loot);
  const dock=this.session.dockAction();
  if(dock)return {dock:dock.id,prompt:{...dock,height:this.world.height(dock.point),objective:true,avoid:{point:p,height:this.world.height(p)+1}}};
  const visible=(q:Point)=>this.world.visible(p,q)&&Math.abs(this.world.height(p)-this.world.height(q))<1.2;
  const priority=(o:InteractionDef)=>o.action==='journey_task'&&o.eventId===task?0:o.actor?1:['journey_board','hunting_guide'].includes(o.action)?3:2;
  const objects=a.objects.filter(o=>distance(p,o)<=Math.min(1.35,o.radius??1.35)&&this.session.interactionVisible(o)&&visible(o)&&(o.action!=='journey_task'||JOURNEY_TASKS.find(t=>t.id===o.eventId)?.goal==='observe')).sort((u,v)=>{
   if(priority(u)===0||priority(v)===0)return priority(u)-priority(v);
   const delta=distance(u,p)-distance(v,p);if(Math.abs(delta)>.2)return delta;
   const current=this.sceneInteraction?.visibleTargetId;return Number(v.id===current)-Number(u.id===current)||priority(u)-priority(v)||delta;
  });
  const object=objects[0];
  if(object?.id===BOARD){
   const point=this.world.wallNotice?.mount??object;
   return {object,prompt:{id:object.id,name:object.label,verb:mercenaryText('read'),point,height:this.world.height(point),anchorHeight:.69,wallMounted:true,
    avoid:{point:p,height:this.world.height(p)+1},objective:this.hud.activeGuidance?.targetId===object.id}};
  }
  if(object){const status=this.session.interactionAvailability(object);const verbs:Record<string,string>={treasure_chest:'开启',treasure_trace:'搜查',treasure_clue:'阅读',treasure_tools:'查看工具',offer:'交谈',resident:'交谈',merchant:'交易',meeting:'交谈',inspect:'查看',dice_check:'调查',cache:'开启',locked_cache:'开启',recover:'取回',letter:'读信',checkpoint:'休整',journey_task:'调查',journey_board:'查看旅程',hunting_guide:'查看猎区',release_workers:'解救',disable_trap:'拆除',captain_gate:'开启',finish:'确认',growing_scene:'调查',growing_rematch:'挑战',skill_archive:'阅读'};return {object,prompt:{id:object.id,name:object.label,verb:status.completed?worldText('interaction.viewResult'):!status.available?worldText('interaction.viewRequirements'):object.action==='campaign_event'?status.confirmLabel:verbs[object.action]??'操作',point:object.staffPosition??object,height:this.world.height(object),objective:object.id===this.hud.activeGuidance?.targetId,
   // A wall-side chest can sit just under the quest tracker. Allow a prompt beside the player or below the chest.
   anchorHeight:object.action==='treasure_chest'?1.45:undefined,
   avoid:object.action==='treasure_chest'||object.id===this.hud.activeGuidance?.targetId?{point:p,height:this.world.height(p)+1}:undefined}};}
  const exit=a.exits.filter(e=>!e.doorway&&distance(p,e)<=1.35&&visible(e)).sort((u,v)=>distance(u,p)-distance(v,p))[0];
  if(exit)return {exit,prompt:{id:exit.id,name:getArea(exit.to).name,verb:exit.visit==='leave'?'返回':UNDERGROUND_ACCESS[exit.id]?.verb??'进入',point:exit,height:this.world.height(exit),blocked:this.session.exitRequirement(exit)??undefined,objective:exit.id===this.hud.activeGuidance?.targetId,avoid:exit.id===this.hud.activeGuidance?.targetId?{point:p,height:this.world.height(p)+1}:undefined}};
  // Full supplies explain their limit without taking priority over usable targets.
  const full=this.session.nearbyLoot(true)[0];return full?lootTarget(full):{};
 }
 private readonly dialogueGold=new WeakMap<object,number>();
 private rewardSummary?:RewardView;
 private presentSummary(view:RewardView){
  this.rewardSummary=view;this.menu='reward-summary';this.modalKey='';
  this.clearInput(true,'menu');this.renderModal();
 }
 private receiptForInteraction(before:ReturnType<typeof questBalance>,events:GameEvent[],source:string){
  if(this.menu||this.loading||this.failure||this.trainingRange||this.campaignView?.active||this.automation.mode!=='manual'||!this.session.canApproachInteraction())return;
  const view=questReward(this.session.state,before,events,source);
  if(view)this.presentSummary(view);
 }
 private challenge?:{game:GameSession;id:string;difficulty:Difficulty;details:boolean;object?:InteractionDef;route?:NavigationTarget};
 private chiefLoot?:BossChestsPanel;
 private victoryNotice?:{game:GameSession;id:string};
 private chooseChallenge(id:string,object?:InteractionDef,route?:NavigationTarget){
  this.challenge={game:this.session,id,object,route,difficulty:0,details:false};
  this.open('chief');
 }
 private chiefAction(command:string){
  if(this.loading||this.failure||this.trainingRange||this.session.state.status==='dead'||this.session.state.dialogue)return;
  if(command==='bag'&&this.menu.startsWith('inventory-chests')){
   const win=unopenedVictories(this.session.state)[0];if(!win)return;
   this.chiefLoot=new BossChestsPanel(this.session,win,true);this.open('chief-loot');return;
  }
  const c=this.challenge,loot=this.chiefLoot;
  if(this.menu==='chief'&&c?.game===this.session){
   const [cmd,arg]=command.split(':');
   if(cmd==='back'&&!c.details){this.challenge=undefined;this.open(c.route?'bosses':'');return;}
   if(cmd==='back')c.details=false;
   if(cmd==='detail')c.details=true;
   if(cmd==='difficulty'&&DIFFICULTIES.includes(Number(arg) as Difficulty))c.difficulty=Number(arg) as Difficulty;
   if(cmd==='fight'&&!c.details&&c.difficulty<=unlockedDifficulty(this.session.state,c.id)){
    this.challenge=undefined;
    this.open('');
    if(c.route)void this.startNavigation({...c.route,bossDifficulty:c.difficulty});
    else if(c.object){
     this.process(this.session.interact(c.object,c.difficulty));this.save();
    }
    return;
   }
  }else if(this.menu==='chief-loot'&&loot?.game===this.session){
   const next=loot.action(command,()=>this.save(),this.d20Panel);
   if(next==='wait')return;
   if(next==='dismiss'){this.chiefLoot=undefined;this.d20Panel.clear();this.open(loot.fromBag?'inventory-chests':'');return;}
  }else return;
  this.modalKey='';this.renderModal();
 }
 private performInteraction(object:InteractionDef,shopMenu?:string){
  const before=questBalance(this.session.state);
  if(object.action==='growing_rematch'&&this.session.interactionAvailability(object).available){
   const id=this.session.state.enemies.find(e=>e.id===object.eventId)?.bossId;
   if(id&&mainStoryBoss(id)&&!this.automation.active){this.chooseChallenge(id,object);return;}
  }
  const route=this.automation.destination;
  const events=this.session.interact(object,route?.bossKey&&route.objectId===object.id?route.bossDifficulty:0);
  this.npcInteraction=(object.actor||object.npcId)&&(this.session.state.dialogue||events.some(event=>event.type==='shop'))?object:undefined;
  this.receiptForInteraction(before,events,object.label);
  this.process(events,false,shopMenu);
 }
 private npcConversation():NpcConversation|undefined{
  const {dialogue,dice,status}=this.session.state;
  if(this.loading||this.failure||this.hud.portrait||dice.active||status==='dead')return;
  if(dialogue&&this.npcInteraction){
   const id=dialogue.speakerActor??this.npcInteraction.actor??this.npcInteraction.npcId;
   if(id)return {actorId:id.toLowerCase(),talking:true};
  }
  if(this.menu.startsWith('interaction:')){
   const object=this.world.area.objects.find(o=>o.id===this.menu.slice(12));
   const id=object?.actor??object?.npcId;
   if(object&&id&&this.session.interactionAvailability(object).available)return {actorId:id.toLowerCase(),talking:true};
  }
  if(this.menu==='shop'&&this.npcInteraction){
   const id=this.npcInteraction.actor??this.npcInteraction.npcId;
   if(id)return {actorId:id.toLowerCase(),talking:false};
  }
  if(!dialogue)this.npcInteraction=undefined;
 }
 private interact(expectedId?:string){
  const c=this.interaction();if(expectedId&&expectedId!==(c.loot??c.dock??c.object?.id??c.exit?.id))return;
  if(c.loot&&c.prompt?.blocked){this.say(c.prompt.blocked);return;}
  this.sceneInteraction?.update(null,true);
  // Confirming a portal still lets the running quest choose its next objective on arrival.
  if(!c.exit||this.automation.mode!=='quest')this.takeControl();
  if(c.loot){this.process(this.session.pickupLoot(c.loot));this.save();}
  else if(c.dock){this.process(this.session.interactDock(c.dock));this.guideTime=1;}
  else if(c.object){
   if(!this.session.interactionAvailability(c.object).available||c.object.actor||c.object.action==='inspect'&&visitFor(this.world.area.id)||['merchant','offer','meeting','letter','journey_task','campaign_event','pet_journey'].includes(c.object.action)){this.arrivalInteraction(c.object.id);return;}
   this.performInteraction(c.object);this.save();
  }else if(c.exit)this.process(this.session.travel(c.exit));
  else this.say('靠近人物或场景物件后，会显示对应的操作。');
  this.modalKey='';this.renderModal();
 }
 private arrivalInteraction(id:string,confirmed=false,shopMenu?:string){
  const s=this.session.state,p=s.player,object=this.world.area.objects.find(o=>o.id===id);
  // Resolve the selected destination itself; nearby loot or another NPC must
  // never replace the target when an automatic route finishes.
  if(!object||!this.session.interactionVisible(object)&&!this.session.interactionAvailability(object).completed||s.status==='dead'||s.dialogue||s.dice.active||s.action
   ||distance(p,object)>Math.min(1.35,object.radius??1.35)||!this.world.visible(p,object)||Math.abs(this.world.height(p)-this.world.height(object))>=1.2){
   this.automation.pause('blocked',autoText('task.failed'));this.say(autoText('task.failed'));return;
  }
  this.sceneInteraction?.rememberApproach(this.world.area.objects,p);this.sceneInteraction?.update(null,true);this.clearInput(false);
  const access=this.session.interactionAvailability(object);
  const automaticQuest=this.automation.mode==='quest'&&this.automation.active;
  const event=object.action==='campaign_event'?CAMPAIGN_EVENTS[object.eventId??'']:undefined;
  const automaticEvent=automaticQuest&&!!event;
  const linearAction=automaticQuest&&['recover','rescue_cart','release_workers','disable_trap','captain_gate','gate','finish','checkpoint'].includes(object.action);
  // Linear quest observations and registered exploration objects can finish
  // without a redundant modal. Authored choices use the automatic default via
  // the same session executor as a manual selection.
  const automaticObservation=automaticQuest&&(object.action==='journey_task'&&JOURNEY_TASKS.some(task=>task.id===object.eventId&&task.goal==='observe')||['inspect','secret_pass','cache','treasure_clue','treasure_chest'].includes(object.action)||automaticEvent||linearAction);
  if(automaticObservation&&(access.completed||!access.available)){if(!access.completed)this.automation.status=access.reason;return;}
  if(automaticObservation){this.performInteraction(object);this.advanceAutomaticDialogue();this.save();return;}
  if(!access.available||access.readOnly){
   if(access.available){this.performInteraction(object);this.save();}
   this.open('interaction:'+id);return;
  }
  // Authored choices are already a confirmation; do not put a second one before them.
  const hasChoices=!!(event?.chapterTwoAction||event?.choices?.length||event?.choiceItems?.length);
  if(!confirmed&&!automaticObservation&&!hasChoices&&!isHighlandErrand(object.action)&&!isHighlandPatrol(object.action)&&!['resident','offer','meeting','letter','dice_check','journey_board','hunting_guide','treasure_chest','treasure_trace','treasure_clue','treasure_tools'].includes(object.action)){
   this.open('interaction:'+id);return;
  }
  this.performInteraction(object,shopMenu);this.save();
  if(!this.menu&&!automaticQuest&&!automaticObservation&&!s.dialogue&&!s.dice.active&&(object.action==='campaign_event'||this.session.interactionAvailability(object).completed)){this.menu='interaction:'+id;this.automation.pause('menu');}
  this.modalKey='';this.renderModal();
 }
 private advanceAutomaticDialogue(){
  if(this.background||this.menu||this.loading||this.failure||this.hud.portrait||this.campaignView?.active||!this.platform.auth.ready)return;
  if(this.session.state.dialogue&&(this.session.state.dialogue.id===HIGHLAND_ERRAND_DIALOGUE||isHighlandPatrolDialogue(this.session.state.dialogue.id)))return;
  let choice=this.automation.dialogueChoice(this.session);if(!choice)return;
  // A treasure interaction can resolve opening, reveal and close before presenting a modal.
  const treasure=this.session.state.dialogue!.id.startsWith('treasure:');
  for(let step=0;choice&&step<(treasure?3:1);step++){
   const dialogue=this.session.state.dialogue!;
   const events=this.session.choose(choice);
   this.process(events);
   if(treasure&&choice==='roll-open'&&typeof this.session.state.receipts[dialogue.id+':opened']!=='string'){
    this.process(this.session.choose('leave'));this.automation.resumeAfter('dialogue');
    this.automation.pause('blocked',events.find(event=>event.type==='notice')?.text??autoText('task.failed'));
    break;
   }
   if(!treasure||!this.session.state.dialogue||this.session.state.dialogue.id!==dialogue.id)break;
   choice=this.automation.dialogueChoice(this.session);
  }
  if(!this.session.state.dialogue)this.automation.resumeAfter('dialogue');
  this.modalKey='';this.save();
 }
 private get updatePromptVisible():boolean{const u=this.platform?.updates;return !!u&&(u.status==='applying'||u.ready&&u.promptPending)&&!this.hud?.portrait&&!this.loading&&(!this.session||(this.menu==='title'||this.menu==='pause')&&!this.session.state.dialogue&&!this.session.state.dice.active);}
 private click(action:string){
  if(this.background)return;
  if(this.automationUnlock?.busy)return;
  if(this.preparingPage&&action!=='close')return;
  if(action==='close'&&this.hud&&dismissEquipmentPropertyCard(this.hud))return;
  if(action==='close')this.loadingScreen?.uncoverPage();
  this.music?.gesture();
  this.syncRedemptionSession();
  if(this.redemptionView.savePending&&action!=='auth:retry'&&action!=='resources:retry'){
   const request=handleRedemptionAction(this.session,action,this.redemptionView);
   if(request?.saveOnly)this.save();
   if(this.redemptionView.savePending)this.menu='redemption:pending';
   this.modalKey='';this.renderModal();return;
  }
  if(action==='update:apply'){this.platform.updates.apply(()=>this.save());return;}
  if(action==='update:later'){this.platform.updates.defer();return;}
  if(action==='update:show'){this.platform.updates.requestPrompt();return;}
  if(this.updatePromptVisible)return;
  if(action==='resources:retry'){void this.ensureAccess();return;}
  if(action==='auth:retry'){void this.ensureAccess();return;}
  if(this.startupFailure||this.updatePromptVisible||!this.platform?.auth.ready||!this.session||!this.world||this.loading)return;
  if(this.swapping)return;
  if(this.nameEditor){
   if(action==='name:save'){
    const hadJourney=this.hasJourney;
    const saved=this.nameEditor.submit(name=>this.session.renameHero(name,()=>{
     this.hasJourney=true;
     return this.save();
    }));
    if(!saved){this.hasJourney=hadJourney;return;}
   }else if(action!=='name:cancel'&&action!=='close')return;
   this.nameEditor=undefined;this.modalKey='';this.renderModal();return;
  }
  if(action==='name:edit'){
   if(!['appearance','attributes'].includes(this.menu))return;
   this.nameEditor=new HeroNameEditor(this.session.heroName);this.renderModal();return;
  }
  if(this.menu==='quick'){if(action==='close'||action.startsWith('quick:'))this.quickAction(action==='close'?'back':action.slice(6));return;}
  if(action.startsWith('quick:')||action==='quick-return'&&!this.quickReturn)return;
  if(this.menu==='equipment-catalog'&&this.quickPanel&&action==='close'){this.menu='quick';this.modalKey='';this.renderModal();return;}
  if(action==='quick'){this.openQuick();return;}
  if(this.quickReturn&&!this.trainingRange){
   if(action==='quick-return'){void this.leaveQuick();return;}
   if(action==='redemption')return;
  }
  if(this.menu==='saves'){this.savePanelAction(action);return;}
  if((this.menu==='title'&&(action==='begin'||action==='new')||this.menu==='confirm-new'&&this.returnToMainMenu&&action==='confirm-new')&&this.store.titleChanged()){
   this.refreshTitleJourney('本机存档已变化，请重新选择。',true);return;
  }
  if(action==='saves'||action.startsWith('saves:')){
   if(action==='saves'&&this.menu==='title'&&!this.trainingRange){
    this.readSavePanel();this.open('saves');
   }
   return;
  }
  if(this.menu==='opening'){
   if(action.startsWith('opening:')&&!this.hud.portrait)this.openingAction(action.slice(8));
   return;
  }
  if(this.workshopRoll){
   if(action==='workshop-roll:result'&&!this.d20Panel.busy){
    const {resultMenu}=this.workshopRoll;this.workshopRoll=undefined;this.open(resultMenu);
   }
   return;
  }
  if(action.startsWith('chief:')||this.menu==='chief'||this.menu==='chief-loot'){
   if(action==='close'||action.startsWith('chief:'))this.chiefAction(action==='close'?'back':action.slice(6));
   return;
  }
  if(action==='bounty-notice'){
   const game=this.session,s=game.state;
   if(this.menu||this.loading||this.failure||this.trainingRange||this.hud.portrait||s.status==='dead'||s.dialogue||s.dice.active||this.campaignView?.active||s.progression.level<BOUNTY_LEVEL)return;
   const travel=this.bountyTravel();
   if(travel!=='idle'){
    const guide=travel==='paused'?this.currentGuidance():null;
    if(guide?.blocked)this.showNavigationBlockage(guide);
    else this.click(travel==='paused'?'auto:resume':'auto:stop');
    return;
   }
   if(!s.bounty&&game.bountyLedger().records.length>=BOUNTY_LIMIT)return;
   this.hud.collapseAutomation();
   const target=bountyDestination(s),guide=navigationGuidance(game,AREAS,this.query,target);
   if(guide?.blocked)this.showNavigationBlockage(guide);
   // A signed job follows its live stage through combat. Only the unsigned
   // board trip is a fixed destination that pauses on encountering an enemy.
   else if(s.bounty)this.click('auto:bounty');
   else void this.startNavigation(target);
   return;
  }
  if(action==='bounty-report'&&this.menu==='pause'){this.open('bounty-report');return;}
  if(action==='auto:bounty'&&!this.menu&&(this.automation.mode!=='bounty'||this.automation.paused)){
   this.hud.collapseAutomation();
   if(this.session.state.progression.level<BOUNTY_LEVEL){this.say(autoText('bounty.locked',{level:BOUNTY_LEVEL}),5);return;}
   this.bountyCount=this.session.bountyLedger().records.length;
   if(this.bountyCount>=BOUNTY_LIMIT){this.open('bounty-report');return;}
   if(!this.session.state.bounty&&this.automation.mode!=='bounty'){
    void this.startNavigation(bountyDestination(this.session.state));return;
   }
  }
  if(this.automationAdsEnabled&&this.handleAutomationUnlock(action))return;
  if(action.startsWith('boss-dice:')||action==='close'&&this.menu==='boss-dice'){
   const request=this.bossDice;
   if(action==='boss-dice:field'||action==='boss-dice:list'){
    const fromDirectory=action==='boss-dice:list';
    if(this.failure||this.trainingRange||this.hud.portrait||this.campaignView?.active||this.menu!==(fromDirectory?'bosses':''))return;
    if(!this.session.canApproachInteraction()){this.say(bossText('loot.safe'));return;}
    const source=fromDirectory?this.session.bossLoot.waitingDice[0]:this.bosses.lootNoticeSource;
    if(!source||!this.session.bossLoot.waitingDice.includes(source))return;
    const view=this.session.bossLoot.diceView(source);if(!view)return;
    if(this.bosses.dismiss(source))this.hud.setBossAwareness(null,this.bosses.count||this.session.bossLoot.waitingDice.length);
    this.bossDice={source,fromDirectory,stage:view.revealed?'result':'ready'};this.open('boss-dice');return;
   }
   if(!request||this.menu!=='boss-dice')return;
   if(action==='boss-dice:leave'||action==='boss-dice:close'||action==='close'){
    this.bosses.deferLoot(this.session,request.source);
    this.bossDice=undefined;this.d20Panel.clear();this.open(request.fromDirectory?'bosses':'');return;
   }
   if(action==='boss-dice:roll'&&request.stage==='ready'){
    request.stage='dice';this.modalKey='';this.renderModal();return;
   }
   const showResult=action==='boss-dice:result'&&request.stage==='dice'&&this.d20Panel.finished(request.source);
   if(showResult||action==='boss-dice:claim'&&request.stage==='result'){
    const before=pendingGold(this.session.state);
    const {view,events}=this.session.revealBossDice(request.source);
    request.heldGold=pendingGold(this.session.state)-before;
    if(!view){this.say(bossText('loot.safe'));return;}
    request.stage='result';this.d20Panel.clear();
    this.process(events);this.modalKey='';this.renderModal();return;
   }

   return;
  }
  if(action==='special-quests'||action.startsWith('special-quest:')){
   const {status,dialogue,dice}=this.session.state;
   if(this.failure||this.trainingRange||this.hud.portrait||this.campaignView?.active||status==='dead'||dialogue||dice.active)return;
   const list=action==='special-quests';
   if(this.menu&&(list||this.menu!=='special-quests'))return;
   const notices=specialQuestNotices(this.session);
   if(list&&notices.length>1){this.open('special-quests');return;}
   const notice=list?notices[0]:notices.find(item=>item.id===action.slice('special-quest:'.length));
   if(!list&&!this.menu&&(!notice?.artifact||notice!==notices[0]))return;
   if(notice){this.hud.requestJournal({mode:'journal',entryId:notice.id});this.open('journal');}
   return;
  }
  if(action==='navigation-blocked:back'||action==='close'&&this.menu==='navigation-blocked'){
   const menu=this.blockedNavigation?.returnMenu??'';this.blockedNavigation=undefined;this.open(menu);return;
  }
  if(action.startsWith('treasure-go:')){const objectId=action.slice(12),target=journalEntries(this.session).flatMap(e=>e.targets).find(t=>t.objectId===objectId&&t.kind==='treasure'&&t.known&&t.status!=='completed');if(target?.point&&!this.loading&&!this.session.state.dialogue&&!this.session.state.dice.active)void this.startNavigation({area:target.area,point:target.point,label:target.label,objectId});return;}
  if(action.startsWith('treasure-explore:')){
   if(this.menu!=='journal'||this.failure||this.trainingRange||this.hud.portrait||this.hud.mapTravel.busy||this.campaignView?.active||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active)return;
   const entry=journalEntry(this.session,action.slice('treasure-explore:'.length)),search=entry?.artifactSearch;
   if(!search||!entry.actions.some(candidate=>candidate.action===action&&!candidate.disabled))return;
   if(search.area===this.session.state.area){this.automation.stop();this.guideTime=1;this.open('');return;}
   const area=AREAS[search.area],target:NavigationTarget={area:area.id,point:area.spawn,label:area.name,entranceHint:search.hint};
   const guide=navigationGuidance(this.session,AREAS,this.query,target);
   if(guide?.blocked)this.showNavigationBlockage(guide);else if(guide)void this.startNavigation(target);
   return;
  }
  if(action.startsWith('mercenary-go:')){
   if(action==='mercenary-go:'+GUILD&&this.menu==='journal'){
    if(this.session.state.bounty)void this.startNavigation(bountyDestination(this.session.state));return;
   }
   const contract=this.session.mercenaries.entries().find(c=>c.id===action.slice('mercenary-go:'.length));
   if(!contract||this.menu!=='journal')return;
   const target=contractDestination(this.session.state,contract);
   if(target)void this.startNavigation({...target,sideQuest:true});
   return;
  }
  if(action==='highland-errand-go'){this.goHighlandErrand();return;}
  if(action==='highland-patrol-go'||action==='highland-patrol-forge-go'){this.goHighlandPatrol(action==='highland-patrol-forge-go');return;}
  if(action.startsWith('journal:')){if(this.trainingRange||this.session.state.dialogue||this.session.state.dice.active||this.session.state.status==='dead'||this.campaignView?.active)return;if(this.menu!=='journal')this.open('journal');this.hud.journalAction(action);return;}
  if((isPetMenu(action)||action.startsWith('pet-'))&&!this.session.pets.view().enabled)return;
  if(action==='achievements'&&this.trainingRange)return;
  if(action==='training:enter'){void this.enterTrainingRange();return;}
  if(action.startsWith('training:')&&!this.trainingRange)return;
  if(this.trainingRange){
   if(action==='training:exit'){void this.leaveTrainingRange();return;}
   if(action==='close'&&this.menu==='training-maps'){this.open('training-range');return;}
   if(['pause','title','settings','map','journey','journey-toggle-navigation','training:settings'].includes(action)){this.open('training-range');return;}
   if(action==='checks'){this.open('skill-effect-debug');return;}
   if(action==='new'||action==='confirm-new'||action.startsWith('auto:')||action==='automation')return;
   if(action.startsWith('training:')){
    const range=this.trainingRange;
    if(action==='training:maps'){this.open('training-maps');return;}
    if(action.startsWith('training:map:')){void this.switchTrainingMap(action.slice('training:map:'.length));return;}
    if(action==='training:clear-stats'){if(!this.menu&&!this.failure&&!this.hud.portrait&&this.session.state.status==='playing'){range.clearStats();this.hud.refreshTrainingStats();}return;}
    if(action==='training:echo-display'){range.individualEchoDamage=!range.individualEchoDamage;this.modalKey='';this.renderModal();return;}
    if(action==='training:cooldown'){this.session.setTrainingNoCooldown(!this.session.trainingNoCooldown);this.modalKey='';this.renderModal();return;}
    if(action==='training:injure'){this.clearInput();this.session.state.player.hp=Math.ceil(this.session.state.player.maxHp/2);this.session.state.revision++;this.menu='';this.hud.clearModal();return;}
    if(action==='training:report'){this.hud.show(trainingText('report'),trainingStatsLines(range).join('\n')+'\n\n'+trainingText('reportDescription'),[{label:trainingText('toolbar'),action:'training:settings'},{label:trainingText('resume'),action:'close'}]);return;}
    if(action.startsWith('training:formation:')){const id=action.slice('training:formation:'.length) as TargetFormation;if(!['single','cluster','line','horde'].includes(id))return;const rebuild=(id==='horde')!==range.groupMode;range.formation=id;if(rebuild){this.menu='training-range';void this.rebuild();return;}}
    else if(action==='training:monster-count'&&range.groupMode){const counts=TRAINING_MONSTER_COUNTS;range.monsterCount=counts[(counts.findIndex(n=>n===range.monsterCount)+1)%counts.length];this.menu='training-range';void this.rebuild();return;}
    else if(action==='training:distance'){const distances:readonly number[]=TRAINING_DISTANCES;range.distance=distances[(distances.indexOf(range.distance)+1)%distances.length];}
    else if(action==='training:resource')range.unlimitedResource=!range.unlimitedResource;
    else if(action==='training:retaliate')range.retaliate=!range.retaliate;
    else if(action!=='training:reset')return;
    this.resetTrainingRange();if(action==='training:reset'){this.menu='';this.hud.clearModal();}this.modalKey='';this.renderModal();return;
   }
  }
  if(action==='redemption'||action.startsWith('redemption:')||action.startsWith('redemption-ui:')){
   if(this.trainingRange){this.say(redemptionText('reason.busy'));return;}
   const request=handleRedemptionAction(this.session,action,this.redemptionView);
   if(request?.claim||request?.collectPending){
    if(!this.store||this.store.recoveryRequired){this.redemptionView.feedback=redemptionText('reason.failed');this.modalKey='';this.renderModal();return;}
    const ok=request.claim?this.session.redemption.claim(request.claim.code,request.claim.selection,request.claim.token):this.session.gems.claimPendingReward(request.collectPending!);
    if(ok){
     const records=this.session.redemption.records();
     this.redemptionView.lastGrantId=request.claim?records[records.length-1]?.grantId??'':'';
     this.redemptionView.savePending=true;this.redemptionView.saveFailure='';this.redemptionView.feedback='';this.menu='redemption:pending';
     this.process(this.session.redemptionEvents(),true);this.save();
    }else {this.redemptionView.feedback=request.claim?this.session.redemption.quote(request.claim.code,request.claim.selection).reason||redemptionText('reason.stale'):redemptionText('reason.failed');this.menu=request.claim?'redemption:confirm':'redemption:records';}
    this.modalKey='';this.renderModal();return;
   }
   if(request?.saveOnly){this.save();this.modalKey='';this.renderModal();return;}
   const menu=request?.menu??action;this.open(menu);return;
  }
  if(action==='preparation:keep'){this.pendingPreparationAction=undefined;this.modalKey='';this.renderModal();return;}
  if(action==='preparation:discard'){const next=this.pendingPreparationAction;this.pendingPreparationAction=undefined;discardPreparationPreview(this.session);if(next)this.click(next);return;}
  const leavesAllocation=action==='close'||action.startsWith('allocation:')&&action!==this.menu||isBackpackPage(action)||['attributes','profession','checks','appearance','achievements','map','pause','title','journey'].includes(action)||action.startsWith('forge')||action.startsWith('gems:')||action.startsWith('gem-')||isPetMenu(action);
  if(this.menu.startsWith('allocation:')&&hasPreparationPreview(this.session)&&leavesAllocation){this.pendingPreparationAction=action;this.hud.show(pt('allocation.dirtyTitle'),pt('allocation.dirtyHint'),[{label:pt('allocation.keep'),action:'preparation:keep'},{label:pt('allocation.discard'),action:'preparation:discard'}],false,{management:true});return;}
  if(action==='allocation-saved'){this.save();this.say(pt('allocation.saved'));this.modalKey='';this.renderModal();return;}
  if(action.startsWith('inventory-slot:')){this.open('inventory',{slot:action.slice(15)});return;}
  if(action.startsWith('inventory-inspect:')){const [,id,slot]=action.split(':');this.open('inventory',{id,slot});return;}
  if(action.startsWith('inventory-category:')){selectEquipmentCategory(this.session,action.slice(19));this.menu='inventory';this.modalKey='';this.renderModal();return;}
  if(action.startsWith('allocation-browse:')){const family=action.slice(18) as 'WAR'|'BOW'|'FIR'|'THU'|'COM';this.preparePage(()=>this.preparationResources.family(this.session,family),()=>browseAllocationFamily(this.session,family));return;}
  if(action.startsWith('allocation-reset:')){if(this.session.allocationAvailability().available)resetAllocationPreview(this.session,action.slice(17));this.modalKey='';this.renderModal();return;}
  if(action.startsWith('allocation-skill:')){this.open(action);return;}
  if(action==='profession-apply'){void this.applyProfessionPrepared();return;}
  if(action==='profession'||action.startsWith('profession-for:')){
   const id=action.startsWith('profession-for:')?action.slice(15):undefined,item=id?EQUIPMENT[id]:undefined;
   const family:CombatFamily=item?.slot==='weapon'?weaponCombatFamily(item.id,this.session.state.combat):this.session.state.combat.family;
   chooseProfession(this.session,family,id);this.open('profession');return;
  }
  if(action==='skill-effect-debug'||action.startsWith('debug:')){
   if(!this.skillDebugAvailable||this.failure||this.hud.portrait||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active)return;
   if(action==='skill-effect-debug'){this.open(action);return;}
   if(this.menu!=='skill-effect-debug')return;
   this.clearInput();discardCombatSkillPreview(this.session);
   if(this.skillEffectDebug.handle(action,this.session)){if(this.trainingRange)this.resetTrainingRange();this.combatFocus=null;this.effects?.clear();this.impact?.clear();void this.prepareSkillDebugEffects();}return;
  }
  if(this.campaignView?.active&&!this.menu){this.campaignView.handle(action);return;}
  if(action==='automation'){
   if(this.failure||this.hud.portrait||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active||this.menu)return;
   this.clearInput(false);this.hud.toggleAutomation();return;
  }
  if(action.startsWith('auto:')){
   if(this.failure||this.hud.portrait||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active||this.menu&&this.menu!=='navigation'&&this.menu!=='automation')return;
   const command=action.slice(5);
   const dismiss=()=>{this.hud.collapseAutomation();if(this.menu==='automation'){this.menu='';this.modalKey='';this.hud.clearModal();}};
   const resume=()=>{
    if(this.automation.pauseReason==='blocked'&&this.toast===this.automation.status)this.say('',0);
    this.automation.resume();dismiss();
   };
   if(command==='stop'){const challenge=this.automation.bossChallenge;this.automation.stop();this.clearInput(false);dismiss();if(!challenge&&this.session.journey.clearMainStoryWait())this.save();this.say(autoText('stopped'));return;}
   if(command==='navigate'){dismiss();if(this.automation.destination){this.automation.stop();this.clearInput(false);this.say('自动寻路已停止。');}else this.open('navigation');return;}
   if(command==='resume'){this.clearInput(false);resume();return;}
   if(command==='quest'||command==='battle'||command==='idle'||command==='bounty'){
    const requested=command==='idle'||command==='bounty'?command:'quest';
    if(this.automation.mode===requested&&this.automation.paused){resume();return;}
    const mode=this.automation.mode===requested?'manual':requested;this.clearInput(false);if(mode==='quest')this.session.journey.select('task');this.automation.setMode(mode,this.trackedTaskId);dismiss();
    if(this.session.journey.clearMainStoryWait())this.save();
    // A new bounty may already be showing its acceptance or reward.
    if(mode==='bounty'){
     if(this.toast===autoText('stopped'))this.say('',0);
    }else this.say(autoText(mode==='manual'?'stopped':mode==='idle'?'started.hunt':'started.task'),3);
    return;
   }
   if(command.startsWith('object:')){const object=this.world.area.objects.find(o=>o.id===command.slice(7)&&this.session.interactionVisible(o));if(object)this.startNavigation({area:this.session.state.area,point:object,label:object.label,objectId:object.id});return;}
   if(command.startsWith('exit:')){const exit=this.world.area.exits.find(e=>e.id===command.slice(5));if(exit){const requirement=this.session.exitRequirement(exit);if(requirement)this.say(requirement);else this.startNavigation({area:this.session.state.area,point:exit,label:exit.label,exitId:exit.id});}return;}
   return;
  }
  if(action==='hunting'||action==='campaign-log'||action.startsWith('campaign-log:')){this.open(action);return;}
  if(action==='appearance:headgear-toggle'){
   if(this.menu!=='appearance'||this.loading||this.failure||this.session.state.dialogue||this.session.state.dice.active)return;
   const hidden=!headgearHidden();if(!rememberHeadgearHidden(hidden)){this.say(pt('appearance.saveFailed'));return;}
   const actors=this.actors instanceof Player3DActors?this.actors.player:this.actors instanceof Actors?this.actors:null;
   actors?.refreshPlayerHeadgear(this.session.state.equipment.head);
   this.say(pt(hidden?'appearance.hiddenSaved':'appearance.visibleSaved'));this.modalKey='';this.renderModal();return;
  }
  if(action.startsWith('hairstyle:')){
   if(this.loading||this.failure||this.session.state.dice.active||this.session.state.dialogue)return;
   const actors=this.actors instanceof Player3DActors?this.actors.player:this.actors instanceof Actors?this.actors:null;
   void actors?.setPlayerHairstyle(action.slice(10)).then(changed=>{if(!changed||this.destroyed)return;this.refreshHairstylePortrait();this.say('发型已更换');this.modalKey='';this.renderModal();}).catch(error=>{if(!this.destroyed){console.warn('[Hair] Style load failed',error);this.say('发型载入失败，请重试。');}});return;
  }
  if(action==='combat-plan-saved'){if(this.save())this.say('技能加点已保存。');this.modalKey='';this.renderModal();return;}
  if(action.startsWith('combat-active:')||action.startsWith('combat-passive:')||action.startsWith('combat-ultimate:')){this.say('职业技能位置固定，无需替换。');return;}
  if(action.startsWith('combat-loadout:')||action.startsWith('attribute:')||action==='attribute-respec'){
   if(this.loading||this.session.state.dice.active||this.session.state.dialogue)return;
   const parts=action.split(':');let ok=false;
   if(parts[0]==='combat-loadout'){chooseProfession(this.session,parts[1] as CombatFamily);this.open('profession');return;}
   if(parts[0]==='attribute')ok=this.session.allocateAttribute(parts[1] as Attribute);
   if(action==='attribute-respec')ok=this.session.respecAttributes();
   const access=this.session.allocationAvailability();this.say(ok?pt('allocation.saved'):access.available?pt('allocation.stale'):access.reason);this.save();this.modalKey='';this.renderModal();return;
  }
  if(action.startsWith('dice:')){if(this.mainMenuActive)return;const v=this.session.diceView();if(!v||this.loading||this.failure)return;const command=action.slice(5);let events:GameEvent[]=[];if(command==='roll')events=this.session.rollCheck(false,v.attempt);if(command==='reroll')events=this.session.rollCheck(true,v.attempt);if(command==='continue'){const before=questBalance(this.session.state);events=this.session.finishCheck();this.receiptForInteraction(before,events,'');}if(command==='cancel')events=this.session.cancelCheck();if(command==='help')events=this.session.toggleCheckHelp();this.process(events);this.clearInput(false);if(!this.session.state.dice.active)this.automation.resumeAfter('dice');this.save();this.modalKey='';this.renderModal();return;}
  if(this.session?.state.dice.active&&!this.mainMenuActive)return;
  if(action==='toggle-impact-motion'){if(this.menu!=='settings'&&this.menu!=='pause')return;this.hud.reducedMotion=!this.hud.reducedMotion;if(this.effects)this.effects.reducedMotion=this.hud.reducedMotion;if(this.impact){this.impact.clear();this.impact.reducedMotion=this.hud.reducedMotion;}if(this.actors)this.actors.reducedMotion=this.hud.reducedMotion;try{this.platform.setItem('sword-fire-ui-reduced-motion',this.hud.reducedMotion?'1':'0');}catch{this.say('显示设置已应用，本机偏好暂未保存。');}this.modalKey='';this.renderModal();return;}
  if(action==='toggle-music'){if(this.menu==='pause'||this.menu==='settings'){this.music?.toggle();}return;}
  if(action==='toggle-combat-audio'){
   if(this.menu!=='settings'||!this.combatAudio)return;
   if(!this.combatAudio.toggle())this.say('战斗音效设置已应用，本机偏好暂未保存。');
   this.modalKey='';this.renderModal();return;
  }
  if(action==='toggle-story-locale'){
   if(this.menu!=='settings')return;setLocale(currentLocale()==='en'?'zh-CN':'en');
   try{this.platform.setItem(LOCALE_PREFERENCE,currentLocale());}catch{/* The current story language still applies for this session. */}
   this.modalKey='';this.renderModal();return;
  }
  if(action.startsWith('settings-tab:')){const tab=action.slice(13);if(this.menu!=='settings'||!['audio','controls','journey'].includes(tab))return;this.hud.settingsTab=tab as 'audio'|'controls'|'journey';this.modalKey='';this.renderModal();return;}
  if(action==='toggle-skill-names'){if(this.menu!=='pause'&&this.menu!=='settings'||this.loading||this.hud.portrait)return;this.hud.setSkillNamesVisible(!this.hud.skillNamesVisible);this.modalKey='';this.renderModal();return;}
  if(action==='toggle-skill-aim'){if(this.menu!=='settings'||this.loading||this.hud.portrait)return;this.clearInput();this.hud.skillAimMode=this.hud.skillAimMode==='auto'?'manual':'auto';try{this.platform.setItem('sword-fire-skill-aim-mode',this.hud.skillAimMode);}catch{this.say('瞄准设置已应用，本机偏好暂未保存。');}this.modalKey='';this.renderModal();return;}
  if(action==='bosses'){
   if(this.loading||this.failure||this.trainingRange||this.session.state.status==='dead'||this.session.state.dialogue||this.hud.portrait)return;
   this.automation.pauseNavigation();this.open('bosses');return;
  }
  if(action.startsWith('boss-follow:')){
   if(this.menu!=='bosses')return;this.bosses.follow(this.session,action.slice(12));this.save();this.bossPanel?.update();return;
  }
  if(action.startsWith('pet-go:')||action.startsWith('pet-manual-go:')){
   if(this.failure||this.trainingRange||this.hud.portrait||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active)return;
   const manual=action.startsWith('pet-manual-go:'),id=action.slice(manual?14:7);
   const step=manual?this.session.petJourneys.manualTarget(id):this.session.petJourneys.view(id)?.current;
   if(!step){this.say(autoText('task.failed'));return;}
   const target={area:step.area,point:step.point,label:step.label,objectId:step.objectId},guide=navigationGuidance(this.session,AREAS,this.query,target);
   if(!guide){this.say(autoText('task.failed'));return;}if(guide.blocked){this.showNavigationBlockage(guide);return;}
   this.startNavigation(target);return;
  }
  if(action.startsWith('boss-go:')){
   if(this.loading||this.failure||this.trainingRange||this.session.state.status==='dead'||this.session.state.dialogue||this.menu&&this.menu!=='bosses')return;
   const key=action.slice(8);
   if(this.bosses.dismiss(key))this.hud.setBossAwareness(null,this.bosses.count||this.session.bossLoot.waitingDice.length);
   const row=this.bosses.find(this.session,key);if(!row){this.say(bossText('outOfRange'));return;}
   const target=this.bosses.navigation(this.session,key,this.session.state.area===row.area?this.query:undefined);if(!target){this.say(bossText('blocked'));return;}
   if(row.spawn.bossId&&mainStoryBoss(row.spawn.bossId)&&row.state!=='alive'){
    this.chooseChallenge(row.spawn.bossId,undefined,target);return;
   }
   this.startNavigation(target);return;
  }
  if(action==='supplies'){if(this.failure||this.menu||this.session.state.dialogue||this.hud.portrait||this.aiming||this.heldAttack||this.campaignView?.active)return;this.hud.toggleSupplyBelt();return;}
  if(action==='potion-health'||action==='potion-focus'||action==='potion-resource'){if(this.loading||this.failure||this.menu||this.session.state.dialogue||this.hud.portrait||this.aiming||this.heldAttack)return;const ok=this.session.useConsumable(action==='potion-health'?'health':'resource');if(ok){this.play('interact');this.save();}return;}
  if(action==='skill-heal'){
   const s=this.session.state;
   if(this.failure||this.menu||s.action||s.dialogue||s.dice.active||this.hud.portrait||this.aiming||this.heldAttack||this.campaignView?.active)return;
   this.process(this.session.castSkill('COM_02'));this.save();return;
  }
  if(action.startsWith('campaign-prerequisite-go:')){
   if(this.failure||this.hud.portrait||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active)return;
   const selected=action.slice('campaign-prerequisite-go:'.length),split=selected.indexOf(':'),id=selected.slice(0,split),key=selected.slice(split+1);
   const target=campaignPrerequisiteTargets(this.session,AREAS,id).find(target=>target.id===key);
   if(!target){this.say(autoText('task.failed'));this.modalKey='';this.renderModal();return;}
   const guide=navigationGuidance(this.session,AREAS,this.query,target.destination);
   if(!guide){this.say(autoText('task.failed'));return;}if(guide.blocked){this.showNavigationBlockage(guide);return;}
   this.startNavigation({...target.destination,sideQuest:true});return;
  }
  if(action==='journey'||action.startsWith('journey-')){
   if(this.loading||this.failure||this.session.state.dialogue)return;
   const parts=action.split(':');
   if(action==='journey-current'){this.open(`journey-chapter:${JOURNEY_TASKS.find(t=>t.id===this.trackedTaskId)?.chapter??chapterForArea(this.session.state.area)}`);return;}
   if(action==='journey-stop'){this.automation.stop();this.clearInput(false);if(this.session.journey.clearMainStoryWait())this.save();this.say('自动寻路已关闭。');this.modalKey='';this.renderModal();return;}
   if(action==='journey-toggle-navigation'){
    const row=this.automation.navigationRow;
    if(row==='tracker'){
     const guide=this.automation.paused&&!this.automation.bossChallenge?this.currentGuidance():null;
     if(guide?.blocked)this.showNavigationBlockage(guide);
     else this.click(this.automation.paused?'auto:resume':'auto:stop');
     return;
    }
    if(!row&&this.session.journey.isWaitingForMainStory()){this.click('auto:stop');return;}
    const current=this.currentGuidance();
    const guide=current?.destination.bountyRoute?this.taskGuidance():current;
    if(guide?.blocked){this.showNavigationBlockage(guide);return;}
    if(guide?.destination.guildSiteId&&this.automation.mode==='manual'&&!this.automation.destination&&!this.automation.pausedDestination){
     void this.startNavigation(guide.destination);return;
    }
    if(guide?.destination.objectId===MIRA&&guide.destination.sideQuest&&this.session.state.area===INN){
     void this.startNavigation(guide.destination);return;
    }
    this.click('auto:quest');return;
   }
   if(parts[0]==='journey-go'){this.startJourneyNavigation(parts[1]||undefined);return;}
   if(parts[0]==='journey-field-go'){
    const object=Object.values(AREAS).flatMap(area=>area.objects.map(object=>({area:area.id,object}))).find(v=>v.object.action==='campaign_event'&&v.object.eventId===parts[1]&&this.session.interactionVisible(v.object));
    if(!object){this.say(autoText('task.failed'));return;}
    const target={area:object.area,point:object.object,label:object.object.label,objectId:object.object.id,sideQuest:true};
    const guide=navigationGuidance(this.session,AREAS,this.query,target);
    if(!guide){this.say(autoText('task.failed'));return;}if(guide.blocked){this.showNavigationBlockage(guide);return;}
    this.startNavigation(target);return;
   }
   if(action==='journey-locked'){this.open('journey-chapter:3');return;}
   if(action==='journey-unavailable'){this.say('查看本章任务与关底进度，达成后即可自选。');return;}
   if(parts[0]==='journey-track'){this.automation.stop();this.trackedTaskId=undefined;this.session.journey.select(parts[1]);if(this.session.journey.clearMainStoryWait())this.save();this.open('');this.guideTime=1;this.say(parts[1]==='task'?'正在跟随任务；点击左栏“出发”即可开始自动任务。':parts[1]==='hunt'?'正在跟随狩猎；抵达猎区后可开启挂机。':'任务与狩猎并列指引');return;}
   if(parts[0]==='journey-life-claim'){const ok=this.session.claimLifecycleReward(parts[1],parts[2]);this.say(journeyText(ok?'life.claimOk':'life.claimFailed'));this.save();this.open(`journey-chapter:${parts[1].startsWith('LC1_')?1:2}`);return;}
   if(parts[0]==='journey-loot-set'){this.session.bossLoot.selectStyle(parts[1]);this.save();this.open(`journey-loot:${parts[2]}`);return;}
   if(parts[0]==='journey-claim'){const ok=this.session.claimJourneyWeapon(Number(parts[1]),parts[2],parts[3]);this.say(ok?'史诗武器已领取，可在背包装备。':'需要脱战、奖励尚未领取，并选择尚未拥有的武器。');this.save();this.open(`journey-chapter:${parts[1]}`);return;}
   if(parts[0]==='journey-map'){this.open(action);return;}
   this.open(action);return;
  }
  if(action==='close'&&this.menu==='title')return;
  if(action==='begin'){
   if(this.loading||!this.hasJourney&&this.store.recoveryRequired)return;
   if(this.failure){void this.reloadJourney();return;}
   if(this.menu==='title'&&this.hasJourney)this.rememberJourney(this.quickReturn?chartId(this.session.state):'');
   this.hasJourney=true;this.returnToMainMenu=false;
   if(this.session.state.opening.step!=='complete'){
    this.startOpening();this.music?.start();
    if(!this.save())this.opening!.error='尚未保存，请检查存储空间';
    this.renderModal();return;
   }
   this.session.campaign.queueArrival();
   this.menu='';this.clearInput();this.hud.clearModal();this.automation.resumeAfter('menu');this.music?.start();this.warmCharacterSheet();if(this.flatMode&&!this.trainingRange)this.mapResources.prefetch(id=>AREAS[id]);
   if(this.automation.mode==='manual'&&this.session.journey.canResumeNewMainStory()){
    const time=this.automationAdsEnabled?(this.automationTime??=new AutomationTimeBank(this.platform)):undefined;
    if(!time||time.ready&&time.remainingMs>0)this.click('auto:quest');
    else this.say(autoText('task.newMain'),6);
   }
   this.save();return;
  }
  if(action.startsWith('counter:')){
   if(!this.menu.startsWith('interaction:'))return;
   const object=this.world.area.objects.find(o=>o.id===this.menu.slice(12)),merchant=object?.merchant;
   if(!object||!merchant)return;
   const service=action.slice(8);
   const page=merchant==='lorn'&&service==='forge'?'forge':merchant==='lorn'&&service==='materials'?'forge-materials':
    SHOP_SERVICES[merchant]?.gems&&service==='gems'?'gems':undefined;
   if(page)this.arrivalInteraction(object.id,true,page);
   return;
  }
  if(action.startsWith('interaction-confirm:')){const id=action.slice(20);if(this.menu!=='interaction:'+id)return;this.menu='';this.hud.clearModal();this.automation.resumeAfter('menu');this.arrivalInteraction(id,true);return;}
  if(action==='interact'||action.startsWith('interact:')){if(!this.menu)this.interact(action.startsWith('interact:')?action.slice(9):undefined);return;}
  if(action==='close'){this.workshopSelection=undefined;this.session.endMerchantVisit();if(this.menu==='confirm-new'){this.click('cancel-new');return;}if(this.returnToMainMenu){this.open('title');return;}if(this.session.state.dialogue)return;discardCombatSkillPreview(this.session);const preserveAutomation=this.menu==='automation',interactionId=this.menu.startsWith('interaction:')?this.menu.slice(12):undefined,completedInteraction=!!interactionId&&this.world.area.objects.some(o=>o.id===interactionId&&this.session.interactionAvailability(o).completed),cancelInteraction=!!interactionId&&!completedInteraction||this.menu.startsWith('campaign-prerequisites:');this.pagePreparationRevision++;this.preparingPage=false;this.menu='';this.clearInput(false);if(!preserveAutomation)this.automation.resumeAfter('menu');if(cancelInteraction&&!this.automation.deferInteraction(interactionId))this.automation.pause('manual');this.modalKey='';this.hud.clearModal();return;}
  if(action.startsWith('choice:')){
   const current=this.session.state.dialogue,dialogue=current?.id,choice=action.slice(7);
   if(choice==='reveal'&&this.d20Panel.busy)return;
   if(dialogue===VAULT_ROLL&&!this.d20Panel.finished(guildRollView(this.session)?.id??''))return;
   if(dialogue===ROLL&&!this.d20Panel.finished('guild:'+this.session.state.bounty?.serial))return;
   const before=questBalance(this.session.state),source=this.session.state.dialogue?.speaker??'';
   const events=this.session.choose(choice);
   const carried=current?.id===VAULT_ROLL?this.dialogueGold.get(current)??0:0;
   const result=this.session.state.dialogue,held=carried+pendingGold(this.session.state)-before.held;
   if(result&&held>0)this.dialogueGold.set(result,held);
   this.receiptForInteraction(before,events,source);
   this.process(events);this.save();
   if(!this.session.state.dialogue){
    this.automation.resumeAfter('dialogue');
    const object=dialogue?.startsWith('campaign:')?this.world.area.objects.find(o=>o.action==='campaign_event'&&o.eventId===dialogue.slice(9)):
     dialogue?.startsWith('chapter2:')?this.world.area.objects.find(o=>o.action==='campaign_event'&&CAMPAIGN_EVENTS[o.eventId??'']?.chapterTwoAction===dialogue.slice(9)):undefined;
    if(choice==='cancel:campaign'||choice==='later'){this.menu='';if(!this.automation.deferInteraction(object?.id))this.automation.pause('manual');}
    else if(!this.menu&&object&&this.session.interactionAvailability(object).completed&&this.automation.mode!=='quest'){this.menu='interaction:'+object.id;this.automation.pause('menu');}
   }
   this.modalKey='';this.renderModal();return;
  }
  if(action==='cancel-new'){this.restartError='';this.open(this.returnToMainMenu?'title':'pause');return;}
  if(action==='new'){
   this.restartError='';
   try{
     const catalog=(this.quickReturn?.store??this.store).catalog(),oldest=replacementText(catalog);
     if(!catalog.recovery&&oldest)this.restartError=startMenuText('evict')+'\n'+oldest;
    }
   catch{/* Explicit restart will check storage again before changing either live slot. */}
   this.open('confirm-new');return;
  }
  if(action==='confirm-new'){
   if(this.menu!=='confirm-new')return;
   // A distinct seed also gives cartography a fresh exploration namespace.
   let seed=Date.now()%2147483646;
   if(seed+1===this.session.state.seed)seed=(seed+1)%2147483646;
   const fresh=new GameSession(seed,this.query);fresh.enter(getArea('S01-T1'));
   const normal=this.quickReturn?.store??this.store;
   if(normal.titleChanged()){this.refreshTitleJourney('普通存档已变化，请重新选择。',true);return;}
   fresh.state.achievements=achievementProgress((this.quickReturn?.session??this.session).state);
   const r=normal.startFresh(fresh);
   if(!r.ok){this.restartError=r.error||'新旅程未创建，请重试。';this.modalKey='';this.renderModal();return;}
   this.store=normal;this.quickReturn=undefined;this.rememberJourney('');
   this.startupPreference.remember(this.platform,fresh.state);
   this.hasJourney=true;this.restartError='';this.returnToMainMenu=false;this.automation.stop();this.bossTravelArea='';this.trackedTaskId=undefined;
   this.hud.clearEquipmentPickups();this.hud.setGuidance(null);this.toast='';this.toastTime=0;this.page=0;this.merchant='';this.combatAudio?.clear();
   this.session=fresh;this.saved='已保存 ✓';this.autosave.committed(true);this.syncAchievements();this.startOpening();this.music?.start();
   if(r.warning)this.say(r.warning,8);void this.reloadJourney();return;
  }
  if(action==='retry'){this.menu='';this.process(this.session.retry());this.modalKey='';return;}
  if(action==='rest'){const ok=this.session.rest();this.say(ok?'已在检查点休整，生命、职业资源、各类药水已补满。':'在安全检查点旁才能休整。');this.save();this.modalKey='';this.renderModal();return;}
  if(action==='next'||action==='previous'){const pages=Math.max(1,Math.ceil(Object.keys(this.session.state.inventory).filter(id=>this.session.state.inventory[id]>0).length/6));this.page=Math.min(pages-1,Math.max(0,this.page+(action==='next'?1:-1)));this.modalKey='';this.renderModal();return;}
  if(action.startsWith('equip:')){const [,id,slot]=action.split(':');void this.equipPrepared(id,slot);return;}
  if(action.startsWith('unequip:')){const [,id,slot]=action.split(':');void this.equipPrepared(id,slot,false,true);return;}
  if(action.startsWith('service-go:')){const [,id,item]=action.split(':'),service=SHOP_SERVICES[id];if(!service)return;const known=service.public||this.session.state.discoveredMerchants.includes(id)||this.session.state.flags['visited:'+service.area],area=AREAS[service.area],object=area?.objects.find(o=>o.id===service.objectId);if(known&&object&&playableArea(service.area))void this.startNavigation({area:service.area,point:object,label:object.label,objectId:object.id},item&&EQUIPMENT[item]&&this.session.state.inventory[item]>0?{merchant:id,item}:undefined);return;}
  if(action==='wallet-claim'){
   const gold=this.session.claimPendingGold(),next=this.menu;
   if(this.save()&&gold){
    this.presentSummary({title:rewardLabels.collected,items:materials({gold}),scene:'vault',
     actions:[{label:rewardLabels.back,action:'reward-return',onClick:()=>this.open(next)}]});return;
   }
   this.modalKey='';this.renderModal();return;
  }
  if(action.startsWith('shop-buy:')){if(!this.menu.startsWith('shop'))return;const [,product,count,...token]=action.split(':'),q=this.session.trading.quote(this.merchant,product,Number(count)),ok=this.session.trading.buy(this.merchant,product,Number(count),token.join(':'));this.say(ok?'交易完成。':q.reason||tradingText('failed'));this.save();this.menu='shop';this.modalKey='';this.renderModal();return;}
  if(action.startsWith('buy:')){const ok=this.session.buy(this.merchant,action.slice(4));this.say(ok?'交易完成。':'金币、容量或库存不足。');this.save();this.modalKey='';this.renderModal();return;}
  if(action.startsWith('spirit-page:')||action.startsWith('spirit-confirm:')||action.startsWith('spirit-commit:')){
   if(this.trainingRange||this.mainMenuActive||this.failure||this.hud.portrait||this.loading||this.session.state.opening.step!=='complete')return;
   if(action.startsWith('spirit-commit:')){
    if(this.menu!==action.replace('spirit-commit:','spirit-confirm:'))return;
    this.menu=commitSpirit(this.session,action,()=>this.save());this.modalKey='';this.renderModal();return;
   }
   if(Number(action.split(':')[3])===this.session.state.revision)this.open(action);
   return;
  }
  if(action.startsWith('pack:')){
   if(this.trainingRange||this.mainMenuActive||this.failure||this.hud.portrait||this.loading||this.session.state.dialogue)return;
   if(this.menu!=='inventory-maps'&&!this.menu.startsWith('inventory-chests'))return;
   const command=action.slice(5),before=pendingGold(this.session.state);
   this.process(this.session.backpackAction(command));this.save();
   const result=this.session.state.dialogue,held=pendingGold(this.session.state)-before;
   if(result&&held>0)this.dialogueGold.set(result,held);
   if(command.startsWith('track:')&&this.session.mercenaries.mapTarget()?.guildSiteId==='guild-map:'+command.slice(6)){
    this.automation.stop();this.guideTime=1;this.click('close');return;
   }
   this.modalKey='';this.renderModal();return;
  }
  if(action.startsWith('gifts:')||action.startsWith('gift-')){
   if(this.trainingRange||this.mainMenuActive||this.failure||this.hud.portrait||this.session.state.dialogue)return;
   if(action.startsWith('gifts:')){this.open(action);return;}
   const result=giftCommand(this.session,this.menu,action,()=>this.save());
   if(!result)return;
   if(result.failed||!result.resultMenu){
    this.say(this.saveWarning||welcomeText.failed);this.modalKey='';this.renderModal();return;
   }
   if(result.roll){
    this.workshopRoll=result.roll;this.modalKey='';this.renderModal();
    const target=result.resultMenu;
    this.predictPages([r=>r.page(this.session,target,'',-1)],0);
    return;
   }
   this.open(result.resultMenu);return;
  }
  if(action.startsWith('pet-commit:')){
   if(!isPetMenu(this.menu)||this.failure||this.trainingRange||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active)return;
   const request=petCommitRequest(action);if(!request)return;
   const quote=this.session.pets.quote(request.action),ok=this.session.pets.commit(request.action,request.token);
   if(ok){if(this.save())this.say(petUiText('action.saved'));}else this.say(quote.reason||petUiText('action.failed'));
   this.open(ok&&request.action.kind==='adopt'?'pets':petActionReturnMenu(request.action));return;
  }
  if(/^gem-(open|socket|remove|synthesize|convert|transfer|recycle|claim):/.test(action)){
   if(this.loading||this.failure||this.session.state.dialogue||this.session.state.dice.active||!this.menu.startsWith('gems:')&&!this.menu.startsWith('gem-')&&this.menu!=='gems')return;
   const parts=action.split(':'),kind=parts[0],item=parts[1];let ok=false,reason='',next='gems:'+item;
   if(kind==='gem-open'){const hole=Number(parts[2]),token=parts.slice(3).join(':'),q=this.session.gems.open(item,hole);reason=q.reason;ok=this.session.gems.openSocket(item,hole,token);}
   else if(kind==='gem-socket'){const hole=Number(parts[2]),stat=parts[3] as GemStat,tier=Number(parts[4]),token=parts.slice(5).join(':'),q=this.session.gems.inset(item,hole,stat,tier);reason=q.reason;ok=this.session.gems.inlay(item,hole,stat,tier,token);}
   else if(kind==='gem-remove'){const hole=Number(parts[2]),token=parts.slice(3).join(':'),q=this.session.gems.remove(item,hole);reason=q.reason;ok=this.session.gems.extract(item,hole,token);}
   else if(kind==='gem-synthesize'){
    if(!this.menu.startsWith('gem-synthesis-preview:'))return;
    const stat=parts[2] as GemStat,tier=Number(parts[3]),token=parts.slice(4).join(':');
    const q=this.session.gems.synthesis(stat,tier);
    if(this.session.gems.synthesize(stat,tier,token)){
     const ledger=this.session.state.gems.transactions,t=ledger[ledger.length-1];
     this.showWorkshopRoll(t.request,t.score!,`gem-synthesis-result:${item}:${t.request}`,gemText('synthesis.viewResult'));
     return;
    }
    reason=q.reason;next=`gem-synthesis-preview:${item}:${stat}:${tier}`;
   }
   else if(kind==='gem-convert'){const stat=parts[2] as GemStat,token=parts.slice(3).join(':'),q=this.session.gems.exchange(stat);reason=q.reason;ok=this.session.gems.convert(stat,token);next='gem-exchange:'+item;}
   else if(kind==='gem-transfer'){const to=parts[2],token=parts.slice(3).join(':'),q=this.session.gems.transfer(item,to);reason=q.reason;ok=this.session.gems.inherit(item,to,token);next=ok?'gems:'+to:`gem-transfer-preview:${item}:${to}`;}
   else if(kind==='gem-recycle'){const token=parts.slice(2).join(':'),q=this.session.gems.reclaim(item);reason=q.reason;ok=this.session.gems.recycle(item,token);}
   else if(kind==='gem-claim'){const token=parts.slice(2).join(':'),q=this.session.gems.claimPending();reason=q.reason;ok=this.session.gems.claimPendingReward(token);}
   if(ok){
    if(this.save()){
     const tx=this.session.state.gems.transactions,claim=kind==='gem-claim'&&tx[tx.length-1]?.claim;
     if(claim){
      this.presentSummary({title:rewardLabels.collected,scene:'forge',items:[...gemBank(claim.bank),...materials(claim)],
       actions:[{label:rewardLabels.back,action:'reward-return',onClick:()=>this.open(next)}]});return;
     }
     this.say(gemText('action.saved'));
    }
   }else this.say(reason||gemText('action.failed'));
   this.open(next);return;
  }
  if(action==='dismantle-cancel'&&this.menu.startsWith('dismantle-preview:')){
   const [,,id,origin]=this.menu.split(':');this.open(origin==='inventory'?'inventory':'dismantle:'+id);return;
  }
  if(action.startsWith('dismantle-submit:')){
   if(this.loading||this.failure||!this.menu.startsWith('dismantle-preview:')||this.session.state.dialogue||this.session.state.dice.active)return;
   const [,previewMode,previewId,origin]=this.menu.split(':'),[,rawMode,id,...tokenParts]=action.split(':');
   if(rawMode!==previewMode||id!==previewId)return;
   const mode=rawMode as DismantlingMode,q=this.session.cultivation.dismantling(id,mode),ok=this.session.cultivation.dismantle(id,mode,tokenParts.join(':'));
   const next=origin==='inventory'?'inventory':'dismantle:'+q.id;
   if(ok&&this.save()){
    this.presentSummary({title:rewardLabels.dismantled,scene:'forge',source:'已分解 '+q.count+' 件装备',
     items:Object.entries(q.materials).map(([tier,quantity])=>({icon:rewardArt('stone'),label:materialName(Number(tier)),quantity})),
     actions:[{label:'返回',action:'reward-return',onClick:()=>this.open(next)}]});return;
   }
   if(!ok)this.say(q.reason||equipmentText('dismantle.stale'));
   this.open(next);return;
  }
  if(action==='dismantle-info')return;
  if(action.startsWith('forge-stone-synthesize:')){if(this.menu!=='forge-materials')return;const parts=action.split(':'),tier=Number(parts[1]),token=parts.slice(2).join(':'),q=this.session.cultivation.synthesis(tier),ok=this.session.cultivation.synthesize(tier,token);if(ok&&this.save()){
   this.presentSummary({title:rewardLabels.crafted,scene:'forge',source:rewardLabels.stone,items:[{icon:rewardArt('stone'),label:materialName(tier+1)}],
    note:'消耗 '+materialName(tier)+' ×3 · 金币 ×'+q.gold,actions:[{label:rewardLabels.again,action:'reward-return',onClick:()=>this.open('forge-materials')}]});return;
  }
  if(!ok)this.say(q.reason||'材料已变化，请重新确认。');this.open('forge-materials');return;}
  if(action.startsWith('forge-submit:')){
   if((this.menu!=='forge'&&!this.menu.startsWith('forge-'))||this.failure||this.session.state.dice.active||this.session.state.dialogue)return;
   const [,id,token]=action.split(':'),q=this.session.forging.enhancement(id);
   if(this.session.forging.enhance(id,token)){
    const state=this.session.state,ledger=state.forging.transactions,t=ledger[ledger.length-1],roll=itemForgingView(state,q.id)!.lastRoll!;
    this.showWorkshopRoll(t.request,roll.score,'forge-result:'+q.id,'查看强化结果');
   }else{
    this.say(q.reason||'状态已变化，请重新确认强化费用。');
    this.open('forge-item:'+id);
   }
   return;
  }
  if(action.startsWith('forge-inherit:')){const [,from,to,token]=action.split(':');if(this.menu!==`forge-transfer:${from}:${to}`)return;const q=this.session.forging.transfer(from,to),ok=this.session.forging.inherit(from,to,token);this.say(ok?'强化经验已传承，原装备与强化记录保留。':q.reason||'状态已变化，请重新确认传承费用。');this.open(ok?'forge-item:'+to:`forge-transfer:${from}:${to}`);return;}
  if(action==='forge-info')return;
  if(action.startsWith('map-travel:')){void this.travelToArea(action.slice(11));return;}
  if(action.startsWith('atlas:')){this.open(action);return;}
  this.page=0;this.open(action);
 }
 private async prepareSkillDebugEffects(){
  const session=this.session,actors=this.actors,effects=this.effects;
  // The range changes loadouts outside the normal equipment flow. Prepare the
  // same weapon and family assets before allowing another cast or menu action.
  this.loading=true;this.hud.clearModal();this.loadingScreen?.show(-1,trainingText('preparingSkills'));
  try{
   if(actors instanceof Actors||actors instanceof Player3DActors)await actors.preparePlayerWeapon(session.state.equipment.weapon);
   if(this.destroyed||this.session!==session||this.actors!==actors||this.effects!==effects)return;
   actors?.update(session,0,false,true);await effects?.prepareEquipment(session);
  }catch(error){
   console.warn('[Chapter] Skill debug resource load failed',error);
   if(!this.destroyed&&this.session===session)this.skillEffectDebug.preparationFailed();
  }finally{
   if(!this.destroyed&&this.session===session&&this.effects===effects){this.loading=false;this.loadingScreen?.hide();this.modalKey='';this.renderModal();}
  }
 }
 private async equipPrepared(id:string,slot?:string,automatic=false,remove=false){
  const d=EQUIPMENT[id];if(!d||d.kind==='spell'||this.equipmentPreparing)return;
  const actors=this.actors,session=this.session;this.equipmentPreparing=true;recordEquipmentPreparing(session,id);this.modalKey='';this.renderModal();
  try{
   const removal=remove?session.equipmentRemoval(id,slot as EquipmentSlot):undefined;
   const nextWeapon=remove?removal?.replacement:session.equipmentChange(id,slot).available&&d.slot==='weapon'?id:undefined;
   if(nextWeapon&&(actors instanceof Actors||actors instanceof Player3DActors))await actors.preparePlayerWeapon(nextWeapon);
   if(this.destroyed||this.actors!==actors||this.session!==session)return;
   if(automatic){const automaticChange=this.automation.autoEquipmentChange(session,id,slot as EquipmentSlot);if(!automaticChange?.available||automaticChange.slot!==slot)return;}
   const change=session.equipmentChange(id,slot),current=remove?session.equipmentRemoval(id,slot as EquipmentSlot):undefined;
   const ok=remove?!!current?.available&&current.replacement===nextWeapon&&session.unequip(id,slot as EquipmentSlot):session.equip(id,slot);
   if(ok){this.save();actors?.update(session,0,false,true);await this.effects?.prepareEquipment(session);}
   if(this.destroyed||this.actors!==actors||this.session!==session)return;
   const message=ok?equipmentText(remove?'remove.done':'notice.equipped',{name:d.name}):current?.reason||equipmentChangeReason(change);
   recordEquipmentChange(session,id,message);this.say(message,4,ok?qualityFeedbackRole(d.quality):'text.normal');this.modalKey='';this.renderModal();
  }catch(error){if(!this.destroyed&&this.session===session){const message=equipmentText('notice.loadFailed');recordEquipmentChange(session,id,message);this.say(message,6);}}
  finally{this.equipmentPreparing=false;recordEquipmentPreparing(session);if(!this.destroyed&&this.session===session){this.modalKey='';this.renderModal();}}
 }
 private async applyProfessionPrepared(){
  if(this.menu!=='profession'||this.equipmentPreparing)return;const session=this.session,v=professionPreview(session);if(v.busy)return;
  const change=session.combatLoadoutChange(v.family,v.weapon);if(!change.available||!change.weapon||change.token!==v.token){professionBusy(session,false,change.reason);this.modalKey='';this.renderModal();return;}
  const actors=this.actors;professionBusy(session,true);this.equipmentPreparing=true;this.modalKey='';this.renderModal();
  try{
   if(session.state.equipment.weapon!==change.weapon&&(actors instanceof Actors||actors instanceof Player3DActors))await actors.preparePlayerWeapon(change.weapon);
   if(this.destroyed||this.session!==session||this.actors!==actors||this.menu!=='profession')return;
   const ok=session.applyCombatLoadout(change.family,change.weapon,change.token);
   if(ok){actors?.update(session,0,false,true);await this.effects?.prepareEquipment(session);if(this.destroyed||this.actors!==actors||this.session!==session)return;this.save();this.say(pt('profession.saved'));}
   professionBusy(session,false,pt(ok?'profession.saved':'profession.stale'));
  }catch{professionBusy(session,false,pt('profession.failed'));}
  finally{this.equipmentPreparing=false;professionBusy(session,false,professionPreview(session).notice);if(!this.destroyed&&this.session===session){this.modalKey='';this.renderModal();}}
 }
 private preparePage(load:()=>Promise<void>,commit?:()=>void){
  const revision=++this.pagePreparationRevision,session=this.session;this.preparingPage=true;this.loadingScreen.coverPage();
  // Fast cache hits never flash a spinner or introduce an artificial delay.
  this.scheduleOnce(()=>{if(!this.destroyed&&revision===this.pagePreparationRevision&&this.preparingPage)this.loadingScreen.coverPage(true);},.15);
  void load().then(()=>{if(this.destroyed||revision!==this.pagePreparationRevision||session!==this.session)return;commit?.();this.preparingPage=false;this.loadingScreen.uncoverPage();this.modalKey='';this.renderModal();},error=>{if(this.destroyed||revision!==this.pagePreparationRevision)return;this.preparingPage=false;this.loadingScreen.uncoverPage();console.warn('[Chapter] Page prewarm failed',error);this.modalKey='';this.renderModal();});
 }
 private syncRedemptionSession(){
  if(!this.session||this.redemptionSession===this.session)return;
  if(this.hud)suspendRedemptionInput(this.hud);
  this.redemptionView=createRedemptionViewState();this.redemptionSession=this.session;
 }
 private pendingPressure=false;
 private predictionRevision=0;
 private predictArea(id:string){
  const area=AREAS[id];
  if(!area||!this.flatMode||this.trainingRange||this.background||!this.preparationResources.canPredict)return;
  this.mapResources.predict(area,()=>({
   ...FlatActors.destinationArt(area.enemies),firstImage:FlatActors.firstImage
  }));
 }
 private previewWaypoint(id:string){
  const revision=++this.predictionRevision,game=this.session;
  this.scheduleOnce(()=>{
   if(this.destroyed||revision!==this.predictionRevision||this.session!==game||this.menu!=='journal'||this.loading)return;
   if(AREAS[id]&&game.fastTravelAvailability(AREAS[id]).available)this.predictArea(id);
  },.2);
 }
 /** One speculative batch at a time. Navigation, gameplay and foreground requests never wait on the queue. */
 private predictPages(tasks:((resources:PreparationResources)=>Promise<unknown>)[],delay=.22){
  const game=this.session,menu=this.menu,area=game.state.area,revision=this.pagePreparationRevision;
  const next=()=>{
   const resources=this.preparationResources;
   if(this.destroyed||this.background||this.loading||this.preparingPage||this.trainingRange||!resources.canPredict||
      revision!==this.pagePreparationRevision||this.session!==game||this.menu!==menu||game.state.area!==area)return;
   const task=tasks.shift();if(!task)return;
   void task(resources).catch(error=>console.warn('[Chapter] Artwork will retry on entry',error)).then(()=>{
    if(tasks.length&&!this.destroyed)this.scheduleOnce(next,.25);
   });
  };
  this.scheduleOnce(next,delay);
 }
 private warmCharacterSheet(){
  const game=this.session;
  this.predictPages([
   resources=>resources.characterSheet(game,-1),
   ...(!this.menu?[
    (resources:PreparationResources)=>resources.page(game,'inventory','',-1),
    (resources:PreparationResources)=>resources.atlas(game.state.area,-1),
   ]:[])
  ]);
 }
 private predictRelatedPages(menu:string){
  const game=this.session;
  if(menu==='attributes')this.predictPages(['profession','appearance','allocation:attributes'].map(page=>r=>r.page(game,page,'',-1)));
  else if(menu==='journal')this.predictPages([r=>r.atlas(game.state.area,-1),r=>r.commissions(-1)]);
  else if(menu==='allocation:attributes')this.predictPages([r=>r.page(game,'allocation:skills','',-1)],0);
  else if(menu==='profession'||menu==='allocation:skills')this.predictPages([r=>r.page(game,'checks','',-1)]);
  else if(menu.startsWith('interaction:')){
   const object=this.world.area.objects.find(o=>o.id===menu.slice(12));
   if(object?.merchant==='lorn'||object?.merchant&&SHOP_SERVICES[object.merchant]?.gems)this.predictPages([r=>r.workshop()]);
   if(object?.id===BOARD)this.predictPages([r=>r.commissions(-1)]);
  }
 }
 private closeOpening(){this.opening?.destroy();this.opening=undefined;}
 private startOpening(){
  this.clearInput(true,'menu');this.hud.collapseAutomation();this.sceneInteraction?.update(null,true);
  this.hud.clearModal();this.d20Panel.clear();
  this.closeOpening();this.opening=new OpeningPanel(this.hud,this.d20Panel,this.node);
  if(!this.hasJourney){
   try{
    if(this.store.catalog().entries.length||QUICK_TEST&&this.quickStore().catalog().entries.length)this.opening.restore='saves';
   }catch{/* Backup enumeration is optional for a new journey. */}
  }
  this.menu='opening';this.modalKey='';
 }
 private openingAction(command:string){
  const panel=this.opening,o=this.session.state.opening;
  if(!panel||panel.busy||panel.rolling)return;
  if(command==='restore'&&o.step==='appearance'&&!this.hasJourney){
   if(panel.restore==='saves'){
    this.readSavePanel();this.menu='saves';this.returnToMainMenu=true;this.renderModal();
   }
   return;
  }
  if(!panel.browse(o,command)){
   if(command==='claim'&&o.step==='result'){
    void this.equipOpeningWeapon(panel);return;
   }
   const before={...o},hadJourney=this.hasJourney;
   const enteredName=panel.readName();
   if(enteredName===null){this.modalKey='';this.renderModal();return;}
   if(!this.session.advanceOpening(command,enteredName))return;
   this.hasJourney=true;
   // A roll is durable before the die starts. A failed write retries the same seeded draw.
   if(!this.save()){
    this.hasJourney=hadJourney;this.session.state.opening=before;panel.error=this.saveWarning||'保存失败，请检查存储空间后重试';
   }else{
    panel.error='';panel.restore=undefined;
    if(command==='roll')panel.rolling=true;
    if(command==='profession')this.d20Panel.preload();
    if(command==='start'){
     if(!this.quickReturn)this.rememberJourney('');
     this.session.campaign.queueArrival();
     this.closeOpening();this.menu='';this.clearInput(false);this.hud.clearModal();this.warmCharacterSheet();
     this.welcomeNotice=this.session;
     this.automation.resumeAfter('menu');
     if(this.flatMode&&!this.trainingRange)this.mapResources.prefetch(id=>AREAS[id]);
    }
   }
  }
  this.modalKey='';this.renderModal();
 }
 private async equipOpeningWeapon(panel:OpeningPanel){
  const session=this.session,actors=this.actors,o=session.state.opening;
  if(!o.family||!o.score)return;
  const current=()=>!this.destroyed&&this.session===session&&this.actors===actors&&this.opening===panel;
  panel.busy=true;panel.error='';this.modalKey='';this.renderModal();
  try{
   const id=openingWeapon(o.family,o.score);
   if(actors instanceof Actors||actors instanceof Player3DActors){
    await actors.preparePlayerWeapon(id);
    if(!current())return;
    const player=actors instanceof Player3DActors?actors.player:actors;
    if(!await player.setPlayerHairstyle(o.hair))throw new Error('Hairstyle unavailable');
    if(!current())return;
    this.refreshHairstylePortrait();
   }else rememberHairstyle(o.hair);
   if(!session.claimOpeningWeapon())throw new Error('Opening equipment unavailable');
   actors?.update(session,0,false,true);
   await this.effects?.prepareEquipment(session);
   if(!current())return;
   if(!this.save())panel.error='保存失败，开始冒险时将再次保存';
  }catch(error){
   console.warn('[Opening] Failed to prepare equipment',error);panel.error='装备载入失败，请重试';
  }finally{
   panel.busy=false;
   if(current()){this.modalKey='';this.renderModal();}
  }
 }
 private get mainMenuActive(){return this.menu==='title'||this.menu==='confirm-new'||this.returnToMainMenu;}
 private readSavePanel(prefer?:SavePanelState['selected'],notice?:string,error=false){
  // Keep each revision stamp with its own entries. Both stores use 'current'
  // and may have identical backup names.
  const rows:NonNullable<SavePanelState['rows']>=[];
  let readable=false;
  const add=(store:SaveStore)=>{
   const catalog=store.catalog();
   for(const entry of catalog.entries)rows.push({entry,catalog});
   readable=true;
  };
  try{add(this.store);}catch{error=true;notice=startMenuText('readError');}
  if(QUICK_TEST){
   try{add(this.quickReturn?.store??this.quickStore());}catch{error=true;notice=startMenuText('readError');}
  }
  rows.sort((a,b)=>Number(b.entry.current)-Number(a.entry.current)||(!a.entry.current?b.entry.time-a.entry.time:0));
  const selected=rows.find(row=>row.catalog.quick===prefer?.catalog.quick&&row.entry.id===prefer.entry.id)??rows[0];
  this.savePanel={rows:readable?rows:undefined,selected,notice,error};
  this.modalKey='';
 }
 private refreshTitleJourney(notice:string,error=false){
  const normal=this.quickReturn?.store??this.store,loaded=normal.load(this.query);
  const quick=normal.recoveryRequired?undefined:this.readLastQuick(!!loaded.session);
  if(quick){
   const session=loaded.session??new GameSession(Date.now()%2147483646,this.query);
   if(!loaded.session)session.enter(getArea('S01-T1'));
   this.quickReturn={session,store:normal,has:!!loaded.session,saved:'',title:true,auto:false};
  }else this.quickReturn=undefined;
  this.store=quick?.store??normal;
  if(!error)this.rememberJourney(quick?chartId(quick.session.state):'');
  this.readSavePanel(undefined,notice,error);
  void this.switchJourney(quick?.session??loaded.session,loaded.warning,true);
 }
 private savePanelAction(action:string){
  const state=this.savePanel,{rows,selected}=state;
  if(action==='close'){
   if(!state.confirm){
    this.savePanel={};
    if(this.opening||!this.store.recoveryRequired&&this.session.state.opening.step!=='complete'){
     this.returnToMainMenu=false;this.startOpening();this.renderModal();
    }else this.open('title');
    return;
   }
   state.confirm=undefined;
  }else if(action==='saves:refresh')this.readSavePanel(selected);
  else if(!rows)return;
  else if(action.startsWith('saves:pick:')&&!state.confirm){
   const row=rows[Number(action.slice('saves:pick:'.length))];if(!row)return;
   state.selected=row;state.notice=undefined;state.error=false;
  }else{
   if(!selected)return;
   const {entry:item,catalog}=selected;
   const command:SaveCommand|undefined=action==='saves:confirm'?state.confirm:
    action==='saves:load'?'load':action==='saves:copy'?'copy':action==='saves:delete'?'delete':undefined;
   if(!command||state.confirm&&action!=='saves:confirm'||command!=='delete'&&!item.detail)return;
   if(command==='copy'&&(!item.current||catalog.recovery||catalog.backedUp))return;
   if(!state.confirm&&!(command==='load'&&item.current)){
    state.confirm=command;this.modalKey='';this.renderModal();return;
   }
   const active=catalog.quick===!!this.quickReturn;
   const store=active?this.store:this.quickReturn?.store??this.quickStore();
   const result=store.manage(command,item.id,catalog.stamp,this.query);
   if(!result.ok)this.readSavePanel(selected,result.error,true);
   else if(result.session){
    if(catalog.quick)this.quickReturn??=this.captureJourney();
    else this.quickReturn=undefined;
    this.store=store;
    void this.switchJourney(result.session,result.warning);return;
   }else if(command==='delete'&&item.current){
    this.refreshTitleJourney(startMenuText('removed'));return;
   }else this.readSavePanel(selected,startMenuText(command==='copy'?'copied':'removed'));
  }
  this.modalKey='';this.renderModal();
 }
 private async switchJourney(loaded:GameSession|null,warning?:string,stayInManager=false){
  if(!stayInManager)this.rememberJourney(loaded&&verification(loaded.state)?chartId(loaded.state):'');
  if(!this.store.recoveryRequired)this.startupPreference.remember(this.platform,loaded?.state);
  LocalCartography.flush(this.session);
  this.automation.stop();this.bossTravelArea='';this.trackedTaskId=undefined;
  this.hud.clearEquipmentPickups();this.hud.setGuidance(null);this.combatAudio?.clear();
  this.toast='';this.toastTime=0;this.saveWarning='';this.page=0;this.merchant='';this.closeOpening();
  this.achievementNotices.length=0;this.committedAchievements=[];
  this.hasJourney=!!loaded;this.session=loaded??new GameSession(Date.now()%2147483646,this.query);
  if(!loaded)this.session.enter(getArea('S01-T1'));
  else this.syncAchievements(true);
  this.saved=loaded?'已保存 ✓':'';this.autosave.committed(true);
  const start=!!loaded&&!stayInManager;
  if(start)this.savePanel={};
  this.menu=start?'title':'saves';this.returnToMainMenu=!start;
  await this.reloadJourney();
  if(this.destroyed||this.failure)return;
  if(start&&!this.background&&this.platform.auth.ready)this.click('begin');
  if(warning)this.say(warning,8);
 }
 private open(menu:string,equipment?:{slot?:string;id?:string}){
  if(this.menu==='opening')return;
  if(menu==='title'&&!this.mainMenuActive&&!this.save()&&!this.store.recoveryRequired)return;
  if((menu==='training-range'||menu==='training-maps')&&!this.trainingRange)return;
  if(menu==='worn-equipment')menu='inventory';
  if(this.redemptionView.savePending){this.menu='redemption:pending';this.modalKey='';this.renderModal();return;}
  if(menu!=='redemption'&&!menu.startsWith('redemption:')&&this.hud)suspendRedemptionInput(this.hud);
  const journalRequest=adventureJournalRoute(menu,chapterForArea(this.session?.state.area??'S01'));if(journalRequest){this.hud.requestJournal(journalRequest);menu='journal';}
  if(isPetMenu(menu)&&(!this.session?.pets.view().enabled||this.trainingRange))return;
  const forge=menu==='forge'||menu.startsWith('forge-'),gems=menu==='gems'||menu.startsWith('gems:')||menu.startsWith('gem-');
  const shop=menu==='shop'||menu.startsWith('shop:')||menu.startsWith('shop-');
  const counter=forge?this.session.forgingAvailability():gems?this.session.gemAvailability():shop?this.session.merchantAvailability(this.merchant):undefined;
  if(counter&&!counter.available){this.say(counter.reason);return;}
  if((forge||gems)&&this.workshopSelection?.merchant===this.session.activeMerchant){
   const id=this.workshopSelection.item;
   if(this.session.state.inventory[id]>0&&(menu==='forge'||menu==='gems'))menu=(forge?'forge-item:':'gems:')+id;
   this.workshopSelection=undefined;
  }
  if(!counter){
   this.session?.endMerchantVisit();
   const destination=this.workshopSelection&&SHOP_SERVICES[this.workshopSelection.merchant];
   if(menu!=='interaction:'+destination?.objectId)this.workshopSelection=undefined;
  }
  this.pagePreparationRevision++;this.preparingPage=false;this.loadingScreen?.uncoverPage();
  if(menu==='title')this.returnToMainMenu=false;else if(this.menu==='title')this.returnToMainMenu=true;
  if(isBackpackPage(menu)&&!isBackpackPage(this.menu)&&!this.menu.startsWith('dismantle'))beginEquipmentVisit(this.session);
  if(equipment?.slot)selectEquipmentSocket(this.session,equipment.slot);
  if(equipment?.id)inspectEquipmentInBag(this.session,equipment.id);
  const skill=menu.startsWith('allocation-skill:')?menu.slice(17):undefined;
  if(skill)menu='allocation:skills';
  const allocating=menu.startsWith('allocation:'),inAllocation=this.menu.startsWith('allocation:');
  const browseAllocation=allocating&&(inAllocation||this.menu==='checks'||this.menu==='attributes');
  if(allocating&&(!inAllocation||skill))beginAllocation(this.session,skill);
  if(menu&&this.automation.destination?.bossKey)this.automation.pauseNavigation();
  this.hud.collapseAutomation();this.clearInput(true,'menu');if(!menu)this.automation.resumeAfter('menu');
  if(menu==='inventory'||menu==='equipment'||menu==='appearance'||menu==='profession'||menu.startsWith('allocation:'))this.session?.prepareEquipmentChange();
  if(menu)this.sceneInteraction?.update(null,true);this.menu=menu;this.modalKey='';
  // Browsing the two allocation tabs only changes a preview. Applying a plan saves separately.
  if(!browseAllocation||this.session.dirty||this.saveWarning)this.save();
  if(this.session&&this.preparationResources?.needs(menu)){
   this.preparePage(async()=>{
    const page=this.preparationResources.page(this.session,menu,this.merchant);
    const family=skill&&COMBAT_SKILLS[skill]?.style;
    if(family&&family!==this.session.state.combat.family){
     await Promise.all([page,this.preparationResources.family(this.session,family)]);
    }else if(menu==='journal'){
     const resumed=this.hud.resumedJournalIllustration(this.session);
     if(!resumed&&journalRequest?.mode!=='map')return page;
     const atlas=resumed?this.preparationResources.atlasArtwork(resumed):this.preparationResources.atlas(journalRequest?.area??this.session.state.area);
     await Promise.all([page,atlas.catch(error=>console.warn('[Chapter] Atlas artwork will retry on entry',error))]);
    }else await page;
   },()=>this.predictRelatedPages(menu));
  }else{this.renderModal();this.predictRelatedPages(menu);}
 }
 private showWorkshopRoll(request:string,score:number,resultMenu:string,label:string){
  this.workshopRoll={request,score,resultMenu,label};
  this.save();this.modalKey='';this.renderModal();
 }
 private renderModal(){
  if(!this.hud||this.destroyed)return;
  this.syncRedemptionSession();
  if(this.menu!=='redemption'&&!this.menu.startsWith('redemption:'))suspendRedemptionInput(this.hud);
  if(this.authPromptVisible&&this.platform?.auth.state.status!=='failed'){this.authPromptVisible=false;this.hud.clearModal();this.modalKey='';}
  if(this.updatePromptVisible){const u=this.platform.updates,key='update:'+u.status+u.message;this.loadingScreen?.hide();this.dicePanel?.clear();if(this.modalKey!==key){this.modalKey=key;this.hud.show('游戏更新',u.message,u.ready?[{label:'保存并更新',action:'update:apply'},{label:'稍后',action:'update:later'}]:[]);}return;}
  if(this.startupFailure&&this.platform?.auth.ready){const key='startup:'+this.failure;if(this.modalKey!==key){this.modalKey=key;this.hud.show('暂时无法启程',this.failure+'\n本地进度已保留。',[{label:'重试载入',action:'resources:retry'}]);}return;}
  // Even an already authenticated launch awaits ensureAccess before bootWorld can draw.
  if(this.platform&&(!this.session||!this.platform.auth.ready)){
   if(this.preparingPage){this.pagePreparationRevision++;this.preparingPage=false;this.loadingScreen?.uncoverPage();}
   const state=this.platform.auth.state;
   if(state.status!=='failed'){
    // Keep the existing game/menu visible during foreground checks. Access
    // remains gated until the official host callback confirms the session.
    if(!this.session&&this.modalKey!=='auth:pending'){this.modalKey='auth:pending';this.loadingScreen?.show(-1);}
    this.loadingScreen?.update();
    return;
   }
   this.loadingScreen?.hide();this.dicePanel?.clear();this.authPromptVisible=true;const key='auth:'+state.status+state.message;
   if(this.modalKey!==key){this.modalKey=key;showLoginScreen(this.hud,state);}
   return;
  }
  if(this.preparingPage)return;
  if(!this.session)return;
  if(this.hud.portrait){if(this.modalKey!=='portrait'){this.hud.clearModal();this.modalKey='portrait';}return;}
  // The title raises the modal above other HUD layers. Mount it after the loading cover is removed.
  if(this.loading&&(this.menu==='title'||this.menu==='opening'||this.menu==='saves'))return;
  if(this.nameEditor){
   if(this.modalKey!=='name-editor'){this.modalKey='name-editor';this.nameEditor.render(this.hud);}
   return;
  }
  if(this.menu==='quick'&&this.quickPanel){
   if(this.modalKey!=='quick'){this.modalKey='quick';this.dicePanel?.clear();this.d20Panel.clear();this.quickPanel.render(this.hud);}
   else this.quickPanel.update();
   return;
  }
  if(this.menu==='saves'){
   if(this.modalKey!=='saves'){this.modalKey='saves';this.dicePanel?.clear();this.d20Panel.clear();showJourneySaves(this.hud,this.savePanel);}
   return;
  }
  if(this.menu==='opening'&&this.opening){
   if(this.modalKey!=='opening'){
    const state=this.session.state.opening,pending=this.opening.prepare(state);
    if(pending){this.preparePage(()=>pending);return;}
    this.modalKey='opening';this.opening.render(state);
    if(state.step==='guide'&&!state.topic)this.warmCharacterSheet();
   }
   return;
  }
  if(this.automationUnlock&&this.automationTime){
   const v=this.automationUnlock,t=this.automationTime,key=['automation-unlock',v.mode,v.busy,v.message,t.failure,t.savePending,Math.ceil(t.remainingSeconds),this.platform.rewardedVideo.availability].join('|');
   if(this.modalKey!==key){this.modalKey=key;this.dicePanel?.clear();renderAutomationUnlock(this.hud,t,this.platform.rewardedVideo,v);}return;
  }
  if(this.menu==='navigation-blocked'&&this.blockedNavigation){
   const {guide}=this.blockedNavigation,blockage=guide.blockage,body=journeyText('block.dialogue',{area:AREAS[guide.destination.area]?.name??guide.destination.area,reason:blockage?.reason??guide.detail,hint:blockage?.hint??journeyText('block.pathHint')}),key='navigation-blocked:'+guide.instruction+body;
   if(this.modalKey!==key){this.modalKey=key;this.hud.show(guide.instruction,body,[{back:true,label:journeyText('block.back'),action:'navigation-blocked:back'},{label:journeyText('block.quests'),action:'journey-current'}]);}return;
  }
  const s=this.session.state,d=s.dialogue;
  if((this.menu==='chief'||this.menu==='chief-loot')&&!this.loading&&!this.failure&&s.status!=='dead'){
   const key=[this.menu,this.hud.width,this.hud.height,this.hud.uiUnit].join('|');
   if(this.modalKey===key)return;
   this.modalKey=key;this.dicePanel?.clear();
   if(this.menu==='chief'&&this.challenge?.game===this.session){
    const c=this.challenge;this.d20Panel.clear();showChallenge(this.hud,this.session,c.id,c.difficulty,c.details);return;
   }
   if(this.menu==='chief-loot'&&this.chiefLoot?.game===this.session){this.chiefLoot.render(this.hud,this.d20Panel);return;}
   this.menu='';
  }
  if(this.menu==='reward-summary'&&this.rewardSummary&&!this.loading&&!this.failure&&s.status!=='dead'){
   if(this.modalKey!=='reward-summary'){this.modalKey='reward-summary';this.dicePanel?.clear();this.d20Panel.clear();showRewardPanel(this.hud,this.rewardSummary);}
   return;
  }
  if(this.menu==='boss-dice'&&this.bossDice){
   const request=this.bossDice,id=request.source;
   const key=`boss-dice|${id}|${request.stage}|${s.revision}|${this.hud.width}|${this.hud.height}`;
   if(this.modalKey!==key){
    this.modalKey=key;
    const dice=this.session.bossLoot.diceView(id);
    if(dice)showBossDice(this.hud,this.session,this.d20Panel,dice,request.stage,request.heldGold);
   }

   return;
  }
  // Simulation revision changes every frame. Empty gameplay has no menu data to refresh.
  if(!this.menu&&!d&&s.status!=='dead'&&!s.dice.active&&!this.loading&&!this.failure){
   if(this.modalKey!=='gameplay'){
    this.modalKey='gameplay';this.dicePanel?.clear();
    renderMenu(this.hud,this.session,'','',this.page,this.merchant,this.visited,this.saved);
   }
   return;
  }
  if(this.menu==='bosses'&&!d&&s.status!=='dead'&&!s.dice.active&&!this.loading&&!this.failure){
   if(this.modalKey!=='bosses'||!this.bossPanel?.valid){this.bossPanel=new BossPanel(this.hud,this.session,this.bosses,this.bossPanel?.selectedKey);this.modalKey='bosses';}
   return;
  }
  if(this.menu==='redemption'||this.menu.startsWith('redemption:')){
   const key=[this.menu,s.revision,this.redemptionView.savePending,this.redemptionView.saveFailure,this.redemptionView.feedback,this.hud.width,this.hud.height].join('|');
   if(this.modalKey!==key){this.modalKey=key;renderRedemptionMenu(this.hud,this.session,this.menu,this.redemptionView);}return;
  }
  const timedInteraction=this.menu.startsWith('interaction:')&&this.world.area.objects.some(o=>o.id===this.menu.slice(12)&&o.action==='growing_rematch');
  const workshop=this.workshopRoll;
  const key=[this.menu,d?.id,d?.text,s.status,this.loading,this.failure,this.page,s.revision,workshop?.request,timedInteraction?Math.floor(Date.now()/1000):''].join('|');
  if(this.modalKey===key)return;
  this.modalKey=key;
  this.hud.hairstyles=this.actors instanceof Player3DActors?this.actors.player.playerHairstyles():this.actors instanceof Actors?this.actors.playerHairstyles():[];
  const canPresent=!this.mainMenuActive&&!this.loading&&!this.failure,check=this.session.diceView();
  if(check&&canPresent){this.clearInput(true,'dice');this.dicePanel.show(check);return;}
  this.dicePanel?.clear();
  const vaultRoll=canPresent&&guildRollView(this.session);
  if(vaultRoll){
   this.clearInput(true,'dialogue');
   this.d20Panel.show(vaultRoll.id,vaultRoll.rolls[0],'choice:'+vaultRoll.action,mercenaryText('viewLoot'),undefined,
    vaultRoll.rolls.length>1?mercenaryText('pair'):vaultRoll.title,vaultRoll.rolls[1]);return;
  }
  if(d?.id===ROLL&&s.bounty&&canPresent){
   const b=s.bounty,draw=bountyRoll(s.seed,b,b.phase==='won'?'won':'paid'),roll=draw.second.length?draw.second:draw.first;
   this.clearInput(true,'dialogue');
   this.d20Panel.show('guild:'+b.serial,roll[0],'choice:claim',mercenaryText('claim'),undefined,mercenaryText(legendary(b.kind)?b.lucky&&!b.spiritRule?'triple':'double':b.lucky?'pair':'settle'),roll[1],roll[2],b.lucky&&roll.length>1);return;
  }
  if(workshop&&canPresent){
   const title=workshop.title??(workshop.resultMenu.startsWith('gem-synthesis-result:')?gemText('synthesis.title'):'装备强化');
   this.d20Panel.show(workshop.request,workshop.batch??workshop.score,'workshop-roll:result',workshop.label,undefined,title,workshop.second);return;
  }
  const treasure=canPresent?this.session.treasure.chestView():null;
  if(treasure?.stage==='roll'&&treasure.score!==null){
   const option=treasure.options[0];this.clearInput(true,'dialogue');
   this.d20Panel.show('treasure:'+treasure.chest.id,treasure.rolls[0],'choice:'+option.id,option.label,undefined,treasure.title,treasure.rolls[1]);return;
  }
  this.d20Panel.clear();
  if(canPresent&&d&&showGuildReward(this.hud,this.session,this.dialogueGold.get(d),isBackpackPage(this.menu))){this.clearInput(true,'dialogue');return;}
  if(treasure){
   this.clearInput(true,'dialogue');if(treasure.stage==='ready')this.d20Panel.preload();
   this.treasurePanel.show(treasure,getArea(s.area).name);return;
  }
  if(canPresent&&(this.menu==='forge'||this.menu.startsWith('forge-item:')||this.menu.startsWith('gem-synthesis-preview:')))this.d20Panel.preload();
  if(d)this.clearInput(true,'dialogue');
  if(this.trainingRange&&!this.loading&&this.menu==='training-maps'){renderTrainingMaps(this.hud,this.trainingRange);return;}
  if(this.trainingRange&&(this.menu==='training-range'||s.status==='dead')){renderTrainingRange(this.hud,this.trainingRange);return;}
  if(this.skillDebugAvailable&&this.menu==='skill-effect-debug'&&!d&&s.status!=='dead'){this.skillEffectDebug.render(this.hud,this.session,!!this.trainingRange);return;}
  const conversation=this.npcConversation();
  const speaker=conversation&&this.actors?.enemyHeadPoint(conversation.actorId);
  const {right,worldPosition}=this.camera.node;
  const side=speaker?((speaker.x-worldPosition.x)*right.x+(speaker.y-worldPosition.y)*right.y+(speaker.z-worldPosition.z)*right.z>=0?'left':'right'):undefined;
  renderMenu(this.hud,this.session,this.menu,this.failure,this.page,this.merchant,this.visited,this.saved,this.platform.updates.ready,this.platform.auth.state.status==='guest',{musicLabel:this.music?.label,combatAudioEnabled:this.combatAudio?.enabled},this.skillDebugAvailable,{canContinue:this.hasJourney,recoveryRequired:this.store.recoveryRequired,fromTitle:this.returnToMainMenu,restartError:this.restartError},side);
 }
 /** TapTap release only. Stop and ordinary navigation remain immediate;
  * only starting/resuming the two shared paid modes gates.
  */
 private handleAutomationUnlock(action:string):boolean {
  if(!this.automationAdsEnabled)return false;
  const view=this.automationUnlock;
  if(view){
   if(view.busy)return true;
   if(action==='automation-ad:watch'){void this.watchAutomationVideo();return true;}
   if(action==='automation-ad:retry'){this.automationTime?.retry();view.message='';this.modalKey='';this.renderModal();return true;}
   if(action==='automation-ad:start'){
    if(!this.automationTime?.ready||this.automationTime.remainingMs<=0)return true;
    this.automationUnlock=undefined;this.menu='';this.modalKey='';this.hud.clearModal();this.click('auto:'+view.mode);return true;
   }
   if(action==='automation-ad:cancel'||action==='close'){
    this.automationUnlock=undefined;this.menu='';this.modalKey='';this.hud.clearModal();this.automation.pause('ad-time');return true;
   }
   return true;
  }
  if(this.failure||this.hud.portrait||this.trainingRange||this.session.state.status==='dead'||this.session.state.dialogue||this.session.state.dice.active||this.campaignView?.active||this.menu&&this.menu!=='navigation'&&this.menu!=='automation')return false;
  const command=action.startsWith('auto:')?action.slice(5):'';
  const mode=command==='idle'||command==='bounty'?command:command==='quest'||command==='battle'?'quest':command==='resume'&&this.automation.mode!=='manual'?this.automation.mode:undefined;
  if(!mode)return false;
  // Clicking the currently running mode is Stop, even if its last frame expired.
  if(command!=='resume'&&this.automation.mode===mode&&!this.automation.paused)return false;
  const time=this.automationTime??(this.automationTime=new AutomationTimeBank(this.platform));
  if(time.ready&&time.remainingMs>0)return false;
  this.hud.collapseAutomation();this.clearInput(true,'ad-time');
  this.automationUnlock={mode,busy:false,message:''};this.menu='automation-unlock';this.modalKey='';this.renderModal();return true;
 }
 private async watchAutomationVideo(){
  if(!this.automationAdsEnabled)return;
  const view=this.automationUnlock,time=this.automationTime,video=this.platform.rewardedVideo;
  if(!view||view.busy||!time?.ready||time.remainingMs>0||video.availability!=='available')return;
  const expectedGrant=time.nextGrant;
  view.busy=true;view.message='';this.clearInput(true,'ad-time');this.music?.setSuspended(true);this.combatAudio?.setSuspended(true);this.modalKey='';this.renderModal();
  try{
   const result=await video.show();
   if(this.destroyed||this.automationUnlock!==view)return;
   if(result==='completed'){
    const granted=time.grantCompletedVideo(expectedGrant);
    view.message=granted?automationAdText('completed'):time.savePending?'':automationAdText('failed');
   }else view.message=automationAdText(result==='skipped'?'skipped':result==='interrupted'?'interrupted':'failed');
  }finally{
   view.busy=false;
   if(!this.destroyed){this.music?.setSuspended(this.background);this.combatAudio?.setSuspended(this.background);this.modalKey='';if(!this.background)this.renderModal();}
  }
 }
 private advanceAutomationTime(seconds:number,running:boolean){
  if(!this.automationAdsEnabled)return;
  const time=this.automationTime;if(!time)return;
  if(!running){time.flush();return;}
  if(time.consume(seconds))return;
  const message=automationAdText(time.failure||'expired');
  this.automation.pause('ad-time',message);this.clearInput(false);this.say(message,6);
 }
 private controlForKey(code:number):string|undefined {
  const slots:Record<number,string>={[KeyCode.KEY_Q]:'combat0',[KeyCode.KEY_E]:'combat1',[KeyCode.KEY_R]:'combat2',[KeyCode.KEY_T]:'combat3',[KeyCode.DIGIT_1]:'combat0',[KeyCode.DIGIT_2]:'combat1',[KeyCode.DIGIT_3]:'combat2',[KeyCode.DIGIT_4]:'combat3',[KeyCode.KEY_G]:'ultimate'};
  return slots[code];
 }
 private skillForControl(control:string|null){
  const combat=this.session?.state.combat;if(!combat||!control)return null;
  const id=control==='ultimate'?combat.ultimate:control.startsWith('combat')?combat.activeSlots[Number(control.slice(6))]:null;
  const def=id?COMBAT_SKILLS[id]:null,rank=id?allocatedSkillRank(this.session.state.progression,id):null;
  return def&&rank?{id:id!,def,rank}:null;
 }
 private beginAim(control:string){
  this.takeControl();this.pendingSkill=null;
  const info=this.skillForControl(control),view=info?this.session.combatSkillStatus(info.id):undefined;
  if(!info||!view?.ready){this.say(!view?.unlocked?'尚未达到技能解锁等级':!view.compatible?skillWeaponRequirement(info.def):!view.resourceEnough?`${resourceProfile(this.session.state).name}不足，需要${view.resourceCost}点；可普攻或使用药水`:'技能冷却或释放间隔中');return false;}
  this.aiming=control;this.aimGesture=null;this.manualSkillAim=this.hud.skillAimMode==='manual';
  const p=this.session.state.player,self=!info.def.offensive||info.def.targetingMode==='self'||info.rank.geometry?.kind.startsWith('self');
  if(self)this.aimTarget={x:p.x,z:p.z};
  // The first preview or release resolves auto aim against the current world.
  else if(!this.manualSkillAim)this.aimTarget=undefined;
  else if(this.session.state.time-this.lastAimTime>=5||!this.aimTarget){
   this.aimTarget={x:p.x+Math.sin(p.angle)*info.rank.castRangeMetres*.72,z:p.z+Math.cos(p.angle)*info.rank.castRangeMetres*.72};
  }
  return true;
 }
 private finishAim(control:string){
  if(this.aiming!==control)return;
  const info=this.skillForControl(control),target=this.manualSkillAim&&info?.def.offensive&&info.def.targetingMode!=='self'?this.previewTarget(info):undefined;
  this.aiming=null;this.aimGesture=null;this.manualSkillAim=false;this.hud.setAimCancelVisible(false);
  if(!info)return;
  const s=this.session.state,a=s.action;
  if(!a)this.castAimedSkill(info,target);
  else if(a.duration-a.elapsed<=MELEE_INPUT_BUFFER&&this.session.combatSkillStatus(info.id)?.ready){
   // A short release during the preceding recovery becomes one cast at the
   // first legal opportunity. A held bow or a long action never queues a cast.
   this.pendingSkill={control,id:info.id,target,until:s.time+MELEE_INPUT_BUFFER+.02};
  }
 }
 private castAimedSkill(info:NonNullable<ReturnType<ChapterGame['skillForControl']>>,manualTarget?:Point){
  const s=this.session.state,p=s.player,range=info.rank.castRangeMetres;
  const target=manualTarget??this.session.skillAutoAimTarget(info.id)??{x:p.x+Math.sin(p.angle)*range*.72,z:p.z+Math.cos(p.angle)*range*.72};
  const angle=distance(p,target)>.001?Math.atan2(target.x-p.x,target.z-p.z):p.angle;
  const events=this.session.castSkill(info.id,target,angle);
  if(s.action?.skillId===info.id){
   this.mouseAim=angle;this.lastAimTime=s.time;
   this.combatFocus={target:{...target},skillId:info.id,rank:info.rank.rank,until:s.time+1.5};
  }
  this.process(events);
 }
 private flushPendingSkill(){
  const pending=this.pendingSkill,s=this.session.state;
  if(!pending)return;
  if(s.time>pending.until||s.status==='dead'||s.dialogue||s.dice.active){this.pendingSkill=null;return;}
  if(s.action)return;
  this.pendingSkill=null;
  const info=this.skillForControl(pending.control);
  if(info?.id===pending.id)this.castAimedSkill(info,pending.target);
 }
 private cancelAim(){this.takeControl();this.aiming=null;this.aimGesture=null;if(this.skillPress)this.touches.end(this.skillPress.id,true);this.skillPress=null;this.pendingSkill=null;this.hud.hideSkillDescription();this.hud.clearCombatFeedback();this.manualSkillAim=false;this.heldAttack=false;delete this.pulse.attack;this.session.cancelInput();this.hud.setAimCancelVisible(false);}
 /** Creator exposes touch phases for both mouse/trackpad and fingers, but no native long-press event. */
 private updateSkillPress(dt:number,paused:boolean):void{
  const press=this.skillPress;if(!press)return;
  if(paused||this.session.state.status==='dead'){this.clearInput(false);return;}
  if(press.control==='skill-heal'&&!this.hud.supplyBeltVisible){this.touches.end(press.id,true);this.skillPress=null;this.hud.hideSkillDescription();return;}
  if(press.dragged||press.inspecting)return;
  press.elapsed+=Math.max(0,dt);if(press.elapsed<3.6)return;
  press.inspecting=true;this.hud.clearCombatFeedback();
  if(this.aimGesture?.id===press.id){this.aiming=null;this.aimGesture=null;this.manualSkillAim=false;this.effects?.clearAim();this.hud.setAimCancelVisible(false);}
  this.hud.setAttackRangeHint('');this.hud.showSkillDescription(this.session,press.control);
 }
 private updateAimCancel(paused=false){
  // Only the pointer that has actually dragged an aim gets a drop target.
  // Automatic bow charging and keyboard/mouse world attacks own no such drag.
  this.hud.setAimCancelVisible(!paused&&this.session.state.status!=='dead'&&!!this.aimGesture?.manual&&(!!this.aiming||this.heldAttack&&this.session.state.action?.kind==='bowAim'));
 }
 private keyDown(e:EventKeyboard){
  if(this.nameEditor){if(!this.background&&e.keyCode===KeyCode.ESCAPE)this.click('name:cancel');return;}
  if(this.background||this.menu==='opening')return;
  if(this.hud&&isRedemptionInputFocused(this.hud))return;
  this.music?.gesture();
  if(this.updatePromptVisible||!this.platform?.auth.ready||!this.session){if(e.keyCode===KeyCode.ENTER&&this.platform?.auth.state.status==='failed')void this.ensureAccess();return;}
  if(this.loading||this.hud?.portrait)return;
  if(this.startupFailure){if(e.keyCode===KeyCode.ENTER)this.click('resources:retry');return;}
  if(this.mainMenuActive){
   if(e.keyCode===KeyCode.ENTER&&this.menu==='title')this.click('begin');
   else if(e.keyCode===KeyCode.ESCAPE&&this.menu!=='title')this.click('close');
   return;
  }
  if(this.session?.state.dice.active){
   if(this.diceKeys.has(e.keyCode))return;this.diceKeys.add(e.keyCode);const v=this.session.diceView()!;
   if(e.keyCode===KeyCode.ENTER||e.keyCode===KeyCode.SPACE)this.click(v.roll?'dice:continue':'dice:roll');
   if(e.keyCode===KeyCode.KEY_R&&v.canReroll)this.click('dice:reroll');
   if(e.keyCode===KeyCode.KEY_G&&!v.roll)this.click('dice:help');
   if(e.keyCode===KeyCode.ESCAPE&&v.canCancel)this.click('dice:cancel');return;
  }
  if(this.workshopRoll){
   if(this.diceKeys.has(e.keyCode))return;this.diceKeys.add(e.keyCode);
   if(e.keyCode===KeyCode.ENTER||e.keyCode===KeyCode.SPACE||e.keyCode===KeyCode.ESCAPE)this.click('workshop-roll:result');
   return;
  }
  if(this.menu==='chief'||this.menu==='chief-loot'){
   if(e.keyCode===KeyCode.ESCAPE)this.click('chief:back');
   return;
  }
  if(this.menu==='boss-dice'){
   if(this.diceKeys.has(e.keyCode))return;this.diceKeys.add(e.keyCode);
   if(e.keyCode===KeyCode.ESCAPE)this.click('boss-dice:leave');
   else if(e.keyCode===KeyCode.ENTER||e.keyCode===KeyCode.SPACE){
    const roll=this.bossDice;
    if(roll)this.click(roll.stage==='ready'?'boss-dice:roll':roll.stage==='dice'?'boss-dice:result':
     this.session.bossLoot.diceView(roll.source)?.claimed?'boss-dice:leave':'boss-dice:claim');
   }
   return;
  }
  const treasureDialogue=this.session?.state.dialogue;
  if(treasureDialogue?.id===POSTINGS){
   if(e.keyCode===KeyCode.ESCAPE)this.click('choice:leave');
   if(e.keyCode===KeyCode.KEY_N)this.click('choice:journal');
   return;
  }
  if(treasureDialogue?.id.startsWith('treasure:')){
   if(this.diceKeys.has(e.keyCode))return;this.diceKeys.add(e.keyCode);
   const option=e.keyCode===KeyCode.ESCAPE?treasureDialogue.options.find(o=>o.id==='leave'):
    e.keyCode===KeyCode.ENTER||e.keyCode===KeyCode.SPACE?treasureDialogue.options[0]:undefined;
   if(option)this.click('choice:'+option.id);return;
  }
  if(this.campaignView?.active&&!this.menu){if(e.keyCode===KeyCode.ESCAPE)this.click('campaign:skip');else if(e.keyCode===KeyCode.ENTER||e.keyCode===KeyCode.SPACE)this.click('campaign:next');return;}
  if(e.keyCode===KeyCode.F8&&this.skillDebugAvailable){this.click(this.menu==='skill-effect-debug'?'close':'skill-effect-debug');return;}
  if(e.keyCode===KeyCode.ESCAPE&&this.aiming){this.cancelAim();return;}
  if(e.keyCode===KeyCode.KEY_C){this.click(this.menu==='checks'?'close':'checks');return;}
  if(e.keyCode===KeyCode.KEY_V){this.click(this.menu==='attributes'?'close':'attributes');return;}
  if(e.keyCode===KeyCode.ESCAPE){if(!this.menu&&this.hud.automationExpanded){this.hud.collapseAutomation();return;}this.clearInput(false);this.click(this.menu?'close':'pause');return;}
  if(e.keyCode===KeyCode.KEY_M){if(this.menu==='journal'&&this.hud.journalMode!=='map')this.hud.journalAction('journal:mode:map');else this.click(this.menu==='map'||this.menu==='journal'?'close':'map');return;}
  if((this.menu==='map'||this.menu==='journal')&&this.hud.atlasKey(e.keyCode))return;
  if(e.keyCode===KeyCode.KEY_N){if(this.menu==='journal'&&this.hud.journalMode!=='journal')this.hud.journalAction('journal:mode:journal');else this.click(this.menu==='journal'?'close':'journey');return;}
  if(e.keyCode===KeyCode.KEY_B){this.click(isBackpackPage(this.menu)?'close':'inventory');return;}
  if(this.menu||this.session?.state.dialogue){if(e.keyCode===KeyCode.ENTER&&this.menu==='title')this.click('begin');return;}
  if(this.keys.has(e.keyCode))return;this.keys.add(e.keyCode);
  if(e.keyCode===KeyCode.KEY_J){this.pendingSkill=null;this.manualBasicAim=false;this.pulse.attack=true;}
  const automatic:{[key:number]:string}={[KeyCode.KEY_P]:'navigate',[KeyCode.KEY_Y]:'quest',[KeyCode.KEY_H]:'idle'};
  if(automatic[e.keyCode]){this.click('auto:'+automatic[e.keyCode]);this.keys.add(e.keyCode);return;}
  if([KeyCode.KEY_W,KeyCode.KEY_A,KeyCode.KEY_S,KeyCode.KEY_D,KeyCode.KEY_J,KeyCode.SPACE].includes(e.keyCode))this.takeControl();
  if(e.keyCode===KeyCode.DIGIT_5){this.click('potion-health');return;}
  if(e.keyCode===KeyCode.DIGIT_6){this.click('potion-resource');return;}
  if(e.keyCode===KeyCode.DIGIT_7){this.click('skill-heal');return;}
  if(e.keyCode===KeyCode.KEY_F)this.interact();
  if(e.keyCode===KeyCode.SPACE){this.pendingSkill=null;this.pulse.dash=true;}
  const control=this.controlForKey(e.keyCode);if(control)this.beginAim(control);
 }
 private keyUp(e:EventKeyboard){
  this.diceKeys.delete(e.keyCode);this.keys.delete(e.keyCode);
  if(this.background||this.updatePromptVisible||!this.platform?.auth.ready||!this.session)return;
  if(this.menu||this.session?.state.dialogue||this.session?.state.dice.active)return;
  const control=this.controlForKey(e.keyCode);if(control)this.finishAim(control);
 }
 private isUI(e:EventMouse){return this.hud.isOverUI(e.getLocation())||!!this.sceneInteraction?.isOverUI(e.getLocation());}
 private mouseDown(e:EventMouse){
  if(this.background)return;this.music?.gesture();if(this.updatePromptVisible||!this.platform?.auth.ready||!this.session)return;
  // Creator dispatches a simulated touch before the corresponding mouse down.
  // An outside click that dismissed the flyout must not also begin an attack.
  if(e.getButton()===EventMouse.BUTTON_LEFT&&this.automationDismissedTouch){this.automationDismissedTouch=false;return;}
  if(e.getButton()===EventMouse.BUTTON_LEFT&&this.hud.automationExpanded&&!this.hud.isOverAutomation(e.getLocation())){const overUI=this.isUI(e);this.hud.collapseAutomation();if(!overUI)return;}
  if(!this.campaignView?.active&&!this.loading&&!this.failure&&!this.menu&&!this.session.state.dialogue&&!this.session.state.dice.active&&e.getButton()===EventMouse.BUTTON_LEFT&&!this.isUI(e)){this.takeControl();this.pendingSkill=null;this.heldAttack=true;this.pulse.attack=true;this.manualBasicAim=true;this.mouseMove(e);}if(e.getButton()===EventMouse.BUTTON_RIGHT)this.cancelAim();
 }
 private mouseUp(e:EventMouse){if(e.getButton()===EventMouse.BUTTON_LEFT)this.heldAttack=false;}
 private mouseMove(e:EventMouse){
  if(this.background||!this.platform?.auth.ready||!this.camera||!this.session||this.menu||this.loading||this.aimGesture||this.isUI(e))return;
  const p=e.getLocation(),ray=this.camera.screenPointToRay(p.x,p.y),physics=PhysicsSystem.instance;this.world?.syncPhysics();
  // Group 4 is the real walk surface, including bridges and elevated ramps.
  // Intersecting y=0 moves the cursor several metres off target on high ground.
  if(!physics.raycastClosest(ray,4,this.camera.far,false))return;
  const {x,z}=physics.raycastClosestResult.hitPoint,v=this.session.state.player;
  this.aimTarget={x,z};this.mouseAim=Math.atan2(x-v.x,z-v.z);this.lastAimTime=this.session.state.time;
  if(this.aiming)this.manualSkillAim=true;
  else if(this.heldAttack||this.keys.has(KeyCode.KEY_J)||this.session.state.action?.kind==='bowAim')this.manualBasicAim=true;
 }
 /** Keep the joystick finger on Cocos' global input stream, even outside its starting node. */
 private movementTouch(event:EventTouch){
  const code=event.getEventCode(),phase=code===Input.EventType.TOUCH_START?'start':code===Input.EventType.TOUCH_MOVE?'move':code===Input.EventType.TOUCH_END?'end':'cancel';
  if(phase!=='move')this.automationDismissedTouch=false;
  for(const touch of event.getTouches()){
   if(phase==='start'&&this.hud?.automationExpanded&&!this.hud.isOverAutomation(touch.getLocation())){this.automationDismissedTouch=!this.hud.isOverUI(touch.getLocation());this.hud.collapseAutomation();}
   if(phase==='start'?!this.hud?.isJoystickTouch(touch.getLocation()):this.touches.owner(touch.getID())!=='move')continue;
   const owned=new EventTouch([touch],false,code);owned.touch=touch;this.touch('move',phase,owned);
  }
 }
 private touch(control:string,phase:string,e:EventTouch){
  if(this.background)return;
  if(phase==='start')this.music?.gesture();
  if(this.updatePromptVisible||!this.platform?.auth.ready||!this.session)return;
  if(this.campaignView?.active||this.menu||this.session.state.dialogue||this.session.state.dice.active||this.loading||this.failure||this.hud.portrait||this.session.state.status==='dead')return;
  const id=e.getID(),healing=control==='skill-heal';
  if(healing&&!this.hud.supplyBeltVisible){this.touches.end(id,true);if(this.skillPress?.id===id)this.skillPress=null;this.hud.hideSkillDescription();this.hud.releaseCombatPress(control,true);return;}
  // Cocos changes node event.type to TOUCH_CANCEL for a real release outside
  // the starting button. Its original input code still distinguishes that
  // release from an OS cancellation; owned aiming drags must finish there.
  if(phase==='cancel'&&e.getEventCode()===Input.EventType.TOUCH_END&&(control==='move'||this.aimGesture?.id===id))phase='end';
  if(phase==='start'){
   if(!this.touches.begin(id,control))return;
   if(control==='move')this.lastAimTime=-999;
   const skill=control.startsWith('combat')||control==='ultimate';
   if(!healing&&!skill)this.takeControl();
   if(control!=='move')this.pendingSkill=null;
   const ready=control!=='move'&&this.hud.isControlReady(control);
   if(skill&&!ready)this.takeControl();
   if(control==='attack'||ready)this.hud.pressCombatControl(control);
   if(this.hud.isDescribableSkill(control)){
    const start=this.touchPoint(e),usable=ready&&(!skill||this.beginAim(control));
    this.skillPress={id,control,start,elapsed:0,dragged:false,inspecting:false,usable};
   }
   if(control==='attack'){
    this.heldAttack=true;this.pulse.attack=true;this.manualBasicAim=false;
   }
   if(control==='attack'||skill&&this.skillPress?.usable){
    const anchor=this.session.state.player,info=this.skillForControl(control),right=this.camera.node.right,up=this.camera.node.up;
    const start=this.skillPress?.start??this.touchPoint(e);
    this.aimGesture={id,start,anchor:info?{x:anchor.x,z:anchor.z}:{x:anchor.x+Math.sin(anchor.angle)*6,z:anchor.z+Math.cos(anchor.angle)*6},right:{x:right.x,z:right.z},up:{x:up.x,z:up.z},scale:(info?.rank.castRangeMetres??8)/220,manual:false};
   }
  }
  if(this.touches.owner(id)!==control)return;
  if(control!=='move'&&phase==='move')this.hud.moveCombatPress(control,e);
  if(control!=='move'&&(phase==='end'||phase==='cancel'))this.hud.releaseCombatPress(control,phase==='cancel');
  const press=this.skillPress?.id===id?this.skillPress:null;
  if(press){
   if(press.inspecting){if(phase==='end'||phase==='cancel'){this.touches.end(id,true);this.skillPress=null;this.hud.hideSkillDescription();}return;}
   if(phase==='move'||phase==='end'){const p=e.getUILocation();if(Math.hypot(p.x-press.start.x,p.y-press.start.z)>this.hud.touchTargetSize/6)press.dragged=true;}
   if(phase==='end'||phase==='cancel'){this.skillPress=null;if(!press.usable){this.touches.end(id,true);return;}}
  }
  if(healing){
   if(phase==='end'||phase==='cancel')this.touches.end(id,phase==='cancel');
   if(phase==='end')this.click(control);
   return;
  }
  if(control==='move'){
   if(phase==='start'||phase==='move'){
    const p=this.hud.touchPosition(this.hud.joystick.parent!,e),radius=this.hud.joystickRadius;
    this.touches.move(id,p.x/radius,p.y/radius);
    const v=this.touches.vector();this.hud.joystick.setPosition(v.x*radius,v.z*radius,0);
   }else{
    this.touches.end(id,phase==='cancel');this.hud.joystick.setPosition(0,0,0);
   }
   return;
  }
  if((phase==='move'||phase==='end')&&this.aimGesture?.id===id){
   const p=e.getUILocation(),g=this.aimGesture,dx=p.x-g.start.x,dy=p.y-g.start.z;
   if(g.manual||Math.hypot(dx,dy)>this.hud.touchTargetSize/6){
    g.manual=true;if(this.aiming)this.manualSkillAim=true;else if(control==='attack')this.manualBasicAim=true;
    this.aimTarget={x:g.anchor.x+(g.right.x*dx+g.up.x*dy)*g.scale,z:g.anchor.z+(g.right.z*dx+g.up.z*dy)*g.scale};
    const actor=this.session.state.player,info=this.skillForControl(this.aiming),d=distance(actor,this.aimTarget);
    if(info&&d>info.rank.castRangeMetres){const scale=info.rank.castRangeMetres/d;this.aimTarget={x:actor.x+(this.aimTarget.x-actor.x)*scale,z:actor.z+(this.aimTarget.z-actor.z)*scale};}
    this.mouseAim=Math.atan2(this.aimTarget.x-actor.x,this.aimTarget.z-actor.z);this.lastAimTime=this.session.state.time;
   }
  }
  this.updateAimCancel();
  const overCancel=phase==='end'&&this.aimGesture?.id===id&&this.hud.cancel.active&&this.hud.cancel.getComponent(UITransform)!.hitTest(e.getLocation(),e.windowId);
  if(phase==='cancel'||overCancel){this.touches.end(id,true);this.cancelAim();return;}
  if(phase==='end'){
   const action=this.touches.end(id,false);
   if(control==='attack'){this.heldAttack=false;this.aimGesture=null;this.hud.setAimCancelVisible(false);}
   if(action==='dash')this.pulse.dash=true;
   if(action?.startsWith('combat')||action==='ultimate')this.finishAim(action);
  }
 }
 private touchPoint(e:EventTouch):Point {const p=e.getUILocation();return {x:p.x,z:p.y};}
 private previewTarget(info=this.skillForControl(this.aiming)):Point {
  const p=this.session.state.player;
  if(info&&(!info.def.offensive||info.def.targetingMode==='self'||info.rank.geometry?.kind.startsWith('self')))return {x:p.x,z:p.z};
  if(info&&!this.manualSkillAim){this.aimTarget=this.session.skillAutoAimTarget(info.id);if(this.aimTarget)return {...this.aimTarget};}
  const range=info?.rank.castRangeMetres??8;
  if(info?.rank.geometry?.kind.startsWith('melee')){
   const raw=this.aimTarget??{x:p.x+Math.sin(p.angle)*range,z:p.z+Math.cos(p.angle)*range},d=distance(p,raw);
   return d>range&&d>.001?{x:p.x+(raw.x-p.x)*range/d,z:p.z+(raw.z-p.z)*range/d}:{...raw};
  }
  return this.aimTarget?{...this.aimTarget}:{x:p.x+Math.sin(p.angle)*range*.72,z:p.z+Math.cos(p.angle)*range*.72};
 }
 private mouseWheel(e:EventMouse){if(this.campaignView?.active)return;if(this.updatePromptVisible||!this.platform?.auth.ready||!this.session)return;if(this.menu||this.session?.state.dialogue||this.session?.state.dice.active||this.isUI(e))return;const factor=e.getScrollY()>0?.9:1/.9;
  if(this.inTownRoom()){
   const limit=4.65;
   this.roomCameraHeight=Math.max(2.8,Math.min(limit,Math.min(limit,this.roomCameraHeight)*factor));
  }
  else this.manualCameraHeight=Math.max(3.6,Math.min(13.5,this.manualCameraHeight*factor));
 }
 private inTownRoom(){return this.world?.area.kind==='interior'&&inStonebridge(this.world.area.id);}
 private configureLighting(kind:string,resetZoom=true){
  const ambient=director.getScene()!.globals.ambient,indoor=kind==='interior',underground=kind==='underground';Tween.stopAllByTarget(this.camera);
  if(resetZoom){
   this.manualCameraHeight=this.trainingRange&&(indoor&&!this.inTownRoom()||underground)?4.3:EXPLORATION_CAMERA_HEIGHT;
   this.camera.orthoHeight=this.inTownRoom()?this.roomCameraHeight:this.manualCameraHeight;
  }
  this.keyLight.illuminance=indoor?38000:underground?22000:50000;this.keyLight.color=indoor?new Color(255,234,203):underground?new Color(250,233,209):new Color(255,240,215);
  // Warm daylight supplies golden lit faces; a restrained, near-neutral
  // hemisphere retains cooler shadows without baking yellow into the albedo.
  // Vertical faces receive the sky/ground midpoint in Cocos' hemisphere model;
  // lift the lower hemisphere as well as the sky so faces read above dark floors.
  ambient.skyColor=indoor?new Vec4(.78,.79,.81,1):underground?new Vec4(.63,.64,.67,1):new Vec4(.75,.79,.84,1);
  ambient.skyIllum=indoor?27000:underground?17000:25000;
  ambient.groundAlbedo=indoor?new Vec4(.44,.43,.41,1):underground?new Vec4(.36,.35,.34,1):new Vec4(.43,.43,.42,1);
 }
 private encounterNavigating=false;
 private encounterDirection(){
  const navigating=!!this.automation.navigationRow&&!this.automation.paused;
  if(this.encounterNavigating===navigating&&this.encounterTime+1e-6<.2)return this.encounterText;
  this.encounterNavigating=navigating;this.encounterTime=0;
  // Keep combat progress without pointing away from the active route.
  this.encounterText=navigating?this.session.campaign.battleHint():this.calculateEncounterDirection();
  return this.encounterText;
 }
 private calculateEncounterDirection(){
  const s=this.session.state,p=s.player,battle=this.session.campaign.battleHint(),boss=nearestBoss(this.session);let enemy=boss;
  if(s.area===INN){
   const door=this.world.area.exits.find(e=>e.doorway&&distance(p,e.doorway.threshold)<1.8);
   if(door)return this.session.exitRequirement(door)??'';
  }
  if(!enemy){let best=Infinity;for(const candidate of s.enemies)if(candidate.hp>0){const metres=distance(candidate,p);if(metres<best){enemy=candidate;best=metres;}}}
  if(!enemy)return ['S01','S01-T1'].includes(s.area)?'':battle;
  const d=distance(enemy,p);if(d<6)return battle;
  // Do not put a remote pack's bearing across a nearby visit prompt.
  // The battle hint, boss feedback and all combat warnings stay available.
  if(!boss&&d>10&&this.world?.area.exits.some(e=>e.visit==='enter'&&distance(e,p)<=6.5))return battle;
  if(boss&&d<=35&&(boss.phase!=='idle'||boss.hp<boss.maxHp||(s.combat.buffs[`aggro:${boss.id}`]??0)>s.time))return battle;
  const arrow=directionArrow(p,enemy,this.camera.node);
  return `${battle?battle+'\n':''}${arrow} ${boss?`${bossKind(boss)==='elite'?'精英':'首领'} · ${bossName(boss)}`:enemy.respawnSeconds?'野外怪群':'敌方阵地'} · ${Math.ceil(d)}米`;
 }
 private updateCampaign(dt:number){
  if(this.trainingRange)return false;
  const allowed=!this.menu&&!this.loading&&!this.failure&&!this.hud.portrait&&!this.session.state.dialogue&&!this.session.state.dice.active&&this.session.state.status!=='dead';
  if(allowed&&!this.campaignView?.active){
   const pending=this.session.campaign.pending();
   // Commit the same journal receipts as Skip before a story pause takes
   // ownership of the route. Leave live attacks, input and camera untouched.
   if(pending.length&&this.automation.skipsCampaignScenes){
    for(const queued of pending)this.session.campaign.finish(queued.id);
    this.save();
    return false;
   }
   const scene=pending[0];
   if(scene){
    this.clearInput(true,'story');
    // Finish the last strike with neutral input. Never restart a nearly finished swing after dialogue.
    if(this.session.canFinishActionBeforeStory())return false;
    this.effects?.suspend();this.groundLootView?.hideForStory();this.save();this.campaignView?.start(scene);
   }
  }
  if(this.campaignView?.active){this.clearInput(true,'story');this.hud.setQuestNotices(this.session,false);}
  if(!this.campaignView?.update(dt,allowed))return false;
  const pose=this.campaignView.active?{dt:Math.min(dt,.1),target:this.campaignView.playerTarget}:undefined;
  if(this.actors instanceof Actors)this.actors.update(this.session,0,false,true,1,pose);
  else this.actors?.update(this.session,0,false,true,1,undefined,pose);
  this.enemyFeedback?.update(this.session,true);this.flatWorld?.update(this.camera,this.session,this.campaignView.foreground);this.nativePortals?.update(this.camera,this.session);this.portalHud?.update(this.session,true);this.taskPresence?.update(this.session,this.hud.activeGuidance,true);this.hud.refreshMiniMap(this.session,this.camera,true);this.sceneInteraction?.update(null,true);return true;
 }
 private positionCamera(dt:number){
  if(!this.camera||!this.session)return;
  if(dt<1&&(this.menu||this.loading||this.failure||this.session.state.dialogue||this.session.state.dice.active))return;
  const s=this.session.state,p=s.player,height=(point:Point)=>this.world?.height(point)??0,y=height(p);
  const node=this.camera.node,room=this.inTownRoom(),rotation=room?(s.area==='S01-T1'?this.innCameraRotation:this.roomCameraRotation):(riverDistrict(this.world.area.id)||visitFor(this.world.area.id))?this.fieldRotation:this.followCameraRotation;
  if(!Quat.equals(node.rotation,rotation)){
   // Orbit the current point of interest during a doorway transition. Rotating
   // about the camera node first would sweep the walker across the screen.
   this.previousCameraForward.set(node.forward);
   const weight=this.townBlock&&dt<1&&!this.hud.reducedMotion?1-Math.exp(-dt*10):1;
   node.setRotation(weight===1?rotation:Quat.slerp(this.turningCamera,node.rotation,rotation,weight));
   if(this.townBlock){
    const p=node.position,f=node.forward,old=this.previousCameraForward,boom=this.cameraBoom;
    node.setPosition(p.x+(old.x-f.x)*boom,p.y+(old.y-f.y)*boom,p.z+(old.z-f.z)*boom);
   }
  }
  const position=node.position;
  if(room){
   // Match the projected height of a standing actor at the room's different pitch.
   const orthoHeight=this.roomCameraHeight*node.up.y/this.followCameraUpY;
   const frame=roomCameraFrame(this.camera,this.world.area,p,this.hud.width/this.hud.height,orthoHeight,this.world.wallNotice);
   const f=node.forward,desired=new Vec3(frame.focus.x-f.x*this.cameraBoom,y+.94-f.y*this.cameraBoom,frame.focus.z-f.z*this.cameraBoom);
   this.easeCamera(desired,frame.height,dt>=1?1:1-Math.exp(-dt*9));
   return;
  }
  const visit=visitFor(s.area);
  if(visit){
   const {focus:{x,z},height}=visitCameraFrame(this.world.area,visit.style,p,this.hud.width/this.hud.height,Math.abs(node.up.z),this.manualCameraHeight);
   const f=node.forward,b=this.cameraBoom;
   this.easeCamera(new Vec3(x-f.x*b,-f.y*b,z-f.z*b),height,dt>=1?1:1-Math.exp(-dt*9));
   return;
  }
  // Painted-world follow frames only the player, except the S02 discovery.
  // Target/cover searches below affect native 3D framing; running their physics
  // rays for the fixed painted-world frame was discarded work during combat.
  const discovery=this.flatMode&&s.area==='S02'&&!s.receipts['journey:hunt:S02'],targetFraming=!this.flatMode||discovery;
  const info=targetFraming?this.skillForControl(this.aiming):undefined,focus=targetFraming&&this.combatFocus&&this.combatFocus.until>s.time?this.combatFocus:null;
  let rank=info?.rank??(focus?COMBAT_SKILLS[focus.skillId]?.ranks[focus.rank-1]:undefined),target=info?this.previewTarget():focus?.target;
  const closeWeapon=EQUIPMENT[s.equipment.weapon]?.kind==='sword',melee=rank?!!rank.geometry?.kind.startsWith('melee')||!!rank.geometry?.kind.startsWith('self')&&closeWeapon:closeWeapon;
  // Keep quiet exit approaches clear of the bottom HUD; active combat still frames its targets.
  const quiet=!info&&!focus&&!s.action&&p.hurtTime<=0&&!this.heldAttack&&!this.keys.has(KeyCode.KEY_J);
  const closeThreat=targetFraming&&(s.enemies.some(e=>e.hp>0&&distance(e,p)<7&&this.world.visible(p,e))
   ||s.projectiles.some(q=>q.owner==='enemy'&&distance(q,p)<7));
  const exitApproach=quiet&&!closeThreat&&this.world.area.exits.some(e=>distance(e,p)<=3.2);
  let enemy:typeof s.enemies[number]|undefined,best=discovery?18:melee?7:23;
  if(targetFraming&&!exitApproach)for(const candidate of s.enemies){if(candidate.hp<=0)continue;const metres=distance(candidate,p);if(metres>=best||!this.world.visible(p,candidate))continue;best=metres;enemy=candidate;}
  if(!target&&enemy)target=enemy;
  if(target&&rank&&distance(p,target)>rank.castRangeMetres&&rank.castRangeMetres>0){const d=distance(p,target);target={x:p.x+(target.x-p.x)/d*rank.castRangeMetres,z:p.z+(target.z-p.z)/d*rank.castRangeMetres};}
  const angle=target&&distance(p,target)>.001?Math.atan2(target.x-p.x,target.z-p.z):p.angle;
  // Flat characters and cursor aiming share one stable camera plane. Framing
  // each draw/release range moves that plane under the cursor and pumps zoom.
  // Keep manual wheel zoom; follow the player without cast-driven reframing.
  const points=skillFramingPoints(p,this.flatMode?p:target??p,angle,this.flatMode?undefined:rank,height);
  if(this.trainingRange?.groupMode)for(const point of this.trainingRange.framingPoints)points.push(new Vec3(point.x,height(point),point.z),new Vec3(point.x,height(point)+2.2,point.z));
  if((!this.flatMode&&!rank||discovery)&&enemy)points.push(new Vec3(enemy.x,height(enemy)+1.1,enemy.z));
  const combat=!!enemy||!!info||!!focus,baseHeight=discovery&&enemy?Math.max(7.2,this.manualCameraHeight):!this.flatMode&&combat?Math.max(melee?4.8:6.8,this.manualCameraHeight):this.manualCameraHeight;
  // A stable view for the whole wave battle fits reinforcements before they
  // spawn. This does not reframe on each skill or change the saved manual zoom.
  const minHeight=this.session.campaign.battleReady()?baseHeight:Math.max(6.2,baseHeight);
  // Real terrain can turn a wave across the screen. Keep the group and player
  // in the central lane, clear of the training readout and touch controls.
  const horizontalFill=this.trainingRange?.groupMode&&!this.trainingRange.gridMap ? .5 : undefined;
  const frame=rangedCameraFrame(this.camera,points,p,y,this.hud.width/this.hud.height,minHeight,horizontalFill);
  const f=node.forward,desired=new Vec3(frame.focus.x-f.x*this.cameraBoom,y+.65-f.y*this.cameraBoom,frame.focus.z-f.z*this.cameraBoom);
  // Ease out on the last stretch of the mine road. Both abutments fit at
  // the seam. Preserve the player's zoom and the ordinary combat framing.
  const crossing=this.world?.terrain.mineCrossing;
  let viewHeight=frame.height;
  if(crossing&&!this.trainingRange&&!combat){
   const deck=crossing.deck,dx=deck.x-p.x,dz=deck.z-p.z;
   const t=Math.max(0,Math.min(1,(19-Math.hypot(dx,dz*1.65))/12)),weight=t*t*(3-2*t);
   desired.x+=Math.max(-3.8,Math.min(3.8,dx*.61))*weight;
   desired.z+=dz*.35*weight;
   viewHeight+=weight*Math.max(0,Math.min(this.manualCameraHeight*.67,7.7-viewHeight));
  }
  let steady:BossAppearance['steadyCamera'];
  if(this.flatMode)for(const opponent of s.enemies){
   if(!opponent.bossId||opponent.hp<=0||opponent.bossReturning)continue;
   const appearance=enemyProfile(opponent)?.bossAppearance;
   const camera=appearance?.steadyCamera,roomAbove=appearance?.flatHeadroom;
   if(!camera&&!roomAbove)continue;
   const range=distance(opponent,p);
   if(roomAbove&&!this.trainingRange&&range<roomAbove.nearMetres+roomAbove.fadeMetres){
    // Reserve the raised silhouette throughout close combat, independently
    // of the current pose. Pan only along the ground and keep manual zoom.
    const up=node.up;
    const projected=(opponent.x-desired.x)*up.x+(height(opponent)-desired.y)*up.y+(opponent.z-desired.z)*up.z;
    const excess=Math.max(0,projected+roomAbove.topMetres-viewHeight);
    const fade=Math.min(1,(roomAbove.nearMetres+roomAbove.fadeMetres-range)/roomAbove.fadeMetres);
    const pan=Math.min(excess,viewHeight*.55)*fade/Math.max(.01,up.x*up.x+up.z*up.z);
    desired.x+=up.x*pan;desired.z+=up.z*pan;
   }
   if(camera&&range<=camera.nearMetres){steady=camera;break;}
  }
  if(this.impact)this.impact.steadyCamera=!!steady;
  if(steady&&dt<1){
   // Keep a small fixed region inside the viewport while the two fighters
   // move. Once the player leaves it, move only the excess distance.
   const dx=desired.x-position.x,dz=desired.z-position.z,d=Math.hypot(dx,dz);
   const advance=d>.001?Math.max(0,1-steady.deadZoneMetres/d):0;
   desired.x=position.x+dx*advance;desired.z=position.z+dz*advance;
   if(Math.abs(desired.y-position.y)<.18)desired.y=position.y;
  }
  const weight=dt>=1?1:1-Math.exp(-dt*(steady?3.6:7));
  this.easeCamera(desired,viewHeight,weight);
 }
 private easeCamera(desired:Vec3,height:number,weight:number){
  const position=this.camera.node.position;
  Vec3.lerp(this.followCameraPosition,position,desired,weight);
  if(!Vec3.strictEquals(position,this.followCameraPosition))this.camera.node.setPosition(this.followCameraPosition);
  const heightDelta=(height-this.camera.orthoHeight)*weight;if(heightDelta!==0)this.camera.orthoHeight+=heightDelta;
 }
 update(dt:number){if(this.background)return;
  if(this.pendingPressure&&!this.preparingPage){this.preparationResources.trim(true);this.pendingPressure=false;}
  if(this.resetFrameTime){dt=0;this.resetFrameTime=false;}this.impact?.beforeCamera();this.updateAudio(dt);if(this.hud?.resize()){this.clearInput(false);this.modalKey='';this.renderModal();}this.hud?.updateEquipmentPickups(Math.min(dt,.1),!!this.session&&!!this.world&&!!this.platform?.auth.ready&&!this.updatePromptVisible&&!this.loading&&!this.failure&&!this.menu&&!this.session.state.dialogue&&!this.session.state.dice.active&&!this.campaignView?.active&&this.session.state.status!=='dead',this.session);if(this.updatePromptVisible){this.clearInput();this.renderModal();return;}if(this.platform&&!this.platform.auth.ready){this.sceneInteraction?.update(null,true);this.campaignView?.suspend();this.clearInput(true,'auth');this.renderModal();return;}this.loadingScreen?.update(dt);
  if(this.startupFailure||!this.session||!this.world||!this.world.root.isValid||!this.hud)return;
  LocalCartography.preview=this.mainMenuActive||this.swapping?this.session:undefined;
  if(this.menu==='opening'&&!this.loading){
   this.d20Panel.update(Math.min(dt,.1));
   if(this.opening?.rolling&&this.d20Panel.finished(OPENING_SOURCE)){
    this.d20Panel.clear();this.opening.rolling=false;this.modalKey='';
   }
   this.renderModal();return;
  }
  this.world.beginHeightFrame();
  if(!this.menu&&!this.trainingRange){this.hasJourney=true;this.returnToMainMenu=false;}if(this.updateCampaign(dt)){this.petCompanion?.update(this.session,false);this.impact?.clear();return;}this.positionCamera(Math.min(dt,.1));if(this.townBlock)this.townBlock.update(this.session,dt,!this.loading&&!this.menu);else this.world.updateHouseWalker(this.session.state.player.x,this.session.state.player.z,this.camera,dt);this.flatWorld?.update(this.camera,this.session);this.nativePortals?.update(this.camera,this.session);this.world.presentation?.update(this.session,this.camera);this.treasureView?.update(this.session);this.toastTime-=dt;if(this.toastTime<=0)this.toast='';this.autosave.advance(dt);
  this.platform.achievements.update();
  const v=this.touches.vector(),sx=(this.keys.has(KeyCode.KEY_D)?1:0)-(this.keys.has(KeyCode.KEY_A)?1:0)+v.x,sz=(this.keys.has(KeyCode.KEY_W)?1:0)-(this.keys.has(KeyCode.KEY_S)?1:0)+v.z;
  let x=0,z=0,length=0,moveAmount=0;
  if(sx||sz){
   const right=this.camera.node.right,up=this.camera.node.up;
   x=right.x*sx+up.x*sz;z=right.z*sx+up.z*sz;length=Math.hypot(x,z);
   const walk=this.keys.has(KeyCode.SHIFT_LEFT)||this.keys.has(KeyCode.SHIFT_RIGHT);
   moveAmount=Math.min(1,Math.hypot(sx,sz))*(walk?(!this.flatMode||this.modelPlayer?MODEL_WALK_SPEED/MODEL_RUN_SPEED:.48):1);
   if(length>0){x=x/length*moveAmount;z=z/length*moveAmount;}
  }
  if(length<=.05)this.advanceAutomaticDialogue();
  let paused=this.hud.portrait||this.menu||this.loading||this.failure||this.session.state.dialogue||this.session.state.dice.active;
  const family=this.session.state.combat.family;
  if(!paused&&!this.trainingRange&&this.session.state.status!=='dead'&&(this.autoSkillSession!==this.session||this.autoSkillFamily!==family)){
   this.autoSkillSession=this.session;this.autoSkillFamily=family;
   this.process(this.session.allocateAutomaticProgression());
  }
  if(!paused&&!this.trainingRange&&this.session.state.status!=='dead'&&!this.toast&&this.achievementNotices.length){
   const id=this.achievementNotices.shift()!;
   this.say(achievementText('unlockedNotice',{name:achievementText(id)}),5,'state.ready');
  }
  this.updateSkillPress(dt,!!paused);
  if(this.session.state.status==='dead'){
   this.automation.stop();this.pendingSkill=null;this.hud.clearCombatFeedback();
  }
  const hold:AutomationPause|null=this.hud.portrait?'portrait':this.failure?'failure':this.menu&&this.menu!=='automation'?'menu':this.session.state.dialogue?'dialogue':this.session.state.dice.active?'dice':null;
  if(hold)this.automation.pause(hold);else if(['menu','dialogue','dice'].includes(this.automation.pauseReason??''))this.automation.resume();
  this.advanceAutomationTime(dt,!paused&&!this.trainingRange&&this.session.state.status!=='dead'&&length<=.05&&this.automation.active&&this.automation.mode!=='manual');
  if(!paused){const attack=this.heldAttack||this.keys.has(KeyCode.KEY_J)||this.pulse.attack===true,p=this.session.state.player,basic=(!this.automation.active||length>.05)&&(attack||this.session.state.action?.kind==='bowAim');
   // Movement and stale skill/cursor directions must not override an automatic
   // basic attack. Keep resolving through the bow's release frame as well.
   const target=basic&&(this.pulse.dash||this.session.needsBasicAim(Math.min(dt,.1),attack))?(this.manualBasicAim?this.aimTarget:this.session.basicAutoAimTarget()):undefined;
   const aim=basic?target?Math.atan2(target.x-p.x,target.z-p.z):undefined:this.session.state.time-this.lastAimTime<5?this.mouseAim:undefined;
   let frame:InputFrame={x,z,aim,attack,...this.pulse};
   if(length>.05)this.walkingDoor=undefined;
   if(this.automation.active&&length>.05)this.takeControl();
   if(this.automation.active&&!this.walkingDoor){
    const destination=this.automation.destination;
    if(destination?.bossKey&&this.bossTravelArea!==this.session.state.area){
     this.bossTravelArea=this.session.state.area;const fresh=this.bosses.navigation(this.session,destination.bossKey,this.query);
     if(fresh){this.automation.destination={...fresh,bossDifficulty:destination.bossDifficulty};this.guideTime=1;}else this.automation.pauseNavigation(bossText('blocked'));
    }
    const step=this.automation.update(this.session,this.query,AREAS,Math.min(dt,.1));frame=step.input;
    if(step.bountyReceipt){
     this.hud.showRewardNotice(bountyView(this.session.state,step.bountyReceipt.record,step.bountyReceipt.heldGold));
    }else if(step.notice&&(!this.toast||step.notice!==autoText('task.completed'))){
     // The task strip already reports completion. Let the last inspection finish on screen.
     this.say(step.notice,6);
    }
    if(step.waypoint){void this.travelToArea(step.waypoint,undefined,true);return;}
    if(this.automation.nextArea)this.predictArea(this.automation.nextArea);
    if(step.save){
     const saved=this.save();
     if(this.automation.mode==='bounty'){
      this.bountyCount=this.session.bountyLedger().records.length;
      if(!saved){this.automation.pause('blocked');this.say(autoText('bounty.save'),6);}
     }
    }
    if(step.pickup)this.process(this.session.pickupLoot(step.pickup));
    if(step.prepare)this.process(this.session.allocateAutomaticProgression());
    if(step.equip)void this.equipPrepared(step.equip.item,step.equip.slot,true);
    if(step.interact){
     const route=this.automation.destination,rematch=!!route?.bossKey&&route.objectId===step.interact;
     this.arrivalInteraction(step.interact,rematch);
    }
    if(step.travel?.doorway){this.walkingDoor=step.travel;}
    else if(step.travel){const events=this.session.travel(step.travel),travelled=events.some(e=>e.type==='travel');if(!travelled){this.automation.pause('blocked',autoText('pause.blocked'));this.session.cancelInput();}this.process(events);this.pulse={};if(travelled)return;}
   }
   paused=this.hud.portrait||this.menu||this.loading||this.failure||this.session.state.dialogue||this.session.state.dice.active;
   if(this.walkingDoor?.doorway){
    const {threshold:t,direction:n}=this.walkingDoor.doorway;
    const dx=t.x+n.x*.22-p.x,dz=t.z+n.z*.22-p.z,length=Math.hypot(dx,dz);
    if(length>.001){frame.x=dx/length;frame.z=dz/length;}
   }
   x=paused?0:frame.x;z=paused?0:frame.z;moveAmount=Math.hypot(x,z);
   if(!paused){
    const beforeX=p.x,beforeZ=p.z;
    this.trainingRange?.prepareFrame();this.process(this.session.advance(Math.min(dt,.1),frame,this.automation.active&&this.automation.mode==='idle'));
    const crossed=this.trainingRange?undefined:crossedDoor(this.world.area.exits,beforeX,beforeZ,p);
    if(crossed){
     const a=this.townBlock?.origin(this.world.area.id),b=this.townBlock?.origin(crossed.to);
     const arrival=a&&b?{x:p.x+a.x-b.x,z:p.z+a.z-b.z}:crossed.entry;
     const events=this.session.travel(crossed);
     if(events.some(e=>e.type==='travel')){p.x=arrival.x;p.z=arrival.z;this.process(events);this.pulse={};return;}
     this.walkingDoor=undefined;if(this.automation.active)this.automation.pause('blocked',autoText('pause.blocked'));
     this.process(events);
    }
    this.flushPendingSkill();
   }
   if(dt>0||paused)this.pulse={};
  }
  if(!paused&&!this.trainingRange&&!this.automation.active&&!this.heldAttack&&!this.aiming&&!this.keys.has(KeyCode.KEY_J)){
   const s=this.session.state,p=s.player,target=this.sceneInteraction?.approach(this.world.area.objects,p,Math.min(dt,.1),o=>this.session.approachInteractionVisible(o)&&this.session.canApproachInteraction()&&this.world.visible(p,o)&&Math.abs(this.world.height(p)-this.world.height(o))<1.2,this.hud.activeGuidance?.targetId);
   if(target){this.arrivalInteraction(target.id);paused=this.menu||s.dialogue||s.dice.active;x=0;z=0;moveAmount=0;}
  }
  if(this.autosave.due(this.session.dirty))this.save();
  if(!paused)this.npcInteraction=undefined;
  const actorDelta=Math.min(dt,.1),actorMoving=!paused&&moveAmount>.1;
  if(this.actors instanceof FlatActors||this.actors instanceof Player3DActors)
   this.actors.update(this.session,actorDelta,actorMoving,!!paused,moveAmount,paused?this.npcConversation():undefined);
  else this.actors?.update(this.session,actorDelta,actorMoving,!!paused,moveAmount);
  this.petCompanion?.update(this.session,!this.campaignView?.active);
  this.groundLootView?.update(this.session,!paused&&this.session.state.status!=='dead');
  this.impact?.update(dt,this.session,!!paused);
  this.dailyHudAge+=dt;
  if(!this.dailyHud||this.dailyHudSession!==this.session||this.dailyHudAge>=.5){this.dailyHud=this.session.huntingExperience();this.dailyHudSession=this.session;this.dailyHudAge=0;}
  const daily=this.dailyHud;
  this.guideTime+=dt;
  const area=this.session.state.area;
  if(this.world.area.id===area&&(this.guideTime>=.4||this.guideArea!==area||this.hud.navigationRow!==this.automation.navigationRow)){
   this.guideTime=0;this.guideArea=area;this.refreshGuidance();
  }
  this.hud.setQuestNotices(this.session,!paused&&!this.trainingRange&&this.session.state.status!=='dead',daily.day,this.bountyTravel());
  let autoStatus=this.automation.status;
  if(this.automation.mode==='bounty'){
   const order=this.session.state.bounty;
   autoStatus=order?.phase==='pursuit'?autoText('bounty.chasing',{n:Math.ceil(order.remaining)}):
    autoText('bounty.progress',{n:this.bountyCount,phase:autoText(!order?'bounty.sign':order.phase==='track'?'bounty.search':order.phase==='fight'?'bounty.fighting':'bounty.claim')});
  }
  this.hud.setAutomation(this.automation,autoStatus,!paused&&this.session.state.status!=='dead',daily,this.session.journey.isWaitingForMainStory());
  this.enemyFeedback?.update(this.session,!!paused);
  const info=paused?null:this.skillForControl(this.aiming),target=info?this.previewTarget(info):null;
  const s=this.session.state,p=s.player,a=s.action,basic=!this.aiming&&(a?!a.skillId&&['sword','bowAim','bow','staff'].includes(a.kind):this.heldAttack||this.keys.has(KeyCode.KEY_J));
  let range:AttackRangePreview|undefined,preview:SkillPreview|undefined,rangeHint='';
  if(!paused&&s.status!=='dead'&&(basic||target&&info)){
   const profile=this.session.basicAttackProfile(),radius=info?.rank.castRangeMetres??profile.rangeMetres,melee=basic&&profile.angleDegrees>0;
   const point=target,angle=basic?(a?.angle??p.angle):point?Math.atan2(point.x-p.x,point.z-p.z):p.angle;
   const endpoint=point??{x:p.x+Math.sin(angle)*radius,z:p.z+Math.cos(angle)*radius},outside=distance(p,endpoint)>radius+.001;
   const fromGround=this.world.height(p),toGround=this.world.height(endpoint);
   const reachable=this.world.visible(p,endpoint,fromGround,toGround)&&Math.abs(fromGround-toGround)<1.2,valid=!outside&&reachable;
   if(point&&info)preview={target:point,skillId:info.id,rank:info.rank.rank,angle,geometry:info.rank.geometry,valid};
   if(radius>0){range={rangeMetres:radius,angle,valid,angleDegrees:melee?profile.angleDegrees:0,target:basic?endpoint:undefined};rangeHint=`${info?this.manualSkillAim?'手动瞄准':'自动瞄准':'攻击距离'} ${radius}米${outside?' · 超出射程':!reachable?' · 路线受阻':melee?' · 前方扇形':''}`;}
  }
  this.hud.setAttackRangeHint(rangeHint,range?.valid);
  this.updateAimCancel(!!paused);
  if(paused)this.effects?.suspend();
  else this.effects?.update(this.session,preview,range);
  const hideInteraction=!!paused||s.status==='dead'||!!this.automation.destination||this.heldAttack||!!this.aiming||!!s.action||s.enemies.some(e=>e.hp>0&&distance(e,p)<3&&this.world.visible(p,e));
  this.sceneInteraction?.update(hideInteraction?null:this.interaction().prompt??null,hideInteraction);
  const noticesVisible=!paused&&!this.trainingRange&&!this.hud.automationExpanded&&!this.hud.modal.children.length&&!this.campaignView?.active&&s.status!=='dead';
  // The first simulation step can enqueue the opening weapon and its equip message.
  if(this.victoryNotice&&noticesVisible&&!this.automation.active&&this.session.canApproachInteraction()&&!s.action){
   const pending=this.victoryNotice;this.victoryNotice=undefined;
   const win=pending.game===this.session&&victory(s,pending.id);
   if(win&&unopenedVictories(s).some(v=>v.id===win.id)){
    this.chiefLoot=new BossChestsPanel(this.session,win,false);this.open('chief-loot');
   }
  }
  if(this.welcomeNotice&&noticesVisible&&!this.hud.hasPickupNotice&&!this.toast){
   if(this.welcomeNotice===this.session)this.say(welcomeText.gift(WELCOME.gems,WELCOME.pets),6,'state.ready');
   this.welcomeNotice=undefined;
  }
  const bossNotice=this.trainingRange?null:this.bosses.update(this.session,dt,noticesVisible);
  this.hud.setBossAwareness(bossNotice,this.trainingRange?0:this.bosses.count||this.session.bossLoot.waitingDice.length);
  this.bossPanelClock+=dt;if(this.bossPanelClock>=.5){this.bossPanelClock=0;if(this.menu==='bosses'&&this.bossPanel?.valid)this.bossPanel.update();}
  this.encounterTime+=dt;this.compassTime+=dt;
  if(this.compassTime>=.5){
   this.compassTime=0;
   const home=s.equipment.necklace==='J08'&&!s.enemies.some(e=>e.hp>0&&distance(e,p)<7)?this.compass.find(s.area,p,s.flags,s.progression.level):null;
   this.compassText=home?`归乡信物 ${directionArrow(p,home.target,this.camera.node)} ${getArea(home.area).name}`:'';
  }
  this.hud.trainingRange=this.trainingRange;this.hud.update(this.session,this.camera,this.loading?'正在准备场景与人物…':this.toast||this.encounterDirection(),this.saved,this.compassText,this.toast?this.toastRole:'text.normal');this.taskPresence?.update(this.session,this.hud.activeGuidance,!!paused||this.hud.automationExpanded,this.sceneInteraction?.visibleTargetId);this.portalHud?.update(this.session,!!this.menu||this.loading||!!this.failure||!!this.session.state.dialogue||!!this.session.state.dice.active||this.hud.portrait,this.sceneInteraction?.visibleTargetId??this.taskPresence?.captionTargetId);this.renderModal();if(this.menu.startsWith('journey'))updateJourneyCooldowns(this.hud,this.session);this.dicePanel?.update();this.d20Panel?.update(Math.min(dt,.1));
 }
 onDestroy(){if(LocalCartography.preview===this.session)LocalCartography.preview=undefined;this.townBlock?.destroy(this.world);this.townBlock=undefined;if(this.hud)suspendRedemptionInput(this.hud);this.viewportCleanup?.();if(this.previousPhysicsAutoSimulation!==undefined){PhysicsSystem.instance.autoSimulation=this.previousPhysicsAutoSimulation;this.previousPhysicsAutoSimulation=undefined;}this.memoryCleanup();for(const type of [Input.EventType.TOUCH_START,Input.EventType.TOUCH_MOVE,Input.EventType.TOUCH_END,Input.EventType.TOUCH_CANCEL] as const)input.off(type,this.movementTouch,this);this.destroyed=true;this.automationTime?.flush();this.platform?.rewardedVideo.dispose();this.combatAudio?.dispose();this.music?.dispose();this.platform?.auth.dispose();this.platform?.updates.dispose();input.off(Input.EventType.KEY_DOWN,this.keyDown,this);input.off(Input.EventType.KEY_UP,this.keyUp,this);input.off(Input.EventType.MOUSE_MOVE,this.mouseMove,this);input.off(Input.EventType.MOUSE_DOWN,this.mouseDown,this);input.off(Input.EventType.MOUSE_UP,this.mouseUp,this);input.off(Input.EventType.MOUSE_WHEEL,this.mouseWheel,this);if(this.camera)Tween.stopAllByTarget(this.camera);this.cleanup?.();this.save();this.dicePanel?.clear();this.d20Panel?.destroy();this.loadingScreen?.destroy();this.impact?.destroy();this.sceneInteraction?.destroy();this.treasureView?.destroy();this.groundLootView?.destroy();this.taskPresence?.destroy();this.portalHud?.destroy();this.enemyFeedback?.destroy();this.campaignView?.destroy();this.hud?.destroy();this.actors?.destroy();this.effects?.destroy();this.flatWorld?.destroy();this.nativePortals?.destroy();this.flatPortrait?.destroy();this.flatHead?.destroy();this.petCompanion?.destroy();this.petCompanion=undefined;this.world?.destroy();this.mapResources.destroy();this.closeOpening();this.preparationResources?.destroy();UiSkin.dispose();EquipmentArt.dispose();SceneBuilder.releaseAssets();Effects.dispose();if(DEV)delete(globalThis as any).__chapter;}
}

