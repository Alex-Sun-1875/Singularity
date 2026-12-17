import {Node,MeshRenderer,Vec3,Camera,Texture2D} from 'cc';
import type {GameEvent,Point} from '../../core/Contracts';
import type {GameSession,EnemyState,ProjectileState} from '../../core/GameSession';
import {enemyProfile,enemyContains,enemyActiveGeometry,type EnemyResolvedGeometry,type EnemyHazardState} from '../common/EnemyCombat';
import {ENEMY_COMBAT_PROFILES,type BossReleaseMaterial,type EnemyAttackStep,type EnemyDamageElement} from '../../data/combat/EnemyCombat';
import type {SkillVfxHost} from './NativeSkillVfx';
import {VfxAssets,type VfxLineStyle} from '../../shared/assets/VfxAssets';
import {damageFeedbackRole,FEEDBACK_PALETTE} from '../../shared/ui/FeedbackPalette';
import {BossGroundEffects} from './BossGroundEffects';
import {FireFieldEffects} from './FireFieldEffects';
import {dist,local,type BossVisualContext,type BossVisuals,type CreateBossVisuals} from './BossVisuals';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';

const TAU=Math.PI*2,LOCK=FEEDBACK_PALETTE['telegraph.windup'],ACTIVE=FEEDBACK_PALETTE['telegraph.active'];
const HEAL=FEEDBACK_PALETTE['state.success'];
const EARTH='#48342b';
const WAVE_INK={
 physical:['#b87938','#fff0bc'],fire:['#ec5e2c','#ffe1a1'],
 lightning:['#4cafe5','#d9faff'],arcane:['#a36cd2','#f2dcff'],
} as const;
const TELL_INK={physical:'#f3c981',fire:'#ffad67',lightning:'#b9e8ff',arcane:'#e1c0ff'} as const;
type Cue={at:Point;until:number;duration:number;kind:'contact'|'support';strike?:boolean;targetId?:string;angle:number};
type Anchor={kind:string;node:Node;key?:string;touched:boolean};
type MaterialCue={ownerId:string;geometry:EnemyResolvedGeometry;start:number;kind:'fire'|'dust'};
type ProjectileSource={material?:BossReleaseMaterial;visuals?:BossVisuals};
type GroundVisibility={x:number;z:number;radius:number;revision:number;mayHit:(p:Point)=>boolean};
type HazardVisibility={x:number;z:number;revision:number;begin:()=>((p:Point)=>boolean)};
const HAZARD_VISIBILITY_SAMPLES=512;
/** Native presentation adapter for resolved enemy moves. No target selection,
 * hit submission, range overlays, or independent movement simulation. */
