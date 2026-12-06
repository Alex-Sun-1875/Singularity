import {_decorator,director,EffectAsset,gfx,Graphics,isValid,Material,Node,renderer,RenderingSubMesh,sys,Texture2D,UIRenderer,Vec3,Vec4} from 'cc';
import {gameResources} from '../../shared/assets/GameResources';
import type {Glyphs} from './EnemyHeadLabel';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';

const {ccclass}=_decorator;
type Batcher=Parameters<UIRenderer['fillBuffers']>[0];
const MAX_HEADS=20;
const STRIDE=12;
const VERTEX_BYTES=STRIDE*Float32Array.BYTES_PER_ELEMENT;
// Regular readouts display at most five digits on either side of the slash.
const READOUT_VERTICES=11*4;
const ATTRIBUTES=[
 new gfx.Attribute('a_position',gfx.Format.RGB32F),new gfx.Attribute('a_texCoord',gfx.Format.RG32F),
 new gfx.Attribute('a_color',gfx.Format.RGBA32F),new gfx.Attribute('a_texCoord1',gfx.Format.RGB32F),
];

type BarShape={vertices:Float32Array;indices:Uint16Array};
type WebGLBufferStorage=gfx.Buffer&{getGpuBuffer?():{glBuffer:WebGLBuffer|null}};
export type EnemyHeadBatchItem={node:Node;point:Vec3;name:Glyphs;readout:Glyphs;fraction:number;lag:number};

/** UI model submitted exactly where its first original bar was drawn. */
@ccclass('RetainedEnemyHeadMesh')
class RetainedEnemyHeadMesh extends UIRenderer {
 private mesh?:RenderingSubMesh;
 private batchModel?:renderer.scene.Model;
 private batchMaterial?:Material;
 private texture?:Texture2D;
 private vertexBuffer?:gfx.Buffer;
 private indexBuffer?:gfx.Buffer;
 private vertices=new Float32Array(0);
 private indices=new Uint16Array(0);
 private vertexCount=0;
 private indexCount=0;
 private readonly names:Glyphs[]=[];
 private readonly readouts:Glyphs[]=[];
 private readonly readoutViews:Float32Array[]=[];
 private readonly changedReadouts:number[]=[];
 private readonly slots=Array.from({length:MAX_HEADS},()=>new Vec4());
 private count=0;
 private readonly loss=F.color('health.loss');
 private readonly fill=F.color('health.enemy');

 write(effect:EffectAsset,shape:BarShape,items:readonly EnemyHeadBatchItem[]):void {
  const first=items[0],texture=first.name.texture;
  if(this.node.parent!==first.node)this.node.setParent(first.node);
  if(!this.node.active)this.node.active=true;
  if(!this.batchMaterial){
   this.batchMaterial=new Material();this.batchMaterial.initialize({effectAsset:effect});this.setSharedMaterial(this.batchMaterial,0);
  }
  if(this.texture!==texture){this.batchMaterial.setProperty('glyphAtlas',texture);this.texture=texture;}
  let rebuild=this.count!==items.length;
  let moved=false;
  const changedReadouts=this.changedReadouts;
  changedReadouts.length=0;
  for(let i=0;i<items.length;i++){
   const item=items[i],slot=this.slots[i];
   const x=item.point.x-first.point.x,y=item.point.y-first.point.y;
   if(slot.x!==x||slot.y!==y||slot.z!==item.fraction||slot.w!==item.lag){slot.set(x,y,item.fraction,item.lag);moved=true;}
   if(this.names[i]!==item.name)rebuild=true;
   if(this.readouts[i]!==item.readout)changedReadouts.push(i);
   this.names[i]=item.name;this.readouts[i]=item.readout;
  }
  this.count=items.length;
  if(moved||rebuild)this.batchMaterial.setProperty('headSlots',this.slots);
  if(rebuild)this.upload(shape,items);
  else if(changedReadouts.length)this.uploadReadouts(items);
 }

