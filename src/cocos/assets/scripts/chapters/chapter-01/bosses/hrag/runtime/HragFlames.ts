import {Mat4,Node,Quat,Texture2D,Vec3,type Camera} from 'cc';
import type {BossActionSample} from '../../../../../actors/runtime/BossActionPresentation';
import {BossGroundMesh} from '../../../../../combat/runtime/BossGroundMesh';
import {gameResources} from '../../../../../shared/assets/GameResources';
import {BOSS_ASSET_ROOTS} from '../../../../../data/chapters/BossAssets';

type Anchor={bone:Node;local:Vec3;tile:number;width:number;height:number;strength:number};
type Flame=[joint:string,x:number,y:number,z:number,tile:number,width:number,height:number,strength:number];

const texturePath=BOSS_ASSET_ROOTS.BEAST_HRAG+'/vfx/hrag-flames/texture';
// Anchors use the binding pose fitted to the side and front model sheet.
const body:Flame[]=[
 ['b_Neck',.02,2.50,.96,0,1.56,1.13,1],
 ['b_Spine03',-.14,2.39,.50,1,.90,.69,.96],
 ['b_Spine02',.13,2.42,-.54,1,.72,.55,.94],
 ['b_Tail01',0,2.29,-1.87,1,.96,.72,.99],
 ['b_Tail03',.22,2.18,-2.34,2,.43,.41,.94],
 ['b_Tail03',-.16,2.16,-2.67,2,.33,.32,.87],
 ['b_LeftHand01',.75,.23,1.44,2,.36,.32,.91],
 ['b_RightHand01',-.75,.23,1.10,2,.36,.32,.91],
 ['b_LeftFoot02',.65,.24,-1.96,2,.40,.35,.92],
 ['b_RightFoot02',-.65,.24,-1.44,2,.40,.35,.92],
];
const side:Flame[]=[
 ['=b_Spine03',.43,1.47,1.13,2,.33,.54,.97],
 ['UpperArm',.85,1.42,.64,2,.37,.58,.99],
 ['=b_Spine02',.59,1.56,-.24,2,.41,.55,.97],
 ['=b_Spine01',.37,1.29,-.61,2,.27,.36,.89],
 ['Leg01',.63,1.53,-1.27,2,.39,.52,.98],
];
// The hot roots of the three cropped tiles, in normalized tile coordinates.
const plumeRoots=[.85,.75,.73];
const plumeBottom=[.95,.94,.93];
export async function createHragFlames(model:Node,holder:Node,camera:Camera|undefined){
 const atlas=await new Promise<Texture2D>((resolve,reject)=>
  gameResources.load(texturePath,Texture2D,(error,asset)=>error?reject(error):resolve(asset)));
 return model.isValid&&holder.isValid?new HragFlames(model,holder,camera,atlas):undefined;
}

/** One transparent batch holds the bone-bound flames. */
class HragFlames {
 private readonly batch:BossGroundMesh;
 private readonly anchors:Anchor[]=[];
 private readonly inverse=new Mat4();
 private readonly inverseBone=new Mat4();
 private readonly inverseTurn=new Quat();
 private readonly point=new Vec3();
 private readonly right=new Vec3();
 private mirrored=false;

 constructor(model:Node,private readonly holder:Node,private readonly camera:Camera|undefined,
  private readonly atlas:Texture2D){
  atlas.addRef();
  this.batch=new BossGroundMesh(holder,atlas,'HragFlames');
  const joints=new Map<string,Node>();
  const visit=(node:Node)=>{if(node.name.startsWith('b_'))joints.set(node.name,node);for(const child of node.children)visit(child);};
  visit(model);
  const register=([name,x,y,z,tile,width,height,strength]:Flame)=>{
   const bone=joints.get(name);
   if(!bone)return;
   const local=Vec3.transformMat4(new Vec3(),new Vec3(x,y,z),model.worldMatrix);
   Mat4.invert(this.inverseBone,bone.worldMatrix);
   Vec3.transformMat4(local,local,this.inverseBone);
   this.anchors.push({bone,local,tile,width,height,strength});
  };
  for(const plume of body)register(plume);
  for(const [sign,hand] of [[1,'Left'],[-1,'Right']] as const)for(const [name,x,y,z,tile,width,height,strength] of side){
   const bone=name.startsWith('=')?name.slice(1):'b_'+hand+name;
   register([bone,sign*x,y,z,tile,width,height,strength]);
  }
 }

 private vertex(x:number,y:number,z:number,tile:number,u:number,v:number,alpha:number){
  // The atlas has an eight-pixel transparent gutter around each section.
  const atlasU=((tile%2)*512+8.5+u*495)/1024;
  const atlasV=(Math.floor(tile/2)*256+8.5+v*239)/512;
  this.batch.vertex(x,y,z,atlasU,atlasV,1,1,1,alpha);
 }

 private triangle(a:number,b:number,c:number){
  const {indices}=this.batch;
  let at=this.batch.indexCount;
  indices[at++]=a;indices[at++]=b;indices[at++]=c;
  this.batch.indexCount=at;
 }

 private flame(point:Vec3,tile:number,width:number,height:number,alpha:number,clock:number,phase:number){
  const pulse=Math.sin(clock*7.1+phase),w=width*(1+.11*pulse),h=height*(1+.12*Math.sin(clock*8.7+phase));
  const base=this.batch.vertices,sign=this.mirrored?-1:1;
  const sway=.10*w*Math.sin(clock*5.6+phase);
  for(let row=0;row<2;row++)for(let col=0;col<2;col++){
   const span=(col-plumeRoots[tile])*w*sign+sway*(1-row);
   this.vertex(point.x+span*this.right.x,point.y+(plumeBottom[tile]-row)*h,point.z+span*this.right.z,
    tile,col,row,alpha*(.91+.09*pulse));
  }
  this.triangle(base,base+1,base+3);this.triangle(base,base+3,base+2);
 }

 update(alive:boolean,motion:BossActionSample|undefined,time:number,reducedMotion:boolean){
  if(!alive){this.batch.clear();return;}
  const clock=reducedMotion?0:time;
  const contact=motion?.beat==='contact'||motion?.beat==='follow';
  const drive=contact&&!reducedMotion?Math.max(0,motion.effort)*.22:0;
  const right=this.camera?.node.right;
  Quat.invert(this.inverseTurn,this.holder.worldRotation);
  if(right)Vec3.transformQuat(this.right,right,this.inverseTurn);
  else this.right.set(1,0,0);
  this.right.y=0;this.right.normalize();
  if(Math.abs(this.right.z)>.12)this.mirrored=this.right.z<0;
  const backWidth=.69+.31*Math.abs(this.right.z);
  Mat4.invert(this.inverse,this.holder.worldMatrix);
  this.batch.begin();
  for(let i=0;i<this.anchors.length;i++){
   const {bone,local,tile,width,height,strength}=this.anchors[i];
   Vec3.transformMat4(this.point,local,bone.worldMatrix);
   Vec3.transformMat4(this.point,this.point,this.inverse);
   this.flame(this.point,tile,width*(1+drive)*(tile<2?backWidth:1),height*(1+drive),strength,clock,i*1.47);
  }
  this.batch.end();
 }

 destroy(){this.batch.destroy();this.atlas.decRef();}
}
