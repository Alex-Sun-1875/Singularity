import {Vec3} from 'cc';
import type {Point} from '../../../../../core/Contracts';
import type {EnemyResolvedGeometry} from '../../../../../combat/common/EnemyCombat';
import {ease,lanePaint,sector} from '../../../../../combat/runtime/BossGroundEffects';
import type {BossVisualContext} from '../../../../../combat/runtime/BossVisuals';

export class BridgeWardenGround {
 private readonly terrain:Point={x:0,z:0};
 constructor(private readonly context:BossVisualContext){}

 wardenArcBolt(head:Point,angle:number,height:number,length:number,width:number){
  this.context.ground.releaseFlight('wardenSurge',head,angle,height,Math.max(.35,length),width,.90);
  const right=this.context.camera?.node.right??Vec3.UNIT_X,up=this.context.camera?.node.up??Vec3.UNIT_Y;
  const y=this.context.height(head)+height,size=width*1.66;
  this.context.ground.grid('thunder',2,2,.92,Math.sin(angle)*right.x+Math.cos(angle)*right.z<0,(u,v,p)=>{
   const side=(u-.53)*size,rise=(.51-v)*size;
   p.set(head.x+right.x*side+up.x*rise,y+right.y*side+up.y*rise,head.z+right.z*side+up.z*rise);
  });
 }

 wardenWetLane(g:EnemyResolvedGeometry,reach:number,opacity:number,visible:(p:Point)=>boolean){
  if(reach<.08||g.width<=0)return;
  const sin=Math.sin(g.angle),cos=Math.cos(g.angle);
  const tileLength=Math.max(2.5,g.width*2.2);
  for(let start=0,index=0;start<reach;start+=tileLength*.81,index++){
   const length=Math.min(tileLength,reach-start),flip=index%2===1;
   this.context.ground.grid('waterBreaker',8,4,opacity,flip,(u,v,p)=>{
    const along=start+u*length,side=(v-.5)*g.width;
    this.terrain.x=g.x+sin*along+cos*side;
    this.terrain.z=g.z+cos*along-sin*side;
    p.set(this.terrain.x,this.context.height(this.terrain)+.058+.026*Math.sin(v*Math.PI),this.terrain.z);
   },undefined,visible,lanePaint(g,reach,start,length,tileLength,{mirror:flip}));
  }
 }

 wardenSweep(g:EnemyResolvedGeometry,age:number,reverse:boolean,visible:(p:Point)=>boolean){
  const sweep=ease(age/.23),fade=1-ease((age-.17)/.43);
  this.wardenWaterBand('waterBreaker',g,g.radius*.33,.65*fade,.038,age,visible);
  const fraction=.58+.20*sweep,direction=reverse?-1:1;
  const edge={...g,angle:g.angle+direction*(sweep-.5)*(1-fraction)*g.angleDegrees*Math.PI/180,
   angleDegrees:g.angleDegrees*fraction};
  this.wardenWaterBand('waterCrest',edge,g.radius*.61,.95*(1-ease((age-.12)/.26)),.21,age,visible);
 }

 wardenWave(g:EnemyResolvedGeometry,startRadius:number,progress:number,visible:(p:Point)=>boolean){
  const depth=g.radius-g.innerRadius;
  this.wardenWaterBand('waterBreaker',g,startRadius,.20,.022,progress,visible);
  this.wardenWaterBand('waterBreaker',g,g.innerRadius,.86,.42,progress,visible,true);
  this.wardenWaterBand('waterCrest',g,Math.max(g.innerRadius,g.radius-.72),.92,.82,progress,visible,true);
  this.wardenWaterBand('wardenFilament',g,g.radius-Math.min(depth,.76),.86,.63,progress,visible,true);
 }

 wardenWaveWake(g:EnemyResolvedGeometry,inner:number,opacity:number,visible:(p:Point)=>boolean){
  this.wardenWaterBand('waterBreaker',g,inner,opacity,.018,0,visible);
 }

 private wardenWaterBand(texture:'waterBreaker'|'waterCrest'|'wardenFilament',g:EnemyResolvedGeometry,inner:number,
  opacity:number,lift:number,phase:number,visible:(p:Point)=>boolean,shapeWaveFront=false){
  const depth=g.radius-inner;
  if(depth<.08||opacity<=.01)return;
  const {start,arc}=sector(g),count=Math.min(11,Math.max(2,Math.ceil(arc*g.radius/4.6)));
  const slice=arc/count,electric=texture==='wardenFilament';
  for(let index=0;index<count;index++){
   const position=(index+.5)/count;
   // Shape the crest's lift separately so the main water keeps its tone across the arc.
   const front=shapeWaveFront?1-ease(Math.abs(position-.43)/.28):1;
   const litEdge=shapeWaveFront?1-ease(Math.abs(position-.35)/.21):1;
   const left=Math.max(0,slice*(index+(electric?.10:-.20)));
   const right=Math.min(arc,slice*(index+(electric?.86:1.20)));
   const strength=electric?opacity*litEdge*(.66+.34*Math.sin(index*2.1+phase*17)**2):opacity;
   if(strength<=.01)continue;
   this.context.ground.grid(texture,7,3,strength,index%2===1,(u,v,p)=>{
    const yaw=start+left+(right-left)*u;
    const ripple=.08*Math.sin(u*14+index*1.97+phase*3.8)+.05*Math.cos(index*2.7-8*u);
    const radius=g.radius-depth*(v+(1-v)*Math.max(0,ripple));
    this.terrain.x=g.x+Math.sin(yaw)*radius;
    this.terrain.z=g.z+Math.cos(yaw)*radius;
    const rise=lift*(.16+.84*front)*Math.sin(v*Math.PI)*(.8+.2*Math.sin(index*2.3+u*6));
    p.set(this.terrain.x,this.context.height(this.terrain)+.064+rise,this.terrain.z);
   },undefined,visible,{coverage:(_p,u,v)=>{
    const edge=ease(Math.min(u,1-u)*7)*ease((1-v)*4);
    if(!shapeWaveFront)return edge;
    const along=(left+(right-left)*u)/arc;
    return edge*ease(Math.min(along,1-along)/.12);
   }});
  }
 }

}
