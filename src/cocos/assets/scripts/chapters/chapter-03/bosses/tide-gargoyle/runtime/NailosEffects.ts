import type {Point} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyActiveGeometry,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../data/combat/EnemyCombat';
import {ease,unit} from '../../../../../combat/runtime/BossGroundEffects';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {NAILOS_BARRIERS,NAILOS_BURST,NAILOS_HOOK,NAILOS_ID,NAILOS_STONE,NAILOS_WING} from '../../../../../data/chapters/chapter-03/bosses/tide-gargoyle/Nailos';

type StoneMark={key:string;shape:EnemyResolvedGeometry;at:number};
type WingWake={enemy:EnemyState;shape:EnemyResolvedGeometry;step:EnemyAttackStep;at:number};
type Chain={origin:Point;head:Point;seenAt:number};
const WING_GRIT_DELAY=.06,WING_GRIT_LIFE=.185;
const RIDGE_SEGMENTS=20;
const ridgeColumns=Array.from({length:RIDGE_SEGMENTS+1},(_,i)=>{
 const u=i/RIDGE_SEGMENTS;
 return {along:Math.sin(Math.PI*u*.56),root:1-ease((u-.08)/.57),bend:u**2.6,
  spread:39*Math.cos(1.33*u),depth:2.6*Math.sin(Math.PI*u*.5)};
});
const gritBursts=[
 {along:.10,size:.17,reach:.56},{along:.19,size:.21,reach:.82},{along:.28,size:.14,reach:.75},
 {along:.36,size:.11,reach:.56},{along:.43,size:.24,reach:.85},{along:.51,size:.16,reach:.60},
 {along:.61,size:.20,reach:.96},{along:.69,size:.13,reach:.65},{along:.76,size:.27,reach:.81},
 {along:.83,size:.18,reach:.57},{along:.89,size:.13,reach:.81},
];
const pillars=['nailosPillar','nailosPillarBroken','nailosPillarSplit'] as const;
const radians=Math.PI/180;
const position=(p:Point):Point=>({x:p.x,z:p.z});
const between=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

export class NailosEffects implements BossVisuals {
 private impacts:StoneMark[]=[];
 private readonly wakes=new Map<EnemyResolvedGeometry,WingWake>();
 private chains=new Map<string,Chain>();
 private readonly surfacePoint:Point={x:0,z:0};

 private projectSurface(center:Point,angle:number,side:number,forward:number,rise:number,out:{set(x:number,y:number,z:number):unknown}):number{
  const point=this.surfacePoint,sin=Math.sin(angle),cos=Math.cos(angle);
  point.x=center.x+cos*side+sin*forward;point.z=center.z-sin*side+cos*forward;
  const floor=this.ctx.height(point);
  out.set(point.x,floor+rise,point.z);
  return floor;
 }

 constructor(private readonly ctx:BossVisualContext){}

 release(enemy:EnemyState,step:EnemyAttackStep){
  const {host}=this.ctx;
  if(step.id===NAILOS_BURST){
   const count=this.ctx.reducedMotion()?3:7;
   host.burst('dust',local(enemy,enemy.targetAngle,0,1),.09,count,.57,'#c6b39a');
  }
  // The boss's release, active frames and projectile own the complete effect.
  return true;
 }

 active(enemy:EnemyState,step:EnemyAttackStep,progress:number){
  const combat=enemy.combat!,shape=combat.geometry[0];
  if(!shape)return true;
  // A return stroke can begin while the first stroke's grit is still falling.
  if(step.id===NAILOS_WING&&!this.wakes.has(shape)){
   this.wakes.set(shape,{enemy,shape,step,at:this.ctx.now()-combat.stepElapsed});
  }
  if(step.id===NAILOS_STONE)this.stone(enemy,shape,step);
  if(step.id===NAILOS_BURST)this.burst(combat.geometry,step,progress);
  return true;
 }