 private upload(shape:BarShape,items:readonly EnemyHeadBatchItem[]):void {
  let vertices=0,indices=0;
  for(const item of items){
   const textVertices=item.name.vertices.length/4+READOUT_VERTICES;
   vertices+=shape.vertices.length/8+8+textVertices;
   indices+=shape.indices.length+12+textVertices*1.5;
  }
  if(this.vertices.length<vertices*STRIDE)this.vertices=new Float32Array(2**Math.ceil(Math.log2(vertices*STRIDE)));
  if(this.indices.length<indices)this.indices=new Uint16Array(2**Math.ceil(Math.log2(indices)));
  this.vertexCount=0;this.indexCount=0;
  for(let i=0;i<items.length;i++){
   const base=this.vertexCount;
   for(let v=0;v<shape.vertices.length;v+=8){
    const source=shape.vertices;
    this.vertex(source[v],source[v+1],0,0,source[v+3],source[v+4],source[v+5],source[v+6],i,0,source[v+7]);
   }
   for(const index of shape.indices)this.indices[this.indexCount++]=base+index;
   this.rect(i,1,this.loss.r/255,this.loss.g/255,this.loss.b/255,this.loss.a/255);
   this.rect(i,2,this.fill.r/255,this.fill.g/255,this.fill.b/255,this.fill.a/255);
   this.text(i,items[i].name.vertices.length/4,items[i].name);
   const readoutStart=this.vertexCount*STRIDE;
   this.readoutViews[i]=this.vertices.subarray(readoutStart,readoutStart+READOUT_VERTICES*STRIDE);
   this.text(i,READOUT_VERTICES,items[i].readout,this.readoutViews[i]);
  }
  this.readoutViews.length=items.length;
  const device=director.root!.device;
  if(!this.vertexBuffer||!this.indexBuffer){
   this.vertexBuffer=device.createBuffer(new gfx.BufferInfo(gfx.BufferUsageBit.VERTEX|gfx.BufferUsageBit.TRANSFER_DST,gfx.MemoryUsageBit.DEVICE,this.vertices.byteLength,VERTEX_BYTES));
   this.indexBuffer=device.createBuffer(new gfx.BufferInfo(gfx.BufferUsageBit.INDEX|gfx.BufferUsageBit.TRANSFER_DST,gfx.MemoryUsageBit.DEVICE,this.indices.byteLength,2));
   this.mesh=new RenderingSubMesh([this.vertexBuffer],ATTRIBUTES,gfx.PrimitiveMode.TRIANGLE_LIST,this.indexBuffer);
   this.mesh.subMeshIdx=0;
   this.batchModel=director.root!.createModel(renderer.scene.Model);
   this.batchModel.node=this.batchModel.transform=this.node;
   this.batchModel.initSubModel(0,this.mesh,this.batchMaterial!);
  }else{
   if(this.vertexBuffer.size<this.vertices.byteLength)this.vertexBuffer.resize(this.vertices.byteLength);
   if(this.indexBuffer.size<this.indices.byteLength)this.indexBuffer.resize(this.indices.byteLength);
  }
  this.vertexBuffer.update(this.vertices.buffer,this.vertexCount*VERTEX_BYTES);
  this.indexBuffer.update(this.indices.buffer,this.indexCount*2);
  const ia=this.batchModel!.subModels[0].inputAssembler;
  ia.vertexCount=this.vertexCount;ia.indexCount=this.indexCount;
 }

 private uploadReadouts(items:readonly EnemyHeadBatchItem[]):void {
  for(const slot of this.changedReadouts){
   const view=this.readoutViews[slot];
   this.writeGlyphs(slot,items[slot].readout,view.byteOffset/Float32Array.BYTES_PER_ELEMENT);
   // Unused quads collapse to a point, including when a digit disappears.
   view.fill(0,items[slot].readout.vertices.length*STRIDE/4);
  }

  const buffer=this.vertexBuffer as WebGLBufferStorage;
  const gl=(director.root!.device as gfx.Device&{gl?:WebGL2RenderingContext}).gl;
  const handle=buffer.getGpuBuffer?.()?.glBuffer;
  if(!handle||typeof gl?.COPY_WRITE_BUFFER!=='number'){
   buffer.update(this.vertices.buffer,this.vertexCount*VERTEX_BYTES);
   return;
  }
  // This binding is independent of Cocos' ARRAY_BUFFER and VAO state cache.
  gl.bindBuffer(gl.COPY_WRITE_BUFFER,handle);
  try{
   for(const slot of this.changedReadouts){
    const view=this.readoutViews[slot];
    gl.bufferSubData(gl.COPY_WRITE_BUFFER,view.byteOffset,view);
   }
  }finally{
   gl.bindBuffer(gl.COPY_WRITE_BUFFER,null);
  }
 }

 private vertex(x:number,y:number,u:number,v:number,r:number,g:number,b:number,a:number,slot:number,part:number,dist:number):void {
  const out=this.vertices;let i=this.vertexCount++*STRIDE;
  out[i++]=x;out[i++]=y;out[i++]=0;out[i++]=u;out[i++]=v;
  out[i++]=r;out[i++]=g;out[i++]=b;out[i++]=a;out[i++]=slot;out[i++]=part;out[i]=dist;
 }

