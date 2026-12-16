import {Camera,Quat,Vec3} from 'cc';
import type {Point} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';

/** Stable isometric medium shot, retaining the actor renderer's camera plane. */
export class CinematicCamera {
 private travel=0;private position=new Vec3();private rotation=new Quat();private height=0;private focus?:Point;
 private returnFrom=new Vec3();private returnRotation=new Quat();private returnHeight=0;
 private target=new Vec3();private shotHeight=0;private baseHeight=0;
 constructor(private camera:Camera,private world:SceneBuilder){}
 begin(player:Point,focus?:Point){
  this.travel=0;this.position.set(this.camera.node.position);this.rotation.set(this.camera.node.rotation);this.height=this.camera.orthoHeight;this.focus=undefined;
  this.baseHeight=Math.max(3.1,Math.min(5.5,this.height*.82));this.frame(player,focus);
 }
 frame(player:Point,focus?:Point,members:readonly Point[]=[]){
  const framed=members.length>1||members.length===1&&members[0]!==player;
  const point=focus??player;
  let x=player.x+(point.x-player.x)*.45,z=player.z+(point.z-player.z)*.45;
  let plane=this.world.height(player),shotHeight=this.baseHeight;
  if(framed){
   // Keep all participants in the upper part of the frame. Lead very slightly
   // toward the speaker so changing lines does not throw listeners out of shot.
   const xs=members.map(member=>member.x),zs=members.map(member=>member.z);
   x=(Math.min(...xs)+Math.max(...xs))/2;z=(Math.min(...zs)+Math.max(...zs))/2;
   if(focus){x+=(focus.x-x)*.13;z+=(focus.z-z)*.13;}
   plane=members.reduce((sum,member)=>sum+this.world.height(member),0)/members.length;
   const spread=Math.max(...members.map(member=>Math.hypot(member.x-x,member.z-z)));
   // A pair fills the upper two thirds. Keep the wider ensemble shot for crowds and bosses.
   if(members.length===2&&spread<1.7){
    const up=this.camera.node.up;
    const depth=Math.max(...members.map(m=>Math.abs((m.x-x)*up.x+(m.z-z)*up.z+(this.world.height(m)-plane)*up.y)));
    // A 1.5 m painted figure stays below 570 px even at 1920 px screen height.
    // Keep the full atlas detail and leave breathing room above the captions.
    shotHeight=Math.max(2.55,2.25+depth*.84);
   }else shotHeight=Math.max(shotHeight,2+spread*.62);
  }
  if(this.focus&&Math.hypot(x-this.focus.x,z-this.focus.z)<.05&&this.shotHeight===shotHeight)return;
  this.focus={x,z};this.shotHeight=shotHeight;
  this.target.set(x+15,plane+(framed&&members.length===2?19.09:19.49),z+18);
 }
 update(dt:number,reducedMotion:boolean){
  // Ease into the first push instead of doing the largest camera step on the first frame.
  this.travel+=dt;
  const weight=reducedMotion?1:1-Math.exp(-Math.min(.1,dt)*Math.min(6,this.travel*28));
  const at=this.camera.node;at.setPosition(Vec3.lerp(new Vec3(),at.position,this.target,weight));
  at.lookAt(new Vec3(at.position.x-15,at.position.y-19.35,at.position.z-18));
  this.camera.orthoHeight+=(this.shotHeight-this.camera.orthoHeight)*weight;
 }
 beginRestore(){
  this.returnFrom.set(this.camera.node.position);this.returnRotation.set(this.camera.node.rotation);this.returnHeight=this.camera.orthoHeight;
 }
 restore(amount=1){
  const at=this.camera.node,t=amount*amount*(3-2*amount);
  if(t>=1){at.setPosition(this.position);at.setRotation(this.rotation);this.camera.orthoHeight=this.height;return;}
  at.setPosition(Vec3.lerp(new Vec3(),this.returnFrom,this.position,t));
  at.setRotation(Quat.slerp(new Quat(),this.returnRotation,this.rotation,t));this.camera.orthoHeight=this.returnHeight+(this.height-this.returnHeight)*t;
 }
}