 private wing({shape,step}:WingWake,elapsed:number){
  const {ground}=this.ctx,visible=this.ctx.groundVisibility(shape);
  const direction=step.sweepArc==='clockwise'?1:-1;
  const progress=unit(elapsed/step.active),half=shape.angleDegrees/2;
  const front=enemyActiveGeometry(shape,step,elapsed);
  const centre=direction*(front.angle-shape.angle)/radians;
  const angleAt=(degrees:number)=>shape.angle+direction*degrees*radians;
  const radius=shape.radius;
  let vertexFloor=0;
  const visibleVertex=(p:Point)=>visible(p,vertexFloor);

  // Attach a short, curved ridge to the moving hit slice. The inside starts
  // at the raised wing, while the crest skims the original outer contact.
  const pressure=1-ease((elapsed-step.active)/.11);
  if(pressure>0){
   const release=1-ease((progress-.17)/.24),curl=10+32*ease((progress+.16)/.45);
   const strength=.34+.66*ease(progress/.23);
   ground.grid('nailosWingWake',RIDGE_SEGMENTS,5,pressure*strength,false,(u,v,p)=>{
    const {along,root,bend,spread,depth}=ridgeColumns[Math.round(u*RIDGE_SEGMENTS)];
    const grip=release*root;
    const degrees=(1-grip)*(centre+8-curl*bend)-grip*(half-4)+(v-.53)*spread;
    const angle=angleAt(Math.max(-half,Math.min(half,degrees)));
    const reach=1.11+(radius-1.53)*along+grip*.75*(1-along)+(v-.53)*depth;
    vertexFloor=this.projectSurface(shape,angle,0,Math.min(radius,reach),.075+.42*along*(1-v),p);
   },undefined,visibleVertex,{coverage:(_p,u)=>ease(u/.145)});
  }

  // Only the grit lags. Once kicked up, each patch remains on the ground
  // where the leading edge passed, even as the next shoulder takes over.
  const slice=front.angleDegrees/shape.angleDegrees;
  if(elapsed<=WING_GRIT_DELAY)return;
  const ageAt=(u:number)=>elapsed-WING_GRIT_DELAY-(slice>=1?0:step.active*unit((u-slice)/(1-slice)));
  ground.grid('nailosWingWake',24,4,.58,false,(u,v,p)=>{
   const age=ageAt(u),angle=angleAt((u-.5)*shape.angleDegrees);
   const reach=radius-1.93+2.17*(v-.35)+.73*ease(age/.2);
   const lift=.07+.21*Math.sin(Math.PI*unit(age/.25))*(1-v);
   vertexFloor=this.projectSurface(shape,angle,0,Math.min(radius,reach),lift,p);
  },undefined,visibleVertex,{coverage:(_p,u)=>{
   const age=ageAt(u);
   return ease(age/.05)*(1-ease((age-.04)/.145));
  }});
  if(this.ctx.reducedMotion())return;
  for(const {along,size,reach} of gritBursts){
   const flight=ageAt(along)/WING_GRIT_LIFE;
   if(flight<=0||flight>=1)continue;
   const angle=angleAt((along-.5)*shape.angleDegrees+5*flight);
   const height=.08+4*flight*(1-flight)*(.21+size);
   const alpha=ease(flight/.12)*(1-ease((flight-.5)/.5));
   const chip=local(shape,angle,0,radius-1.32+reach*flight);
   const spin=angle+direction*(along*16+flight*3);
   ground.grid('nailosSlab',1,1,alpha,along>.5,(u,v,p)=>{
    vertexFloor=this.projectSurface(chip,spin,(u-.5)*size,(v-.5)*size*.76,height,p);
   },undefined,visibleVertex);
  }
 }

 private billboard(kind:typeof pillars[number],at:Point,width:number,height:number,lift:number,opacity:number){
  const {ground,camera}=this.ctx;
  const right=camera?.node.right,up=camera?.node.up;
  const floor=this.ctx.height(at)+lift;
  ground.grid(kind,2,2,opacity,false,(u,v,p)=>{
   const x=(u-.5)*width,y=(.967-v)*height;
   p.set(at.x+(right?.x??1)*x+(up?.x??0)*y,floor+(right?.y??0)*x+(up?.y??1)*y,at.z+(right?.z??0)*x+(up?.z??0)*y);
  });
 }

