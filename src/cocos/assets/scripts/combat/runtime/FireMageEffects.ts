import {Camera,Node,Texture2D,Vec3} from 'cc';
import type {Point} from '../../core/Contracts';
import {FIRE_MAGE_PALETTE} from '../../shared/assets/FireMagePalette';
import {gameResources as resources} from '../../shared/assets/GameResources';
import {BossGroundMesh as EffectMesh,MAX_VERTICES} from './BossGroundMesh';

const ATLAS='vfx/production/fire-mage-brush/texture';
const TAU=2*Math.PI;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>1-(1-clamp(x))**3;
const meteorFall=(t:number)=>t*(.31+.69*t);
const METEOR_CORE_HISTORY=.47,METEOR_PLUME_HISTORY=.69;
const METEOR_CONTACT_PLUME_RATIO=(1-meteorFall(1-METEOR_PLUME_HISTORY))/(1-meteorFall(1-METEOR_CORE_HISTORY));
const off=(p:Point,angle:number,side:number,forward:number):Point=>({
 x:p.x+Math.cos(angle)*side+Math.sin(angle)*forward,
 z:p.z-Math.sin(angle)*side+Math.cos(angle)*forward,
});
type Tint=readonly [number,number,number];
const tint=(hex:string):Tint=>[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255];
const WHITE=[1,1,1] as const;
const SURFACE_HEAT=tint(FIRE_MAGE_PALETTE.surfaceTint);
const METEOR_SEAL_OPACITY=.83;
const Tile={bolt:0,jet:1,meteorSeal:2,fieldBed:3,cinder:4,contact:5,groundLight:6,embers:7,flash:8,billow:9,impact:10,scorch:11,
 lowFireA:12,lance:14,jetFissure:15} as const;
const METEOR_TRAIL=[
 {tile:Tile.bolt,length:1,width:1.45,spread:0,alpha:.61},
 {tile:Tile.lance,length:.54,width:.98,spread:0,alpha:.64},
 {tile:Tile.contact,length:.93,width:.88,spread:-1.37,alpha:.47},
 {tile:Tile.bolt,length:.83,width:.91,spread:1.57,alpha:.44},
] as const;
const JET_VENTS=[
 {position:.112,delay:0,peakHeight:.90,duration:.23},
 {position:.312,delay:.044,peakHeight:1.34,duration:.27},
 {position:.512,delay:.092,peakHeight:.70,duration:.22},
 {position:.712,delay:.119,peakHeight:1.22,duration:.25},
 {position:.912,delay:.166,peakHeight:.94,duration:.21},
] as const;
const CAMERA_RIGHT=new Vec3(1,0,0), CAMERA_UP=new Vec3(0,1,0);
const METEOR_DESCENT=new Vec3(-3.8,-9.1,2.6);
const FIELD_COLUMNS=12,FIELD_ROWS=14;
const FIELD_VERTICES=(FIELD_COLUMNS+1)*(FIELD_ROWS+1);
const JET_COLUMNS=6,JET_ROWS=24,STAMP_COLUMNS=8,STAMP_ROWS=4;
const PLUME_COLUMNS=4,PLUME_ROWS=7,PLUME_VERTICES=(PLUME_COLUMNS+1)*(PLUME_ROWS+1);
type GroundProjection={key:number[];samples:Float64Array};
type GroundProjections=GroundProjection[];
type JetVent=Point&{ground:number;visible:boolean};
type JetProjection={version:number;x:number;z:number;angle:number;length:number;vents:JetVent[]};

/** Layered painted effects for the player. Events provide every timing and footprint. */
export class FireMageEffects {
 private static texture?:Texture2D;
 private static pending?:Promise<void>;
 private static generation=0;
 private ground?:EffectMesh;
 private air?:EffectMesh;
 private readonly right=new Vec3();
 private readonly up=new Vec3();
 private fieldSamples?:Float64Array;
 // Each live cue owns its projection. Expired and replaced cues can be collected.
 private groundProjections=new WeakMap<object,GroundProjections>();
 private jetProjections=new WeakMap<object,JetProjection>();
 private readonly plumePositions=new Float64Array(PLUME_VERTICES*3);
 private readonly active=new Set<string>();
 reducedMotion=false;

