import {changeBossChests,type BossChestCommand} from '../treasure/common/BossClaims';
import {BOSS_DAMAGE,DIFFICULTIES,type Difficulty} from '../data/treasure/BossChests';
import {unlockedDifficulty} from '../treasure/common/BossVault';
import {retiredGateHunter,pendingEscortStep,escortSteps,EGG_ORDER,EGG_DELIVERY,ESCORT_PAY} from '../data/chapters/chapter-01/EggRoad';
import {ENEMY_ARCHER_START_RANGE,ENEMY_ARCHER_SHOT_RANGE,DISENGAGEMENT_SECONDS,BASIC_ATTACK,LOOT_PICKUP_RADIUS,CORPSE_SECONDS} from '../data/combat/CombatParameters';
export {ENEMY_ARCHER_START_RANGE,ENEMY_ARCHER_SHOT_RANGE,DISENGAGEMENT_SECONDS,BASIC_ATTACK,LOOT_PICKUP_RADIUS,CORPSE_SECONDS};
import {visitFor} from '../data/world/VisitCatalog';
import {DEFAULT_HERO_NAME,validHeroName,advanceOpening,openingWeapon,OPENING_SOURCE,type OpeningJourney} from '../data/chapters/chapter-01/OpeningJourney';
import {tradingText} from '../trading/locales/TradingText';
import {Trading} from '../trading/common/Trading';
import {SHOP_SERVICES,shopProduct,shopChapter} from '../data/trading/Shops';
import {claimEconomyGold} from '../economy/common/EconomyRewards';
import {creditGold,collectGold,pendingGold} from '../economy/common/GoldWallet';
import {earlyEnemyActive,earlyPendingSpawns,pacingFightEnemies} from '../data/campaign/EarlyChapterContent';
import {isExpeditionEvent,isExpeditionGuard} from '../data/chapters/chapter-02/ChapterExpeditions';
import {HighlandErrands,HIGHLAND_ERRAND_DIALOGUE,isHighlandErrand} from '../chapters/chapter-02/common/HighlandErrands';
import {isHighlandPatrol,isHighlandPatrolDialogue} from '../chapters/chapter-02/common/HighlandPatrol';
import {campaignPatrolExperience,remainingPatrol} from '../data/chapters/chapter-02/ChapterPatrols';
import {campaignSourceMaterials} from '../progression/common/CampaignRewards';
import {campaignExperienceQuote,campaignExperienceView} from '../data/progression/CampaignExperience';
import {authoredWaypoint,waypointUnlocked} from '../navigation/common/FastTravel';
import {interactionInRange,TOWN_THRESHOLD_DEPTH,withinDoorOpening} from '../navigation/common/InteractionApproach';
import {PLAYER_RADIUS} from '../data/world/Travel';
import {navigationText as mapText} from '../navigation/locales';
import {equipmentText as gearText} from '../equipment/locales';
import {bossKind} from '../combat/common/BossAwareness';
import {BossDirectory} from '../combat/common/BossDirectory';
import type { AreaDef, EnemySpawn, ExitDef, GameEvent, InputFrame, InteractionDef, Point, WorldQuery, SkillProjectileMetadata,AttackFeedbackMetadata } from './Contracts';
import {LUCKY_RING} from '../data/equipment/FieldQuestEquipment';
import { EQUIPMENT, MERCHANTS, canonicalItem, canonicalMerchant,equipmentDirectDamageMultiplier,equipmentGrowthStats,equipmentPowerMultiplier,equipmentStackLimit,isRegularEquipmentLoot, type EquipmentSlot,type ItemDef } from '../data/equipment/Equipment';
import {SKILLS,freshDiceState,skillModifiers,rollMode,drawCheckRoll,checkChance,type DiceState,type DiceView,type CheckContext} from '../progression/common/SkillChecks';
import {SKILL_CHECKS} from '../data/progression/SkillChecks';
import {recordEquipmentAcquisition,equippedGearBonus,effectiveAttribute,combatCriticalChance,combatCriticalMultiplier,finalCriticalFactor,equippedDefense,equippedMaxHealth,equippedPenetration,equippedAttack,attackForAction,damageBonus} from '../equipment/common/EquipmentDice';
import {equipmentAfterChange,equipmentChange} from '../equipment/common/EquipmentChange';
import {EquipmentForging,freshForging,itemForgingView,syncRandomForging,type ForgingState} from '../crafting/common/EquipmentForging';
import {forgingAffixText} from '../data/crafting/EquipmentForging';
import {CultivationRewards} from '../crafting/common/CultivationRewards';
import {bountyLedger,bountyRoll,bountyTarget,bountyWanted,guildStop,guildSiteId,requiresCapture,isBountyTarget,type BountyOrder} from '../automation/common/Bounty';
import {GUILD_POSTINGS,isGuildJob} from '../data/automation/GuildPostings';
import {GemWorkshop,freshGems,itemGemBonus,type GemState} from '../gems/common/GemWorkshop';
import {changeSpirit,type SpiritAction} from '../pets/common/SpiritContract';
import {changeWelcome,type WelcomeAction,type SpiritCollection} from '../economy/common/WelcomeDraw';
import {Redemptions,freshRedemptions,redemptionEquipmentSourceLabel,type RedemptionState} from '../redemption/common/Redemption';
import {gemCapacity} from '../data/gems/Gems';
import {gemText} from '../gems/locales';
import {ACTION_NAMES} from '../progression/common/SkillChecks';
import {PureCombat,freshCombat,type CombatState} from '../combat/common/PureCombat';
import {MeleeCombo,meleeCombo,MELEE_INPUT_BUFFER} from '../combat/common/MeleeCombo';
import {COMBAT_TACTICS} from '../data/combat/CombatTactics';
import {loadoutEchoCount,type EchoCount,type EchoContact} from '../combat/common/CombatEchoes';
import {COMBAT_BALANCE,defenseRating,type AttackRange,damageTakenMultiplier,professionRematchDamageMultiplier,resolveDamage,resolvePlayerDamage,typeForCombatFamily} from '../data/combat/CombatBalance';
import {tacticsText} from '../combat/locales/TacticsText';
import {freshProgression,allocatedSkillRank,skillPlanRemaining,unlockSkills,awardXp,progressionView,validateProgression,remainingPlayerXp,creditedXp,type ProgressionState,type Attribute,ATTRIBUTES} from '../progression/common/Progression';
import {automaticAllocation} from '../progression/common/AutomaticAllocation';
import {preparationText} from '../progression/locales';
import {CHAPTER_THREE_OPEN,PLAYER_MAX_LEVEL,PLAYER_MAX_XP,CAMPAIGN_RULE_RECEIPTS,attributePointBudget} from '../data/progression/CampaignProgression';
import {PURE_SKILLS,COMBAT_RULES,RETIRED_SPELL_TO_SKILL} from '../data/combat/PureSkills';
import {CAMPAIGN_ENEMY_TEMPLATES,CAMPAIGN_LEVELS,MAIN_XP_EVENTS} from '../data/campaign/Campaign';
import {CAMPAIGN_EVENTS,type CampaignEventDef} from '../data/campaign/CampaignEvents';
import {campaignText} from '../campaign/locales';
import {ChapterTwoEncounters,chapterTwoActionAvailability,chapterTwoEnemyRetired,chapterTwoBattleStopped} from '../chapters/chapter-02/common/ChapterTwoEncounters';
import {chapterTwoAction} from '../data/chapters/chapter-02/ChapterTwoEncounters';
import {encounterText} from '../chapters/chapter-02/locales/ChapterTwoEncounterText';
import {CHAPTER_TWO_SIDE_QUEST_EVENTS,chapterTwoSideQuestEventVisible} from '../data/chapters/chapter-02/ChapterTwoSideQuests';
import {sideQuestText} from '../chapters/chapter-02/locales/ChapterTwoSideQuestText';
import {alertChainwellGuards,chainwellTarget,chainwellVictory,deployChainwellGuards,isChainwellGuard} from '../data/chapters/chapter-02/bosses/chainwell-warden/ChainwellTriad';
import {sideBossById} from '../data/chapters/chapter-02/SideBosses';
import {worldText} from '../world/locales';
import {countsForCampaignClear,campaignFighter,CAMPAIGN_FORMATION} from '../data/campaign/CampaignBattles';
import {validateCurrentSnapshot} from '../persistence/common/CombatPersistence';
import {CampaignLoot} from '../campaign/common/CampaignLoot';
import {peacefulBossTarget,peacefulBossReceipt,peacefulBossRetired} from '../campaign/common/PeacefulBosses';
import {EnemyCombat,bossDisengaged,consumeEnemyStepGuard,enemyProfile,enemyHurtRadius,enemyDamageMultiplier,enemyGuardMultiplier,type EnemyMoveState,type EnemyHazardState,type EnemyProjectileMetadata} from '../combat/common/EnemyCombat';
import {BOSS_DEFENSE_OPENING,BOSS_INCOMING,bossDefense,enemyDefense,enemyContentHealth} from '../data/combat/EnemyBalance';
import {HUNT_ENCOUNTERS,HUNTING_GROUNDS,HUNT_RESPAWN_DISTANCE,HUNT_RESPAWN_SECONDS,locationEntryLevel} from '../data/world/MonsterEcology';
import {ACCURACY_RULES,playerCombatAttributes,enemyCombatAttributes,rollContactHit} from '../combat/common/CombatAccuracy';
import {RESOURCE_RULES,fireManaRegen,resourceMaximum,resourceProfile,synchronizeResource,type ResourceKind} from '../combat/common/ClassResource';
import {SUPPLIES,CHECKPOINT_SUPPLIES,SUPPLY_LOOT_POLICY,isSupplyId,type SupplyId} from '../data/equipment/Supplies';
import {GROWING_EQUIPMENT,growingDescription,growingQuestVisible,growingJournal} from '../data/equipment/GrowingEquipment';
import {GrowingEquipmentLoot,growingOwned} from '../equipment/common/GrowingEquipmentLoot';
import type {EnemyDamageElement} from '../data/combat/EnemyCombat';
import {ChapterJourney} from '../journey/common/ChapterJourney';
import {MercenaryContracts,BOARD,INN,MIRA,guildName} from '../journey/common/MercenaryContracts';
import {guildSteps} from '../journey/locales/MercenaryText';
import {CampaignDirector} from '../cinematics/common/CampaignDirector';
import {EnemyHitResponse} from '../combat/common/EnemyHitResponse';
import {playableArea,chapterForArea,PLAYABLE_CHAPTERS,JOURNEY_TASKS} from '../data/journey/ChapterJourney';
import {COMBAT_LOADOUTS,professionAcceptsItem,prepareCombatLoadout,activateCombatLoadout,weaponCombatFamily,type CombatFamily} from '../progression/common/CombatLoadouts';
import {huntingExperienceView,takeCombatExperience,ensureDailyExperience} from '../progression/common/HuntingExperience';
import {huntingKillExperience} from '../data/progression/HuntingExperience';
import {highlandMainStoryResponse,HRAG_HUNT_OPEN,NAILOS_KEY} from '../data/chapters/chapter-02/MainBossStory';
import {BORDER_RULE,legacyEscortComplete,CAMPAIGN_STAGE_GROUPS,nextCampaignStage,campaignStageKey,campaignStageDone,campaignStageSatisfied,campaignStageExperience,campaignChapterReady} from '../data/journey/CampaignStages';
import {BossLoot,bossRewardKind,bossTimeSeconds} from '../equipment/common/BossLoot';
import {bossDiceReservation,equipmentDropBlocked} from '../equipment/common/EquipmentLootPools';
import {releasedEquipmentChapter} from '../data/equipment/EquipmentLifecycle';
import {isMainStoryBossRematch,mainStoryBoss} from '../data/chapters/MainStoryBosses';
import {QUICK_TEST} from '../debug/common/QuickState';
import {DevelopmentTools,QUICK_LUCKY_RING_SOURCE} from '../debug/common/DevelopmentTools';
import {highlightedEquipment} from '../equipment/common/LootFeedback';
import {PetSystem,freshPets,type PetState} from '../pets/common/PetSystem';
import {PetCombat} from '../pets/common/PetCombat';
import {PetJourneys,validPetJourneyEnemy} from '../pets/common/PetJourneys';
import {petAvailable,recordPetChapterEntry} from '../pets/common/PetAccess';
import {petOutgoingDamage,petIncomingDamage,petMaxHealth,petResourceRecovery,restorePlayerHealth} from '../pets/common/PetBenefits';
import {petBonuses} from '../pets/common/PetSystem';
import {TreasureSystem} from '../treasure/common/TreasureSystem';
import {freshTreasure,treasureEquipmentSourceLabel,type TreasureState} from '../treasure/common/TreasureRules';

// Shared by basic attack execution and its targeting and character displays.

export interface PlayerState extends Point { hp:number; maxHp:number; focus:number; maxFocus:number; resourceVersion:1; staminaPotions:number; manaPotions:number; healthPotions:number; focusPotions:number; gold:number; iron:number; runes:number; cores:number; angle:number; hurtTime:number; shield:number; movingTime:number }
export interface EnemyState extends EnemySpawn { hp:number; maxHp:number; angle:number; phase:'idle'|'approach'|'windup'|'active'|'recovery'|'stagger'|'dead'; phaseTime:number; attackCount:number; targetAngle:number; attackKind:'swing'|'charge'|'shot'|'short'; struck:boolean; markedUntil:number; lightningUntil:number; pushImmuneUntil:number; staggerProtectedUntil:number; halfAnnounced:boolean;combat?:EnemyMoveState;respawnAt?:number;respawnCount?:number;diedAt?:number;spawnedAt?:number;bossHome?:Point;bossReturning?:true }
export interface GroundLoot extends Point {id:string;area:string;item:string;source:string;createdAt:number;count?:number;supplyVersion?:3}

