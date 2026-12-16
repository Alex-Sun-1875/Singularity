import {Camera,Color,Node,Texture2D,Vec3} from 'cc';
import type {Point} from '../../core/Contracts';
import {enemyContains,enemyLaneWidthAt,type EnemyResolvedGeometry} from '../common/EnemyCombat';
import type {BossReleaseMaterial,EnemyDamageElement} from '../../data/combat/EnemyCombat';
import {gameResources} from '../../shared/assets/GameResources';

import {BOSS_MATERIAL_ATLASES,BOSS_MATERIAL_CELLS} from './BossMaterialAtlases';
import {BossGroundMesh,MAX_VERTICES} from './BossGroundMesh';

type MaterialKind=keyof typeof BOSS_MATERIAL_CELLS;
type AtlasOwner=keyof typeof BOSS_MATERIAL_ATLASES;
type WaveMaterial='sand'|'surge'|'counter'|'fissure';
export const unit=(n:number)=>Math.max(0,Math.min(1,n));
export const ease=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const TAU=Math.PI*2;
const SIGNATURE_FRONTS={
 thunder:{texture:'waterBreaker',spacing:5.4,lift:.91,shadow:'#626f78',shadowOpacity:.38},
 furnace:{texture:'clinkerLedge',spacing:4.35,lift:.42,shadow:'#40352f',shadowOpacity:.33},
 chain:{texture:'ironLinks',spacing:2.45,lift:.12,shadow:'#544e45',shadowOpacity:.32},
} as const;
type GridPaint={
 frame?:number;
 coverage?:(p:Point,u:number,v:number)=>number;
 visibleU?:number;
 sampleV?:readonly [number,number];
 rowBounds?:(v:number)=>readonly [number,number];
};

function laneEdgePhase(g:EnemyResolvedGeometry){return g.x*.73+g.z*.41+g.angle*1.7;}

function roundedCap(lateral:number){return 1-Math.sqrt(1-unit(Math.abs(lateral))**2);}

export function lanePaint(g:EnemyResolvedGeometry,reach:number,start:number,span:number,tileLength:number,
 options:{mirror?:boolean;paintedSides?:boolean}={}):GridPaint{
 const depth=Math.min(reach*.40,Math.max(.48,g.width*.84));
 const phase=laneEdgePhase(g),orientation=options.mirror?-1:1;
 const lateralAt=(v:number)=>(2*v-1)*orientation;
 const cap=(lateral:number,seed:number)=>depth*roundedCap(lateral)*(.91+.10*Math.sin(lateral*4.4+seed)+.045*Math.sin(lateral*9.1-seed*.58));
 const near=(lateral:number)=>cap(lateral,phase+2.8)*.86;
 const far=(lateral:number)=>reach-cap(lateral,phase);
 const feather=depth*.58;
 // Every vertex in a row shares the same projected end caps, even when clipped.
 let rowV=NaN,lateral=0,nearEdge=0,farEdge=0,sidePhase=0;
 const prepareRow=(v:number)=>{
  if(v===rowV)return;
  rowV=v;lateral=lateralAt(v);nearEdge=near(lateral);farEdge=far(lateral);
  sidePhase=phase+Math.sign(lateral)*1.85;
 };
 return {
  visibleU:span/tileLength,
  // Cut the projected strip and its UVs together, leaving the texture fixed in world space.
  rowBounds:(v)=>{
   prepareRow(v);
   return [unit((nearEdge-start)/span),unit((farEdge-start)/span)];
  },
  coverage:(_p,u,v)=>{
   prepareRow(v);
   const forward=start+u*span;
   const ends=ease((forward-nearEdge)/feather)*ease((farEdge-forward)/feather);
   if(options.paintedSides)return ends;
   const fray=Math.max(0,.08+.065*Math.sin(forward*3.15+sidePhase)+.045*Math.sin(forward*7.3-sidePhase*.54));
   return ends*ease((1-Math.abs(lateral)-fray)/.30);
  },
 };
}

export function sector(g:EnemyResolvedGeometry){
 if(g.kind==='fan'){
  const arc=g.angleDegrees*Math.PI/180;
  return {start:g.angle-arc/2,arc};
 }
 const gap=g.gapAngle*Math.PI/180;
 return {start:g.angle+g.gapDirection*Math.PI/180+gap/2,arc:TAU-gap};
}

/** Shared textured mesh for terrain marks, wave fronts, and anchored plumes. */
export class BossGroundEffects {
 private static atlas?:Texture2D;
 private static ready?:Promise<void>;
 private static generation=0;

