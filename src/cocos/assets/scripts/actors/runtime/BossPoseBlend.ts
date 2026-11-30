import {Material,SpriteFrame,Texture2D,Vec2,Vec4} from 'cc';

type Cutout={frame:SpriteFrame;origin:[number,number]};
type ArmPart=Cutout&{pivot:[number,number]};
export type BossArmSprite={upper:ArmPart;lower:ArmPart;pauldron:Cutout;wrist:[number,number];hammerHead:[number,number];behindBody:boolean;showOuterShoulder?:boolean};
// Shoulder, elbow and hammer targets, incoming elbow bend, stroke flag, wrist angle.
export type BossArmPose=[number,number,number,number,number,number,number,number,number,number];
type PoseFrame=Cutout&{texture:Texture2D;foot?:[number,number];arm?:BossArmSprite;armPose?:BossArmPose};
const mix=(from:number,to:number,t:number)=>from+(to-from)*t;
const ease=(t:number)=>t*t*(3-2*t);
const mixAngle=(from:number,to:number,t:number)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*t;
const relativeAngle=(x:number,y:number,restX:number,restY:number)=>Math.atan2(restX*y-restY*x,restX*x+restY*y);
const clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));
const walkCycleMetres=.60;
const stanceFraction=.54;
const heelLiftMetres=.16;
const swing=(phase:number)=>Math.max(0,(phase-stanceFraction)/(1-stanceFraction));
const swingTravel=(t:number)=>stanceFraction*(ease(t)-.5)-(1-stanceFraction)*t*(1-t)*(1-2*t);
const travel=(phase:number)=>(phase<=stanceFraction?stanceFraction*.5-phase:
 swingTravel(swing(phase)))*walkCycleMetres;
const rise=(phase:number)=>{
 const t=swing(phase);
 const lift=4*t*(1-t);
 return lift*lift*heelLiftMetres;
};

