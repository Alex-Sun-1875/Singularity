import {FIRE_MAGE_PALETTE} from '../../shared/assets/FireMagePalette';
import {Camera,Color,Director,EffectAsset,Material,Mesh,MeshRenderer,Node,Quat,Vec3,Vec4,director,primitives,utils} from 'cc';
import {gameResources as resources} from '../../shared/assets/GameResources';
import type {GameSession} from '../../core/GameSession';
import type {GameEvent,Point} from '../../core/Contracts';
import {weaponCombatFamily} from '../../progression/common/CombatLoadouts';
import {WARRIOR_ULTIMATE} from '../../data/combat/WarriorUltimate';
import {ARROW_COLORS,THUNDER_COLORS} from './SkillEnergyStrokes';

type Family='WAR'|'BOW'|'FIR'|'THU';
const swatch=(hex:string,rimContrast=1)=>{
 const color=new Color().fromHEX(hex);
 return new Vec4(color.r/255,color.g/255,color.b/255,rimContrast);
};
const silver=WARRIOR_ULTIMATE.silver;
const SKINS:Record<Family,readonly [body:Vec4,highlight:Vec4,core:Vec4]>= {
 WAR:[swatch('#677b8a'),new Vec4(silver[0],silver[1],silver[2],1),swatch('#f3faff',1.9)],
 BOW:[swatch(ARROW_COLORS.halo),swatch(ARROW_COLORS.body),swatch(ARROW_COLORS.core)],
 FIR:[swatch(FIRE_MAGE_PALETTE.ember),swatch(FIRE_MAGE_PALETTE.flame),swatch(FIRE_MAGE_PALETTE.glint,1.28)],
 THU:[swatch(THUNDER_COLORS.body),swatch('#aabafd'),swatch(THUNDER_COLORS.core)],
};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};

/** One real 3D ellipsoid observes the player's actual shield state, including
 * equipment/passive grants. It never grants protection or changes combat rules.
 * All skins share a clear shell, rim treatment and timing. Front/rear passes
 * preserve native depth and do not write depth. */
export class UnifiedShieldEffects {
 // Lower the centre and extend only the lower hemisphere. The top stays at
 // 2.34m while the shell has useful width around the soles, rather than ending
 // at a narrow pole through the boots.
 static readonly centerHeight=1.0;
 private static effect:EffectAsset|undefined;
 private static pending:Promise<void>|undefined;
 private static revision=0;
 static preload():Promise<void>{
  if(this.pending)return this.pending;
  const revision=this.revision;
  this.pending=new Promise<void>((resolve,reject)=>{
   resources.load('vfx/production/shield-unified-v1',EffectAsset,(error,effect)=>{
    if(error){reject(new Error(`Unified shield material: ${error.message}`));return;}
    if(revision!==this.revision){reject(new Error('Unified shield load cancelled after disposal'));return;}
    effect.addRef();
    this.effect=effect;
    resolve();
   });
  }).catch(error=>{
   if(revision===this.revision)this.pending=undefined;
   throw error;
  });
  return this.pending;
 }
 /** Only after every owning Effects instance has been destroyed. */
 static dispose(){
  this.revision++;
  this.effect?.decRef();this.effect=undefined;
  this.pending=undefined;
 }

 readonly root:Node;
 private readonly mesh:Mesh;
 private readonly material:Material;
 private readonly renderer:MeshRenderer;
 private readonly state=new Vec4();private readonly hit=new Vec4(0,0,1,-1);private readonly motion=new Vec4(1,0,0,0);
 private readonly rotation=new Quat();private readonly inverse=new Quat();private readonly direction=new Vec3();
 private family:Family|undefined;
 private start=-Infinity;private until=-Infinity;private end=-Infinity;private lastTime=-Infinity;
 private amount=0;private active=false;private hitAt=-Infinity;private hitKey='';private disposed=false;
 private opacity=0;private broken=false;
 reducedMotion=false;