 private quad(start:number):void {
  const out=this.indices;
  out[this.indexCount++]=start;out[this.indexCount++]=start+1;out[this.indexCount++]=start+2;
  out[this.indexCount++]=start+1;out[this.indexCount++]=start+3;out[this.indexCount++]=start+2;
 }

 private rect(slot:number,part:number,r:number,g:number,b:number,a:number):void {
  const start=this.vertexCount;
  this.vertex(-31,-2.5,0,0,r,g,b,a,slot,part,0);this.vertex(31,-2.5,0,0,r,g,b,a,slot,part,0);
  this.vertex(-31, 2.5,0,0,r,g,b,a,slot,part,0);this.vertex(31, 2.5,0,0,r,g,b,a,slot,part,0);
  this.quad(start);
 }

 private writeGlyphs(slot:number,glyphs:Glyphs,offset:number):void {
  const source=glyphs.vertices;
  const target=this.vertices;
  for(let i=0;i<source.length;i+=4,offset+=STRIDE){
   target[offset]=source[i];target[offset+1]=source[i+1];target[offset+2]=0;
   target[offset+3]=source[i+2];target[offset+4]=source[i+3];
   target[offset+5]=1;target[offset+6]=1;target[offset+7]=1;target[offset+8]=1;
   target[offset+9]=slot;target[offset+10]=3;target[offset+11]=0;
  }
 }

 private text(slot:number,count:number,glyphs:Glyphs,reserve?:Float32Array):void {
  this.writeGlyphs(slot,glyphs,this.vertexCount*STRIDE);
  reserve?.fill(0,glyphs.vertices.length*STRIDE/4);
  const end=this.vertexCount+count;
  for(;this.vertexCount<end;this.vertexCount+=4)this.quad(this.vertexCount);
 }

 protected _render(render:Batcher):void {if(this.batchModel&&this.indexCount)render.commitModel(this,this.batchModel,this.batchMaterial!);}

 onDestroy():void {
  if(this.batchModel)director.root?.destroyModel(this.batchModel);
  this.mesh?.destroy();
  super.onDestroy();
  this.batchMaterial?.destroy();
 }
}

/** A legacy bar or floating caption closes the current range of ordinary bars. */
export class EnemyHeadBatches {
 private effect?:EffectAsset;
 private shape?:BarShape;
 private readonly draws:RetainedEnemyHeadMesh[]=[];
 private readonly queued:EnemyHeadBatchItem[]=[];
 private used=0;
 private disposed=false;

 get available():boolean {return !!this.effect;}
 get needsShape():boolean {return !!this.effect&&!this.shape;}

 async prepare():Promise<void> {
  if(sys.isNative||director.root?.device.gfxAPI!==gfx.API.WEBGL2)return;
  await new Promise<void>(resolve=>gameResources.load('ui/enemy-head-batch',EffectAsset,(error,asset)=>{
   if(!error&&!this.disposed){asset.addRef();this.effect=asset;}
   resolve();
  }));
 }

 captureShape(graphics:Graphics):void {
  if(!this.needsShape)return;
  const data=graphics.impl?.getRenderDataList()[0];
  if(!data?.vertexStart||!data.indexStart)return;
  this.shape={vertices:data.vData.slice(0,data.vertexStart*8),indices:data.iData.slice(0,data.indexStart)};
 }

 begin():void {this.used=0;}

 add(item:EnemyHeadBatchItem):boolean {
  if(!this.effect||!this.shape||item.readout.vertices.length/4>READOUT_VERTICES)return false;
  if(this.queued.length===MAX_HEADS||this.queued.length&&this.queued[0].name.texture!==item.name.texture)this.flush();
  this.queued.push(item);
  return true;
 }

 flush():void {
  if(!this.queued.length)return;
  let draw=this.draws[this.used];
  if(!draw||!isValid(draw,true)){
   const owner=this.queued[0].node;
   const node=new Node('EnemyHealthBatch');node.layer=owner.layer;owner.addChild(node);
   draw=node.addComponent(RetainedEnemyHeadMesh);this.draws[this.used]=draw;
  }
  draw.write(this.effect!,this.shape!,this.queued);
  this.used++;
  this.queued.length=0;
 }

 end():void {
  this.flush();
  for(let i=this.used;i<this.draws.length;i++)if(isValid(this.draws[i],true))this.draws[i].node.active=false;
 }

 clear():void {this.queued.length=0;this.begin();this.end();}

 destroy():void {
  this.disposed=true;
  for(const draw of this.draws)if(isValid(draw,true))draw.node.destroy();
  this.draws.length=0;
  this.effect?.decRef();this.effect=undefined;
 }
}
