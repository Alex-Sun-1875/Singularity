import {AnimationClip,AnimationState,Director,Node,Quat,Vec3,director,instantiate,type SkeletalAnimation} from 'cc';
import type {ActionState} from '../../core/GameSession';
import {PlayerStationaryFootwork} from './PlayerStationaryFootwork';
import {TwoBoneLegIK} from './TwoBoneLegIK';

type Joint={node:Node;sample:Node;runSample:Node;leftSample:Node;rightSample:Node};
type Gait='walk'|'run';
type StrideLeg={ik:TwoBoneLegIK;joint:Joint;side:number;groundY:number;pole:Vec3;restRotation:Quat;target:Vec3;rotation:Quat};
type SavedJoint={node:Node;position:Vec3;rotation:Quat;appliedPosition:Vec3;appliedRotation:Quat};
const angle=(value:number)=>Math.atan2(Math.sin(value),Math.cos(value));

type SamplerMask=NonNullable<Parameters<AnimationState['initialize']>[2]>;
function sampledJoints(root:Node,kept:ReadonlySet<Node>):SamplerMask {
 // The 3.8.8 legacy sampler reads the mask's joint list. Its mask asset
 // constructor is not exported in the cropped runtime, so adapt that data
 // without pulling in the animation graph. Native pose QA covers this bridge.
 const joints:{path:string;enabled:boolean}[]=[];
 const visit=(node:Node,path:string)=>{
  if(!kept.has(node))joints.push({path,enabled:false});
  for(const child of node.children)visit(child,path?path+'/'+child.name:child.name);
 };
 visit(root,'');return {joints} as SamplerMask;
}

/** Sample the existing stride on a small, renderer-free skeleton. Apply only
 * its hips/legs after Cocos has evaluated the authoritative action pose. */
export class PlayerCombatLocomotion {
 private readonly sampleRoot:Node;
 private readonly runRoot:Node;
 private readonly leftRoot:Node;private readonly rightRoot:Node;
 private readonly leftStride:AnimationState;private readonly rightStride:AnimationState;
 private leftWeight=0;private rightWeight=0;private smoothSpeed=0;private frameDt=0;private frameHeading=0;private frameFacing:number|undefined;
 private readonly authoredPosition=new Vec3();private readonly authoredRotation=new Quat();
 private readonly samples:Record<Gait,AnimationState>;
 private readonly joints:Joint[]=[];
 private readonly braceJoints:Joint[]=[];
 private readonly staffBrace:AnimationState|undefined;
 private readonly braceRoot:Node|undefined;
 private braceSampled=false;
 private braceWeight=0;
 private readonly pelvis:Joint;
 private readonly spine:Node;
 private readonly blendedPosition=new Vec3();
 private readonly upperRotation=new Quat();
 private readonly rotation=new Quat();
 private readonly inverse=new Quat();
 private readonly turn=new Quat();
 private weight=0;
 private phase=0;
 private heading=0;
 private runWeight=0;
 private travelHeading=0;
 private lastRootYaw=0;
 private frameBlend=0;
 private readonly travel=new Vec3();
 private readonly localTravel=new Vec3();
 private readonly rootForward=new Vec3();
 private readonly motionRotation=new Quat();
 private readonly sampleBasisInverse=new Quat();
 private readonly samplePosition=new Vec3();
 private readonly runPosition=new Vec3();
 private readonly sampleRotation=new Quat();
 private readonly footRotation=new Quat();
 private readonly legAxis=new Vec3();
 private readonly strideLegs:StrideLeg[]=[];
 private stanceCenterZ=0;
 private backward=false;
 private gait:Gait='walk';
 private paused=false;
 private readonly footwork:PlayerStationaryFootwork|undefined;
 private readonly sourcePose:SavedJoint[];
 private poseSaved=false;private poseApplied=false;
 private manualSockets=false;
 private readonly autoSockets:SkeletalAnimation['sockets'];

