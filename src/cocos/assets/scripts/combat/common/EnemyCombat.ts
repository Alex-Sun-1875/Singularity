import {GUARD_CONTACT_SECONDS,GUARD_BRACE_SECONDS} from '../../data/combat/CombatParameters';
export {GUARD_CONTACT_SECONDS,GUARD_BRACE_SECONDS};
import type {Point} from '../../core/Contracts';
import type {EnemyState,GameState,ProjectileState} from '../../core/GameSession';
import {ENEMY_COMBAT_PROFILES,type BossCooldownGroup,type BossPhase,type BossWeaponHand,type EnemyCombatProfile,type EnemyAttackDef,type EnemyAttackStep,type EnemyGeometry,type EnemyDamageElement,type EnemyStatusDef,type EnemyAttackableAnchor,type EnemySelfMove} from '../../data/combat/EnemyCombat';
import {BOSS_CLOSE_TIMING,BOSS_PHASE_THRESHOLDS,BOSS_PRESSURE_DISTANCE,BOSS_PURSUIT_SPEED_BONUS,BOSS_SINGLE_BEAT_RECOVERY} from '../../data/combat/BossEncounterRules';
import {campaignFighter,combatGroup} from '../../data/campaign/CampaignBattles';
import {MAIN_STORY_BOSS_START_INTERVALS,MAIN_STORY_BOSS_TIMING} from '../../data/chapters/MainStoryBosses';

export interface EnemyResolvedGeometry extends Point {kind:EnemyGeometry['kind'];angle:number;radius:number;innerRadius:number;angleDegrees:number;gapAngle:number;gapDirection:number;width:number;startWidth?:number;length:number;origin:EnemyGeometry['origin']}
export interface EnemyMoveState {
 moveId:string;castId:string;stepIndex:number;stepElapsed:number;origin:Point;target:Point;locked:boolean;geometry:EnemyResolvedGeometry[];
 hitSteps:number[];cooldowns:Record<string,number>;halfTriggered:boolean;queuedMoveId?:string;telegraphGeometry?:EnemyResolvedGeometry[];guardOpenUntil?:number;
 hasteUntil?:number;hasteSeconds?:number;minWindup?:number;rallyUntil?:number;
 lastMoveId?:string;finalTriggered?:true;windupHp?:number;
 bossGroupCooldowns?:Partial<Record<BossCooldownGroup,number>>;
 bossReleasedGroups?:Exclude<BossCooldownGroup,'signature'>[];
 consecutiveMoves?:number;
 bossCastPhase?:BossPhase;
 bossPendingPhase?:1|2;
 bossLastStartAt?:number;
 /** Next independent cast, on the same combat clock at every distance. */
 bossNextStartAt?:number;
 bossOpeningOnly?:true;
 bossSignatureNeedsFiller?:true;
 bossRage?:{until:number;maximumAt:number};
}
// Presentation only. A blocked windup or cancelled charge never counts as
// a completed step, and a restored encounter must not replay the old swing.
const completedBossSteps=new WeakMap<EnemyMoveState,{moveId:string;stepIndex:number}>();
const guardContacts=new WeakMap<EnemyMoveState,number>();
export const enemyCompletedBossStep=(combat:EnemyMoveState)=>completedBossSteps.get(combat);
export interface EnemyHazardState extends Point {
 id:string;ownerId:string;profileId:string;moveId:string;castId:string;stepIndex:number;geometry:EnemyResolvedGeometry[];
 remaining:number;tick:number;interval:number;ticks:number;maxTicks:number;damage:number;element:EnemyDamageElement;status?:EnemyStatusDef;
 hitOnce:boolean;hit:boolean;hp:number;maxHp:number;radius:number;anchorKind?:EnemyAttackableAnchor['kind'];interruptOwner:boolean;expiresWithStep:boolean;
}
export interface EnemyWaveState {
 readonly ownerId:string;readonly moveId:string;readonly castId:string;readonly stepIndex:number;readonly stepId:string;
 readonly startedAt:number;readonly duration:number;elapsed:number;
 readonly geometry:EnemyResolvedGeometry;front:EnemyResolvedGeometry;hit:boolean;
}
type ActiveEnemyWave=EnemyWaveState&{step:EnemyAttackStep;nearRadius:number};
export interface EnemyProjectileMetadata {enemyId?:string;enemyMoveId?:string;enemyCastId?:string;enemyStepIndex?:number;enemyElement?:EnemyDamageElement;enemyStatus?:EnemyStatusDef;enemyRadius?:number;enemyWeaponHand?:BossWeaponHand}
interface EnemyCombatHost {
 state():GameState;id(prefix:string):string;visible(a:Point,b:Point):boolean;move(p:Point,d:Point,r?:number):void;path(a:Point,b:Point):Point[];
 emit(type:string,text?:string,extra?:Record<string,unknown>):void;
 hurt(damage:number,source:string,heavy:boolean,element:EnemyDamageElement,ground:boolean,hitId?:string,previousStepHitId?:string):boolean;
 changed():void;
 speed?(enemy:EnemyState):number;
 playerRunSpeed?():number;
}
const point=(p:Point):Point=>({x:p.x,z:p.z});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const aim=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z);
const direction=(angle:number,length:number):Point=>({x:Math.sin(angle)*length,z:Math.cos(angle)*length});
const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smoothTravel=(elapsed:number,duration:number)=>{const t=clamp(elapsed/duration,0,1);return t*t*(3-2*t);};
export function enemyChargeDistance(move:EnemySelfMove,c:EnemyMoveState,heading:number){
 if(move.stopShortOfTarget===undefined)return move.distance;
 const forward=(c.target.x-c.origin.x)*Math.sin(heading)+(c.target.z-c.origin.z)*Math.cos(heading);
 return clamp(forward-move.stopShortOfTarget,0,move.distance);
}
const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
export {enemyDamageMultiplier} from '../../data/combat/EnemyBalance';
import {enemyDamageMultiplier} from '../../data/combat/EnemyBalance';
const scale=(e:EnemyState,base:number)=>base*enemyDamageMultiplier(e);
function impactDamage(damage:number,e:EnemyState|undefined,moveId:string|undefined,stepIndex=-1){
 const move=e?.bossId&&moveId?enemyProfile(e)?.attacks[moveId]:undefined;
 return damage*(move?.bossImpactMultiplier??1)*(move?.steps[stepIndex]?.bossImpactMultiplier??1);
}
/** Named bosses can override the underlying enemy template. */
import {epicHrag,CHALLENGE_PURSUIT} from '../../data/combat/BossChallenge';
export const enemyProfile=(e:Pick<EnemyState,'templateId'|'bossId'|'contentId'|'bossDifficulty'>)=>{
 const p=e.bossId&&ENEMY_COMBAT_PROFILES[e.bossId]||ENEMY_COMBAT_PROFILES[e.templateId??e.contentId??''];
 return p&&e.bossDifficulty===2?epicHrag(p):p;
};
type BossWeaponGrip='both'|'left'|'right'|'empty';
export function enemyWeaponGrip(e:EnemyState,projectiles:readonly ProjectileState[]):BossWeaponGrip{
 const available=(hand:BossWeaponHand)=>
  !projectiles.some(q=>q.enemyId===e.id&&q.enemyWeaponHand===hand&&q.remaining>0&&q.age<10);
 const left=available('left'),right=available('right');
 return left&&right?'both':left?'left':right?'right':'empty';
}
function weaponRequirement(held:BossWeaponGrip,required:EnemyAttackStep['bossRequiredWeapons']){
 return !required||held==='both'||(required==='either'?held!=='empty':held===required);
}
function rageDefinition(p:EnemyCombatProfile|undefined){
 const opener=p?.bossEncounter?.finalPhase?.opener;
 return opener?p?.attacks[opener]?.steps[0]?.bossRage:undefined;
}
export function enemyRagePoiseScale(e:EnemyState,time:number){
 return (e.combat?.bossRage?.until??0)>time?rageDefinition(enemyProfile(e))?.poiseScale??1:1;
}
function extendBossRage(e:EnemyState,time:number){
 const rage=e.combat?.bossRage;
 if(rage&&rage.until>time)rage.until=Math.min(rage.maximumAt,rage.until+(rageDefinition(enemyProfile(e))?.hitExtension??0));
}
export const enemyHurtRadius=(e:Point&Partial<Pick<EnemyState,'templateId'|'bossId'|'contentId'>>)=>enemyProfile(e)?.hurtRadius??.3;
export interface BossArena {id:string;center:Point;radius:number}
export function bossArena(e:EnemyState):BossArena|undefined {
 const encounter=enemyProfile(e)?.bossEncounter;
 if(!encounter||!e.bossHome)return;
 // The encounter boundary stays fixed even when a member dies. Each survivor
 // still returns to its own bossHome when the player leaves.
 const {sharedArena,arenaRadius}=encounter;
 return {id:sharedArena?.id??e.id,center:sharedArena?.center??e.bossHome,radius:arenaRadius};
}
export function bossDisengaged(e:EnemyState,player:Point){
 if(e.bossReturning)return true;
 const arena=bossArena(e);
 return !!arena&&(distance(arena.center,player)>arena.radius||distance(arena.center,e)>arena.radius);
}
export function enemyCanInterrupt(e:EnemyState){const p=enemyProfile(e);return !p||p.route==='legacy'||!['windup','active'].includes(e.phase)||!e.combat?.moveId||p.attacks[e.combat.moveId]?.interruptible===true;}
export function enemyGuardMultiplier(e:EnemyState,attackAngle:number,time:number){
 const p=enemyProfile(e);if(!p||p.route==='legacy')return undefined;
 const defense=p.defense,c=e.combat;
 if(!defense||e.phase==='stagger'||e.phase==='recovery'||e.phase==='windup'&&c?.windupHp!==undefined||(c?.guardOpenUntil??0)>time)return 1;
 return Math.abs(delta(attackAngle+Math.PI,e.angle))<defense.guardArcDegrees*Math.PI/360?defense.frontalDamageMultiplier:1;
}
export function enemyStepGuard(e:EnemyState,attackAngle:number){
 const c=e.combat;
 if(!c||e.hp<=0||e.bossReturning||guardContacts.has(c)||e.phase!=='active'&&!(e.phase==='windup'&&c.locked))return;
 const step=enemyProfile(e)?.attacks[c.moveId]?.steps[c.stepIndex];
 if(step?.guard&&Math.abs(delta(attackAngle+Math.PI,e.targetAngle))<step.guard.arcDegrees*Math.PI/360)return step;
}

/** Consume one frontal direct hit while the current step is guarding. */
export function consumeEnemyStepGuard(e:EnemyState,attackAngle:number,time:number){
 const c=e.combat,guard=e.phase==='active'?enemyStepGuard(e,attackAngle)?.guard:undefined;
 if(!c||!guard)return;
 guardContacts.set(c,time);
 return guard.damageMultiplier;
}

export function enemyGuardContactAge(e:EnemyState,time:number){
 const c=e.combat;
 if(!c||e.hp<=0||e.bossReturning)return;
 const at=guardContacts.get(c);
 if(at!==undefined&&(e.phase==='active'||e.phase==='recovery'&&enemyCompletedBossStep(c)))return Math.max(0,time-at);
}