 static preload():Promise<void>{
  if(this.ready)return this.ready;
  const generation=this.generation;
  this.ready=new Promise<void>((resolve,reject)=>gameResources.load(BOSS_MATERIAL_ATLASES.shared.path,Texture2D,(error,texture)=>{
   if(error){reject(error);return;}
   if(generation!==this.generation){resolve();return;}
   texture.addRef();
   this.atlas=texture;
   resolve();
  })).catch(error=>{if(generation===this.generation)this.ready=undefined;throw error;});
  return this.ready;
 }

 static disposeAssets(){
  this.generation++;
  this.atlas?.decRef();
  this.atlas=undefined;
  this.ready=undefined;
 }

 private readonly meshes=new Map<AtlasOwner,BossGroundMesh>();
 private readonly sample=new Vec3();
 private readonly terrain:Point={x:0,z:0};
 private readonly color=new Color();
 private vertices=0;

 constructor(private readonly parent:Node,private readonly height:(p:Point)=>number,private readonly camera?:Camera){}

 async prepare(bossIds:readonly string[],load:(path:string)=>Promise<Texture2D>){
  const owners=(Object.keys(BOSS_MATERIAL_ATLASES) as AtlasOwner[]).filter(owner=>{
   const atlas=BOSS_MATERIAL_ATLASES[owner];
   if(owner==='shared'||this.meshes.has(owner))return false;
   return owner==='pixelfx'?bossIds.length>0:bossIds.includes('bossId' in atlas?atlas.bossId:owner);
  });
  await Promise.all(owners.map(async owner=>{
   const atlas=BOSS_MATERIAL_ATLASES[owner],texture=await load(atlas.path);
   this.meshes.set(owner,new BossGroundMesh(this.parent,texture,owner,'foreground' in atlas&&atlas.foreground?1:-1));
  }));
 }

 begin(){
  this.vertices=0;
  if(!this.meshes.has('shared')&&BossGroundEffects.atlas)this.meshes.set('shared',new BossGroundMesh(this.parent,BossGroundEffects.atlas,'shared'));
  for(const mesh of this.meshes.values())mesh.begin();
 }

 stamp(kind:MaterialKind,center:Point,angle:number,width:number,depth:number,opacity:number,flip=false,tint?:string){
  const sin=Math.sin(angle),cos=Math.cos(angle);
  this.grid(kind,2,2,opacity,flip,(u,v,p)=>{
   const side=(u-.5)*width,forward=(.5-v)*depth;
   this.terrain.x=center.x+cos*side+sin*forward;
   this.terrain.z=center.z-sin*side+cos*forward;
   p.set(this.terrain.x,this.height(this.terrain)+.048,this.terrain.z);
  },tint);
 }

 releaseLane(material:BossReleaseMaterial,g:EnemyResolvedGeometry,reach:number,progress:number,visible:(p:Point)=>boolean,opacityScale=1){
  if(reach<=.025||g.width<=0||g.length<=0)return;
  const sin=Math.sin(g.angle),cos=Math.cos(g.angle);
  const tileLength=Math.min(g.length,Math.max(2.2,g.width*2.85)),spacing=tileLength*.86;
  const opacity=opacityScale*(1-.58*ease((progress-.72)/.28));
  // Keep the material fixed on the terrain and reveal it at the gameplay wave front.
  for(let start=0,index=0;start<reach;start+=spacing,index++){
   const span=Math.min(tileLength,reach-start),mirror=index%2===1;
   this.grid(material,9,4,.92*opacity,false,(u,v,p)=>{
    const forward=start+u*span,side=(v-.5)*g.width*(mirror?-1:1);
    this.terrain.x=g.x+cos*side+sin*forward;
    this.terrain.z=g.z-sin*side+cos*forward;
    const relief=.11*Math.sin(Math.PI*v)*Math.sin(Math.PI*u*span/tileLength);
    p.set(this.terrain.x,this.height(this.terrain)+.068+relief,this.terrain.z);
   },undefined,visible,lanePaint(g,reach,start,span,tileLength,{mirror}));
  }
 }

