import {Color,Material,Mesh,MeshRenderer,Node,Texture2D,Vec3,gfx,utils} from 'cc';

export const MAX_VERTICES=1536;
const MAX_INDICES=MAX_VERTICES*6;

/** One retained texture and one dynamic draw batch for overlapping marks from that atlas. */
export class BossGroundMesh {
 private node?:Node;
 private renderer?:MeshRenderer;
 private material?:Material;
 private mesh?:Mesh;
 private readonly positions=new Float32Array(MAX_VERTICES*3);
 private readonly uvs=new Float32Array(MAX_VERTICES*2);
 private readonly colors=new Float32Array(MAX_VERTICES*4);
 readonly indices=new Uint16Array(MAX_INDICES);
 private readonly minPos=new Vec3();
 private readonly maxPos=new Vec3();
 vertices=0;
 indexCount=0;

 constructor(private readonly parent:Node,private readonly texture:Texture2D,private readonly owner:string,private readonly priority=-1){}

 begin(){
  this.vertices=0;
  this.indexCount=0;
  this.minPos.set(Infinity,Infinity,Infinity);
  this.maxPos.set(-Infinity,-Infinity,-Infinity);
 }

 vertex(x:number,y:number,z:number,u:number,v:number,r:number,g:number,b:number,opacity:number){
  const index=this.vertices++,position=index*3,uv=index*2,color=index*4;
  this.positions[position]=x;this.positions[position+1]=y;this.positions[position+2]=z;
  this.uvs[uv]=u;this.uvs[uv+1]=v;
  this.colors[color]=r;this.colors[color+1]=g;this.colors[color+2]=b;this.colors[color+3]=opacity;
  this.minPos.set(Math.min(this.minPos.x,x),Math.min(this.minPos.y,y),Math.min(this.minPos.z,z));
  this.maxPos.set(Math.max(this.maxPos.x,x),Math.max(this.maxPos.y,y),Math.max(this.maxPos.z,z));
 }

 end(){
  const atlas=this.texture;
  if(!this.indexCount||!atlas?.isValid){this.clear();return;}
  if(!this.node){
   const node=new Node('BossGroundEffects:'+this.owner);node.layer=this.parent.layer;this.parent.addChild(node);
   const material=new Material();material.name='BossPaintedMaterials';
   material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true,USE_VERTEX_COLOR:true},states:{
    rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false},
    blendState:{targets:[{blend:true,blendSrc:gfx.BlendFactor.SRC_ALPHA,blendDst:gfx.BlendFactor.ONE_MINUS_SRC_ALPHA}]},
   }});
   material.setProperty('mainTexture',atlas);
   material.setProperty('mainColor',Color.WHITE);
   const renderer=node.addComponent(MeshRenderer);renderer.setSharedMaterial(material,0);renderer.priority=this.priority;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   this.node=node;this.renderer=renderer;this.material=material;
  }
  const geometry={positions:this.positions.subarray(0,this.vertices*3),uvs:this.uvs.subarray(0,this.vertices*2),colors:this.colors.subarray(0,this.vertices*4),indices16:this.indices.subarray(0,this.indexCount),minPos:this.minPos,maxPos:this.maxPos};
  if(!this.mesh){
   this.mesh=utils.MeshUtils.createDynamicMesh(0,geometry,undefined,{maxSubMeshes:1,maxSubMeshVertices:MAX_VERTICES,maxSubMeshIndices:MAX_INDICES});
   this.renderer!.mesh=this.mesh;
  }else{
   this.mesh.updateSubMesh(0,geometry);
   this.renderer!.onGeometryChanged();
  }
  this.node.active=true;
 }

 clear(){if(this.node)this.node.active=false;}
 destroy(){this.node?.destroy();this.mesh?.destroy();this.material?.destroy();}
}
