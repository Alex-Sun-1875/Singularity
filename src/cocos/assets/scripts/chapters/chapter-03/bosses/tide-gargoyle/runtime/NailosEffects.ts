import type {Point} from '../../../../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../../../../core/GameSession';
import {enemyActiveGeometry,type EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../combat/data/EnemyCombat';
import {ease,unit} from '../../../../../combat/runtime/BossGroundEffects';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {NAILOS_BARRIERS,NAILOS_BURST,NAILOS_HOOK,NAILOS_ID,NAILOS_STONE,NAILOS_WING} from '../data/Nailos';

type StoneMark={key:string;shape:EnemyResolvedGeometry;at:number};
type Chain={origin:Point;head:Point;seenAt:number};
const pillars=['nailosPillar','nailosPillarBroken','nailosPillarSplit'] as const;
const radians=Math.PI/180;
const position=(p:Point):Point=>({x:p.x,z:p.z});
const between=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

export class NailosEffects implements BossVisuals {
 private impacts:StoneMark[]=[];
 private chains=new Map<string,Chain>();

 constructor(private readonly ctx:BossVisualContext){}

 release(enemy:EnemyState,step:EnemyAttackStep){
  const {host}=this.ctx;
  if(step.id===NAILOS_WING||step.id===NAILOS_BURST){
   const count=this.ctx.reducedMotion()?3:7;
   host.burst('dust',local(enemy,enemy.targetAngle,0,1),.09,count,.57,'#c6b39a');
  }
  // The boss's release, active frames and projectile own the complete effect.
  return true;
 }

 active(enemy:EnemyState,step:EnemyAttackStep,progress:number){
  const combat=enemy.combat!,shape=combat.geometry[0];
  if(!shape)return true;
  if(step.id===NAILOS_WING)this.wing(shape,step,progress);
  if(step.id===NAILOS_STONE)this.stone(enemy,shape,step);
  if(step.id===NAILOS_BURST)this.burst(combat.geometry,step,progress);
  return true;
 }

 private wing(shape:EnemyResolvedGeometry,step:EnemyAttackStep,progress:number){
  const current=enemyActiveGeometry(shape,step,progress*step.active);
  const {ground,height,visible}=this.ctx;
  const sideSign=step.sweepArc==='clockwise'?1:-1;
  const halfArc=shape.angleDegrees/2;
  const from=-halfArc*sideSign;
  const to=(current.angle-shape.angle)/radians+14*sideSign;
  ground.grid('nailosSweep',12,4,1,false,(u,v,p)=>{
   const angle=shape.angle+(from+(to-from)*u)*radians;
   const at=local(shape,angle,0,shape.radius-.95+v*1.00);
   p.set(at.x,height(at)+.075+(1-v)*.045,at.z);
  },undefined,p=>visible(shape,p),{coverage:(_p,u,v)=>ease(u/.14)*ease((1-v)/.14)});
  const tip=local(shape,current.angle,0,shape.radius-.34);
  if(visible(shape,tip))ground.stamp('nailosContact',tip,current.angle,1.3,.94,.94);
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
   // One flight axis from release to the resolved point. The tip owns the impact anchor.
   const slope=(endY-startY)/Math.max(.25,dist(start,shape));
   const worldY=startY+(endY-startY)*t;
   const stoneLength=1.50,stoneWidth=.80,trailOffset=stoneLength*.90;
   const shadow=local(tip,angle,0,-stoneLength*.49);
   ground.stamp('nailosDust',shadow,angle,.88,.60,.23+.10*t,false,'#433c31');
   const trail=local(tip,angle,0,-trailOffset);
   ground.releaseFlight('nailosDust',trail,angle,worldY-trailOffset*slope-height(trail),1.06,.31,.35*ease(t/.16),.88,slope);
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
   for(const bend of [-.30,0,.30]){
    const angle=front.angle+bend*front.angleDegrees*radians;
    const at=local(front,angle,0,Math.max(front.innerRadius,front.radius-.38));
    if(!visible(shape,at))continue;
    const spread=.55+progress*.75;
    ground.grid('nailosShards',2,2,1,false,(u,v,p)=>{
     const pos=local(at,angle,(v-.5)*spread,(u-.58)*1.44);
     p.set(pos.x,height(pos)+.12+(1-v)*.36,pos.z);
    });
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
  const s=game.state,now=s.time,{ground,visible}=this.ctx;
  this.impacts=this.impacts.filter(mark=>now-mark.at<.70);
  for(const mark of this.impacts){
   const age=unit((now-mark.at)/.70);
   ground.releaseImpact('nailosImpact',mark.shape,1-ease(age),p=>visible(mark.shape,p));
  }
  for(const hazard of s.enemyHazards){
   if(hazard.profileId!==NAILOS_ID||hazard.moveId!==NAILOS_BARRIERS||hazard.remaining<=0)continue;
   const age=2-hazard.remaining;
   for(const [index,shape] of hazard.geometry.entries()){
    const appear=ease(age/.13),sink=ease(1-hazard.remaining/.20),rise=appear*(1-sink);
    ground.stamp('nailosFooting',shape,shape.angle+index*.74,shape.radius*2.68,shape.radius*2.25,.94*rise,index===1);
    if(age<.38)ground.stamp('nailosDust',shape,shape.angle,1.85,1.55,.7*(1-ease(age/.38)));
    this.billboard(pillars[index%pillars.length],shape,shape.radius*2.28,1.46,-1.34*(1-rise),1-.65*sink);
   }
  }
  for(const q of s.projectiles){
   if(q.enemyMoveId!==NAILOS_HOOK||!q.enemyId||q.remaining<=0||!q.origin)continue;
   this.chains.set(q.enemyId,{origin:q.origin,head:position(q),seenAt:now});
  }
  for(const [id,chain] of this.chains){
   const age=now-chain.seenAt;
   if(age>.24||!s.enemies.some(e=>e.id===id&&e.hp>0&&!e.bossReturning)){this.chains.delete(id);continue;}
   this.paintChain(chain.origin,between(chain.head,chain.origin,ease(age/.24)),1-.55*ease(age/.24));
  }
 }

 clear(){
  this.impacts=[];
  this.chains.clear();
 }
}