 releaseImpact(material:MaterialKind,g:EnemyResolvedGeometry,opacity:number,visible:(p:Point)=>boolean){
  if(g.radius<=.025)return;
  const sin=Math.sin(g.angle),cos=Math.cos(g.angle);
  this.grid(material,8,8,opacity,false,(u,v,p)=>{
   const side=2*u-1,forward=1-2*v,extent=g.radius/Math.max(1,Math.hypot(side,forward));
   this.terrain.x=g.x+extent*(cos*side+sin*forward);
   this.terrain.z=g.z+extent*(-sin*side+cos*forward);
   p.set(this.terrain.x,this.height(this.terrain)+.069,this.terrain.z);
  },undefined,visible,{coverage:(_p,u,v)=>ease((1-Math.hypot(2*u-1,2*v-1))/.22)});
 }

 releaseFlight(material:MaterialKind,head:Point,angle:number,height:number,length:number,width:number,opacity:number,tip=.92,slope=0,keepTop=false){
  const sin=Math.sin(angle),cos=Math.cos(angle),y=this.height(head)+height;
  // Turn the tail around its flight axis toward the camera so a narrow bolt
  // remains readable without extending farther along its path.
  const view=this.camera?.node.forward;
  const sideX=view?slope*view.z-cos*view.y:cos;
  const sideY=view?cos*view.x-sin*view.z:0;
  const sideZ=view?sin*view.y-slope*view.x:-sin;
  const normal=Math.hypot(sideX,sideY,sideZ)||1;
  // Preserve a painted object's lit face when its longitudinal axis reverses.
  const up=keepTop?this.camera?.node.up:undefined;
  const sideSign=up&&sideX*up.x+sideY*up.y+sideZ*up.z>0?-1:1;
  this.grid(material,2,2,opacity,false,(u,v,p)=>{
   const forward=(u-tip)*length,side=(v-.5)*width*sideSign/normal;
   p.set(head.x+sin*forward+sideX*side,y+slope*forward+sideY*side,head.z+cos*forward+sideZ*side);
  });
 }

 burn(center:Point,radius:number,opacity:number,visible:(p:Point)=>boolean){
  this.scorch('burn',center,radius,opacity,visible);
 }

 furnaceWake(center:Point,radius:number,opacity:number,visible:(p:Point)=>boolean){
  this.scorch('scorchedPlates',center,radius,opacity,visible);
 }

 private scorch(texture:'burn'|'scorchedPlates',center:Point,radius:number,opacity:number,visible:(p:Point)=>boolean){
  const segments=texture==='burn'?6:8;
  this.grid(texture,segments,segments,opacity,false,(u,v,p)=>{
   const side=2*u-1,forward=1-2*v,extent=radius/Math.max(1,Math.hypot(side,forward));
   this.terrain.x=center.x+side*extent;
   this.terrain.z=center.z+forward*extent;
   p.set(this.terrain.x,this.height(this.terrain)+.055,this.terrain.z);
  },undefined,visible);
 }

 plume(center:Point,width:number,height:number,phase:number,opacity:number,flip=false){
  const right=this.camera?.node.right??Vec3.UNIT_X;
  const floor=this.height(center)+.1,span=Math.max(.001,Math.hypot(right.x,right.z));
  const xAxis=right.x/span,zAxis=right.z/span;
  this.grid('fire',2,4,opacity,flip,(u,v,p)=>{
   const rise=1-v,fold=height*Math.sin(phase*7.6+rise*3.4)*rise*.11;
   const side=(u-.5)*width+fold;
   p.set(center.x+xAxis*side,floor+rise*height,center.z+zAxis*side);
  });
 }