export interface ProjectileState extends Point, SkillProjectileMetadata, EnemyProjectileMetadata { id:string; kind:'arrow'|'staff'|'spell'|'crossbow'|'blade'|'flame'; accuracy?:number; angle:number; speed:number; remaining:number; damage:number; owner:'player'|'enemy'; weapon:string; hits:string[]; leg:'out'|'back'; returning:boolean; charged:boolean; pierce:number; age:number; target?:Point; origin?:Point; releasedAt?:number }
export interface DialogueState { id:string; speaker:string; speakerActor?:string; text:string; options:{id:string;label:string}[] }
export interface ActionState extends AttackFeedbackMetadata { accuracy?:number;attackDamage?:number; id:string; kind:string; elapsed:number; duration:number; angle:number; hits:string[]; emitted:boolean; damage:number; target?:Point; charged?:boolean; skillId?:string; rank?:number; echoCount?:EchoCount; releaseAt?:number;comboStage?:number }
export interface FireZone extends Point { id:string; remaining:number; tick:number; radius:number }
export interface BarrelState extends Point { id:string; fuse:number; exploded:boolean }
export interface EquipmentState { weapon:string; offhand:string|null; head:string|null; chest:string|null; hands:string|null; feet:string|null; ringLeft:string|null; ringRight:string|null; necklace:string|null; spells:[string|null,string|null] }
export interface GameState {
 opening:OpeningJourney;
 achievements:import('../achievements/common/AchievementProgress').AchievementProgress;
 treasure:TreasureState;
 redemption:RedemptionState;
 pets:PetState;
 spirits?:SpiritCollection;
 forging:ForgingState;
 gems:GemState;
 bounty?:BountyOrder;
 dice:DiceState;
 version:3; progression:ProgressionState; combat:CombatState; seed:number; area:string; time:number; sequence:number; revision:number; status:'playing'|'dead'|'complete';
 player:PlayerState; enemies:EnemyState[]; encounters:Record<string,EnemyState[]>; projectiles:ProjectileState[]; fireZones:FireZone[]; barrels:BarrelState[];
 enemyHazards:EnemyHazardState[];
 groundLoot:GroundLoot[];
 flags:Record<string,boolean>; inventory:Record<string,number>; provenance:Record<string,string>; pending:Record<string,number>;
 equipment:EquipmentState; dialogue:DialogueState|null; action:ActionState|null; cooldowns:Record<string,number>;
 receipts:Record<string,string|number|boolean>; merchantStock:Record<string,Record<string,number>>; discoveredMerchants:string[];
 checkpoint:{area:string;x:number;z:number}; dropRolls:Record<string,{roll:number;result:string}>; movedDistance:number; effectCounters:Record<string,number>;
}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const deltaAngle=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const direction=(angle:number,length:number):Point=>({x:Math.sin(angle)*length,z:Math.cos(angle)*length});
const aim=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z);
const finite=(n:unknown,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const record=(x:unknown):x is Record<string,any>=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const point=(x:unknown):x is Point & Record<string,any>=>record(x)&&finite(x.x,-5000,5000)&&finite(x.z,-5000,5000);

function enemyMaxHealth(e:EnemySpawn):number {
  const def=CAMPAIGN_ENEMY_TEMPLATES[e.templateId??e.bossId??''],level=e.level??def?.level??1;
  // Explicit practice/custom targets keep their authored budget. They are not
  // campaign content, and must not be level-multiplied again on retry.
  if(e.trainingDummy)return 'maxHp' in e&&typeof e.maxHp==='number'?e.maxHp:e.hp??1000000;
  const story=mainStoryBoss(e.bossId??e.templateId);
  if(story)return story.maxHp;
  if(!def&&e.hp!==undefined)return 'maxHp' in e&&typeof e.maxHp==='number'?e.maxHp:e.hp;
  return campaignFighter(e)?.maxHp??enemyContentHealth({...e,level});
 }
export function freshEnemyState(e:EnemySpawn):EnemyState {const def=CAMPAIGN_ENEMY_TEMPLATES[e.templateId??e.bossId??''],level=e.level??def?.level??1,maxHp=enemyMaxHealth(e),movement=enemyProfile(e)?.movement,angle=movement?.stationary&&movement.facingPoint?aim(e,movement.facingPoint):0;const enemy:EnemyState={...e,level,hp:maxHp,maxHp,angle,phase:'idle',phaseTime:.35,attackCount:0,targetAngle:angle,attackKind:'swing',struck:false,markedUntil:0,lightningUntil:0,pushImmuneUntil:0,staggerProtectedUntil:0,halfAnnounced:false};
  if(enemyProfile(enemy)?.bossEncounter){
   const home=enemy.bossHome??e;
   enemy.bossHome={x:home.x,z:home.z};enemy.x=home.x;enemy.z=home.z;delete enemy.bossReturning;delete enemy.combat;
  }
  return enemy;
}

type StepInput=InputFrame & {moveX:number;moveZ:number;moving:boolean;moveAngle:number|undefined};

/** Simulation uses the saved world clock; daily XP uses an injectable calendar.
 * Rules are independent of the renderer and storage platform. */
export class GameSession {
 state:GameState;
 readonly developmentTools=new DevelopmentTools({state:()=>this.state,changed:()=>this.changed(),grant:(id,source)=>this.grant(id,1,source)});
 dirty=false;
 private areaDef:AreaDef|null=null;
 private chapterTwoAnchor:{area:string;eventId:string;objectId:string}|undefined;
 // Presentation profiles configure travel speed without changing saved state.
 private movementSpeed=3.6;
 setMovementSpeed(metresPerSecond:number){if(Number.isFinite(metresPerSecond)&&metresPerSecond>0)this.movementSpeed=metresPerSecond;}
 basicAttackProfile(){return BASIC_ATTACK[EQUIPMENT[this.state.equipment.weapon]?.kind as keyof typeof BASIC_ATTACK]??BASIC_ATTACK.sword;}
 /** Facing is locked during an action, except while drawing a bow or when
  * the action can finish in this frame. */
 needsBasicAim(dt:number,attack:boolean):boolean {
  const s=this.state,a=s.action;
  if(!a)return attack;
  if(a.kind==='bowAim')return true;
  return attack&&a.elapsed+dt>=a.duration;
 }
 basicAutoAimTarget():Point|undefined {
  const s=this.state,p=s.player,profile=this.basicAttackProfile();let nearest:EnemyState|undefined,best=Infinity;
  for(const enemy of s.enemies){
   if(enemy.hp<=0)continue;
   const metres=dist(p,enemy);
   if(metres>best||metres===best&&nearest&&enemy.id.localeCompare(nearest.id)>=0)continue;
   const reach=profile.rangeMetres+(profile.angleDegrees>0?Math.max(.25,enemyHurtRadius(enemy)-.05):0);
   if(metres>reach+.001||!this.visible(p,enemy))continue;
   nearest=enemy;best=metres;
  }
  return nearest?{x:nearest.x,z:nearest.z}:undefined;
 }
 private previous:InputFrame={x:0,z:0};
 private events:GameEvent[]=[];
 private automaticSkillUpgrades=new Map<string,{rank:number;time:number}>();
 private merchant:string|null=null;
 private merchantAnchor:InteractionDef|null=null;
 private navigation=new Map<string,{points:Point[];until:number}>();
 private secondaryCounts=new Map<string,number>();
 private explosionDamage=new Map<string,number>();
 private nextSupplySweep=0;
 private readonly pendingEarlySpawns:EnemySpawn[]=[];
 private readonly meleeChain=new MeleeCombo();
 private rewardedEvadeAction='';
 private lastPlayerHitId:string|undefined;
 private tacticalCounterAction:{id:string;until:number}|undefined;
 private combatRules:PureCombat=new PureCombat({state:()=>this.state,visible:(a,b)=>this.visible(a,b),height:p=>this.world.height(p),move:(p,d,r)=>this.move(p,d,r),id:p=>this.id(p),emit:(type,text,extra)=>this.emit(type,text,extra),damage:(e,value,cast,element,angle,critical,damageType,echo)=>this.damageEnemy(e,value,cast,element==='relic'||element==='relicPhysical'||element==='secondary'||element==='burn'?element:['FIR','THU'].includes(element)?'spell':'pure',angle,{element,critical,damageType,echo}),miss:(e,action,chance,roll)=>this.missEnemy(e,action,chance,roll),anchors:()=>this.enemyRules.anchors(),damageAnchor:(id,damage,action)=>{
  const s=this.state,cast=s.combat.casts.find(c=>c.id===action);
  const amount=Math.round(petOutgoingDamage(s,damage));
  return this.enemyRules.damageAnchor(id,cast?.critical?amount*finalCriticalFactor(s,cast.equipment):amount,action);
 },changed:()=>this.changed()});
 private lootRules=new CampaignLoot({state:()=>this.state,grant:(item,count,source,at)=>at?this.dropEquipment(item,source,at):this.grant(item,count,source),supply:(item,count,source,at)=>this.dropSupply(item,count,source,at),cultivation:enemy=>this.cultivation.defeat(enemy),changed:()=>this.changed(),emit:(type,text,extra)=>this.emit(type,text,extra)});
 readonly bossLoot=new BossLoot({state:()=>this.state,now:()=>this.calendarNow(),grant:(item,source,at)=>this.dropEquipment(item,source,at),collect:(item,source)=>this.grant(item,1,source),drills:(source,count)=>this.gems.reward(source,0,count),changed:()=>this.changed(),emit:(t,m,x)=>this.emit(t,m,x)});
 revealBossDice(source:string){const view=this.canApproachInteraction()?this.bossLoot.claimDice(source):null;return {view,events:this.drain()};}
 private growingLoot=new GrowingEquipmentLoot({state:()=>this.state,changed:()=>this.changed(),emit:(t,m,x)=>this.emit(t,m,x)});
 readonly forging=new EquipmentForging({state:()=>this.state,availability:()=>this.forgingAvailability(),id:p=>this.id(p),changed:()=>this.changed(),recalculate:()=>this.recalculate(),emit:(t,m)=>this.emit(t,m)});
 private combatRewardIdle=false;
 readonly cultivation=new CultivationRewards({materialBoost:()=>{const view=this.huntingExperience();return view.materialBoost||this.combatRewardIdle&&view.idleEarned>=view.idleCap;},state:()=>this.state,availability:()=>this.forgingAvailability(),dismantlingAvailability:()=>this.state.dialogue?{available:false,reason:'请先结束当前交谈'}:this.equipmentAvailability(),id:p=>this.id(p),changed:()=>this.changed(),emit:(t,m,extra)=>this.emit(t,m,extra)});
 readonly gems=new GemWorkshop({state:()=>this.state,atMira:()=>this.mercenaries.atMira(),availability:()=>this.gemAvailability(),shopAvailability:merchant=>this.merchantAvailability(merchant),id:p=>this.id(p),changed:()=>this.changed(),recalculate:()=>this.recalculate(),emit:(t,m)=>this.emit(t,m)});
 readonly trading=new Trading({state:()=>this.state,access:m=>this.merchantAvailability(m),equipment:(m,id)=>this.buy(m,id),gems:(m,id,n)=>this.gems.purchase(m,id,n),id:p=>this.id(p),changed:()=>this.changed()});
 claimPendingGold(){const amount=collectGold(this.state);if(amount)this.changed();return amount;}
 pendingGold(){return pendingGold(this.state);}
 readonly redemption=new Redemptions({state:()=>this.state,availability:()=>this.redemptionAvailability(),prepareWeapon:(next,id,source,amount)=>this.prepareRedemptionWeapon(next,id,source,amount),commit:next=>this.commitRedemption(next)});
 redemptionEvents():GameEvent[]{return this.drain();}
 readonly pets=new PetSystem({state:()=>this.state,recalculate:()=>{this.petCombat.sync();this.recalculate();},availability:()=>this.preparationAvailability(),id:p=>this.id(p),changed:()=>this.changed(),emit:(t,m)=>this.emit(t,m)});
 private petCombat=new PetCombat({state:()=>this.state,visible:(a,b)=>this.visible(a,b),echo:(target,value,pet)=>this.petEcho(target,value,pet),emit:(t,m,x)=>this.emit(t,m,x),changed:()=>this.changed()});
 readonly petJourneys=new PetJourneys({state:()=>this.state,world:()=>this.world,safe:()=>this.safe(),spawn:spawns=>this.spawnPetTrial(spawns),changed:()=>this.changed(),emit:(t,m,x)=>this.emit(t,m,x),reward:source=>this.pets.recordProgress(source)});
 readonly journey=new ChapterJourney({state:()=>this.state,grant:(id,source)=>this.grant(id,1,source),experience:(source,amount)=>{this.gainExperience(source,amount);this.gems.reward(source,10,2);this.cultivation.reward(source,chapterForArea(this.state.area));},changed:()=>this.changed(),emit:(type,text,extra)=>this.emit(type,text,extra)});
 readonly treasure=new TreasureSystem({state:()=>this.state,safe:()=>this.safe()&&!this.inCombat(),visible:(a,b)=>this.visible(a,b),grant:(id,source)=>this.grant(id,1,source),grantGems:source=>this.gems.treasureReward(source),changed:()=>this.changed(),emit:(type,text,extra)=>this.emit(type,text,extra)});
 private contractDay(commit=false){
  if(commit&&ensureDailyExperience(this.state.receipts,this.calendarNow(),this.state.progression.level))this.changed();
  return this.huntingExperience().day;
 }
 readonly mercenaries=new MercenaryContracts({
  game:this,day:commit=>this.contractDay(commit),grant:(id,source)=>this.grant(id,1,source),
  near:id=>{
   const s=this.state,anchor=this.areaDef?.objects.find(o=>o.id===id);
   return s.area===INN&&this.areaDef?.id===INN&&!!anchor&&s.status!=='dead'&&!s.dice.active
    &&this.safe()&&!this.inCombat()&&interactionInRange(this.world,s.player,anchor);
  },
  show:(id,title,text,options)=>this.dialogue(id,title,text,options),
  changed:()=>this.changed(),emit:(type,text,data)=>this.emit(type,text,data),
  offer:()=>{this.offer();},
 });
 readonly highlandErrands=new HighlandErrands({
  state:()=>this.state,day:commit=>this.contractDay(commit),safe:()=>this.safe()&&!this.inCombat(),dialogue:(id,title,body,options)=>this.dialogue(id,title,body,options),
  changed:()=>this.changed(),experience:(source,amount)=>this.gainExperience(source,amount),emit:(type,message,extra)=>this.emit(type,message,extra),
  treasure:()=>{const p=this.state.player;p.healthPotions=Math.min(SUPPLIES.SUPPLY_HEALTH.capacity,p.healthPotions+1);p.iron=Math.min(9999,p.iron+2);this.changed();},
  forge:(item,source)=>this.grant(item,1,source),
 });
 readonly campaign=new CampaignDirector({state:()=>this.state,spawnWave:enemies=>this.spawnCampaignWave(enemies),experience:(source,amount)=>{this.gainExperience(source,amount);},changed:()=>this.changed(),emit:(type,text,extra)=>this.emit(type,text,extra)});
 readonly chapterTwo=new ChapterTwoEncounters({state:()=>this.state,withdraw:ids=>this.withdrawEncounterEnemies(ids),battleReady:()=>this.campaign.battleReady(),changed:()=>this.changed(),emit:(type,text)=>this.emit(type,text)});
 get enemyWaves(){return this.enemyRules.waves;}
 private enemyRules:EnemyCombat=new EnemyCombat({speed:e=>this.combatRules.enemySpeed(e),playerRunSpeed:()=>this.movementSpeed,state:()=>this.state,id:prefix=>this.id(prefix),visible:(a,b)=>this.visible(a,b),move:(p,d,r)=>this.move(p,d,r),path:(a,b)=>this.world.path?.(a,b)??[],emit:(type,text,extra)=>this.emit(type,text,extra),hurt:(damage,source,heavy,element,ground,hitId,previousStepHitId)=>this.hurt(damage,source,heavy,element,ground,hitId,undefined,previousStepHitId),changed:()=>this.changed()});
 private hitResponse=new EnemyHitResponse({state:()=>this.state,move:(e,d,r)=>this.move(e,d,r),height:p=>this.world.height(p),shift:(e,d)=>this.enemyRules.shiftCaster(e,d),emit:(t,m,x)=>this.emit(t,m,x)});
 petCombatView(){return this.petCombat.view();}
 petSkillStatus(id:string){return this.petCombat.status(id);}
 enemyHitReaction(id:string){return this.hitResponse.view(id);}
  constructor(seed:number, private world:WorldQuery,private calendarNow:()=>number=Date.now) {
  const n=Number.isFinite(seed)?Math.floor(Math.abs(seed))%2147483646+1:73014;
  this.state={achievements:{},opening:{step:'appearance',hair:'dante'},treasure:freshTreasure(),redemption:freshRedemptions(),pets:freshPets(),gems:freshGems(),forging:freshForging(),dice:freshDiceState(),version:3,progression:freshProgression(),combat:freshCombat(),seed:n,area:'S01-T1',time:0,sequence:0,revision:0,status:'playing',player:{x:0,z:0,hp:120,maxHp:120,focus:100,maxFocus:100,resourceVersion:1,staminaPotions:2,manaPotions:2,healthPotions:3,focusPotions:2,gold:0,iron:0,runes:0,cores:0,angle:0,hurtTime:0,shield:0,movingTime:0},enemies:[],encounters:{},projectiles:[],fireZones:[],barrels:[],flags:{},inventory:{W01:1,W07:1,W11:1},provenance:{W01:'initial',W07:'initial',W11:'initial'},pending:{},equipment:{weapon:'W01',offhand:null,head:null,chest:null,hands:null,feet:null,ringLeft:null,ringRight:null,necklace:null,spells:[null,null]},dialogue:null,action:null,cooldowns:{},receipts:{initial:true,[OPENING_SOURCE]:true,'lifecycle:v3':true},merchantStock:Object.fromEntries(Object.entries(MERCHANTS).map(([id,m])=>[id,{...m.stock}])),discoveredMerchants:[],checkpoint:{area:'S01-T1',x:0,z:0},dropRolls:{},movedDistance:0,effectCounters:{},enemyHazards:[],groundLoot:[]};
  this.state.receipts[BORDER_RULE]=true;
  for(const key of CAMPAIGN_RULE_RECEIPTS)this.state.receipts[key]=true;
  prepareCombatLoadout(this.state.combat,this.state.equipment.weapon,this.state.progression);
 }
 private redemptionAvailability():{available:boolean;reason:string}{
  if(this.developmentTools.enabled)return {available:false,reason:'验证旅程不能兑换奖励'};
  const s=this.state;
  if(s.status==='dead'||s.player.hp<=0)return {available:false,reason:'请先返回检查点，再领取礼包'};
  if(s.dialogue||s.dice.active)return {available:false,reason:'请先完成当前交谈或检定'};
  return {available:true,reason:''};
 }
 /** Prepare ownership on an isolated snapshot. Live rules/events never see a half-package. */
 private prepareRedemptionWeapon(next:GameState,item:string,source:string,amount=1):boolean {
  const id=canonicalItem(item),def=EQUIPMENT[id],owned=next.inventory[id]??0;
  if(!def||def.kind==='spell'||!Number.isSafeInteger(amount)||amount<=0||owned+amount>equipmentStackLimit(id)||GROWING_EQUIPMENT[id]&&growingOwned(next,id)||next.receipts[bossDiceReservation(id)]!==undefined||next.groundLoot.some(drop=>drop.item===id))return false;
  next.inventory[id]=owned+amount;next.receipts[`grant:${source}:${id}`]=true;
  if(!owned){next.provenance[id]=source;if(GROWING_EQUIPMENT[id])next.receipts[`growing-owned:${id}`]=source;
   recordEquipmentAcquisition(next,id,source);}
  return true;
 }
 /** SaveStore writes this whole validated result immediately; a write failure only retries saving. */
 private commitRedemption(next:GameState):boolean {
  const previous=this.state;
  if(next.seed!==previous.seed||next.area!==previous.area||next.revision!==previous.revision||!this.redemptionAvailability().available)return false;
  try{validateSnapshot(next);}catch{return false;}
  this.state=next;this.changed();
  for(const id of Object.keys(next.inventory))if((next.inventory[id]??0)>(previous.inventory[id]??0)&&next.provenance[id]?.startsWith('redeem:'))this.emit('item',`获得${EQUIPMENT[id].name}`,{id,value:next.inventory[id]-(previous.inventory[id]??0)});
  return true;
 }
 private contentVersion=0;
 /** Changes sent by gameplay systems, excluding the automatic frame tick. */
 get contentRevision(){return this.contentVersion;}
 private markDirty(){this.state.revision++;this.dirty=true;}
 get heroName(){return this.state.opening.name??DEFAULT_HERO_NAME;}
 heroText(text:string){
  const name=this.state.opening.name;
  return name?text.replace(/拉斐尔|\bRaphael\b/g,name):text;
 }
 renameHero(value:string,commit:()=>boolean):boolean{
  const name=value.trim(),o=this.state.opening;
  if(!validHeroName(name)||o.step!=='appearance'&&o.step!=='complete')return false;
  if(name===this.heroName)return true;
  const previous=o.name,dirty=this.dirty,revision=this.state.revision;
  if(name===DEFAULT_HERO_NAME)delete o.name;else o.name=name;
  this.markDirty();
  let saved=false;
  try{
   saved=commit();
   if(saved)this.contentVersion++;
   return saved;
  }finally{
   if(!saved){
    if(previous===undefined)delete o.name;else o.name=previous;
    this.state.revision=revision;this.dirty=dirty;
   }
  }
 }
 advanceOpening(command:string,enteredName?:string):boolean{
  const s=this.state,o=s.opening,name=enteredName?.trim();
  if(name!==undefined&&(!validHeroName(name)||!(o.step==='appearance'||o.step==='guide'&&!o.topic)))return false;
  if(!advanceOpening(o,command,s.seed))return false;
  if(name===DEFAULT_HERO_NAME)delete o.name;
  else if(name!==undefined)o.name=name;
  this.changed();return true;
 }
 backpackAction(action:string){
  const s=this.state;
  if(s.status==='dead'||s.dialogue||s.dice.active)return [];
  this.mercenaries.backpack(action);
  return this.drain();
 }
 bossChests(action:BossChestCommand,save:()=>boolean){
  const s=this.state;
  if(s.status==='dead'||s.dialogue||s.dice.active)return false;
  const next={...s,receipts:{...s.receipts},inventory:{...s.inventory},provenance:{...s.provenance},
   player:{...s.player},dice:{...s.dice,gear:{...s.dice.gear}},gems:clone(s.gems),...(s.spirits?{spirits:clone(s.spirits)}:{})};
  const oldDirty=this.dirty,version=this.contentVersion,count=this.events.length;
  this.state=next;
  let saved=false;
  try{
   if(!changeBossChests(this,action,(id,key)=>this.grant(id,1,key)))return false;
   this.changed();saved=save();return saved;
  }finally{
   this.events.length=count;
   if(!saved){this.state=s;this.dirty=oldDirty;this.contentVersion=version;}
  }
 }
 welcomeChests(id:string,action:WelcomeAction,revision:number,save:()=>boolean):boolean{
  const s=this.state;
  if(s.revision!==revision||s.status==='dead'||s.dialogue||s.dice.active)return false;
  const next={...s,receipts:{...s.receipts}};
  if(action.kind!=='pick'){
   if(id.startsWith('wg'))next.gems=clone(s.gems);
   else if(s.spirits)next.spirits=clone(s.spirits);
  }
  return changeWelcome(next,id,action)&&this.saveWelcomeChange(next,save);
 }
 synthesizeSpirit(id:string,revision:number,save:()=>boolean):boolean{
  return this.spiritAction({kind:'fuse',id},revision,save);
 }
 spiritAction(action:SpiritAction,revision:number,save:()=>boolean):boolean{
  const s=this.state;
  if(s.opening.step!=='complete'||s.revision!==revision||s.status==='dead'||s.dialogue||s.dice.active)return false;
  const spirits=changeSpirit(s.spirits,action);
  return !!spirits&&this.saveWelcomeChange({...s,spirits},save);
 }
 private saveWelcomeChange(next:GameState,save:()=>boolean):boolean{
  const s=this.state,dirty=this.dirty;
  this.state=next;this.markDirty();
  let saved=false;
  try{
   saved=save();
   if(saved)this.contentVersion++;
   return saved;
  }finally{
   if(!saved){this.state=s;this.dirty=dirty;}
  }
 }
 claimOpeningWeapon():boolean{
  const s=this.state,o=s.opening;
  if(o.step!=='result'||!o.family||!o.score||s.receipts[OPENING_SOURCE]!==true||!this.equipmentAvailability().available)return false;
  const item=openingWeapon(o.family,o.score);
  if(!s.inventory[item])this.grant(item,1,OPENING_SOURCE);
  if(!this.applyCombatLoadout(o.family,item))return false;
  s.receipts[OPENING_SOURCE]=item;o.step='guide';this.changed();return true;
 }
 private changed(){this.contentVersion++;this.markDirty();}
 setBossPreference(id:string,followed:boolean){
  if(id.length>140||!/^[A-Za-z0-9_-]+\/[A-Za-z0-9_:-]+$/.test(id))return;
  const key=`boss-ui:follow:${id}`;
  if((this.state.receipts[key]===true)===followed)return;
  if(followed)this.state.receipts[key]=true;else delete this.state.receipts[key];
  this.changed();
 }
 rememberBossNotice(id:string,token:string){
  if(id.length>140||!/^[A-Za-z0-9_-]+\/[A-Za-z0-9_:-]+$/.test(id)||!/^(alive|ready):\d+$/.test(token))return;
  const key=`boss-ui:noticed:${id}`;if(this.state.receipts[key]===token)return;
  this.state.receipts[key]=token;this.changed();
 }
 private emit(type:string,text?:string,extra:Record<string,unknown>={}){this.events.push({type,text,...extra});}
 private drain(){this.petCombat.observe(this.events);const events=this.events;this.events=[];return events;}
 private id(prefix:string){return `${prefix}:${++this.state.sequence}`;}
 private once(id:string,work:()=>void){if(this.state.receipts[id])return false;work();this.state.receipts[id]=true;this.changed();return true;}
 private gold(id:string,n:number){this.once(id,()=>{const amount=claimEconomyGold(this.state,id);if(amount)this.emit('reward',`金币 +${amount}`,{id,value:amount});});}
 private dropEquipment(item:string,source:string,at:Point){
  const s=this.state,id=canonicalItem(item),def=EQUIPMENT[id];if(!def||equipmentDropBlocked(s,id))return;
  // A pile owns its roll until pickup; inventory and forging begin only then.
  const siblings=s.groundLoot.filter(d=>d.area===s.area&&dist(d,at)<1.1).length;
  const candidate=siblings?this.world.move(at,direction(siblings*2.4,.65),.16):at;
  const place=point(candidate)&&this.visible(at,candidate)?candidate:at;
  const drop:GroundLoot={id:this.id('loot'),area:s.area,item:id,source,x:place.x,z:place.z,createdAt:s.time};
  s.groundLoot.push(drop);this.changed();this.emit('loot_drop',`${def.name}掉落在地，靠近后拾取`,{id:drop.id,item:id,at:{x:drop.x,z:drop.z}});
 }
 private pruneSupplies(force=false){
  const s=this.state;if(!force&&s.time<this.nextSupplySweep)return;this.nextSupplySweep=s.time+.5;
  const length=s.groundLoot.length;
  s.groundLoot=s.groundLoot.filter(d=>!isSupplyId(d.item)||d.createdAt+SUPPLY_LOOT_POLICY.lifetimeSeconds>s.time);
  if(s.groundLoot.length!==length)this.changed();
 }
 private dropSupply(item:SupplyId,count:number,source:string,at:Point){
  const s=this.state;if(s.groundLoot.some(d=>d.source===source))return;this.pruneSupplies(true);
  const supplies=s.groundLoot.filter(d=>isSupplyId(d.item)),local=supplies.filter(d=>d.area===s.area);
  const oldest=(drops:GroundLoot[])=>drops.reduce((a,b)=>a.createdAt<=b.createdAt?a:b);
  const discard=local.length>=SUPPLY_LOOT_POLICY.maxPilesPerArea?oldest(local):supplies.length>=SUPPLY_LOOT_POLICY.maxPiles?oldest(supplies):undefined;
  if(discard)s.groundLoot=s.groundLoot.filter(d=>d.id!==discard.id);
  const siblings=s.groundLoot.filter(d=>d.area===s.area&&dist(d,at)<1.1).length,candidate=siblings?this.world.move(at,direction(siblings*2.4,.65),.16):at;
  const place=point(candidate)&&this.visible(at,candidate)?candidate:at;
  const drop:GroundLoot={id:this.id('loot'),area:s.area,item,count,source,supplyVersion:3,x:place.x,z:place.z,createdAt:s.time};
  s.groundLoot.push(drop);this.changed();this.emit('loot_drop',`${SUPPLIES[item].name} ×${count}`,{id:drop.id,item,count,at:{x:drop.x,z:drop.z}});
 }
 canPickupLoot(drop:GroundLoot){const def=isSupplyId(drop.item)?SUPPLIES[drop.item]:undefined;return def?this.state.player[def.stock]<def.capacity:(this.state.inventory[drop.item]??0)<equipmentStackLimit(drop.item)&&(!GROWING_EQUIPMENT[drop.item]||!growingOwned(this.state,drop.item,drop.id));}
 nearbyLoot(includeUnavailable=false){return this.state.groundLoot.filter(d=>d.area===this.state.area&&(includeUnavailable||this.canPickupLoot(d))&&dist(d,this.state.player)<=LOOT_PICKUP_RADIUS&&this.visible(this.state.player,d)).sort((a,b)=>Number(!this.canPickupLoot(a))-Number(!this.canPickupLoot(b))||Number(isSupplyId(a.item))-Number(isSupplyId(b.item))||dist(a,this.state.player)-dist(b,this.state.player)||a.id.localeCompare(b.id));}
 private collectSupply(drop:GroundLoot){
  if(!isSupplyId(drop.item))return;
  const def=SUPPLIES[drop.item],p=this.state.player,count=drop.count??1,taken=Math.min(count,def.capacity-p[def.stock]);
  if(taken<=0)return;
  p[def.stock]+=taken;if(taken===count)this.state.groundLoot=this.state.groundLoot.filter(d=>d.id!==drop.id);else drop.count=count-taken;
  this.changed();this.emit('supply_pickup',`${def.name} +${taken}`,{id:drop.id,item:drop.item,value:taken,remaining:count-taken});
 }
 private collectGroundEquipment(drop:GroundLoot){
  if(!this.canPickupLoot(drop))return;
  const owned=this.state.inventory[drop.item]??0;
  this.grant(drop.item,1,drop.source,drop.id);
  // Only remove the physical drop after its real inventory transaction succeeds.
  if((this.state.inventory[drop.item]??0)<=owned)return;
  this.state.groundLoot=this.state.groundLoot.filter(d=>d.id!==drop.id);this.changed();
 }
 private collectNearbyLoot(){
  if(this.state.player.hp<=0)return;
  for(const drop of this.state.groundLoot){
   if(drop.area!==this.state.area||dist(drop,this.state.player)>LOOT_PICKUP_RADIUS||!this.canPickupLoot(drop)||!this.visible(this.state.player,drop))continue;
   if(isSupplyId(drop.item))this.collectSupply(drop);
   else if(highlightedEquipment(EQUIPMENT[drop.item]?.quality??''))this.collectGroundEquipment(drop);
  }
 }
 pickupLoot(id:string):GameEvent[]{
  const s=this.state,drop=s.groundLoot.find(d=>d.id===id&&d.area===s.area);
  if(!drop||s.status==='dead'||s.player.hp<=0||s.dialogue||s.dice.active||s.action)return [];
  if(dist(s.player,drop)>LOOT_PICKUP_RADIUS||!this.visible(s.player,drop)){this.emit('notice','靠近并绕过阻挡后拾取');return this.drain();}
  if(isSupplyId(drop.item)){if(!this.canPickupLoot(drop))this.emit('notice',`${SUPPLIES[drop.item].name}已满`);else this.collectSupply(drop);return this.drain();}
  if(!this.canPickupLoot(drop)){this.emit('notice',`${EQUIPMENT[drop.item].name}已满 · ${equipmentStackLimit(drop.item)}/${equipmentStackLimit(drop.item)}`);return this.drain();}
  this.collectGroundEquipment(drop);return this.drain();
 }
 corpseOpacity(enemy:EnemyState){return enemy.hp>0?1:enemy.diedAt===undefined?0:clamp((enemy.diedAt+CORPSE_SECONDS-this.state.time)/3,0,1);}
 private grant(item:string,count:number,source:string,lootId?:string){
  const id=canonicalItem(item),def=EQUIPMENT[id];if(RETIRED_SPELL_TO_SKILL[id]){this.state.receipts[`legacy-skill:${source}:${id}`]=true;this.emit('skill_learned','传承已记录；技能按章节开放，强化请分配技能点',{id:RETIRED_SPELL_TO_SKILL[id]});this.changed();return;}if(!def)return;
  const owner=this.state.receipts[bossDiceReservation(id)];if(owner!==undefined&&owner!==source)return;
  if(def.quality==='传奇'||def.quality==='神器'){
   if(this.state.inventory[id]||this.state.groundLoot.some(drop=>drop.item===id&&drop.id!==lootId))return;
   count=1;
  }
  if(GROWING_EQUIPMENT[id]){if(growingOwned(this.state,id,lootId)){this.emit('notice',`${def.name}本旅程已经获得过，不会重复领取。`);return;}this.state.receipts[`growing-owned:${id}`]=source;count=1;}
  const owned=this.state.inventory[id]??0,accepted=Math.max(0,Math.min(count,equipmentStackLimit(id)-owned));
  if(!accepted){this.emit('notice',`${def.name}已达叠加上限 ${equipmentStackLimit(id)}`);return;}
  this.state.inventory[id]=owned+accepted;
  this.state.provenance[id]??=source;this.state.receipts[`grant:${source}:${id}`]=true;
  // Ownership and its record are final at pickup; no confirmation is queued.
  if(!owned)recordEquipmentAcquisition(this.state,id,source);
  this.emit('item',`获得${def.name}${accepted>1?` ×${accepted}`:''}`,{id,value:accepted,...(lootId?{lootId}:{})});this.changed();
 }
 enter(area:AreaDef,entry?:Point,fastTravel=false):GameEvent[]{
  this.hitResponse.reset();this.meleeChain.reset();
  this.enemyRules.reset();
  const same=this.state.area===area.id;if(!same)this.state.dice.active=null;
  if(!same)this.combatRules.resetTransient();
  if(this.areaDef)this.state.encounters[this.areaDef.id]=clone(this.state.enemies);
  this.areaDef=area;this.state.area=area.id;
  const p=entry??(same&&this.state.encounters[area.id]?this.state.player:area.spawn);
  this.state.player.x=clamp(p.x,-area.width/2+.35,area.width/2-.35);this.state.player.z=clamp(p.z,-area.depth/2+.35,area.depth/2-.35);
  // Saved/return positions can predate new furniture. Repair only an embedded
  // player through the scene's existing safe-position recovery, as for enemies.
  const playerPosition=this.world.recoverPosition?.(this.state.player,PLAYER_RADIUS,area.id);
  if(playerPosition){this.state.player.x=playerPosition.x;this.state.player.z=playerPosition.z;}
  this.alignDoorPosition(area,true);
  this.state.enemies=(this.state.flags[`visited:${area.id}`]&&this.state.encounters[area.id]?clone(this.state.encounters[area.id]):area.enemies.filter(e=>earlyEnemyActive(e.id,this.state.flags)).map(e=>this.spawn(e))).filter(enemy=>!chapterTwoEnemyRetired(this.state,enemy.id));
  this.chapterTwoAnchor=undefined;
  this.syncHuntingPacks();
  // A cached area can gain guards or story bosses while the player is away.
  // Guidance runs before the next tick, including on a waypoint arrival.
  if(this.state.encounters[area.id])this.syncEarlyEnemies();
  deployChainwellGuards(this.state,e=>this.spawn(e));
  // Scenery may have changed since this encounter was saved. Repair only living
  // actors inside a collider; retain health, deaths, respawn clocks and rewards.
  for(const enemy of this.state.enemies){
   if(enemy.hp<=0)continue;
   const radius=Math.max(.35,enemyHurtRadius(enemy));
   if(enemyProfile(enemy)?.bossEncounter){
    const home=enemy.bossHome??area.enemies.find(spawn=>spawn.id===enemy.id)??enemy;
    const valid=this.world.recoverPosition?.(home,radius,area.id)??home;
    enemy.bossHome={x:valid.x,z:valid.z};
   }
   const position=this.world.recoverPosition?.(enemy,radius,area.id);
   if(position&&(position.x!==enemy.x||position.z!==enemy.z)){
    enemy.x=position.x;enemy.z=position.z;enemy.combat=undefined;
    if(!enemy.bossReturning){enemy.phase='recovery';enemy.phaseTime=.5;}
   }
  }
  if(!fastTravel)this.pruneSupplies(true);
  // Resolve eligible packs before the first guidance query, even after
  // teleporting. The scene transition still rolls back on a failed load.
  this.respawnHunts();
  this.state.encounters[area.id]=clone(this.state.enemies);
  this.state.projectiles=[];this.state.fireZones=[];this.state.action=null;this.state.dialogue=null;this.previous={x:0,z:0};this.merchant=null;this.merchantAnchor=null;this.navigation.clear();
  this.state.barrels=area.obstacles.filter(o=>o.kind==='barrel').map((o,i)=>({id:`${area.id}:barrel:${i}`,x:o.x,z:o.z,fuse:-1,exploded:!!this.state.flags[`${area.id}:barrel:${i}:exploded`]}));
  this.state.flags[`visited:${area.id}`]=true;
  if(!fastTravel&&playableArea(area.id))this.state.flags[`waypoint:${area.id}`]=true;
  if(!fastTravel&&chapterForArea(area.id)>=2&&unlockSkills(this.state.progression,true)){
   activateCombatLoadout(this.state.combat,this.state.progression);this.state.progression.ultimateGiftClaimed=true;this.state.combat.charge=0;
   this.emit('notice','全部技能已开放为1级，获得2技能点。');this.spendAutomaticSkillPoints();
  }
  if(!fastTravel&&area.checkpoint&&this.safe())this.setCheckpoint();
  recordPetChapterEntry(this.state);this.petCombat.clearTransient();this.recalculate();this.changed();this.emit('area',area.name,{id:area.id});return this.drain();
 }
 private syncEarlyEnemies(){
  if(!this.areaDef||this.state.status==='dead')return;
  const {flags,receipts,enemies}=this.state;
  const pending=earlyPendingSpawns(this.areaDef,flags,receipts,enemies,this.pendingEarlySpawns);
  if(!pending.length)return;
  for(const definition of pending)enemies.push(this.spawn(definition));
  pending.length=0;this.changed();
 }
 private spawn(e:EnemySpawn&{respawnCount?:number}):EnemyState{
  const enemy=freshEnemyState(e);
  // Keep the original timestamp on retry/restoration; only real new lives get a new one.
  if(bossKind(e)&&enemy.spawnedAt===undefined&&!('phase' in e))enemy.spawnedAt=bossTimeSeconds(this.state,this.calendarNow());
  return enemy;
 }
 private enemyDamage(e:EnemyState,base:number){const def=CAMPAIGN_ENEMY_TEMPLATES[e.templateId??e.bossId??''],reference=e.kind==='captain'?22:e.kind==='shield'?16:e.kind==='archer'?14:12;return (def?.baseDamage??def?.damage??reference)*(base/reference)*enemyDamageMultiplier(e);}
 private petEligibleTarget(enemy:EnemyState):boolean {
  return !enemy.trainingDummy&&(!enemy.trainingEnemy||validPetJourneyEnemy(this.state,enemy));
 }
 private petEcho(enemy:EnemyState,damage:number,pet:string):boolean {
  const s=this.state;if(!petAvailable(s)||s.player.hp<=0||s.status==='dead'||!s.enemies.includes(enemy)||enemy.hp<=0||bossDisengaged(enemy,s.player)||!this.petEligibleTarget(enemy)||!Number.isFinite(damage)||damage<=0||!this.visible(s.player,enemy))return false;
  // Echoes copy post-mitigation health lost by the triggering hit.
  const amount=damage;
  const before=enemy.hp;enemy.hp=Math.max(0,enemy.hp-amount);this.recordCombat(enemy);
  this.emit('hit',undefined,{id:enemy.id,value:amount,hpLost:before-enemy.hp,source:'pet',element:'pet',action:this.id('pet-echo'),petEligible:false,critical:false,lethal:enemy.hp<=0,at:{x:enemy.x,z:enemy.z},pet});this.changed();return true;
 }
 bountyLedger(){return bountyLedger(this.state,this.huntingExperience().day);}
 /** A contract uses the local spawn art, never a regular pack member or its rewards. */
 private revealBounty(b:BountyOrder,pursuit:boolean):boolean{
  const s=this.state,p=s.player,stop=guildStop(b),clue=HUNT_ENCOUNTERS[b.area]?.[b.site];
  if(s.area!==b.area||s.enemies.length>=200)return false;
  const templateId=isGuildJob(b.kind)?(pursuit?GUILD_POSTINGS[b.kind].chase:stop?.enemy):bountyWanted(b)?'R1-1':clue?.templateId;
  if(!templateId)return false;
  for(let i=0;i<8;i++){
   const theta=Math.PI/4*((i+b.serial)%8),candidate={x:p.x+3.6*Math.cos(theta),z:p.z+3.6*Math.sin(theta)};
   const point=this.world.recoverPosition?.(candidate,.55,s.area)??candidate;
   if(dist(p,point)<2||!this.visible(p,point)||this.world.path&&!this.world.path(p,point).length)continue;
   b.phase=pursuit?'pursuit':'fight';
   s.enemies.push(this.spawn({id:bountyTarget(b),kind:stop||bountyWanted(b)?'raider':clue.kind,templateId,contentId:templateId,level:b.level,x:point.x,z:point.z}));
   this.changed();return true;
  }
  return false;
 }
 dockAction(){
  const s=this.state,b=s.bounty;
  if(!s.action&&!s.dialogue&&!s.dice.active&&s.status!=='dead'&&s.area.startsWith('room-')){
   const map=this.mercenaries.mapTarget();
   if(map&&map.area===s.area&&dist(s.player,map.point)<=1.8&&this.visible(s.player,map.point))return {id:map.guildSiteId,point:map.point,name:map.label,verb:map.label};
  }
  if(!b||!isGuildJob(b.kind)||b.phase!=='track'||b.area!==s.area||s.status==='dead'||s.action||s.dialogue||s.dice.active)return;
  const point=guildStop(b);
  if(!point||point.enemy||dist(s.player,point)>1.1||!this.visible(s.player,point))return;
  return {id:guildSiteId(b),point,name:guildName(b),verb:guildSteps(b.kind,b.variant!)[b.site]};
 }
 interactDock(id:string){
  if(this.dockAction()?.id!==id)return [];
  if(id.startsWith('guild-map:'))this.mercenaries.searchMap(id.slice(10));
  else this.mercenaries.progressBounty(0,true);
  return this.drain();
 }
 investigateBounty(){
  const s=this.state,b=s.bounty;
  if(!b||b.phase!=='track'||s.area!==b.area)return false;
  const stop=guildStop(b),point=stop??HUNT_ENCOUNTERS[b.area]?.[b.site];
  if(!point||dist(s.player,point)>1.1||stop&&!this.visible(s.player,stop))return false;
  if(stop&&!stop.enemy)return this.advanceBountySite(b);
  return this.revealBounty(b,false);
 }
 private advanceBountySite(b:BountyOrder):boolean{
  if(isGuildJob(b.kind)&&b.site<2){b.site++;b.phase='track';}
  else if(bountyRoll(this.state.seed,b).pursue)return this.revealBounty(b,true);
  else b.phase='paid';
  this.changed();return true;
 }
 finishBountyFight(){
  const s=this.state,b=s.bounty;
  if(!b||b.area!==s.area||!(b.phase==='fight'||b.phase==='pursuit'))return false;
  const target=s.enemies.find(e=>e.id===bountyTarget(b));
  const expired=b.phase==='pursuit'&&b.remaining<=0;
  if(!target||!expired&&(target.phase!=='dead'||b.phase==='fight'&&requiresCapture(b)&&dist(s.player,target)>1.2))return false;
  if(b.phase==='pursuit')b.phase=expired?'lost':'won';
  else if(!this.advanceBountySite(b))return false;
  this.withdrawEncounterEnemies([target.id]);
  return true;
 }
 private spawnPetTrial(spawns:EnemySpawn[]):boolean {
  const s=this.state,area=this.areaDef;if(!petAvailable(s)||!area||!this.safe()||!spawns.length||spawns.length>8||s.enemies.length+spawns.length>200||spawns.some(spawn=>s.enemies.some(enemy=>enemy.id===spawn.id)))return false;
  const prepared:EnemySpawn[]=[];
  for(const spawn of spawns){
   const point=this.world.recoverPosition?.(spawn,.45)??spawn;
   if(Math.abs(point.x)>area.width/2-1||Math.abs(point.z)>area.depth/2-1||dist(point,s.player)<2||!this.visible(s.player,point)||area.obstacles.some(o=>Math.abs(point.x-o.x)<o.width/2+.45&&Math.abs(point.z-o.z)<o.depth/2+.45)||area.buildings.some(o=>Math.abs(point.x-o.x)<o.width/2+.45&&Math.abs(point.z-o.z)<o.depth/2+.45))return false;
   prepared.push({...spawn,x:point.x,z:point.z,trainingEnemy:true,trainingAttacks:true});
  }
  s.enemies.push(...prepared.map(spawn=>this.spawn(spawn)));this.changed();return true;
 }
 private checkHelp(id:string):string|null {
  return id==='inn-lockbox'&&this.state.discoveredMerchants.includes('lorn')?'洛恩的工具指引':null;
 }
 private checkContext(id:string):CheckContext {
  return this.treasure.context(id)??{mode:'normal',modifiers:skillModifiers(SKILL_CHECKS[id].skill),helpDie:false,helpLabel:this.checkHelp(id)};
 }
 private beginCheck(id:string,sourceId:string):void {
  const s=this.state,def=SKILL_CHECKS[id],source=this.areaDef?.objects.find(o=>o.id===sourceId);if(id.startsWith('treasure:')&&!this.treasure.canCheck(id))return;if(!def||def.area!==s.area||def.sourceId!==sourceId||!source||s.dice.active||s.status==='dead'||dist(s.player,source)>1.35||!this.visible(s.player,source)||!this.safe())return;
  const record=s.dice.records[id];if(record?.committed){this.emit('notice',record.rolls[record.rolls.length-1].success?'这次行动已经达成，结果已记录。':'你已经接受这次失败；寻找其他线索或路线。');return;}
  s.dice.active={id,area:s.area,sourceId,context:record?.context??this.checkContext(id)};this.cancelInput();this.changed();this.emit('check_open',def.title,{id});
 }
 diceView():DiceView|null {const s=this.state,a=s.dice.active;if(!a)return null;const d=SKILL_CHECKS[a.id],r=s.dice.records[a.id],roll=r?.rolls[r.rolls.length-1]??null;return {id:d.id,title:d.title,prompt:d.prompt,skillLabel:ACTION_NAMES[d.skill],abilityLabel:'行动',dc:d.dc,mode:a.context.mode,modifiers:a.context.modifiers.map((m,i)=>({...m,label:i?'经验准备':'行动准备'})),help:a.context.helpLabel?{label:a.context.helpLabel,enabled:a.context.helpDie}:null,roll,attempt:r?.rolls.length??0,inspiration:s.dice.inspiration,canReroll:!!roll&&!roll.success&&s.dice.inspiration>0&&(r?.rolls.length??0)<5,canCancel:!roll,successText:d.successText,failureText:d.failureText,chance:checkChance(d.dc,a.context)};}
 toggleCheckHelp():GameEvent[]{const a=this.state.dice.active;if(a&&a.context.helpLabel&&!this.state.dice.records[a.id]?.rolls.length){a.context.helpDie=!a.context.helpDie;this.changed();}return this.drain();}
 rollCheck(reroll=false,expectedAttempt=0):GameEvent[]{const s=this.state,a=s.dice.active;if(!a||s.status==='dead')return [];const def=SKILL_CHECKS[a.id],old=s.dice.records[a.id],count=old?.rolls.length??0;
  if(a.id.startsWith('gear:'))return [];
  if(count!==expectedAttempt||old?.committed||(reroll?(!count||old!.rolls[count-1].success||s.dice.inspiration<1||count>=5):count>0))return [];
  if(!count&&!this.treasure.consumeFirstRoll(a.id))return this.drain();if(reroll)s.dice.inspiration--;const record=old??{area:a.area,sourceId:a.sourceId,context:clone(a.context),rolls:[],committed:false};record.rolls.push(drawCheckRoll(s.seed,a.id,count+1,def.dc,record.context));s.dice.records[a.id]=record;this.changed();this.emit('check_roll',undefined,{id:a.id,attempt:count+1});return this.drain();
 }
 cancelCheck():GameEvent[]{const s=this.state,a=s.dice.active;if(a&&!s.dice.records[a.id]?.rolls.length){s.dice.active=null;this.treasure.cancelCheck(a.id);this.changed();}return this.drain();}
 finishCheck():GameEvent[]{const s=this.state,a=s.dice.active;if(!a)return [];const r=s.dice.records[a.id],roll=r?.rolls[r.rolls.length-1];if(!r||r.committed||!roll)return [];r.committed=true;s.flags[`check:${a.id}:${roll.success?'passed':'failed'}`]=true;if(a.id.startsWith('treasure:')){s.dice.active=null;this.treasure.finishCheck(a.id);this.changed();return this.drain();}
  if(roll.success&&a.id==='inn-lockbox'){claimEconomyGold(s,'dice:inn-lockbox');s.player.iron=Math.min(9999,s.player.iron+2);}
  s.dice.active=null;this.changed();this.emit('check_result',roll.success?SKILL_CHECKS[a.id].successText:SKILL_CHECKS[a.id].failureText,{id:a.id,success:roll.success});
  return this.drain();
 }
 private visible(a:Point,b:Point){return this.world.visible(a,b)&&Math.abs(this.world.height(a)-this.world.height(b))<1.2;}
 private alignDoorPosition(area:AreaDef,entering=false){
  const p=this.state.player;
  for(const exit of area.exits){
   const door=exit.doorway;
   if(!door?.width||!withinDoorOpening(door,p))continue;
   const {threshold:t,direction:n}=door;
   const along=(p.x-t.x)*n.x+(p.z-t.z)*n.z;
   // A closed leaf stops the walker on the approach. Old saves can also
   // be just past a missed trigger, with no room left for a crossing step.
   const locked=exit.requires&&!this.state.flags[exit.requires];
   if(along>TOWN_THRESHOLD_DEPTH||(!locked&&!entering))continue;
   if(locked ? along<=-.6 : along<0)continue;
   const back=along+(locked ? .6 : .04);
   p.x-=n.x*back;p.z-=n.z*back;
   return;
  }
 }
 private move(p:Point,d:Point,r=PLAYER_RADIUS){
  if(d.x!==0||d.z!==0)d=this.avoidCombatBodies(p,d,r);
  const moved=this.world.move(p,d,r);if(!point(moved))return;const a=this.areaDef;p.x=a?clamp(moved.x,-a.width/2+r,a.width/2-r):moved.x;p.z=a?clamp(moved.z,-a.depth/2+r,a.depth/2-r):moved.z;
  if(p===this.state.player&&a?.id===INN&&!this.state.flags[EGG_ORDER])this.alignDoorPosition(a);
 }
 private avoidCombatBodies(p:Point,d:Point,r:number):Point {
  const bodies=p===this.state.player?this.state.enemies.filter(e=>e.hp>0&&enemyProfile(e)?.solidBody):undefined;
  const barriers=this.state.enemyHazards.length?this.enemyRules.movementBarriers():undefined;
  if(bodies?.length||barriers?.length){
   const q={...p},steps=Math.max(1,Math.ceil(Math.hypot(d.x,d.z)/.15));
   const overlaps=(obstacle:Point,radius:number,x:number,z:number)=>{
    const next=Math.hypot(x-obstacle.x,z-obstacle.z),previous=dist(q,obstacle);
    // A stone that rose under an actor permits travel out of its footprint.
    return next<r+radius&&next<previous-1e-8;
   };
   const blocked=(x:number,z:number)=>bodies?.some(e=>overlaps(e,enemyHurtRadius(e),x,z))||barriers?.some(g=>overlaps(g,g.radius,x,z));
   for(let i=0;i<steps;i++){
    const x=q.x+d.x/steps,z=q.z+d.z/steps;
    if(!blocked(x,q.z))q.x=x;
    if(!blocked(q.x,z))q.z=z;
   }
   return {x:q.x-p.x,z:q.z-p.z};
  }
  return d;
 }
 private safe(){return !this.state.enemies.some(e=>(!e.trainingDummy||e.trainingAttacks)&&e.hp>0&&dist(e,this.state.player)<3)&&!this.state.projectiles.some(p=>p.owner==='enemy'&&dist(p,this.state.player)<3)&&!this.state.fireZones.some(f=>dist(f,this.state.player)<f.radius+1)&&!this.enemyRules.dangerAt(this.state.player);}
 /** A short, safe follow-through can finish before the story takes over. Never wait through a threat or a held aim. */
 canFinishActionBeforeStory(){
  const a=this.state.action;
  return !!a&&a.kind!=='bowAim'&&a.duration-a.elapsed<=.45&&this.safe();
 }
 private checkpointNear(){const p=this.state.player,a=this.areaDef;return !!a&&((a.checkpoint&&dist(p,a.spawn)<3)||(this.state.checkpoint.area===a.id&&dist(p,this.state.checkpoint)<2)||a.objects.some(o=>o.action==='checkpoint'&&dist(p,o)<=1.35&&this.visible(p,o)));}
 private setCheckpoint(){this.state.checkpoint={area:this.state.area,x:this.state.player.x,z:this.state.player.z};this.state.flags[`checkpoint:${this.state.area}`]=true;}
 private threateningEnemy(e:EnemyState){
  const s=this.state;
  if(e.hp<=0||e.trainingDummy&&!e.trainingAttacks||bossDisengaged(e,s.player))return false;
  const profile=enemyProfile(e),aggro=(s.combat.buffs[`aggro:${e.id}`]??0)>s.time;
  let range=profile?.route==='profile'?(aggro?profile.movement.damagedAwarenessRange:profile.movement.awarenessRange):aggro?Math.max(24,profile?.movement.damagedAwarenessRange??24):e.kind==='archer'?ENEMY_ARCHER_START_RANGE:12;
  if(e.phase==='windup'||e.phase==='active')range=Math.max(range,profile?.route==='profile'?Math.max(0,...Object.values(profile.attacks).map(a=>a.maxRange)):e.kind==='archer'?ENEMY_ARCHER_SHOT_RANGE:range);
  // A distant stale phase or a passive enemy behind a wall does not lock the bag.
  return dist(e,s.player)<=range&&(e.phase==='approach'||this.visible(e,s.player));
 }
 private inCombat(){
  return !!this.state.combat.engagement||this.combatEffectsPending()||this.state.enemies.some(e=>this.threateningEnemy(e));
 }
 private combatEffectsPending(){
  const s=this.state,alive=s.enemies.some(e=>e.hp>0);
  return s.player.hurtTime>0||(s.combat.buffs.enemyBurnUntil??0)>s.time
   ||s.fireZones.some(f=>f.remaining>0&&dist(f,s.player)<f.radius+1&&this.visible(f,s.player))||this.enemyRules.dangerAt(s.player)
   ||s.projectiles.some(q=>q.remaining>0&&(q.owner==='player'?alive:dist(q,s.player)<3||this.visible(q,s.player)&&this.segmentHits(q,{x:q.x+Math.sin(q.angle)*q.remaining,z:q.z+Math.cos(q.angle)*q.remaining},s.player,.7)))
   ||alive&&s.combat.casts.some(c=>c.rank.authoredDamageHits>0)
   ||s.enemies.some(e=>e.hp>0&&(s.combat.statuses[e.id]?.burnUntil??0)>s.time);
 }
 private recordCombat(enemy?:EnemyState){
  const s=this.state;
  if(!s.combat.engagement||s.combat.engagement.area!==s.area)s.combat.engagement={area:s.area,enemyIds:[]};
  const engagement=s.combat.engagement;delete engagement.quietSince;
  if(enemy&&!engagement.enemyIds.includes(enemy.id))engagement.enemyIds.push(enemy.id);
 }
 private disengagementDelay(){
  const s=this.state,e=s.combat.engagement;
  return e&&e.area===s.area&&e.enemyIds.length>0&&e.enemyIds.every(id=>s.enemies.some(enemy=>enemy.id===id&&enemy.hp<=0))?DISENGAGEMENT_SECONDS.cleared:DISENGAGEMENT_SECONDS.retreat;
 }
 private updateCombatEngagement(){
  const s=this.state;let danger=this.combatEffectsPending();
  for(const enemy of s.enemies)if(this.threateningEnemy(enemy)){this.recordCombat(enemy);danger=true;}
  if(danger){this.recordCombat();return;}
  const e=s.combat.engagement;if(!e)return;
  if(e.quietSince===undefined){e.quietSince=s.time;this.emit('notice',gearText('combat.settling',{seconds:this.disengagementDelay()}));}
  if(s.time-e.quietSince+1e-8>=this.disengagementDelay()){delete s.combat.engagement;this.emit('notice',gearText('combat.ready'));}
 }
 equipmentAvailability():{available:boolean;reason:string;settling?:boolean}{
  if(this.state.status==='dead')return {available:false,reason:'倒下后无法更换装备'};
  if(this.state.dice.active)return {available:false,reason:'请先完成当前调查'};
  if(this.combatEffectsPending()||this.state.enemies.some(e=>this.threateningEnemy(e)))return {available:false,reason:gearText('combat.blocked')};
  const engagement=this.state.combat.engagement;
  if(engagement)return {available:false,settling:engagement.quietSince!==undefined,reason:gearText('combat.wait',{seconds:Math.max(.1,Math.ceil((this.disengagementDelay()-(engagement.quietSince===undefined?0:this.state.time-engagement.quietSince))*10)/10).toFixed(1)})};
  if(this.state.action)return {available:false,reason:'当前动作结束后再更换'};
  return {available:true,reason:gearText('combat.ready')};
 }
 /** A paused bag must not wait forever for a harmless action's recovery timer. */
 prepareEquipmentChange():boolean {
  const s=this.state,noEnemies=!s.enemies.some(e=>e.hp>0);
  if(s.status==='dead'||s.dialogue||s.dice.active||this.inCombat())return false;
  const pending=!!s.action||noEnemies&&s.projectiles.some(q=>q.owner==='player');
  if(!pending)return false;
  this.cancelInput();s.action=null;this.meleeChain.reset();
  // In an empty safe scene, discard only the player's unfinished shots. Keep buffs, shields and hazards.
  if(noEnemies)s.projectiles=s.projectiles.filter(q=>q.owner!=='player');
  this.changed();return true;
 }
 equipmentChange(item:string,slot?:string){return equipmentChange(this.state,item,slot,this.equipmentAvailability());}
 equipmentRemoval(id:string,slot:EquipmentSlot):{available:boolean;reason:string;replacement?:string}{
  const s=this.state,def=EQUIPMENT[id];
  if(!def||!(def.kind==='ring'?(slot==='ringLeft'||slot==='ringRight'):def.slot===slot)||s.equipment[slot]!==id)return {available:false,reason:gearText('remove.stale')};
  const access=this.equipmentAvailability();if(!access.available)return access;
  if(slot!=='weapon')return {available:true,reason:''};
  // Skills and weapon animations require a main hand, even in a saved game.
  const replacement=COMBAT_LOADOUTS[s.combat.family??'WAR'].weapon;
  if(!this.equipmentChange(replacement,'weapon').available||EQUIPMENT[replacement].twoHanded&&s.equipment.offhand)return {available:false,reason:gearText('remove.keepWeapon')};
  return {available:true,replacement,reason:gearText('remove.fallback',{name:EQUIPMENT[replacement].name})};
 }
 unequip(id:string,slot:EquipmentSlot):boolean{
  const change=this.equipmentRemoval(id,slot);if(!change.available)return false;
  if(slot==='weapon')return !!change.replacement&&this.equip(change.replacement,slot);
  this.state.equipment[slot]=null;this.recalculate();this.changed();this.emit('notice',gearText('remove.done',{name:EQUIPMENT[id].name}),{id});return true;
 }
 allocationAvailability():ReturnType<GameSession['equipmentAvailability']>{
  if(this.state.status==='dead')return {available:false,reason:preparationText('allocation.dead')};
  if(this.state.dialogue)return {available:false,reason:preparationText('allocation.dialogue')};
  const access=this.equipmentAvailability();
  return access.available?{available:true,reason:preparationText('allocation.available')}:access;
 }
 preparationAvailability():{available:boolean;reason:string}{
  if(this.state.status==='dead')return {available:false,reason:'倒下后无法整备'};
  if(this.state.dice.active)return {available:false,reason:'请先完成当前调查'};
  if(!this.safe())return {available:false,reason:'附近仍有敌人或火焰'};
  if(this.inCombat())return {available:false,reason:'战斗尚未结束，请先脱战再整备'};
  if(!this.checkpointNear())return {available:false,reason:'请到安全检查点整备'};
  if(this.state.action)return {available:false,reason:'当前动作结束后再整备'};
  return {available:true,reason:'安全检查点 · 可以整备'};
 }
 merchantAvailability(merchant:string):{available:boolean;reason:string}{
  const s=this.state,access=this.equipmentAvailability();if(!access.available)return access;
  if(!MERCHANTS[merchant]||this.merchant!==merchant||!this.merchantAnchor||dist(s.player,this.merchantAnchor)>1.35||!this.visible(s.player,this.merchantAnchor)||!s.discoveredMerchants.includes(merchant))return {available:false,reason:'请到商人面前交谈后交易'};
  if(s.dialogue||s.action||s.dice.active||s.combat.casts.length||s.projectiles.length)return {available:false,reason:'请先结束交谈或当前动作'};
  return {available:true,reason:''};
 }
 get activeMerchant(){return this.merchant;}
 endMerchantVisit(){this.merchant=null;this.merchantAnchor=null;}
 private atServiceCounter(merchant:string){
  const service=SHOP_SERVICES[merchant];
  return !!service&&this.areaDef?.id===service.area&&this.state.area===service.area&&
   this.merchant===merchant&&this.merchantAnchor?.id===service.objectId;
 }
 gemAvailability():{available:boolean;reason:string}{
  if(this.merchant&&SHOP_SERVICES[this.merchant]?.gems&&this.atServiceCounter(this.merchant))return this.merchantAvailability(this.merchant);
  return {available:false,reason:gemText('reason.busy')};
 }
 forgingAvailability():{available:boolean;reason:string}{
  if(!this.atServiceCounter('lorn'))return {available:false,reason:'请到洛恩的锻炉前与他交谈'};
  const access=this.merchantAvailability('lorn');
  return access.available?{available:true,reason:'洛恩的锻炉'}:access;
 }
 equip(item:string,slot?:string):boolean{return this.equipForFamily(item,slot);}
 private equipForFamily(item:string,slot:string|undefined,family?:CombatFamily):boolean{
  const id=canonicalItem(item),def=EQUIPMENT[id];if(!def||!this.state.provenance[id]||!this.equipmentAvailability().available||this.state.progression.level<(def.requiredLevel??1))return false;
  if(def.kind==='spell'){
   const i=slot==='spell1'?1:0;if(this.state.equipment.spells[1-i]===id)return false;this.state.equipment.spells[i]=id;
  }else{
   const change=equipmentChange(this.state,id,slot,this.equipmentAvailability(),family);if(!change.available&&change.block!=='equipped')return false;
   this.state.equipment=equipmentAfterChange(this.state,change);
  }
  if(def.slot==='weapon')prepareCombatLoadout(this.state.combat,this.state.equipment.weapon,this.state.progression);
  this.recalculate();this.changed();this.emit('equip',`已装备${def.name}`,{id});return true;
 }
 private equipped(id:string){return Object.values(this.state.equipment).includes(id);}
 private hasSetPieces(set:string,required:number):boolean {
  const gear=this.state.equipment;
  let count=0;
  for(const key in gear){
   if(key==='spells'||!Object.prototype.hasOwnProperty.call(gear,key))continue;
   const id=gear[key as keyof EquipmentState];
   if(typeof id==='string'&&EQUIPMENT[id]?.set===set&&++count>=required)return true;
  }
  return false;
 }
 claimLifecycleReward(group:string,item:string){return this.state.status!=='dead'&&!this.state.dialogue&&!this.state.dice.active&&this.equipmentAvailability().available&&this.journey.claimLifecycle(group,item);}
 claimJourneyWeapon(chapter:number,route:string,item:string){return this.state.status!=='dead'&&!this.state.dialogue&&!this.state.dice.active&&this.equipmentAvailability().available&&this.journey.claim(chapter,route,item);}
 setCounts():Record<string,number>{const counts:Record<string,number>={};for(const [key,id] of Object.entries(this.state.equipment)){if(key==='spells'||typeof id!=='string')continue;const set=EQUIPMENT[id]?.set;if(set)counts[set]=(counts[set]??0)+1;}return counts;}
 itemView(id:string):ItemDef {
  const original=EQUIPMENT[id];if(!original)return original;const acquisitionSource=id===LUCKY_RING&&this.state.provenance[id]===QUICK_LUCKY_RING_SOURCE?'快速验证 · 旅程操作':treasureEquipmentSourceLabel(this.state,id)??redemptionEquipmentSourceLabel(this.state,id),d=acquisitionSource?{...original,source:acquisitionSource,acquisitionSource}:original;const base=d.growthMode==='level'?{...d,maxHp:(d.maxHp??0)+equipmentGrowthStats(id,this.state.progression.level).maxHp,description:growingDescription(d,this.state.progression.level)}:d,f=itemForgingView(this.state,id)!,improvement=f.affixes.map(forgingAffixText).join('；'),description=[base.description,`强化＋${f.rank} · 当前上限＋${f.cap} · 装备极限＋${f.maximum}`,`强化属性 ${f.affixes.length}／${f.capacity}${improvement?'：'+improvement:''}`].filter(Boolean).join('\n');
  const g=itemGemBonus(this.state,id),capacity=gemCapacity(d),count=this.state.gems?.items[id]?.sockets.slice(0,capacity).reduce((total,gem)=>total+Number(!!gem),0)??0;
  return {...base,name:base.name+(f.rank?` ＋${f.rank}`:''),maxHp:(base.maxHp??0)+f.bonus.maxHp+g.maxHp,armor:(base.armor??0)+f.bonus.armor+g.armor,description:description+'\n'+(capacity?gemText('item.sockets',{count,capacity}):gemText('item.noSockets'))};
 }
 interactionVisible(o:InteractionDef){if(o.action.startsWith('treasure_'))return this.treasure.visible(o);
  if(o.departAfterInspect!==undefined&&o.evidence&&this.state.flags[o.evidence])return false;
  if(isHighlandErrand(o.action))return this.highlandErrands.visible(o);
  if(isHighlandPatrol(o.action))return this.highlandErrands.patrol.visible(o);
  if(o.action==='pet_journey')return this.petJourneys.visibility(o.id);
  if(o.action==='campaign_event'&&o.eventId){
   if(!chapterTwoSideQuestEventVisible(o.eventId,this.state))return false;
  }
  if(o.action==='growing_rematch'&&chapterTwoBattleStopped(this.state,this.state.area))return false;
  if(o.action==='journey_task')return this.journey.visible(o.eventId??'');
  return !o.eventId||growingQuestVisible(o.eventId,this.state.flags);
 }
 campaignEventAvailability(id:string,requirementsOnly=false){
  const d=CAMPAIGN_EVENTS[id],s=this.state,confirmLabel=d?.confirmLabel??campaignText('event.confirm');
  const status=(available:boolean,completed:boolean,reason:string)=>({available,completed,reason,confirmLabel});
  if(!d)return status(false,false,campaignText('event.unavailable'));
  if(!s.progression.secondChapter&&CHAPTER_TWO_SIDE_QUEST_EVENTS.some(event=>event.id===id))return status(false,false,sideQuestText('require.chapterOpen'));
  if(d.chapterTwoAction){const available=chapterTwoActionAvailability(s,d.chapterTwoAction);if(!requirementsOnly&&d.area!==s.area)return status(false,false,campaignText('event.unavailable'));if(!requirementsOnly&&available.available&&!this.safe())return status(false,false,campaignText('event.leaveCombat'));return {...available,confirmLabel:encounterText('choice.confirm')};}
  if(s.receipts[`campaign:${id}`])return status(false,true,highlandMainStoryResponse(id,s.flags)??d.completionText??d.choices?.find(c=>c.id===s.receipts[`campaign:choice:${id}`])?.text??campaignText('event.complete',{label:d.label}));
  if(!requirementsOnly&&d.area!==s.area)return status(false,false,campaignText('event.unavailable'));
  // Creator's loose spread transform treats Set as one array element; materialise it explicitly.
  const describe=(flags:string[])=>Array.from(new Set(flags.map(flag=>d.prerequisiteHints?.[flag]??Object.values(CAMPAIGN_EVENTS).find(event=>event.sets?.includes(flag))?.label??campaignText('event.requires'))));
  const missing=d.requires?.filter(flag=>!s.flags[flag])??[],reasons:string[]=[];
  if(d.requiredLevel&&s.progression.level<d.requiredLevel)reasons.push(`需达到 ${d.requiredLevel} 级`);
  if(missing.length)reasons.push(campaignText('event.requiresAll',{requirements:describe(missing).join('；')}));
  if(d.requiresAny?.length&&!d.requiresAny.some(flag=>s.flags[flag]))reasons.push(campaignText('event.requiresAny',{requirements:describe(d.requiresAny).join(' / ')}));
  if(d.requiresReceipts&&Object.entries(d.requiresReceipts).some(([key,value])=>s.receipts[key]!==value))reasons.push('需要先完成对应的现场选择与证据核验');
  const remainingFight=pacingFightEnemies(id).some(enemy=>s.receipts[`kill:${d.area}:${enemy.id}`]!==true);
  if(remainingFight||d.defeatIds?.some(enemy=>s.receipts[`kill:${d.area}:${enemy}`]!==true))reasons.push(campaignText('event.clearEncounter'));
  const patrolCount=remainingPatrol(id,s.receipts).length;
  if(patrolCount)reasons.push(campaignText('event.patrolRemaining',{count:patrolCount}));
  if(reasons.length)return status(false,false,reasons.join('\n'));
  if(requirementsOnly)return status(true,false,campaignText('event.ready'));
  if(d.clearEncounter&&(!this.campaign.battleReady()||s.enemies.some(e=>e.hp>0&&countsForCampaignClear(e)&&!sideBossById(e.id))))return status(false,false,campaignText('event.clearEncounter'));
  if(!d.peacefulResolution&&!this.safe())return status(false,false,campaignText('event.leaveCombat'));
  return status(true,false,campaignText('event.ready'));
 }
 private cacheSource(o:InteractionDef){const item=canonicalItem(o.item??'');return item==='W08'?'design_reward_ch01_oath_sword':EQUIPMENT[item]?`design_find_${item.toLowerCase()}`:`cache:${o.id}`;}
 /** The scene prompt, arrival menu and committed action share the same saved outcome. */
 interactionAvailability(o:InteractionDef){
  const s=this.state,a=o.action;
  if(a.startsWith('treasure_'))return this.treasure.availability(o);
  if(isHighlandErrand(a))return this.highlandErrands.availability(o);
  if(isHighlandPatrol(a))return this.highlandErrands.patrol.availability(o);
  const status=(available:boolean,completed:boolean,reason:string,readOnly=false)=>({available,completed,reason,readOnly,confirmLabel:worldText('interaction.confirm')});
  const done=(reason=worldText('interaction.completed',{label:o.label}))=>status(false,true,reason,true);
  const locked=(reason:string)=>status(false,false,reason);
  if(o.id.startsWith('egg-road-')&&!s.flags[o.id]){
   const pending=pendingEscortStep(s);
   if(!pending)return locked('护送已完成');
   if(pending.guard&&!s.flags['boss_defeated:'+pending.guard.id])return locked('请先击败'+pending.guard.name);
   if(pending.id!==o.id)return locked('请先'+pending.label);
  }
  if(a==='pet_journey'){const access=this.petJourneys.availability(o.id);return status(access.available,access.completed,access.reason,access.completed);}
  if(a==='campaign_event')return {...this.campaignEventAvailability(o.eventId??''),readOnly:false};
  if(a==='cache'){
   const source=this.cacheSource(o),item=canonicalItem(o.item??'');
   if(s.receipts[source]&&!Object.keys(s.pending).some(key=>key.startsWith(source+'|')))return done(worldText('interaction.cacheDone'));
   if(EQUIPMENT[item]&&(s.inventory[item]??0)>=equipmentStackLimit(item))return locked(worldText('interaction.full',{name:EQUIPMENT[item].name}));
  }
  if(a==='growing_scene'){
   const roll=s.dropRolls[`growing:scene:${o.eventId}`];
   if(roll)return done(worldText(roll.result.startsWith('flag:')?'interaction.traceClue':'interaction.traceNone'));
  }
  if(a==='skill_archive'&&s.progression.xpReceipts[`archive:${s.area}:${o.id}`]!==undefined)return done();
  if(['inspect','secret_pass','independent_clue'].includes(a)&&(s.receipts[`interaction:${s.area}:${o.id}`]||o.evidence&&s.flags[o.evidence]))return done(o.description);
  if(a==='journey_task'){
   const task=JOURNEY_TASKS.find(t=>t.id===o.eventId);
   if(task&&this.journey.taskDone(task))return done();
   if(!task||this.journey.currentTask(task.chapter)?.id!==task.id)return locked(worldText('interaction.previous'));
   if(!this.journey.ready(task))return locked(task.goal==='hunt'?worldText('interaction.hunt',{count:this.journey.progress(task),total:task.kills??0}):worldText('interaction.clear'));
  }
  if(a==='dice_check'){
   const record=s.dice.records[o.check??''],def=SKILL_CHECKS[o.check??''];
   if(record?.committed&&def)return done(record.rolls[record.rolls.length-1]?.success?def.successText:def.failureText);
  }
  if(a==='growing_rematch'){
   const enemy=chainwellTarget(s.enemies,o.eventId);
   if(!enemy?.bossId||enemy.hp>0||peacefulBossRetired(s,enemy.id)||!s.flags[`boss_defeated:${enemy.bossId}`]&&!s.receipts[`kill:${s.area}:${enemy.id}`])return locked(gearText('loot.rematchFirst'));
   const seconds=this.bossLoot.view(enemy.bossId).remaining;
   if(seconds)return locked(gearText('loot.rematchWait',{time:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}));
  }
  if(a==='merchant'&&canonicalMerchant(o.merchant??o.actor??'')==='mira'&&!s.flags[EGG_ORDER])return locked(worldText('interaction.contract'));
  if(['offer','merchant','checkpoint','cache','journey_task','growing_scene','growing_rematch','dice_check'].includes(a)&&!this.safe())return locked(worldText('interaction.safe'));
  return status(true,false,worldText('interaction.ready'),['inspect','secret_pass','independent_clue','barrel'].includes(a));
 }
 canApproachInteraction(){const s=this.state;return s.status!=='dead'&&!s.dialogue&&!s.dice.active&&!s.action&&this.safe()&&!this.inCombat();}
 approachInteractionVisible(o:InteractionDef){
  if(!this.interactionVisible(o)||!this.interactionAvailability(o).available)return false;
  const s=this.state,a=o.action;
  if(a==='journey_task'){const task=this.journey.currentTask();return !!task&&task.id===o.eventId&&task.goal==='observe';}
  if(a==='campaign_event')return true;
  if(a==='letter'&&s.flags.read_letter||a==='independent_clue'&&s.flags.independent_clue)return false;
  return !!o.actor||['offer','merchant'].includes(a);
 }
 private combatRegen:number=RESOURCE_RULES.combatRegen;
 private recalculate(){
  const s=this.state;syncRandomForging(s);
  if(!this.areaDef){this.enemyRules.reset();for(const enemy of [...s.enemies,...Object.values(s.encounters).flat()])EnemyCombat.restore(enemy);}
  this.combatRegen=RESOURCE_RULES.combatRegen+(s.combat.family==='FIR'?fireManaRegen(effectiveAttribute(s,'intellect')):0);
  s.player.maxHp=petMaxHealth(s,equippedMaxHealth(s));s.player.hp=Math.min(s.player.hp,s.player.maxHp);s.player.shield=Math.min(s.player.shield,s.player.maxHp*.35);synchronizeResource(s);
 }
 get trainingNoCooldown(){return this.combatRules.trainingNoCooldown;}
 setTrainingNoCooldown(on:boolean){this.combatRules.setTrainingNoCooldown(on);}
 combatSkillView(ids?:readonly string[]){return this.combatRules.view(ids);}
 combatSkillStatus(id:string){return this.combatRules.skillStatus(id);}
 skillDamageRange(id:string,ratio:number,target?:EnemyState):AttackRange{
  const s=this.state,style=PURE_SKILLS[id]?.style,attribute=style==='WAR'?'strength':style==='BOW'?'dexterity':'intellect';
  const gear=equippedGearBonus(s),{range}=equippedAttack(s,attribute,gear),element=typeForCombatFamily(style??'');
  const mitigation=target?damageTakenMultiplier(this.enemyHitRating(target,element,style==='WAR'),equippedPenetration(s)):1;
  const profession=target&&isMainStoryBossRematch(target)?professionRematchDamageMultiplier(style):1;
  const factor=ratio*damageBonus(s,element,gear).multiplier*profession*mitigation;
  return [range[0]*factor,range[1]*factor];
 }
 skillAutoAimTarget(id:string){return this.combatRules.autoAimTarget(id);}
 progressionView(allocation?:Record<Attribute,number>){
  const s=allocation?{...this.state,progression:{...this.state.progression,attributes:allocation}}:this.state;
  const p=progressionView(s.progression),gear=equippedGearBonus(s),attributes={...p.attributes};
  for(const key of ATTRIBUTES)attributes[key]=effectiveAttribute(s,key,gear);
  const family=weaponCombatFamily(s.equipment.weapon,s.combat),attack=equippedAttack(s,resourceProfile(s,family).attribute,gear);
  const damageType=typeForCombatFamily(family),bonuses=damageBonus(s,damageType,gear);
  const baseDamage:AttackRange=[attack.range[0]*bonuses.multiplier,attack.range[1]*bonuses.multiplier];
  return {
   ...p,movementSpeed:this.movementSpeed,attributes,baseAttributes:p.attributes,
   equipmentAttributes:Object.fromEntries(ATTRIBUTES.map(key=>[key,attributes[key]-p.attributes[key]])) as Record<Attribute,number>,
   ...playerCombatAttributes(s),
   criticalChance:combatCriticalChance(s,gear)*100,criticalDamage:combatCriticalMultiplier(s,gear)*100,
   attack,attackPower:attack.range,baseDamage,damageType,damageBonus:bonuses,
   maxHp:petMaxHealth(s,equippedMaxHealth(s,gear)),maxResource:resourceMaximum(s),
   defense:equippedDefense(s,gear),penetration:equippedPenetration(s),
  };
 }
 attributePlanToken(){const p=this.state.progression;return JSON.stringify([p.level,p.attributes,p.unspentPoints]);}
 applyAttributePlan(attributes:Record<Attribute,number>,token:string){const p=this.state.progression;if(token!==this.attributePlanToken()||!this.allocationAvailability().available||!attributes||Object.keys(attributes).length!==4||ATTRIBUTES.some(k=>!Number.isInteger(attributes[k])||attributes[k]<10||attributes[k]>10+attributePointBudget(p.level)))return false;const spent=ATTRIBUTES.reduce((n,k)=>n+attributes[k]-10,0),remaining=attributePointBudget(p.level)-spent;if(remaining<0)return false;this.resetCombatTransient();p.attributes={...attributes};p.unspentPoints=remaining;this.recalculate();this.changed();return true;}
 skillPlanToken():string{return JSON.stringify([this.state.progression.learned,this.state.progression.skillPoints,this.state.progression.level,this.state.progression.secondChapter]);}
 automaticProgressionPlan(){return automaticAllocation(this.state.progression,weaponCombatFamily(this.state.equipment.weapon,this.state.combat));}
 automaticSkillUpgradeTime(id:string):number|undefined {
  const upgrade=this.automaticSkillUpgrades.get(id);
  return upgrade&&upgrade.rank===this.state.progression.learned[id]?upgrade.time:undefined;
 }
 allocateAutomaticProgression():GameEvent[]{
  return this.spendAutomaticSkillPoints()?this.drain():[];
 }
 private spendAutomaticSkillPoints():boolean {
  const p=this.state.progression;
  if(this.state.status==='dead'||p.skillPoints<=0)return false;
  const plan=this.automaticProgressionPlan();
  if(!plan.skillPoints)return false;
  const remaining=skillPlanRemaining(p,plan.learned);
  if(remaining===null)return false;
  for(const [id,rank]of Object.entries(plan.learned)){
   if(rank>p.learned[id])this.automaticSkillUpgrades.set(id,{rank,time:this.state.time});
  }
  // The respec path allows rank reductions and clears input, casts and projectiles.
  // Applying a rank increase in combat must preserve these and the cooldowns.
  p.learned=plan.learned;p.skillPoints=remaining;this.changed();
  this.emit('auto_allocate',preparationText('automatic.allocated',{level:p.level,skills:plan.skillPoints}),{attributePoints:0,skillPoints:plan.skillPoints});
  return true;
 }
 applySkillPlan(learned:Record<string,number>,expectedToken?:string):boolean {
  const p=this.state.progression;if(p.version!==3||!this.allocationAvailability().available||expectedToken!==undefined&&expectedToken!==this.skillPlanToken())return false;
  const remaining=skillPlanRemaining(p,learned);if(remaining===null)return false;
  // Durable allocation changes cannot upgrade an already flying payload or keep
  // old high-rank buffs alive after a free refund. HP is never restored here.
  p.learned={...learned};p.skillPoints=remaining;this.automaticSkillUpgrades.clear();this.resetCombatTransient();activateCombatLoadout(this.state.combat,p);this.changed();return true;
 }
 /** Clear a previous skill configuration before respec or local effect comparison. */
 resetCombatTransient():void{this.cancelInput();this.state.action=null;this.combatRules.resetTransient();this.state.projectiles=this.state.projectiles.filter(q=>q.owner!=='player');}
 learnSkill(id:string):boolean{const p=this.state.progression,rank=p.learned[id];if(!rank||rank>=5)return false;return this.applySkillPlan({...p.learned,[id]:rank+1});}
 /** Compatibility guard for old menu actions. Skill allocation only changes rank. */
 assignActiveSkill(_slot:number,_id:string|null):boolean{this.emit('notice','技能栏已固定，解锁后自动启用；可在技能页调整加点。');return false;}
 combatLoadoutChange(family:CombatFamily,preferredWeapon?:string){
  const s=this.state,access=this.equipmentAvailability(),preset=Object.prototype.hasOwnProperty.call(COMBAT_LOADOUTS,family)?COMBAT_LOADOUTS[family]:undefined;
  const valid=(id:string)=>!!preset&&s.inventory[id]>0&&!!s.provenance[id]&&EQUIPMENT[id]?.slot==='weapon'&&professionAcceptsItem(family,id)&&s.progression.level>=(EQUIPMENT[id].requiredLevel??1);
  const owned=Object.keys(s.inventory).filter(valid).sort((a,b)=>equipmentPowerMultiplier(b,s.progression.level)-equipmentPowerMultiplier(a,s.progression.level)||a.localeCompare(b));
  const weapon=preferredWeapon?(valid(preferredWeapon)?preferredWeapon:undefined):valid(s.equipment.weapon)?s.equipment.weapon:owned[0];
  const token=JSON.stringify([family,weapon,s.equipment,s.progression.level,s.combat.family,s.combat.loadouts]);
  return {family,weapon,token,available:!!preset&&!!weapon&&access.available,reason:!preset?'职业不可用':!weapon?'尚未持有该职业可用等级的武器':access.reason,
   offhand:weapon&&EQUIPMENT[weapon].twoHanded?s.equipment.offhand:undefined,
   activeSlots:preset?.activeSlots,ultimate:preset?.ultimate};
 }
 applyCombatLoadout(family:CombatFamily,preferredWeapon?:string,expectedToken?:string):boolean{
  const change=this.combatLoadoutChange(family,preferredWeapon);if(!change.available||!change.weapon||expectedToken!==undefined&&expectedToken!==change.token)return false;
  if(this.state.equipment.weapon!==change.weapon&&!this.equipForFamily(change.weapon,'weapon',family))return false;
  this.resetCombatTransient();prepareCombatLoadout(this.state.combat,this.state.equipment.weapon,this.state.progression,family);this.recalculate();this.changed();return true;
 }
 assignPassive(_slot:number,_id:string|null):boolean{this.emit('notice','职业被动已固定，解锁后自动生效。');return false;}
 assignUltimate(_id:string|null):boolean{this.emit('notice','终极技能使用固定末位，解锁后自动启用。');return false;}
 castSkill(id:string,target?:Point,angle?:number):GameEvent[]{if(id!=='COM_01'&&id!=='COM_02'&&!this.state.combat.activeSlots.includes(id)&&this.state.combat.ultimate!==id)return [];this.meleeChain.reset();this.combatRules.cast(id,target,angle);return this.drain();}
 allocateAttribute(key:Attribute,count=1):boolean{const p=this.state.progression;if(!ATTRIBUTES.includes(key)||!Number.isInteger(count)||count<1||count>p.unspentPoints||p.attributes[key]+count>10+attributePointBudget(p.level)||!this.allocationAvailability().available)return false;p.attributes[key]+=count;p.unspentPoints-=count;this.recalculate();this.changed();return true;}
 respecAttributes():boolean{if(!this.allocationAvailability().available)return false;const p=this.state.progression;this.resetCombatTransient();for(const key of ATTRIBUTES)p.attributes[key]=10;p.unspentPoints=attributePointBudget(p.level);this.recalculate();this.changed();return true;}
 campaignExperienceView(chapter=chapterForArea(this.state.area)){const p=this.state.progression;const credits=p.discardedXp?Object.fromEntries(Object.keys(p.xpReceipts).map(source=>[source,creditedXp(p,source)!])):p.xpReceipts;return campaignExperienceView(chapter,credits);}
 awardExperience(source:string):boolean{const event=MAIN_XP_EVENTS.find(e=>e.id===source);if(!event)return false;return this.gainExperience(source,event.experience);}
 huntingExperience(){return huntingExperienceView(this.state.receipts,this.calendarNow(),this.state.progression.level);}
 private gainExperience(source:string,amount:number,repeat=false,idleHunting=false){
  const quote=campaignExperienceQuote(source,amount);amount=quote.amount;
  if(quote.chapter===1&&quote.category==='main'&&source.startsWith('enemy:')&&legacyEscortComplete(this.state))return false;
  const p=this.state.progression;
  if(ensureDailyExperience(this.state.receipts,this.calendarNow(),p.level))this.changed();
  if(!repeat&&p.xpReceipts[source]!==undefined)return false;
  const remaining=remainingPlayerXp(p);
  if(repeat){if(remaining<=0)return false;amount=takeCombatExperience(this.state.receipts,this.calendarNow(),p.level,amount,remaining,idleHunting);}
  if(amount<=0)return false;
  if(remaining>0)activateCombatLoadout(this.state.combat,p);
  const previousXp=p.totalXp,previousLevel=p.level,previousMaxHp=this.state.player.maxHp,previousAttributes=p.unspentPoints,previousSkills=p.skillPoints;
  const previousUltimate=this.state.combat.ultimate;
  const levels=awardXp(p,source,amount,repeat,PLAYER_MAX_LEVEL),earned=p.totalXp-previousXp;
  if(repeat?!earned:p.xpReceipts[source]===undefined)return false;
  if(quote.registered&&!source.startsWith('journey:task:')){
   const materials=campaignSourceMaterials(source);materials.gold=claimEconomyGold(this.state,source);for(const key of ['iron','runes','cores'] as const)this.state.player[key]=Math.min(9999,this.state.player[key]+materials[key]);
   const names={gold:'金币',iron:'铁',runes:'符文',cores:'核心'},parts=(['gold','iron','runes','cores'] as const).filter(key=>materials[key]>0).map(key=>`${names[key]} +${materials[key]}`);
   if(parts.length)this.emit('reward',`成长补给 · ${parts.join(' · ')}`,{id:source,materials});
  }
  if(earned===0){this.changed();return false;}
  activateCombatLoadout(this.state.combat,p);this.state.player.hp+=5*levels;this.recalculate();
  if(p.level>=6&&Object.keys(this.state.inventory).some(id=>this.state.inventory[id]>0&&gemCapacity(EQUIPMENT[id])>0))this.once('trading:gem-intro',()=>this.emit('notice',tradingText('firstGem')));
  if(p.secondChapter&&!p.ultimateGiftClaimed){p.ultimateGiftClaimed=true;this.state.combat.charge=0;}
  this.changed();this.emit('experience',p.level>=PLAYER_MAX_LEVEL?'已满级 · 任务与奖励照常结算':`经验 +${earned}`,{id:source,value:earned,level:p.level,levels,category:quote.category});
  if(levels>0){
   const learned=this.state.combat.activeSlots.flatMap(id=>id&&PURE_SKILLS[id].unlockLevel>previousLevel?[PURE_SKILLS[id].name]:[]);
   const message=previousUltimate===null&&this.state.combat.ultimate!==null?'level.reachedUltimate':learned.length?'level.reachedSkill':'level.reached';
   this.emit('level_up',preparationText(message,{level:p.level,skill:learned.join('、'),health:this.state.player.maxHp-previousMaxHp,attributes:p.unspentPoints-previousAttributes,skills:p.skillPoints-previousSkills}),{fromLevel:previousLevel,level:p.level,levels,maxHp:this.state.player.maxHp,attributePoints:p.unspentPoints-previousAttributes,skillPoints:p.skillPoints-previousSkills,at:{x:this.state.player.x,z:this.state.player.z}});
  }
  if(levels>0)this.spendAutomaticSkillPoints();
  return true;
 }
 private syncCampaignStages(){
  for(const stages of CAMPAIGN_STAGE_GROUPS){
   for(const stage of stages){
    if(campaignStageDone(this.state,stage))continue;
    if(!campaignChapterReady(this.state,stage.chapter)||!campaignStageSatisfied(this.state,stage))break;
    const source=campaignStageKey(stage.id),experience=campaignStageExperience(stage);this.state.receipts[source]=true;
    if(experience)this.gainExperience(source,experience);
    if(stage.id===EGG_DELIVERY)this.state.flags['journey:chapter:1:complete']=true;
    if(stage.id==='c2-contact'&&!CHAPTER_THREE_OPEN){
     this.state.flags['journey:preview-complete']=true;
     this.emit('journey_complete','断岳山驿的交接已完成，第二章主线结束。');
    }
    if(stage.chapter>1){
     this.cultivation.reward(source,stage.chapter);
     this.emit('quest',stage.name+'完成',{id:stage.id});
    }
    this.changed();
   }
  }
 }

 /** Pointer cancellation/menu/background is distinct from a legal bow release. */
 cancelInput():void{this.meleeChain.reset();const a=this.state.action;if(a&&(a.kind==='bowAim'||a.kind==='bow'&&!a.emitted||a.kind.startsWith('spell:')&&!a.emitted||a.kind.startsWith('pure:')&&!a.emitted))this.state.action=null;this.previous={x:0,z:0};}
 /** All repeat combat shares the frozen daily allowance; idle has a sub-limit. */
 advance(dt:number,input:InputFrame,idleHunting=false):GameEvent[]{
  if(ensureDailyExperience(this.state.receipts,this.calendarNow(),this.state.progression.level))this.changed();
  if(!Number.isFinite(dt)||dt<=0||dt>5)return [];
  if(this.state.status==='dead'||this.state.dialogue||this.state.dice.active){this.previous={x:0,z:0};return [];}
  const x=Number.isFinite(input.x)?clamp(input.x,-1,1):0,z=Number.isFinite(input.z)?clamp(input.z,-1,1):0;
  const magnitude=Math.hypot(x,z),norm=Math.max(1,magnitude),moving=magnitude>.01;
  const moveAngle=moving&&(!Number.isFinite(input.aim)||input.dash)?Math.atan2(x,z):undefined;
  const clean:StepInput={...input,x,z,moveX:x/norm,moveZ:z/norm,moving,moveAngle};
  let remaining=dt;let first=true;
  while(remaining>1e-8){const step=Math.min(.02,remaining);this.step(step,clean,first,idleHunting);remaining-=step;first=false;if(this.state.player.hp<=0)break;}
  this.combatRules.pruneActionEffects();
  this.updateCombatEngagement();
  if(this.state.bounty&&this.state.player.hp>0)this.mercenaries.progressBounty(dt);
  const task=this.journey.currentTask();
  if(task&&task.goal!=='observe'&&this.state.player.hp>0&&this.safe()&&this.journey.complete(task.id))this.campaign.task(task.id);
  // The active encounter already is authoritative. Detach it at snapshot/travel, not every rendered frame.
  this.previous=clean;this.state.encounters[this.state.area]=this.state.enemies;this.markDirty();return this.drain();
 }
 private step(dt:number,input:StepInput,first:boolean,idleHunting:boolean){
  const s=this.state,p=s.player;s.time+=dt;p.hurtTime=Math.max(0,p.hurtTime-dt);p.focus=Math.min(p.maxFocus,p.focus+petResourceRecovery(s,(s.combat.engagement?this.combatRegen:RESOURCE_RULES.restRegen)*dt));
  for(const k of Object.keys(s.cooldowns))s.cooldowns[k]=Math.max(0,s.cooldowns[k]-dt);
  this.syncEarlyEnemies();this.petCombat.step(dt);this.petJourneys.step(dt);this.pruneSupplies();this.respawnHunts();this.combatRules.step(dt);this.enemyRules.tick(dt);
  const facingAction=s.action,moveAngle=input.moveAngle;
  if(facingAction&&(facingAction.kind!=='bowAim'||!Number.isFinite(input.aim)))p.angle=facingAction.angle;
  else if(Number.isFinite(input.aim))p.angle=input.aim!;else if(moveAngle!==undefined)p.angle=moveAngle;
  if(facingAction?.kind==='bowAim')facingAction.angle=p.angle;
  if(first)this.input(input);
  const a=s.action,travelGear=this.equipped('A14');
  if(travelGear&&p.movingTime>=1.5)s.combat.buffs.walkSpeedUntil=s.time+1;
  p.movingTime=input.moving?p.movingTime+dt:0;
  let speed=0;
  if(input.moveX!==0||input.moveZ!==0){
   let speedBonus=this.hasSetPieces('wind',2)?.08:0;
   if(travelGear&&(s.combat.buffs.walkSpeedUntil??0)>s.time)speedBonus+=.05;
   if((s.cooldowns.wind_speed??0)>0)speedBonus+=.08;
   const speedMultiplier=1+Math.min((s.combat.buffs.stormWardUntil??0)>s.time?.3:.2,speedBonus+this.combatRules.speedMultiplier()-1);
   speed=this.movementSpeed*(speedMultiplier*this.enemyRules.playerMoveMultiplier());
   if(a)speed*=a.skillId==='BOW_07'&&a.emitted&&a.elapsed<(a.releaseAt??0)+.2?0:a.skillId==='WAR_02'&&a.emitted&&a.elapsed<(a.releaseAt??0)?0:a.skillId==='COM_02'&&this.equipped('DE03')?1:a.kind==='dash'?0:a.kind==='bowAim'?.6:a.kind==='sword'&&a.elapsed>=(a.releaseAt??.12)&&a.elapsed<(a.releaseAt??.12)+.10?.35:.65;
  }
  const before={x:p.x,z:p.z};this.move(p,{x:input.moveX*speed*dt,z:input.moveZ*speed*dt});
  const moved=dist(before,p);s.movedDistance+=moved;this.combatRules.growingMove(moved,dt);this.petCombat.moved(moved,dt);
  if(a)this.actionStep(a,dt,input.attack===true,input.aim);
  this.enemyRules.observePlayerMovement(before,dt);
  this.collectNearbyLoot();
  this.enemyRules.advanceWaves();
  alertChainwellGuards(s);
  for(const e of s.enemies){const reeling=this.hitResponse.step(e,dt);if(e.hp>0&&!reeling)this.enemyStep(e,dt);}
  this.projectilesStep(dt);this.applyEchoes();this.environmentStep(dt);this.petCombat.observe(this.events);this.deaths(idleHunting);this.syncCampaignStages();
 }
 private input(input:StepInput){
  const s=this.state,a=s.action;
  if(input.dash&&!this.previous.dash){
   if((!a||a.elapsed>=.3)&&this.combatRules.skillStatus('COM_01')?.ready){
    this.meleeChain.reset();s.action=null;
    this.combatRules.cast('COM_01',undefined,input.moveAngle??s.player.angle+Math.PI);
   }
   return;
  }
  if(a?.kind==='bowAim'){a.angle=s.player.angle;if(!input.attack){const held=a.elapsed;s.action={...a,kind:'bow',elapsed:0,duration:.3,charged:held>=.8,damage:held>=.8?COMBAT_BALANCE.bowChargedDamage:BASIC_ATTACK.bow.baseDamage};s.cooldowns.basicAttack=COMBAT_BALANCE.basicAttackInterval;this.captureRayFeedback(s.action,s.player,s.action.angle,BASIC_ATTACK.bow.rangeMetres,.45);}return;}
  if(a){if(a.kind==='sword'&&input.attack&&!this.previous.attack&&a.elapsed>=a.duration-MELEE_INPUT_BUFFER)this.meleeChain.buffer(s.time);else if(a.kind!=='sword')this.meleeChain.reset();return;}
  if(input.healSkill&&!this.previous.healSkill){this.meleeChain.reset();this.combatRules.cast('COM_02');return;}
  if(input.ultimate&&!this.previous.ultimate){this.meleeChain.reset();const id=s.combat.ultimate;if(id)this.combatRules.cast(id,input.target,input.aim);return;}
  const slot=input.combatSlot??(input.skill&&!this.previous.skill?0:input.spell!==undefined&&input.spell!==this.previous.spell?input.spell+1:undefined);
  if(slot!==undefined&&slot<4&&(input.combatSlot===undefined||input.combatSlot!==this.previous.combatSlot)){this.meleeChain.reset();const id=s.combat.activeSlots[slot];if(id)this.combatRules.cast(id,input.target,input.aim);return;}
  if(input.attack||EQUIPMENT[s.equipment.weapon].kind==='sword'&&this.meleeChain.queued(s.time)){const kind=EQUIPMENT[s.equipment.weapon].kind;this.start(kind==='bow'?'bowAim':kind==='staff'?'staff':'sword',kind==='bow'?9999:kind==='staff'?COMBAT_BALANCE.basicAttackInterval:.44,kind==='staff'?BASIC_ATTACK.staff.baseDamage:BASIC_ATTACK.sword.baseDamage);}
 } private start(kind:string,duration:number,damage:number){
  // Share one attack gate across input repeats, buffered chains and weapons.
  // Releasing a bow restarts it so a long charge cannot bank a second shot.
  const basic=['sword','staff','bowAim'].includes(kind);
  if(basic&&(this.state.cooldowns.basicAttack??0)>1e-8)return;
  if(basic)this.state.cooldowns.basicAttack=COMBAT_BALANCE.basicAttackInterval;
  const s=this.state,combo=kind==='sword'?this.meleeChain.begin(s.time,s.equipment.weapon,s.area):undefined,a:ActionState={id:this.id('action'),accuracy:playerCombatAttributes(s).accuracy,kind,elapsed:0,duration:combo?.duration??duration,angle:s.player.angle,hits:[],emitted:false,damage,comboStage:combo?.stage,releaseAt:combo?.release};s.action=a;if(!combo)this.meleeChain.reset();
  if(kind==='sword'){
   a.echoCount=loadoutEchoCount(s);
   const profile=BASIC_ATTACK.sword,p=s.player;
   const halfAngle=profile.angleDegrees*Math.PI/360;
   let target:EnemyState|undefined,best=Infinity;
   for(const enemy of s.enemies){
    if(enemy.hp<=0)continue;
    const metres=dist(p,enemy);
    if(metres>best||metres===best&&target&&enemy.id.localeCompare(target.id)>=0)continue;
    if(metres>profile.rangeMetres+Math.max(.25,enemyHurtRadius(enemy)-.05)||Math.abs(deltaAngle(aim(p,enemy),a.angle))>halfAngle||!this.visible(p,enemy))continue;
    target=enemy;best=metres;
   }
   this.rememberFeedback(a,target);
  }else if(kind==='staff')this.captureRayFeedback(a,s.player,a.angle,BASIC_ATTACK.staff.rangeMetres,.45);
  this.emit('action',undefined,{kind,id:a.id,comboStage:a.comboStage,owner:'player',weapon:s.equipment.weapon,family:weaponCombatFamily(s.equipment.weapon,s.combat)});
 }
 private rememberFeedback(intent:AttackFeedbackMetadata,target:EnemyState|undefined){
  if(!target)return;intent.feedbackTargetId=target.id;intent.feedbackTarget={x:target.x,z:target.z};intent.feedbackReported=false;
 }
 private captureRayFeedback(intent:AttackFeedbackMetadata,from:Point,angle:number,range:number,radius:number){
  const dx=Math.sin(angle),dz=Math.cos(angle),end={x:from.x+dx*range,z:from.z+dz*range};
  let target:EnemyState|undefined,best=range;
  for(const enemy of this.state.enemies){
   if(enemy.hp<=0)continue;
   const forward=(enemy.x-from.x)*dx+(enemy.z-from.z)*dz;
   if(forward<0||forward>best||forward===best&&target&&enemy.id.localeCompare(target.id)>=0)continue;
   if(!this.segmentHits(from,end,enemy,radius)||!this.visible(from,enemy))continue;
   target=enemy;best=forward;
  }
  this.rememberFeedback(intent,target);
 }
 private finishFeedback(intent:AttackFeedbackMetadata,hits:readonly string[],extra:Record<string,unknown>){
  if(intent.feedbackReported)return;intent.feedbackReported=true;
  const id=intent.feedbackTargetId;if(!id||!intent.feedbackTarget||hits.includes(id))return;
  const target=this.state.enemies.find(e=>e.id===id&&e.hp>0);if(!target)return;
  this.emit('miss','MISS',{id,at:{...intent.feedbackTarget},reason:intent.feedbackFailure??'avoided',...extra});
 }
 private startDash(input:InputFrame){if(this.state.cooldowns.dash>0)return;this.start('dash',.34,0);const angle=Math.hypot(input.x,input.z)>.01?Math.atan2(input.x,input.z):this.state.player.angle+Math.PI;this.state.action!.angle=angle;this.state.cooldowns.dash=1.1;this.state.cooldowns.dodgeDefense=2;}
 private actionStep(a:ActionState,dt:number,heldAttack=false,nextAim?:number){
  if(a.skillId){this.combatRules.action(a,dt);return;}const old=a.elapsed;a.elapsed+=dt;const s=this.state;
  if(a.kind==='dash'&&a.elapsed>.04&&old<.22){const active=Math.max(0,Math.min(a.elapsed,.22)-Math.max(old,.04));this.move(s.player,direction(a.angle,active/ .18*1.55));}
  if(a.kind==='sword'){if(a.elapsed>=(a.releaseAt??.12)&&old<(a.releaseAt??.12))a.accuracy=playerCombatAttributes(s).accuracy;const combo=meleeCombo(a.comboStage),release=a.releaseAt??.12,end=release+combo.active;if(a.elapsed>=release&&old<end)this.arc(a,BASIC_ATTACK.sword.baseDamage*combo.damageMultiplier,BASIC_ATTACK.sword.rangeMetres,BASIC_ATTACK.sword.angleDegrees,false);if(old<end&&a.elapsed+1e-8>=end)this.finishFeedback(a,a.hits,{action:a.id});}
  if(a.kind==='push'&&a.elapsed>=.10&&old<.16)this.arc(a,8,1.35,90,true);
  const release=a.kind==='staff'?.20:a.kind==='bow'?Math.max(0,.12-(a.charged?.12:0)):.25;
  if(!a.emitted&&a.kind!=='bowAim'&&a.kind!=='sword'&&a.kind!=='push'&&a.kind!=='dash'&&a.elapsed+1e-8>=release){
   a.emitted=true;a.accuracy=playerCombatAttributes(s).accuracy;
   if(a.kind==='staff')this.projectile(a,'staff',BASIC_ATTACK.staff.baseDamage,BASIC_ATTACK.staff.rangeMetres,COMBAT_RULES.playerProjectileSpeeds.basicMagic);
   else if(a.kind==='bow')this.projectile(a,'arrow',a.damage,BASIC_ATTACK.bow.rangeMetres,COMBAT_RULES.playerProjectileSpeeds.basicArrow);
   else if(a.kind==='skill'){
    if(s.player.focus>=20){s.player.focus-=20;const kind=EQUIPMENT[s.equipment.weapon].kind;s.cooldowns.skill=kind==='sword'?6:kind==='bow'?8:7;
     if(kind==='sword'){this.move(s.player,direction(a.angle,.8));this.arc(a,24*1.2,BASIC_ATTACK.sword.rangeMetres,BASIC_ATTACK.sword.angleDegrees,false,true);}else this.projectile(a,kind==='bow'?'arrow':'staff',kind==='bow'?18:19.2,BASIC_ATTACK[kind==='bow'?'bow':'staff'].rangeMetres,kind==='bow'?COMBAT_RULES.playerProjectileSpeeds.basicArrow:COMBAT_RULES.playerProjectileSpeeds.basicMagic,2);this.changed();}
   }else if(a.kind.startsWith('spell:')){
    const id=a.kind.slice(6);if((s.inventory[id]??0)>0){s.inventory[id]--;s.cooldowns[id]=id==='T01'?6:8;this.projectile(a,'spell',a.damage,7,COMBAT_RULES.playerProjectileSpeeds.basicMagic,1,id);this.changed();}
   }
  }
  if(a.elapsed>=a.duration&&a.kind!=='bowAim'){if(a.kind==='sword'){const queued=this.meleeChain.queued(s.time);this.meleeChain.complete(a.comboStage??1,s.time);if(queued)this.meleeChain.buffer(s.time);}s.action=null;if(a.kind==='sword'&&(heldAttack||this.meleeChain.queued(s.time))){if(Number.isFinite(nextAim))s.player.angle=nextAim!;this.start('sword',.44,BASIC_ATTACK.sword.baseDamage);}}
 }
 private arc(a:ActionState,base:number,range:number,degrees:number,push:boolean,skill=false){
  const p=this.state.player,damage=push?8:this.weaponDamage(base,a);
  for(const e of this.state.enemies){if(e.hp<=0||bossDisengaged(e,p)||a.hits.includes(e.id)||dist(p,e)>range+Math.max(.25,enemyHurtRadius(e)-.05)||Math.abs(deltaAngle(aim(p,e),a.angle))>degrees*Math.PI/360||!this.visible(p,e))continue;a.hits.push(e.id);
   this.damageEnemy(e,damage,a.id,push?'push':skill?'skill':'main',a.angle,{element:push?'push':skill?'skill':'basic',accuracy:a.accuracy});
   if(push){const boss=e.kind==='captain';let length=enemyProfile(e)?.movement.stationary?0:boss?(e.phase==='windup'?.12:e.phase==='stagger'?.65:.25):e.kind==='shield'?.5:1.35;this.move(e,direction(a.angle,length),.35);
    if(!boss&&this.state.time>=e.pushImmuneUntil){e.phase='stagger';e.phaseTime=e.kind==='shield'?.25:.45;e.pushImmuneUntil=this.state.time+1.2;}
    this.emit('push',boss?'稳住':undefined,{id:e.id,value:length});
   }
  }
  if(!push)for(const anchor of this.enemyRules.anchors())if(!a.hits.includes(anchor.id)&&dist(p,anchor)<=range+anchor.radius&&Math.abs(deltaAngle(aim(p,anchor),a.angle))<=degrees*Math.PI/360&&this.visible(p,anchor)){a.hits.push(anchor.id);this.enemyRules.damageAnchor(anchor.id,petOutgoingDamage(this.state,damage),a.id);}
 }
 private weaponDamage(base:number,action:ActionState){
  if(action.attackDamage===undefined){
   const s=this.state,family=weaponCombatFamily(s.equipment.weapon,s.combat),gear=equippedGearBonus(s);
   action.attackDamage=attackForAction(s,resourceProfile(s,family).attribute,action.id,gear)*damageBonus(s,typeForCombatFamily(family),gear).multiplier;
  }
  const s=this.state,isStaff=EQUIPMENT[s.equipment.weapon]?.kind==='staff';
  const multiplier=isStaff ? .95*base/BASIC_ATTACK.staff.baseDamage : base/(BASIC_ATTACK.sword.baseDamage*meleeCombo(1).damageMultiplier);
  return multiplier*action.attackDamage;
 }
 private projectile(a:ActionState,kind:ProjectileState['kind'],base:number,range:number,speed:number,pierce=1,weapon=this.state.equipment.weapon){
  const p=this.state.player,q:ProjectileState={id:this.id('projectile'),kind,x:p.x,z:p.z,accuracy:a.accuracy??playerCombatAttributes(this.state).accuracy,angle:a.angle,speed,remaining:range,damage:kind==='spell'?base:this.weaponDamage(base,a),owner:'player',weapon,hits:[],leg:'out',returning:false,charged:!!a.charged,pierce,age:0,feedbackActionId:a.id};
  if(a.feedbackTargetId&&a.feedbackTarget){q.feedbackTargetId=a.feedbackTargetId;q.feedbackTarget={...a.feedbackTarget};q.feedbackReported=false;}else this.captureRayFeedback(q,p,a.angle,range,.45);
  this.state.projectiles.push(q);this.emit('projectile',undefined,{id:q.id,kind,owner:q.owner,weapon:q.weapon,family:weaponCombatFamily(q.weapon,this.state.combat),action:a.id,charged:q.charged});
 }
 /** Presentation snapshots only; never change accuracy, damage or saved state. */
 private combatAudioMetadata(action:string,source:string,element?:string){
  const s=this.state,q=s.projectiles.find(p=>p.id===action||p.feedbackActionId===action),cast=s.combat.casts.find(c=>c.id===action||c.id===q?.castId);
  if(['environment','burn','secondary','pet','relic'].includes(source))return {owner:source==='environment'?'environment':'player'};
  const weapon=q?.weapon??cast?.weapon??s.equipment.weapon,style=cast?PURE_SKILLS[cast.skillId]?.style:undefined;
  const family=style&&style!=='COM'?style:element==='FIR'||element==='fire'?'FIR':element==='THU'||element==='lightning'?'THU':weaponCombatFamily(weapon,s.combat);
  return {owner:'player',weapon,family};
 }
 private enemyHitRating(e:EnemyState,element:EnemyDamageElement,sword=false):number {
  const rating=defenseRating(enemyDefense(e,sword&&element==='physical'),element);
  if(!bossDefense(e))return rating;
  return rating*(e.phase==='stagger'?BOSS_DEFENSE_OPENING.stagger:e.phase==='recovery'?BOSS_DEFENSE_OPENING.recovery:1);
 }
 private damageEnemy(e:EnemyState,damage:number,action:string,source:string,angle:number,feedback?:{element:string;damageType?:EnemyDamageElement;critical?:boolean;accuracy?:number;echo?:EchoContact}):boolean{
  if(e.hp<=0||bossDisengaged(e,this.state.player))return false;
  if(source==='main')return this.combatRules.basicHit(e,damage,action,angle,feedback?.accuracy);if(source==='secondary'){const used=this.secondaryCounts.get(action)??0;if(used>=2)return false;this.secondaryCounts.set(action,used+1);if(this.secondaryCounts.size>1000)this.secondaryCounts.delete(this.secondaryCounts.keys().next().value!);}
  const s=this.state;
  const damageType=feedback?.damageType??(source==='environment'||source==='burn'?'fire':typeForCombatFamily(feedback?.element??''));
  const direct=['pure','spell','skill','basic'].includes(source),exposed=e.phase==='recovery'||e.phase==='stagger';
  const cast=s.combat.casts.find(c=>c.id===action),skillId=cast?.skillId;
  const directContact=direct&&skillId!=='FIR_04';
  let value=source!=='environment'&&isMainStoryBossRematch(e)?damage*professionRematchDamageMultiplier(s.combat.family):damage;
  if(direct)value*=equipmentDirectDamageMultiplier(s.equipment.weapon,exposed);
  if(['pure','spell','relic','relicPhysical','burn'].includes(source))s.combat.buffs[`aggro:${e.id}`]=s.time+20;
  if(source==='main'){let bonus=0;if(this.equipped('A02')&&dist(s.player,e)>5)bonus+=.06;if((this.setCounts().wind??0)>=4&&e.markedUntil>s.time)bonus+=.10;value*=1+Math.min(.4,bonus);}
  const audio=this.combatAudioMetadata(action,source,feedback?.element);
  const stepGuard=directContact&&value>0?consumeEnemyStepGuard(e,angle,s.time):undefined;
  const stepGuarded=stepGuard!==undefined;
  const guardedSource=!['environment','relic','burn'].includes(source),guard=enemyGuardMultiplier(e,angle,s.time),fallbackGuard=guard===undefined&&(e.kind==='shield'||e.kind==='captain')&&e.phase!=='stagger'&&e.phase!=='recovery'&&Math.abs(deltaAngle(angle+Math.PI,e.angle))<Math.PI/3?.4:1,guardFactor=stepGuard??guard??fallbackGuard;
  if(guardedSource&&guardFactor<1){
   const magic=damageType!=='physical';
   value*=magic&&!stepGuarded?Math.max(COMBAT_TACTICS.magicGuardFloor,guardFactor):guardFactor;
   this.emit('block',stepGuarded?undefined:tacticsText(magic?'magicGuard':'guard'),{
    id:e.id,action,at:{x:e.x,z:e.z},angle,source,...audio,material:'metal',stepGuarded,
    ...(stepGuarded?{caption:tacticsText('bladeGuard')}:{}),
   });
  }
  const profile=enemyProfile(e),opening=e.phase==='stagger'?(profile?.staggerDamageMultiplier??profile?.recoveryDamageMultiplier??1):(profile?.recoveryDamageMultiplier??1);
  if(exposed)value*=opening;
  let counter=false;
  if(direct){if((s.combat.buffs.tacticalCounterUntil??0)>s.time){delete s.combat.buffs.tacticalCounterUntil;this.tacticalCounterAction={id:action,until:s.time+4};}if(this.tacticalCounterAction?.id===action&&this.tacticalCounterAction.until>s.time){counter=true;value*=COMBAT_TACTICS.counterMultiplier;}}
  const contactWeapon=cast?.weapon??s.projectiles.find(q=>q.id===action)?.weapon??s.equipment.weapon;
  const sword=source!=='environment'&&EQUIPMENT[contactWeapon]?.kind==='sword';
  const rating=this.enemyHitRating(e,damageType,sword),pen=source==='environment'?0:equippedPenetration(s),mitigated=resolveDamage(value,rating,pen);
  const criticalFactor=feedback?.critical?finalCriticalFactor(s,cast?.equipment):1;
  const applied=source==='environment'?mitigated:petOutgoingDamage(s,mitigated,e)*criticalFactor;
  const oldHp=e.hp;e.hp=Math.max(e.trainingDummy?1:0,e.hp-applied);if(oldHp>0&&e.hp<=0){this.combatRules.growingKill(action,source,e);if(['main','pure','spell','skill','basic'].includes(source)&&Object.values(s.equipment).some(id=>typeof id==='string'&&EQUIPMENT[id]?.passive==='hunt-renewal')&&!(s.cooldowns.lifecycleHeal>0)&&s.player.hp>0){const healed=restorePlayerHealth(s,(s.player.maxHp-s.player.hp)*.03);s.cooldowns.lifecycleHeal=5;if(healed>0)this.emit('heal',gearText('loot.huntHeal',{amount:Math.round(healed)}),{value:healed});}}this.emit('hit',undefined,{id:e.id,value:applied,hpLost:oldHp-e.hp,...audio,material:guardedSource&&guardFactor<1||profile?.body==='machine'?'metal':'soft',element:feedback?.element??source,damageType,critical:feedback?.critical??false,lethal:e.hp<=0,petEligible:this.petEligibleTarget(e)&&direct&&skillId!=='FIR_04',skillId,stepGuarded,charged:s.projectiles.find(q=>q.id===action||q.feedbackActionId===action)?.charged??false,angle,source,action,comboStage:s.action?.id===action?s.action.comboStage:undefined,at:{x:e.x,z:e.z},opening:opening>1&&(e.phase==='recovery'||e.phase==='stagger')});
  if(feedback?.echo&&e.hp>0&&mitigated>0){
   // Every echo copies its own resolved parent hit, including a single bound ultimate wave.
   this.combatRules.echoes.queue(s.time,action,e,feedback.echo,applied,!!feedback.critical,angle);
  }
  if(e.hp<oldHp){if(counter)this.emit('counter_hit',undefined,{id:e.id,at:{x:e.x,z:e.z},action,duration:.35});this.recordCombat(e);s.combat.buffs[`aggro:${e.id}`]=s.time+20;this.enemyRules.alertPack(e);this.hitResponse.hit(e,action,source,angle);}
  if(source==='main'||source==='skill'){
   const weapon=s.equipment.weapon;
   if(this.equipped('A09')&&s.flags.counter_ready&&EQUIPMENT[weapon].kind==='sword'){s.flags.counter_ready=false;this.poise(e,4);}
   if(weapon==='W02'&&this.combatRules.countOathAction(action)){s.effectCounters.oath=(s.effectCounters.oath??0)+1;if(s.effectCounters.oath%3===0&&!(s.cooldowns.oathFire>0)){s.cooldowns.oathFire=2;this.damageEnemy(e,4,action,'secondary',angle,{element:'secondary',damageType:'fire'});}}
   if(weapon==='L01'){
    if(source==='skill'&&e.lightningUntil>s.time){e.lightningUntil=0;this.damageEnemy(e,18,action,'secondary',angle,{element:'secondary',damageType:'lightning'});const next=s.enemies.filter(n=>n.id!==e.id&&n.hp>0&&dist(n,e)<=3&&this.visible(e,n)).sort((a,b)=>dist(a,e)-dist(b,e)||a.id.localeCompare(b.id))[0];if(next)this.damageEnemy(next,9,action,'secondary',aim(e,next),{element:'secondary',damageType:'lightning'});}
    else if(source==='main')e.lightningUntil=s.time+6;
   }
   if(this.equipped('J03')&&e.markedUntil>s.time&&!(s.cooldowns.ringFocus>0)){s.player.focus=Math.min(s.player.maxFocus,s.player.focus+2);s.cooldowns.ringFocus=3;}
   if(source==='main'&&(this.setCounts().wind??0)>=4&&s.movedDistance>=2&&!(s.cooldowns.windMark>0)){e.markedUntil=Math.max(e.markedUntil,s.time+4);s.cooldowns.windMark=8;s.movedDistance=0;this.emit('mark',undefined,{id:e.id});}
   if(source==='main'&&(this.setCounts().oath??0)>=4&&(s.cooldowns.oathReady??0)>0&&!(s.cooldowns.oathProc>0)){s.cooldowns.oathReady=0;s.cooldowns.oathProc=10;s.player.shield=Math.min(30,s.player.shield+8);this.damageEnemy(e,8,action,'secondary',angle);}
  }
  this.changed();return true;
 }
 /** Presentation can close an echo total after both the original cast and its delayed hits finish. */
 hasActiveEchoAction(action:string){return this.state.combat.casts.some(c=>c.id===action)||this.combatRules.echoes.hasPending(action);}
 private applyEchoes(){
  const s=this.state;
  this.combatRules.echoes.step(s.time,(hit,points)=>{
   const e=hit.enemy;
   if(s.player.hp<=0||e.hp<=0||!s.enemies.includes(e)||bossDisengaged(e,s.player)||!this.visible(hit.origin,e))return;
   const value=points();if(value<=0)return;
   const before=e.hp;e.hp=Math.max(e.trainingDummy?1:0,before-value);
   this.emit('hit',undefined,{id:e.id,value,hpLost:before-e.hp,owner:'player',family:hit.skill==='BOW_07'?'BOW':'WAR',
    source:'echo',skillId:hit.skill,action:hit.action,segment:hit.segment,echoSlot:hit.slot,damageType:'physical',
    // The parent already settled its critical multiplier before queuing this percentage.
    angle:hit.angle,critical:false,parentCritical:hit.parentCritical,petEligible:false,lethal:e.hp<=0,at:{x:e.x,z:e.z}});
   this.recordCombat(e);this.changed();
  });
 }
 private missEnemy(e:EnemyState,action:string,chance:number,roll:number){this.recordCombat(e);this.state.combat.buffs[`aggro:${e.id}`]=this.state.time+20;this.enemyRules.alertPack(e);this.emit('miss','MISS',{id:e.id,action,reason:'accuracy',chance,roll,at:{x:e.x,z:e.z}});this.changed();}
 private poise(e:EnemyState,amount:number){const s=this.state,key=`poise:${s.area}:${e.id}`;if(e.hp<=0||s.time<e.staggerProtectedUntil||(s.cooldowns[key]??0)>0)return;s.effectCounters[key]=(s.effectCounters[key]??0)+amount;this.emit('poise','回敬：削韧 +4',{id:e.id,value:amount});if(s.effectCounters[key]>=100&&(e.kind!=='captain'||!['windup','active'].includes(e.phase))){s.effectCounters[key]=0;e.phase='stagger';e.phaseTime=.6;s.cooldowns[key]=8.6;this.emit('stagger','失衡',{id:e.id,value:.6});}}
 private hurt(damage:number,source:string,heavy=false,element:EnemyDamageElement=source==='fire'?'fire':'physical',ground=false,hitId?:string,accuracy?:number,previousStepHitId?:string):boolean{
  const s=this.state,p=s.player;
  const followsPreviousHit=previousStepHitId!==undefined&&previousStepHitId===this.lastPlayerHitId;
  if(p.hp<=0||p.hurtTime>0&&!followsPreviousHit||!(damage>0))return false;
  const attacker=s.enemies.find(e=>e.id===source);
  const fieldOwner=ground?s.enemyHazards.find(field=>field.id===source)?.ownerId:undefined;
  const pressureSource=attacker??(fieldOwner?s.enemies.find(enemy=>enemy.id===fieldOwner):undefined);
  const story=mainStoryBoss(pressureSource?.bossId);
  const storyRematch=!!story&&(pressureSource?.respawnCount??0)>0;
  this.recordCombat(attacker);
  const a=s.action;
  if(source!=='fire'&&!ground&&a?.kind==='dash'&&a.elapsed>=.06&&a.elapsed<=.20){if(this.rewardedEvadeAction!==a.id){this.rewardedEvadeAction=a.id;const at={x:p.x,z:p.z};this.emit('evade',tacticsText('evade'),{id:'player',at,source,action:hitId??a.id,timing:true,duration:.35,petEligible:s.enemies.some(e=>e.id===source&&this.petEligibleTarget(e))});p.focus=Math.min(p.maxFocus,p.focus+COMBAT_TACTICS.counterResource);s.combat.buffs.tacticalCounterUntil=s.time+COMBAT_TACTICS.counterSeconds;this.emit('counter_ready',undefined,{id:'player',at,duration:COMBAT_TACTICS.counterSeconds,tactical:true});this.combatRules.growingEvade();if((this.setCounts().oath??0)>=4&&!(s.cooldowns.oathProc>0))s.cooldowns.oathReady=4;if(this.equipped('A09')&&!(s.cooldowns.counter>0)){s.flags.counter_ready=true;s.combat.buffs.counterReadyUntil=s.time+4;s.cooldowns.counter=6;this.emit('counter_ready','老兵的回敬：下一次近战削韧 +4');}this.changed();}return false;}
  if(!ground&&(attacker||accuracy!==undefined)){
   const key=hitId??`enemy:${s.area}:${source}:${attacker?.respawnCount??0}:${attacker?.attackCount??0}`;
   const projectileEvasion=s.combat.family==='BOW'&&hitId&&s.projectiles.some(q=>q.id===hitId&&q.owner==='enemy')?ACCURACY_RULES.bowProjectileEvasion:0;
   const evasion=playerCombatAttributes(s,s.progression.attributes,storyRematch).evasion+projectileEvasion;
   const result=rollContactHit(s.seed,key,'player',accuracy??enemyCombatAttributes(attacker!).accuracy,evasion);
   if(!result.landed){this.emit('miss','闪避',{id:'player',action:key,source,reason:'evasion',chance:result.chance,roll:result.roll,at:{x:p.x,z:p.z}});this.changed();return false;}
  }
  let protection=element==='physical'?this.combatRules.physicalProtection():0;
  if(!ground&&Object.values(s.equipment).some(id=>typeof id==='string'&&EQUIPMENT[id]?.passive==='oath-guard'))protection+=.02;
  if(element==='physical'&&this.equipped('A06')&&(s.cooldowns.dodgeDefense??0)>0&&!(s.cooldowns.leatherDefense>0)){protection+=.1;s.cooldowns.leatherDefense=8;}
  if(pressureSource&&bossDefense(pressureSource)){
   const c=pressureSource.combat;
   const pressure=story?.phaseDamage??BOSS_INCOMING;
   if(story)damage*=(storyRematch?story.rematchImpact:story.firstChallengeImpact)*BOSS_DAMAGE[pressureSource?.bossDifficulty??0]/100;
   damage*=c?.finalTriggered?pressure.final:c?.halfTriggered?pressure.second:pressure.opening;
  }
  // Preserve small armor differences across repeated hits in sustained fights.
  const mitigated=resolvePlayerDamage(damage,defenseRating(equippedDefense(s,undefined,storyRematch),element),protection,this.combatRules.consumeDirectWard(ground,attacker?.id),story?10:1);
  let amount=this.petCombat.beforeHurt(petIncomingDamage(s,mitigated),!!attacker&&this.petEligibleTarget(attacker));const absorbed=Math.min(p.shield,amount);p.shield-=absorbed;this.combatRules.absorbed(absorbed,ground?undefined:attacker);amount-=absorbed;const oldHp=p.hp;if(source==='fire'||!this.combatRules.preventGrowingDeath(amount))p.hp=Math.max(0,p.hp-amount);else amount=Math.max(0,oldHp-1);p.hurtTime=.45;this.meleeChain.reset();
  this.lastPlayerHitId=hitId;
  if(heavy&&a&&a.elapsed<(a.skillId?(a.releaseAt??0):a.kind.startsWith('spell:')?.25:a.kind==='sword'?(a.releaseAt??.12):.12)){if(a.kind.startsWith('spell:'))s.cooldowns.spellRetry=.4;s.action=null;this.emit('player_control',undefined,{source,duration:.45,petEligible:!!attacker&&this.petEligibleTarget(attacker)});}
  this.combatRules.afterHurt(element==='fire'&&amount>0);this.emit('hurt',undefined,{value:amount,hpLost:oldHp-p.hp,absorbed,source,element,action:hitId??`${source}:${attacker?.attackCount??0}`,petEligible:!!attacker&&this.petEligibleTarget(attacker)});this.changed();return true;
 }
 private enemyStep(e:EnemyState,dt:number){
  if(e.trainingDummy&&!e.trainingAttacks){e.phaseTime=Math.max(0,e.phaseTime-dt);if(e.phaseTime===0&&(e.phase==='stagger'||e.phase==='recovery'))e.phase='idle';return;}
  if(this.enemyRules.step(e,dt))return;
  const s=this.state,p=s.player,d=dist(e,p);e.phaseTime=Math.max(0,e.phaseTime-dt);
  if(e.kind==='captain'&&!e.halfAnnounced&&e.hp<=e.maxHp/2){e.halfAnnounced=true;this.emit('warning','锤柄收紧：横扫后将追加短击',{id:e.id});}
  if(e.phase==='stagger'){if(e.phaseTime<=0){e.phase='recovery';e.phaseTime=.5;e.staggerProtectedUntil=s.time+2;}return;}
  if(e.phase==='windup'){
   const lock=e.kind==='archer'?.3:e.attackKind==='charge'?.35:.25;if(e.phaseTime>lock)e.targetAngle=aim(e,p);e.angle=e.targetAngle;
   if(e.phaseTime<=0){e.phase='active';e.phaseTime=e.kind==='archer'?.02:e.attackKind==='charge'?(e.kind==='captain'?.55:.28):.16;e.struck=false;
    if(e.kind==='archer'&&d<=ENEMY_ARCHER_SHOT_RANGE&&this.visible(e,p))s.projectiles.push({id:this.id('crossbow'),kind:'crossbow',x:e.x,z:e.z,angle:e.targetAngle,speed:8,remaining:ENEMY_ARCHER_SHOT_RANGE,damage:this.enemyDamage(e,14),owner:'enemy',accuracy:enemyCombatAttributes(e).accuracy,weapon:'crossbow',hits:[],leg:'out',returning:false,charged:false,pierce:1,age:0});}
   return;
  }
  if(e.phase==='active'){
   if(e.attackKind==='charge'){
    const before={x:e.x,z:e.z};const move=direction(e.targetAngle,dt*(e.kind==='captain'?3.8/.55:1.2/.28));this.move(e,move,.4);
    if(e.kind==='captain'&&dist(before,e)<Math.hypot(move.x,move.z)*.5){e.phase='stagger';e.phaseTime=s.time>=e.staggerProtectedUntil?1.5:.35;this.emit('stagger','撞击石墩',{id:e.id});return;}
   }
   const range=e.attackKind==='charge'?1:e.kind==='captain'?(e.attackKind==='short'?1.5:2.1):1.15;
   const width=e.kind==='captain'?150:80;
   if(!e.struck&&d<=range+.25&&Math.abs(deltaAngle(aim(e,p),e.targetAngle))<width*Math.PI/360&&this.visible(e,p)){e.struck=true;const landed=this.hurt(this.enemyDamage(e,e.kind==='captain'?(e.attackKind==='charge'?24:e.attackKind==='short'?14:22):e.kind==='shield'?16:12),e.id,e.kind!=='raider');}
   if(e.phaseTime<=0){if(e.kind==='captain'&&e.halfAnnounced&&e.attackKind==='swing'){e.attackKind='short';e.phase='windup';e.phaseTime=.6;e.targetAngle=aim(e,p);this.emit('telegraph','短击',{id:e.id,duration:.6});}else{e.phase='recovery';e.phaseTime=e.kind==='archer'?1.8:e.kind==='captain'?(e.attackKind==='charge'&&enemyProfile(e)?.route==='legacy'?Math.max(1.5,Object.values(enemyProfile(e)!.attacks).find(a=>a.legacyKind==='charge')?.recovery??1.5):1.1):e.kind==='shield'?1.85:1.25;}}
   return;
  }
  if(e.phase==='recovery'){if(e.phaseTime<=0){e.phase='idle';e.phaseTime=.5;}return;}
  if(d>((s.combat.buffs[`aggro:${e.id}`]??0)>s.time?Math.max(24,enemyProfile(e)?.movement.damagedAwarenessRange??24):e.kind==='archer'?ENEMY_ARCHER_START_RANGE:12)){if(e.phase!=='idle'){e.phase='idle';e.phaseTime=.35;}return;}
  if(!this.visible(e,p)){
   const pathWorld=this.world as WorldQuery & {path?:(from:Point,to:Point)=>Point[]};
   if(pathWorld.path){let route=this.navigation.get(e.id);if(!route||route.until<s.time){route={points:pathWorld.path(e,p),until:s.time+.6};this.navigation.set(e.id,route);}while(route.points.length&&dist(e,route.points[0])<.4)route.points.shift();if(route.points.length){const target=route.points[0];e.angle=aim(e,target);e.phase='approach';this.move(e,direction(e.angle,Math.min(dist(e,target),dt*1.7*this.combatRules.enemySpeed(e))),.35);return;}}
   e.phase='idle';e.phaseTime=.35;return;
  }
  e.angle=aim(e,p);
  const range=e.kind==='archer'?ENEMY_ARCHER_START_RANGE:e.kind==='captain'?2.8:e.kind==='shield'?1.8:1.2;
  if(d>range){e.phase='approach';this.move(e,direction(e.angle,dt*(e.kind==='captain'?1.5:1.7)*this.combatRules.enemySpeed(e)),.35);return;}
  if(e.kind==='archer'&&d<2){this.move(e,direction(e.angle,-dt*1.5*this.combatRules.enemySpeed(e)),.35);}
  if(!(e.phaseTime<=0)||!this.enemyRules.hasAttackSlot(e,e.kind==='captain'?2:1))return;
  e.attackKind=e.kind==='archer'?'shot':e.kind==='shield'?'charge':e.kind==='captain'&&e.attackCount%2===1?'charge':'swing';
  e.attackCount++;e.phase='windup';e.phaseTime=e.kind==='archer'?1.1:e.kind==='captain'?(e.attackKind==='charge'?1:.8):e.kind==='shield'?.75:.65;
  e.targetAngle=e.angle;this.emit('telegraph',e.attackKind==='charge'?'盾冲':e.attackKind==='shot'?'弩箭':'横扫',{id:e.id,duration:e.phaseTime,angle:e.targetAngle});
 }
 private segmentHits(a:Point,b:Point,target:Point,radius:number){const dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz;const t=length?clamp(((target.x-a.x)*dx+(target.z-a.z)*dz)/length,0,1):0;return Math.hypot(a.x+dx*t-target.x,a.z+dz*t-target.z)<=radius+Math.max(0,enemyHurtRadius(target)-.3);}
 private projectilesStep(dt:number){
  const s=this.state;
  if(!s.projectiles.length)return;
  for(const q of [...s.projectiles]){
   if(this.combatRules.projectileStep(q,dt))continue;
   q.age+=dt;
   if(q.leg==='back')q.angle=aim(q,s.player);
   else if(q.owner==='enemy'&&q.remaining>0)this.enemyRules.steerProjectile(q,dt);
   const travel=q.owner==='player'||q.enemyId&&q.origin?Math.min(q.remaining,q.speed*dt):q.speed*dt;
   const before={x:q.x,z:q.z},move=direction(q.angle,travel);
   let next={x:q.x+move.x,z:q.z+move.z};q.remaining-=travel;
   if(!this.visible(before,next)){
    q.remaining=0;q.returning=false;q.feedbackFailure='blocked';
    if(!q.enemyWeaponHand)continue;
    let clear=0,blocked=1;
    // The flight ends at first contact before the weapon returns to its owner.
    for(let i=0;i<9;i++){
     const t=(clear+blocked)/2;
     if(this.visible(before,{x:before.x+move.x*t,z:before.z+move.z*t}))clear=t;else blocked=t;
    }
    next={x:before.x+move.x*clear,z:before.z+move.z*clear};
   }
   q.x=next.x;q.z=next.z;
   if(q.owner==='player'){
    const targets=s.enemies.filter(e=>e.hp>0&&!bossDisengaged(e,s.player)&&!q.hits.includes(e.id)&&this.segmentHits(before,q,e,.45)&&this.visible(before,e)).sort((a,b)=>dist(before,a)-dist(before,b)||a.id.localeCompare(b.id));
    const anchor=this.enemyRules.anchors().filter(h=>this.segmentHits(before,q,h,h.radius+.1)&&this.visible(before,h)).sort((a,b)=>dist(before,a)-dist(before,b)||a.id.localeCompare(b.id))[0];if(anchor&&(!targets.length||dist(before,anchor)<dist(before,targets[0]))){this.enemyRules.damageAnchor(anchor.id,q.damage,q.id);q.remaining=0;continue;}
    for(const e of targets){q.hits.push(e.id);const spell=q.kind==='spell',landed=this.damageEnemy(e,q.damage,q.id,spell?'spell':q.pierce>1?'skill':'main',q.angle,{element:spell?'spell':'basic',damageType:spell?q.weapon==='T01'?'fire':'arcane':q.kind==='staff'?typeForCombatFamily(weaponCombatFamily(q.weapon,s.combat)):undefined,accuracy:q.accuracy});
     if(landed&&q.weapon==='T02')e.markedUntil=s.time+8;
     if(landed&&q.weapon==='T03'&&e.markedUntil>s.time){this.damageEnemy(e,8,q.id,'secondary',q.angle,{element:'secondary',damageType:'arcane'});restorePlayerHealth(s,4);}
     if(landed&&q.weapon==='W08'&&q.charged&&!(s.cooldowns.windSpeedLock>0)){s.cooldowns.wind_speed=2;s.cooldowns.windSpeedLock=4;}
     if(q.hits.length>=q.pierce){if(q.returning&&q.leg==='out'){q.leg='back';q.hits=[];q.remaining=12;}else q.remaining=0;break;}q.damage=Math.round(q.damage*.5);
    }
   }else if(!q.hits.includes('player')&&this.segmentHits(before,q,s.player,q.enemyRadius??.4)&&this.visible(before,s.player)){
    q.hits.push('player');
    if(q.enemyWeaponHand&&travel>0){
     const forward=((s.player.x-before.x)*move.x+(s.player.z-before.z)*move.z)/travel;
     const lateral=((s.player.x-before.x)*move.z-(s.player.z-before.z)*move.x)/travel;
     const entry=(forward-Math.sqrt(Math.max(0,(q.enemyRadius??.4)**2-lateral*lateral)))/travel;
     const t=clamp(entry,0,dist(before,next)/travel);
     q.x=before.x+move.x*t;q.z=before.z+move.z*t;
    }
    if(q.enemyId)this.enemyRules.projectileHit(q);else this.hurt(q.damage,q.id,false,'physical',false,q.id,q.accuracy??100);
    q.remaining=0;
   }
   if(q.returning&&q.leg==='out'&&q.remaining<=0){q.leg='back';q.hits=[];q.remaining=12;}
   if(q.leg==='back'&&dist(q,s.player)<.4)q.remaining=0;
  }
  for(const q of s.projectiles)if(q.owner==='player'&&(q.remaining<=0||q.age>=10)){
   const cast=q.castId?s.combat.casts.find(c=>c.id===q.castId):undefined;
   const targetWasHit=q.feedbackTargetId&&cast?.hits.includes(`${q.segment??0}:${q.feedbackTargetId}`);
   const hits=targetWasHit?[...q.hits,q.feedbackTargetId!]:q.hits;
   if(!q.feedbackFailure)q.feedbackFailure='expired';
   this.finishFeedback(q,hits,{action:q.feedbackActionId??q.castId??q.id,castId:q.castId,projectileId:q.id,skillId:q.skillId,segment:q.segment});
  }
  for(const q of s.projectiles)if(q.enemyWeaponHand&&(q.remaining<=0||q.age>=10))this.enemyRules.returnWeapon(q);
  let retained=0;
  for(const projectile of s.projectiles)if(projectile.remaining>0&&projectile.age<10)s.projectiles[retained++]=projectile;
  s.projectiles.length=retained;
 }
 private ignite(b:BarrelState,fuse:number){if(b.exploded||b.fuse>=0)return;b.fuse=fuse;this.emit('fuse','油桶引信',{id:b.id,duration:fuse});}
 private fire(at:Point){this.state.fireZones.push({id:this.id('fire'),x:at.x,z:at.z,radius:1.1,remaining:4,tick:.25});}
 private explosion(at:Point,radius:number,enemy:number,player:number,id:string){for(const e of this.state.enemies)if(e.hp>0&&dist(at,e)<=radius&&this.visible(at,e)){let value=enemy;if(player>0){const group=`${Math.floor(this.state.time*10)}:${e.id}`,used=this.explosionDamage.get(group)??0;value=Math.min(enemy,96-used);this.explosionDamage.set(group,used+value);}if(value>0)this.damageEnemy(e,value,id,'environment',aim(at,e));}if(this.explosionDamage.size>1000)this.explosionDamage.clear();if(player>0&&dist(at,this.state.player)<=radius&&this.visible(at,this.state.player))this.hurt(player,'fire');for(const b of this.state.barrels)if(!b.exploded&&dist(at,b)<=radius&&this.visible(at,b))this.ignite(b,.35);this.emit('explosion',undefined,{at,id,radius});}
 private environmentStep(dt:number){
  const s=this.state;for(const b of s.barrels)if(!b.exploded&&b.fuse>=0){b.fuse-=dt;if(b.fuse<=0){b.exploded=true;s.flags[`${b.id}:exploded`]=true;this.explosion(b,1.7,48,18,b.id);this.fire(b);this.changed();}}
  const prefix=`fireContact:${s.area}:`;
  if(!s.fireZones.length){
   // Saved contact timers may outlive a field, so still clear them.
   for(const e of s.enemies)if(e.hp>0)delete s.effectCounters[prefix+e.id];
   delete s.effectCounters[prefix+'player'];
   return;
  }
  for(const f of s.fireZones){f.remaining-=dt;f.tick=Math.max(0,f.tick-dt);}
  const contact=(enemy?:EnemyState)=>{
   const target=enemy??s.player,key=prefix+(enemy?.id??'player');
   if(!s.fireZones.some(f=>f.remaining>0&&dist(f,target)<=f.radius&&this.visible(f,target))){delete s.effectCounters[key];return;}
   const next=s.effectCounters[key];
   if(next===undefined)s.effectCounters[key]=s.time+.25;
   else if(s.time+1e-8>=next){
    if(enemy)this.damageEnemy(enemy,6,this.id('fireTick'),'environment',0);
    else this.hurt(3,'fire',false,'fire',true);
    s.effectCounters[key]=s.time+.5;
   }
  };
  for(const e of s.enemies)if(e.hp>0)contact(e);
  contact();
  s.fireZones=s.fireZones.filter(f=>f.remaining>0);
 }
 private syncHuntingPacks(){
  const s=this.state,existing=new Set(s.enemies.map(e=>e.id));
  for(const slot of HUNT_ENCOUNTERS[s.area]??[]){
   if(existing.has(slot.id))continue;
   const added=this.spawn(slot);
   // Missing pack members still respect the ordinary distance-gated respawn.
   if(dist(s.player,slot)<HUNT_RESPAWN_DISTANCE){added.hp=0;added.phase='dead';added.respawnAt=s.time;}
   s.enemies.push(added);
  }
 }
 private respawnHunts(){
  if(!this.areaDef||this.state.status==='dead')return;
  const s=this.state,slots=HUNT_ENCOUNTERS[s.area]??[];
  let checkedPacks:Set<string>|undefined;
  packs: for(const enemy of s.enemies){
   const packId=enemy.packId;
   if(!packId||enemy.hp>0||enemy.respawnAt===undefined||s.time<enemy.respawnAt||checkedPacks?.has(packId))continue;
   (checkedPacks??=new Set()).add(packId);
   // Wait for every defeated member and check the entire wave before spawning.
   const wave:{index:number;slot:EnemySpawn}[]=[];
   for(let index=0;index<s.enemies.length;index++){
    const member=s.enemies[index];
    if(member.packId!==packId||member.hp>0)continue;
    if(member.respawnAt===undefined||s.time<member.respawnAt)continue packs;
    const slot=slots.find(e=>e.id===member.id&&e.packId===packId);
    if(!slot||dist(s.player,slot)<HUNT_RESPAWN_DISTANCE||s.fireZones.some(f=>dist(f,slot)<f.radius+2)||s.enemies.some(e=>e.hp>0&&dist(e,slot)<1.3))continue packs;
    wave.push({index,slot});
   }
   for(const {index,slot} of wave){
    const member=s.enemies[index];
    s.enemies[index]={...this.spawn(slot),respawnCount:(member.respawnCount??0)+1};
    this.navigation.delete(member.id);s.enemyHazards=s.enemyHazards?.filter(h=>h.ownerId!==member.id);
    this.emit('enemy_respawn',undefined,{id:member.id,at:{x:slot.x,z:slot.z}});
   }
   this.changed();
  }
 }
 private spawnCampaignWave(enemies:EnemySpawn[]):EnemyState[]{
  const area=this.areaDef,p=this.state.player;if(!area||!enemies.length)return [];
  // Fit a whole squad before committing. Blocked sites retry without spawning
  // inside the player, changing layers or scattering a pack across the map.
  const ordered=[...enemies].sort((a,b)=>Number(a.kind==='archer')-Number(b.kind==='archer'));
  for(const radius of [8.5,10,12])for(let i=0;i<24;i++){
   const angle=p.angle+i*Math.PI/12,forward=direction(angle,1),center={x:p.x+forward.x*radius,z:p.z+forward.z*radius};
   const points=ordered.map((_,j)=>{const f=CAMPAIGN_FORMATION[j];return {x:center.x+forward.z*f.x+forward.x*f.z,z:center.z-forward.x*f.x+forward.z*f.z};});
   const valid=points.every(q=>(!this.world.inView||this.world.inView(q))&&dist(p,q)>=7&&Math.abs(q.x)<area.width/2-3&&Math.abs(q.z)<area.depth/2-3&&Math.abs(this.world.height(p)-this.world.height(q))<.6&&!area.obstacles.some(o=>Math.abs(q.x-o.x)<o.width/2+1&&Math.abs(q.z-o.z)<o.depth/2+1)&&!area.buildings.some(o=>Math.abs(q.x-o.x)<o.width/2+1&&Math.abs(q.z-o.z)<o.depth/2+1)&&!area.exits.some(e=>dist(e,q)<8)&&!area.objects.some(o=>(o.actor||o.action==='checkpoint')&&dist(o,q)<6)&&!this.state.enemies.some(e=>e.hp>0&&dist(e,q)<1.5)&&!this.state.fireZones.some(f=>dist(f,q)<f.radius+1)&&this.visible(p,q)&&(!this.world.path||this.world.path(p,q).length>0));
   if(valid)return ordered.map((e,j)=>this.spawn({...e,...points[j]}));
  }
  return [];
 }
 private deaths(idleHunting:boolean){
  this.combatRewardIdle=idleHunting;
  const s=this.state;
  for(const e of s.enemies)if(e.hp<=0&&e.phase!=='dead'){e.phase='dead';e.hp=0;e.diedAt=s.time;
   if(e.trainingEnemy||isBountyTarget(e.id)){this.changed();this.emit('defeat',undefined,{id:e.id});continue;}
   if(e.respawnSeconds){
    e.respawnAt=s.time+e.respawnSeconds;
    if(this.lootRules.hunt(e)){
     const cycle=(e.respawnCount??0)+1;
     this.gems.recordHunt(`hunt:${s.area}:${e.id}:${cycle}`,e.level??1);this.pets.recordDefeat(e);this.lootRules.supplies(e);
     this.gainExperience(`hunt:${s.area}:${e.id}`,huntingKillExperience(e.level??1,s.progression.level,e.templateId?.includes('ALPHA')),true,idleHunting);
     if(!idleHunting)this.highlandErrands.hunt(s.area,e.id,cycle);
     const source=campaignPatrolExperience(s.area,e.id,cycle);if(source)this.gainExperience(source,0);
     this.mercenaries.hunt(e);this.journey.hunt();this.growingLoot.hunt();
    }
    this.changed();this.emit('defeat',undefined,{id:e.id});continue;
   }
   if(isChainwellGuard(e.id)){
    const victory=chainwellVictory(s,e);
    this.changed();
    if(!victory){this.emit('defeat',undefined,{id:e.id});continue;}
    this.rewardDefeat(victory,idleHunting,e.id);
   }else this.rewardDefeat(e,idleHunting);
  }
  for(const e of s.enemies)if(e.bossId&&e.hp<=0&&s.receipts[`kill:${s.area}:${e.id}`])this.journey.defeated(e);
  if(s.player.hp>0)this.campaign.tick();
  this.chapterTwo.observeCombat();this.petJourneys.observeCombat();this.treasure.observe();
  // Keep the last matching death in encounter order without copying the encounter.
  let latestDefeat:EnemyState|undefined;
  for(let i=s.enemies.length-1;i>=0;i--){
   const enemy=s.enemies[i];
   if(enemy.diedAt===s.time){latestDefeat=enemy;break;}
  }
  this.lootRules.encounter(latestDefeat);if(s.player.hp<=0&&s.status!=='dead'){s.status='dead';if(s.bounty?.phase==='pursuit')s.bounty.remaining=0;s.dialogue=null;s.action=null;this.changed();this.emit('death','返回最近检查点；已击败敌人与已消耗物品保留');}
  this.combatRewardIdle=false;
 }
 private rewardDefeat(e:EnemyState,idleHunting:boolean,fallenId=e.id){
   const s=this.state;
   const growingLife=this.bossLoot.defeat(e);
   if(e.bossId&&(e.respawnCount??0)>0&&growingLife)this.pets.recordDefeat(e);
   if(e.bossId&&(e.respawnCount??0)>0){if(growingLife){const chapter=e.lootChapter??chapterForArea(s.area);this.gems.reward(`boss:${s.area}:${e.id}:${e.respawnCount??0}`,chapter*10,chapter*2);this.lootRules.supplies(e);this.gainExperience(`growing-rematch:${e.bossId}`,3*huntingKillExperience(e.level??1,s.progression.level),true,idleHunting);}this.emit('defeat',undefined,{id:fallenId});return;}
   this.once(`kill:${s.area}:${e.id}`,()=>{this.lootRules.enemy(e);this.lootRules.supplies(e);const level=e.level??1,template=CAMPAIGN_ENEMY_TEMPLATES[e.bossId??e.templateId??''];if(!isExpeditionGuard(e.id)&&!campaignFighter(e)?.deferExperience)this.gainExperience(`enemy:${s.area}:${e.id}`,template?.firstClearExperience??(20+8*(level-1))*(e.bossId?(template?.mandatory?8:3):1));if(e.bossId)s.flags[`boss_defeated:${e.bossId}`]=true;this.emit('defeat',undefined,{id:fallenId});});
   this.pets.recordDefeat(e);
   if(growingLife){const chapter=e.lootChapter??chapterForArea(s.area);this.gems.reward(`boss:${s.area}:${e.id}:${e.respawnCount??0}`,chapter*10,chapter*2);}
  }
 private escortAction(def:InteractionDef):GameEvent[]{
  const s=this.state;
   if(def.id===EGG_DELIVERY&&!s.flags[EGG_ORDER]){this.emit('notice','回后半场酒吧找弥菈，确认要护送的包裹。');return this.drain();}
   const key='interaction:'+s.area+':'+def.id;
   if(!s.receipts[key]){
    const amount=def.id===EGG_ORDER?ESCORT_PAY.advance:def.id===EGG_DELIVERY?ESCORT_PAY.balance:0;
    if(def.id===EGG_DELIVERY)s.flags[NAILOS_KEY]=true;
    if(def.id==='egg-road-mine')s.flags.e02_open=true;
    s.receipts[key]=true;s.flags[def.id]=true;this.syncCampaignStages();
    if(amount)creditGold(s,amount);
    if(amount)this.emit('reward','金币 +'+amount,{id:def.id,value:amount});
    this.changed();
   }
   this.emit('inspect',def.description,{id:def.id});return this.drain();
 }
 interact(object:InteractionDef,difficulty:Difficulty=0):GameEvent[]{
  const s=this.state,p=s.player;if(s.status==='dead'||s.dialogue||s.dice.active)return [];
  if(!point(object)||!interactionInRange(this.world,p,object)){this.emit('notice','靠近并绕过阻挡后交互');return this.drain();}
  const def=this.areaDef?.objects.find(o=>o.id===object.id);if(this.areaDef?.objects.length&&(!def||def.action!==object.action))return [];
  const access=this.interactionAvailability(object);
  if(!access.available||access.completed&&object.action!=='treasure_chest'){this.emit(access.completed?'inspect':'notice',access.reason,{id:object.id});return this.drain();}
  if(!this.interactionVisible(object))return [];
  const a=object.action;
  if(def&&escortSteps.some(step=>step.id===def.id))return this.escortAction(def);
  if(a.startsWith('treasure_')){this.treasure.interact(def??object);return this.drain();}
  if(isHighlandErrand(a)){this.highlandErrands.interact(def??object);return this.drain();}
  if(isHighlandPatrol(a)){this.highlandErrands.patrol.interact(def??object);return this.drain();}
  if(a==='pet_journey'){this.petJourneys.interact(object.id);return this.drain();}
  if(['offer','merchant','checkpoint','cache'].includes(a)&&!this.safe()){this.emit('notice','附近仍有敌人或火焰');return this.drain();}
  if(a==='journey_board'){if(def?.id===BOARD)this.mercenaries.board();else this.emit('journey_open');}
  else if(a==='hunting_guide'){this.emit('hunting_open');}
  else if(a==='journey_task'){const task=this.journey.currentTask();if(!this.safe())this.emit('notice','先离开敌人的攻击范围');else if(this.journey.complete(object.eventId??''))this.campaign.task(object.eventId??'');else this.emit('notice',task?.goal==='hunt'?`本地游荡怪 ${this.journey.progress(task)} / ${task.kills}，达成后自动结算`:'先完成前一任务；本地固定守军与增援结束后自动结算');}
  else if(a==='growing_scene'){if(!this.safe()){this.emit('notice','先离开敌人的攻击范围再调查');return this.drain();}this.growingLoot.scene(object.eventId??'');}
  else if(a==='growing_rematch'){this.growingRematch(object.eventId??'',difficulty);}
  else if(a==='campaign_event'&&object.eventId){this.beginCampaignEvent(object.eventId);}
  else if(a==='skill_archive'){this.gainExperience(`archive:${s.area}:${object.id}`,s.area.startsWith('U2')?900:s.area.startsWith('H')?450:220);this.emit('inspect','永久技能档案已记录，按角色等级开放技能');}
  else if(a==='dice_check'&&object.check){this.beginCheck(object.check,object.id);}
  else if(a==='offer'){if(!this.mercenaries.mira())this.offer();}
  else if(a==='checkpoint'){this.setCheckpoint();this.rest();}
  else if(a==='cache')this.cache(object);
  else if(a==='resident'&&def){
   const find=this.areaDef?.objects.find(o=>o.action==='inspect'),seen=find&&s.receipts['interaction:'+s.area+':'+find.id];
   this.dialogue('resident:'+def.id,def.label,def.description,find?[[seen?'discuss':'ask',seen?'谈谈'+find.label:'还有什么值得留意？'],['leave','告辞']]:[['leave','告辞']],def.actor);
  }
  else if(a==='merchant'){
   const id=canonicalMerchant(object.merchant??object.actor??'');if(MERCHANTS[id]){if(id==='mira'&&!s.flags[EGG_ORDER]){this.emit('notice','弥菈的补给只向接约者开放');}else{if(!s.discoveredMerchants.includes(id))s.discoveredMerchants.push(id);this.merchant=id;this.merchantAnchor=def??object;this.emit('shop',MERCHANTS[id].name,{id});this.changed();}}
  }else if(a==='secret_pass'){s.flags[`evidence:${object.id}`]=true;s.receipts[`interaction:${s.area}:${object.id}`]=true;this.emit('inspect',object.description,{id:object.id});this.changed();}
  else if(a==='barrel'){this.emit('inspect','封存的军需桶，不参与战斗爆炸');}
  else {if(object.evidence)s.flags[object.evidence]=true;s.receipts[`interaction:${s.area}:${object.id}`]=true;this.emit('inspect',object.description,{id:object.id});this.changed();}
  if(['inspect','secret_pass'].includes(a)&&s.receipts[`interaction:${s.area}:${object.id}`]===true)this.gainExperience(`explore:${s.area}:${object.id}`,0);
  return this.drain();
 }
 private growingRematch(id:string,difficulty:Difficulty){
  if(chapterTwoBattleStopped(this.state,this.state.area)){this.emit('notice',encounterText('event.oathDone'));return;}
  const s=this.state,index=s.enemies.findIndex(e=>e.id===id),enemy=s.enemies[index];
  if(!enemy?.bossId||enemy.hp>0||chainwellTarget(s.enemies,id)!==enemy||peacefulBossRetired(s,enemy.id)||!s.flags[`boss_defeated:${enemy.bossId}`]&&!s.receipts[`kill:${s.area}:${enemy.id}`]){this.emit('notice',gearText('loot.rematchFirst'));return;}
  if(!this.safe()){this.emit('notice',gearText('loot.rematchSafe'));return;}
  if(!DIFFICULTIES.includes(difficulty)||difficulty>unlockedDifficulty(s,enemy.bossId))return;
  if(!this.bossLoot.beginRematch(enemy.bossId)){const seconds=this.bossLoot.view(enemy.bossId).remaining;this.emit('notice',gearText('loot.rematchWait',{time:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}));return;}
  const authored=this.areaDef?.enemies.find(e=>e.id===id);if(!authored)return;
  this.combatRules.resetTransient();this.enemyRules.reset();s.projectiles=[];s.fireZones=[];
  const lootChapter=mainStoryBoss(authored.bossId)?.chapter??releasedEquipmentChapter(s.progression.level);
  s.enemies[index]=this.spawn({...authored,level:this.bossLoot.rematchLevel(authored),lootChapter,...(difficulty?{bossDifficulty:difficulty}:{}),respawnCount:(enemy.respawnCount??0)+1});
  deployChainwellGuards(s,e=>this.spawn(e));
  this.changed();this.emit('notice',gearText(bossRewardKind(enemy)==='fixed'?'loot.mainRematchStarted':'loot.rematchStarted'));
 }
 private withdrawEncounterEnemies(ids:readonly string[]){
  const s=this.state,removed=new Set(ids);if(!removed.size)return;
  s.enemies=s.enemies.filter(enemy=>!removed.has(enemy.id));
  // Finish the player's released actions before their saved target disappears.
  // Untagged hostile shots cannot be attributed safely and are withdrawn too.
  s.action=null;s.combat.casts=[];s.projectiles=s.projectiles.filter(q=>q.owner==='enemy'&&!!q.enemyId&&!removed.has(q.enemyId));
  s.enemyHazards=s.enemyHazards.filter(hazard=>!removed.has(hazard.ownerId));
  for(const id of removed)delete s.combat.statuses[id];
  if(s.combat.engagement?.area===s.area){s.combat.engagement.enemyIds=s.combat.engagement.enemyIds.filter(id=>!removed.has(id));if(!s.combat.engagement.enemyIds.length)delete s.combat.engagement;}
  s.encounters[s.area]=clone(s.enemies);this.enemyRules.reset();this.hitResponse.reset();this.meleeChain.reset();this.changed();
 }
 private beginChapterTwoAction(d:CampaignEventDef){
  const action=d.chapterTwoAction&&chapterTwoAction(d.chapterTwoAction),source=this.areaDef?.objects.find(object=>object.action==='campaign_event'&&object.eventId===d.id);
  if(!action||!source||d.area!==this.state.area||dist(this.state.player,source)>1.35||!this.visible(this.state.player,source)||!this.safe())return;
  this.chapterTwoAnchor={area:this.state.area,eventId:d.id,objectId:source.id};this.cancelInput();
  this.dialogue('chapter2:'+action.id,d.label,d.description,[['confirm',encounterText('choice.confirm')],['later',encounterText('choice.later')]]);this.changed();
 }
 private beginCampaignEvent(id:string){const d=CAMPAIGN_EVENTS[id],s=this.state;if(!d||d.area!==s.area)return;const status=this.campaignEventAvailability(id);if(!status.available){this.emit(status.completed?'inspect':'notice',status.reason,{id});return;}
  if(d.chapterTwoAction){this.beginChapterTwoAction(d);return;}
  const itemOptions=(d.choiceItems??[]).filter(item=>!s.inventory[item]&&(!GROWING_EQUIPMENT[item]||!growingOwned(s,item)));if(d.choices?.length){this.dialogue(`campaign:${id}`,d.optional?d.label:'现场行动',d.descriptionFor?.(s.flags)??d.description,[...d.choices.map(c=>[c.id,c.label] as [string,string]),['cancel:campaign',worldText('talk.later')]]);}else if(itemOptions.length){this.dialogue(`campaign:${id}`,'武备自选',d.description,[...itemOptions.map(item=>[`equipment:${item}`,EQUIPMENT[item]?.name??item] as [string,string]),['cancel:campaign',worldText('talk.later')]]);}else this.finishCampaignEvent(d);
 }
 private finishCampaignEvent(d:CampaignEventDef,choice?:string){const s=this.state,key=`campaign:${d.id}`;if(s.receipts[key])return;const choiceDef=d.choices?.find(c=>c.id===choice),chosenItem=choice?.startsWith('equipment:')?choice.slice(10):null;if(d.choices?.length&&!choiceDef||chosenItem&&!d.choiceItems?.includes(chosenItem))return;
  const object=this.areaDef?.objects.find(object=>object.action==='campaign_event'&&object.eventId===d.id);
  if(!object||d.area!==s.area||dist(s.player,object)>1.35||!this.visible(s.player,object)||!this.campaignEventAvailability(d.id).available)return;
  if(choiceDef?.retry){this.emit('notice',choiceDef.text,{id:d.id,retry:true});return;}
  const shared=d.experienceEvent&&s.progression.xpReceipts[d.experienceEvent]!==undefined;for(const flag of [...d.sets??[],...choiceDef?.sets??[]])s.flags[flag]=true;
  if(d.peacefulResolution){const retired:EnemyState[]=[];for(const e of s.enemies)if(e.hp>0&&!e.respawnSeconds&&!isExpeditionGuard(e.id)){
   if(e.bossId){if(!peacefulBossTarget(d.id,s.area,e))continue;e.hp=0;e.phase='dead';e.combat=undefined;delete e.bossReturning;delete e.diedAt;s.receipts[peacefulBossReceipt(d.id,e.id)]=true;retired.push(e);continue;}
   e.hp=0;e.phase='dead';this.once(`kill:${s.area}:${e.id}`,()=>{const level=e.level??1,template=CAMPAIGN_ENEMY_TEMPLATES[e.templateId??''];if(!isExpeditionGuard(e.id)&&!campaignFighter(e)?.deferExperience)this.gainExperience(`enemy:${s.area}:${e.id}`,template?.firstClearExperience??(20+8*(level-1)));this.lootRules.enemy(e);});
  }if(retired.length){this.withdrawEncounterEnemies(retired.map(e=>e.id));s.enemies.push(...retired);}}s.encounters[s.area]=clone(s.enemies);this.lootRules.encounter();
  if(!shared){if(!campaignExperienceQuote(d.experienceEvent??key,d.experience??0).registered){if(d.gold)this.gold(key,d.gold);s.player.iron=Math.min(9999,s.player.iron+(d.iron??0));s.player.runes=Math.min(9999,s.player.runes+(d.runes??0));s.player.cores=Math.min(9999,s.player.cores+(d.cores??0));}for(const item of d.items??[])this.grant(item,1,key);if(chosenItem)this.grant(chosenItem,1,key);else if(d.choiceItems?.length&&!d.choiceItems.some(item=>!s.inventory[item])){s.player.iron=Math.min(9999,s.player.iron+2);creditGold(s,12);}if(d.experienceEvent)this.awardExperience(d.experienceEvent);}
  s.receipts[key]=true;if(!shared)this.gainExperience(key,d.experience??0);if(choice)s.receipts[`campaign:choice:${d.id}`]=choice;if(!isExpeditionEvent(d.id))this.cultivation.reward(key,chapterForArea(d.area));s.dialogue=null;this.syncEarlyEnemies();this.syncCampaignStages();if(d.id.startsWith('investigate-'))this.growingLoot.opportunity();this.campaign.task(d.id);this.changed();this.emit('quest',choiceDef?.text??d.completionText??campaignText('event.complete',{label:d.label}),{id:d.id});
  this.treasure.onCampaignEvent(d.id);
 }
 private cache(o:InteractionDef){
  const s=this.state,source=this.cacheSource(o);
  const opened=this.once(source,()=>{const item=o.item??'iron',id=canonicalItem(item),n=Math.floor(clamp(o.amount??1,1,9999));if(item==='gold')this.gold(o.id.includes('sign')?'design_container_coin_ch01_sign':`coin:${o.id}`,n);else if(item==='iron'){s.player.iron=Math.min(9999,s.player.iron+n);this.emit('reward',`废铁 +${n}`,{id:o.id,value:n});}else if((isRegularEquipmentLoot(id)||RETIRED_SPELL_TO_SKILL[id])&&!['W02','T03','J03','A13','A10'].includes(id)){this.grant(item,n,source);}});
  if(opened){s.receipts[`interaction:${s.area}:${o.id}`]=true;this.gainExperience(`explore:${s.area}:${o.id}`,0);}
  for(const [key,left]of Object.entries(s.pending)){if(!key.startsWith(`${source}|`))continue;delete s.pending[key];this.grant(key.split('|')[1],left,source);}
  if(this.equipped('A12'))for(const object of this.areaDef?.objects??[])if(object.id!==o.id&&dist(s.player,object)<=4&&this.visible(s.player,object))this.emit('clue_reveal',object.label,{id:object.id,at:{x:object.x,z:object.z},duration:3});
 }
 private dialogue(id:string,speaker:string,text:string,options:[string,string][],speakerActor?:string){
  this.state.dialogue={id,speaker,text,...(speakerActor?{speakerActor}:{}),options:options.map(([id,label])=>({id,label}))};this.previous={x:0,z:0};this.state.action=null;this.emit('dialogue',text,{id});}
 private offer(){
  const accepted=this.state.flags[EGG_ORDER];
  this.dialogue('escort','弥菈',this.state.flags[EGG_DELIVERY]?'多谢你陪我走这一程。':accepted?'再耽搁，天黑前就赶不到驯兽营了。':'五枚订金，到了驯兽营再给十五枚。愿意走这一趟吗？',
   accepted?[['shop','看看补给'],['leave','告辞']]:[['accept','接下委托'],['leave','再想想']]);
 }
 choose(id:string):GameEvent[]{
  const s=this.state,d=s.dialogue;if(!d||s.dice.active||!d.options.some(o=>o.id===id)&&!this.mercenaries.permits(id))return [];
  if(d.id.startsWith('resident:')){
   s.dialogue=null;
   const actor=this.areaDef?.objects.find(o=>o.action==='resident'&&o.id===d.id.slice(9));
   const find=this.areaDef?.objects.find(o=>o.action==='inspect');
   if(actor&&find&&id!=='leave'&&dist(s.player,actor)<=1.35&&this.visible(s.player,actor)){
    const side=find.x<-1?'左手边':find.x>1?'右手边':'正中';
    const reply=visitFor(s.area)?.resident?.reply;
    const seen=s.receipts['interaction:'+s.area+':'+find.id]===true;
    const text=seen&&reply?reply:'进门往'+side+'看，留意那里的'+find.label+'。';
    this.dialogue(d.id,actor.label,text,[['leave','告辞']],actor.actor);
   }
   return this.drain();
  }
  if(d.id.startsWith('treasure:')){this.treasure.choose(d.id,id);this.syncCampaignStages();return this.drain();}
  if(d.id.startsWith('mercenary:')){this.mercenaries.choose(id);return this.drain();}
  if(d.id===HIGHLAND_ERRAND_DIALOGUE){this.highlandErrands.choose(id);return this.drain();}
  if(isHighlandPatrolDialogue(d.id)){this.highlandErrands.patrol.choose(id);return this.drain();}
  if(d.id.startsWith('chapter2:')){
   const action=d.id.slice(9),anchor=this.chapterTwoAnchor,event=anchor&&CAMPAIGN_EVENTS[anchor.eventId],source=anchor&&this.areaDef?.objects.find(object=>object.id===anchor.objectId&&object.eventId===anchor.eventId&&object.action==='campaign_event');
   s.dialogue=null;this.chapterTwoAnchor=undefined;this.changed();if(id==='later')return this.drain();
   if(id!=='confirm'||!anchor||anchor.area!==s.area||event?.chapterTwoAction!==action||!source||s.status==='dead'||dist(s.player,source)>1.35||!this.visible(s.player,source)||!this.safe()){this.emit('notice',encounterText('reason.unavailable'));return this.drain();}
   const status=this.campaignEventAvailability(event.id);if(!status.available){this.emit('notice',status.reason);return this.drain();}this.chapterTwo.perform(action);return this.drain();
  }
  if(d.id.startsWith('campaign:')){if(id==='cancel:campaign'){s.dialogue=null;this.changed();return this.drain();}const event=CAMPAIGN_EVENTS[d.id.slice(9)];if(event)this.finishCampaignEvent(event,id);return this.drain();}
  if(d.id==='escort'&&id==='accept'){
   const order=this.areaDef?.objects.find(o=>o.id===EGG_ORDER);
   const mira=this.areaDef?.objects.find(o=>o.id==='t1-mira');
   if(order&&mira&&interactionInRange(this.world,s.player,mira)){
    s.dialogue=null;
    return this.escortAction(order);
   }
  }
  if(d.id==='escort'&&id==='shop'&&s.flags[EGG_ORDER]){const anchor=this.areaDef?.objects.find(o=>o.action==='offer'&&o.merchant==='mira');if(anchor&&dist(s.player,anchor)<=1.35&&this.visible(s.player,anchor)&&this.safe()){this.merchant='mira';this.merchantAnchor=anchor;if(!s.discoveredMerchants.includes('mira'))s.discoveredMerchants.push('mira');s.dialogue=null;this.emit('shop',MERCHANTS.mira.name,{id:'mira'});this.changed();return this.drain();}}
  s.dialogue=null;this.previous={x:0,z:0};this.changed();return this.drain();
 }
 private chapterGate(target:string):string|null {
  const chapter=chapterForArea(target);
  if(!chapter)return '后续章节尚未开放，敬请期待';
  if(chapter===2&&!campaignChapterReady(this.state,2)){
   if(this.state.receipts[campaignStageKey(EGG_DELIVERY)]===true&&!this.state.progression.secondChapter)return worldText('gate.highlandLevel');
   return '先护送弥菈到关外驯兽营并交差';
  }
  if(chapter===3&&!campaignChapterReady(this.state,3))return '需要达到 20 级，击败赫拉格并在断岳山驿交接外闸钥匙';
  if(target==='B10'&&!this.state.receipts[campaignStageKey('c3-crane')])return '先在潮闸船坞放下接近桥';
  return null;
 }
 exitRequirement(exit:ExitDef):string|null {
  const gate=this.chapterGate(exit.to);if(gate)return gate;
  if(exit.requires&&!this.state.flags[exit.requires]&&!(exit.requires.startsWith('egg-road-')&&legacyEscortComplete(this.state))){
   if(exit.requires===HRAG_HUNT_OPEN)return '在桥后武备台整备，与伊妲和布伦商定救援分工';
   if(exit.requires==='early:c2-command-source')return '先在石梁前哨核对号令与旧档';
   if(exit.requires==='m4_bridge_open')return '先到断岳前堡放下矿桥';
   if(exit.requires===EGG_ORDER)return worldText('interaction.innExit');
   if(exit.requires==='e03_open')return '从鸣岩洞厅一侧打开石门';
   if(exit.requires==='e02_open')return '在断链矿廊松开锁链，或从断镐石场放下矿梯';
   if(exit.requires==='e01_open')return '从断轮磨坊一侧拉开插销';
   return this.questObjective();
  }
  if(exit.requiredLevel!==undefined&&this.state.progression.level<exit.requiredLevel)return '需要达到 '+exit.requiredLevel+' 级才能通过';
  return null;
 }
 objective():string {return this.questObjective();}
 explorationGuide():string {return this.questObjective();}
 questObjective():string {
  const step=!this.state.receipts[campaignStageKey(EGG_DELIVERY)]&&pendingEscortStep(this.state);
  if(step&&(!step.guard||this.state.flags['boss_defeated:'+step.guard.id]))return step.label;
  return nextCampaignStage(this.state)?.name??'当前主线已完成';
 }

 private fastTravelOrigin:{state:GameState;area:AreaDef}|undefined;
 fastTravelAvailability(area:AreaDef,bossKey?:string):{available:boolean;reason:string} {
  const s=this.state,boss=bossKey?new BossDirectory({[area.id]:area}).find(this,bossKey):undefined;
  // Boss directory travel checks the defeated target separately from map unlocks.
  const waypoint=authoredWaypoint(area),point=bossKey?waypoint?.point??area.spawn:waypoint?.point;
  const blocked=(reason:string)=>({available:false,reason});
  const gate=this.chapterGate(area.id);if(gate)return blocked(gate);
  if(!point||(bossKey?!boss||!s.flags[`visited:${area.id}`]:!waypointUnlocked(s.flags,area)))return blocked(mapText('map.notUnlocked'));
  if(this.fastTravelOrigin)return blocked(mapText('map.busy'));
  if(s.status==='dead'||s.player.hp<=0)return blocked(mapText('map.dead'));
  if(s.dialogue||s.dice.active||s.action)return blocked(mapText('map.submitting'));
  if(s.projectiles.some(q=>q.remaining>0&&dist(q,s.player)<18))return blocked(mapText('map.projectiles'));
  if(!this.safe()||this.inCombat())return blocked(mapText('map.combat'));
  const level=locationEntryLevel(area.id);if(this.progressionView().level<level)return blocked(mapText('map.level',{level}));
  const encounter=s.area===area.id?s.enemies:s.encounters[area.id]??area.enemies;
  if(encounter.some(e=>(!('hp'in e)||e.hp!>0)&&(!e.trainingDummy||e.trainingAttacks)&&dist(e,point)<14))return blocked(mapText('map.unsafeArrival'));
  if(s.area===area.id&&dist(s.player,point)<2)return blocked(mapText('map.here'));
  return {available:true,reason:mapText('map.direct')};
 }
 /** Transaction stays in memory until the scene has actually loaded. No healing, rewards or exit effects. */
 fastTravel(area:AreaDef,bossKey?:string):boolean {
  if(!this.areaDef||!this.fastTravelAvailability(area,bossKey).available)return false;
  const s=this.state,point=authoredWaypoint(area)?.point??area.spawn;
  this.fastTravelOrigin={state:this.snapshot(),area:this.areaDef};
  s.encounters[s.area]=clone(s.enemies);this.enemyRules.reset();this.hitResponse.reset();this.meleeChain.reset();this.combatRules.resetTransient();
  s.area=area.id;s.player.x=point.x;s.player.z=point.z;s.enemies=clone(s.encounters[area.id]??[]);
  s.projectiles=[];s.fireZones=[];s.action=null;s.dialogue=null;this.areaDef=null;this.previous={x:0,z:0};this.navigation.clear();this.changed();return true;
 }
 completeFastTravel(success:boolean):void {
  const origin=this.fastTravelOrigin;this.fastTravelOrigin=undefined;if(!origin||success)return;
  this.enemyRules.reset();this.state=origin.state;this.areaDef=origin.area;this.hitResponse.reset();this.meleeChain.reset();this.navigation.clear();this.previous={x:0,z:0};this.dirty=true;
 }
 exitThreat(): 'enemy'|'projectile'|undefined {
  const {player,enemies,projectiles}=this.state;
  if(enemies.some(e=>e.hp>0&&dist(e,player)<3))return 'enemy';
  if(projectiles.some(q=>q.owner==='enemy'&&dist(q,player)<3))return 'projectile';
 }
 travel(exit:ExitDef):GameEvent[]{
  const s=this.state,def=this.areaDef?.exits.find(e=>e.id===exit.id&&e.to===exit.to);if(!def||s.status==='dead'||s.dialogue||s.dice.active)return [];
  const gate=def.doorway,n=gate?.direction,t=gate?.threshold;
  const atThreshold=!!gate&&!!n&&!!t&&withinDoorOpening(gate,s.player)
   &&Math.abs((s.player.x-t.x)*n.x+(s.player.z-t.z)*n.z)<(gate.width?TOWN_THRESHOLD_DEPTH:.35);
  if(atThreshold?!this.visible(s.player,t!):dist(s.player,def)>1.35||!this.visible(s.player,def)){this.emit('notice','走到出口再离开');return this.drain();}
  const requirement=this.exitRequirement(def);if(requirement){this.emit('notice',requirement);return this.drain();}
  if(this.exitThreat()){this.emit('notice','先离开敌人的攻击范围');return this.drain();}
  this.enemyRules.reset();
  if(def.unlock)s.flags[def.unlock]=true;s.encounters[s.area]=clone(s.enemies);this.combatRules.resetTransient();s.area=def.to;s.player.x=def.entry.x;s.player.z=def.entry.z;s.enemies=clone(s.encounters[def.to]??[]);s.projectiles=[];s.fireZones=[];s.action=null;this.areaDef=null;this.previous={x:0,z:0};this.merchant=null;this.merchantAnchor=null;this.changed();this.emit('travel',def.label,{id:def.id,to:def.to,entry:def.entry});return this.drain();
 }
 buy(merchant:string,item:string):boolean{
  const m=canonicalMerchant(merchant),id=canonicalItem(item),def=MERCHANTS[m],s=this.state;
  const product=shopProduct(m,id);if(!def||!product||!this.merchantAvailability(m).available||s.progression.level<product.level||shopChapter(s)<product.chapter)return false;
  const count=s.merchantStock[m][id]??0,price=def.prices[id];if(count<=0||price===undefined||s.player.gold<price)return false;
  if((s.inventory[id]??0)>0||equipmentDropBlocked(s,id))return false;
  const request=this.id('trade');s.player.gold-=price;s.merchantStock[m][id]--;this.grant(id,1,`trade:${m}`);s.receipts[request]=`${m}:${id}:${price}`;this.changed();return true;
 }
 useConsumable(kind:'health'|'resource'|ResourceKind):boolean{
  const s=this.state,p=s.player,profile=resourceProfile(s);if(!['health','resource','stamina','focus','mana'].includes(kind))return false;
  if(kind!=='health'&&kind!=='resource'&&kind!==profile.kind){this.emit('notice',`当前职业需要${profile.potion}`);return false;}
  if(s.status==='dead'||p.hp<=0||s.action||s.dialogue||s.dice.active){this.emit('notice','当前动作结束后再使用药剂');return false;}
  if((s.cooldowns.consumable??0)>1e-6){this.emit('notice','药剂尚在冷却中');return false;}
  const health=kind==='health',stock=health?'healthPotions':profile.stock,value=health?'hp':'focus',max=health?p.maxHp:p.maxFocus;
  if(p[stock]<=0){this.emit('notice','药剂已用尽，返回安全检查点补充');return false;}
  if(p[value]>=max){this.emit('notice',`${health?'生命':profile.name}已满，无需使用药水`);return false;}
  const restored=health?restorePlayerHealth(s,Math.max(COMBAT_BALANCE.potionMinimumHealth,max*COMBAT_BALANCE.potionHealthFraction)):Math.min(max*RESOURCE_RULES.potionFraction,max-p[value]);if(!health)p[value]+=restored;p[stock]--;s.cooldowns.consumable=RESOURCE_RULES.potionCooldown;
  s.receipts[this.id('consumable')]=health?'health':profile.kind;this.changed();this.emit('consumable',`${health?'生命':profile.name} +${Math.ceil(restored)}`,{health,value:restored});return true;
 }
 rest():boolean{if(this.state.status==='dead'||!!this.state.dice.active||!this.safe()||!this.checkpointNear())return false;const p=this.state.player;p.hp=p.maxHp;p.focus=p.maxFocus;for(const def of Object.values(SUPPLIES))p[def.stock]=Math.max(p[def.stock],CHECKPOINT_SUPPLIES[def.stock]);this.state.cooldowns.consumable=0;this.setCheckpoint();this.changed();this.emit('rest','检查点休整：生命与职业资源恢复；生命药补至3瓶、各职业药补至2瓶，已收集的更多药剂保留');return true;}
 retry():GameEvent[]{const s=this.state;if(s.status!=='dead')return [];this.meleeChain.reset();this.hitResponse.reset();s.encounters[s.area]=s.enemies.map(e=>e.hp<=0?clone(e):this.spawn({...e,hp:e.maxHp}));this.combatRules.resetTransient();delete s.combat.engagement;this.enemyRules.reset();s.status='playing';s.area=s.checkpoint.area;s.player.x=s.checkpoint.x;s.player.z=s.checkpoint.z;s.player.hp=s.player.maxHp;s.player.focus=s.player.maxFocus;for(const def of Object.values(SUPPLIES))s.player[def.stock]=Math.max(s.player[def.stock],CHECKPOINT_SUPPLIES[def.stock]);s.cooldowns.consumable=0;s.player.hurtTime=0;s.player.shield=0;s.action=null;s.dialogue=null;s.projectiles=[];s.fireZones=[];s.enemies=clone(s.encounters[s.area]??[]);this.areaDef=null;this.previous={x:0,z:0};this.changed();this.emit('retry','已返回检查点；固定守军进度保留，野外怪群按狩猎周期补充',{to:s.area,entry:{x:s.player.x,z:s.player.z}});return this.drain();}
 /** Serialize once at the save boundary; callers receive detached data via snapshot. */
 prepareSnapshot():Readonly<GameState>{
  this.state.encounters[this.state.area]=this.state.enemies;
  activateCombatLoadout(this.state.combat,this.state.progression);
  return this.state;
 }
 serializeSnapshot():string{return JSON.stringify(this.prepareSnapshot());}
 snapshot():GameState{return JSON.parse(this.serializeSnapshot());}
 static restore(snapshot:unknown,world:WorldQuery,calendarNow:()=>number=Date.now):GameSession {
  const verified=validatedJourney(snapshot);
  const game=new GameSession(verified.seed-1,world,calendarNow);
  const s=game.state=clone(verified);
  if(!s.receipts[BORDER_RULE]){
   s.receipts[BORDER_RULE]=true;
   // In-memory checkpoints can still contain the full pre-duel roster.
   if(s.encounters.S10)s.encounters.S10=s.encounters.S10.filter(e=>!retiredGateHunter(e.id));
   if(s.area==='S10')s.enemies=s.enemies.filter(e=>!retiredGateHunter(e.id));
   if(!legacyEscortComplete(s)){
    // Old stages had no XP. Replay settlement from proven interactions in
    // order, keeping the advance, opened passages and all inventory intact.
    for(const step of escortSteps)delete s.receipts[campaignStageKey(step.id)];
    game.syncCampaignStages();
   }
   game.changed();
  }
  if(recordPetChapterEntry(s))game.changed();
  // Resume current-format durable state; in-flight input and effects never resume.
  s.dialogue=null;s.action=null;s.projectiles=[];s.fireZones=[];s.combat.casts=[];
  game.combatRules.clearSkillCooldowns();game.petCombat.clearTransient();s.player.hurtTime=0;
  const {maxHp,maxFocus}=s.player;
  activateCombatLoadout(s.combat,s.progression);game.recalculate();
  game.dirty=game.dirty||s.player.maxHp!==maxHp||s.player.maxFocus!==maxFocus;return game;
 }
}

// Only the free ranks whose old thresholds were 5/4/6 can be missing.
function refreshBorderSkills(value:unknown):unknown {
 const s=value as GameState,p=s?.progression;
 if(!s?.receipts||s.receipts[BORDER_RULE]||!record(p?.learned)||!s.combat?.family||!Number.isInteger(p.level)||p.level<2||p.level>5)return value;
 const learned={...p.learned};
 for(const kit of Object.values(COMBAT_LOADOUTS)){
  for(const [slot,level,old] of [[1,2,5],[2,3,4],[3,5,6]]){
   const id=kit.activeSlots[slot];
   if(id&&p.level>=level&&p.level<old&&learned[id]===0)learned[id]=1;
  }
 }
 const kit=COMBAT_LOADOUTS[s.combat.family];
 if(!kit||!Array.isArray(s.combat.activeSlots))return value;
 const activeSlots=[...s.combat.activeSlots] as CombatState['activeSlots'];
 for(const [slot,id] of kit.activeSlots.entries())if(id&&learned[id]===1&&p.learned[id]===0&&activeSlots[slot]===null)activeSlots[slot]=id;
 const combat={...s.combat,activeSlots};
 return {...s,progression:{...p,learned},combat};
}

/** Reject malformed/unknown snapshots before any state is installed or written. */
export function validateSnapshot(value:unknown):asserts value is GameState {validatedJourney(value);}
function validatedJourney(value:unknown):GameState {
 const fail=()=>{throw new Error('无效或不支持的旅程存档');};
 // Avoid allocating entry pairs and callbacks for every object in a whole save.
 const jsonSafe=(v:unknown,depth=0):boolean=>{
  if(depth>=20)return false;
  if(v===null||typeof v==='boolean')return true;
  if(typeof v==='string')return v.length<10000;
  if(typeof v==='number')return Number.isFinite(v);
  if(Array.isArray(v)){if(v.length>20000)return false;for(let i=0;i<v.length;i++)if(i in v&&!jsonSafe(v[i],depth+1))return false;return true;}
  if(!record(v))return false;
  const keys=Object.keys(v);if(keys.length>20000)return false;
  for(let i=0;i<keys.length;i++){const k=keys[i];if(k.length>=300||k==='__proto__'||k==='constructor'||k==='prototype'||!jsonSafe(v[k],depth+1))return false;}
  return true;
 };
 if(!jsonSafe(value))return fail();
 value=refreshBorderSkills(value);
 validateCurrentSnapshot(value);
 if(!playableArea(value.area)||CAMPAIGN_RULE_RECEIPTS.some(key=>value.receipts[key]!==true))return fail();
 if(!QUICK_TEST&&Object.keys(value.receipts).some(id=>id.startsWith('quick:')))return fail();
 if(value.progression.totalXp>PLAYER_MAX_XP)throw new Error('存档等级超出当前版本上限');
 return value;
}