 static create(skeletal:SkeletalAnimation,clips:Record<string,AnimationClip>,stride:Record<Gait,number>){
  const root=skeletal.node,sockets=skeletal.sockets;
  const find=(node:Node,name:string):Node|undefined=>node.name===name?node:node.children.map(child=>find(child,name)).find(Boolean);
  const pelvis=find(root,'pelvis'),spine=find(root,'spine_01'),left=find(root,'thigh_l'),right=find(root,'thigh_r');
  if(!pelvis||!spine||!left||!right||!clips.idle||!clips.walk||!clips.run)return;
  return new PlayerCombatLocomotion(root,clips,stride,pelvis,spine,left,right,sockets,skeletal);
 }

 private constructor(private readonly root:Node,clips:Record<string,AnimationClip>,private readonly stride:Record<Gait,number>,pelvis:Node,spine:Node,left:Node,right:Node,sockets:readonly {path:string;target:Node|null}[],private readonly skeletal:SkeletalAnimation){
  this.spine=spine;
  this.autoSockets=skeletal.sockets;
  const lower=new Set<Node>(),leg=(node:Node)=>{lower.add(node);for(const child of node.children)leg(child);};
  leg(left);leg(right);
  const arm=new Set<Node>(),collectArm=(node:Node)=>{arm.add(node);for(const child of node.children)collectArm(child);};
  const findArm=(node:Node):Node|undefined=>node.name==='clavicle_r'?node:node.children.map(findArm).find(Boolean),clavicle=findArm(spine);if(clavicle)collectArm(clavicle);
  for(let node:Node|null=pelvis;node&&node!==root;node=node.parent)lower.add(node);
  const sampled=new Set(lower),include=(node:Node)=>{sampled.add(node);for(const child of node.children)include(child);};
  include(pelvis);
  const copy=(node:Node):Node=>{
   const sample=new Node(node.name);sample.setPosition(node.position);sample.setRotation(node.rotation);sample.setScale(node.scale);
   if(lower.has(node))this.joints.push({node,sample,runSample:sample,leftSample:sample,rightSample:sample});
   if(arm.has(node))this.braceJoints.push({node,sample,runSample:sample,leftSample:sample,rightSample:sample});
   for(const child of node.children)if(sampled.has(child))sample.addChild(copy(child));
   return sample;
  };
  this.sampleRoot=copy(root);
  this.runRoot=instantiate(this.sampleRoot);this.leftRoot=instantiate(this.sampleRoot);this.rightRoot=instantiate(this.sampleRoot);
  const pathOf=(node:Node)=>{const path:string[]=[];for(let current:Node|null=node;current&&current!==this.sampleRoot;current=current.parent)path.unshift(current.name);return path.join('/');};
  for(const joint of this.joints){const path=pathOf(joint.sample);joint.runSample=this.runRoot.getChildByPath(path)!;joint.leftSample=this.leftRoot.getChildByPath(path)!;joint.rightSample=this.rightRoot.getChildByPath(path)!;}
  this.pelvis=this.joints.find(joint=>joint.node===pelvis)!;
  this.sourcePose=[...this.joints.map(joint=>joint.node),spine,...this.braceJoints.map(joint=>joint.node)].map(node=>({node,position:new Vec3(),rotation:new Quat(),appliedPosition:new Vec3(),appliedRotation:new Quat()}));
  const strideMask=sampledJoints(this.sampleRoot,new Set(this.joints.map(joint=>joint.sample)));
  // Calibrate planted feet from the authored idle pose on a separate copy.
  // The walk and run samplers keep their original initial pose and bindings.
  const stance=instantiate(this.sampleRoot),idle=new AnimationState(clips.idle);
  idle.initialize(stance,undefined,strideMask);idle.sample();
  this.footwork=PlayerStationaryFootwork.create(root,stance,sockets);
  // Sample clones retain the importer’s axis conversion. Their world pose
  // is Y-up, while coordinates local to the FBX root are not.
  Quat.invert(this.sampleBasisInverse,this.sampleRoot.worldRotation);
  for(const [thigh,side] of [[left,1],[right,-1]] as const){
   const calf=thigh.getChildByName(side===1?'calf_l':'calf_r'),foot=calf?.getChildByName(side===1?'foot_l':'foot_r');
   const joint=this.joints.find(item=>item.node===foot),reference=joint&&stance.getChildByPath(pathOf(joint.sample));
   const toe=reference?.getChildByName(side===1?'ball_l':'ball_r');
   if(!calf||!foot||!joint||!reference||!toe)continue;
   Vec3.subtract(this.samplePosition,reference.worldPosition,stance.worldPosition);
   this.stanceCenterZ+=this.samplePosition.z/2;
   this.strideLegs.push({ik:new TwoBoneLegIK(thigh,calf,foot),joint,side,groundY:this.samplePosition.y,pole:new Vec3(),restRotation:reference.worldRotation.clone(),target:new Vec3(),rotation:new Quat()});
  }
  idle.destroy();stance.destroy();
  const sample=(gait:Gait)=>{const state=new AnimationState(clips[gait]);state.initialize(gait==='run'?this.runRoot:this.sampleRoot,undefined,strideMask);state.wrapMode=AnimationClip.WrapMode.Loop;return state;};
  this.samples={walk:sample('walk'),run:sample('run')};
  if(!clips.strafe_left||!clips.strafe_right)throw new Error('Native directional movement clips were not prepared');
  this.leftStride=new AnimationState(clips.strafe_left);this.leftStride.initialize(this.leftRoot,undefined,strideMask);this.leftStride.wrapMode=AnimationClip.WrapMode.Loop;
  this.rightStride=new AnimationState(clips.strafe_right);this.rightStride.initialize(this.rightRoot,undefined,strideMask);this.rightStride.wrapMode=AnimationClip.WrapMode.Loop;
  if(clips.idle_staff){
   // A separate sampler prevents the held-arm pose from averaging the stride
   // during the few frames that blend from a hit back into moving combat.
   this.braceRoot=instantiate(this.sampleRoot);
   for(const joint of this.braceJoints){const path:string[]=[];for(let node:Node|null=joint.sample;node&&node!==this.sampleRoot;node=node.parent)path.unshift(node.name);joint.sample=this.braceRoot.getChildByPath(path.join('/'))!;}
   const braceMask=sampledJoints(this.braceRoot,new Set(this.braceJoints.map(joint=>joint.sample)));
   this.staffBrace=new AnimationState(clips.idle_staff);this.staffBrace.initialize(this.braceRoot,undefined,braceMask);
  }
  director.on(Director.EVENT_BEFORE_UPDATE,this.restorePose,this);
  director.on(Director.EVENT_AFTER_UPDATE,this.apply,this);
 }