 private stone(enemy:EnemyState,shape:EnemyResolvedGeometry,step:EnemyAttackStep){
  const combat=enemy.combat!,delay=step.impactDelaySeconds!;
  const elapsed=combat.stepElapsed;
  if(elapsed<delay){
   const {ground,height}=this.ctx,angle=shape.angle,t=unit(elapsed/delay);
   const reach=dist(combat.origin,shape);
   const start=local(combat.origin,angle,0,Math.min(1.12,reach*.32)),tip=between(start,shape,t);
   const startY=height(start)+1.53,endY=height(shape)+.09;
   // A heavy slab rises out of the overhead release and tips down into the locked point.
   const span=Math.max(.25,dist(start,shape)),crest=Math.min(1.38,.43+reach*.097);
   const altitude=(time:number)=>startY+(endY-startY)*time+4*crest*time*(1-time);
   const slope=(endY-startY+4*crest*(1-2*t))/span;
   const worldY=altitude(t);
   const stoneLength=1.58,stoneWidth=.84,trailOffset=Math.min(span*t,stoneLength*.90);
   const shadow=local(tip,angle,0,-stoneLength*.49);
   ground.stamp('nailosDust',shadow,angle,.94,.64,.18+.16*ease(t),false,'#433c31');
   const trail=local(tip,angle,0,-trailOffset);
   ground.releaseFlight('nailosDust',trail,angle,altitude(t-trailOffset/span)-height(trail),1.17,.36,.35*ease(t/.19),.88,slope);
   ground.releaseFlight('nailosSlab',tip,angle,worldY-height(tip),stoneLength,stoneWidth,1,.985,slope,true);
   return;
  }
  const key=combat.castId+':'+combat.stepIndex;
  if(this.impacts.some(mark=>mark.key===key))return;
  this.impacts.push({key,shape,at:this.ctx.now()-(elapsed-delay)});
  this.ctx.host.burst('dust',shape,.12,this.ctx.reducedMotion()?4:10,.66,'#bca78a');
 }

 private burst(shapes:readonly EnemyResolvedGeometry[],step:EnemyAttackStep,progress:number){
  const {ground,height,visible}=this.ctx;
  for(const shape of shapes){
   const front=enemyActiveGeometry(shape,step,progress*step.active);
   const inner=Math.max(shape.innerRadius,front.innerRadius-.62),originFloor=height(shape);
   let vertexFloor=0;
   const visibleVertex=(p:Point)=>visible(shape,p,originFloor,vertexFloor);
   ground.grid('nailosSweep',8,3,.64*(1-ease((progress-.83)/.17)),false,(u,v,p)=>{
    const angle=front.angle+(u-.5)*front.angleDegrees*radians;
    vertexFloor=this.projectSurface(front,angle,0,inner+(front.radius-inner)*v,.055+.13*v,p);
   },undefined,visibleVertex,{coverage:(_p,u,v)=>ease(u/.14)*ease((1-u)/.14)*ease(v/.64)*ease((1-v)/.12)});
   for(const bend of [-.30,0,.30]){
    const angle=front.angle+bend*front.angleDegrees*radians;
    const at=local(front,angle,0,Math.max(front.innerRadius,front.radius-.38));
    if(!visible(shape,at,originFloor))continue;
    const spread=Math.max(.48,2*front.radius*Math.sin(front.angleDegrees*radians/2)/3);
    ground.grid('nailosShards',2,2,1,false,(u,v,p)=>{
     vertexFloor=this.projectSurface(at,angle,(v-.5)*spread,(u-.58)*1.44,.12+(1-v)*.42,p);
    },undefined,visibleVertex);
   }
  }
 }

 projectile(q:ProjectileState){
  return q.enemyMoveId===NAILOS_HOOK;
 }