export class NativeEnemyVfx {
 reducedMotion=false;
 private cues:Cue[]=[];private anchors:Anchor[]=[];private seen=new Set<string>();
 private paths=new Map<string,{points:Point[];time:number}>();
 private materials:MaterialCue[]=[];
 private readonly bossVisuals:Readonly<Record<string,BossVisuals>>;
 private readonly registeredVisuals:BossVisuals[];
 private readonly bossSources=new Map<string,ProjectileSource>();
 private readonly ground:BossGroundEffects;
 private readonly hazardFields:{hazard:EnemyHazardState;underPlayer:number;distance:number}[]=[];
 private readonly hazardAnchors:EnemyHazardState[]=[];
 private readonly groundVisibility=new WeakMap<EnemyResolvedGeometry,GroundVisibility>();
 private readonly hazardVisibility=new WeakMap<EnemyResolvedGeometry,HazardVisibility>();
 private furnaceWall?:FireFieldEffects;
 private now=0;
 private enemies:readonly EnemyState[]=[];
 paintedPoint?:BossVisualContext['paintedPoint'];
 constructor(private host:SkillVfxHost,private world:SceneBuilder,private root:Node,private camera?:Camera,createBossVisuals?:CreateBossVisuals){
  this.ground=new BossGroundEffects(root,p=>world.height(p),camera);
  const context:BossVisualContext={ground:this.ground,host,camera,height:p=>world.height(p),visible:(a,b,fromGround,toGround)=>this.visible(a,b,fromGround,toGround),
   groundVisibility:origin=>this.groundVisibilityFrom(origin),now:()=>this.now,reducedMotion:()=>this.reducedMotion,paintedPoint:(id,name)=>this.paintedPoint?.(id,name)};
  this.bossVisuals=createBossVisuals?.(context)??{};
  this.registeredVisuals=Object.values(this.bossVisuals);
 }
 prepare(game:GameSession){
  const bosses=[...this.world.area.enemies,...game.state.enemies].flatMap(e=>e.bossId?[e.bossId]:[]);
  return this.ground.prepare(bosses,path=>new Promise<Texture2D>((resolve,reject)=>
   this.world.loadAsset(path,Texture2D,(error,texture)=>error?reject(error):resolve(texture))));
 }
 handles(e:EnemyState){return enemyProfile(e)?.route==='profile';}
 arrowIntercept(p:ProjectileState){
  const targetId=p.targetId??p.feedbackTargetId;
  if(!targetId||p.hits.includes(targetId))return;
  const enemy=this.enemies.find(e=>e.id===targetId);
  if(enemy?.bossId)return this.bossVisuals[enemy.bossId]?.arrowIntercept?.(enemy,p);
 }
 private stroke(points:Point[],color:string,width=.035,alpha=180,height=.065,style?:VfxLineStyle){
  if(points.length>1)this.host.line(points.map(p=>this.host.at(p,height)),color,width,alpha,false,style);
 }
 private visible(a:Point,b:Point,fromGround=this.world.height(a),toGround=this.world.height(b)){
  return Math.abs(fromGround-toGround)<1.2&&this.world.visible(a,b,fromGround,toGround);
 }
 private groundVisibilityFrom(origin:EnemyResolvedGeometry): (point:Point,floor:number)=>boolean {
  const {x,z,radius}=origin,revision=this.world.visibilityRevision;
  let entry=this.groundVisibility.get(origin);
  if(!entry||entry.x!==x||entry.z!==z||entry.radius!==radius||entry.revision!==revision){
   entry={x,z,radius,revision,mayHit:this.world.visibilityObstacles(origin,radius)};
   this.groundVisibility.set(origin,entry);
  }
  const originFloor=this.world.height(origin),mayHit=entry.mayHit;
  return (point,floor)=>Math.abs(originFloor-floor)<1.2&&(!mayHit(point)||this.world.visible(origin,point,originFloor,floor));
 }
 // One synchronous mesh draw has one origin; never reuse a terrain sample across draws.
 private visibilityFrom(origin:Point){
  const fromGround=this.world.height(origin);
  return (p:Point)=>this.visible(origin,p,fromGround);
 }
 // Ground hazards reuse their exact sample coordinates while fading. The
 // group-2 collision boxes stay fixed for this presentation's lifetime, and
 // adding one changes the revision. Town transitions replace this presentation.
 private hazardVisibilityFrom(origin:EnemyResolvedGeometry){
  const revision=this.world.visibilityRevision;
  let entry=this.hazardVisibility.get(origin);
  if(!entry||entry.revision!==revision||entry.x!==origin.x||entry.z!==origin.z){
   const fromGround=this.world.height(origin);
   const samples:{x:number;z:number;visible:boolean}[]=[];
   let next=0;
   const check=(p:Point)=>{
    const index=next++,sample=samples[index];
    if(sample&&sample.x===p.x&&sample.z===p.z)return sample.visible;
    const visible=this.visible(origin,p,fromGround);
    if(sample){sample.x=p.x;sample.z=p.z;sample.visible=visible;}
    else if(index<HAZARD_VISIBILITY_SAMPLES)samples[index]={x:p.x,z:p.z,visible};
    return visible;
   };
   entry={x:origin.x,z:origin.z,revision,begin:()=>{next=0;return check;}};
   this.hazardVisibility.set(origin,entry);
  }
  return entry.begin();
 }
 private bossRelease(ownerId:string,step:EnemyAttackStep,from:Point,angle:number,geometry:EnemyResolvedGeometry[],accent:string){
  const cue=step.bossCue,count=this.reducedMotion?2:6;
  if(step.bossBrush==='furnace'||step.bossBrush==='counter'||step.bossBrush==='shield')return;
  if(cue==='fault'){
   const point=local(from,angle,0,.68);
   this.host.burst('dust',point,.065,count,1.15);
   this.host.burst('spark',point,.13,count,.9,accent);
   return;
  }
  if(step.bossBrush==='sand'){
   for(const g of geometry)if(this.visible(from,g)){
    this.host.burst('dust',g,.07,count,.82);
    this.host.burst('spark',g,.10,this.reducedMotion?2:5,.68,'#ffedbd');
   }
   return;
  }
  if(cue==='vent'){
   const kind=step.element==='fire'?'fire':'dust';
   for(const g of geometry)if(g.kind!=='circle')this.materials.push({ownerId,geometry:g,start:this.now,kind});
   if(this.materials.length>18)this.materials.splice(0,this.materials.length-18);
  }
  if(cue==='vent'){
   for(const g of geometry){
    const p=g.kind==='line'||g.kind==='rectangle'?local(g,g.angle,0,g.length*.4):g;
    if(!this.visible(g,p))continue;
    this.host.burst('impactScorch',p,.045,1,Math.min(1.5,(g.radius||g.width)*.72),EARTH);
    if(step.element==='fire'){
     this.host.burst('fireCore',p,.36,2,1.3);
     this.host.burst('ember',p,.28,count,1.25);
    }else this.host.burst('dust',p,.15,count,1.25);
   }
   return;
  }
  if(cue==='volley'){
   this.host.burst('flash',local(from,angle,0,.44),.86,1,1.15,accent);
   return;
  }
  if(cue==='heal'||cue==='reposition')return;
  const heavy=cue==='shockwave'||cue==='chains'||cue==='rush';
  this.host.burst('dust',from,.085,heavy?count:2,heavy?1.15:.65);
  if(cue!=='rush')this.host.burst('spark',local(from,angle,0,.45),heavy?.22:.8,count,.72,accent);
 }