 get active(){return this.weight>0||!!this.footwork?.active||this.braceWeight>0;}
 get stridePhase(){return this.phase;}
 setPaused(paused:boolean){
  const changed=this.paused!==paused;this.paused=paused;
  if(!changed)return;
  if(!paused)this.restorePose();
  else if(this.active&&this.poseApplied){
   for(const pose of this.sourcePose){if(!Vec3.equals(pose.node.position,pose.appliedPosition))pose.node.setPosition(pose.appliedPosition);if(!Quat.equals(pose.node.rotation,pose.appliedRotation))pose.node.setRotation(pose.appliedRotation);}
   this.poseSaved=true;
  }
 }
 reset(){this.restorePose(true);this.weight=0;this.phase=0;this.heading=0;this.runWeight=0;this.leftWeight=0;this.rightWeight=0;this.smoothSpeed=0;this.backward=false;this.footwork?.reset();this.poseApplied=false;this.braceWeight=0;}
 setStaffHit(active:boolean,dt:number){
  this.braceWeight=active&&this.staffBrace?1:Math.max(0,this.braceWeight-dt/.06);
  if(this.braceWeight>0&&this.staffBrace&&!this.braceSampled){
   // Cocos commits the sampled pose in its animation update. The detached
   // brace rig keeps these transforms for later hits and the exit blend.
   this.staffBrace.sample();this.braceSampled=true;
  }
 }
 setManualSockets(manual:boolean){
  if(this.manualSockets===manual)return;
  // Automatic sockets populate Cocos's per-frame joint matrix cache before
  // late pose corrections. Sample the same registered targets after our pose
  // instead, so real-time skinning and attached props see identical bones.
  this.skeletal.sockets=manual?[]:this.autoSockets;this.manualSockets=manual;
 }

