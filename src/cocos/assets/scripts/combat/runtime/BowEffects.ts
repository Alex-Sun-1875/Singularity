import {Vec3,type Camera,type Node} from 'cc';
import {VfxAssets} from '../../shared/assets/VfxAssets';
import {TexturedVfxMesh} from './TexturedVfxMesh';

type Tint=readonly [number,number,number];
const ICE:Tint=[.15,.84,1],MINT:Tint=[.23,1,.74],WHITE:Tint=[.87,1,1],BLUE:Tint=[.045,.46,.92];
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
type Release={at:Vec3;axis:Vec3;angle:number;strong:boolean;start:number};
type Contact={at:Vec3;angle:number;strong:boolean;start:number};
export type ArrowStyle='light'|'heavy'|'chain'|'volley'|'falcon';

/** One additive batch for the whole bow, including volleys. Every ribbon
 * follows an animated socket, a flown path or a confirmed impact. */
export class BowEffects {
 private mesh?:TexturedVfxMesh;
 private readonly releases:Release[]=[];
 private readonly contacts:Contact[]=[];
 private readonly side=new Vec3();
 private readonly point=new Vec3();
 private readonly offset=new Vec3();
 private readonly ray=new Vec3();
 private readonly direction=new Vec3();
 private readonly normal=new Vec3();
 private readonly samples=Array.from({length:13},()=>new Vec3());
 private time=0;
 private reduced=false;
 constructor(private readonly root:Node,private readonly camera?:Camera){}
 prepare(){
  if(this.mesh)return;
  this.mesh=new TexturedVfxMesh(this.root,VfxAssets.lineTexture('glow'),'WindArrowLight',1,6144,true);
  // Upload the shared buffer while the equipment screen is still up.
  this.mesh.begin();
  this.streak(Vec3.ZERO,Vec3.UNIT_X,0,.01,.001,ICE,.01);
  this.mesh.end();this.mesh.clear();
 }
 begin(time:number,reduced:boolean){
  this.time=time;this.reduced=reduced;this.mesh?.begin();
 }
 private get view(){return this.camera?.node.forward??Vec3.FORWARD;}
 private start(){
  if(!this.mesh){this.prepare();this.mesh!.begin();}
  return this.mesh!;
 }
 // Each pair spans the soft texture. Width and light fall off independently.
 private pair(p:Vec3,side:Vec3,radius:number,tint:Tint,alpha:number,first:boolean){
  const mesh=this.mesh!,i=mesh.vertices,x=side.x*radius,y=side.y*radius,z=side.z*radius;
  mesh.vertex(p.x-x,p.y-y,p.z-z,.5,0,tint[0],tint[1],tint[2],alpha);
  mesh.vertex(p.x+x,p.y+y,p.z+z,.5,1,tint[0],tint[1],tint[2],alpha);
  if(!first){
   const indices=mesh.indices,j=mesh.indexCount;
   indices[j]=i-2;indices[j+1]=i-1;indices[j+2]=i;
   indices[j+3]=i;indices[j+4]=i-1;indices[j+5]=i+1;
   mesh.indexCount+=6;
  }
 }
 private streak(origin:Vec3,along:Readonly<Vec3>,from:number,to:number,radius:number,color:Tint,alpha:number){
  if(alpha<.01||this.mesh!.vertices+10>this.mesh!.capacity)return;
  Vec3.cross(this.normal,this.view,along).normalize();
  for(let i=0;i<=4;i++){
   const t=i/4,shape=1-(2*t-1)**2;
   Vec3.scaleAndAdd(this.point,origin,along,from+(to-from)*t);
   this.pair(this.point,this.normal,radius*(.22+.78*shape),color,alpha*shape,i===0);
  }
 }
 private limb(grip:Vec3,axis:Readonly<Vec3>,angle:number,span:number,bend:number,offset:number,radius:number,alpha:number){
  const dir=this.direction.set(Math.sin(angle),0,Math.cos(angle));
  Vec3.cross(this.side,this.view,axis).normalize();
  if(this.mesh!.vertices+52>this.mesh!.capacity)return;
  for(let layer=0;layer<2;layer++)for(let i=0;i<=12;i++){
   const t=i/6-1,w=1-t*t;
   Vec3.scaleAndAdd(this.point,grip,axis,span*t);
   Vec3.scaleAndAdd(this.point,this.point,dir,offset-bend*t*t);
   this.pair(this.point,this.side,radius*(layer?.8:3.6)*(.3+.7*w),layer?ICE:BLUE,w*alpha*(layer?1:.54),i===0);
  }
 }
 charge(grip:Vec3,axis:Readonly<Vec3>|undefined,angle:number,progress:number,full:boolean){
  if(progress<.12)return;
  this.start();
  const power=clamp((progress-.12)/.88),fade=this.reduced?.56:1;
  const bow=axis??this.camera?.node.up??Vec3.UP;
  const pulse=full&&!this.reduced?.93+.07*Math.sin(this.time*10):1;
  this.limb(grip,bow,angle,.26+.39*power,.22*power,.036,full?.044:.026,power*pulse*fade*(full?.97:.62));
  const dir=this.direction;
  this.streak(grip,dir,-.14,.36,full?.20:.13,ICE,power*.48*fade);
  this.streak(grip,dir,.005,.26,full?.070:.048,WHITE,power*pulse*fade);
  if(full)this.streak(grip,bow,-.24,.24,.024,WHITE,fade*.92);
 }
 release(grip:Vec3,axis:Readonly<Vec3>|undefined,angle:number,strong:boolean,start:number){
  if(this.releases.length>=3)this.releases.shift();
  this.releases.push({at:grip.clone(),axis:new Vec3(axis??this.camera?.node.up??Vec3.UP),angle,strong,start});
 }
 impact(at:Vec3,angle:number,strong:boolean,start:number){
  if(this.contacts.some(c=>start-c.start<.045&&Vec3.squaredDistance(c.at,at)<.0225))return;
  if(this.contacts.length>=12)this.contacts.shift();
  this.contacts.push({at,angle,strong,start});
 }
 /** Resample backwards from the arrowhead at equal distances. No part of
  * the wind is placed ahead of the arrow or beyond a ricochet. */
 flight(path:readonly Vec3[],style:ArrowStyle,opacity:number,tip?:Vec3){
  if(!path.length||opacity<.02)return;
  const mesh=this.start(),heavy=style==='heavy',volley=style==='volley',live=!!tip;
  const limit=(this.reduced?.78:heavy?2.3:style==='chain'||style==='falcon'?2.65:volley?1.32:1.64);
  let total=tip?Vec3.distance(tip,path[0]):0;
  for(let i=1;i<path.length&&total<limit;i++)total+=Vec3.distance(path[i-1],path[i]);
  if(total<.025)return;
  total=Math.min(limit,total);
  const n=volley||this.reduced?6:12,points=this.samples;
  let j=tip?0:1,a=tip??path[0],base=0;
  points[0].set(a);
  for(let i=1;i<=n;i++){
   const d=total*i/n;
   while(j<path.length){
    const b=path[j],length=Vec3.distance(a,b);
    if(base+length>=d&&length>.00001){Vec3.lerp(points[i],a,b,(d-base)/length);break;}
    base+=length;a=b;j++;
   }
   if(j===path.length)points[i].set(a);
  }
  const dir=Vec3.subtract(this.direction,points[0],points[1]).normalize();
  Vec3.cross(this.side,this.view,dir).normalize();
  const scale=heavy?1.32:volley?.78:1,brightness=opacity*(this.reduced?.59:volley?.76:1);
  const layers=!live||this.reduced||volley||total<.65?2:4;
  if(mesh.vertices+(n+1)*2*layers>mesh.capacity)return;
  const flutter=this.time*19;
  for(let layer=0;layer<layers;layer++)for(let i=0;i<=n;i++){
   const t=i/n,front=clamp(t*8),fade=(1-t)*front;
   const envelope=front*(1-t*t),side=layer===2?1:-1;
   if(layer<2){
    const r=layer===0?.26:.060;
    this.pair(points[i],this.side,r*scale*(.14+.86*envelope),layer===0?BLUE:ICE,brightness*fade*(layer===0?.68:1.15),i===0);
   }else{
    // The two streamers peel away at different distances and break up
    // at the tail. Ramp their spread up with distance to avoid a ring on birth.
    const phase=t*(side>0?10:13)-flutter+side*1.45;
    const curl=Math.sin(phase),opening=clamp(t*4)*clamp((total-.5)/.9);
    const wing=(.08+.052*curl+.035*t)*opening*side*scale;
    Vec3.scaleAndAdd(this.point,points[i],this.side,wing);
    const filament=clamp(.71+.43*Math.sin(phase+.7)-t*.32);
    this.pair(this.point,this.side,(.012+.031*envelope)*scale,side>0?MINT:ICE,brightness*fade*filament,i===0);
   }
  }
  if(!tip)return;
  // Two swept edges give the broadhead a distinct leading point at phone scale.
  const head=Math.min(.55,total);
  this.streak(tip,dir,-head,0,.054*scale,WHITE,brightness);
  if(!volley&&!this.reduced)for(const k of [-1,1]){
   Vec3.scaleAndAdd(this.ray,dir,this.side,k*.25);
   this.streak(tip,this.ray,-head*.78,0,.038*scale,ICE,.98*brightness);
   if(total<1)continue;
   const i=k===1?6:9;
   Vec3.scaleAndAdd(this.offset,points[i],this.side,k*(.11+.05*Math.cos(flutter+k)));
   this.streak(this.offset,dir,-.15,.05,.017*scale,WHITE,.67*brightness);
  }
 }
 end(){
  let kept=0;
  for(const shot of this.releases){
   const t=(this.time-shot.start)/(shot.strong?.17:.13);
   if(t<0||t>=1)continue;
   this.releases[kept++]=shot;this.start();
   const fade=(1-t)**1.5*(this.reduced?.48:1),size=shot.strong?1.22:1;
   const {at,axis,angle}=shot;
   this.limb(at,axis,angle,(.6+.21*t)*size,.24+.19*t,.07+.35*t,.068*size,fade);
   const dir=this.direction;
   this.streak(at,dir,-.22,.56,.26*size,ICE,.88*fade);
   this.streak(at,dir,-.11,.51,.084*size,WHITE,fade);
   if(!this.reduced)for(const k of [-1,1]){
    Vec3.scaleAndAdd(this.offset,at,axis,k*(.08+.29*t));
    this.streak(this.offset,dir,.06+t*.42,.31+t*.4,.034,WHITE,fade);
   }
  }
  this.releases.length=kept;kept=0;
  for(const contact of this.contacts){
   const t=(this.time-contact.start)/(contact.strong?.235:.18);
   if(t<0||t>=1)continue;
   this.contacts[kept++]=contact;this.start();
   const {at,angle,strong}=contact,dir=this.direction.set(Math.sin(angle),0,Math.cos(angle));
   const fade=(1-t)**2.35*(this.reduced?.45:.85),size=strong?1.25:1;
   Vec3.cross(this.side,this.view,dir).normalize();
   this.streak(at,dir,-.52*size,.38*size,.41*size,BLUE,.75*fade);
   this.streak(at,dir,-.42*size,.24*size,.075*size,WHITE,fade);
   this.streak(at,this.side,-.28*size,.31*size,.043*size,ICE,fade);
   if(this.reduced)continue;
   // Small glints deflect back toward the incoming shaft, with one forward chip.
   const rays=strong?9:5;
   for(let i=0;i<rays;i++){
    const theta=i===0?.24:1.22+i*3.85/rays+.15*Math.sin(i*7);
    const ray=Vec3.multiplyScalar(this.ray,dir,Math.cos(theta));
    Vec3.scaleAndAdd(ray,ray,this.side,Math.sin(theta)).normalize();
    const reach=(.54+.24*Math.cos(i*5.1))*size;
    const d=reach*(1-.89*(1-t)**3);
    this.streak(at,ray,d,d+(.18+.14*Math.sin(i*4.2))*(1-t)*size,.030*size,i%2?MINT:WHITE,(1-t)*.96);
   }
  }
  this.contacts.length=kept;
  this.mesh?.end();
 }
 clear(){this.mesh?.clear();this.contacts.length=this.releases.length=0;}
 destroy(){this.clear();this.mesh?.destroy();this.mesh=undefined;}
}