 private wave(g:EnemyResolvedGeometry,elapsed:number,step:EnemyAttackStep,material?:BossReleaseMaterial,furnaceKey?:string,chainHand?:Point){
  const front=enemyActiveGeometry(g,step,elapsed);
  if(front===g||front.kind!=='ring')return false;
  const progress=Math.min(1,elapsed/step.active);
  const brush=step.bossBrush;
  const visible=this.visibilityFrom(g);
  if((brush==='thunder'&&material==='surge')||
     (brush==='furnace'&&material==='slag'&&furnaceKey)||
     (brush==='chain'&&material==='spectralChain')){
   if(brush==='thunder')this.ground.waterWake(front,g.innerRadius,progress,visible);
   if(brush==='furnace'&&front.innerRadius>.12){
    // Overlap the scorched floor with the underside of the moving clinker.
    const scorchRadius=front.innerRadius+(front.radius-front.innerRadius)*.55;
    this.ground.furnaceWake(front,scorchRadius,.95*(1-progress**4*.80),visible);
   }
   this.ground.signatureFront(brush,front,g.radius,progress,visible);
   if(chainHand)this.ground.chainTether(chainHand,front,progress,this.visibilityFrom(chainHand));
   return true;
  }
  if(furnaceKey){
   if(!this.furnaceWall){
    // Flat actors draw at priority zero. Composite the wall under their silhouettes.
    this.furnaceWall=new FireFieldEffects(this.root,this.camera,p=>this.world.height(p),(a,b)=>this.visible(a,b),-1);
    this.furnaceWall.begin();
   }
   this.furnaceWall.reducedMotion=this.reducedMotion;
   this.furnaceWall.drawRing(furnaceKey,front,front.innerRadius,front.radius,front.angle,this.now,progress);
   return true;
  }
  const signature=brush==='chain'||brush==='thunder';
  this.ground.radialWave(front,progress,step.element,TELL_INK[step.element],visible,signature?.65:1,material);
  if(signature)this.ground.signatureRing(brush,front,progress,visible);
  return true;
 }

 private paintImpacts(game:GameSession){
  if(!this.materials.length)return;
  this.materials=this.materials.filter(cue=>{
   const owner=game.state.enemies.find(e=>e.id===cue.ownerId);
   return !!owner&&owner.hp>0&&!owner.bossReturning&&this.now-cue.start<.60;
  });
  for(const cue of this.materials){
   const g=cue.geometry,age=this.now-cue.start;
   if(dist(g,game.state.player)>18)continue;
   const p=g.kind==='rectangle'?local(g,g.angle,0,g.length*.40):g;
   if(!this.visible(g,p))continue;
   const radius=g.radius||g.width*.5;
   const rise=Math.min(1,age/.13),fall=Math.max(0,1-(age-.18)/.42);
   if(cue.kind==='dust'){
    this.ground.stamp('dust',p,g.angle,1.9*radius,1.45*radius,.88*fall);
    continue;
   }
   const height=Math.min(3.65,radius*1.45)*(.42+rise*.58)*(.72+.28*fall);
   this.ground.plume(p,Math.min(radius*1.35,3.75),height,age,.96*fall);
   if(!this.reducedMotion&&g.kind==='circle')for(const side of [-1,1]){
    const edge=local(g,g.angle,side*radius*.38,radius*.21);
    if(this.visible(p,edge))this.ground.plume(edge,radius*.68,height*.64,age+side*.15,fall*.74,side<0);
   }
  }
 }

 private bossWeapon(e:EnemyState,step:EnemyAttackStep){
  const c=e.combat!,progress=Math.min(1,c.stepElapsed/step.active);
  // Independently travelling waves keep their authored blade, claw and wave fronts.
  if(step.bossCue==='sweep'&&!step.suppressSweepTrail&&step.baseDamage>0&&!step.waveTravel&&!step.projectile){
   const reverse=step.sweepArc?step.sweepArc==='counterclockwise':c.stepIndex%2===1;
   for(const g of c.geometry)if(g.kind==='fan')
    this.ground.brushCut(g,enemyActiveGeometry(g,step,c.stepElapsed),reverse,step.element==='fire',
     progress,this.reducedMotion,this.groundVisibilityFrom(g),this.paintedPoint?.(e.id,'cutTip'));
  }
  if(this.reducedMotion)return;
  if(step.element==='fire'&&progress<.34&&(step.bossCue==='vent'||step.bossCue==='fault')){
   const hand=this.paintedPoint?.(e.id,'palm');
   if(hand)this.host.loop('enemy:palm:'+e.id,'fireGlow',hand,hand.y-this.world.height(hand),.69);
  }
  if(step.selfMove?.mode!=='charge')return;
  // Stop both streaks at the actual endpoint, including interrupted charges.
  const length=Math.min(3.6,dist(c.origin,e));
  if(length<.38)return;
  const angle=Math.atan2(e.x-c.origin.x,e.z-c.origin.z),tail=local(e,angle,0,-length);
  if(!this.visible(tail,e))return;
  this.ground.brushWake(tail,e,angle,Math.min(1,(1-progress)*5,length/1.4),step.element==='fire');
 }