 private restorePose(force=false){
  if(!this.poseSaved||this.paused&&!force)return;
  // Imported clips may omit constant channels. Undo the previous procedural
  // correction before evaluating the next frame so it cannot accumulate.
  for(const pose of this.sourcePose)if(pose.node.isValid){if(!Vec3.equals(pose.node.position,pose.position))pose.node.setPosition(pose.position);if(!Quat.equals(pose.node.rotation,pose.rotation))pose.node.setRotation(pose.rotation);}
  this.poseSaved=false;
 }

 update(dt:number,speed:number,worldHeading:number,gait:Gait,enabled:boolean,blocked:boolean,basePhase?:number,action?:ActionState,baseGait:Gait='walk',facingHeading?:number){
  this.paused=false;this.frameDt=dt;this.frameHeading=worldHeading;this.frameFacing=facingHeading;
  if(blocked){this.reset();return;}
  const travelling=speed>.08,stepping=enabled&&travelling;
  this.frameBlend=1-Math.exp(-dt*8);
  Quat.multiply(this.motionRotation,this.root.worldRotation,this.sampleBasisInverse);
  if(stepping){this.footwork?.update(dt,undefined,true);if(!this.footwork?.active)this.footwork?.reset();}
  else this.footwork?.update(dt,enabled?action:undefined);
  if(stepping&&this.weight===0){
   if(basePhase!==undefined){this.phase=basePhase%1;this.weight=1;}
   this.runWeight=basePhase===undefined?0:baseGait==='run'?1:0;
   this.rootForward.set(0,0,1);Vec3.transformQuat(this.rootForward,this.rootForward,this.motionRotation);
   this.lastRootYaw=Math.atan2(this.rootForward.x,this.rootForward.z);this.heading=0;
   this.travelHeading=basePhase===undefined?worldHeading:this.lastRootYaw;
  }
  this.weight=Math.max(0,Math.min(1,this.weight+(stepping?1:-1)*dt/.16));
  if(this.weight===0){this.leftWeight=0;this.rightWeight=0;return;}
  if(travelling){
   this.travelHeading=angle(this.travelHeading+angle(worldHeading-this.travelHeading)*this.frameBlend);
   this.travel.set(Math.sin(this.travelHeading),0,Math.cos(this.travelHeading));
   Quat.invert(this.inverse,this.motionRotation);Vec3.transformQuat(this.localTravel,this.travel,this.inverse);
   const side=Math.abs(this.localTravel.x),rear=Math.max(0,-this.localTravel.z);
   // Lateral combat steps stay in the authored walk's alternating support;
   // mixing in the forward jog introduces a two-foot flight and wide scissor.
   const runTarget=gait==='run'?Math.min(1,Math.max(0,(speed-1.5)/1.8))*(1-rear)*(1-side):0;
   this.runWeight+=(runTarget-this.runWeight)*(1-Math.exp(-dt*7));
   this.gait=this.runWeight>.5?'run':'walk';this.backward=this.localTravel.z<-.1;
   const walkCycle=this.samples.walk.clip.duration*this.stride.walk,runCycle=this.samples.run.clip.duration*this.stride.run;
   const cycle=(walkCycle+(runCycle-walkCycle)*this.runWeight)*(1-.25*Math.max(side,rear));
   this.smoothSpeed+=(speed-this.smoothSpeed)*(1-Math.exp(-dt*8));
   const strafe=this.leftWeight+this.rightWeight;
   // Authored step cycles share one phase. Playback changes smoothly with
   // travel speed, without choosing a new duration for each individual foot.
   // Calibrate one lateral cycle to a longer travel distance, keeping the
   // authored support phases intact while avoiding rapid small steps.
   const effectiveCycle=cycle+(1.00-cycle)*strafe,effectiveSpeed=speed+(this.smoothSpeed-speed)*strafe;
   const cadence=Math.min(effectiveSpeed/Math.max(.001,effectiveCycle),(1.65+this.runWeight*.55)*(1-strafe)+2.15*strafe);
   this.phase=(this.phase+cadence*dt)%1;
  }
  this.samples.walk.time=this.phase*this.samples.walk.clip.duration;this.samples.walk.sample();
  this.samples.run.time=this.phase*this.samples.run.clip.duration;this.samples.run.sample();
  // Queue samples before Cocos flushes the frame's animation blend. A supplied
  // facing angle already determines the weights used by the late pose pass.
  if(facingHeading!==undefined)this.updateStrafeWeights(facingHeading);
  const strafe=Math.min(1,this.leftWeight+this.rightWeight),rightMix=strafe>.0001?this.rightWeight/strafe:0;
  if(facingHeading===undefined||strafe>0&&rightMix!==1){this.leftStride.time=this.phase*this.leftStride.clip.duration;this.leftStride.sample();}
  if(facingHeading===undefined||strafe>0&&rightMix!==0){this.rightStride.time=this.phase*this.rightStride.clip.duration;this.rightStride.sample();}
 }