/** Interpolate registered frames inside a single atlas draw. */
export class BossPoseBlend {
 private current?:PoseFrame;
 private blendFrom?:PoseFrame;
 private blendTo?:PoseFrame;
 private previousClip='';
 private previousDirection=-1;
 private handoffFootX=0;
 private handoffFootY=0;
 private trackHandoffFeet=false;
 private renderedFootX=0;
 private renderedFootY=0;
 private hasRenderedFoot=false;
 private bodyFrame?:PoseFrame;
 private remaining=0;
 private handoff=0;
 private readonly bodyUV=new Vec4();
 private readonly bodyBounds=new Vec4();
 private readonly pauldronUV=new Vec4();
 private readonly pauldronBounds=new Vec4();
 private readonly footTravel=new Vec4();
 private readonly gaitTravel=new Vec4();
 private readonly armUV=new Vec4();
 private readonly armBounds=new Vec4();
 private readonly armState=new Vec4();
 private readonly upperArmUV=new Vec4();
 private readonly upperArmBounds=new Vec4();
 private readonly upperArmState=new Vec4();
 private readonly armLayer=new Vec4();
 private readonly armTip=new Vec4();
 // Shoulder rotation, forearm rotation, and their projected length ratios.
 private readonly renderedArm=new Vec4(0,0,1,1);
 private readonly startingArm=new Vec4(0,0,1,1);
 private readonly shoulderMotion=new Vec2();
 private readonly startingShoulderMotion=new Vec2();
 private readonly gripFrom=new Vec2();
 private readonly gripTo=new Vec2();
 private gripBend=0;
 private startingGripBend=0;
 private armFrame?:SpriteFrame;
 private readonly state:Vec4;
 constructor(private readonly material:Material,private readonly width:number,private readonly height:number,
  private readonly origin:[number,number],alphaThreshold:number){
  this.state=new Vec4(0,origin[0]/width,1-origin[1]/height,alphaThreshold);
 }
 present(clip:string,direction:number,first:PoseFrame,next:PoseFrame,fraction:number,dt:number,
  locomotion:boolean,startsWalk:boolean){
  let from=first,to=next,weight=fraction;
  const turning=direction!==this.previousDirection;
  if(this.current&&(turning||clip!==this.previousClip&&!startsWalk)){
   this.blendFrom=this.current;
   this.trackHandoffFeet=locomotion||turning;
   this.blendTo=fraction>.5?next:first;
   this.handoff=clip==='hit'?.036:turning?.064:.075;
   this.remaining=this.handoff;
   this.startingArm.set(this.renderedArm);
   this.startingShoulderMotion.set(this.shoulderMotion);
   this.startingGripBend=this.gripBend;
   // If a new heading interrupts a blend, keep the last visible contact point.
   const foot=this.blendFrom.foot;
   this.handoffFootX=this.trackHandoffFeet&&this.hasRenderedFoot&&foot?this.renderedFootX-foot[0]:0;
   this.handoffFootY=this.trackHandoffFeet&&this.hasRenderedFoot&&foot?this.renderedFootY-foot[1]:0;
  }
  this.previousClip=clip;
  this.previousDirection=direction;
  this.remaining=Math.max(0,this.remaining-dt);
  const handingOff=this.remaining>0&&!!this.blendFrom&&!!this.blendTo;
  const handoffWeight=handingOff?ease(1-this.remaining/this.handoff):1;
  if(handingOff&&this.blendFrom&&this.blendTo){
   from=this.blendFrom;to=this.blendTo;
   weight=handoffWeight;
  }
  if(from.frame===to.frame||from.texture!==to.texture){to=from;weight=0;}
  this.current=weight>.5?to:from;
  this.moveArm(first,next,fraction,handoffWeight,this.current.arm);
  const trackFeet=handingOff?this.trackHandoffFeet:locomotion;
  this.placeFeet(from,to,weight,trackFeet,handingOff,first,next,fraction);
  if(this.bodyFrame!==this.current){
   this.write(this.current,this.bodyUV,this.bodyBounds,'bodyUV','bodyBounds');
   if(this.bodyFrame?.texture!==this.current.texture)this.material.setProperty('mainTexture',this.current.texture);
   this.bodyFrame=this.current;
  }
  if(this.state.x!==weight){
   this.state.x=weight;
   this.material.setProperty('poseState',this.state);
  }
 }
 private moveArm(first:PoseFrame,next:PoseFrame,fraction:number,handoff:number,arm:BossArmSprite|undefined){
  const newArtwork=this.armFrame!==arm?.lower.frame;
  if(newArtwork){
   if(arm){
    this.write(arm.lower,this.armUV,this.armBounds,'armUV','armBounds',2);
    this.write(arm.upper,this.upperArmUV,this.upperArmBounds,'upperArmUV','upperArmBounds');
    this.write(arm.pauldron,this.pauldronUV,this.pauldronBounds,'pauldronUV','pauldronBounds');
   }else{
    this.armBounds.set(0,0,0,0);
    this.material.setProperty('armBounds',this.armBounds);
   }
   this.armFrame=arm?.lower.frame;
  }
  if(!arm)return;

  const [sx,sy]=arm.upper.pivot,[ex,ey]=arm.lower.pivot,[hx,hy]=arm.hammerHead;
  const [wx,wy]=arm.wrist;
  const upperLength=Math.hypot(ex-sx,ey-sy);
  // Carry the same arm motion through a heading blend using the visible artwork's neutral joints.
  const a=first.arm?.lower.frame===arm.lower.frame?first.armPose:undefined;
  const b=next.arm?.lower.frame===arm.lower.frame?next.armPose:undefined;
  const stroke=a&&a!==b&&b?.[8]===1;
  const t=stroke?ease(fraction):mix(fraction,ease(fraction),.25);
  const travel=t*(1-t);
  // Start the downswing at the shoulder. The wrist follows through and finishes on the contact key.
  const shoulderTime=stroke?t+.76*travel:t;
  const elbowTime=stroke?t+.36*travel:t;
  const hammerTime=stroke?t-.36*travel:t;
  const shoulderX=mix(a?.[0]??sx,b?.[0]??sx,shoulderTime),shoulderY=mix(a?.[1]??sy,b?.[1]??sy,shoulderTime);
  // The bend steers the joint around the shoulder and wrist as the arm folds.
  const bend=a&&b&&a!==b?4*elbowTime*(1-elbowTime):0;
  const elbowX=mix(a?.[2]??ex,b?.[2]??ex,elbowTime)+(b?.[6]??0)*bend;
  const elbowY=mix(a?.[3]??ey,b?.[3]??ey,elbowTime)+(b?.[7]??0)*bend;
  const hammerX=mix(a?.[4]??hx,b?.[4]??hx,hammerTime),hammerY=mix(a?.[5]??hy,b?.[5]??hy,hammerTime);
  const upperX=elbowX-shoulderX,upperY=elbowY-shoulderY;
  const projectedLength=Math.hypot(upperX,upperY);
  const upperScale=clamp(projectedLength/upperLength,.48,1.18);
  const upperAngle=relativeAngle(upperX,upperY,ex-sx,ey-sy);
  const wristAngle=mix(a?.[9]??0,b?.[9]??0,hammerTime);
  const gripFrom=this.gripFrom,gripTo=this.gripTo;
  // The hand can pass close to the elbow during the stroke. Carry the wrist
  // rotation between the keyed poses instead of re-aiming it at that crossing.
  if(stroke&&b){
   this.aimGrip(arm,upperLength,a[0],a[1],a[2],a[3],a[4],a[5],a[9],gripFrom);
   this.aimGrip(arm,upperLength,b[0],b[1],b[2],b[3],b[4],b[5],b[9],gripTo);
   gripFrom.set(mixAngle(gripFrom.x,gripTo.x,hammerTime),mix(gripFrom.y,gripTo.y,hammerTime));
  }else{
   this.aimGrip(arm,upperLength,shoulderX,shoulderY,elbowX,elbowY,hammerX,hammerY,wristAngle,gripFrom);
  }
  const start=this.startingArm,pose=this.renderedArm;
  pose.set(
   mixAngle(start.x,upperAngle,handoff),
   mixAngle(start.y,gripFrom.x,handoff),
   mix(start.z,upperScale,handoff),
   mix(start.w,gripFrom.y,handoff),
  );
  this.rotateArmPart(arm.upper,pose.x,this.upperArmState,'upperArmState');
  this.rotateArmPart(arm.lower,pose.y,this.armState,'armState');
  this.shoulderMotion.set(mix(this.startingShoulderMotion.x,shoulderX-sx,handoff),
   mix(this.startingShoulderMotion.y,shoulderY-sy,handoff));
  const {x,y}=this.shoulderMotion;
  if(newArtwork||this.armTip.z!==x||this.armTip.w!==y){
   this.armTip.set(wx,wy,x,y);
   this.material.setProperty('armTip',this.armTip);
  }
  this.gripBend=mix(this.startingGripBend,wristAngle,handoff);
  if(newArtwork||this.armLayer.y!==pose.z||this.armLayer.z!==pose.w||this.armLayer.w!==this.gripBend){
   this.armLayer.set(arm.showOuterShoulder?2:arm.behindBody?1:0,pose.z,pose.w,this.gripBend);
   this.material.setProperty('armLayer',this.armLayer);
  }
 }
 private aimGrip(arm:BossArmSprite,upperLength:number,shoulderX:number,shoulderY:number,elbowX:number,elbowY:number,
  hammerX:number,hammerY:number,wristAngle:number,target:Vec2){
  const [ex,ey]=arm.lower.pivot,[wx,wy]=arm.wrist,[hx,hy]=arm.hammerHead;
  const upperX=elbowX-shoulderX,upperY=elbowY-shoulderY;
  const projectedLength=Math.hypot(upperX,upperY);
  const reach=clamp(projectedLength/upperLength,.48,1.18)*upperLength/Math.max(.0001,projectedLength);
  const towardsX=hammerX-shoulderX-upperX*reach,towardsY=hammerY-shoulderY-upperY*reach;
  // Solve the forearm around the wrist. The distance from wrist to hammer stays
  // rigid, so reaching a short pose can no longer compress the fist or handle.
  const gripX=hx-wx,gripY=hy-wy,forearmX=wx-ex,forearmY=wy-ey;
  const forearmLength=Math.hypot(forearmX,forearmY);
  const gripAlong=(forearmX*gripX+forearmY*gripY)/forearmLength;
  const gripAcross=(forearmX*gripY-forearmY*gripX)/forearmLength;
  const wristCos=Math.cos(wristAngle),wristSin=Math.sin(wristAngle);
  const along=gripAlong*wristCos-gripAcross*wristSin,across=gripAlong*wristSin+gripAcross*wristCos;
  const straightReach=Math.sqrt(Math.max(0,towardsX*towardsX+towardsY*towardsY-across*across));
  const forearmScale=clamp((straightReach-along)/forearmLength,.58,1.22);
  const forearmAngle=relativeAngle(towardsX,towardsY,forearmX,forearmY)-Math.atan2(across,forearmLength*forearmScale+along);
  target.set(forearmAngle,forearmScale);
 }
 private rotateArmPart(part:ArmPart,angle:number,state:Vec4,property:string){
  const [x,y]=part.pivot,c=Math.cos(angle),s=Math.sin(angle);
  if(state.x!==x||state.y!==y||state.z!==c||state.w!==s){
   state.set(x,y,c,s);
   this.material.setProperty(property,state);
  }
 }
 private placeFeet(from:PoseFrame,to:PoseFrame,weight:number,track:boolean,handingOff:boolean,
  first:PoseFrame,next:PoseFrame,fraction:number){
  let fromX=0,fromY=0,toX=0,toY=0;
  this.hasRenderedFoot=false;
  if(track&&from.foot&&to.foot){
   let goalX=to.foot[0],goalY=to.foot[1];
   let startX=from.foot[0],startY=from.foot[1];
   if(handingOff&&first.foot&&next.foot){
    // Keep advancing the target stride while the heading is changing.
    goalX=first.foot[0]+(next.foot[0]-first.foot[0])*fraction;
    goalY=first.foot[1]+(next.foot[1]-first.foot[1])*fraction;
    startX+=this.handoffFootX;
    startY+=this.handoffFootY;
   }
   this.renderedFootX=startX+(goalX-startX)*weight;
   this.renderedFootY=startY+(goalY-startY)*weight;
   this.hasRenderedFoot=true;
   fromX=this.renderedFootX-from.foot[0];fromY=this.renderedFootY-from.foot[1];
   toX=this.renderedFootX-to.foot[0];toY=this.renderedFootY-to.foot[1];
  }
  const travel=this.footTravel;
  if(travel.x!==fromX||travel.y!==fromY||travel.z!==toX||travel.w!==toY){
   travel.set(fromX,fromY,toX,toY);
   this.material.setProperty('footTravel',travel);
  }
 }
 initialize(){this.material.setProperty('poseState',this.state);}
 step(distance:number|undefined,groundX:number,groundY:number,up:number,dt:number){
  const offset=this.gaitTravel;
  let leftX=0,leftY=0,rightX=0,rightY=0;
  if(distance!==undefined){
   // During contact a boot moves back in sprite space by the same distance
   // the body moves forward. The lifted boot returns to the next contact.
   const left=(.18+distance/walkCycleMetres)%1,right=(left+.5)%1;
   const start=ease(Math.min(1,distance/.10));
   const leftTravel=travel(left)*start,rightTravel=travel(right)*start;
   leftX=leftTravel*groundX;leftY=leftTravel*groundY+rise(left)*up*start;
   rightX=rightTravel*groundX;rightY=rightTravel*groundY+rise(right)*up*start;
  }else if(dt>0){
   const settle=Math.exp(-dt/.027);
   leftX=offset.x*settle;leftY=offset.y*settle;
   rightX=offset.z*settle;rightY=offset.w*settle;
  }
  if(Math.max(Math.abs(leftX),Math.abs(leftY),Math.abs(rightX),Math.abs(rightY))<.0001)
   leftX=leftY=rightX=rightY=0;
  if(offset.x!==leftX||offset.y!==leftY||offset.z!==rightX||offset.w!==rightY){
   offset.set(leftX,leftY,rightX,rightY);
   this.material.setProperty('gaitTravel',offset);
  }
 }
 private write(sample:Cutout,uv:Vec4,bounds:Vec4,uvName:string,boundsName:string,tiles=1){
  const [x,y,ux,,,uy]=sample.frame.uv;
  const {width,height}=sample.frame.rect;
  uv.set(x,y,(ux-x)/tiles,uy-y);
  bounds.set((this.origin[0]-sample.origin[0])/this.width,
   (this.height-this.origin[1]+sample.origin[1]-height)/this.height,
   width/(tiles*this.width),height/this.height);
  this.material.setProperty(uvName,uv);
  this.material.setProperty(boundsName,bounds);
 }
}
