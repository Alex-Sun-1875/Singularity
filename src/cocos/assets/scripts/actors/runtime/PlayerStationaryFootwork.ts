import {Mat4,Node,Quat,Vec3} from 'cc';
import type {ActionState} from '../../core/GameSession';
import {actionReleaseAt} from './PlayerActionPresentation';
import {TwoBoneLegIK} from './TwoBoneLegIK';

type Leg={ik:TwoBoneLegIK;anchor:Vec3;rotation:Quat;forward:Vec3;target:Vec3;stance:{node:Node;rotation:Quat}[]};
type Socket={path:string;target:Node|null};
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
const smooth=(value:number)=>{const t=clamp(value);return t*t*(3-2*t);};

/** Establish a shared stance, then transfer load between both planted legs. */
export class PlayerStationaryFootwork {
 private readonly inverse=new Mat4();private readonly rotation=new Quat();private readonly footRotation=new Quat();
 private readonly offset=new Vec3();private readonly localOffset=new Vec3();private readonly position=new Vec3();
 private readonly socketMatrix=new Mat4();
 private readonly bindings:{bone:Node;target:Node}[];
 private weight=0;private load=0;
 private actionId:string|undefined;
 private stanceProgress=0;private quietTime=0;private prepared=false;private rearIndex=1;
 private drive=0;private rearShare=.5;
 private reach=0;private lift=0;private frontReach=0;private frontLift=0;private rearLift=0;
 private readonly bendDirection=new Vec3();private readonly sideDirection=new Vec3();
 private readonly retreatDirection=new Vec3();
 private readonly leftRest=new Vec3();private readonly rightRest=new Vec3();
 private readonly upperRotation=new Quat();
 static create(root:Node,stance:Node,sockets:readonly Socket[]){
  const find=(node:Node,name:string):Node|undefined=>node.name===name?node:node.children.map(child=>find(child,name)).find(Boolean);
  const pelvis=find(root,'pelvis'),spine=find(root,'spine_01'),stancePelvis=find(stance,'pelvis');
  if(!pelvis||!spine||!stancePelvis)return;
  const inverse=Mat4.invert(new Mat4(),stance.worldMatrix),inverseRotation=Quat.invert(new Quat(),stance.worldRotation);
  const [left,right]=['l','r'].map((side):Leg|undefined=>{
   const thigh=find(root,'thigh_'+side),calf=find(root,'calf_'+side),foot=find(root,'foot_'+side);
   const stanceThigh=find(stance,'thigh_'+side),stanceFoot=find(stance,'foot_'+side),stanceToe=find(stance,'ball_'+side);
   if(!thigh||!calf||!foot||!stanceThigh||!stanceFoot||!stanceToe)return;
   const rotations:Leg['stance']=[];
   const bind=(node:Node,sample:Node)=>{
    rotations.push({node,rotation:sample.rotation.clone()});
    for(const child of node.children){const reference=sample.getChildByName(child.name);if(reference)bind(child,reference);}
   };
   bind(thigh,stanceThigh);
   const forward=Vec3.subtract(new Vec3(),stanceToe.worldPosition,stanceFoot.worldPosition);
   Vec3.transformQuat(forward,forward,inverseRotation);forward.y=0;forward.normalize();
   return {ik:new TwoBoneLegIK(thigh,calf,foot),anchor:Vec3.transformMat4(new Vec3(),stanceFoot.worldPosition,inverse),rotation:Quat.multiply(new Quat(),inverseRotation,stanceFoot.worldRotation),forward,target:new Vec3(),stance:rotations};
  });
  if(!left||!right)return;
  return new PlayerStationaryFootwork(root,pelvis,spine,stancePelvis.position.clone(),stancePelvis.rotation.clone(),[left,right],sockets);
 }
 private constructor(private readonly root:Node,private readonly pelvis:Node,private readonly spine:Node,private readonly pelvisPosition:Vec3,private readonly pelvisRotation:Quat,private readonly legs:readonly Leg[],sockets:readonly Socket[]){
  this.bindings=sockets.map(socket=>({bone:root.getChildByPath(socket.path),target:socket.target})).filter((binding):binding is {bone:Node;target:Node}=>!!binding.bone&&!!binding.target);
 }
 get active(){return this.weight>0;}
 reset(){
  this.weight=0;this.load=0;this.reach=0;this.lift=0;this.frontReach=0;this.frontLift=0;this.rearLift=0;
  this.actionId=undefined;this.prepared=false;this.stanceProgress=0;this.quietTime=0;
  this.drive=0;this.rearShare=.5;this.offset.set(0,0,0);
 }
 update(dt:number,action:ActionState|undefined,moving=false){
  const ease=1-Math.exp(-dt*14);
  if(moving){
   // Hand control back to the existing stride immediately when input moves.
   this.weight=clamp(this.weight-dt/.10);this.drive*=1-ease;
   if(this.weight===0)this.reset();return;
  }
  let targetDrive=0;
  if(action){
   this.retreatDirection.set(-Math.sin(action.angle),0,-Math.cos(action.angle));this.quietTime=0;
   if(this.actionId!==action.id){
    this.actionId=action.id;
    if(!this.prepared&&action.elapsed<=dt+.035){
     this.prepared=true;
     Vec3.transformMat4(this.leftRest,this.legs[0].anchor,this.root.worldMatrix);
     Vec3.transformMat4(this.rightRest,this.legs[1].anchor,this.root.worldMatrix);
     this.rearIndex=Vec3.dot(this.leftRest,this.retreatDirection)>Vec3.dot(this.rightRest,this.retreatDirection)?0:1;
    }
   }
   const bow=action.kind.includes('bow')||action.skillId?.startsWith('BOW_');
   const held=action.kind==='bowAim',release=held?.28:actionReleaseAt(action);
   if(held)targetDrive=-.10*smooth(action.elapsed/.25);
   else if(bow)targetDrive=.07*Math.sin(Math.PI*clamp(action.elapsed/Math.max(.1,action.duration)));
   else{
    const prepare=smooth(action.elapsed/Math.max(.08,release));
    const transfer=smooth((action.elapsed-release+.045)/.15);
    const recover=smooth((action.elapsed-Math.max(release+.12,action.duration-.20))/.20);
    const strength=action.skillId?.startsWith('COM_')?.25:action.skillId?.72:.46;
    targetDrive=(-.70*prepare*(1-transfer)+.75*transfer)*(1-recover)*strength;
    if(action.duration>1&&action.elapsed>release+.18&&action.elapsed<action.duration-.20)targetDrive=.08+.025*Math.sin(action.elapsed*5);
   }
  }else this.quietTime+=dt;
  const holding=!!action||this.quietTime<.70;
  this.stanceProgress=clamp(this.stanceProgress+(holding&&this.prepared?dt/.24:-dt/.30));
  // The rear foot lands before the front foot makes its small adjustment.
  // Reversing this clock returns the front foot first after the firing chain.
  const rear=clamp(this.stanceProgress/.65),front=clamp((this.stanceProgress-.65)/.35);
  this.reach=smooth(rear);this.frontReach=smooth(front);
  this.rearLift=.030*Math.sin(Math.PI*rear)**2;this.frontLift=.014*Math.sin(Math.PI*front)**2;
  this.lift=Math.max(this.rearLift,this.frontLift);
  this.drive+=(targetDrive-this.drive)*ease;
  let share=.5-this.drive*.18;
  if(this.stanceProgress>0&&this.stanceProgress<1)share=front>0?.58:.42;
  this.rearShare+=(share-this.rearShare)*ease;
  this.load=Math.abs(this.drive);
  const active=holding&&!!action||this.stanceProgress>0;
  this.weight=clamp(this.weight+(active?1:-1)*dt/.10);
  if(this.weight===0)this.reset();
 }
 apply(blend=1){
  const weight=this.weight*blend;
  if(weight===0||!this.pelvis.isValid)return;
  // The hips and legs must share the same reference pose. Keeping the cast's
  // pelvis turn under idle leg rotations steers the knees across the feet.
  this.upperRotation.set(this.spine.worldRotation);
  Vec3.lerp(this.position,this.pelvis.position,this.pelvisPosition,weight);
  Quat.slerp(this.rotation,this.pelvis.rotation,this.pelvisRotation,weight);
  this.pelvis.setPosition(this.position);this.pelvis.setRotation(this.rotation);
  this.spine.setWorldRotation(this.upperRotation);
  Vec3.transformMat4(this.leftRest,this.legs[0].anchor,this.root.worldMatrix);
  Vec3.transformMat4(this.rightRest,this.legs[1].anchor,this.root.worldMatrix);
  Vec3.subtract(this.sideDirection,this.leftRest,this.rightRest);this.sideDirection.y=0;this.sideDirection.normalize();
  for(let i=0;i<this.legs.length;i++){
   const leg=this.legs[i],rear=i===this.rearIndex,amount=rear?this.reach:this.frontReach;
   leg.target.set(i===0?this.leftRest:this.rightRest);
   Vec3.scaleAndAdd(leg.target,leg.target,this.sideDirection,(i===0?1:-1)*.018*amount);
   Vec3.scaleAndAdd(leg.target,leg.target,this.retreatDirection,(rear?.085:-.015)*amount);
   leg.target.y+=rear?this.rearLift:this.frontLift;
  }
  // Work in the world's Y-up frame; imported FBX local axes are different.
  const rear=this.legs[this.rearIndex].target,front=this.legs[1-this.rearIndex].target;
  Vec3.add(this.offset,this.legs[0].target,this.legs[1].target);
  Vec3.subtract(this.offset,this.offset,this.leftRest);Vec3.subtract(this.offset,this.offset,this.rightRest);this.offset.multiplyScalar(.275);
  Vec3.scaleAndAdd(this.offset,this.offset,Vec3.subtract(this.localOffset,rear,front),this.rearShare-.5);
  this.offset.y=-.028*this.reach-.012*Math.abs(this.drive)-.008*this.lift/.030;
  this.offset.multiplyScalar(weight);
  let sink=0;
  for(const leg of this.legs){
   // Give the IK the ready pose's knee bend and boot orientation even when
   // the authored cast bends the knees or an outgoing stride has a foot up.
   for(const joint of leg.stance){
    Quat.slerp(this.rotation,joint.node.rotation,joint.rotation,weight);
    if(!Quat.equals(joint.node.rotation,this.rotation))joint.node.setRotation(this.rotation);
   }
   const hip=leg.ik.thigh.worldPosition,knee=leg.ik.calf.worldPosition,foot=leg.ik.foot.worldPosition,reach=Vec3.distance(hip,knee)+Vec3.distance(knee,foot)-.006;
   const dx=hip.x+this.offset.x-leg.target.x,dz=hip.z+this.offset.z-leg.target.z;
   sink=Math.min(sink,leg.target.y+Math.sqrt(Math.max(.0001,reach*reach-dx*dx-dz*dz))-hip.y-this.offset.y);
  }
  this.offset.y+=Math.max(-.18,sink)*weight;
  Vec3.add(this.position,this.pelvis.worldPosition,this.offset);this.pelvis.setWorldPosition(this.position);
  for(const leg of this.legs){
   Quat.multiply(this.footRotation,this.root.worldRotation,leg.rotation);
   Vec3.transformQuat(this.bendDirection,leg.forward,this.root.worldRotation);
   if(leg!==this.legs[this.rearIndex]){
    Quat.fromAxisAngle(this.rotation,Vec3.UP,(leg===this.legs[0]?1:-1)*.04*this.frontReach);
    Quat.multiply(this.footRotation,this.rotation,this.footRotation);Vec3.transformQuat(this.bendDirection,this.bendDirection,this.rotation);
   }
   leg.ik.solve(leg.target,this.footRotation,weight,this.bendDirection);
  }
 }
 // Rebind from the final bones, including frames that switch animation modes.
 syncSockets(){for(const {bone,target} of this.bindings)if(target.isValid&&target.parent){Mat4.invert(this.inverse,target.parent.worldMatrix);Mat4.multiply(this.socketMatrix,this.inverse,bone.worldMatrix);target.matrix=this.socketMatrix;}}
 inspect(){return {weight:this.weight,load:this.load,reach:this.reach,lift:this.lift,frontReach:this.frontReach,frontLift:this.frontLift,rearLift:this.rearLift,stanceProgress:this.stanceProgress,quietTime:this.quietTime,drive:this.drive,rearShare:this.rearShare,rearIndex:this.rearIndex,offset:{x:this.offset.x,y:this.offset.y,z:this.offset.z}};}
}