 private paintChain(origin:Point,head:Point,opacity:number){
  const {ground,height}=this.ctx;
  const gap=dist(origin,head);
  if(gap<.10)return;
  const angle=Math.atan2(head.x-origin.x,head.z-origin.z);
  const hookLength=Math.min(1.28,gap+.24),hookTip=.985,hookHeight=.48;
  const span=Math.max(0,gap-hookLength*hookTip+.13);
  if(span>.10){
   const fromY=height(origin)+.78,toY=height(head)+hookHeight;
   const sag=Math.min(.25,span*.035);
   const count=Math.ceil(span/.43),stride=span/count;
   for(let i=0;i<count;i++){
    const t=(i+.5)/count,at=local(origin,angle,0,stride*(i+.5));
    const y=fromY+(toY-fromY)*t-sag*Math.sin(Math.PI*t);
    const slope=(toY-fromY-sag*Math.PI*Math.cos(Math.PI*t))/span;
    // Alternate the apparent roll of each forged link without stretching a tiled chain.
    ground.releaseFlight('nailosChain',at,angle,y-height(at),stride*1.46,i%2?.165:.33,opacity,.5,slope,true);
   }
  }
  ground.releaseFlight('nailosHook',head,angle,hookHeight,hookLength,hookLength*.625,opacity,hookTip,0,true);
 }

 update(game:GameSession){
  const s=game.state,now=s.time,{ground,height,visible}=this.ctx;
  for(const [shape,wake] of this.wakes){
   const {enemy}=wake,elapsed=now-wake.at;
   if(elapsed>=wake.step.active+WING_GRIT_DELAY+WING_GRIT_LIFE||enemy.hp<=0||enemy.bossReturning||enemy.phase==='stagger'||!s.enemies.includes(enemy)){
    this.wakes.delete(shape);
   }else if(elapsed>=0)this.wing(wake,elapsed);
  }
  let liveImpacts=0;
  for(const mark of this.impacts){
   const elapsed=now-mark.at;
   if(elapsed>=.70)continue;
   this.impacts[liveImpacts++]=mark;
   const age=unit(elapsed/.70),originFloor=height(mark.shape);
   ground.releaseImpact('nailosImpact',mark.shape,1-ease(age),p=>visible(mark.shape,p,originFloor));
  }
  this.impacts.length=liveImpacts;
  for(const hazard of s.enemyHazards){
   if(hazard.profileId!==NAILOS_ID||hazard.moveId!==NAILOS_BARRIERS||hazard.remaining<=0)continue;
   const age=2-hazard.remaining,appear=ease(age/.13),sink=ease(1-hazard.remaining/.20),rise=appear*(1-sink);
   for(const [index,shape] of hazard.geometry.entries()){
    ground.stamp('nailosFooting',shape,shape.angle+index*.74,shape.radius*2.68,shape.radius*2.25,.94*rise,index===1);
    if(age<.38)ground.stamp('nailosDust',shape,shape.angle,1.85,1.55,.7*(1-ease(age/.38)));
    this.billboard(pillars[index%pillars.length],shape,shape.radius*2.28,1.46,-1.34*(1-rise),1-.65*sink);
   }
  }
  for(const q of s.projectiles){
   if(q.enemyMoveId!==NAILOS_HOOK||!q.enemyId||q.remaining<=0||!q.origin)continue;
   const chain=this.chains.get(q.enemyId);
   if(chain){chain.origin=q.origin;chain.head.x=q.x;chain.head.z=q.z;chain.seenAt=now;}
   else this.chains.set(q.enemyId,{origin:q.origin,head:position(q),seenAt:now});
  }
  for(const [id,chain] of this.chains){
   const age=now-chain.seenAt;
   if(age>.24||!s.enemies.some(e=>e.id===id&&e.hp>0&&!e.bossReturning)){this.chains.delete(id);continue;}
   const phase=ease(age/.24);
   this.paintChain(chain.origin,phase===0?chain.head:between(chain.head,chain.origin,phase),1-.55*phase);
  }
 }

 clear(){
  this.impacts=[];
  this.wakes.clear();
  this.chains.clear();
 }
}
