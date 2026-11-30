import {Camera,Quat,Vec3} from 'cc';
import type {Point} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';

/** Stable isometric medium shot, retaining the actor renderer's camera plane. */
export class CinematicCamera {
 private position=new Vec3();private rotation=new Quat();private height=0;private focus?:Point;
 private target=new Vec3();private shotHeight=0;private baseHeight=0;
 constructor(private camera:Camera,private world:SceneBuilder){}
 begin(player:Point,focus?:Point){
  this.position.set(this.camera.node.position);this.rotation.set(this.camera.node.rotation);this.height=this.camera.orthoHeight;this.focus=undefined;
  this.baseHeight=Math.max(3.8,Math.min(5.5,this.height*.82));this.frame(player,focus);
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
   shotHeight=Math.max(shotHeight,2+spread*.62);
  }
  if(this.focus&&Math.hypot(x-this.focus.x,z-this.focus.z)<.05&&this.shotHeight===shotHeight)return;
  this.focus={x,z};this.shotHeight=shotHeight;
  this.target.set(x+15,plane+19.15,z+18);
 }
 update(dt:number,reducedMotion:boolean){
  const weight=reducedMotion?1:1-Math.exp(-Math.min(.1,dt)*8);
  const at=this.camera.node;at.setPosition(Vec3.lerp(new Vec3(),at.position,this.target,weight));
  at.lookAt(new Vec3(at.position.x-15,at.position.y-19.35,at.position.z-18));
  this.camera.orthoHeight+=(this.shotHeight-this.camera.orthoHeight)*weight;
 }
 restore(amount=1){
  const at=this.camera.node;at.setPosition(Vec3.lerp(new Vec3(),at.position,this.position,amount));
  at.setRotation(Quat.slerp(new Quat(),at.rotation,this.rotation,amount));this.camera.orthoHeight+=(this.height-this.camera.orthoHeight)*amount;
 }
}