export function enemyLaneWidthAt(g:EnemyResolvedGeometry,forward:number){
 return g.startWidth===undefined||g.length<=0?g.width:g.startWidth+(g.width-g.startWidth)*clamp(forward/g.length,0,1);
}
export function enemyContains(g:EnemyResolvedGeometry,p:Point,radius=.32){const x=p.x-g.x,z=p.z-g.z,d=Math.hypot(x,z),forward=x*Math.sin(g.angle)+z*Math.cos(g.angle),side=x*Math.cos(g.angle)-z*Math.sin(g.angle);
 switch(g.kind){case 'none':return false;case 'circle':return d<=g.radius+radius;case 'ring':return d>=Math.max(0,g.innerRadius-radius)&&d<=g.radius+radius&&(!g.gapAngle||Math.abs(delta(aim(g,p),g.angle+g.gapDirection*Math.PI/180))>g.gapAngle*Math.PI/360);case 'fan':return d>=Math.max(0,g.innerRadius-radius)&&d<=g.radius+radius&&Math.abs(delta(aim(g,p),g.angle))<=g.angleDegrees*Math.PI/360&&(!g.gapAngle||Math.abs(delta(aim(g,p),g.angle+g.gapDirection*Math.PI/180))>g.gapAngle*Math.PI/360);default:return forward>=-radius&&forward<=g.length+radius&&Math.abs(side)<=enemyLaneWidthAt(g,forward)/2+radius;}
}
export function enemyWaveFront(g:EnemyResolvedGeometry,elapsed:number,active:number,thicknessMetres?:number):EnemyResolvedGeometry {
 const start=g.kind==='circle'?0:g.innerRadius;
 const radius=start+(g.radius-start)*clamp(elapsed/active,0,1);
 return waveAtRadius(g,start,radius,thicknessMetres);
}
function waveAtRadius(g:EnemyResolvedGeometry,start:number,radius:number,thicknessMetres:number|undefined):EnemyResolvedGeometry{
 const thickness=thicknessMetres??(g.kind==='circle'?g.radius*.30:Math.min(2.2,Math.max(1.15,(g.radius-start)*.43)));
 return {...g,kind:g.kind==='fan'?'fan':'ring',radius,innerRadius:Math.max(start,radius-thickness)};
}
export function enemyActiveGeometry(g:EnemyResolvedGeometry,step:EnemyAttackStep,elapsed:number):EnemyResolvedGeometry{
 if(g.kind==='fan'&&step.sweepArc){
  const slice=Math.min(28,g.angleDegrees);
  const progress=clamp(elapsed/step.active,0,1),sign=step.sweepArc==='clockwise'?1:-1;
  return {...g,angleDegrees:slice,angle:g.angle+sign*(progress-.5)*(g.angleDegrees-slice)*Math.PI/180};
 }
 if(step.bossContactWidth&&step.selfMove?.mode==='charge'&&g.origin==='caster')
  return {...g,kind:'circle',radius:step.bossContactWidth/2,innerRadius:0,length:0,width:0};
 if(g.kind==='ring'&&(step.bossCue==='shockwave'||step.bossCue==='chains')||g.kind==='circle'&&step.bossCue==='vent')
  return enemyWaveFront(g,elapsed,step.active,step.waveThicknessMetres);
 if(g.kind==='fan'&&step.waveThicknessMetres!==undefined)
  return enemyWaveFront(g,elapsed,step.active,step.waveThicknessMetres);
 if(step.bossCue==='fault'&&(g.kind==='rectangle'||g.kind==='line')){
  const travel=clamp(elapsed/step.active,0,1);
  const length=g.length*(.16+.84*travel);
  return {...g,length,width:enemyLaneWidthAt(g,length)};
 }
 return g;
}

const releasedBossGroup=(step:EnemyAttackStep)=>step.bossFireMark?'fireMark':step.selfMove?.mode==='charge'?'movement':undefined;
const bossPhase=(c:EnemyMoveState|undefined):BossPhase=>c?.finalTriggered?2:c?.halfTriggered?1:0;
export function bossCombatPhase(enemy:EnemyState,profile=enemyProfile(enemy)):BossPhase|undefined {
 if(profile?.bossTactics?.startIntervals)return bossPhase(enemy.combat);
}
function closeTiming(c:EnemyMoveState,move:EnemyAttackDef){
 return move.bossCadence&&c.bossCastPhase!==undefined?BOSS_CLOSE_TIMING[move.bossCadence]:undefined;
}
export const usesMainStoryCombat=(profile:EnemyCombatProfile|undefined)=>profile?.bossTactics?.startIntervals===MAIN_STORY_BOSS_START_INTERVALS;
export function enemyMoveRecovery(c:EnemyMoveState,move:EnemyAttackDef,profile:EnemyCombatProfile){
 const recovery=c.bossOpeningOnly?move.bossOpeningRecovery??BOSS_SINGLE_BEAT_RECOVERY:
  (c.bossCastPhase===2?move.bossFinalRecovery:undefined)??
  (c.bossCastPhase===undefined?undefined:move.bossRecoveryByPhase?.[c.bossCastPhase])??
  closeTiming(c,move)?.recovery[c.bossCastPhase!]??Math.max(.5,move.recovery);
 return usesMainStoryCombat(profile)?Math.max(MAIN_STORY_BOSS_TIMING.minimumRecovery,recovery):recovery;
}
function bossLockSeconds(c:EnemyMoveState,step:EnemyAttackStep,windup:number,story:boolean){
 const lock=c.bossCastPhase!==undefined&&step.bossFastTell?Math.min(step.lock,windup*.6):step.lock;
 if(!story)return lock;
 const minimum=c.stepIndex===0?MAIN_STORY_BOSS_TIMING.firstLock:MAIN_STORY_BOSS_TIMING.followUpLock;
 return Math.min(windup,Math.max(lock,minimum));
}
function settleBossCooldowns(c:EnemyMoveState,p:EnemyCombatProfile,move:EnemyAttackDef,retry=false){
 const tactics=p.bossTactics;
 if(!tactics)return;
 const seconds=retry?1:c.bossOpeningOnly?0:(move.cooldown??0)*(closeTiming(c,move)?.cooldown[c.bossCastPhase!]??1);
 if(seconds)c.cooldowns[move.id]=Math.max(c.cooldowns[move.id]??0,seconds);
 if(!retry){
  const groups=c.bossGroupCooldowns??={};
  if(move.bossSignature){
   groups.signature=Math.max(groups.signature??0,tactics.signatureGap);
   if(tactics.startIntervals)c.bossSignatureNeedsFiller=true;
  }
  for(const group of c.bossReleasedGroups??[])groups[group]=Math.max(groups[group]??0,group==='movement'?3:4);
 }
 c.bossReleasedGroups=undefined;
}

function bossMayUse(c:EnemyMoveState,move:EnemyAttackDef){
 const groups=c.bossGroupCooldowns;
 if(move.bossSignature&&((groups?.signature??0)>0||c.bossSignatureNeedsFiller))return false;
 if(c.lastMoveId===move.id&&move.bossMaxConsecutive!==undefined&&(c.consecutiveMoves??0)>=move.bossMaxConsecutive)return false;
 return move.steps.every(step=>{
  const group=releasedBossGroup(step);
  return step.bossFollowUp?.minPhase!==undefined||!group||!(groups?.[group]??0);
 });
}

function canRepeatOpening(move:EnemyAttackDef,rangedId:string|undefined,pressureId:string|undefined){
 const first=move.steps[0];
 return !move.bossSignature&&(!!move.bossCadence||move.id===rangedId||move.id===pressureId||move.steps.length>1)&&
  first.baseDamage>0&&!first.selfMove&&!first.bossRage&&!first.zone?.blocksMovement&&
  !first.attackableAnchor&&!first.zone?.attackableAnchor;
}