 limestoneImpact(g:EnemyResolvedGeometry,reach:number,progress:number,alternate:boolean,visible:(p:Point)=>boolean){
  if(reach<=.02||g.width<=0||g.length<=0)return;
  const sin=Math.sin(g.angle),cos=Math.cos(g.angle);
  const strength=1-.36*ease((progress-.85)/.15),frontDepth=Math.min(reach,Math.max(.40,g.width*.58));
  const place=(forward:number,side:number,lift:number,p:Vec3)=>{
   this.terrain.x=g.x+cos*side+sin*forward;
   this.terrain.z=g.z-sin*side+cos*forward;
   p.set(this.terrain.x,this.height(this.terrain)+.068+lift,this.terrain.z);
  };
  // Overlap the feathered ends and keep a consistent stone scale as the front advances.
  const tileLength=Math.max(2.8,g.width*2.05),spacing=tileLength*.82;
  const viewRight=this.camera?.node.right;
  const cameraSide=(viewRight?sin*viewRight.x+cos*viewRight.z:sin)<0?-1:1;
  for(let start=0,index=0;start<reach;start+=spacing,index++){
   const span=Math.min(reach-start,tileLength),useAlternate=alternate!==(index%2===1);
   const paint=lanePaint(g,reach,start,span,tileLength);
   this.grid(useAlternate?'limestoneAlt':'limestone',6,3,.88*strength,false,(u,v,p)=>{
    const forward=start+u*span;
    place(forward,(v-.5)*g.width,0,p);
   },'#e7e4de',visible,paint);
   this.grid(useAlternate?'slabBed':'slabBank',6,3,.82*strength,false,(u,v,p)=>{
    const forward=start+u*span;
    place(forward,(v-.5)*g.width,.038,p);
   },undefined,visible,paint);
   if(index>0||reach>tileLength*.65){
    const rise=g.width*(.35+.18*Math.cos(index*2.4))*(1-.22*progress);
    const sideBias=cameraSide*g.width*.11*Math.sin(index*2.45+(alternate?2:0));
    this.grid('stoneLedge',8,4,strength,useAlternate,(u,v,p)=>{
     const forward=start+u*span;
     const reveal=ease((reach-forward)/(tileLength*.36));
     const height=rise*Math.pow(1-v,1.1)*reveal*ease((forward+.18)/1.4);
     place(forward,sideBias+cameraSide*(.5-v)*g.width*.78,height,p);
    },undefined,visible,paint);
    if(index%2===0)this.grid('dust',5,2,.22*strength,useAlternate,(u,v,p)=>{
     place(start+u*span,(v-.5)*g.width*.95,.10+.12*Math.sin(Math.PI*v),p);
    },'#c4bbab',visible,paint);
   }
  }
  this.grid('slabCrest',6,3,.90*strength,alternate,(u,v,p)=>{
   place(reach-frontDepth*(.13+.76*v+.20*Math.abs(u-.5)),(u-.5)*g.width,.26*Math.sin(Math.PI*v),p);
  },undefined,visible);
  this.grid('dust',8,3,.32*strength,false,(u,v,p)=>{
   place(reach-frontDepth*(.94*v+.12*Math.abs(u-.5)),(u-.5)*g.width,.027,p);
  },'#c0bcb5',visible);
 }

 laneImpact(g:EnemyResolvedGeometry,reach:number,progress:number,element:EnemyDamageElement,tint:string,visible:(p:Point)=>boolean){
  if(reach<=.02||g.width<=0)return;
  const sin=Math.sin(g.angle),cos=Math.cos(g.angle);
  const place=(forward:number,side:number,lift:number,p:Vec3)=>{
   this.terrain.x=g.x+cos*side+sin*forward;
   this.terrain.z=g.z-sin*side+cos*forward;
   p.set(this.terrain.x,this.height(this.terrain)+.069+lift,this.terrain.z);
  };
  const strength=1-.36*ease((progress-.85)/.15);
  const physical=element==='physical';
  const depth=Math.min(reach,Math.max(.67,g.width*(physical?.82:1.3)));
  const material=element==='lightning'?'surge':element==='arcane'?'counter':'fissure';
  const dye=physical||element==='lightning'?'#ffffff':tint;
  if(physical){
   this.fractureTrail(g,reach,strength,(forward,side,p)=>place(forward,side,0,p),visible);
   const spacing=Math.max(1.65,g.width*1.52);
   for(let at=.44,index=0;at+spacing*.8<=reach-depth*.81;at+=spacing,index++){
    const offset=(index%3-1)*g.width*.09;
    this.grid('stoneCrest',7,3,(index%2===0?.75:.59)*strength,index%2===1,(u,v,p)=>{
     place(at+spacing*.8*(1-v),offset+(u-.5)*g.width*.82,.035*Math.sin(Math.PI*v),p);
    },'#dedbd2',visible);
   }
  }else{
   const tail=Math.min(reach,Math.max(1.7,g.width*3.4));
   this.grid(material,10,4,.39*strength,false,(u,v,p)=>{
    const curl=Math.sin(u*Math.PI)*g.width*.11;
    place(reach-tail*(1-u),curl+(v-.5)*g.width*(.32+.31*u),.04,p);
   },dye,visible,lanePaint(g,tail,0,tail,tail));
  }
  if(physical&&reach>=depth*2.4){
   this.grid('stoneCrest',8,4,.42*strength,true,(u,v,p)=>{
    place(reach-depth*(1.28+.9*v+Math.abs(u-.5)*.21),(u-.5)*g.width*.78,.08*Math.sin(Math.PI*v),p);
   },dye,visible);
  }
  if(physical){
   this.grid('dust',8,3,.42*strength,false,(u,v,p)=>{
    place(reach-depth*(.83*v+.2*Math.abs(u-.5)),(u-.5)*g.width,.03,p);
   },'#c0bcb5',visible);
   const front={x:g.x+sin*(reach-depth*.35),z:g.z+cos*(reach-depth*.35)};
   if(visible(front))this.upright('stoneCrest',front,g.width*.99,g.width*.67,.12,.5,.86,strength,false,0);
   return;
  }
  this.grid(material,10,5,.99*strength,false,(u,v,p)=>{
   const lateral=2*u-1,skew=roundedCap(lateral)*(.25+.09*Math.sin(3.7*lateral+g.angle));
   place(reach-depth*(.84*v+skew),(u-.5)*g.width*(.95-.19*v),.24*Math.sin(Math.PI*v),p);
  },dye,visible,{coverage:(_p,u,v)=>ease(Math.min(u,1-u)*6)*ease(Math.min(v,1-v)*6)});
 }

