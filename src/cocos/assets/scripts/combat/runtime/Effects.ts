import {WarriorSkillEffects} from './WarriorSkillEffects';
import {BowEffects} from './BowEffects';
import {ReturningFalcon} from './ReturningFalcon';
import {PlayerEchoes} from './PlayerEchoes';
import {Camera,Node,Material,MeshRenderer,ParticleSystem,Burst,Vec3,Quat,GradientRange,CurveRange,director,Director} from 'cc';
import {ManagedLine as Line} from '../../shared/assets/ManagedLine';
import {BASIC_ATTACK,type GameSession,type ProjectileState} from '../../core/GameSession';
import {meleeCombo} from '../common/MeleeCombo';
import {drawMeleeSweep,drawMeleeContact,type MeleeVfxHost} from './MeleeSkillEffects';
import type {CombatSkillEvent,GameEvent,Point} from '../../core/Contracts';
import {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {VfxAssets,VfxKind,type VfxLineStyle,type VfxLineTaper,constant,vfxColor} from '../../shared/assets/VfxAssets';
import {NativeSkillVfx,type SkillPreview} from './NativeSkillVfx';
import {NativeEnemyVfx} from './NativeEnemyVfx';
import type {CreateBossVisuals} from './BossVisuals';
import {BossArenaBoundary} from './BossArenaBoundary';
import {BossGroundEffects} from './BossGroundEffects';
import {FEEDBACK_PALETTE} from '../../shared/ui/FeedbackPalette';
import {MeleeBladeSurfaces} from '../../actors/runtime/MeleeBladeSurfaces';
import {SkillFireSprites} from './SkillFireSprites';
import {ThunderGroundAura} from './ThunderGroundAura';
import {ThunderContactLights} from './ThunderContactLights';
import {ThunderArcField} from './ThunderArcField';
import {THUNDER_COLORS,isThunderColor,ARROW_COLORS,drawThunderDart,drawThunderDartContact} from './SkillEnergyStrokes';
import {actionReleaseAt,type PlayerPresentation} from '../../actors/runtime/PlayerActionPresentation';
import {COMBAT_SKILLS} from '../../data/combat/PureSkills';
import {weaponCombatFamily} from '../../progression/common/CombatLoadouts';
import {SkillAimIndicators} from './SkillAimIndicators';
import {drawSpellCast} from './SpellCastEffects';
import {UnifiedShieldEffects} from './UnifiedShieldEffects';
import {FireMageEffects} from './FireMageEffects';
import {FireFieldEffects} from './FireFieldEffects';
import {enemyProfile} from '../common/EnemyCombat';

type Emitter={kind:VfxKind;node:Node;system:ParticleSystem;life:number;until:number;key?:string;touched:boolean;color?:string};
type Body={kind:string;node:Node;key?:string;touched:boolean;playerArrow?:boolean};
type Path={points:Vec3[];time:number;weapon:string;family?:string};
type RibbonItem={node:Node;line:Line;points:Vec3[];centre:Vec3;width?:number;taper?:VfxLineTaper;color?:string;alpha?:number};
type RibbonPool={items:RibbonItem[];used:number};
export interface AttackRangePreview {rangeMetres:number;angle:number;valid:boolean;angleDegrees?:number;target?:Point;}
const TAU=Math.PI*2;
const BASIC_FIRE_COMET_SIZE=.48;
function expireContacts<T extends {start:number}>(contacts:T[],now:number,lifetime:number):void {
 let kept=0;
 for(const contact of contacts)if(now-contact.start<lifetime)contacts[kept++]=contact;
 contacts.length=kept;
}
const smooth=(value:number)=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const colors={steel:'#e1f2fa',danger:'#f39b99',locked:'#f38883',arcane:'#91dfff',seal:'#c9a1f4',prayer:'#f3d69c',valid:'#83d9e9',invalid:'#f58d96'};

/** Visuals observe authoritative state/events. Cocos ParticleSystem owns
 * simulation/fading and Line owns ribbons. Neither participates in hit tests. */
export class Effects {
 private emitters:Emitter[]=[];private loops=new Map<string,Emitter>();private lines:RibbonItem[]=[];private lineIndex=0;
 private readonly linePools=new Map<Material,RibbonPool>();
 private bodies:Body[]=[];private paths=new Map<string,Path>();private actionCues=new Set<string>();private fireCues=new Set<string>();private phases=new Map<string,string>();
 private now=0;private lastTime=-1;private area='';private root:Node;private skills:NativeSkillVfx;private warrior:WarriorSkillEffects;private enemies:NativeEnemyVfx;private blades:MeleeBladeSurfaces;private fireSprites:SkillFireSprites;private groundThunder:ThunderGroundAura;private thunderContacts:ThunderContactLights;private thunderField:ThunderArcField;
 private details:{points:Vec3[];color:string;width:number;alpha:number;style?:VfxLineStyle}[]=[];
 private playerSource?:()=>PlayerPresentation|undefined;
 private handCast?:{key:string;actionId:string;family:'FIR'|'THU';facing:number;progress:number;releaseAge:number;ultimate:boolean;basic:boolean};
 private readonly pendingSpellProjectiles:ProjectileState[]=[];
 private syncSpellHand(){
  if(this.disposed)return;
  const cast=this.handCast,projectiles=this.pendingSpellProjectiles.length>0;
  if(!cast&&!projectiles)return;
  const lateFire=this.nativePlayer&&cast?.family==='FIR';
  // Gather and release every native fire skill from this frame's final palm,
  // after animation, locomotion and camera updates, rather than moving an
  // already drawn charge from the previous pose to the new one.
  const source=cast?this.playerSource?.():undefined,hand=source&&(source.castHand??source.hand);
  if(cast&&source?.actionId===cast.actionId&&hand){
   if(lateFire&&!cast.basic)this.fireMage.charge(hand,cast.facing,cast.progress,cast.releaseAge);
   else if(lateFire)drawSpellCast(this.fireSprites,this.thunderField,cast.key,cast.family,hand,cast.facing,cast.progress,cast.releaseAge,cast.ultimate,this.reducedMotion,cast.basic);
   else if(cast.family==='FIR')this.fireSprites.followCharge(cast.key,hand);
  }
  // Airborne spells keep their release anchor once they have left the hand.
  for(const projectile of this.pendingSpellProjectiles){this.renderingProjectile=projectile;this.projectile(projectile);}
  this.renderingProjectile=undefined;this.pendingSpellProjectiles.length=0;
  if(projectiles||lateFire){this.fireMage.end();this.fireSprites.end();this.thunderField.end();this.endEmitters();}
  if(cast?.family==='THU'&&source?.actionId===cast.actionId&&hand)this.thunderField.followHand(cast.key,hand);
 }
 private aimIndicators?:SkillAimIndicators;
 private bossBoundaries?:BossArenaBoundary;
 private falcon?:ReturningFalcon;
 private readonly bow:BowEffects;
 private meleeHost:MeleeVfxHost;private lowMotion=false;
 private basicTrails:{id:string;p:Point;angle:number;stage:number;start:number}[]=[];
 private fireContacts:{id:string;p:Point;start:number}[]=[];
 private thunderBasicContacts:{id:string;p:Point;start:number}[]=[];
 private fireFamily=false;
 private thunderFamily=false;
 private levelUpPendingArea='';
 private readonly fireMage:FireMageEffects;
 private readonly playerEchoes?:PlayerEchoes;
 private shields:UnifiedShieldEffects;
 private readonly fireDirection=new Vec3();
 private readonly taperedLine=Array.from({length:9},()=>new Vec3());
 private readonly echoTip:Point={x:0,z:0};
 private readonly echoGround=new Vec3();
 private meleeContacts:{id:string;p:Point;angle:number;stage:number;start:number}[]=[];
 set reducedMotion(value:boolean){this.lowMotion=value;this.skills.reducedMotion=value;this.fireSprites.reducedMotion=value;this.enemies.reducedMotion=value;this.shields.reducedMotion=value;this.fireMage.reducedMotion=value;}
 get reducedMotion(){return this.lowMotion;}
 private projectileOffsets=new Map<string,Vec3>();private projectileRanges=new Map<string,number>();private renderingProjectile:ProjectileState|undefined;
 private volleyWarmup:Promise<void>|null=null;private disposed=false;
 setPlayerPresentationSource(source:()=>PlayerPresentation|undefined){this.playerSource=source;}
 setBossPaintedPointSource(source:(id:string,name:string)=>Vec3|undefined){this.enemies.paintedPoint=source;}
 private wardHands(){
  const source=this.playerSource?.();if(!source)return;
  const palm=source.castHand??source.hand,wrist=source.castWrist??palm,view=this.battleCamera?.node.forward;
  // Keep the wrist mark readable when the torso overlaps the far arm in the
  // battle camera. Depth bias preserves its projected attachment position.
  return view?{wrist:Vec3.scaleAndAdd(new Vec3(),wrist,view,-.32),palm:Vec3.scaleAndAdd(new Vec3(),palm,view,-.32)}:{wrist,palm};
 }
 constructor(readonly world:SceneBuilder,private readonly flatCamera?:Camera,private readonly nativePlayer=false,private readonly battleCamera:Camera|undefined=flatCamera,createBossVisuals?:CreateBossVisuals){this.root=new Node('CombatVFX');world.root.addChild(this.root);if(battleCamera)this.playerEchoes=new PlayerEchoes(this.root,battleCamera,p=>world.height(p),(from,to)=>world.visible(from,to)&&!world.navigation.blocked(to,.15),this.drawSwordEcho);this.area=world.area.id;this.warrior=new WarriorSkillEffects(this.root,battleCamera,(x,z)=>world.height({x,z}));this.fireMage=new FireMageEffects(this.root,battleCamera,p=>world.height(p),(a,b,fromGround,toGround,clear)=>(clear||world.visible(a,b,fromGround,toGround))&&Math.abs((fromGround??world.height(a))-(toGround??world.height(b)))<1.2,()=>world.groundProjectionVersion,(origin,center,radius)=>world.groundFootprintClear(origin,center,radius));this.shields=new UnifiedShieldEffects(this.root,p=>this.playerAt(p,UnifiedShieldEffects.centerHeight),nativePlayer?undefined:flatCamera);this.blades=new MeleeBladeSurfaces(this.root,flatCamera);this.groundThunder=new ThunderGroundAura(this.root,p=>world.height(p));this.thunderContacts=new ThunderContactLights(this.root,flatCamera);this.thunderField=new ThunderArcField(this.root,(p,h)=>this.at(p,h));this.fireSprites=new SkillFireSprites(this.root,battleCamera,p=>world.height(p),(a,b)=>world.visible(a,b)&&Math.abs(world.height(a)-world.height(b))<1.2);const host={warriorUltimate:(key:string,p:Point,a:number,rank:number,elapsed:number)=>this.warrior.ultimate(key,this.playerAt(p,0),a,rank,elapsed),warriorSweep:(key:string,p:Point,a:number,r:number,span:number,stage:number,t:number,alpha:number)=>this.warrior.draw(key+':stage:'+stage,this.playerAt(p,1.02),a,r,span,.2,alpha,t),warriorContact:(key:string,p:Point,a:number,strength:number,t:number)=>this.warrior.contact(key,this.playerAt(p,.85),a,strength,t),warriorCross:(key:string,p:Point,a:number,length:number,t:number,alpha:number)=>this.warrior.cross(key,this.playerAt(p,1.02),a,length,t,alpha),warriorPulse:(key:string,p:Point,a:number,t:number,alpha:number,iron=false)=>this.warrior.pulse(key,this.playerAt(p,1.02),a,t,alpha,iron,this.playerSource?.()?.hand),fireMage:this.fireMage,thunderBeam:(key:string,points:readonly Vec3[],width:number,alpha:number,role?:'launch'|'chain'|'launchDetail'|'chainDetail'|'accent')=>this.thunderField.addBeam(key,points,width,alpha,role),thunderField:(key:string,points:readonly Point[],rank:number,alpha:number,pulse:number)=>this.thunderField.draw(key,points,rank,alpha,pulse),thunderContact:(key:string,center:Vec3,rank:number,alpha:number,time:number)=>this.thunderContacts.draw(key,center,rank,alpha,time),visible:(a:Point,b:Point)=>world.visible(a,b)&&Math.abs(world.height(a)-world.height(b))<1.2,thunderGround:(key:string,p:Point,radius:number,alpha:number,phase:number)=>this.groundThunder.draw(key,p,radius,alpha,phase),at:(p:Point,h?:number)=>this.at(p,h),line:(p:Vec3[],c:string,w?:number,a?:number,t?:VfxLineTaper,style?:VfxLineStyle)=>this.line(p,c,w,a,t,style),detailLine:(points:Vec3[],color:string,width=.02,alpha=140,style?:VfxLineStyle)=>{if(this.details.length<160)this.details.push({points,color,width,alpha,style});},burst:(k:VfxKind,p:Point,h:number,n:number,s?:number,c?:string,a?:number)=>this.burst(k,p,h,n,s,c,a),loop:(key:string,k:VfxKind,p:Point,h:number,s?:number,c?:string)=>this.loop(key,k,p,h,s,c),body:(p:ProjectileState)=>this.body(p),projectileAt:(p:ProjectileState,h:number)=>this.projectileAt(p,h),playerHand:()=>this.playerSource?.()?.hand,playerCastHand:()=>{const source=this.playerSource?.();return source?.castHand??source?.hand;},playerWardHands:()=>this.wardHands(),blade:(key:string,p:Point,height:number,angle:number,radius:number,span:number,width:number,alpha:number,progress:number,normal?:Vec3)=>this.blades.draw(key,this.playerAt(p,height),angle,radius,span,width,alpha,progress,normal),slash:(key:string,start:Vec3,end:Vec3,width:number,alpha:number,progress:number)=>this.blades.drawSlash(key,start,end,width,alpha,progress),fireProjectile:(projectile:ProjectileState,rank:number)=>this.drawFireProjectile(projectile,rank),firePlume:(key:string,p:Point,height:number,size:number,time:number,alpha:number)=>this.fireSprites.drawPlume(key,this.at(p,height),size,time,alpha),fireSprite:(key:string,p:Point,height:number,width:number,tall:number,phase:number,alpha:number)=>this.fireSprites.draw(key,this.renderingProjectile===p?this.projectileAt(this.renderingProjectile,height):this.at(p,height),width,tall,phase,Math.round(alpha*255)),fireRibbon:(key:string,p:Point,width:number,depth:number,angle:number,time:number,alpha:number,origin?:Point,cooling?:number)=>this.fireSprites.drawRibbon(key,this.at(p,.03),width,depth,angle,time,Math.round(alpha*255),origin,cooling),fireVolume:(key:string,p:Point,radius:number,rank:number,progress:number,alpha:number,angle?:number,age?:number,duration?:number)=>this.fireSprites.drawVolume(key,radius<1.1?this.at(p,.85):new Vec3(p.x,this.world.height(p)+.045,p.z),radius,rank,progress,Math.round(alpha*255),this.now,angle,age,duration)};this.meleeHost=host;this.bow=new BowEffects(this.root,battleCamera);this.skills=new NativeSkillVfx(host,this.bow);this.enemies=new NativeEnemyVfx(host,world,this.root,flatCamera,createBossVisuals);director.on(Director.EVENT_BEFORE_DRAW,this.syncSpellHand,this);}
 static preload(){return Promise.all([VfxAssets.preload(),MeleeBladeSurfaces.preload(),UnifiedShieldEffects.preload(),BossGroundEffects.preload()]);}
 private preparedFamily='';
 async prepareShaders(point:Point,game?:GameSession){await Promise.all([VfxAssets.prepareShaders(this.world.root,this.at(point,.9),this.world.mesh('cylinder')),this.shields.prepare(this.playerAt(point,UnifiedShieldEffects.centerHeight)),game?this.prepareEquipment(game):Promise.resolve(),game?this.enemies.prepare(game):Promise.resolve()]);}
 /** Create bounded native pools while the loading/equipment UI is still up.
  * Reusing them removes first-volley component/material allocation spikes.
  * Counts, particle profiles, paths and gameplay are identical at emission.
  */
 async prepareEquipment(game:GameSession):Promise<void>{
  if(this.disposed)return;
  const s=game.state,count=s.enemies.filter(e=>e.hp>0).length,family=weaponCombatFamily(s.equipment.weapon,s.combat);
  const bossAppearances=this.world.area.enemies.map(enemy=>enemyProfile(enemy)?.bossAppearance);
  const bossFire=bossAppearances.some(appearance=>appearance?.fireField);
  const bossSprites=bossAppearances.some(appearance=>appearance?.fireSprites);
  if(this.preparedFamily!==family){
   this.clear();this.warrior.destroy();this.warrior=new WarriorSkillEffects(this.root,this.battleCamera,(x,z)=>this.world.height({x,z}));this.blades.destroy();this.fireSprites.destroy();this.groundThunder.destroy();
   this.blades=new MeleeBladeSurfaces(this.root,this.flatCamera);this.fireSprites=new SkillFireSprites(this.root,this.battleCamera,p=>this.world.height(p),(a,b)=>this.world.visible(a,b)&&Math.abs(this.world.height(a)-this.world.height(b))<1.2);this.groundThunder=new ThunderGroundAura(this.root,p=>this.world.height(p));
   this.fireSprites.reducedMotion=this.lowMotion;this.preparedFamily=family;this.volleyWarmup=undefined;
   // Bosses and the player share fire assets across weapon changes.
   if(family!=='WAR'){this.playerEchoes?.detachSwordTextures();WarriorSkillEffects.disposeAssets();}
   if(family!=='FIR'){
    if(!bossSprites)SkillFireSprites.dispose();
    if(!bossFire&&!bossSprites)FireFieldEffects.dispose();
    this.fireMage.destroy();FireMageEffects.dispose();
   }
   if(family!=='THU')ThunderGroundAura.dispose();
   if(family!=='BOW'){this.falcon?.destroy();this.falcon=undefined;}
  }
  if(family==='FIR')await Promise.all([SkillFireSprites.preload(),FireMageEffects.preload()]);else if(family==='THU')await Promise.all([ThunderGroundAura.preload(),ThunderArcField.preload()]);else if(family==='WAR'){
   await Promise.all([MeleeBladeSurfaces.preload(),WarriorSkillEffects.preload()]);
   if(this.disposed||this.preparedFamily!==family)return;
   this.warrior.prepare();
  }
  if(family!=='FIR'){
   if(bossSprites)await SkillFireSprites.preload();
   else if(bossFire)await FireFieldEffects.preload();
  }
  if(this.disposed||family!=='BOW'||this.preparedFamily!==family)return;
  if(this.battleCamera){
   this.bow.prepare();
   this.falcon??=new ReturningFalcon(this.root,this.battleCamera);
   await this.falcon.prepare();
  }
  if(this.disposed||this.preparedFamily!==family||count<4)return;
  await (this.volleyWarmup??(this.volleyWarmup=this.warmVolleyPools(Math.min(32,Math.max(12,count*3)))));
 }
 // Wind, flashes and impact sparks share the bow mesh. Only the
 // instanced physical arrows still need one pooled body per projectile.
 private async warmVolleyPools(count:number){
  let jobs=0;
  while(this.bodies.length<count&&!this.disposed){
   const body=this.createArrowBody();body.node.active=false;
   if(++jobs%4===0)await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
  }
 }
 /** Release shared masks only after all Effects instances are destroyed. */
 static dispose(){FireMageEffects.dispose();FireFieldEffects.dispose();BossGroundEffects.disposeAssets();UnifiedShieldEffects.dispose();VfxAssets.dispose();SkillFireSprites.dispose();MeleeBladeSurfaces.disposeAssets();WarriorSkillEffects.disposeAssets();ThunderGroundAura.dispose();ThunderArcField.dispose();}
 private at(p:Point,height=0){
  const base=new Vec3(p.x,this.world.height(p),p.z);
  // 2D人物的身高沿相机up展开，手部特效采用相同坐标，避免被世界Y投影压低。
  if(this.flatCamera){base.add(Vec3.multiplyScalar(new Vec3(),this.flatCamera.node.up,height));if(height>.25)base.add(Vec3.multiplyScalar(new Vec3(),this.flatCamera.node.forward,-.055));return base;}
  base.y+=height;return base;
 }
 private playerAt(p:Point,height:number):Vec3{return this.nativePlayer?new Vec3(p.x,this.world.height(p)+height,p.z):this.at(p,height);}
 private projectileAt(p:ProjectileState,height:number):Vec3 {
  const base=p.owner==='player'?this.playerAt(p,height):this.at(p,height),straightShot=!!this.flatCamera&&p.kind==='arrow'||p.owner==='player'&&(p.skillId==='FIR_01'||p.kind==='staff'&&!p.skillId&&(this.fireFamily||this.thunderFamily));
  if(p.owner!=='player'||p.child||p.returning||p.chainOrigin||!straightShot&&p.age>=.14)return base;
  let offset=this.projectileOffsets.get(p.id);
  if(!offset&&p.age<=.08){
   const source=this.playerSource?.();
   if(source&&(!p.castId||source.actionId===p.castId)){
    const origin=p.from??{x:p.x-Math.sin(p.angle)*p.speed*p.age,z:p.z-Math.cos(p.angle)*p.speed*p.age};
    const palm=p.skillId&&/^(FIR|THU)_/.test(p.skillId)||p.kind==='staff'&&!p.skillId&&(this.fireFamily||this.thunderFamily);
    offset=(palm?source.castHand??source.hand:source.hand).clone();
    // All airborne effects use their visible head as the hand anchor.

    offset.subtract(this.playerAt(origin,height));this.projectileOffsets.set(p.id,offset);
    if(straightShot){
     const full=p.remaining+p.speed*p.age,target=p.skillId==='FIR_01'?p.feedbackTarget:undefined;
     const aim=target?(target.x-origin.x)*Math.sin(p.angle)+(target.z-origin.z)*Math.cos(p.angle):full;
     this.projectileRanges.set(p.id,Math.max(.35,Math.min(full,aim)));
    }
   }
  }
  const intercept=p.kind==='arrow'?this.enemies.arrowIntercept(p):undefined;
  if(intercept){
   const sin=Math.sin(p.angle),cos=Math.cos(p.angle);
   const collision=this.playerAt({x:p.x+sin*intercept.distance,z:p.z+cos*intercept.distance},height);
   const travelled=p.age*p.speed,progress=Math.min(1,travelled/Math.max(.01,travelled+intercept.distance));
   if(offset)base.add(Vec3.multiplyScalar(new Vec3(),offset,1-progress));
   // Shift just the rendered arrow and trail to the blade. The flat collision
   // ray, its timing and the guard's contact ledger stay in the simulation.
   const correction=intercept.blade.subtract(collision);
   correction.x-=sin*.38;correction.z-=cos*.38;
   return base.add(correction.multiplyScalar(progress));
  }
  if(offset){
   // Arrows and elemental bolts fly from the fixed release socket to
   // the authoritative ray endpoint, without the old .14s hand easing.
   const t=Math.max(0,Math.min(1,straightShot?p.age*p.speed/(this.projectileRanges.get(p.id)??1):p.age/.14));
   base.add(Vec3.multiplyScalar(new Vec3(),offset,straightShot?1-t:1-t*t*(3-2*t)));
  }
  return base;
 }
 private acquire(kind:VfxKind):Emitter|undefined{
  let e=this.emitters.find(e=>e.kind===kind&&!e.key&&e.until<=this.now);
  if(!e){if(this.emitters.length>=96){const idle=this.emitters.findIndex(e=>!e.key&&e.until<=this.now);if(idle<0)return;this.emitters[idle].node.destroy();this.emitters.splice(idle,1);}const native=VfxAssets.emitter(kind,this.root);e={kind,...native,until:0,touched:false};this.emitters.push(e);}
  e.node.active=true;e.node.setScale(1,1,1);e.node.setRotationFromEuler(0,0,0);e.system.stop();VfxAssets.reset(e.system,kind);e.color=undefined;return e;
 }
 private burst(kind:VfxKind,p:Point,height:number,count:number,scale=1,color?:string,angle=0){
  const e=this.acquire(kind);if(!e)return;e.node.setPosition(this.at(p,height));e.node.setScale(scale,scale,scale);constant(e.system.startRotationZ,angle);
  if(color)e.system.startColor.color=vfxColor(color,kind==='slash'?170:220);const burst=new Burst();burst.time=0;burst.repeatCount=1;constant(burst.count,count);e.system.bursts=[burst];constant(e.system.rateOverTime,0);e.system.duration=Math.max(1,e.life+.1);e.system.loop=false;e.system.play();e.until=this.now+e.life+.08;return e;
 }
 private loop(key:string,kind:VfxKind,p:Point,height:number,scale=1,color?:string){
  let e=this.loops.get(key);const starting=!e;
  if(!e){e=this.acquire(kind);if(!e)return;e.key=key;this.loops.set(key,e);}
  e.touched=true;
  const position=this.renderingProjectile===p?this.projectileAt(this.renderingProjectile,height):this.at(p,height);
  if(!Vec3.strictEquals(e.node.position,position))e.node.setPosition(position);
  const size=e.node.scale;if(size.x!==scale||size.y!==scale||size.z!==scale)e.node.setScale(scale,scale,scale);
  if(color&&e.color!==color){e.system.startColor.color=vfxColor(color,190);e.color=color;}
  if(starting)e.system.play();
  return e;
 }
 private line(points:Vec3[],color:string,width=.035,alpha=200,taper:VfxLineTaper=false,style?:VfxLineStyle){
  if(points.length<2||this.lineIndex>=160)return;this.lineIndex++;
  // Native Line evaluates its width curve ONLY at supplied path vertices.
  // A two-point tapered slash otherwise samples two zero-width ends and its
  // entire hot blade vanishes. Supply interior samples for the actual profile.
  if(taper&&points.length===2){
   const a=points[0],b=points[1],samples=this.taperedLine;
   for(let i=0;i<samples.length;i++)Vec3.lerp(samples[i],a,b,i/8);
   points=samples;
  }
  // The same pooled Line can be a warning, a soft halo, or a bright core on
  // successive frames. Always restore its material AND sorting priority.
  const hex=color.toLowerCase(),electric=isThunderColor(hex)||['#2679ff','#72afff','#316dff','#367cff','#e8f7ff','#718dff'].includes(hex);
  const resolved=style??(electric&&width>=.19?'glow':[THUNDER_COLORS.core,THUNDER_COLORS.flare,'#72afff','#e8f7ff'].includes(hex)?'core':'solid');
  const material=VfxAssets.lineMaterial(resolved,electric);
  let pool=this.linePools.get(material);if(!pool){pool={items:[],used:0};this.linePools.set(material,pool);}
  let item=pool.items[pool.used];
  if(!item){
   // Preserve native material instances between frames. Rebinding Line's
   // shared material clones passes and allocates uniform buffers again.
   // At the existing160-node bound, lend an unused slot from another group.
   if(this.lines.length>=160)for(const donor of this.linePools.values())if(donor!==pool&&donor.items.length>donor.used){item=donor.items.pop()!;break;}
   if(!item&&this.lines.length<160){item=this.createRibbon(material);item.node.active=true;}
   if(!item)return;
   pool.items.push(item);
  }
  pool.used++;
  // Configure before onLoad, avoiding a default-trail material/PSO that the
  // actual ribbon immediately replaces. Native geometry and styling stay equal.
  if(item.line.lineMaterial!==material)item.line.lineMaterial=material;
  const warning=hex===FEEDBACK_PALETTE['telegraph.windup'].toLowerCase()||hex===FEEDBACK_PALETTE['telegraph.active'].toLowerCase()||['#f39b99','#f38883','#f58d96','#d57963','#ffb365','#ffd09a'].includes(hex);
  item.line.priority=warning?3:resolved==='glow'?0:resolved==='core'?2:1;
  item.node.active=true;
  // Line.onEnable rebinds Line.texture, which otherwise resets a pooled
  // material to null. The 3.8.8 getter incorrectly declares this setter null.
  const texture=VfxAssets.lineTexture(resolved);if(item.line.texture!==texture)Reflect.set(item.line,'texture',texture);
  // World-space geometry bypasses the node matrix; native sorting still uses
  // its transform, so keep that transform at the actual ribbon centre.
  const stored=item.points,centre=item.centre;
  let geometryChanged=stored.length!==points.length;
  for(let i=0;!geometryChanged&&i<points.length;i++)geometryChanged=!Vec3.strictEquals(stored[i],points[i]);
  if(geometryChanged){
   centre.set(0,0,0);
   for(let i=0;i<points.length;i++){
    const position=points[i];
    (stored[i]??=new Vec3()).set(position);centre.add(position);
   }
   stored.length=points.length;
   centre.multiplyScalar(1/points.length);
  }
  if(!Vec3.strictEquals(item.node.worldPosition,centre))item.node.setWorldPosition(centre);
  const widthChanged=item.taper!==taper||item.width!==width;
  if(widthChanged){
   if(taper){
    item.line.width.mode=CurveRange.Mode.Curve;
    const end=taper==='tail'?width*.62:.001;
    item.line.width.spline.assignSorted([[0,{value:.001}],[.18,{value:width*.5}],[.5,{value:width}],[.82,{value:Math.max(end,width*.5)}],[1,{value:end}]]);
   }
   else constant(item.line.width,width);
   item.taper=taper;item.width=width;
  }
  const colorChanged=item.color!==color;
  if(colorChanged){item.line.color.mode=GradientRange.Mode.Color;item.line.color.color.fromHEX(color);item.color=color;}
  if(geometryChanged||widthChanged||colorChanged||item.alpha!==alpha){
   // The native setter rebuilds and uploads the ribbon, including width and color.
   item.line.color.color.a=alpha;item.alpha=alpha;item.line.positions=stored;
  }
 }
 private createRibbon(material:Material):RibbonItem {
  const node=new Node('VFX:Ribbon');node.active=false;this.root.addChild(node);const line=node.addComponent(Line);line.lineMaterial=material;line.worldSpace=true;
  const item={node,line,points:[],centre:new Vec3()};this.lines.push(item);return item;
 }
 private circle(p:Point,radius:number,color:string,width=.035,alpha=200,start=0,length=TAU,height=.055){
  const points:Vec3[]=[];const n=Math.max(8,Math.ceil(32*length/TAU));for(let i=0;i<=n;i++){const a=start+length*i/n,q={x:p.x+Math.sin(a)*radius,z:p.z+Math.cos(a)*radius};points.push(this.at(q,height));}this.line(points,color,width,alpha);
 }
 private local(p:Point,angle:number,side:number,forward:number,height=.055){const q={x:p.x+Math.cos(angle)*side+Math.sin(angle)*forward,z:p.z-Math.sin(angle)*side+Math.cos(angle)*forward};return this.at(q,height);}
 private createArrowBody():Body {
   const node=new Node('Projectile:arrow');this.root.addChild(node);const body:Body={kind:'arrow',node,touched:false,playerArrow:false};this.bodies.push(body);
   // The same opaque shaft/head/feather meshes share native instanced passes.
   // Creator 3.8.8's world-transform shader retains inverse-scale normals.
   const part=(name:string,mesh:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string,rx=0)=>{const n=new Node(name);node.addChild(n);n.setPosition(x,y,z);n.setScale(sx,sy,sz);n.setRotationFromEuler(rx,0,0);const r=n.addComponent(MeshRenderer);r.mesh=this.world.mesh(mesh);r.setSharedMaterial(VfxAssets.solid(color,true),0);};
   part('Steel shaft','cylinder',0,0,0,.035,.62,.035,'#bcc5cd',90);part('Steel broadhead','cone',0,0,.36,.11,.18,.035,'#dbe3e9',90);part('Fletching','cone',0,0,-.25,.10,.18,.035,'#dcd0af',90);
   return body;
 }
 private body(p:ProjectileState){
  let body=this.bodies.find(b=>b.key===p.id);
  if(!body){body=this.bodies.find(b=>b.kind==='arrow'&&!b.key);if(!body&&this.bodies.length<64)body=this.createArrowBody();if(!body)return;body.key=p.id;}
  body.touched=true;body.node.active=true;const height=1.05;
  // Player and enemy shots reuse this pool; restore the right shared materials
  // whenever ownership changes, keeping enemy crossbow bolts in steel.
  const playerArrow=p.owner==='player'&&p.kind==='arrow';
  if(body.playerArrow!==playerArrow){
   const palette=playerArrow?[ARROW_COLORS.halo,ARROW_COLORS.flash,ARROW_COLORS.body]:['#bcc5cd','#dbe3e9','#dcd0af'];
   body.node.children.forEach((part,i)=>part.getComponent(MeshRenderer)?.setSharedMaterial(VfxAssets.solid(palette[i],true),0));body.playerArrow=playerArrow;
  }
  // Slightly strengthen the existing player arrow silhouette for phone readability.
  const arrowWidth=p.owner==='player'?(p.skillId?.startsWith('BOW_')?1.42:1.06):1;body.node.setScale(arrowWidth,arrowWidth,1);
  const position=this.projectileAt(p,height);body.node.setPosition(position);
  if(this.flatCamera){
   // Point the existing +Z arrow mesh along its rendered flight, including
   // the calibrated hand outlet, rather than leaving its nose at a skew.
   const step=.05,next={...p,x:p.x+Math.sin(p.angle)*step,z:p.z+Math.cos(p.angle)*step,age:p.age+step/Math.max(.01,p.speed),remaining:p.remaining-step};
   const axis=this.projectileAt(next,height).subtract(position);
   if(axis.lengthSqr()>.000001)body.node.setRotation(Quat.rotationTo(new Quat(),new Vec3(0,0,1),axis.normalize()));
  }else body.node.setRotationFromEuler(0,p.angle*180/Math.PI,0);
  // The visible steel point is +Z, whereas Node.forward is local -Z.
  if(playerArrow)return Vec3.scaleAndAdd(new Vec3(),position,body.node.forward,-.43);
 }
 private projectile(p:ProjectileState){
  if(this.enemies.projectile(p,this.now))return;
  if(this.skills.projectile(p,this.now))return;
  const height=1.05;
  if(p.kind==='arrow'||p.kind==='crossbow')this.body(p);
  if(p.owner==='player'&&p.kind==='staff'&&!p.skillId&&this.thunderFamily){
   const center=this.projectileAt(p,height),direction=new Vec3(Math.sin(p.angle),0,Math.cos(p.angle));
   const offset=this.projectileOffsets.get(p.id),range=this.projectileRanges.get(p.id);
   if(offset&&range)direction.subtract(offset.clone().multiplyScalar(1/range));
   drawThunderDart(this.thunderField,p.id,center,direction,p.age*p.speed*direction.length(),this.now,this.lowMotion);
   return;
  }
  if(p.owner==='player'&&p.kind==='staff'&&this.fireFamily){
   const center=this.projectileAt(p,1.05);this.fireDirection.set(Math.sin(p.angle),0,Math.cos(p.angle));
   const offset=this.projectileOffsets.get(p.id),range=this.projectileRanges.get(p.id);
   if(offset&&range){this.fireDirection.x-=offset.x/range;this.fireDirection.y-=offset.y/range;this.fireDirection.z-=offset.z/range;}
   // Keep the incandescent head size; shorten only the wake. Its birth reads
   // actual travel distance so it cannot stretch backwards through the hand.
   this.fireSprites.drawBasicComet('basic:'+p.id,center,this.fireDirection,BASIC_FIRE_COMET_SIZE,this.now,p.age*p.speed,this.playerSource?.()?.castHand??this.playerSource?.()?.hand);
   return;
  }
  const spell=p.kind==='spell',staff=p.kind==='staff',kind:VfxKind=spell?(p.weapon==='T02'?'seal':p.weapon==='T03'?'prayer':'arcane'):staff?'charge':'arrowWake';
  const color=p.owner==='enemy'?colors.danger:spell?(p.weapon==='T02'?colors.seal:p.weapon==='T03'?colors.prayer:colors.arcane):staff?'#c8d4cd':p.charged?'#e8ddb2':colors.steel;
  this.loop('projectile:'+p.id,kind,p,height,staff?.55:p.charged?1.2:1,color);
  let path=this.paths.get(p.id);if(!path){path={points:[],time:this.now,weapon:p.weapon};this.paths.set(p.id,path);}path.time=this.now;path.points.unshift(this.projectileAt(p,height));path.points.length=Math.min(path.points.length,spell?9:p.charged?8:5);
  this.line(path.points,color,spell?.065:staff?.022:p.charged?.035:.017,p.owner==='enemy'?190:staff?120:160);
  if(spell)this.loop('projectileCore:'+p.id,'charge',p,height,.65,color);
 }
 private drawFireProjectile(projectile:ProjectileState,rank:number){
  const head=this.projectileAt(projectile,.85),travel=projectile.age*projectile.speed;
  this.fireDirection.set(Math.sin(projectile.angle),0,Math.cos(projectile.angle));
  const correction=this.projectileOffsets.get(projectile.id),range=this.projectileRanges.get(projectile.id);
  if(correction&&range&&travel<range)this.fireDirection.add3f(-correction.x/range,-correction.y/range,-correction.z/range);
  this.fireMage.projectile(head,this.fireDirection,rank,travel,projectile.skillId==='FIR_01');
 }
 private playerAction(game:GameSession){
  const s=game.state,a=s.action,p=s.player;if(!a)return;
  const def=COMBAT_SKILLS[a.skillId??''],release=actionReleaseAt(a),binding=this.playerSource?.(),motion=binding?.actionId===a.id?binding:undefined;
  const family=def?.style??(a.kind==='staff'?weaponCombatFamily(s.equipment.weapon,s.combat):undefined),color=family==='WAR'?colors.steel:family==='FIR'?'#ffb85b':family==='THU'?THUNDER_COLORS.body:family==='BOW'?ARROW_COLORS.body:family==='COM'?'#ecdfb3':a.kind==='staff'?'#c8d4cd':colors.arcane;
  const archery=a.kind==='bowAim'||a.kind==='bow'||family==='BOW'&&a.skillId!=='BOW_04';
  if(archery){
   if(!a.emitted||motion?.phase==='rearm'){
    const aim=a.kind==='bowAim',full=aim&&a.elapsed>=.8;
    const progress=aim?a.elapsed/.8:motion?.phase==='rearm'?.68:a.kind==='bow'?.5+.5*a.elapsed/.12:a.elapsed/Math.max(.001,release);
    this.bow.charge(motion?.castHand??motion?.hand??this.playerAt(p,1.1),motion?.bowAxis,a.angle,progress,full);
   }
   return;
  }
  const elemental=family==='FIR'||family==='THU',releaseAge=a.elapsed-release;
  if(elemental&&((!a.emitted&&releaseAge<0)||(a.emitted&&releaseAge>=0&&releaseAge<.12))){
   const hand=motion?.castHand??motion?.hand??this.playerAt(p,1.1);
   const cast=this.handCast={key:'cast:'+a.id,actionId:a.id,family,facing:a.angle,progress:a.elapsed/Math.max(.001,release),releaseAge:a.emitted?releaseAge:-1,ultimate:def?.type==='ultimate',basic:!def};
   if(!this.nativePlayer&&family==='FIR'&&!cast.basic)this.fireMage.charge(hand,cast.facing,cast.progress,cast.releaseAge);
   else if(!this.nativePlayer||family!=='FIR')drawSpellCast(this.fireSprites,this.thunderField,cast.key,family,hand,cast.facing,cast.progress,cast.releaseAge,cast.ultimate,this.reducedMotion,cast.basic);
  }
  const inWindup=motion?['prepare','raise','aim','rearm','channel'].includes(motion.phase??''):!a.emitted&&a.elapsed<release;
  if(!elemental&&inWindup&&(!!def||a.kind==='staff'||a.kind.startsWith('spell:'))){
   const loop=this.loop('player:charge:'+a.id,'charge',p,1.10,family==='WAR'?.30:.47,color);
   if(loop&&motion)loop.node.setWorldPosition(motion.hand);
  }
  const released=motion?motion.phase==='release'||motion.phase==='channel':a.elapsed>=release&&(a.kind==='sword'||a.emitted),beat=motion?.beat??0;
  const handCue=`hand:${a.id}:${beat}`;
  if(released&&!this.actionCues.has(handCue)){
   this.actionCues.add(handCue);
   if(!elemental&&a.kind!=='sword'&&a.kind!=='dash'&&a.kind!=='push'){
    const flash=this.burst('flash',p,1.10,1,family==='WAR'?.25:.32,color);
    if(flash&&motion)flash.node.setWorldPosition(motion.hand);
   }
  }
  if(a.kind==='push'&&a.elapsed>=.1&&!this.actionCues.has(a.id)){
   this.actionCues.add(a.id);this.burst('dust',{x:p.x+Math.sin(a.angle)*.7,z:p.z+Math.cos(a.angle)*.7},.3,10,.8);
  }else if(a.kind==='dash'&&a.elapsed>=.04&&!this.actionCues.has(a.id)){
   this.actionCues.add(a.id);this.burst('dust',p,.08,8,.8);
  }
  if(a.kind==='sword'&&a.elapsed>=release&&a.elapsed<release+.20){
   const key='basic-trail:'+a.id;let trail=this.basicTrails.find(q=>q.id===a.id);
   if(!trail&&!this.actionCues.has(key)){
    trail={id:a.id,p:{x:p.x,z:p.z},angle:a.angle,stage:a.comboStage??1,start:s.time-(a.elapsed-release)};
    this.basicTrails.push(trail);this.actionCues.add(key);
   }
   if(trail)trail.p={x:p.x,z:p.z};
  }
 }

 onEvents(events:readonly GameEvent[],game:GameSession):void{
  // A new event can create effects while a panel is open. Clear those once too.
  if(events.length)this.suspended=false;
  this.now=game.state.time;this.shields.onEvents(events,game);
  let skillContacts:Set<string>|undefined,blockedArrows:Set<string>|undefined;
  for(const event of events){
   if(event.type==='skill_hit')(skillContacts??=new Set()).add(`${event.castId}:${event.targetId}`);
   if(event.type==='block'&&event.family==='BOW')(blockedArrows??=new Set()).add(`${event.action}:${event.id}`);
  }
  for(const event of events){
   if(event.type==='level_up'){
    this.levelUpPendingArea=game.state.area;
    continue;
   }
   if(event.type==='campaign_battle'&&Array.isArray(event.enemies)){for(const id of event.enemies){const enemy=game.state.enemies.find(e=>e.id===id);if(enemy){this.burst('dust',enemy,.1,12,1.2);this.burst('flash',enemy,.2,1,.55,'#efb16d');}}continue;}
   if(event.type==='skill_segment'&&(event.skillId==='WAR_01'||event.skillId==='WAR_02'||event.skillId==='WAR_04')){
    const hit=event as CombatSkillEvent,key=`sword-echo:${hit.castId}:${hit.segment}`;
    if(!this.actionCues.has(key)){
     this.actionCues.add(key);
     this.playerEchoes?.swordStrike(hit.castId,hit.from,hit.angle??game.state.player.angle,hit.segment,this.now,event.skillId==='WAR_04'?'spin':event.skillId==='WAR_02'?'assault':'cross',this.lowMotion,hit.echoCount??1);
    }
   }
   if(event.type==='skill_hit'&&event.skillId==='WAR_02'){
    const hit=event as CombatSkillEvent;
    if(hit.to&&hit.targetId)this.playerEchoes?.assaultHit(hit.castId,hit.segment,hit.targetId,hit.to);
   }
   // One bow snap per emitted beat, even if a volley fans out to many
   // targets or a close arrow is already gone at the end of the frame.
   if(event.family==='BOW'&&(event.type==='projectile'&&event.kind==='arrow'&&event.owner==='player'||
      event.type==='skill_segment'&&event.projectileId&&event.phase!=='redirect'&&!event.child)){
    const key=`bow:${event.action??event.castId}:${event.segment??0}`;
    if(!this.actionCues.has(key)){
     this.actionCues.add(key);
     const source=this.playerSource?.(),grip=source?.castHand??source?.hand??this.playerAt(game.state.player,1.1);
     this.bow.release(grip,source?.bowAxis,Number(event.angle??game.state.player.angle),event.charged===true||event.skillId==='BOW_01'||event.skillId==='BOW_05'&&event.segment===2,this.now);
    }
   }
   if(this.skills.event(event,this.now))continue;
   if(this.enemies.event(event,game))continue;
   if(event.stepGuarded===true)continue;
   const enemy=event.id?game.state.enemies.find(e=>e.id===event.id):undefined,p=event.at??enemy??game.state.player;
   if(event.type==='growing_proc'){
    const kind=String(event.kind),color=kind.includes('thunder')?'#a5d8ff':kind==='fire'?'#f5a46a':'#f1ce87';
    if(kind==='shadow')this.burst('slash',p,.8,1,1.35,color,-Number(event.angle??0));
    else if(kind==='fire'){this.burst('ember',p,.3,12,.7,color);this.burst('flash',p,.4,1,.6,color);}
    else if(kind==='thunder'){this.burst('spark',p,.8,12,.8,color);this.burst('flash',p,.8,1,.6,color);}
    else this.burst('rune',p,.15,1,kind==='dawn'?1.3:.65,color);
    continue;
   }
   if(event.type==='area'){this.clear();this.area=game.state.area;continue;}
   if(event.type==='hit'&&event.source==='echo'){
    if(Number(event.hpLost)>0){
     const slot=Number(event.echoSlot),angle=Number(event.angle)||0;
     this.playerEchoes?.contact(String(event.action),slot,this.now);
     if(!this.lowMotion){
      // The crest can hit a close target before the travelling silhouette clears the caster.
      const ultimate=event.skillId==='WAR_05';
      this.burst(ultimate?'slash':'spark',p,.82,ultimate?1:3,ultimate?.65:.38,'#FCFDFF',angle+(ultimate?(slot-1)*.62:0));
     }
    }
    continue;
   }
   if(event.type==='hit'&&Number(event.hpLost)>0){
    if(Number(event.comboStage)>0){this.meleeContacts.push({id:String(event.action)+':'+event.id,p:{...p},angle:Number(event.angle)||0,stage:Number(event.comboStage),start:this.now});if(this.meleeContacts.length>12)this.meleeContacts.shift();continue;}
    if(event.family==='BOW'&&event.owner==='player'&&event.source!=='spell'){
     if(!event.skillId)this.skills.finishArrow(String(event.action),p,this.now);
     // The returning falcon and blocked shots have their own contact art.
     if(!blockedArrows?.has(`${event.action}:${event.id}`)&&event.skillId!=='BOW_06'){
      this.bow.impact(this.at(p,.87),Number(event.angle??0),event.charged===true||event.critical===true||event.skillId==='BOW_01',this.now);
     }
     continue;
    }
    // Generic damage still drives HUD/audio; the skill event owns its contact.
    if(skillContacts?.has(`${event.action}:${event.id}`))continue;
    if(event.action==='burn'){this.burst('ember',p,.18,2,.28);continue;}
    if(event.element==='FIR'||this.paths.get(String(event.action))?.family==='FIR'){
     this.fireContacts.push({id:String(event.action)+':'+event.id,p:{...p},start:this.now});if(this.fireContacts.length>12)this.fireContacts.shift();
     this.burst('ember',p,.65,5,.30);this.burst('fireCore',p,.65,1,.50);continue;
    }
    if(event.family==='THU'&&event.element==='THU'&&!event.skillId){
     this.thunderBasicContacts.push({id:String(event.action)+':'+event.id,p:{...p},start:this.now});if(this.thunderBasicContacts.length>12)this.thunderBasicContacts.shift();continue;
    }
    const spell=event.source==='spell',environment=event.source==='environment',weapon=this.paths.get(String(event.action))?.weapon??game.state.action?.kind.slice(6),identity:VfxKind=weapon==='T02'?'seal':weapon==='T03'?'prayer':'arcane',color=weapon==='T02'?colors.seal:weapon==='T03'?colors.prayer:colors.arcane;
    this.burst(environment?'ember':spell?identity:'spark',p,.9,environment?4:spell?5:4,event.critical===true?1.15:.7,spell?color:undefined);
    // The shared contact cue owns the short bright impact; avoid double flashes.
   }else if(event.type==='block'){this.burst('spark',p,1,6,.7);}
   else if(event.type==='hurt'){
    const shieldOnly=!(Number(event.hpLost)>0)&&Number(event.absorbed)>0,color=FEEDBACK_PALETTE[shieldOnly?'damage.absorbed':'damage.taken'];
    if(!shieldOnly)this.burst('dust',game.state.player,.15,this.lowMotion?2:5,.4,color);
    this.burst('spark',game.state.player,.85,this.lowMotion?2:4,.5,color);
   }
   else if(event.type==='explosion'){
    const scale=Number(event.radius??1.1)/1.1;this.burst('flame',p,.3,18,scale*1.15);this.burst('ember',p,.3,20,scale);this.burst('smoke',p,.4,9,scale);this.burst('dust',p,.1,10,scale);this.burst('flash',p,.5,1,scale*1.4);
   }else if(event.type==='stagger'||event.type==='guard_break'||event.type==='interrupt'){
    const color=FEEDBACK_PALETTE[event.type==='guard_break'?'state.ready':'status.control'];
    this.burst('spark',p,.85,this.lowMotion?2:6,.55,color);
    if(!this.lowMotion)this.burst('dust',p,.08,5,.55);
   }else if(event.type==='defeat'){this.burst('dust',p,.08,9,.85);}
   else if(event.type==='mark'){this.burst('rune',p,.075,1,.8,colors.seal);}
   else if(event.type==='evade'){
    this.burst('dust',game.state.player,.1,this.lowMotion?2:5,.5);
    if(event.timing===true)this.burst('spark',game.state.player,.65,this.lowMotion?2:5,.45,FEEDBACK_PALETTE['state.success']);
   }
   else if(event.type==='counter_ready'){this.burst('rune',p,.07,1,.9,colors.prayer);}
  }
 }
 /** Alias for callers that consume the authoritative event batch. */
 consume(events:readonly GameEvent[],game:GameSession){this.onEvents(events,game);}
 private readonly drawSwordEcho=(key:string,point:Point,ground:number,angle:number,move:number,age:number,opacity:number)=>{
  if(age>=.26||age<0&&this.lowMotion)return;
  const tip=this.echoTip;tip.x=point.x+Math.sin(angle)*.64;tip.z=point.z+Math.cos(angle)*.64;
  if(this.world.visible(point,tip,ground))this.warrior.echoCut(key,this.echoGround.set(point.x,ground,point.z),angle,move,age,opacity);
 };

 private suspended=false;
 suspend(){
  if(this.suspended)return;
  this.clear(true);
  this.suspended=true;
 }
 update(game:GameSession,preview?:SkillPreview,range?:AttackRangePreview){
  this.handCast=undefined;this.pendingSpellProjectiles.length=0;
  const s=game.state,family=weaponCombatFamily(s.equipment.weapon,s.combat);this.now=s.time;this.fireFamily=family==='FIR';this.thunderFamily=family==='THU';
  if(this.area!==s.area||s.time<this.lastTime){const levelUpPending=this.levelUpPendingArea===s.area&&s.time>=this.lastTime;this.clear();this.area=s.area;if(levelUpPending)this.levelUpPendingArea=s.area;}
  this.lastTime=s.time;if(s.status==='dead'||s.dialogue||s.dice.active){this.suspend();return;}
  this.suspended=false;
  this.lineIndex=0;for(const pool of this.linePools.values())pool.used=0;this.details.length=0;this.fireMage.begin();this.blades.begin();this.warrior.begin(this.now);this.warrior.reducedMotion=this.lowMotion;this.fireSprites.begin();this.groundThunder.begin();this.thunderContacts.begin();this.thunderField.begin();for(const e of this.emitters)e.touched=false;for(const b of this.bodies)b.touched=false;
  if(this.levelUpPendingArea===s.area){this.levelUpPendingArea='';this.burst('levelRing',s.player,.06,1,this.lowMotion?.7:1);this.burst('levelUp',s.player,.25,this.lowMotion?4:18);}
  this.bossBoundaries??=new BossArenaBoundary(this.root,point=>this.world.height(point));
  this.bossBoundaries.update(s.enemies,s.player);
  this.enemies.update(game);
  for(const enemy of s.enemies){
   if(enemy.hp<=0)continue;
   const previous=this.phases.get(enemy.id);if(enemy.phase==='active'&&previous==='windup'&&enemy.attackKind!=='shot'&&!this.enemies.handles(enemy)){
    if(enemy.attackKind==='charge')this.burst('dust',enemy,.1,9,1.1);
    else this.burst('slash',{x:enemy.x+Math.sin(enemy.targetAngle)*.55,z:enemy.z+Math.cos(enemy.targetAngle)*.55},.9,1,enemy.kind==='captain'?1.3:.8,'#cdbca4',-enemy.targetAngle);
   }
   if(previous!==enemy.phase)this.phases.set(enemy.id,enemy.phase);
   if(enemy.markedUntil>s.time&&!(s.combat?.statuses[enemy.id]?.hunterMarkUntil>s.time))this.circle(enemy,.37,colors.seal,.025,155);
   if(enemy.lightningUntil>s.time)this.loop('marked:'+enemy.id,'charge',enemy,1.25,.45,colors.arcane);
  }
  if(preview){this.aimIndicators??=new SkillAimIndicators(this.root,p=>this.world.height(p),this.flatCamera);this.aimIndicators.update(s.player,preview,range);}
  else this.aimIndicators?.clear();
  this.falcon?.begin();this.bow.begin(this.now,this.lowMotion);
  for(const projectile of s.projectiles){
   if(projectile.skillId==='BOW_06'&&this.falcon&&(projectile.falconTurnLeft!==undefined||projectile.leg==='back')){
    this.falcon.draw(projectile,this.playerAt(projectile,1.05),this.lowMotion);
    continue;
   }
   const handSpell=this.nativePlayer&&projectile.owner==='player'&&(projectile.skillId==='FIR_01'||projectile.kind==='staff'&&!projectile.skillId&&(this.fireFamily||this.thunderFamily));
   if(handSpell)this.pendingSpellProjectiles.push(projectile);
   else{this.renderingProjectile=projectile;this.projectile(projectile);}
  }this.falcon?.end();this.renderingProjectile=undefined;this.enemies.finishFrame();
  for(const id of this.projectileOffsets.keys())if(!s.projectiles.some(p=>p.id===id)){this.projectileOffsets.delete(id);this.projectileRanges.delete(id);}
  for(const fire of s.fireZones){
   this.loop('fire:'+fire.id,'flame',fire,.15,fire.radius);this.loop('embers:'+fire.id,'ember',fire,.2,fire.radius);this.loop('smoke:'+fire.id,'smoke',fire,.45,fire.radius);
   // Pausing clears native loops. Keep the one-shot cue independent of that pool.
   if(!this.fireCues.has(fire.id)){this.fireCues.add(fire.id);this.burst('scorch',fire,.025,1,fire.radius);}
   this.circle(fire,fire.radius,'#d7a16c',.022,90);
  }
  for(const id of this.fireCues)if(!s.fireZones.some(fire=>fire.id===id))this.fireCues.delete(id);
  for(const barrel of s.barrels)if(!barrel.exploded&&barrel.fuse>=0)this.loop('fuse:'+barrel.id,'ember',barrel,.86,.22);
  this.playerAction(game);this.warriorAction(game);this.skills.update(game);this.bow.end();this.shields.update(game);
  this.playerEchoes?.update(s,this.lowMotion);
  expireContacts(this.fireContacts,this.now,.32);
  for(const q of this.fireContacts)this.fireSprites.drawVolume('basic-hit:'+q.id,this.at(q.p,.9),.48,1,(this.now-q.start)/.32,235,this.now);
  expireContacts(this.thunderBasicContacts,this.now,.14);
  for(const q of this.thunderBasicContacts)drawThunderDartContact(this.thunderField,q.id,this.at(q.p,.95),this.now-q.start,this.lowMotion);
  expireContacts(this.basicTrails,this.now,.42);
  for(const q of this.basicTrails){const age=this.now-q.start,duration=q.stage===3?.42:.34;if(age>=duration)continue;
   drawMeleeSweep(this.meleeHost,'basic:'+q.id,q.p,q.angle,BASIC_ATTACK.sword.rangeMetres,BASIC_ATTACK.sword.angleDegrees*Math.PI/180,q.stage,age/duration,245);
  }
  expireContacts(this.meleeContacts,this.now,.18);
  for(const q of this.meleeContacts)drawMeleeContact(this.meleeHost,q.id,q.p,q.angle,meleeCombo(q.stage).strength,(this.now-q.start)/.18,this.lowMotion);
  this.blades.end();this.warrior.end();this.groundThunder.end();this.thunderContacts.end();
  if(!this.pendingSpellProjectiles.length&&!(this.nativePlayer&&this.handCast?.family==='FIR')){this.fireMage.end();this.fireSprites.end();this.thunderField.end();this.endEmitters();}
  for(const d of this.details)this.line(d.points,d.color,d.width,d.alpha,false,d.style);this.details.length=0;
  for(const b of this.bodies)if(!b.touched){b.key=undefined;b.node.active=false;}
  while(this.actionCues.size>192)this.actionCues.delete(this.actionCues.values().next().value!);
  for(const [id,path]of this.paths)if(this.now-path.time>.35)this.paths.delete(id);
  for(const pool of this.linePools.values())for(let i=pool.used;i<pool.items.length;i++)pool.items[i].node.active=false;
 }
 private endEmitters(){
  for(const e of this.emitters){if(e.key&&!e.touched){this.loops.delete(e.key);e.key=undefined;e.system.stopEmitting();e.until=this.now+e.life+.08;}if(!e.key&&e.until<=this.now&&e.node.active){e.system.stop();e.node.active=false;}}
 }
 private warriorAction(game:GameSession){
  const a=game.state.action;
  if(a?.skillId!=='WAR_04'&&a?.skillId!=='WAR_02')return;
  const cast=game.state.combat.casts.find(c=>c.id===a.id);if(!cast)return;
  if(a.skillId==='WAR_04')this.warrior.whirlwind('whirlwind:'+a.id,this.playerAt(game.state.player,0),a.angle,a.elapsed,actionReleaseAt(a),cast.rank.geometry?.radiusMetres??2.15);
  else if(a.skillId==='WAR_02'&&cast.rush&&cast.rush.elapsed<cast.rush.duration&&a.emitted)this.warrior.rush('rush:'+a.id,this.playerAt(cast.from,.18),this.playerAt(game.state.player,.18),a.angle,cast.rush.elapsed/cast.rush.duration);
 }
 clearAim(){this.aimIndicators?.clear();}
 /** Menus stop native simulation; retain cue history so resuming an action cannot replay its burst. */
 clear(preserveCues=false){this.bow.clear();this.falcon?.clear();this.suspended=false;this.bossBoundaries?.hide();if(!preserveCues)this.levelUpPendingArea='';this.handCast=undefined;this.pendingSpellProjectiles.length=0;this.aimIndicators?.clear();this.fireContacts=[];this.thunderBasicContacts=[];this.basicTrails=[];this.meleeContacts=[];this.playerEchoes?.clear(preserveCues);this.blades.clear();this.warrior.clear(preserveCues);this.fireSprites.clear();this.groundThunder.clear();this.thunderContacts.clear();this.thunderField.clear();this.skills.clear(preserveCues);this.shields.clear(preserveCues);this.fireMage.clear();this.enemies.clear(preserveCues);this.details=[];for(const e of this.emitters){e.system.stop();e.node.active=false;e.key=undefined;e.until=0;}for(const l of this.lines)l.node.active=false;for(const pool of this.linePools.values())pool.used=0;for(const b of this.bodies){b.node.active=false;b.key=undefined;}this.loops.clear();this.paths.clear();this.projectileOffsets.clear();this.projectileRanges.clear();this.renderingProjectile=undefined;if(!preserveCues){this.phases.clear();this.actionCues.clear();this.fireCues.clear();}this.lineIndex=0;}
 destroy(){director.off(Director.EVENT_BEFORE_DRAW,this.syncSpellHand,this);this.disposed=true;this.clear();this.bow.destroy();this.falcon?.destroy();this.playerEchoes?.destroy();this.shields.destroy();this.aimIndicators?.destroy();this.bossBoundaries?.destroy();this.enemies.destroy();this.blades.destroy();this.warrior.destroy();this.fireSprites.destroy();this.fireMage.destroy();this.groundThunder.destroy();this.thunderContacts.destroy();this.thunderField.destroy();this.root.destroy();this.emitters=[];this.lines=[];this.linePools.clear();this.bodies=[];}
}
