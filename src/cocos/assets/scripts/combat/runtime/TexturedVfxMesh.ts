import {Color,Material,Mesh,MeshRenderer,Node,Texture2D,Vec3,gfx,utils} from 'cc';

/** One dynamic draw for textured quads or strips sharing a blend mode. */
export class TexturedVfxMesh {
 private node?:Node;
 private renderer?:MeshRenderer;
 private material?:Material;
 private mesh?:Mesh;
 private readonly positions:Float32Array;
 private readonly uvs:Float32Array;
 private readonly colors:Float32Array;
 readonly indices:Uint16Array;
 private readonly minPos=new Vec3();
 private readonly maxPos=new Vec3();
 vertices=0;
 indexCount=0;

 constructor(private readonly parent:Node,private readonly texture:Texture2D,private readonly name:string,
  private readonly priority:number,readonly capacity:number,private readonly additive=false){
  this.positions=new Float32Array(capacity*3);
  this.uvs=new Float32Array(capacity*2);
  this.colors=new Float32Array(capacity*4);
  this.indices=new Uint16Array(capacity*6);
 }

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
   const node=new Node(this.name);node.layer=this.parent.layer;this.parent.addChild(node);
   const material=new Material();material.name=this.name;
   material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true,USE_VERTEX_COLOR:true},states:{
    rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false},
    blendState:{targets:[{blend:true,blendSrc:gfx.BlendFactor.SRC_ALPHA,blendDst:this.additive?gfx.BlendFactor.ONE:gfx.BlendFactor.ONE_MINUS_SRC_ALPHA}]},
   }});
   material.setProperty('mainTexture',atlas);
   material.setProperty('mainColor',Color.WHITE);
   const renderer=node.addComponent(MeshRenderer);renderer.setSharedMaterial(material,0);renderer.priority=this.priority;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   this.node=node;this.renderer=renderer;this.material=material;
  }
  const geometry={positions:this.positions.subarray(0,this.vertices*3),uvs:this.uvs.subarray(0,this.vertices*2),colors:this.colors.subarray(0,this.vertices*4),indices16:this.indices.subarray(0,this.indexCount),minPos:this.minPos,maxPos:this.maxPos};
  if(!this.mesh){
   this.mesh=utils.MeshUtils.createDynamicMesh(0,geometry,undefined,{maxSubMeshes:1,maxSubMeshVertices:this.capacity,maxSubMeshIndices:this.indices.length});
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