 private updateStrafeWeights(facing:number):void {
  const angle=this.frameHeading-facing,x=Math.sin(angle),z=Math.cos(angle);
  const amount=Math.max(0,Math.min(1,(Math.abs(x)-.20)/.60))*(1-Math.max(0,Math.min(1,(-z-.15)/.35)));
  const ease=1-Math.exp(-this.frameDt*14);
  // In the imported Y-up model frame, negative X travels to the clip's left.
  this.leftWeight+=((x<0?amount:0)-this.leftWeight)*ease;
  this.rightWeight+=((x>0?amount:0)-this.rightWeight)*ease;
  if(this.leftWeight<.002&&x>=0)this.leftWeight=0;if(this.rightWeight<.002&&x<=0)this.rightWeight=0;
 }

 private applyStride(){
  Quat.multiply(this.motionRotation,this.root.worldRotation,this.sampleBasisInverse);Quat.invert(this.inverse,this.motionRotation);
  Vec3.transformQuat(this.localTravel,this.travel,this.inverse);
  const side=Math.abs(this.localTravel.x),rear=Math.max(0,-this.localTravel.z),warp=Math.max(side,rear);
  // Use the actual travel vector in the final model frame. Opposite inputs
  // crossfade the two matched cycles directly, without turning through a
  // backwards walk or resetting the planted leg when a new attack starts.
  this.rootForward.set(0,0,1);Vec3.transformQuat(this.rootForward,this.rootForward,this.motionRotation);
  const rootYaw=Math.atan2(this.rootForward.x,this.rootForward.z),facing=this.frameFacing??rootYaw;
  // Bow aim rotates the imported model to bind the authored upper-body pose.
  // Select directional steps in the player's facing frame, then compensate
  // that binding on the lower skeleton so both lateral directions agree.
  if(this.frameFacing===undefined)this.updateStrafeWeights(facing);
  const strafe=Math.min(1,this.leftWeight+this.rightWeight),rightMix=strafe>.0001?this.rightWeight/strafe:0;
  // Compensate a change in the model's bow binding before easing the hips.
  // The world-space legs then turn continuously when a draw starts or ends.
  this.heading=angle(this.heading-angle(rootYaw-this.lastRootYaw));this.lastRootYaw=rootYaw;
  // A modest pelvic turn and the feet must agree while the torso keeps aim.
  const targetHeading=Math.asin(Math.max(-1,Math.min(1,this.localTravel.x)))*.16;
  this.heading=Math.max(-.60,Math.min(.60,angle(this.heading+angle(targetHeading-this.heading)*this.frameBlend)));
  this.upperRotation.set(this.spine.worldRotation);
  for(const joint of this.joints){
   Vec3.lerp(this.blendedPosition,joint.sample.position,joint.runSample.position,this.runWeight);
   Quat.slerp(this.sampleRotation,joint.sample.rotation,joint.runSample.rotation,this.runWeight);
   if(strafe>0){
    if(rightMix===0){
     this.authoredPosition.set(joint.leftSample.position);this.authoredRotation.set(joint.leftSample.rotation);
    }else if(rightMix===1){
     this.authoredPosition.set(joint.rightSample.position);this.authoredRotation.set(joint.rightSample.rotation);
    }else{
     Vec3.lerp(this.authoredPosition,joint.leftSample.position,joint.rightSample.position,rightMix);
     Quat.slerp(this.authoredRotation,joint.leftSample.rotation,joint.rightSample.rotation,rightMix);
    }
    Vec3.lerp(this.blendedPosition,this.blendedPosition,this.authoredPosition,strafe);
    Quat.slerp(this.sampleRotation,this.sampleRotation,this.authoredRotation,strafe);
   }
   Vec3.lerp(this.blendedPosition,joint.node.position,this.blendedPosition,this.weight);
   Quat.slerp(this.rotation,joint.node.rotation,this.sampleRotation,this.weight);
   if(joint===this.pelvis||joint===this.joints[0]&&strafe>0){
    const turn=(joint===this.pelvis?this.heading*(1-strafe):0)+(joint===this.joints[0]?angle(facing-rootYaw)*strafe:0);
    Quat.fromAxisAngle(this.turn,Vec3.UP,turn*this.weight);
    const parent=joint.node.parent!.worldRotation;
    Quat.invert(this.inverse,parent);Quat.multiply(this.turn,this.inverse,this.turn);Quat.multiply(this.turn,this.turn,parent);
    Quat.multiply(this.rotation,this.turn,this.rotation);
   }
   if(!Vec3.equals(joint.node.position,this.blendedPosition))joint.node.setPosition(this.blendedPosition);
   if(!Quat.equals(joint.node.rotation,this.rotation))joint.node.setRotation(this.rotation);
  }
  // Directional clips already contain hips, knee bend, ankle roll and toe-off.
  // Their authored foot paths must not be warped/clamped a second time.
  if(strafe>.002){this.spine.setWorldRotation(this.upperRotation);return;}
  // Forward running already has a complete authored leg pose. In particular,
  // a raised boot's toe can point behind the body without reversing its knee.
  if(warp<.015&&Math.abs(this.heading)<.015){this.spine.setWorldRotation(this.upperRotation);return;}
  let sink=0,lowestLift=Infinity;
  for(const leg of this.strideLegs){
   Vec3.subtract(this.samplePosition,leg.joint.sample.worldPosition,this.sampleRoot.worldPosition);
   Vec3.subtract(this.runPosition,leg.joint.runSample.worldPosition,this.runRoot.worldPosition);
   Vec3.lerp(this.samplePosition,this.samplePosition,this.runPosition,this.runWeight);
   // Preserve the native lane width. Mapping the full forward stride sideways
   // and adding another lane offset pulled both hips into an abducted pose.
   const along=(this.samplePosition.z-this.stanceCenterZ)*(1-warp*.25)*(1-side*.42);
   const lane=this.samplePosition.x;
   const footX=lane+this.localTravel.x*along;
   const lateral=leg.side>0?Math.max(.035*side,footX):Math.min(-.035*side,footX);
   this.samplePosition.set(lateral,leg.groundY+(this.samplePosition.y-leg.groundY)*(1-warp*.55),this.stanceCenterZ+this.localTravel.z*along+leg.side*side*.035);
   Vec3.transformQuat(leg.target,this.samplePosition,this.motionRotation);Vec3.add(leg.target,leg.target,this.root.worldPosition);
   lowestLift=Math.min(lowestLift,leg.target.y-this.root.worldPosition.y-leg.groundY);
   this.sampleRotation.set(leg.joint.sample.worldRotation);
   this.footRotation.set(leg.joint.runSample.worldRotation);
   Quat.slerp(leg.rotation,this.sampleRotation,this.footRotation,this.runWeight);
   Quat.slerp(leg.rotation,leg.rotation,leg.restRotation,warp*.85);
   const hip=leg.ik.thigh.worldPosition,knee=leg.ik.calf.worldPosition,foot=leg.ik.foot.worldPosition;
   Vec3.subtract(this.legAxis,foot,hip);
   Vec3.subtract(this.samplePosition,knee,hip);Vec3.projectOnPlane(leg.pole,this.samplePosition,this.legAxis);
   if(leg.pole.lengthSqr()<.000001)leg.pole.set(this.rootForward);else leg.pole.normalize();
   Vec3.lerp(leg.pole,leg.pole,this.rootForward,side*.85).normalize();
   const reach=Vec3.distance(hip,knee)+Vec3.distance(knee,foot)-.006,dx=hip.x-leg.target.x,dz=hip.z-leg.target.z;
   sink=Math.min(sink,leg.target.y+Math.sqrt(Math.max(.0001,reach*reach-dx*dx-dz*dz))-hip.y);
  }
  // Side steps use a grounded walk, with the other knee free to swing.
  // Remove residual two-foot lift from walk/run blending during a direction change.
  const groundShift=Math.max(0,lowestLift)*side;
  for(const leg of this.strideLegs)leg.target.y-=groundShift;
  sink-=groundShift+side*.025;
  if(sink<0){this.blendedPosition.set(this.pelvis.node.worldPosition);this.blendedPosition.y+=Math.max(-.12,sink)*this.weight;this.pelvis.node.setWorldPosition(this.blendedPosition);}
  Quat.fromAxisAngle(this.turn,this.rootForward,-this.localTravel.x*side*.045*this.weight);
  Quat.multiply(this.upperRotation,this.turn,this.upperRotation);
  this.spine.setWorldRotation(this.upperRotation);
  Quat.fromAxisAngle(this.turn,Vec3.UP,this.heading*this.weight*(1-strafe));
  for(const leg of this.strideLegs){
   Quat.multiply(this.footRotation,this.motionRotation,leg.rotation);Quat.multiply(this.footRotation,this.turn,this.footRotation);
   // Carry the authored bend plane into the adjusted step. A toe direction is
   // an ankle pose, and is not a valid knee pole during the run's swing phase.
   leg.ik.solve(leg.target,this.footRotation,this.weight,leg.pole);
  }
 }