 private bossActive(e:EnemyState,step:EnemyAttackStep,accent:string,material?:BossReleaseMaterial){
  const c=e.combat!,cue=step.bossCue,progress=Math.min(1,c.stepElapsed/step.active),key=`enemy:${c.castId}:${c.stepIndex}`;
  const right=this.camera?.node.right;
  const flip=!!right&&(Math.sin(e.angle)*right.x+Math.cos(e.angle)*right.z)<0;
  if(step.bossBrush==='claws'){
   const distance=dist(e,c.origin),at=local(e,e.angle,0,Math.max(-.85,.40-distance*.47));
   if(this.visible(e,at))this.ground.ridgeClaws(at,distance,progress,flip);
  }
  if(step.bossBrush==='shield'){
   const at=local(e,e.angle,-.30,.71);
   if(this.visible(e,at))this.ground.shieldHit(at,progress,flip);
  }
  if(cue==='rush'||cue==='reposition'){
   if(cue==='rush')for(const g of c.geometry){
    const contact=enemyActiveGeometry(g,step,c.stepElapsed);
    const at=local(contact,e.angle,0,contact.radius*.4);
    if(contact.radius>0&&this.visible(contact,at))this.ground.stamp('dust',at,e.angle+Math.PI/2,contact.radius*1.65,.57,.52);
   }
   const length=Math.min(1.35,dist(e,c.origin)),back=local(e,e.angle,0,-length);
   if(!this.visible(e,back)||length<.1)return;
   this.ground.stamp('dust',local(e,e.angle,0,-length*.57),e.angle+Math.PI/2,length,.68,.62);
   if(!this.reducedMotion)this.host.loop(key,'smoke',back,.13,.88);
   if(material){
    const wake=local(e,e.angle,0,-length*.58);
    this.ground.stamp(material,wake,e.angle-Math.PI/2,length,.54,.49,flip);
   }else if(!this.reducedMotion)for(const side of [-1,1]){
    const tail=local(back,e.angle,side*.18,.06),head=local(e,e.angle,side*.24,-.22);
    if(this.visible(tail,head))this.host.line([this.host.at(tail,.14),this.host.at(head,.28)],accent,.08,126,true,'glow');
   }
   return;
  }
  // A volley only paints the projectiles that have actually spawned.
  if(material&&step.projectile)return;
  for(const [index,g] of c.geometry.entries()){
   if((cue==='fault'||material&&(step.baseDamage>0||step.zone))&&(g.kind==='rectangle'||g.kind==='line')){
    const front=enemyActiveGeometry(g,step,c.stepElapsed);
    const visible=this.visibilityFrom(g);
    if(step.bossBrush==='limestone')this.ground.limestoneImpact(g,front.length,progress,index%2===1,visible);
    else if(material)this.ground.releaseLane(material,g,front.length,progress,visible);
    else this.ground.laneImpact(g,front.length,progress,step.element,TELL_INK[step.element],visible);
   }
   if(g.kind==='circle'||g.kind==='ring'){
    const chainHand=step.id==='chain-enclosure'?local(e,g.angle,.40,.47):undefined;
    const expanding=this.wave(g,c.stepElapsed,step,material,step.bossFireWall?`${key}:${index}`:undefined,chainHand);
    if(material&&!expanding&&step.baseDamage>0){
     if(g.kind==='circle')this.ground.releaseImpact(material,g,.86*(1-progress),this.visibilityFrom(g));
     else this.ground.radialWave(g,progress,step.element,TELL_INK[step.element],this.visibilityFrom(g),.83,material);
    }
   }
   if((cue==='sweep'||material&&step.baseDamage>0)&&g.kind==='fan'){
    this.ground.radialWave({...g,innerRadius:Math.max(0,g.radius-1.13)},progress,step.element,TELL_INK[step.element],this.visibilityFrom(g),
     e.bossId&&cue==='sweep'&&!step.waveTravel?.46:1,material);
    if(!e.bossId||cue!=='sweep'||step.waveTravel){
     const bladeOpacity=material?(this.reducedMotion?74:110):(this.reducedMotion?124:186);
     this.host.blade?.(`${key}:${index}`,g,.53,g.angle,g.radius,g.angleDegrees*Math.PI/180,.25,Math.round(bladeOpacity*Math.min(1,(1-progress)*6)),progress);
    }
   }
   if(cue==='vent'&&step.element==='fire'&&step.bossBrush!=='furnace'){
    const p=g.kind==='rectangle'?local(g,g.angle,0,g.length*.4):g;
    if(g.kind!=='circle'&&this.visible(g,p))this.host.loop(`${key}:mouth:${index}`,'fireGlow',p,.16,Math.min(1.7,g.radius||g.width));
   }
  }
 }