 constructor(parent:Node,private readonly anchor:(p:Point)=>Vec3,private readonly flatCamera?:Camera){
  if(!UnifiedShieldEffects.effect)throw new Error('UnifiedShieldEffects.preload must finish before creating shields');
  this.root=new Node('UnifiedPlayerShield');this.root.layer=parent.layer;this.root.active=false;parent.addChild(this.root);
  this.root.setScale(1.88,2.68,1.88);
  this.mesh=utils.createMesh(primitives.sphere(.5,{segments:24}));this.mesh.name='UnifiedShieldEllipsoid';
  this.material=new Material();this.material.name='ProjectProcedural:UnifiedShield';
  this.material.initialize({effectAsset:UnifiedShieldEffects.effect});
  this.renderer=this.root.addComponent(MeshRenderer);this.renderer.mesh=this.mesh;this.renderer.setSharedMaterial(this.material,0);
  this.renderer.priority=0;this.renderer.shadowCastingMode=0;this.renderer.receiveShadow=0;
 }
 /** Compile both transparent passes while the real loading screen is up. */
 async prepare(position:Vec3){
  if(this.disposed)return;
  this.root.setWorldPosition(position);this.state.set(1,0,0,0);this.material.setProperty('shieldState',this.state);this.root.active=true;
  await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
  if(!this.disposed)this.root.active=false;
 }
 private skin(family:Family){
  if(this.family===family)return;
  this.family=family;
  const [body,highlight,core]=SKINS[family];
  this.material.setProperty('shieldBody',body);
  this.material.setProperty('shieldHighlight',highlight);
  this.material.setProperty('shieldCore',core);
 }
 onEvents(events:readonly GameEvent[],game:GameSession){
  if(this.disposed)return;const s=game.state,p=s.player;
  for(const event of events){
   if(event.type!=='hurt'||!(Number(event.absorbed)>0))continue;
   const key=`${s.time}:${event.action??event.source??''}:${event.absorbed}`;
   if(key===this.hitKey)continue;this.hitKey=key;this.hitAt=s.time;
   const source=s.enemies.find(e=>e.id===event.source);
   // Hurt does not always have a directional source (e.g. environmental fire).
   // Use the player's forward contact only when that direction is unavailable.
   this.direction.set(source?source.x-p.x:Math.sin(p.angle),-.14,source?source.z-p.z:Math.cos(p.angle));
   if(this.direction.lengthSqr()<.01)this.direction.set(Math.sin(p.angle),-.14,Math.cos(p.angle));
   Quat.invert(this.inverse,this.root.worldRotation);Vec3.transformQuat(this.direction,this.direction,this.inverse);this.direction.normalize();
   this.hit.set(this.direction.x,this.direction.y,this.direction.z,0);
  }
 }
 update(game:GameSession){
  if(this.disposed)return;
  const s=game.state,p=s.player,now=s.time;
  if(now<this.lastTime)this.clear();this.lastTime=now;
  const hasShield=p.shield>0;
  if(hasShield){
   const family=weaponCombatFamily(s.equipment.weapon,s.combat) as Family;this.skin(family);
   if(!this.active){this.start=now;this.end=-Infinity;this.broken=false;}
   this.until=Number(s.combat.buffs.shieldUntil)||now;this.active=true;
  }else if(this.active){
   this.broken=now+1/120<this.until;this.end=this.broken?now:-Infinity;this.active=false;
  }
  this.amount=Math.max(0,p.shield);
  const ending=this.broken&&now-this.end<.28;
  if(!hasShield&&!ending){this.root.active=false;this.opacity=0;return;}
  const left=Math.max(0,this.until-now);
  this.opacity=hasShield?smooth(left/.48):.50*(1-smooth((now-this.end)/.28));
  this.root.setWorldPosition(this.anchor(p));
  if(this.flatCamera)Quat.copy(this.rotation,this.flatCamera.node.worldRotation);else Quat.fromEuler(this.rotation,0,p.angle*180/Math.PI,0);
  this.root.setWorldRotation(this.rotation);
  this.root.active=this.opacity>.001;
  this.state.set(Math.max(0,now-this.start),this.opacity,ending?clamp((now-this.end)/.28):0,0);
  this.hit.w=now-this.hitAt;
  this.motion.x=this.reducedMotion?0:1;this.motion.y=this.family==='FIR'?1:0;
  this.material.setProperty('shieldState',this.state);this.material.setProperty('hitState',this.hit);this.material.setProperty('motionState',this.motion);
 }
 /** Keep original timestamps through pause/resume; reset them on world changes. */
 clear(preserve=false){
  this.root.active=false;this.opacity=0;
  if(preserve)return;
  this.active=false;this.broken=false;this.amount=0;this.start=this.until=this.end=this.lastTime=this.hitAt=-Infinity;this.hitKey='';
 }
 inspect(){return{visible:this.root.active,family:this.family,amount:this.amount,start:this.start,until:this.until,opacity:this.opacity,broken:this.broken,hitAt:this.hitAt,position:{x:this.root.worldPosition.x,y:this.root.worldPosition.y,z:this.root.worldPosition.z},scale:{x:this.root.scale.x,y:this.root.scale.y,z:this.root.scale.z},vertices:625,triangles:1152,passes:2};}
 destroy(){if(this.disposed)return;this.disposed=true;this.root.destroy();this.material.destroy();this.mesh.destroy();}
}