 private fractureTrail(g:EnemyResolvedGeometry,reach:number,strength:number,
  place:(forward:number,side:number,p:Vec3)=>void,visible:(p:Point)=>boolean){
  const segment=Math.max(3.2,g.width*3.7);
  for(let start=0,index=0;start<reach;start+=segment*.8,index++){
   const span=Math.min(segment,reach-start),alternate=index%2!==0;
   this.grid('crack',10,4,(alternate?.72:.90)*strength,alternate,(u,v,p)=>{
    const bend=Math.sin((u*span+start)*1.3+g.angle)*g.width*.036;
    place(start+u*span,bend+(v-.5)*g.width*.92,p);
   },'#ffffff',visible,lanePaint(g,reach,start,span,segment));
  }
 }

 radialWave(g:EnemyResolvedGeometry,progress:number,element:EnemyDamageElement,tint:string,visible:(p:Point)=>boolean,opacity=1,releaseMaterial?:BossReleaseMaterial){
  const thickness=g.radius-g.innerRadius;
  if(thickness<.03)return;
  const {start,arc}=sector(g),count=Math.max(1,Math.min(20,Math.ceil(arc*g.radius/2.65)));
  const spacing=arc/count,fade=opacity*(1-.63*ease((progress-.86)/.14));
  const fallback:WaveMaterial=element==='physical'?'sand':element==='lightning'?'surge':element==='arcane'?'counter':'fissure';
  const material=releaseMaterial??fallback;
  const dye=releaseMaterial||element==='physical'||element==='lightning'?'#ffffff':tint;
  for(let index=0;index<count;index++){
   const from=Math.max(0,(index-.16)*spacing),to=Math.min(arc,(index+1.16)*spacing);
   this.grid(material,6,4,fade*(index%2===0?1:.82),index%2===1,(u,v,p)=>{
    const yaw=start+from+(to-from)*u;
    const r=g.radius-thickness*(v*.88+.12*Math.abs(u-.5));
    this.terrain.x=g.x+Math.sin(yaw)*r;
    this.terrain.z=g.z+Math.cos(yaw)*r;
    p.set(this.terrain.x,this.height(this.terrain)+.074+.19*Math.sin(Math.PI*v),this.terrain.z);
   },dye,visible,{coverage:(_p,u)=>Math.sin(Math.PI*u)**.55});
  }
 }

