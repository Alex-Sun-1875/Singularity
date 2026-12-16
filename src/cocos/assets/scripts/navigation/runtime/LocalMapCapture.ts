import {visitFor} from '../../data/world/VisitCatalog';
import {Camera,Color,Director,Layers,Node,RenderTexture,Sprite,Texture2D,SpriteFrame,UITransform,Vec3,director} from 'cc';
import {riverArea} from '../../data/world/ExpeditionAreas';
import type {AreaDef} from '../../core/Contracts';

/** One surveyed frame per visit. The chart and minimap borrow the same frame
 * until the scene changes. The camera and temporary symbols live for one draw. */
export class LocalMapCapture {
 static readonly landmarkLayer=1<<17;
 readonly areaId:string;
 private camera:Camera|null=null;
 private texture:RenderTexture|null=null;
 private image:SpriteFrame|null=null;
 private releaseLandmarks?:()=>void;
 private views=new Set<Sprite>();
 ready=false;
 get frame(){return this.ready?this.image:null;}

 constructor(area:AreaDef,terrainLayer:number,drawLandmarks?:()=>void|(()=>void),chart?:Texture2D){
  this.areaId=area.id;
  if(chart){
   // A painted room already owns its floor texture. Borrow it for the viewer.
   const frame=this.image=new SpriteFrame();frame.texture=chart;frame.packable=false;this.ready=true;return;
  }
  const scene=director.getScene();if(!scene)return;
  try{
   const texture=this.texture=new RenderTexture(),scale=Math.min(768/area.width,768/area.depth);
   texture.reset({width:Math.max(1,Math.round(area.width*scale)),height:Math.max(1,Math.round(area.depth*scale))});
   // The standalone survey uses -Z at the top. Campaign pin positions use +Z.
   const north=riverArea(area.id)||visitFor(area.id)?-1:1;
   const frame=this.image=new SpriteFrame();frame.texture=texture;frame.packable=false;frame.flipUVX=north===1;
   const node=new Node('LocalMapCaptureCamera');scene.addChild(node);node.setPosition(0,180,0);node.lookAt(Vec3.ZERO,new Vec3(0,0,north));
   const camera=this.camera=node.addComponent(Camera);camera.projection=Camera.ProjectionType.ORTHO;camera.orthoHeight=area.depth/2;
   camera.near=.1;camera.far=250;camera.visibility=terrainLayer|LocalMapCapture.landmarkLayer;camera.clearColor=new Color(7,9,9,255);
   camera.clearFlags=Camera.ClearFlag.SOLID_COLOR;camera.priority=-10;camera.targetTexture=texture;
   this.releaseLandmarks=drawLandmarks?.()||undefined;
   director.once(Director.EVENT_AFTER_DRAW,this.finish,this);
  }catch(error){this.destroy();console.warn('[Map] Terrain capture unavailable',String(error));}
 }
 private stopCamera(){
  if(this.camera){this.camera.enabled=false;this.camera.targetTexture=null;this.camera.node.destroy();this.camera=null;}
  this.releaseLandmarks?.();this.releaseLandmarks=undefined;
 }
 private finish(){
  this.stopCamera();this.ready=true;
  for(const sprite of this.views)if(sprite.isValid)sprite.spriteFrame=this.image;
 }
 attach(parent:Node,width:number,height:number,x=0,y=0):Sprite{
  const node=new Node('SurveyedTerrain');node.layer=Layers.Enum.UI_2D;parent.addChild(node);node.setPosition(x,y);
  node.addComponent(UITransform).setContentSize(width,height);
  const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;
  this.views.add(sprite);node.once(Node.EventType.NODE_DESTROYED,()=>this.views.delete(sprite));
  if(this.ready)sprite.spriteFrame=this.image;
  return sprite;
 }
 destroy(){
  director.off(Director.EVENT_AFTER_DRAW,this.finish,this);this.stopCamera();
  for(const sprite of this.views)if(sprite.isValid)sprite.spriteFrame=null;
  this.views.clear();
  this.ready=false;this.image?.destroy();this.texture?.destroy();this.image=null;this.texture=null;
 }
}