 private anchor(h:EnemyHazardState){
  const kind=h.anchorKind??'stake';let item=this.anchors.find(a=>a.key===h.id);
  if(!item){item=this.anchors.find(a=>!a.key&&a.kind===kind);
   if(!item&&this.anchors.length>=12){const idle=this.anchors.findIndex(a=>!a.key);if(idle>=0){this.anchors[idle].node.destroy();this.anchors.splice(idle,1);}}
   if(!item&&this.anchors.length<12){
   const node=new Node('EnemyAnchor:'+kind);this.root.addChild(node);item={node,kind,touched:false};this.anchors.push(item);
   const part=(name:string,mesh:string,p:Vec3,s:Vec3,color:string)=>{const n=new Node(name);node.addChild(n);n.setPosition(p);n.setScale(s);const r=n.addComponent(MeshRenderer);r.mesh=this.world.mesh(mesh);r.setSharedMaterial(VfxAssets.solid(color),0);};
   if(kind==='mirrorFrame'){
    part('Existing timber stand','box',new Vec3(0,.38,0),new Vec3(.10,.76,.10),'#806344');
    part('Bronze mirror frame','box',new Vec3(0,.77,0),new Vec3(.62,.75,.10),'#8f744e');
    part('Silver mirror panel','box',new Vec3(0,.77,.061),new Vec3(.49,.61,.035),'#b1c2bb');
   }else if(kind==='chainLock'){
    part('Stone footing','cylinder',new Vec3(0,.13,0),new Vec3(.64,.26,.64),'#6b675e');
    part('Iron anchor shank','cylinder',new Vec3(0,.37,0),new Vec3(.17,.58,.17),'#3d3d39');
    part('Lock body','box',new Vec3(0,.57,0),new Vec3(.33,.25,.22),'#63615a');
    part('Worn latch','box',new Vec3(0,.59,.117),new Vec3(.15,.09,.035),'#9a8568');
   }else{
    part('Existing wooden stake','cylinder',new Vec3(0,.42,0),new Vec3(.12,.84,.12),'#806344');
    part('Iron stake head','box',new Vec3(0,.76,0),new Vec3(.25,.24,.18),'#a69b81');
   }
  }if(!item)return;item.key=h.id;}
  item.touched=true;item.node.active=true;item.node.setPosition(h.x,this.world.height(h),h.z);
  item.node.setRotationFromEuler(0,(h.geometry[0]?.angle??0)*180/Math.PI,0);
  const right=this.camera?.node.right??new Vec3(1,0,0),point=(side:number)=>({x:h.x+right.x*side,z:h.z+right.z*side});
  const barHeight=kind==='chainLock'?1.06:1.3;
  this.stroke([point(-.35),point(.35)],'#3e3024',.065,230,barHeight);
  this.stroke([point(-.35),point(-.35+.7*Math.max(0,h.hp/h.maxHp))],LOCK,.035,240,barHeight);
 }
 private hazard(h:EnemyHazardState,decorate=true){
  if(h.maxHp>0&&h.hp>0)this.anchor(h);
  if(!h.maxTicks)return;
  const profile=ENEMY_COMBAT_PROFILES[h.profileId];
  const material=this.bossSource(h.ownerId).material;
  if(h.element==='physical'&&h.status?.kind==='slow'&&h.geometry.every(g=>g.kind==='circle')){
   const opacity=Math.min(1,h.remaining/.34)*(h.ticks<h.maxTicks?.68:.32);
   for(const g of h.geometry){
    if(material)this.ground.releaseImpact(material,g,opacity,this.hazardVisibilityFrom(g));
    else this.ground.radialWave({...g,innerRadius:g.radius*.56},0,'physical',TELL_INK.physical,this.hazardVisibilityFrom(g),opacity);
   }
   return;
  }
  if(h.element==='fire'&&(profile?.bossEncounter||profile?.bossAppearance?.fireField)){
   const key=`enemy:hazard:${h.id}`,count=decorate?(this.reducedMotion?2:6):1,fade=Math.min(1,h.remaining/.38);
   for(const g of h.geometry)if(g.kind==='circle'){
    if(material==='slag')this.ground.releaseImpact(material,g,fade*.91,this.hazardVisibilityFrom(g));
    else this.ground.burn(g,g.radius,fade*.78,this.hazardVisibilityFrom(g));
   }
   const valid=this.hazardEmitters(h,count);
   valid.forEach((p,i)=>{
    const phase=this.now+i*.69,size=(i===0?1.12:.86)*(.9+.1*Math.sin(phase*6));
    this.ground.plume(p,size*.8,size,phase,fade*.73,i%2===1);
   });
   if(decorate&&!this.reducedMotion&&valid.length){
    this.host.loop(`${key}:smoke`,'smoke',valid[0],.32,1.05);
    this.host.loop(`${key}:embers`,'ember',valid[0],.2,.76);
   }
   return;
  }
  if(material&&decorate){
   const opacity=Math.min(1,h.remaining/.36)*.70;
   for(const g of h.geometry){
    const visible=this.hazardVisibilityFrom(g);
    if(g.kind==='circle')this.ground.releaseImpact(material,g,opacity,visible);
    else if(g.kind==='line'||g.kind==='rectangle')this.ground.releaseLane(material,g,g.length,1-opacity,visible);
    else if(g.kind!=='none')this.ground.radialWave(g,0,h.element,TELL_INK[h.element],visible,opacity,material);
   }
   return;
  }
  const kind=h.element==='fire'?'fireRoll':h.element==='physical'?'dust':'charge',color=h.moveId.includes('spit')?'#b6c17d':h.element==='physical'?'#a58e73':LOCK;
  this.hazardEmitters(h,decorate?6:1).forEach((p,i)=>this.host.loop(`enemy:hazard:${h.id}:${i}`,kind,p,.13,h.element==='fire'?.45:.32,color));
 }
 private hazardEmitters(hazard:EnemyHazardState,limit:number):Point[]{
  const points:Point[]=[];
  for(const g of hazard.geometry){
   if(g.kind==='line'||g.kind==='rectangle')for(let i=0;i<4;i++)points.push(local(g,g.angle,0,g.length*(i+.5)/4));
   else {points.push({x:g.x,z:g.z});for(let i=0;i<5;i++)points.push(local(g,i/5*TAU,0,g.kind==='ring'?(g.radius+g.innerRadius)/2:g.radius*.55));}
  }
  const visible:Point[]=[];
  for(const point of points){
   if(!hazard.geometry.some(g=>enemyContains(g,point,0)&&this.visible(g,point)))continue;
   visible.push(point);
   if(visible.length===limit)break;
  }
  return visible;
 }
 event(event:GameEvent,game:GameSession){
  if(!event.type.startsWith('enemy_'))return false;this.now=game.state.time;
  const key=`${event.type}:${event.castId??event.id}:${event.stepIndex??''}:${event.projectileId??event.targetId??''}:${event.action??''}:${this.now.toFixed(4)}`;
  if(this.seen.has(key))return true;this.seen.add(key);if(this.seen.size>512)this.seen.delete(this.seen.values().next().value!);
  const e=game.state.enemies.find(e=>e.id===event.enemyId),from=(event.from as Point|undefined)??event.at??e??game.state.player,angle=Number(event.angle??e?.targetAngle??0);
  if(event.type==='enemy_anchor_hit'||event.type==='enemy_anchor_broken'){
   this.host.burst('spark',event.at??from,.45,event.type==='enemy_anchor_broken'?10:4,.55,ACTIVE);
   if(event.type==='enemy_anchor_broken')this.host.burst('dust',event.at??from,.1,8,.65);return true;
  }
  if(event.type==='enemy_attack_hit'){
   if(event.shielded===true)return true;
   const p=game.state.player,boss=e&&enemyProfile(e)?.bossEncounter;
   const element=event.element as EnemyDamageElement|undefined;
   const color=(boss||event.projectileId)&&element?FEEDBACK_PALETTE[damageFeedbackRole(element)]:LOCK;
   const height=event.hazardId ? .32 : event.projectileId ? .92 : .8;
   this.host.burst(element==='fire'?'ember':'spark',p,height,this.reducedMotion?3:6,.5,color);
   if(!event.hazardId)this.host.burst('flash',p,height,1,.4,boss||event.projectileId?color:ACTIVE);
   const strike=!!e?.bossId&&!event.hazardId,duration=strike?.24:.16;
   this.cues.push({at:{x:p.x,z:p.z},until:this.now+duration,duration,kind:'contact',angle,strike});
  }else if(event.type==='enemy_attack_release'){
   const geometry=(event.geometry??[]) as EnemyResolvedGeometry[],g=geometry[0],p=g?.origin==='caster'?from:g??from;
   const profile=e&&enemyProfile(e),step=profile?.attacks[String(event.moveId)]?.steps[Number(event.stepIndex)];
   if(e&&step&&this.bossVisuals[e.bossId??'']?.release?.(e,step,event,g,from,angle))return true;
   if(e&&step?.bossCue){
    const accent=profile?.bossEncounter?.accent??WAVE_INK[step.element][0];
    this.bossRelease(e.id,step,from,angle,geometry,accent);
    if(step.bossBrush==='chain'){
     const anchor=game.state.enemyHazards?.find(h=>h.castId===event.castId&&h.stepIndex===event.stepIndex&&h.anchorKind==='chainLock'&&h.hp>0);
     if(anchor)this.host.burst('spark',anchor,.77,this.reducedMotion?2:5,.88,accent);
    }
    return true;
   }
   if(profile?.body==='beast'){
    const heavy=!!e.bossId;this.host.burst('dust',p,.08,heavy?12:5,heavy?1.1:.4,'#a58e73');
   }else if(event.element==='fire')this.host.burst('fireRoll',p,.3,2,.65);
   else if(event.pose==='attack_sword'||event.moveId==='oath-cut')this.host.burst('slash',local(from,angle,0,.5),.8,1,.75,'#e4b98a',-angle);
   this.host.burst('dust',from,.08,5,.55);
  }else if(event.type==='enemy_status'&&event.status==='bossHealed'&&e){
   const visuals=this.bossVisuals[e.bossId??''];
   if(visuals?.healed)visuals.healed(e);
   else this.host.burst('heal',e,.68,this.reducedMotion?5:10,1.4,HEAL);
  }else if(event.type==='enemy_status'&&(event.status==='halfHealth'||event.status==='finalPhase')&&e){
   const boss=enemyProfile(e)?.bossEncounter;
   if(boss&&dist(e,game.state.player)<16&&this.visible(e,game.state.player)){
    this.host.burst('spark',e,.95,this.reducedMotion?4:10,1.25,boss.accent);
    this.host.burst('dust',e,.1,this.reducedMotion?2:7,1.2);
   }
  }else if(event.type==='enemy_status'&&event.targetId){
   const target=event.targetId==='player'?game.state.player:game.state.enemies.find(e=>e.id===event.targetId);
   if(target)this.cues.push({at:{...target},targetId:String(event.targetId),until:this.now+Math.min(3,Number(event.duration)||.3),duration:Math.min(3,Number(event.duration)||.3),kind:'support',angle});
  }
  if(this.cues.length>48)this.cues.splice(0,this.cues.length-48);return true;
 }
 projectile(p:ProjectileState,time:number){
  if(p.owner!=='enemy')return false;
  const element=p.enemyElement??'physical',bolt=p.kind==='crossbow',spit=p.enemyMoveId==='marsh-spit';
  const [body,core]=spit?['#94a55c','#e2eab0']:WAVE_INK[element];
  const height=bolt?1.05:spit?.55:.78,key='enemy:projectile:'+p.id;
  const source=p.enemyId?this.bossSource(p.enemyId):undefined;
  const material=source?.material,visuals=source?.visuals;
  let path=this.paths.get(p.id);
  if(!path){path={points:[],time};this.paths.set(p.id,path);}
  path.time=time;
  const head={x:p.x,z:p.z},samples=path.points;
  const maxLength=visuals?.projectileTrailMetres??(bolt?1.05:spit?.85:element==='lightning'?1.75:1.45);
  if(!samples.length||dist(head,samples[0])>=.10)samples.unshift(head);
  samples.length=Math.min(visuals?.projectileTrailMetres===undefined?10:24,samples.length);
  const points=[head];
  let length=0;
  for(const point of samples){
   const last=points[points.length-1],gap=dist(last,point);
   if(gap<.025)continue;
   if(length+gap>maxLength){
    const t=(maxLength-length)/gap;
    points.push({x:last.x+(point.x-last.x)*t,z:last.z+(point.z-last.z)*t});
    break;
   }
   points.push(point);length+=gap;
  }
  if(visuals?.projectile?.(p,length,points))return true;
  if(bolt)this.host.body(p);
  else if(!material&&element==='fire')this.host.loop(key,'fireRoll',p,height,.82);
  else if(!material&&(spit||element==='physical'))this.host.loop(key,'charge',p,height,spit?.46:.63,body);
  if(material){
   const width=bolt?(material==='wind'?.52:.39):Math.min(.86,Math.max(.40,(p.enemyRadius??.24)*1.85));
   this.ground.releaseFlight(material,p,p.angle,height,Math.max(bolt?.18:.34,Math.min(maxLength,length)),width,1);
   return true;
  }
  const width=bolt?.032:spit?.08:element==='physical'?.16:.12;
  if(points.length>1){
   const ribbon=points.map(point=>this.host.at(point,height));
   this.host.line(ribbon,body,width*1.8,bolt?105:165,true,'glow');
   this.host.line(ribbon,core,width*.41,215,true,'core');
  }
  if(!bolt){
   const center=this.host.at(head,height);
   const wings=[-1,1].map(side=>this.host.at(local(head,p.angle,side*width*.85,-width*2.8),height-.018));
   this.host.line([wings[0],center,wings[1]],core,width*.46,234,true,'core');
  }
  return true;
 }
 private bossSource(id:string):ProjectileSource {
  const cached=this.bossSources.get(id);
  if(cached)return cached;
  const enemy=this.enemies.find(e=>e.id===id);
  const source:ProjectileSource={};
  if(enemy){
   const profile=enemyProfile(enemy);
   const visuals=this.bossVisuals[enemy.bossId??''];
   if(enemy.bossId||profile?.bossEncounter)source.material=profile?.bossReleaseMaterial;
   if(visuals?.projectile)source.visuals=visuals;
  }
  this.bossSources.set(id,source);
  return source;
 }
 update(game:GameSession){
  const s=game.state,player=s.player;this.enemies=s.enemies;this.now=s.time;
  this.bossSources.clear();
  this.ground.begin();
  this.furnaceWall?.begin();
  for(const e of s.enemies){
   if(e.hp<=0)continue;
   // Boss anticipation is shown by the actor's motion. Ground effects start on release.
   const c=e.combat,releasing=e.phase==='active'&&!!c?.moveId,healing=e.bossReturning&&e.hp<e.maxHp;
   if((!releasing&&!healing)||dist(e,player)>18)continue;
   if(healing&&this.visible(e,player))this.host.loop(`enemy:boss-heal:${e.id}`,'charge',e,.72,1.15,FEEDBACK_PALETTE['state.success']);
   if(!releasing||!c?.moveId)continue;
   const profile=enemyProfile(e),material=e.bossId||profile?.bossEncounter?profile?.bossReleaseMaterial:undefined,visuals=this.bossVisuals[e.bossId??''];
   const step=profile?.attacks[c.moveId]?.steps[c.stepIndex];
   if(!step||!this.visible(e,s.player)&&!(c.locked&&c.geometry.some(g=>g.origin!=='caster'&&this.visible(g,s.player))))continue;
   if(e.bossId)this.bossWeapon(e,step);
   if(visuals?.active?.(e,step,Math.min(1,c.stepElapsed/step.active)))continue;
   if(step.bossCue||material){
    this.bossActive(e,step,profile?.bossEncounter?.accent??WAVE_INK[step.element][0],material);
    continue;
   }
   if(profile?.id!=='ELITE_06'&&e.templateId!=='ELITE_06')continue;
   if(c.moveId==='oath-cut')for(const [i,g] of c.geometry.entries()){
    if(g.kind!=='rectangle'&&g.kind!=='line')continue;
    let end:Point=g;
    for(let d=.35;d<g.length+.35;d+=.35){const p=local(g,g.angle,0,Math.min(d,g.length));if(!this.visible(end,p)||!this.visible(g,p))break;end=p;}
    const progress=Math.min(1,c.stepElapsed/step.active);
    if(end!==g)this.host.slash?.(`enemy:ground-cut:${c.castId}:${c.stepIndex}:${i}`,this.host.at(g,.085),this.host.at(end,.085),g.width,Math.round(230*(1-progress*.5)),progress);
   }
  }
  for(const visuals of this.registeredVisuals)visuals.update?.(game);
  this.paintImpacts(game);
  for(const anchor of this.anchors)anchor.touched=false;
  const fields=this.hazardFields,anchors=this.hazardAnchors;fields.length=anchors.length=0;
  for(const h of s.enemyHazards){
   if(h.remaining<=0||h.maxHp>0&&h.hp<=0)continue;
   if(h.maxTicks>0)fields.push({hazard:h,underPlayer:Number(h.geometry.some(g=>enemyContains(g,player))),distance:dist(h,player)});
   else if(h.maxHp>0)anchors.push(h);
  }
  // Keep the same priority for the three decorated fields.
  fields.sort((a,b)=>b.underPlayer-a.underPlayer||a.distance-b.distance);
  for(let i=0;i<fields.length;i++)this.hazard(fields[i].hazard,i<3);
  this.furnaceWall?.end();
  for(const h of anchors)this.anchor(h);
  for(const a of this.anchors)if(!a.touched){a.key=undefined;a.node.active=false;}
  let liveCues=0;
  for(const cue of this.cues)if(cue.until>this.now)this.cues[liveCues++]=cue;
  this.cues.length=liveCues;
  for(const c of this.cues){
   const target=c.targetId==='player'?s.player:s.enemies.find(e=>e.id===c.targetId&&e.hp>0),p=target??c.at,alpha=Math.round(170*(c.until-this.now)/c.duration);
   if(c.strike&&!this.reducedMotion)this.ground.pixelHit(c.at,1-(c.until-this.now)/c.duration);
   else if(c.kind==='contact')for(const side of [-1,1])this.stroke([local(p,c.angle,side*.05,0),local(p,c.angle,side*.22,.08)],LOCK,.018,alpha,.8);
   else for(const side of [-1,1])this.stroke([local(p,c.angle,side*.22,-.05),local(p,c.angle,side*.22,.13)],ACTIVE,.019,Math.max(45,alpha),.85);
  }
  if((s.combat.buffs.enemyBurnUntil??0)>this.now)this.host.loop('enemy:playerBurn','ember',s.player,.18,.25);
  if((s.combat.buffs.enemySlowUntil??0)>this.now)for(const side of [-1,1])this.stroke([local(s.player,s.player.angle,side*.16,-.1),local(s.player,s.player.angle,side*.16,.1)],LOCK,.018,120,.08);
  for(const [id,path]of this.paths)if(this.now-path.time>.3)this.paths.delete(id);
 }
 finishFrame(){this.ground.end();}
 inspect(){return{attackerLimit:0,geometryLimit:0,attackers:[],geometryCount:0,reducedMotion:this.reducedMotion};}
 clear(preserveCues=false){
  this.cues=[];this.paths.clear();this.bossSources.clear();this.hazardFields.length=this.hazardAnchors.length=0;
  for(const anchor of this.anchors){anchor.node.active=false;anchor.key=undefined;}
  if(!preserveCues){this.materials=[];for(const visuals of this.registeredVisuals)visuals.clear?.();this.seen.clear();}
  this.ground.clear();
  this.furnaceWall?.clear();
 }
 destroy(){this.clear();this.ground.destroy();this.furnaceWall?.destroy();for(const a of this.anchors)a.node.destroy();this.anchors=[];}
}