 /** Locked sectors preserve the actual gap while the painted crest tracks the hit band. */
 signatureFront(kind:keyof typeof SIGNATURE_FRONTS,g:EnemyResolvedGeometry,fullRadius:number,progress:number,visible:(p:Point)=>boolean){
  const thickness=g.radius-g.innerRadius;
  if(thickness<.03)return;
  const {start,arc}=sector(g),look=SIGNATURE_FRONTS[kind];
  const count=Math.max(1,Math.min(16,Math.ceil(arc*fullRadius/look.spacing)));
  const slice=arc/count,fade=1-.86*ease((progress-.84)/.16);
  const view=this.camera?.node.forward;
  const joint=(index:number)=>slice*(index+(index>0&&index<count?.18*Math.sin(index*2.4):0));
  for(let index=0;index<count;index++){
   const left=Math.max(0,joint(index)-slice*.22),right=Math.min(arc,joint(index+1)+slice*.22);
   const facing=start+(left+right)/2;
   const near=view?unit(.5-.65*(Math.sin(facing)*view.x+Math.cos(facing)*view.z)):.65;
   const place=(u:number,v:number,lift:number,p:Vec3)=>{
    const angle=start+left+(right-left)*u;
    const radius=g.radius-thickness*(.91*v+.09*Math.abs(2*u-1));
    this.terrain.x=g.x+Math.sin(angle)*radius;
    this.terrain.z=g.z+Math.cos(angle)*radius;
    p.set(this.terrain.x,this.height(this.terrain)+.071+lift,this.terrain.z);
   };
   this.grid('dust',4,2,look.shadowOpacity*fade,index%2===1,(u,v,p)=>place(u,v,0,p),look.shadow,visible);
   const visibleEdge={coverage:(_p:Point,u:number)=>ease(Math.min(u,1-u)*6)};
   this.grid(look.texture,8,4,fade*(kind==='thunder'?.74+.26*near:1),index%2===1,(u,v,p)=>{
    const relief=kind==='thunder'?.43+.57*near:.78+.22*Math.sin(index*2.4+u*3);
    const rise=look.lift*Math.pow(Math.sin(v*Math.PI),.72)*relief*ease(thickness/1.2);
    place(u,v,rise,p);
   },undefined,visible,visibleEdge);
   if(kind==='thunder'&&near>.3){
    this.grid('waterCrest',8,3,fade*(.26+.30*near),index%2===1,(u,v,p)=>{
     place(u,.07+v*.33,.22*Math.sin(Math.PI*v)*near,p);
    },undefined,visible,visibleEdge);
   }
  }
 }

 waterWake(g:EnemyResolvedGeometry,startRadius:number,progress:number,visible:(p:Point)=>boolean){
  const {start,arc}=sector(g);
  const outer=g.innerRadius+(g.radius-g.innerRadius)*.66;
  if(outer-startRadius<.18)return;
  const count=Math.max(2,Math.ceil(arc*g.radius/5.4));
  const slice=arc/count,fade=.58*(1-.9*ease((progress-.83)/.17));
  for(let index=0;index<count;index++){
   const left=Math.max(0,(index-.2)*slice),right=Math.min(arc,(index+1.2)*slice);
   this.grid('waterBreaker',6,3,fade,index%2===1,(u,v,p)=>{
    const angle=start+left+(right-left)*u,radius=outer-(outer-startRadius)*v;
    this.terrain.x=g.x+Math.sin(angle)*radius;
    this.terrain.z=g.z+Math.cos(angle)*radius;
    p.set(this.terrain.x,this.height(this.terrain)+.060,this.terrain.z);
   },'#8e9699',visible,{
    sampleV:[.28,.91],coverage:(_p,u,v)=>ease(Math.min(u,1-u)*7)*ease((1-v)*2.5),
   });
  }
 }

 /** Connect the cast hand to one side of the real arc, with the loose end above the ground. */
 chainTether(hand:Point,g:EnemyResolvedGeometry,progress:number,visible:(p:Point)=>boolean){
  const {start,arc}=sector(g);
  const angleToHand=Math.atan2(hand.x-g.x,hand.z-g.z);
  const span=((angleToHand-start)%TAU+TAU)%TAU;
  const offset=span<=arc?span:span-arc<TAU-span?arc:0;
  const angle=start+Math.max(.13,Math.min(arc-.13,offset));
  const radius=g.radius-(g.radius-g.innerRadius)*.45;
  const groundEnd={x:g.x+Math.sin(angle)*radius,z:g.z+Math.cos(angle)*radius};
  const dx=groundEnd.x-hand.x,dz=groundEnd.z-hand.z,length=Math.hypot(dx,dz);
  if(length<.36)return;
  const sideX=dz/length,sideZ=-dx/length;
  const sag=Math.min(.62,length*.12)*(offset<arc*.5?1:-1);
  const segments=Math.ceil(length/1.55);
  const fade=ease(progress/.14)*(1-.89*ease((progress-.77)/.23));
  for(let index=0;index<segments;index++){
   this.grid('ironLinks',6,2,.95*fade,false,(u,v,p)=>{
    const travel=(index+u)/segments;
    const side=Math.sin(Math.PI*travel)*sag+(v-.5)*.37;
    this.terrain.x=hand.x+travel*dx+side*sideX;
    this.terrain.z=hand.z+travel*dz+side*sideZ;
    const height=.11+1.10*(1-travel)**2+.10*Math.sin(Math.PI*v);
    p.set(this.terrain.x,this.height(this.terrain)+height,this.terrain.z);
   },undefined,visible);
  }
 }

