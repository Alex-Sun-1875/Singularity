import {_decorator,Label,Texture2D,UIRenderer} from 'cc';

const {ccclass}=_decorator;
type Batcher=Parameters<UIRenderer['fillBuffers']>[0];
export type Glyphs={texture:Texture2D;vertices:Float32Array};

@ccclass('RetainedEnemyHeadLabel')
export class EnemyHeadLabel extends Label {
 private retainedDraw=false;
 private glyphs?:Glyphs;
 private layoutKey='';

 get retained():boolean {return this.retainedDraw;}
 set retained(value:boolean){
  if(this.retainedDraw===value)return;
  this.retainedDraw=value;
  // Removing only the draw call would leave the native UI allocator's
  // vertex range reserved. Release the chunk after copying the glyphs.
  if(value)this.destroyRenderData();
  else if(this.enabledInHierarchy)this.updateRenderData(true);
 }

 localGlyphs(scale:number):Glyphs|undefined {
  if(this.cacheMode!==Label.CacheMode.CHAR||!this.string)return;
  const offset=this.node.position;
  const key=`${this.fontSize}:${scale}:${offset.x}:${offset.y}:${this.string}`;
  if(this.glyphs&&this.glyphs.texture===this._letterTexture&&key===this.layoutKey&&!this.renderData?.vertDirty){
   if(this.retainedDraw&&this.renderData)this.destroyRenderData();
   return this.glyphs;
  }
  this.updateRenderData(true);
  const data=this.renderData,texture=this._letterTexture;
  if(!data||!texture?.isValid||!texture.getGFXTexture()||data.vertexCount!==this.string.length*4)return;
  const vertices=new Float32Array(data.vertexCount*4);
  for(let i=0,j=0;i<data.vertexCount;i++,j+=4){
   const v=data.data[i];vertices[j]=v.x+offset.x;vertices[j+1]=v.y+offset.y;vertices[j+2]=v.u;vertices[j+3]=v.v;
  }
  this.layoutKey=key;
  if(this.retainedDraw)this.destroyRenderData();
  return this.glyphs={texture,vertices};
 }

 protected _render(render:Batcher):void {if(!this.retained)super._render(render);}
}