/** Executes authored move steps using the existing six enemy phases and world queries. */
export class EnemyCombat {
 private readonly attackRanges=new WeakMap<EnemyAttackDef,{moving?:number;stationary?:number}>();
 private paths=new Map<string,{until:number;target:Point;points:Point[]}>();
 private windupMoves=new WeakMap<EnemyMoveState,{start:number;duration:number;target:Point;speed:number}>();
 private pulls=new WeakMap<EnemyMoveState,{angle:number;speed:number;remaining:number}>();
 private travelingWaves:ActiveEnemyWave[]=[];
 get waves():readonly Readonly<EnemyWaveState>[]{return this.travelingWaves;}
 private playerVelocity:Point={x:0,z:0};
 private nextPackAlert=0;
 constructor(private host:EnemyCombatHost){}
 /** Caster-bound tells follow a knocked body; already placed target/arena zones stay put. */
 shiftCaster(enemy:EnemyState,delta:Point){const c=enemy.combat;if(!c||this.windupMoves.has(c))return;c.origin.x+=delta.x;c.origin.z+=delta.z;for(const g of [...c.geometry,...c.telegraphGeometry??[]])if(g.origin==='caster'){g.x+=delta.x;g.z+=delta.z;}}
 private get s(){return this.host.state();}
 private get playerRunSpeed(){return this.host.playerRunSpeed?.()??3.6;}
 /** Only nearby members of this authored pack assist; other packs keep their own pull. */
 alertPack(enemy:EnemyState){
  const group=combatGroup(enemy);if(!group)return;
  const s=this.s;
  for(const ally of s.enemies)if(ally.hp>0&&combatGroup(ally)===group&&distance(enemy,ally)<=8&&this.host.visible(enemy,ally)){
   const key=`aggro:${ally.id}`;s.combat.buffs[key]=Math.max(s.combat.buffs[key]??0,s.time+8);
  }
 }
 private alertPacks(){
  const s=this.s;if(s.time<this.nextPackAlert)return;this.nextPackAlert=s.time+.25;
  const alerted=new Set<string>();
  for(const enemy of s.enemies){const group=combatGroup(enemy);if(enemy.hp>0&&group&&!alerted.has(group)&&distance(enemy,s.player)<=(enemyProfile(enemy)?.movement.awarenessRange??12)&&this.host.visible(enemy,s.player)){
   this.alertPack(enemy);alerted.add(group);
  }
  }
 }
 private hazards(){return this.s.enemyHazards??=[];}
 private ensure(e:EnemyState):EnemyMoveState {if(e.combat)return e.combat;const c:EnemyMoveState={moveId:'',castId:'',stepIndex:0,stepElapsed:0,origin:point(e),target:point(this.s.player),locked:false,geometry:[],hitSteps:[],cooldowns:{},halfTriggered:false};e.combat=c;if(e.phase==='windup'||e.phase==='active'){e.phase='recovery';e.phaseTime=.5;}return c;}
 private event(type:string,e:EnemyState,extra:Record<string,unknown>={}){const c=e.combat,p=enemyProfile(e);this.host.emit(type,undefined,{enemyId:e.id,id:e.id,profileId:p?.id,moveId:c?.moveId,castId:c?.castId,stepIndex:c?.stepIndex,from:point(e),to:c?point(c.target):point(this.s.player),angle:e.targetAngle,geometry:c?clone(c.geometry):[],telegraphGeometry:c?.telegraphGeometry?clone(c.telegraphGeometry):[],...extra});}
 private tellGeometry(e:EnemyState,step:EnemyAttackStep){
  const c=this.ensure(e),result=clone(c.geometry),projectile=step.projectile;
  if(projectile&&result.length&&(e.bossId||step.bossCue==='volley')){
   const port=result.find(g=>g.origin==='arenaPoint');
   const base=port??result.find(g=>g.origin==='caster')??c.origin,angle=port?aim(port,c.target):e.targetAngle;
   return Array.from({length:projectile.count},(_,i):EnemyResolvedGeometry=>({
    ...result[0],kind:'line',origin:port?'arenaPoint':'caster',x:base.x,z:base.z,
    length:projectile.range,width:projectile.radius*2,
    angle:angle+(projectile.count===1?0:(i/(projectile.count-1)-.5)*projectile.spreadDegrees*Math.PI/180),
   }));
  }
  if(step.selfMove?.mode==='charge')for(const g of result)if(g.origin==='caster'){
   const width=g.kind==='fan'?2*g.radius*Math.sin(Math.min(180,g.angleDegrees)*Math.PI/360):g.kind==='circle'?2*g.radius:g.width;
   // A swept body reaches past its stopping point by its contact radius.
   const contactReach=step.bossSweptContact?(step.bossContactWidth??0)/2:0;
   g.kind='rectangle';
   g.length=step.bossContactWidth?enemyChargeDistance(step.selfMove,c,e.targetAngle)+contactReach:Math.max(g.length,step.selfMove.distance+1);
   g.width=step.bossContactWidth??Math.max(.5,width);
   g.radius=0;g.innerRadius=0;g.gapAngle=0;
  }
  return result;
 }
 private startRange(attack:EnemyAttackDef,stationary=false){
  // Authored steps are fixed for this move. Stationary actors can reach with
  // later beats, while moving actors decide whether to start from the first.
  const kind=stationary?'stationary':'moving',known=this.attackRanges.get(attack);
  const cached=known?.[kind];
  if(cached!==undefined)return cached;
  const first=attack.steps[0];
  let range=attack.maxRange;
  if(first&&!first.projectile&&!first.support&&!first.selfMove&&first.geometry.every(g=>g.origin==='caster')
   &&!(first.baseDamage===0&&first.geometry.every(g=>g.kind==='none'))){
   let reach=0;
   for(const step of stationary?attack.steps:[first])for(const g of step.geometry){
    const length=g.kind==='circle'||g.kind==='ring'||g.kind==='fan'?g.radiusMetres??0:g.kind==='none'?0:g.lengthMetres??0;
    reach=Math.max(reach,length+(g.offsetZ??0)+.32);
   }
   range=Math.min(range,reach);
  }
  const entry=known??{};
  entry[kind]=range;
  if(!known)this.attackRanges.set(attack,entry);
  return range;
 }
 private resolve(e:EnemyState,step:EnemyAttackStep):EnemyResolvedGeometry[]{
  const c=this.ensure(e);
  return step.geometry.filter(g=>g.onlyBelowHp===undefined||e.hp/e.maxHp<=g.onlyBelowHp).map(g=>{
   const base=g.origin==='caster'?c.origin:g.origin==='arenaPoint'?g.arenaPoint??c.origin:c.target;
   const a=g.origin==='arenaPoint'?aim(base,c.target):e.targetAngle,offsetX=g.offsetX??0,offsetZ=g.offsetZ??0;
   const position={x:base.x+Math.cos(a)*offsetX+Math.sin(a)*offsetZ,z:base.z-Math.sin(a)*offsetX+Math.cos(a)*offsetZ};
   const heading=g.aimFromOffset&&distance(position,c.target)>.001?aim(position,c.target):a;
   return {kind:g.kind,origin:g.origin,...position,angle:heading+(g.angleOffsetDegrees??0)*Math.PI/180,
    radius:g.radiusMetres??0,innerRadius:g.innerRadiusMetres??0,angleDegrees:g.angleDegrees??360,
    gapAngle:g.gapAngleDegrees??0,gapDirection:g.gapDirectionDegrees??0,width:g.widthMetres??0,length:g.lengthMetres??0,
    ...(g.startWidthMetres===undefined?{}:{startWidth:g.startWidthMetres})};
  });
 }
 private moveToward(e:EnemyState,target:Point,dt:number,speed:number,returning=false){
  const movementScale=returning?1:this.host.speed?.(e)??1;
  const profile=enemyProfile(e);
  if(profile?.movement.stationary||speed<=0||dt<=0||movementScale<=0)return;
  let next=target,route=this.paths.get(e.id);
  if(route&&(route.until<=this.s.time||distance(route.target,target)>2)){this.paths.delete(e.id);route=undefined;}
  if(!route&&!this.host.visible(e,target)){route={points:this.host.path(e,target),target:point(target),until:this.s.time+.5};this.paths.set(e.id,route);}
  if(route){while(route.points.length&&distance(e,route.points[0])<.35)route.points.shift();if(route.points.length)next=route.points[0];else if(!this.host.visible(e,target))return;}
  const d=distance(e,next);if(d<=.01)return;
  const length=Math.min(d,speed*dt*movementScale),before=point(e),heading=aim(e,next);
  if(profile?.bossTactics&&!returning&&e.phase!=='active')this.turnToPlayer(e,profile,dt);
  else e.angle=heading;
  this.host.move(e,direction(heading,length),Math.max(.35,enemyHurtRadius(e)));
  // A clear sight ray can still clip a pillar at the body's collision radius.
  // Reuse world navigation on the next frame rather than pushing forever.
  if(length>.001&&distance(before,e)<length*.25&&!route)this.paths.set(e.id,{points:this.host.path(e,target),target:point(target),until:this.s.time+.5});
 }
 private turnToPlayer(e:EnemyState,p:EnemyCombatProfile,dt:number){
  const player=this.s.player;
  if(distance(e,player)>.08){
   const story=usesMainStoryCombat(p);
   const turn=(story?Math.min(p.movement.turnRate,MAIN_STORY_BOSS_TIMING.turnRate):p.movement.turnRate)*dt;
   const angle=e.angle+clamp(delta(aim(e,player),e.angle),-turn,turn);
   e.angle=story?delta(angle,0):angle;
  }
 }
 private keepRange(e:EnemyState,p:EnemyCombatProfile,dt:number,range=p.movement.preferredRange){
  if(p.movement.stationary)return;
  const player=this.s.player,d=distance(e,player),gap=d-range;
  // A boss keeps its guard toward the player. Only an attack whose minimum
  // range requires space should make it backpedal during move selection.
  if(Math.abs(gap)<=.15||p.bossTactics&&gap<0&&range===p.movement.preferredRange){
   if(p.bossTactics)this.turnToPlayer(e,p,dt);
   return;
  }
  const target=gap>0?player:{x:player.x+Math.sin(aim(player,e))*range,z:player.z+Math.cos(aim(player,e))*range};
  e.phase='approach';this.moveToward(e,target,dt,Math.min(p.movement.speed,Math.abs(gap)/dt));
 }
 private windupDestination(e:EnemyState,move:NonNullable<EnemyAttackStep['bossWindupMove']>){
  if((this.host.speed?.(e)??1)<=0)return;
  const side=e.attackCount%2?1:-1;
  const offsets=move.mode==='forward'?[0]:move.mode==='back'?[Math.PI]:[side*Math.PI/2,-side*Math.PI/2];
  let travel=move.distance;
  if(move.mode==='forward'&&move.stopDistance!==undefined){
   travel=Math.min(travel,distance(e,this.s.player)-move.stopDistance);
   if(travel<.01)return point(e);
  }
  for(const offset of offsets){
   const vector=direction(e.targetAngle+offset,travel),destination=point(e);
   this.host.move(destination,vector,Math.max(.4,enemyHurtRadius(e)));
   if(Math.hypot(destination.x-e.x-vector.x,destination.z-e.z-vector.z)<.08&&this.host.visible(e,destination))return destination;
  }
 }
 private hasEscape(step:EnemyAttackStep,shapes:EnemyResolvedGeometry[],warning:number){
  const player=this.s.player;
  if(!shapes.some(shape=>enemyContains(shape,player)))return true;
  const reach=3.6*(warning+step.active);
  for(let i=0;i<12;i++){
   const movement=direction(i*Math.PI/6,reach),end=point(player);
   this.host.move(end,movement,.32);
   if(distance(end,{x:player.x+movement.x,z:player.z+movement.z})>.08||!this.host.visible(player,end)||this.dangerAt(end))continue;
   let safe=true;
   for(let j=0;j<=8;j++){
    const time=step.active*j/8,t=(time+warning)/(warning+step.active);
    const at={x:player.x+t*movement.x,z:player.z+t*movement.z};
    if(shapes.some(g=>enemyContains(enemyActiveGeometry(g,step,time),at))){safe=false;break;}
   }
   if(safe)return true;
  }
  return false;
 }
 private aimPoint(e:EnemyState,step:EnemyAttackStep,maximumLead=Infinity){
  const player=this.s.player,lead=Math.min(step.bossLeadSeconds??0,maximumLead);
  if(!lead)return point(player);
  const velocity=this.playerVelocity;
  const future={x:player.x+velocity.x*lead,z:player.z+velocity.z*lead};
  const arena=bossArena(e);
  if(arena&&distance(arena.center,future)>arena.radius-.35)return point(player);
  return this.host.visible(player,future)&&this.host.visible(e,future)?future:point(player);
 }
 private trackStoryAim(e:EnemyState,c:EnemyMoveState,step:EnemyAttackStep,origin:Point,dt:number,trackingTime:number){
  const target=this.aimPoint(e,step,MAIN_STORY_BOSS_TIMING.maximumLead);
  const offset=(step.bossFacingOffsetDegrees??0)*Math.PI/180;
  const heading=aim(origin,target)+offset;
  const authoredTurn=step.bossFollowUp?.maxTurnDegrees??Infinity;
  const rate=c.stepIndex===0?MAIN_STORY_BOSS_TIMING.turnRate:MAIN_STORY_BOSS_TIMING.followUpTurnRate;
  const turn=Math.min(rate,authoredTurn*Math.PI/180/Math.max(.001,trackingTime))*dt;
  const difference=delta(heading,e.targetAngle);
  e.targetAngle=delta(e.targetAngle+clamp(difference,-turn,turn),0);e.angle=e.targetAngle;
  // Point-target attacks and muzzle-aimed projectiles use the same facing as the body.
  const offsetFromOrigin=direction(e.targetAngle-offset,distance(origin,target));
  c.target=Math.abs(difference)<=turn+1e-8?target:{x:origin.x+offsetFromOrigin.x,z:origin.z+offsetFromOrigin.z};
 }
 private beginStep(e:EnemyState,p:EnemyCombatProfile,attack:EnemyAttackDef,index:number){
  const c=this.ensure(e),step=attack.steps[index],angleOffset=(step.bossFacingOffsetDegrees??0)*Math.PI/180;
  const story=usesMainStoryCombat(p);
  c.stepIndex=index;c.stepElapsed=0;c.origin=point(e);
  guardContacts.delete(c);
  this.pulls.delete(c);
  if(!step.keepLockedAim){
   if(story)e.targetAngle=e.angle;
   else{
    c.target=this.aimPoint(e,step);
    const desired=aim(e,p.movement.stationary?p.movement.facingPoint??c.target:c.target)+angleOffset;
    const maxTurn=step.bossFollowUp?.maxTurnDegrees;
    e.targetAngle=maxTurn===undefined?desired:e.targetAngle+clamp(delta(desired,e.targetAngle),-maxTurn*Math.PI/180,maxTurn*Math.PI/180);
   }
  }else if(angleOffset)e.targetAngle+=angleOffset;
  c.locked=false;e.angle=e.targetAngle;e.attackKind=attack.legacyKind;e.struck=false;e.phase='windup';
  let windup=step.windup;
  if(step.bossFastTell&&c.bossCastPhase!==undefined){
   if(c.bossCastPhase===2&&index>0){
    const minimum=index===2?BOSS_CLOSE_TIMING.finalThirdBeat:BOSS_CLOSE_TIMING.followUp[2];
    windup=Math.max(windup,minimum);
   }else{
    const timing=index===0?BOSS_CLOSE_TIMING.opening:BOSS_CLOSE_TIMING.followUp;
    windup=Math.min(windup,timing[c.bossCastPhase]);
   }
  }else if(c.bossCastPhase===2&&index===2&&attack.bossCadence==='combo'){
   windup=Math.max(windup,BOSS_CLOSE_TIMING.finalThirdBeat);
  }
  if((c.bossRage?.until??0)>this.s.time&&step.bossCue==='sweep'&&index!==2)windup=Math.max(.28,windup*.82);
  if(index===0&&(c.hasteUntil??0)>this.s.time){windup=Math.min(windup,Math.max(c.minWindup??.65,windup-(c.hasteSeconds??.1)));c.hasteUntil=0;c.hasteSeconds=0;}
  if((step.bossFastTell||step.extendOffscreenWindup!==false)&&!p.movement.stationary&&distance(e,this.s.player)>6&&(step.baseDamage>0||step.projectile||(step.zone?.tickBaseDamage??0)>0))windup=Math.max(windup,p.policy.offscreenTellSeconds);
  if(c.bossOpeningOnly&&attack.bossOpeningWindup!==undefined)windup=attack.bossOpeningWindup;
  if(story&&index===0)windup=Math.max(windup,MAIN_STORY_BOSS_TIMING.firstWindup);
  const lockSeconds=bossLockSeconds(c,step,windup,story);
  e.phaseTime=windup;
  if(step.bossWindupMove){
   const target=this.windupDestination(e,step.bossWindupMove);
   if(!target&&!step.bossRage){this.finishMove(e,p,attack,index?'routeBlocked':'unavailable');return;}
   if(target){
    const start=step.bossWindupMove.start??0;
    const duration=Math.max(.02,Math.min(windup-start,step.bossWindupMove.duration??Infinity));
    this.windupMoves.set(c,{start,duration,target,speed:distance(e,target)/duration});
    c.origin=point(target);
   }
  }
  if(story&&!step.keepLockedAim)this.trackStoryAim(e,c,step,c.origin,0,windup-lockSeconds);
  c.geometry=this.resolve(e,step);c.telegraphGeometry=this.tellGeometry(e,step);
  if(step.bossFollowUp?.escape&&!this.hasEscape(step,c.geometry,Math.min(windup,lockSeconds))){this.finishMove(e,p,attack,'noEscape');return;}
  if(index===0&&p.bossTactics?.startIntervals)c.bossLastStartAt=this.s.time;
  this.event('enemy_attack_begin',e,{duration:windup,lockSeconds,activeSeconds:step.active,recovery:enemyMoveRecovery(c,attack,p),pose:attack.pose,element:step.element,interruptible:attack.interruptible,selfMove:step.selfMove?clone(step.selfMove):undefined});
  c.windupHp=step.selfHealFraction?e.hp:undefined;
  if(step.attackableAnchor&&!this.spawnHazard(e,step,undefined,step.attackableAnchor))this.finishMove(e,p,attack,'anchorBlocked');
 }
 private nextStep(e:EnemyState,p:EnemyCombatProfile,attack:EnemyAttackDef){
  const c=this.ensure(e),player=this.s.player;
  if(c.bossOpeningOnly){this.finishMove(e,p,attack);return;}
  for(let index=c.stepIndex+1;index<attack.steps.length;index++){
   const step=attack.steps[index],follow=step.bossFollowUp;
   if(step.bossRequiredWeapons&&!weaponRequirement(enemyWeaponGrip(e,this.s.projectiles),step.bossRequiredWeapons))break;
   if(!follow){this.beginStep(e,p,attack,index);return;}
   const reach=distance(e,player),signedAngle=delta(aim(e,player),e.targetAngle)*180/Math.PI,angle=Math.abs(signedAngle);
   const side=follow.signedAngleDegrees;
   if(reach>=(follow.minRange??0)&&reach<=(follow.maxRange??Infinity)&&angle>=(follow.minAngleDegrees??0)&&angle<=(follow.maxAngleDegrees??180)&&
    (!side||signedAngle>=side[0]&&signedAngle<=side[1])&&e.hp/e.maxHp<=(follow.maxHealth??1)&&(c.bossCastPhase??bossPhase(c))>=(follow.minPhase??0)&&
    (!follow.requiresPreviousHit||c.hitSteps.includes(c.stepIndex))&&
    (!follow.requiresGuardContact||guardContacts.has(c))&&this.host.visible(e,player)&&this.canFollowWithMovement(e,step,attack)){
    this.beginStep(e,p,attack,index);return;
   }
   if(follow.otherwise!=='skip')break;
  }
  this.finishMove(e,p,attack);
 }
 private canFollowWithMovement(e:EnemyState,step:EnemyAttackStep,attack:EnemyAttackDef){
  if(enemyProfile(e)?.bossTactics?.rangedPressureId!==attack.id)return true;
  if(!step.selfMove&&!step.bossWindupMove)return true;
  if((this.host.speed?.(e)??1)<=0)return false;
  if(step.selfMove?.mode!=='charge')return true;
  if((e.combat?.bossGroupCooldowns?.movement??0)>0)return false;
  const arena=bossArena(e);
  if(!arena)return true;
  const offset=direction(aim(e,this.s.player),step.selfMove.distance);
  return distance(arena.center,{x:e.x+offset.x,z:e.z+offset.z})<=arena.radius-.35;
 }
 private beginMove(e:EnemyState,p:EnemyCombatProfile,attack:EnemyAttackDef){
  const c=this.ensure(e),final=p.bossEncounter?.finalPhase;
  c.moveId=attack.id;
  if(p.bossTactics?.startIntervals)c.bossCastPhase=bossPhase(c);
  if(p.bossEncounter||p.bossTactics){
   if(p.bossTactics)c.consecutiveMoves=c.lastMoveId===attack.id?Math.min(2,(c.consecutiveMoves??0)+1):1;
   c.lastMoveId=attack.id;
  }
  completedBossSteps.delete(c);
  if(final?.opener===attack.id)c.queuedMoveId=final.cycle[0];
  c.castId=this.host.id('enemyCast');c.hitSteps=[];e.attackCount++;if(attack.cooldown&&!p.bossTactics)c.cooldowns[attack.id]=attack.cooldown;
  this.beginStep(e,p,attack,0);this.host.changed();
 }
 private endCast(e:EnemyState,p:EnemyCombatProfile,attack:EnemyAttackDef|undefined,reason:string,duration?:number){
  const c=this.ensure(e);
  if(!c.moveId)return;
  if(attack)settleBossCooldowns(c,p,attack,reason==='unavailable');
  if(reason!=='complete')delete c.bossNextStartAt;
  this.expireStepAnchors(e);this.windupMoves.delete(c);
  this.event('enemy_attack_end',e,duration===undefined?{reason}:{reason,duration});
  c.moveId='';c.geometry=[];c.windupHp=undefined;
  if(p.bossTactics)c.telegraphGeometry=[];
 }
 private finishMove(e:EnemyState,p:EnemyCombatProfile,attack:EnemyAttackDef,reason='complete'){
  const duration=reason==='unavailable'?.5:enemyMoveRecovery(this.ensure(e),attack,p);
  this.endCast(e,p,attack,reason,duration);e.phase='recovery';e.phaseTime=duration;
  const follow=p.halfHealth?.followUpAfter?.[attack.id];
  if(e.hp/e.maxHp<=(p.halfHealth?.threshold??0)&&follow)this.ensure(e).queuedMoveId=follow;
 }
 private moveStraight(e:EnemyState,heading:number,distance:number,radius:number){
  // The walk query can slide on one axis. Only accept movement along the locked line.
  const count=Math.max(1,Math.ceil(distance/.15)),stride=distance/count;
  const tryMove=(length:number)=>{
   const d=direction(heading,length),probe=point(e);
   this.host.move(probe,d,radius);
   if(Math.hypot(probe.x-e.x-d.x,probe.z-e.z-d.z)>1e-7)return false;
   e.x+=d.x;e.z+=d.z;
   return true;
  };
  for(let i=0;i<count;i++){
   if(tryMove(stride))continue;
   for(let length=stride/2;length>.001;length/=2)tryMove(length);
   return false;
  }
  return true;
 }
 private updateBossPhase(e:EnemyState,p:EnemyCombatProfile,c:EnemyMoveState){
  const half=p.halfHealth,final=p.bossEncounter?.finalPhase;
  const health=e.hp/e.maxHp;
  const reached=health<=(final?.threshold??BOSS_PHASE_THRESHOLDS[1])?2:health<=(half?.threshold??BOSS_PHASE_THRESHOLDS[0])?1:0;
  if(reached!==0&&reached>bossPhase(c)&&reached>(c.bossPendingPhase??0))c.bossPendingPhase=reached;
  const pending=c.bossPendingPhase;
  if(!pending)return;
  if(pending<=bossPhase(c)){delete c.bossPendingPhase;return;}
  if(c.moveId||e.phase==='stagger'||e.phase==='recovery'&&e.phaseTime>1e-8)return;
  delete c.bossPendingPhase;
  if(!c.halfTriggered){
   c.halfTriggered=true;
   if(half?.queuedAttackId)c.queuedMoveId=half.queuedAttackId;
  }
  if(pending===2){
   c.finalTriggered=true;
   if(final)c.queuedMoveId=final.opener;
  }
  this.event('enemy_status',e,{status:pending===2?'finalPhase':'halfHealth'});
  this.host.changed();
 }
 private expireStepAnchors(e:EnemyState){for(const h of this.hazards())if(h.ownerId===e.id&&h.castId===e.combat?.castId&&h.expiresWithStep)h.remaining=0;}
 private beginReturn(e:EnemyState){
  const s=this.s;
  if(e.combat?.moveId)this.event('enemy_attack_end',e,{reason:'leash'});
  e.bossReturning=true;e.combat=undefined;e.phase='approach';e.phaseTime=18;e.struck=false;
  e.markedUntil=0;e.lightningUntil=0;e.pushImmuneUntil=0;e.staggerProtectedUntil=0;
  delete s.combat.statuses[e.id];
  for(const buff of ['aggro','poise','poiseProtected','controlProtected'])delete s.combat.buffs[`${buff}:${e.id}`];
  delete s.effectCounters[`poise:${s.area}:${e.id}`];delete s.cooldowns[`poise:${s.area}:${e.id}`];
  s.enemyHazards=this.hazards().filter(h=>h.ownerId!==e.id);
  s.projectiles=s.projectiles.filter(p=>p.enemyId!==e.id);
  this.paths.delete(e.id);
  this.event('enemy_status',e,{status:'bossReturning'});
  this.host.changed();
 }
 private leash(e:EnemyState){
  if(e.hp<=0||!bossDisengaged(e,this.s.player))return false;
  if(e.bossReturning)return true;
  if(e.hp<e.maxHp||e.phase!=='idle'||e.bossHome&&distance(e,e.bossHome)>.4)this.beginReturn(e);
  return true;
 }
 private returnHome(e:EnemyState,dt:number){
  const home=e.bossHome;
  if(!home)return;
  e.phaseTime=Math.max(0,e.phaseTime-dt);
  if(distance(e,home)>.18)this.moveToward(e,home,dt,4.6,true);
  e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.55*dt);
  // If a changed map has disconnected the old route, return to the validated
  // spawn once the recovery timeout expires.
  if(e.phaseTime===0||distance(e,home)<=.18&&e.hp>=e.maxHp){
   e.x=home.x;e.z=home.z;e.hp=e.maxHp;e.phase='idle';e.phaseTime=.65;
   e.attackCount=0;e.halfAnnounced=false;delete e.bossReturning;
   this.paths.delete(e.id);
  }
  this.host.changed();
 }
 step(e:EnemyState,dt:number):boolean {const p=enemyProfile(e);if(!p||p.route==='legacy')return false;
 if(p.bossEncounter&&this.leash(e)){if(e.bossReturning)this.returnHome(e,dt);return true;}
 const c=this.ensure(e),player=this.s.player,d=distance(e,player);if(p.movement.stationary){if(p.movement.facingPoint)e.angle=e.targetAngle=aim(e,p.movement.facingPoint);if(e.phase==='approach')e.phase='idle';}for(const id of Object.keys(c.cooldowns))c.cooldowns[id]=Math.max(0,c.cooldowns[id]-dt);e.phaseTime=Math.max(0,e.phaseTime-dt);
 const groups=c.bossGroupCooldowns;
 if(groups)for(const group of Object.keys(groups) as BossCooldownGroup[])groups[group]=Math.max(0,(groups[group]??0)-dt);
 if(e.phase==='dead'||e.hp<=0)return true;
 const startIntervals=p.bossTactics?.startIntervals;
 if(startIntervals)this.updateBossPhase(e,p,c);
 else if(p.halfHealth&&!c.halfTriggered&&e.hp/e.maxHp<=p.halfHealth.threshold){c.halfTriggered=true;if(p.halfHealth.queuedAttackId)c.queuedMoveId=p.halfHealth.queuedAttackId;this.event('enemy_status',e,{status:'halfHealth'});this.host.changed();}
 const final=p.bossEncounter?.finalPhase;
 if(!startIntervals&&final&&!c.finalTriggered&&e.hp/e.maxHp<=final.threshold){
  c.finalTriggered=true;c.queuedMoveId=final.opener;
  this.event('enemy_status',e,{status:'finalPhase'});this.host.changed();
 }
 if(e.phase==='stagger'){
  completedBossSteps.delete(c);this.endCast(e,p,p.attacks[c.moveId],'interrupted');
  if(c.bossRage)c.bossRage.until=Math.min(c.bossRage.until,this.s.time);
  if(e.phaseTime<=0){e.phase='recovery';e.phaseTime=.5;e.staggerProtectedUntil=this.s.time+2;}
  return true;
 }
 const attack=p.attacks[c.moveId],step=attack?.steps[c.stepIndex];
 if((e.phase==='windup'||e.phase==='active')&&(!attack||!step)){e.phase='recovery';e.phaseTime=.5;c.moveId='';return true;}
 if(e.phase==='windup'&&step?.selfHealFraction&&c.windupHp!==undefined&&c.windupHp-e.hp>=e.maxHp*.018){
  this.finishMove(e,p,attack,'healInterrupted');e.phase='stagger';e.phaseTime=1.15;
  this.host.emit('interrupt',undefined,{id:e.id,moveId:attack.id,duration:e.phaseTime});this.host.changed();return true;
 }
 if(e.phase==='windup'&&attack&&step){
  const story=usesMainStoryCombat(p);
  const plan=this.windupMoves.get(c),previous=c.stepElapsed;
  c.stepElapsed+=dt;
  if(plan){
   const advance=plan.duration*(smoothTravel(c.stepElapsed-plan.start,plan.duration)-smoothTravel(previous-plan.start,plan.duration));
   const length=Math.min(distance(e,plan.target),advance*plan.speed);
   if(length>.001&&(this.host.speed?.(e)??1)>0)this.host.move(e,direction(aim(e,plan.target),length),Math.max(.4,enemyHurtRadius(e)));
   if(p.bossEncounter&&this.leash(e))return true;
  }
  if(!c.locked){
   const windup=c.stepElapsed+e.phaseTime;
   const lock=bossLockSeconds(c,step,windup,story);
   if(step.advanceDuringWindup&&!e.bossId&&e.phaseTime>lock+1e-8&&this.host.visible(e,player)){
    const gap=d-clamp(p.movement.preferredRange,attack.minRange,this.startRange(attack));
    if(gap>.08)this.moveToward(e,player,dt,Math.min(1.25,p.movement.speed,gap/dt));
   }
   if(story&&!step.keepLockedAim){
    const tracking=Math.max(0,Math.min(dt,e.phaseTime+dt-lock));
    if(tracking>0)this.trackStoryAim(e,c,step,plan?.target??e,tracking,windup-lock);
   }else if(!step.keepLockedAim&&step.bossFollowUp?.maxTurnDegrees===undefined){
    c.target=this.aimPoint(e,step);
    if(!p.movement.stationary||!p.movement.facingPoint){
     const desired=aim(plan?.target??e,c.target)+(step.bossFacingOffsetDegrees??0)*Math.PI/180;
     const difference=delta(desired,e.targetAngle),turn=p.movement.turnRate*dt;
     e.targetAngle+=clamp(difference,-turn,turn);e.angle=e.targetAngle;
    }
   }
   c.origin=point(plan?.target??e);c.geometry=this.resolve(e,step);c.telegraphGeometry=this.tellGeometry(e,step);
   if(e.phaseTime<=lock+1e-8){
    if(step.bossFollowUp?.escape&&!this.hasEscape(step,c.geometry,e.phaseTime)){this.finishMove(e,p,attack,'noEscape');return true;}
    c.locked=true;this.event('enemy_attack_lock',e,{duration:e.phaseTime,pose:attack.pose,element:step.element,interruptible:attack.interruptible});
   }
  }
 if(e.phaseTime<=1e-8){
  if(plan&&distance(e,plan.target)>.08){this.finishMove(e,p,attack,'routeBlocked');return true;}
  this.windupMoves.delete(c);c.locked=true;
  c.geometry=c.geometry.filter(g=>step.bossRage&&g.kind==='none'||
   (g.origin==='arenaPoint'?this.host.visible(g,c.target):g.origin==='lockedTarget'?this.host.visible(e,g):this.host.visible(e,c.target)));
  if(!c.geometry.length){
   this.expireStepAnchors(e);this.event('enemy_attack_step_end',e,{reason:'blocked'});
   if(p.bossTactics||c.stepIndex+1>=attack.steps.length)this.finishMove(e,p,attack,'blocked');
   else this.beginStep(e,p,attack,c.stepIndex+1);
   return true;
  }
  if(step.zone?.blocksMovement&&!this.canPlaceBarriers(e,c,step)){
   this.finishMove(e,p,attack,'noEscape');return true;
  }
  const hook=step.projectile;
  const active=c.bossOpeningOnly&&attack.bossOpeningWindup!==undefined&&hook?.pullMetres?Math.min(step.active,distance(e,c.target)/hook.speed+.18):step.active;
  e.phase='active';e.phaseTime=Math.max(.02,active);c.stepElapsed=0;
  const group=releasedBossGroup(step);
  if(p.bossTactics&&group){const used=c.bossReleasedGroups??=[];if(!used.includes(group))used.push(group);}
  if(!attack.bossSignature&&step.baseDamage>0)c.bossSignatureNeedsFiller=undefined;
  this.event('enemy_attack_release',e,{duration:active,pose:attack.pose,element:step.element,interruptible:attack.interruptible});
  if(step.waveTravel)this.launchWaves(e,step,c);
  else if(step.impactDelaySeconds===0||step.impactDelaySeconds===undefined&&step.bossCue==='sweep'&&!step.selfMove)this.hitPlayer(e,step,player);
  if(step.projectile)this.projectiles(e,step);if(step.zone)this.spawnHazard(e,step,step.zone);if(step.support)this.support(e,step);
  if(step.bossRage){
   c.bossRage={until:this.s.time+step.bossRage.duration,maximumAt:this.s.time+step.bossRage.maximum};
   this.event('enemy_status',e,{status:'bossRage',duration:step.bossRage.duration});this.host.changed();
  }
  if(step.selfHealFraction){
   const previous=e.hp;e.hp=Math.min(e.maxHp,e.hp+Math.round(e.maxHp*step.selfHealFraction));c.windupHp=undefined;
   this.event('enemy_status',e,{status:'bossHealed',value:e.hp-previous});this.host.changed();
  }
 }
 return true;}
 if(e.phase==='active'&&attack&&step){
 const previous=c.stepElapsed;c.stepElapsed+=dt;
 const pull=this.pulls.get(c);
 if(pull){
  const frame=Math.min(dt,pull.remaining);
  this.host.move(player,direction(pull.angle,frame*pull.speed));
  pull.remaining-=frame;
  if(pull.remaining<=1e-8)this.pulls.delete(c);
 }
 const move=step.selfMove;
 let swept:Point|undefined,blocked=false;
 if(move&&(!p.movement.stationary||move.allowStationary)){
  const before=point(e),moveDt=Math.min(dt,Math.max(0,move.duration-previous));
  if(move.mode==='visibleReposition'){
   const side=e.attackCount%2?1:-1,offset=direction(e.targetAngle+side*Math.PI/2,move.distance);
   this.moveToward(e,{x:c.origin.x+offset.x,z:c.origin.z+offset.z},moveDt,move.distance/move.duration);
  }else {
   const fraction=move.easeTravel?smoothTravel(c.stepElapsed,move.duration)-smoothTravel(previous,move.duration):moveDt/move.duration;
   const expected=enemyChargeDistance(move,c,e.targetAngle)*fraction;
   const radius=Math.max(.4,enemyHurtRadius(e));
   if(step.bossSweptContact)blocked=!this.moveStraight(e,e.targetAngle,expected,radius);
   else {
    this.host.move(e,direction(e.targetAngle,expected),radius);
    if(expected>(move.easeTravel?.0001:0)&&distance(before,e)<expected*.35){
     this.finishMove(e,p,attack,'collision');
     if(move.collisionStaggerSeconds){e.phase='stagger';e.phaseTime=move.collisionStaggerSeconds;}
     return true;
    }
   }
  }
  const dx=e.x-before.x,dz=e.z-before.z;
  for(const g of c.geometry)if(g.origin==='caster'){g.x+=dx;g.z+=dz;}
  if(step.bossSweptContact)swept={x:dx,z:dz};
 }
 if(p.bossEncounter&&this.leash(e))return true;
 const impact=step.impactDelaySeconds;
 if(!step.waveTravel&&(impact===undefined||previous<impact&&c.stepElapsed+1e-8>=impact))this.hitPlayer(e,step,player,swept);
 if(blocked){
  completedBossSteps.set(c,{moveId:attack.id,stepIndex:c.stepIndex});
  this.finishMove(e,p,attack,'collision');
  if(move?.collisionStaggerSeconds){e.phase='stagger';e.phaseTime=move.collisionStaggerSeconds;}
  return true;
 }
 if(e.phaseTime<=1e-8){
  if(p.bossEncounter||step.bossCue)completedBossSteps.set(c,{moveId:attack.id,stepIndex:c.stepIndex});
  this.expireStepAnchors(e);
  if(step.bossEndsChain)this.finishMove(e,p,attack);else this.nextStep(e,p,attack);
 }return true;}
 const finishingRecovery=e.phase==='recovery';
 if(finishingRecovery){
  if(e.phaseTime>1e-8){
   const completed=completedBossSteps.get(c),finished=completed&&p.attacks[completed.moveId];
   const recovery=finished?enemyMoveRecovery(c,finished,p):0;
   const footworkAt=usesMainStoryCombat(p)?MAIN_STORY_BOSS_TIMING.recoveryFootwork:c.bossCastPhase===2&&finished?.bossCadence==='combo'
    ?.25:recovery-Math.min(.28,recovery*.34);
   if(p.bossTactics&&!p.movement.stationary&&e.phaseTime<=footworkAt&&this.host.visible(e,player)){
    const gap=d-Math.max(3.15,p.movement.preferredRange+.9);
    if(gap>.08&&(this.host.speed?.(e)??1)>0)this.moveToward(e,player,dt,Math.min(p.movement.speed*.68,gap/dt));
    else this.turnToPlayer(e,p,dt);
   }
   return true;
  }
  e.phase='idle';e.phaseTime=p.policy.idleBetweenMoves;
  if(!p.bossTactics)return true;
 }
 const aware=d<=((this.s.combat.buffs[`aggro:${e.id}`]??0)>this.s.time?p.movement.damagedAwarenessRange:p.movement.awarenessRange);if(!aware){e.phase='idle';return true;}
 const pressureId=p.bossTactics?.rangedPressureId,rangedId=p.bossTactics?.rangedAttackId;
 const pressureMove=pressureId?p.attacks[pressureId]:undefined,rangedMove=rangedId?p.attacks[rangedId]:undefined;
 const ranged=d>=(p.bossTactics?.rangedDistance??BOSS_PRESSURE_DISTANCE)?rangedMove:undefined;
 // A mounted follow-up can start anywhere in the throw lane. Eligibility,
 // movement cooldown and the charge's own distance limits still apply.
 const followRanged=ranged&&p.bossTactics?.pressureAfterRanged&&c.lastMoveId===rangedId;
 const distantPressure=d>=BOSS_PRESSURE_DISTANCE||followRanged?pressureMove:undefined;
 const approachSpeed=Math.max(p.movement.speed,distantPressure?this.playerRunSpeed+BOSS_PURSUIT_SPEED_BONUS[bossPhase(c)]:ranged?3.7:0);
 if(!this.host.visible(e,player)){e.phase=p.movement.stationary?'idle':'approach';this.moveToward(e,player,dt,approachSpeed);return true;}
 if(!p.movement.stationary&&(c.rallyUntil??0)>this.s.time&&d>p.movement.preferredRange){e.phase='approach';this.moveToward(e,player,dt,p.movement.speed);return true;}
 if(!e.packId&&combatGroup(e)&&e.kind==='archer'&&!p.movement.stationary&&d>p.movement.preferredRange+.15){e.phase='approach';this.moveToward(e,player,dt,Math.min(p.movement.speed,(d-p.movement.preferredRange)/dt));return true;}
 const held=p.bossThrownWeapons?enemyWeaponGrip(e,this.s.projectiles):'both';
 const available=(a:EnemyAttackDef)=>weaponRequirement(held,a.steps[0]?.bossRequiredWeapons)&&(!p.bossTactics||bossMayUse(c,a))&&!((this.host.speed?.(e)??1)===0&&a.steps.some(step=>(a.id!==pressureId||!step.bossFollowUp)&&(step.selfMove||step.bossWindupMove)))&&(!a.requiresLivingAllies||this.hasSupportTarget(e,a));
 const eligible=(a:EnemyAttackDef)=>!(c.cooldowns[a.id]>0)&&available(a);
 const health=e.hp/e.maxHp;
 const latest=startIntervals?c.finalTriggered:health<=BOSS_PHASE_THRESHOLDS[1];
 const cycle=(c.finalTriggered?final?.cycle:undefined)??(latest?p.bossTactics?.finalPhaseCycle:undefined)??(c.halfTriggered?p.bossEncounter?.secondPhaseCycle??p.bossTactics?.secondPhaseCycle:undefined)??p.cycle;
 const ordered=Array.from({length:cycle.length},(_,i)=>p.attacks[cycle[(e.attackCount+i)%cycle.length]]).filter((a):a is EnemyAttackDef=>!!a&&eligible(a));
 const inRange=(a:EnemyAttackDef)=>d>=a.minRange&&d<=this.startRange(a,p.movement.stationary);
 const queued=c.queuedMoveId?p.attacks[c.queuedMoveId]:undefined;
 const rangedReady=ranged&&eligible(ranged)?ranged:undefined;
 const pressureReady=distantPressure&&eligible(distantPressure)?distantPressure:undefined;
 const interceptId=p.bossTactics?.retreatInterceptId;
 const retreatSpeed=d>0?((player.x-e.x)*this.playerVelocity.x+(player.z-e.z)*this.playerVelocity.z)/d:0;
 const pursuit=!!e.bossDifficulty&&!!c.halfTriggered;
 const intercept=interceptId&&d>=(pursuit?CHALLENGE_PURSUIT.distance:BOSS_PRESSURE_DISTANCE)&&(retreatSpeed>(pursuit?CHALLENGE_PURSUIT.retreatSpeed:1.4)||c.lastMoveId===rangedId)?p.attacks[interceptId]:undefined;
 const rangedChoice=rangedReady&&inRange(rangedReady)?rangedReady:undefined;
 const pressureChoice=pressureReady&&inRange(pressureReady)?pressureReady:undefined;
 const otherInRange=(a:EnemyAttackDef)=>a.id!==c.lastMoveId&&inRange(a);
 const closeCombo=startIntervals&&c.finalTriggered&&d<=3.2
  ?ordered.find(a=>a.bossCadence==='combo'&&otherInRange(a)):undefined;
 // Give a ready signature a turn in the rotation even when two close combos
 // can alternate on cooldown. A missing range or group cooldown skips that turn.
 const signature=startIntervals&&c.finalTriggered&&e.attackCount%6===4
  ?ordered.find(a=>a.bossSignature&&otherInRange(a)):undefined;
 const interceptChoice=intercept&&eligible(intercept)&&inRange(intercept)?intercept:undefined;
 // Keep phase openers queued when the target is already running through
 // the setup or beyond a ground strike's reach. Recheck after the intercept.
 const opener=queued?.steps[0];
 const deferOpener=queued&&opener&&retreatSpeed>1.4&&interceptChoice&&(
  opener.bossRage||opener.zone?.blocksMovement||
  !opener.projectile&&!opener.selfMove&&d+retreatSpeed*(opener.windup+opener.active)>this.startRange(queued,p.movement.stationary)
 );
 const fullCast=queued&&!deferOpener&&eligible(queued)&&inRange(queued)?queued:
  interceptChoice??(c.lastMoveId===rangedId?pressureChoice??rangedChoice:rangedChoice??pressureChoice)??signature??closeCombo??ordered.find(otherInRange)??ordered.find(inRange)??
  [rangedMove,pressureMove].find((a):a is EnemyAttackDef=>!!a&&inRange(a)&&eligible(a));
 // A normal strike can use its first beat while its full combo is cooling.
 // Movement, phase commands and signature moves keep their individual gates.
 const storyCadence=usesMainStoryCombat(p);
 const interval=(startIntervals?.[bossPhase(c)]??0)*(!storyCadence&&(c.bossRage?.until??0)>this.s.time?.86:1);
 const earliestStart=interval&&c.bossLastStartAt!==undefined?c.bossLastStartAt+interval:0;
 const due=storyCadence?Math.max(c.bossNextStartAt??0,earliestStart):c.bossNextStartAt??earliestStart;
 const late=!storyCadence&&finishingRecovery&&c.bossNextStartAt!==undefined?clamp(this.s.time-due,0,2*interval):0;
 // After a short strike, show the next new move in full before repeating its opening.
 const seenFullCast=fullCast&&c.cooldowns[fullCast.id]!==undefined;
 const canShorten=fullCast&&late>.30&&(!c.bossOpeningOnly||seenFullCast)&&
  fullCast.steps[0].baseDamage>0&&!fullCast.bossSignature&&
  fullCast!==queued&&!(fullCast===interceptChoice&&retreatSpeed>1.4);
 const opening=startIntervals&&(!fullCast||canShorten)
  ?[fullCast,rangedMove,pressureMove,...cycle.map(id=>p.attacks[id])].find((a):a is EnemyAttackDef=>
    !!a&&(!canShorten||c.cooldowns[a.id]!==undefined)&&available(a)&&inRange(a)&&canRepeatOpening(a,rangedId,pressureId)):undefined;
 const chosen=opening??fullCast;
 const gap=(a:EnemyAttackDef)=>Math.max(a.minRange-d,d-this.startRange(a,p.movement.stationary),0);
 const nearest=chosen??ordered.reduce<EnemyAttackDef|undefined>((best,a)=>!best||gap(a)<gap(best)?a:best,rangedReady??pressureReady);
 if(!nearest&&!ranged&&!distantPressure){e.phase='idle';this.keepRange(e,p,dt);return true;}
 if(!nearest||d>this.startRange(nearest,p.movement.stationary)){
  e.phase=p.movement.stationary?'idle':'approach';
  const pursuitSpeed=startIntervals?this.playerRunSpeed+BOSS_PURSUIT_SPEED_BONUS[bossPhase(c)]+(pursuit?CHALLENGE_PURSUIT.extraSpeed:0):0;
  this.moveToward(e,player,dt,Math.max(approachSpeed,pursuitSpeed));return true;
 }
 if(d<nearest.minRange){this.keepRange(e,p,dt,nearest.minRange+.2);return true;}
 if(e.phaseTime<=0&&this.s.time+1e-8>=due&&this.hasAttackSlot(e,p.attackSlotCost)){
  if(storyCadence&&Math.abs(delta(aim(e,player),e.angle))>MAIN_STORY_BOSS_TIMING.startAngleDegrees*Math.PI/180){
   this.turnToPlayer(e,p,dt);return true;
  }
  if(interval){
   c.bossOpeningOnly=opening?true:undefined;
   c.bossNextStartAt=this.s.time-late+interval;
  }
  if(c.queuedMoveId===nearest.id)c.queuedMoveId=undefined;
  this.beginMove(e,p,nearest);
 }else if(p.bossTactics?.holdOpeningRange&&!e.attackCount)this.turnToPlayer(e,p,dt);
 else this.keepRange(e,p,dt,clamp(p.movement.preferredRange,nearest.minRange,this.startRange(nearest,p.movement.stationary)));
 return true;
 }
 hasAttackSlot(enemy:EnemyState,cost:number):boolean {
  let activeCost=cost,packAttacks=0;
  const group=combatGroup(enemy);
  for(const other of this.s.enemies){
   if(other===enemy||!(other.hp>0)||other.phase!=='windup'&&other.phase!=='active')continue;
   activeCost+=enemyProfile(other)?.attackSlotCost??(other.kind==='captain'?2:1);
   if(activeCost>3)return false;
   if(group&&combatGroup(other)===group&&++packAttacks>=2)return false;
  }
  return activeCost<=3;
 }
 private hitPlayer(e:EnemyState,step:EnemyAttackStep,player:Point,swept?:Point){
  const c=this.ensure(e);
  if(step.baseDamage<=0||step.projectile||step.support||c.hitSteps.includes(c.stepIndex))return;
  const lengthSquared=swept?swept.x*swept.x+swept.z*swept.z:0;
  if(swept&&!lengthSquared)return;
  let contact:EnemyResolvedGeometry|undefined,waveFront:EnemyResolvedGeometry|undefined;
  const hit=c.geometry.some(g=>{
   const shape=enemyActiveGeometry(g,step,c.stepElapsed);
   if(swept&&g.origin==='caster'){
    const back=clamp(((g.x-player.x)*swept.x+(g.z-player.z)*swept.z)/lengthSquared,0,1);
    shape.x=g.x-swept.x*back;shape.z=g.z-swept.z*back;
    if(enemyContains(shape,player)&&this.host.visible(shape,player)){contact=shape;return true;}
    return false;
   }
   if(!enemyContains(shape,player)||!this.host.visible(g,player))return false;
   if(g.kind==='fan'&&step.waveThicknessMetres!==undefined)waveFront=shape;
   return true;
  });
  if(!hit)return;
  if(!step.bossContactWidth&&step.selfMove?.mode==='charge'&&distance(e,player)>Math.max(1,enemyHurtRadius(e)+.32))return;
  c.hitSteps.push(c.stepIndex);e.struck=true;
  this.strikePlayer(e,step,c.castId,c.stepIndex,{
   ...(contact?{contact:point(contact),contactRadius:contact.radius}:{}),...(waveFront?{waveFront}:{})});
 }
 private strikePlayer(e:EnemyState,step:EnemyAttackStep,castId:string,stepIndex:number,extra:Record<string,unknown>,moveId=e.combat?.moveId){
  const value=impactDamage(scale(e,step.baseDamage),e,moveId,stepIndex);
  const previousStepHitId=step.bossFollowUp?.allowHitDuringPreviousStepProtection?`${castId}:${stepIndex-1}`:undefined;
  if(this.host.hurt(value,e.id,step.baseDamage>=18,step.element,false,`${castId}:${stepIndex}`,previousStepHitId)){
   extendBossRage(e,this.s.time);
   this.event('enemy_attack_hit',e,{value,element:step.element,targetId:'player',castId,stepIndex,...extra});
  }
 }
 private launchWaves(e:EnemyState,step:EnemyAttackStep,c:EnemyMoveState){
  const travel=step.waveTravel!;
  for(const g of c.geometry){
   if(g.kind!=='fan'||!this.host.visible(e,g))continue;
   const geometry={...g,radius:travel.radiusMetres};
   const wave:ActiveEnemyWave={ownerId:e.id,moveId:c.moveId,castId:c.castId,stepIndex:c.stepIndex,stepId:step.id,
    startedAt:this.s.time,duration:travel.duration,elapsed:0,geometry,front:enemyActiveGeometry(g,step,0),
    step,nearRadius:g.radius,hit:false};
   this.travelingWaves.push(wave);
   this.hitWave(e,wave);
  }
 }
 private hitWave(e:EnemyState,wave:ActiveEnemyWave){
  const player=this.s.player;
  if(wave.hit||!enemyContains(wave.front,player)||!this.host.visible(wave.geometry,player))return;
  // A roll, shield or evasion consumes this wave's only contact opportunity.
  wave.hit=true;
  const c=e.combat;
  if(c?.castId===wave.castId&&c.stepIndex===wave.stepIndex){
   c.hitSteps.push(wave.stepIndex);
   e.struck=true;
  }
  this.strikePlayer(e,wave.step,wave.castId,wave.stepIndex,{
   moveId:wave.moveId,angle:wave.geometry.angle,geometry:[wave.geometry],waveFront:wave.front},wave.moveId);
 }
 advanceWaves(){
  if(!this.travelingWaves.length)return;
  const s=this.s;
  this.travelingWaves=this.travelingWaves.filter(wave=>{
   const owner=s.enemies.find(e=>e.id===wave.ownerId);
   if(!owner||owner.hp<=0||bossDisengaged(owner,s.player)||wave.elapsed>=wave.duration)return false;
   const {geometry,nearRadius,step,duration}=wave;
   const age=s.time-wave.startedAt;
   if(age<0)return false;
   wave.elapsed=age+1e-8>=duration?duration:age;
   const start=geometry.innerRadius;
   const radius=wave.elapsed<=step.active?start+(nearRadius-start)*(wave.elapsed/step.active):
    nearRadius+(geometry.radius-nearRadius)*((wave.elapsed-step.active)/(duration-step.active));
   wave.front=waveAtRadius(geometry,start,radius,step.waveThicknessMetres);
   this.hitWave(owner,wave);
   return true;
  });
 }
 private projectiles(e:EnemyState,step:EnemyAttackStep){
  const c=this.ensure(e),p=step.projectile!,port=c.geometry.find(g=>g.origin==='arenaPoint');
  const base=port??c.geometry.find(g=>g.origin==='caster')??e;
  if(!port&&distance(base,e)>.001&&!this.host.visible(e,base))return;
  const heading=(port||p.trackLaunch)&&distance(base,c.target)>.001?aim(base,c.target):e.targetAngle;
  for(let i=0;i<p.count;i++){
   const spread=p.count===1?0:(i/(p.count-1)-.5)*p.spreadDegrees*Math.PI/180;
   const q:ProjectileState={id:this.host.id('enemyProjectile'),kind:p.kind==='crossbow'?'crossbow':'flame',...point(base),
    angle:heading+spread,speed:p.speed,remaining:p.range,damage:scale(e,step.baseDamage),owner:'enemy',weapon:p.kind,
    hits:[],leg:'out',returning:false,charged:false,pierce:1,age:0,enemyId:e.id,enemyMoveId:c.moveId,
    enemyCastId:c.castId,enemyStepIndex:c.stepIndex,enemyElement:p.element,enemyStatus:p.status,enemyRadius:p.radius,
    ...(step.bossThrowWeapon?{enemyWeaponHand:step.bossThrowWeapon}:{}),
    ...(p.trackLaunch?{origin:point(base),target:point(c.target)}:{})};
   this.s.projectiles.push(q);
   this.event('enemy_projectile',e,{projectileId:q.id,from:point(base),angle:q.angle,range:p.range,element:p.element,
    ...(q.enemyWeaponHand?{hand:q.enemyWeaponHand}:{})});
  }
 }
 steerProjectile(q:ProjectileState,dt:number){
  if(!q.enemyId||!q.enemyMoveId||q.enemyStepIndex===undefined)return;
  const owner=this.s.enemies.find(e=>e.id===q.enemyId);
  const homing=owner&&enemyProfile(owner)?.attacks[q.enemyMoveId]?.steps[q.enemyStepIndex]?.projectile?.homing;
  if(!homing)return;
  const turn=homing.turnRadiansPerSecond*dt;
  q.angle+=clamp(delta(aim(q,this.s.player),q.angle),-turn,turn);
 }
 projectileHit(q:ProjectileState){
  const player=this.s.player,hp=player.hp,shield=player.shield;
  const owner=this.s.enemies.find(e=>e.id===q.enemyId);
  const damage=impactDamage(q.damage,owner,q.enemyMoveId,q.enemyStepIndex);
  const landed=this.host.hurt(damage,q.enemyId??q.id,q.damage>=18,q.enemyElement??'physical',false,q.id);
  if(!landed)return;
  if(q.enemyStatus)this.applyStatus(q.enemyStatus,q.enemyId??q.id);
  const combat=owner?.combat;
  if(owner)extendBossRage(owner,this.s.time);
  const pull=owner?enemyProfile(owner)?.attacks[q.enemyMoveId??'']?.steps[q.enemyStepIndex??-1]?.projectile?.pullMetres:undefined;
  if(owner&&pull&&player.hp<hp&&combat&&combat.castId===q.enemyCastId&&combat.stepIndex===q.enemyStepIndex&&owner.phase==='active'){
   const length=Math.min(pull,Math.max(0,distance(player,owner)-enemyHurtRadius(owner)-.52));
   if(length>0)this.pulls.set(combat,{angle:aim(player,owner),speed:length/.18,remaining:.18});
   if(!combat.hitSteps.includes(combat.stepIndex))combat.hitSteps.push(combat.stepIndex);
  }
  this.host.emit('enemy_attack_hit',undefined,{enemyId:q.enemyId,moveId:q.enemyMoveId,castId:q.enemyCastId,
   stepIndex:q.enemyStepIndex,projectileId:q.id,angle:q.angle,element:q.enemyElement,value:damage,
   shielded:shield>player.shield&&hp===player.hp,targetId:'player'});
 }
 returnWeapon(q:ProjectileState){
  const side=q.enemyWeaponHand,owner=side&&this.s.enemies.find(e=>e.id===q.enemyId);
  if(!side||!owner?.combat||owner.hp<=0||owner.bossReturning)return;
  this.event('enemy_weapon_return',owner,{hand:side,at:point(q),projectileId:q.id,moveId:q.enemyMoveId,castId:q.enemyCastId,stepIndex:q.enemyStepIndex});
 }
 private canSupport(e:EnemyState,ally:EnemyState,radius:number){return ally.id!==e.id&&ally.hp>0&&combatGroup(ally)===combatGroup(e)&&distance(e,ally)<=radius&&this.host.visible(e,ally);}
 private hasSupportTarget(e:EnemyState,attack:EnemyAttackDef){return attack.steps.some(step=>step.support&&this.s.enemies.some(ally=>this.canSupport(e,ally,step.support!.radius)));}
 private support(e:EnemyState,step:EnemyAttackStep){const support=step.support!,selected=this.s.enemies.filter(n=>this.canSupport(e,n,support.radius)).sort((a,b)=>distance(e,a)-distance(e,b)||a.id.localeCompare(b.id)).slice(0,support.maxAffected);for(const ally of selected){const c=this.ensure(ally);if(support.effect==='nextWindupReduction'){c.hasteUntil=this.s.time+support.duration;c.hasteSeconds=support.hasteSeconds??.1;c.minWindup=support.minWindup??.65;}else {c.rallyUntil=this.s.time+support.duration;this.s.combat.buffs[`aggro:${ally.id}`]=this.s.time+support.duration;}this.event('enemy_status',e,{status:support.effect,targetId:ally.id,duration:support.duration,value:support.hasteSeconds??0});}}
 private canPlaceBarriers(e:EnemyState,c:EnemyMoveState,step:EnemyAttackStep){
  if(c.geometry.length!==step.geometry.length)return false;
  const testMove=(from:Point,to:Point,radius:number)=>{
   const probe=point(from);
   this.host.move(probe,{x:to.x-from.x,z:to.z-from.z},radius);
   return distance(probe,to)<.04;
  };
  if(c.geometry.some(g=>g.kind!=='circle'||!this.host.visible(e,g)||!testMove(c.target,g,g.radius)))return false;
  const width=step.zone?.escapeWidthMetres??2,heading=e.targetAngle;
  const forward=direction(heading,2.8),side=direction(heading+Math.PI/2,width/2-.32);
  return [-1,0,1].every(n=>{
   const start={x:c.target.x+side.x*n,z:c.target.z+side.z*n};
   return testMove(c.target,start,.32)&&testMove(start,{x:start.x+forward.x,z:start.z+forward.z},.32);
  });
 }
 private clipZone(e:EnemyState,geometry:EnemyResolvedGeometry[]){return geometry.filter(g=>this.host.visible(e,g)).filter(g=>{if(g.kind!=='line'&&g.kind!=='rectangle')return true;const length=g.length,steps=Math.max(1,Math.ceil(length/.15));let reach=0;for(let i=1;i<=steps;i++){const d=length*i/steps,offset=direction(g.angle,d),target={x:g.x+offset.x,z:g.z+offset.z};if(!this.host.visible(g,target))break;reach=d;}g.length=reach;return reach>.05;});}
 private anchorPoint(e:EnemyState,g:EnemyResolvedGeometry|undefined,a:EnemyAttackableAnchor):Point|undefined{const front=a.placement==='casterFront',origin=front?point(e):point(g??e),angle=front?e.targetAngle:g?.angle??e.targetAngle;let reach=front?a.offsetMetres??.8:g&&(g.kind==='line'||g.kind==='rectangle')?(a.placement==='zoneCenter'?g.length/2:g.length):0;
 const clear=(p:Point)=>this.host.visible(origin,p)&&[{x:p.x+a.radius,z:p.z},{x:p.x-a.radius,z:p.z},{x:p.x,z:p.z+a.radius},{x:p.x,z:p.z-a.radius},...[-1,1].flatMap(x=>[-1,1].map(z=>({x:p.x+x*a.radius,z:p.z+z*a.radius})))].every(corner=>this.host.visible(origin,corner)&&this.host.visible(p,corner));
 for(;reach>=-1e-8;reach-=.15){const offset=direction(angle,Math.max(0,reach)),candidate={x:origin.x+offset.x,z:origin.z+offset.z};if(clear(candidate))return candidate;}return clear(origin)?origin:undefined;}
 private spawnHazard(e:EnemyState,step:EnemyAttackStep,zone?:EnemyAttackStep['zone'],anchor?:EnemyAttackableAnchor){const c=this.ensure(e),a=anchor??zone?.attackableAnchor,geometries=zone?this.clipZone(e,clone(c.geometry)):clone(c.geometry),g=geometries[0];if(zone&&!geometries.length)return false;const at=a?this.anchorPoint(e,g,a):point(g??e);if(!at)return false;if(zone){const existing=this.hazards().filter(h=>h.ownerId===e.id&&h.remaining>0&&!h.expiresWithStep);while(existing.length>=zone.maxActivePerOwner){existing.shift()!.remaining=0;}}
 const h:EnemyHazardState={id:this.host.id('enemyHazard'),ownerId:e.id,profileId:enemyProfile(e)!.id,moveId:c.moveId,castId:c.castId,stepIndex:c.stepIndex,x:at.x,z:at.z,geometry:geometries,remaining:zone?.duration??step.windup+step.active,tick:zone?.tickInterval??0,interval:zone?.tickInterval??1,ticks:0,maxTicks:zone?.maxTicks??0,damage:scale(e,zone?.tickBaseDamage??0),element:zone?.element??step.element,status:zone?.status,hitOnce:zone?.hitOncePerTarget??false,hit:false,hp:a?.hp??0,maxHp:a?.hp??0,radius:a?.radius??0,anchorKind:a?.kind,interruptOwner:a?.interruptOwner??false,expiresWithStep:a?.expiresWithStep??false};this.hazards().push(h);this.event('enemy_zone',e,{id:h.id,at:point(h),geometry:clone(h.geometry),duration:h.remaining,element:h.element,anchorKind:h.anchorKind,anchorHp:h.hp,anchorRadius:h.radius});return true;}
 /** Pair displacement with its own substep. A rendered frame can end with
  * a shorter substep, so the next tick's duration is not a valid sample. */
 observePlayerMovement(before:Point,dt:number){
  const player=this.s.player,dx=player.x-before.x,dz=player.z-before.z;
  const factor=dt>0&&Math.hypot(dx,dz)<=this.playerRunSpeed*1.35*dt?1/dt:0;
  this.playerVelocity.x=dx*factor;this.playerVelocity.z=dz*factor;
 }
 tick(dt:number){
  this.alertPacks();for(const enemy of this.s.enemies)if(enemy.bossHome)this.leash(enemy);const b=this.s.combat.buffs;if((b.enemyBurnUntil??0)+1e-8>=this.s.time&&this.s.time+1e-8>=(b.enemyBurnNext??0)){this.host.hurt(b.enemyBurnDamage,'enemyBurn',false,'fire',true);b.enemyBurnNext+=1;}
 for(const h of this.hazards()){h.remaining-=dt;h.tick-=dt;if(h.remaining< -1e-8||h.maxHp>0&&h.hp<=0||!h.maxTicks||h.hitOnce&&h.hit||h.damage<=0&&!h.status)continue;const inside=h.geometry.some(g=>enemyContains(g,this.s.player)&&this.host.visible(g,this.s.player));if(inside&&(h.hitOnce||h.tick<=1e-8)&&h.ticks<h.maxTicks){h.hit=true;h.ticks++;h.tick=h.interval;const damage=impactDamage(h.damage,this.s.enemies.find(e=>e.id===h.ownerId),h.moveId,h.stepIndex);const landed=damage<=0||this.host.hurt(damage,h.id,false,h.element,true);if(landed&&h.status)this.applyStatus(h.status,h.ownerId);if(landed)this.host.emit('enemy_attack_hit',undefined,{enemyId:h.ownerId,moveId:h.moveId,castId:h.castId,stepIndex:h.stepIndex,targetId:'player',value:damage,element:h.element,hazardId:h.id});}}
 this.s.enemyHazards=this.hazards().filter(h=>h.remaining>0&&!(h.maxHp>0&&h.hp<=0));}
 applyStatus(status:EnemyStatusDef,source:string){const b=this.s.combat.buffs;if(status.kind==='slow'){const previous=(b.enemySlowUntil??0)>this.s.time?b.enemySlowPercent??0:0;b.enemySlowUntil=Math.max(b.enemySlowUntil??0,this.s.time+status.seconds);b.enemySlowPercent=Math.max(previous,status.percent);}else {const e=this.s.enemies.find(e=>e.id===source);b.enemyBurnUntil=this.s.time+status.seconds;b.enemyBurnNext=this.s.time+1;b.enemyBurnDamage=e?scale(e,status.baseDamagePerSecond):status.baseDamagePerSecond;}this.host.emit('enemy_status',undefined,{enemyId:source,targetId:'player',status:status.kind,duration:status.seconds,value:status.kind==='slow'?status.percent:status.baseDamagePerSecond});}
 playerMoveMultiplier(){return (this.s.combat.buffs.enemySlowUntil??0)>this.s.time?1-Math.min(.8,this.s.combat.buffs.enemySlowPercent??0):1;}
 anchors(){return this.hazards().filter(h=>h.remaining>0&&h.maxHp>0&&h.hp>0);}
 movementBarriers(){
  return this.hazards().flatMap(h=>h.remaining>0&&ENEMY_COMBAT_PROFILES[h.profileId]?.attacks[h.moveId]?.steps[h.stepIndex]?.zone?.blocksMovement?h.geometry:[]);
 }
 damageAnchor(id:string,damage:number,action:string){const h=this.anchors().find(h=>h.id===id);if(!h||damage<=0)return false;h.hp=Math.max(0,h.hp-Math.round(damage));this.host.emit('enemy_anchor_hit',undefined,{id:h.id,at:point(h),value:Math.round(damage),action,enemyId:h.ownerId});if(h.hp<=0){h.remaining=0;this.host.emit('enemy_anchor_broken',undefined,{id:h.id,at:point(h),enemyId:h.ownerId});const owner=this.s.enemies.find(e=>e.id===h.ownerId);if(h.interruptOwner&&owner?.combat?.castId===h.castId&&owner.hp>0){const step=ENEMY_COMBAT_PROFILES[h.profileId]?.attacks[h.moveId]?.steps[h.stepIndex];owner.phase='stagger';owner.phaseTime=(h.expiresWithStep?step?.attackableAnchor:step?.zone?.attackableAnchor)?.interruptSeconds??.6;}}this.host.changed();return true;}
 dangerAt(p:Point){
  return this.travelingWaves.some(w=>!w.hit&&enemyContains({...w.geometry,innerRadius:w.front.innerRadius},p)&&this.host.visible(w.geometry,p))||
   this.hazards().some(h=>h.remaining>0&&h.maxTicks>0&&(h.damage>0||h.status)&&h.geometry.some(g=>enemyContains(g,p)));
 }
 reset(){this.s.enemyHazards=[];this.travelingWaves=[];this.paths.clear();this.nextPackAlert=0;this.playerVelocity.x=0;this.playerVelocity.z=0;}
 static restore(e:EnemyState){
  const p=enemyProfile(e),c=e.combat;
  if(p?.route==='profile'&&c&&(e.phase==='windup'||e.phase==='active')){
   completedBossSteps.delete(c);
   if(e.phase==='windup'&&c.windupHp!==undefined)c.queuedMoveId=c.moveId;
   const attack=p.attacks[c.moveId];
   if(attack)settleBossCooldowns(c,p,attack);
   delete c.bossNextStartAt;
   e.phase='recovery';e.phaseTime=.5;c.moveId='';c.geometry=[];c.windupHp=undefined;
   guardContacts.delete(c);
   if(p.bossTactics)c.telegraphGeometry=[];
  }
 }
}