 signatureRing(kind:'thunder'|'chain',g:EnemyResolvedGeometry,progress:number,visible:(p:Point)=>boolean){
  if(g.radius-g.innerRadius<.03)return;
  this.oval(kind,g,g.radius*2,g.radius*(kind==='thunder'?1.84:1.73),.80*(1-.90*ease((progress-.82)/.18)),p=>visible(p)&&enemyContains(g,p,0));
 }

 shieldHit(at:Point,progress:number,flip:boolean){
  const strength=1-ease((progress-.22)/.78);
  this.upright('shield',at,2.63+progress*.35,3.14,1.04,.46,.73,strength,flip,2.6);
 }

 ridgeClaws(at:Point,distance:number,progress:number,flip:boolean){
  this.upright('claws',at,4.45+Math.min(distance,1.35),3.1,.61,.46,.84,1-.32*progress,flip,2.8);
 }

 private oval(kind:'thunder'|'chain',center:Point,width:number,depth:number,opacity:number,visible:(p:Point)=>boolean){
  const right=this.camera?.node.right??Vec3.UNIT_X;
  const span=Math.max(.001,Math.hypot(right.x,right.z)),xAxis=right.x/span,zAxis=right.z/span;
  this.grid(kind,22,15,opacity,false,(u,v,p)=>{
   const side=(u-.5)*width,forward=(.5-v)*depth;
   this.terrain.x=center.x+xAxis*side+zAxis*forward;
   this.terrain.z=center.z+zAxis*side-xAxis*forward;
   p.set(this.terrain.x,this.height(this.terrain)+.091,this.terrain.z);
  },undefined,visible);
 }

 private upright(kind:'shield'|'claws'|'stoneCrest',anchor:Point,width:number,height:number,level:number,pivotX:number,pivotY:number,opacity:number,flip:boolean,depthBias:number){
  const right=this.camera?.node.right??Vec3.UNIT_X;
  const span=Math.max(.001,Math.hypot(right.x,right.z)),xAxis=right.x/span,zAxis=right.z/span;
  const forward=this.camera?.node.forward??Vec3.ZERO;
  const floor=this.height(anchor)+level;
  this.grid(kind,2,2,opacity,flip,(u,v,p)=>{
   const pivot=flip?1-pivotX:pivotX;
   const side=(u-pivot)*width;
   // Bias along the view ray so the foreground strike stays legible on the
   // actor sprite while its screen-space contact point stays on the weapon.
   p.set(anchor.x+xAxis*side-forward.x*depthBias,floor+(pivotY-v)*height-forward.y*depthBias,anchor.z+zAxis*side-forward.z*depthBias);
  });
 }

 /** The three samples are painted along the stroke, tail at u=0. A moving
  * sweep never draws past its live slice. A stationary fan starts at the
  * painted weapon and unfurls towards the existing ground impact. */
 brushCut(shape:EnemyResolvedGeometry,front:EnemyResolvedGeometry,reverse:boolean,fire:boolean,
  progress:number,reduced:boolean,visible:(p:Point,floor:number)=>boolean,tip?:Vec3){
  const span=shape.angleDegrees*Math.PI/180;
  if(span<=0||front.radius<=0)return;
  const sign=reverse?-1:1,moving=front!==shape;
  const t=unit(progress),drive=1-(1-t)**3;
  const end=moving?unit(.5+(sign*(front.angle-shape.angle)+front.angleDegrees*Math.PI/360)/span):.50+.50*drive;
  const begin=Math.max(0,end-.72+.32*ease((t-.45)/.55));
  const frame=reduced?0:t<.19?0:t<.75?1:2;
  const alpha=reduced?.52:1-ease((t-.69)/.31);
  const floor=this.height(shape),reach=moving?front.radius:Math.min(2.68,front.radius)*(.62+.38*drive);
  const rise=reverse?1.15:-.82;
  const anchor=tip?1-ease(t/.42):0;
  this.grid(fire?'emberSlash':'steelSlash',20,3,alpha,false,(u,v,p)=>{
   const q=begin+(end-begin)*u;
   const angle=shape.angle+sign*span*(q-.5);
   const thickness=v-.32;
   const radius=reach*(.99-.22*v);
   const y=floor+1.08+rise*(q-.5)-.39*thickness;
   p.set(shape.x+Math.sin(angle)*radius,y,shape.z+Math.cos(angle)*radius);
   // Same registration as the rider's thrown sabre. The tail stays on
   // the swing while the tip departs the hand on the release frame.
   if(tip&&anchor>0)Vec3.lerp(p,p,tip,anchor*u*u);
  },'#ffffff',p=>visible(p,this.height(p)),{frame});
 }