 private apply(){
  if(this.paused){if(this.manualSockets)this.footwork?.syncSockets();return;}
  if(!this.active||!this.spine.isValid)return;
  for(const pose of this.sourcePose){pose.position.set(pose.node.position);pose.rotation.set(pose.node.rotation);}
  this.poseSaved=true;
  if(this.weight>0)this.applyStride();
  this.footwork?.apply(1-this.weight);
  if(this.braceWeight>0){
   for(const joint of this.braceJoints){Vec3.lerp(this.blendedPosition,joint.node.position,joint.sample.position,this.braceWeight);Quat.slerp(this.rotation,joint.node.rotation,joint.sample.rotation,this.braceWeight);joint.node.setPosition(this.blendedPosition);joint.node.setRotation(this.rotation);}
  }
  if(this.manualSockets)this.footwork?.syncSockets();
  for(const pose of this.sourcePose){pose.appliedPosition.set(pose.node.position);pose.appliedRotation.set(pose.node.rotation);}
  this.poseApplied=true;
 }
 inspect(){return {weight:this.weight,gait:this.gait,runWeight:this.runWeight,phase:this.phase,heading:this.heading,backward:this.backward,stationary:this.footwork?.inspect(),authoredStrafe:{left:this.leftWeight,right:this.rightWeight},staffBrace:this.braceWeight};}
 destroy(){director.off(Director.EVENT_BEFORE_UPDATE,this.restorePose,this);director.off(Director.EVENT_AFTER_UPDATE,this.apply,this);for(const state of Object.values(this.samples))state.destroy();this.staffBrace?.destroy();this.braceRoot?.destroy();this.leftStride.destroy();this.rightStride.destroy();this.leftRoot.destroy();this.rightRoot.destroy();this.runRoot.destroy();this.sampleRoot.destroy();}
}