/** Persisted moves must reference the current authored profile. */
const enemyNumber=(n:unknown,a=0,b=1e10):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
const enemyPoint=(p:Point)=>!!p&&enemyNumber(p.x,-5000,5000)&&enemyNumber(p.z,-5000,5000);
function validEnemyStatus(status:EnemyStatusDef|undefined){return status===undefined||!!status&&enemyNumber(status.seconds,0,30)&&(status.kind==='slow'?enemyNumber(status.percent,0,1)&&Object.keys(status).every(k=>['kind','percent','seconds'].includes(k)):status.kind==='burn'&&enemyNumber(status.baseDamagePerSecond,0,1000)&&Object.keys(status).every(k=>['kind','baseDamagePerSecond','seconds'].includes(k)));}
export function validateEnemyCombat(e:EnemyState,time=1e10){const p=enemyProfile(e),fail=()=>{throw new Error('无效的敌人招式存档');};
 if(e.bossHome!==undefined&&(!p?.bossEncounter||!enemyPoint(e.bossHome)))return fail();
 if(e.bossReturning!==undefined&&(e.bossReturning!==true||!e.bossHome||e.hp<=0||e.phase!=='approach'||e.combat!==undefined))return fail();
 const c=e.combat;if(c===undefined)return;
 if(c?.lastMoveId!==undefined&&(!(p?.bossEncounter||p?.bossTactics)||typeof c.lastMoveId!=='string'||!Object.prototype.hasOwnProperty.call(p.attacks,c.lastMoveId)))return fail();
 if(c?.consecutiveMoves!==undefined&&(!p?.bossTactics||!Number.isInteger(c.consecutiveMoves)||!enemyNumber(c.consecutiveMoves,1,2)))return fail();
 if(c?.bossGroupCooldowns!==undefined&&(!p?.bossTactics||!c.bossGroupCooldowns||typeof c.bossGroupCooldowns!=='object'||Array.isArray(c.bossGroupCooldowns)||Object.entries(c.bossGroupCooldowns).some(([group,remaining])=>!['signature','movement','fireMark'].includes(group)||!enemyNumber(remaining,0,120))))return fail();
 if(c?.bossReleasedGroups!==undefined&&(!p?.bossTactics||!Array.isArray(c.bossReleasedGroups)||c.bossReleasedGroups.length>2||c.bossReleasedGroups.some(group=>group!=='movement'&&group!=='fireMark')))return fail();
 const hasCadence=!!p?.bossTactics?.startIntervals;
 if(c?.finalTriggered!==undefined&&(c.finalTriggered!==true||!p?.bossEncounter?.finalPhase&&!hasCadence))return fail();
 if(c.bossCastPhase!==undefined&&(!hasCadence||![0,1,2].includes(c.bossCastPhase)))return fail();
 if(c.bossPendingPhase!==undefined&&(!hasCadence||![1,2].includes(c.bossPendingPhase)))return fail();
 if(c.bossLastStartAt!==undefined&&(!hasCadence||!enemyNumber(c.bossLastStartAt,0,time)))return fail();
 if(c.bossNextStartAt!==undefined&&(!hasCadence||!enemyNumber(c.bossNextStartAt,0,time+5)))return fail();
 if(c.bossOpeningOnly!==undefined&&(!hasCadence||c.bossOpeningOnly!==true||c.stepIndex!==0))return fail();
 if(c.bossSignatureNeedsFiller!==undefined&&(!hasCadence||c.bossSignatureNeedsFiller!==true))return fail();
 if(c.bossRage!==undefined&&(!rageDefinition(p)||!c.bossRage||!enemyNumber(c.bossRage.maximumAt,0,time+8)||
  !enemyNumber(c.bossRage.until,0,c.bossRage.maximumAt)))return fail();
 if(c?.windupHp!==undefined&&(!enemyNumber(c.windupHp,1,e.maxHp)||!p?.attacks[c.moveId]?.steps[c.stepIndex]?.selfHealFraction))return fail();
 if(!p||!c||typeof c.moveId!=='string'||c.moveId!==''&&!p.attacks[c.moveId]||typeof c.castId!=='string'||c.castId.length>200||!Number.isInteger(c.stepIndex)||c.stepIndex<0||c.stepIndex>20||!enemyNumber(c.stepElapsed,0,30)||!enemyPoint(c.origin)||!enemyPoint(c.target)||typeof c.locked!=='boolean'||typeof c.halfTriggered!=='boolean'||!Array.isArray(c.hitSteps)||c.hitSteps.length>20||c.hitSteps.some(n=>!Number.isInteger(n)||n<0||n>20)||!Array.isArray(c.geometry)||c.geometry.length>12||!c.cooldowns||Object.entries(c.cooldowns).some(([id,v])=>!p.attacks[id]||!enemyNumber(v,0,120))||c.queuedMoveId!==undefined&&(typeof c.queuedMoveId!=='string'||!p.attacks[c.queuedMoveId]))return fail();
 if(c.telegraphGeometry!==undefined&&(!Array.isArray(c.telegraphGeometry)||c.telegraphGeometry.length>12))return fail();for(const g of [...c.geometry,...c.telegraphGeometry??[]])if(!validEnemyGeometry(g))return fail();for(const v of [c.hasteUntil,c.rallyUntil,c.guardOpenUntil])if(v!==undefined&&!enemyNumber(v,0,Math.min(1e10,time+60)))return fail();if(c.hasteSeconds!==undefined&&!enemyNumber(c.hasteSeconds,0,1)||c.minWindup!==undefined&&!enemyNumber(c.minWindup,0,5)||c.moveId&&c.stepIndex>=p.attacks[c.moveId].steps.length)return fail();
}
export function validEnemyGeometry(g:EnemyResolvedGeometry){return !!g&&['fan','rectangle','circle','ring','line','none'].includes(g.kind)&&['caster','lockedTarget','arenaPoint'].includes(g.origin)&&enemyPoint(g)&&enemyNumber(g.angle,-16,16)&&enemyNumber(g.radius,0,100)&&enemyNumber(g.innerRadius,0,g.radius)&&enemyNumber(g.width,0,100)&&(g.startWidth===undefined||((g.kind==='rectangle'||g.kind==='line')&&enemyNumber(g.startWidth,0,g.width)))&&enemyNumber(g.length,0,100)&&enemyNumber(g.angleDegrees,0,360)&&enemyNumber(g.gapAngle,0,360)&&enemyNumber(g.gapDirection,-360,360);}
export function validateEnemyHazards(value:unknown,enemies?:EnemyState[]){const fail=()=>{throw new Error('无效的敌人区域存档');};if(!Array.isArray(value)||value.length>200)return fail();for(const h of value as EnemyHazardState[]){const attack=ENEMY_COMBAT_PROFILES[h?.profileId]?.attacks[h?.moveId],step=attack?.steps[h?.stepIndex],anchor=h?.expiresWithStep?step?.attackableAnchor:step?.zone?.attackableAnchor,owner=enemies?.find(e=>e.id===h?.ownerId);if(!h||typeof h.id!=='string'||h.id.length>200||typeof h.ownerId!=='string'||h.ownerId.length>200||typeof h.castId!=='string'||h.castId.length>200||!Number.isInteger(h.stepIndex)||!step||!step.zone&&!anchor||!enemyPoint(h)||!Array.isArray(h.geometry)||h.geometry.length>12||!h.geometry.every(validEnemyGeometry)||!enemyNumber(h.remaining,0,30)||!enemyNumber(h.maxHp,0,1000)||!enemyNumber(h.hp,0,h.maxHp)||h.maxHp!==(anchor?.hp??0)||!enemyNumber(h.radius,0,5)||h.radius!==(anchor?.radius??0)||h.anchorKind!==anchor?.kind||!enemyNumber(h.damage,0,10000)||!enemyNumber(h.tick,-30,30)||!enemyNumber(h.interval,.01,30)||!Number.isInteger(h.ticks)||!Number.isInteger(h.maxTicks)||h.ticks<0||h.maxTicks<0||h.maxTicks>100||h.ticks>h.maxTicks||typeof h.hit!=='boolean'||typeof h.hitOnce!=='boolean'||typeof h.interruptOwner!=='boolean'||typeof h.expiresWithStep!=='boolean'||!['physical','fire','lightning','arcane'].includes(h.element)||!validEnemyStatus(h.status)||enemies&&(!owner||enemyProfile(owner)?.id!==h.profileId))return fail();}}
export function validateEnemyProjectile(q:ProjectileState,enemies:EnemyState[]){
 if(q.enemyId===undefined)return;
 const e=enemies.find(e=>e.id===q.enemyId),p=e&&enemyProfile(e),attack=p?.attacks[q.enemyMoveId??''];
 const step=attack?.steps[q.enemyStepIndex??-1],def=step?.projectile;
 if(!e||p?.route!=='profile'||!step||!def||q.owner!=='enemy'||typeof q.enemyCastId!=='string'||!q.enemyCastId||
  q.enemyCastId.length>200||!Number.isInteger(q.enemyStepIndex)||q.speed!==def.speed||q.enemyRadius!==def.radius||
  !enemyNumber(q.damage,0,10000)||q.remaining>def.range+.001||q.enemyElement!==def.element||
  q.enemyWeaponHand!==step.bossThrowWeapon||
  q.kind!==(def.kind==='crossbow'?'crossbow':'flame')||
  JSON.stringify(q.enemyStatus)!==JSON.stringify(def.status)||!validEnemyStatus(q.enemyStatus))throw new Error('无效的敌人弹体存档');
 if(Math.abs(q.damage-scale(e,step.baseDamage))>.001)throw new Error('无效的敌人弹体存档');
}