 /** Short wake of light flowing along the actual route, using the same
  * brush as the weapon. Offsets are perpendicular to the travelled segment. */
 brushWake(from:Point,to:Point,angle:number,alpha:number,fire:boolean){
  if(alpha<=.01)return;
  const dx=to.x-from.x,dz=to.z-from.z,h0=this.height(from),h1=this.height(to);
  const sideX=Math.cos(angle),sideZ=-Math.sin(angle);
  for(const side of [-1,1]){
   this.grid(fire?'emberSlash':'steelSlash',5,2,alpha*(side<0?.82:.54),false,(u,v,p)=>{
    const s=side*(.29+.46*(1-u)),lift=(side<0?.62:1.09)+.15*u-.34*v;
    p.set(from.x+dx*u+sideX*s,h0+(h1-h0)*u+lift,from.z+dz*u+sideZ*s);
   },'#ffffff',undefined,{frame:side<0?0:2});
  }
 }

 pixelHit(at:Point,progress:number){
  const right=this.camera?.node.right??Vec3.UNIT_X,up=this.camera?.node.up??Vec3.UNIT_Y;
  const y=this.height(at)+.94;
  this.grid('hitBurst',1,1,1-ease((progress-.72)/.28),false,(u,v,p)=>{
   const dx=(u-.5)*4.8,dy=(.5-v)*2.4;
   p.set(at.x+right.x*dx+up.x*dy,y+right.y*dx+up.y*dy,at.z+right.z*dx+up.z*dy);
  },'#ffffff',undefined,{frame:Math.min(7,Math.floor(progress*8))});
 }

 grid(kind:MaterialKind,columns:number,rows:number,opacity:number,flip:boolean,project:(u:number,v:number,point:Vec3)=>void,tint='#ffffff',visible?:(p:Point)=>boolean,paint?:GridPaint){
  if(opacity<=.01||this.vertices+(columns+1)*(rows+1)>MAX_VERTICES)return;
  this.color.fromHEX(tint);
  const r=this.color.r/255,g=this.color.g/255,b=this.color.b/255,a=Math.min(1,opacity);
  const [owner,firstColumn,firstRow,width,height]=BOSS_MATERIAL_CELLS[kind];
  const frame=paint?.frame??0,perRow=kind==='hitBurst'?2:1;
  const left=firstColumn+(width+8)*(frame%perRow);
  const top=firstRow+(height+8)*Math.floor(frame/perRow);
  const mesh=this.meshes.get(owner);
  if(!mesh) return;
  const [atlasWidth,atlasHeight]=BOSS_MATERIAL_ATLASES[owner].size;
  const first=mesh.vertices,stride=columns+1;
  this.vertices+=stride*(rows+1);
  const textureTop=paint?.sampleV?.[0]??0,textureHeight=(paint?.sampleV?.[1]??1)-textureTop;
  for(let row=0;row<=rows;row++){
   const v=row/rows,bounds=paint?.rowBounds?.(v);
   const start=bounds?.[0]??0,length=(bounds?.[1]??1)-start;
   const textureV=textureTop+textureHeight*v;
   for(let col=0;col<=columns;col++){
    const u=start+length*col/columns;
    project(u,v,this.sample);
    const {x,y,z}=this.sample;
    const opacity=!visible||visible(this.sample)?a*(paint?.coverage?.(this.sample,u,v)??1):0;
    const span=u*(paint?.visibleU??1),textureU=flip?1-span:span;
    mesh.vertex(x,y,z,(left+.5+(width-1)*textureU)/atlasWidth,
     (top+.5+(height-1)*textureV)/atlasHeight,r,g,b,opacity);
   }
  }
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
   const i=first+row*stride+col;
   mesh.indices[mesh.indexCount++]=i;mesh.indices[mesh.indexCount++]=i+1;mesh.indices[mesh.indexCount++]=i+stride;
   mesh.indices[mesh.indexCount++]=i+1;mesh.indices[mesh.indexCount++]=i+stride+1;mesh.indices[mesh.indexCount++]=i+stride;
  }
 }

 end(){for(const mesh of this.meshes.values())mesh.end();}
 clear(){for(const mesh of this.meshes.values())mesh.clear();}
 destroy(){for(const mesh of this.meshes.values())mesh.destroy();this.meshes.clear();}
}