 static preload(){
  if(this.pending)return this.pending;
  const generation=this.generation;
  this.pending=new Promise<void>((resolve,reject)=>{
   resources.load(ATLAS,Texture2D,(error,texture)=>{
    if(error||generation!==this.generation){reject(error??new Error('Fire atlas load cancelled'));return;}
    texture.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE,Texture2D.WrapMode.CLAMP_TO_EDGE);
    texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
    texture.setMipFilter(Texture2D.Filter.NONE);
    texture.addRef();this.texture=texture;resolve();
   });
  }).catch(error=>{if(generation===this.generation)this.pending=undefined;throw error;});
  return this.pending;
 }
 static dispose(){
  this.generation++;this.pending=undefined;this.texture?.decRef();this.texture=undefined;
 }
 constructor(private readonly parent:Node,private readonly camera:Camera|undefined,
  private readonly height:(p:Point)=>number,private readonly visible:(a:Point,b:Point,fromGround?:number,toGround?:number,clear?:boolean)=>boolean,
  private readonly groundProjectionVersion:()=>number,private readonly groundFootprintClear:(origin:Point,center:Point,radius:number)=>boolean=()=>false){}

 begin(){
  const texture=FireMageEffects.texture;
  if(texture&&!this.ground){
   this.ground=new EffectMesh(this.parent,texture,'PlayerFireGround',-1);
   this.air=new EffectMesh(this.parent,texture,'PlayerFireAir',2);
  }
  this.active.clear();this.ground?.begin();this.air?.begin();
 }
 end(){this.ground?.end();this.air?.end();}
 clear(){this.active.clear();this.groundProjections=new WeakMap();this.jetProjections=new WeakMap();this.ground?.begin();this.air?.begin();this.ground?.clear();this.air?.clear();}
 destroy(){this.clear();this.ground?.destroy();this.air?.destroy();this.ground=this.air=undefined;}
 inspect(){return {active:Array.from(this.active),meshes:Number(!!this.ground?.vertices)+Number(!!this.air?.vertices)};}

 private vertex(mesh:EffectMesh,tile:number,x:number,y:number,z:number,u:number,v:number,alpha:number,tint:Tint){
  const atlasU=(tile%4+.006+u*.988)/4,atlasV=(Math.floor(tile/4)+.006+v*.988)/4;
  mesh.vertex(x,y,z,atlasU,atlasV,tint[0],tint[1],tint[2],clamp(alpha));
 }
 private grid(mesh:EffectMesh|undefined,tile:number,cols:number,rows:number,
  sample:(u:number,v:number)=>readonly [x:number,y:number,z:number,alpha:number],
  tint:Tint=WHITE,uvEnd=1,mirror=false,frame?:number){
  if(!mesh||mesh.vertices+(cols+1)*(rows+1)>MAX_VERTICES)return;
  const start=mesh.vertices;
  for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
   const u=col/cols,v=row/rows,[x,y,z,alpha]=sample(u,v);
   const across=mirror?1-u:u;
   const texU=frame===undefined?across:(frame%2+.016+across*.968)/2;
   const texV=frame===undefined?v*uvEnd:(Math.floor(frame/2)+.016+v*uvEnd*.968)/2;
   this.vertex(mesh,tile,x,y,z,texU,texV,alpha,tint);
   if(row===rows||col===cols)continue;
   const i=start+row*(cols+1)+col,j=i+cols+1,n=mesh.indexCount;
   const indices=mesh.indices;
   indices[n]=i;indices[n+1]=i+1;indices[n+2]=j+1;
   indices[n+3]=i;indices[n+4]=j+1;indices[n+5]=j;
   mesh.indexCount+=6;
  }
 }
 private billboard(tile:number,center:Vec3,width:number,height:number,alpha:number,
  pinX=.5,pinY=.5,roll=0,tint:Tint=WHITE,shear=0,mirror=false){
  if(alpha<.005||width<=0||height<=0)return;
  const camRight=this.camera?.node.right??CAMERA_RIGHT,camUp=this.camera?.node.up??CAMERA_UP;
  const c=Math.cos(roll),s=Math.sin(roll);
  this.right.set(camRight).multiplyScalar(c).add3f(camUp.x*s,camUp.y*s,camUp.z*s);
  this.up.set(camUp).multiplyScalar(c).add3f(-camRight.x*s,-camRight.y*s,-camRight.z*s);
  const r=this.right,k=this.up;
  this.grid(this.air,tile,2,3,(u,v)=>{
   const y=(pinY-v)*height,x=(u-pinX)*width+shear*(pinY-v)**2;
   return [center.x+r.x*x+k.x*y,center.y+r.y*x+k.y*y,center.z+r.z*x+k.z*y,alpha];
  },tint,1,mirror);
 }
 private projectedAngle(dir:Vec3){
  const r=this.camera?.node.right??CAMERA_RIGHT,u=this.camera?.node.up??CAMERA_UP;
  return Math.atan2(Vec3.dot(dir,u),Vec3.dot(dir,r));
 }
 private at(p:Point,height=.04){return new Vec3(p.x,this.height(p)+height,p.z);}
 private projections(cue:object){
  let projections=this.groundProjections.get(cue);
  if(!projections){projections=[];this.groundProjections.set(cue,projections);}
  return projections;
 }
 private projectGround(projections:GroundProjections,index:number,origin:Point,center:Point,angle:number,
  width:number,depth:number,advance:number,columns:number,rows:number,forwardOffset=.5){
  const key=[this.groundProjectionVersion(),origin.x,origin.z,center.x,center.z,angle,width,depth,advance,columns,rows,forwardOffset];
  const previous=projections[index];
  if(previous&&key.every((value,i)=>Object.is(value,previous.key[i])))return previous.samples;
  const size=(columns+1)*(rows+1)*4;
  const samples=previous?.samples.length===size?previous.samples:new Float64Array(size);
  const originGround=this.height(origin),cos=Math.cos(angle),sin=Math.sin(angle);
  let cursor=0;
  for(let row=0;row<=rows;row++)for(let column=0;column<=columns;column++){
   const side=(column/columns-.5)*width,forward=(row/rows*advance-forwardOffset)*depth;
   const p={x:center.x+cos*side+sin*forward,z:center.z-sin*side+cos*forward};
   const ground=this.height(p);
   samples[cursor++]=p.x;samples[cursor++]=ground;samples[cursor++]=p.z;
   samples[cursor++]=Number(this.visible(origin,p,originGround,ground));
  }
  projections[index]={key,samples};
  return samples;
 }
 private paintedProjection(tile:number,columns:number,rows:number,samples:Float64Array,offset:number,alpha:number,uvEnd=1){
  let cursor=0;
  this.grid(this.ground,tile,columns,rows,()=>[
   samples[cursor++],samples[cursor++]+offset,samples[cursor++],samples[cursor++]*alpha,
  ],WHITE,uvEnd);
 }
 private stamp(tile:number,center:Point,origin:Point,angle:number,width:number,depth:number,alpha:number,
  tint:Tint=WHITE,progress=1,disk=false){
  if(width<=0||depth<=0||alpha<.005||progress<=0||!this.ground||this.ground.vertices+(STAMP_COLUMNS+1)*(STAMP_ROWS+1)>MAX_VERTICES)return;
  const radius=Math.hypot(width*.5,depth*Math.max(.5,Math.abs(progress-.5)));
  const clear=this.groundFootprintClear(origin,center,radius);
  const originGround=this.height(origin),cos=Math.cos(angle),sin=Math.sin(angle);
  const point={x:0,z:0},sample:[number,number,number,number]=[0,0,0,0];
  this.grid(this.ground,tile,STAMP_COLUMNS,STAMP_ROWS,(u,v)=>{
   // Hold the painted UV against the terrain as the front advances.
   const across=u-.5,along=v*progress-.5,side=across*width,forward=along*depth;
   point.x=center.x+cos*side+sin*forward;point.z=center.z-sin*side+cos*forward;
   const edge=disk?clamp((.50-Math.hypot(across,along))/.08):1;
   const ground=this.height(point);
   sample[0]=point.x;sample[1]=ground+.055;sample[2]=point.z;
   sample[3]=edge&&this.visible(origin,point,originGround,ground,clear)?alpha*edge:0;
   return sample;
  },tint,progress);
 }
 private slit(p:Point,angle:number,width:number,alpha:number){
  this.stamp(Tile.contact,p,p,angle,width,width*.28,alpha,SURFACE_HEAT);
 }

 projectile(head:Vec3,dir:Vec3,rank:number,travel:number,lance:boolean){
  this.active.add('bolt');
  const roll=this.projectedAngle(dir);
  if(lance){
   const length=Math.min(1.07+.045*rank,Math.max(.055,travel*.92));
   const height=Math.min(.38,length*.39);
   this.billboard(Tile.bolt,head,length*.79,height,.60,.93,.49,roll);
   this.billboard(Tile.lance,head,length,height*.86,.96,.94,.50,roll);
   return;
  }
  const width=Math.min(1.84+.15*rank,Math.max(.06,travel*.93));
  this.billboard(Tile.bolt,head,width,Math.min(.63,width*.52),.96,.93,.49,roll);
 }
 charge(hand:Vec3,angle:number,progress:number,releaseAge:number){
  this.active.add('charge');
  if(releaseAge>=0){
   const dir=new Vec3(Math.sin(angle),0,Math.cos(angle));
   this.billboard(Tile.contact,hand,.56+releaseAge*4,.32,.86*(1-clamp(releaseAge/.12)),.62,.5,this.projectedAngle(dir));
   return;
  }
  this.billboard(Tile.lowFireA,hand,.21+.23*progress,.22+.32*progress,.48+.36*progress,.49,.86,progress*.18);
 }
 boltHit(center:Vec3,angle:number,age:number){
  this.active.add('bolt impact');
  const spread=ease(age/.091),fade=1-clamp(age/.21);
  const direction=new Vec3(Math.sin(angle),0,Math.cos(angle));
  const roll=this.projectedAngle(direction);
  this.billboard(Tile.contact,center,.40+.65*spread,.26+.20*spread,fade**1.4,.86,.53,roll);
  this.billboard(Tile.flash,center,.28+.20*spread,.22+.12*spread,(1-clamp(age/.080))**2,.68,.64,roll);
 }
 meteorMark(p:Point,radius:number,age:number){
  this.active.add('meteor warning');
  this.meteorSeal(p,radius,METEOR_SEAL_OPACITY*ease(age/.23));
  const heat=clamp(age/.85),diameter=radius*(.40+.25*heat);
  this.stamp(Tile.groundLight,p,p,0,diameter,diameter,.27*heat*heat,SURFACE_HEAT);
 }
 private meteorSeal(p:Point,radius:number,opacity:number){
  const diameter=radius*2.08;
  this.stamp(Tile.meteorSeal,p,p,.31,diameter,diameter,opacity);
 }
 meteorDrop(target:Point,rank:number,t:number){
  this.active.add('meteor flight');
  const fall=meteorFall(t),dir=METEOR_DESCENT,head=this.at(target);
  head.add3f(-dir.x*(1-fall),-dir.y*(1-fall),-dir.z*(1-fall));
  const roll=this.projectedAngle(dir);
  const coreTrail=fall-meteorFall(Math.max(0,t-(this.reducedMotion?.31:METEOR_CORE_HISTORY)));
  const plumeTrail=this.reducedMotion?coreTrail:fall-meteorFall(Math.max(0,t-METEOR_PLUME_HISTORY));
  if(coreTrail>.026)this.meteorTrail(head,coreTrail,plumeTrail,roll,t,ease(t/.19)*(this.reducedMotion?.64:1));
  this.billboard(Tile.cinder,head,2.98+.16*rank+.68*fall,1.72+.13*rank+.16*fall,1,.93,.49,roll);
 }
 private meteorTrail(head:Vec3,coreTrail:number,plumeTrail:number,roll:number,t:number,visibility:number){
  this.active.add('meteor trail');
  const dir=METEOR_DESCENT;
  const right=this.camera?.node.right??CAMERA_RIGHT,up=this.camera?.node.up??CAMERA_UP;
  const c=Math.cos(roll),s=Math.sin(roll);
  const across=new Vec3(up.x*c-right.x*s,up.y*c-right.y*s,up.z*c-right.z*s);
  // Keep the hot core near the rock. The older flame opens into softer, offset wisps.
  const opening=clamp(coreTrail/.39);
  for(const strand of METEOR_TRAIL){
   const reach=strand.tile===Tile.lance?coreTrail:plumeTrail;
   this.grid(this.air,strand.tile,12,4,(u,v)=>{
    const age=(1-u)*strand.length;
    const offset=.059+reach*age;
    const sway=this.reducedMotion?0:.24*age*Math.sin(age*8-t*12+strand.spread);
    const feather=Math.sin(Math.PI*v)**.8;
    const width=strand.width*(.70+.76*age*opening);
    const side=(v-.50)*width+strand.spread*age**1.65*opening+sway;
    const breakup=1-.22*age*(.5+.5*Math.sin(age*18-t*12+v*3+strand.spread));
    const fade=ease(u/.38)*(strand.spread===0?1:clamp((age-.19)/.42)*opening);
    return [head.x-dir.x*offset+across.x*side,head.y-dir.y*offset+across.y*side,head.z-dir.z*offset+across.z*side,
     strand.alpha*visibility*fade*feather*(this.reducedMotion?1:breakup)];
   });
  }
 }
 meteorImpact(p:Point,radius:number,age:number,life:number){
  this.active.add('meteor impact');
  if(radius<=0)return;
  if(!this.active.has('meteor warning'))this.meteorSeal(p,radius,METEOR_SEAL_OPACITY*(1-clamp(age/.18))**2);
  const stained=ease(age/.51),ash=clamp((life-age)/.82);
  const scorch=radius*(.61+1.32*stained);
  const heat=radius*(.57+1.25*stained);
  const cooling=clamp((age-.36)/1.52);
  this.stamp(Tile.scorch,p,p,.36,scorch,scorch,.71*stained*ash,WHITE,1,true);
  this.stamp(Tile.embers,p,p,.28,heat,heat,.82*stained*ash*(1-.79*cooling),WHITE,1,true);
  this.meteorWave(p,radius,age);

  // Keep the brightest part of the impact on the stone's contact point.
  const center=this.at(p,.04);
  const flash=(1-clamp((age-.035)/.12))**1.6*(this.reducedMotion?.46:1);
  if(!this.reducedMotion&&age<.095&&!this.active.has('meteor flight')){
   const remaining=1-age/.095;
   const coreTrail=.56*remaining;
   this.meteorTrail(center,coreTrail,coreTrail*METEOR_CONTACT_PLUME_RATIO,this.projectedAngle(METEOR_DESCENT),1,.64*remaining);
  }
  const bloom=ease(age/.086),light=radius*(.60+.81*bloom);
  this.stamp(Tile.groundLight,p,p,0,light,light,.95*flash);
  this.meteorFlame(p,radius*(.39+.60*bloom),radius*(.27+.24*bloom),flash,Tile.flash);
  const spread=ease(age/.32),collapse=clamp((age-.13)/.47);
  const burst=ease((age+.018)/.084)*(1-collapse)**1.38;
  this.billboard(Tile.billow,center,radius*(.58+1.08*spread),radius*(.28+.32*bloom)*(1-.54*collapse),
   burst*.45,.50,.95);
  this.meteorFlame(p,radius*(.52+.79*spread),radius*(.42+.53*bloom)*(1-.66*collapse),burst);
 }
 private meteorWave(p:Point,radius:number,age:number){
  const opacity=ease(age/.043)*(1-clamp((age-.22)/.28))**1.12;
  if(opacity<.005)return;
  this.active.add('meteor ground wave');
  const travel=clamp(age/.43);
  const reach=.13+.87*(1-(1-travel)**2.05);
  this.grid(this.ground,Tile.embers,36,5,(u,v)=>{
   const angle=u*TAU;
   const roughness=(.050*Math.sin(3*angle+.31)+.037*Math.sin(5*angle-1.2)+.016*Math.sin(11*angle+.6))
    *Math.sin(Math.PI*reach);
   const width=.19+.075*travel+.045*Math.sin(4*angle+.4);
   const distance=radius*clamp(reach+roughness-(1-v)*width);
   const q=off(p,angle,0,distance);
   const crest=Math.sin(Math.PI*v)**.8;
   const lift=this.reducedMotion?0:.105*crest*(1-.64*travel);
   const variation=.74+.26*(.5+.5*Math.sin(7*angle+4*travel));
   return[q.x,this.height(q)+.065+lift,q.z,this.visible(p,q)?opacity*crest*variation:0];
  });
 }
 private meteorFlame(p:Point,width:number,height:number,alpha:number,tile:number=Tile.impact){
  if(alpha<.005)return;
  const camera=this.camera?.node;
  const direction=camera?.forward;
  if(!camera||!direction){
   this.billboard(tile,this.at(p),width,height,alpha,.50,.94);
   return;
  }
  const right=camera.right,up=camera.up;
  const flatLength=Math.max(.001,Math.hypot(direction.x,direction.z));
  const nearX=-direction.x/flatLength,nearZ=-direction.z/flatLength;
  const projection=up.x*nearX+up.z*nearZ;
  if(Math.abs(projection)<.12){
   this.billboard(tile,this.at(p),width,height,alpha,.50,.94);
   return;
  }
  const contact=tile===Tile.flash;
  this.grid(this.air,tile,12,6,(u,v)=>{
   const across=u-.50,y=(contact?.80:.67)-v;
   const crest=clamp(y/.67)*Math.exp(-Math.pow((across+.08*y)/.26,2));
   const lift=height*.53*crest;
   // Project the lower curls onto the ground instead of clipping the card at its base.
   const heel=contact?clamp((v-.64)/.36):0;
   const forward=((y-.19*heel*(1-4*across*across))*height-lift*up.y)/projection;
   const q={x:p.x+right.x*across*width+nearX*forward,z:p.z+right.z*across*width+nearZ*forward};
   const feather=contact?ease((1-v)/.32)*ease((.50-Math.abs(across))/.23):1;
   return[q.x,this.height(q)+.07+lift,q.z,this.visible(p,q)?alpha*feather:0];
  });
 }
 private jetFissure(projections:GroundProjections,origin:Point,angle:number,length:number,width:number,alpha:number,advance=1){
  if(alpha<.005||advance<=0||!this.ground||this.ground.vertices+(JET_COLUMNS+1)*(JET_ROWS+1)>MAX_VERTICES)return;
  const samples=this.projectGround(projections,0,origin,origin,angle,width,length,advance,JET_COLUMNS,JET_ROWS,0);
  this.paintedProjection(Tile.jetFissure,JET_COLUMNS,JET_ROWS,samples,.045,alpha,advance);
 }
 jetWarning(cue:object,origin:Point,angle:number,length:number,width:number,age:number){
  this.active.add('jet warning');
  if(length<=0||width<=0)return;
  this.jetFissure(this.projections(cue),origin,angle,length,width,.50*ease(age/.14),ease(age/.18));
 }
 jets(cue:object,origin:Point,angle:number,length:number,width:number,age:number,cool:number,pulseAge?:number){
  this.active.add('jets');
  if(length<=0||width<=0)return;
  const projections=this.projections(cue);
  const fade=(1-cool)**2;
  this.jetFissure(projections,origin,angle,length,width,fade);
  const vents=this.projectJetVents(cue,origin,angle,length);
  const ventSize=Math.min(width,length*.19);
  for(let i=0;i<vents.length;i++){
   const p=vents[i],vent=JET_VENTS[i];
   if(!p.visible)continue;
   const heat=this.reducedMotion?.14:.14+.025*Math.sin(age*5.3+i*1.82);
   const phase=(pulseAge??Infinity)-vent.delay;
   const pulse=phase<0?0:ease((phase+.015)/.067)*(1-clamp((phase-.036)/(vent.duration-.036)))**1.55;
   const ignition=clamp(1+phase/.044)*(1-clamp(phase/.36))**2;
   const seamHeat=Math.max(pulse,.68*ignition);
   const glow=fade*(heat+.74*seamHeat);
   if(glow>=.005&&this.ground&&this.ground.vertices+(STAMP_COLUMNS+1)*(STAMP_ROWS+1)<=MAX_VERTICES){
    const samples=this.projectGround(projections,i+1,origin,p,angle,ventSize*(.34+.26*seamHeat),length*(.10+.06*seamHeat),1,STAMP_COLUMNS,STAMP_ROWS);
    this.paintedProjection(Tile.groundLight,STAMP_COLUMNS,STAMP_ROWS,samples,.055,glow);
   }
   if(pulse<.02)continue;
   const rise=ease((phase+.004)/.076);
   const height=vent.peakHeight*rise*(.10+.90*pulse);
   this.jetPlume(p,angle,i,phase,ventSize*(.62+.52*pulse),height,fade*pulse);
  }
 }
 private projectJetVents(cue:object,origin:Point,angle:number,length:number):JetVent[]{
  const version=this.groundProjectionVersion(),previous=this.jetProjections.get(cue);
  if(previous&&previous.version===version&&previous.x===origin.x&&previous.z===origin.z&&previous.angle===angle&&previous.length===length)return previous.vents;
  const originGround=this.height(origin),vents=JET_VENTS.map(vent=>{
   const p=off(origin,angle,0,length*vent.position),ground=this.height(p);
   return {...p,ground,visible:this.visible(origin,p,originGround,ground)};
  });
  this.jetProjections.set(cue,{version,x:origin.x,z:origin.z,angle,length,vents});
  return vents;
 }
 private jetPlume(p:JetVent,angle:number,index:number,age:number,width:number,height:number,alpha:number){
  const air=this.air;
  if(alpha<.005||!air||air.vertices+PLUME_VERTICES>MAX_VERTICES)return;
  const side=this.camera?.node.right??CAMERA_RIGHT;
  const base=p.ground;
  const forwardX=Math.sin(angle),forwardZ=Math.cos(angle);
  const clock=this.reducedMotion?index%4:(age*12+index*1.37)%4;
  const frame=Math.floor(clock),mix=clock-frame;
  const sway=this.reducedMotion?0:Math.sin(age*6.3+index*1.6)*.09;
  const roll=this.reducedMotion?.45:ease(age/.13);
  const first=alpha*(1-mix),second=alpha*mix,mirror=index%2!==0;
  if(first<.005&&second<.005)return;
  const samples=this.plumePositions,both=first>=.005&&second>=.005&&air.vertices+2*PLUME_VERTICES<=MAX_VERTICES;
  let cursor=0;
  this.grid(air,Tile.jet,PLUME_COLUMNS,PLUME_ROWS,(u,v)=>{
   const lift=clamp((.83-v)/.83),across=u-.5;
   const root=clamp((v-.65)/.30);
   const lateral=across*width*(1-.36*lift-.66*root)+sway*lift*lift;
   // The root stays in the seam while the rising crest curls along the fissure.
   const bend=width*.31*root+.05*lift+(height*.17+width*.14)*roll*lift*lift;
   const q={x:p.x+side.x*lateral+forwardX*bend,z:p.z+side.z*lateral+forwardZ*bend};
   const y=(root>0?base+root*(this.height(q)-base):base)+.059+height*lift;
   if(both){samples[cursor++]=q.x;samples[cursor++]=y;samples[cursor++]=q.z;}
   return[q.x,y,q.z,first>=.005?first:second];
  },WHITE,1,mirror,first>=.005?frame:(frame+1)%4);
  if(both){
   cursor=0;
   this.grid(air,Tile.jet,PLUME_COLUMNS,PLUME_ROWS,()=>[samples[cursor++],samples[cursor++],samples[cursor++],second],WHITE,1,mirror,(frame+1)%4);
  }
 }
 field(cue:object,p:Point,angle:number,width:number,depth:number,age:number,cool:number){
  this.active.add('field');
  const ground=this.ground;
  if(width<=0||depth<=0||!ground||ground.vertices+FIELD_VERTICES>MAX_VERTICES)return;
  const advance=clamp(age/.30);
  if(advance<=0)return;
  // Cooling begins at the actual end of the zone. Fade coverage without changing the flame hue.
  const fade=1-cool*cool*(3-2*cool);
  const bedOpacity=fade*(1-.23*ease((advance-.14)/.38));
  const clock=this.reducedMotion?1:(age*5.4)%4,frame=Math.floor(clock),mix=clock-frame;
  const samples=mix>.005&&ground.vertices+2*FIELD_VERTICES<=MAX_VERTICES
   ?(this.fieldSamples??=new Float64Array(FIELD_VERTICES*4)):undefined;
  const projection=this.projectGround(this.projections(cue),0,p,p,angle,width,depth,advance,FIELD_COLUMNS,FIELD_ROWS);
  let cursor=0,projected=0;
  this.grid(ground,Tile.fieldBed,FIELD_COLUMNS,FIELD_ROWS,(u,v)=>{
   const along=v*advance;
   const x=projection[projected++],groundHeight=projection[projected++],z=projection[projected++],visible=projection[projected++];
   const flow=this.reducedMotion?.5:.5+.5*Math.sin(age*6.7-along*13+u*7);
   const edge=Math.min(u,1-u,along,1-along);
   // Keep the contact edge steady while the flame sheet ripples inside it.
   const inner=clamp(edge/.18);
   const lift=.070*inner*flow*fade;
   const lit=advance<1?ease((advance-along)/.095):1;
   const y=groundHeight+.045+lift;
   const alpha=visible?bedOpacity*lit*(1-.15*inner*(1-flow)):0;
   if(samples){samples[cursor++]=x;samples[cursor++]=y;samples[cursor++]=z;samples[cursor++]=alpha;}
   return[x,y,z,alpha*(1-mix)];
  },WHITE,advance,false,frame);
  if(samples){
   // The second atlas frame uses the same terrain projection and occlusion.
   cursor=0;
   this.grid(ground,Tile.fieldBed,FIELD_COLUMNS,FIELD_ROWS,()=>[
    samples[cursor++],samples[cursor++]+.002,samples[cursor++],samples[cursor++]*mix,
   ],WHITE,advance,false,(frame+1)%4);
  }
 }
 wave(p:Point,angle:number,width:number,depth:number,progress:number){
  this.active.add('field wave');
  if(width<=0||depth<=0)return;
  const opacity=ease(progress/.14)*(1-clamp((progress-.78)/.22));
  this.grid(this.ground,Tile.embers,14,4,(u,v)=>{
   const across=u-.5,bow=Math.max(0,1-4*across**2);
   const back=(1-v)*(.13+.08*bow)+(1-bow)*.027;
   const along=clamp(progress-back);
   const q=off(p,angle,across*width,(along-.50)*depth);
   const lift=.025*bow*Math.sin(Math.PI*v);
   const feather=Math.sin(Math.PI*v)**.4;
   return[q.x,this.height(q)+.118+lift,q.z,this.visible(p,q)?opacity*bow**.26*feather:0];
  },SURFACE_HEAT);
 }
 slow(p:Point,angle:number,age:number){
  this.active.add('slow');
  const reach=.36+.23*(1-ease(age/.31)),alpha=(1-clamp(age/.50))*.89;
  for(const side of [-1,1]){
   const at=off(p,angle,side*reach,-.09);
   this.slit(at,angle+side*.53,.55,alpha);
  }
 }
}
