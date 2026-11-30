import {Camera,Color,Director,EffectAsset,JsonAsset,Material,MeshRenderer,Node,Quat,RenderTexture,Sprite,SpriteFrame,Texture2D,UITransform,Vec3,Vec4,director,utils} from 'cc';
import {gameResources} from '../../shared/assets/GameResources';
import {UiSkin} from '../../shared/ui/UiSkin';

export const TREASURE_ART='ui/treasure-v2/';
type Vector=[number,number,number];
type Rotation=[number,number,number,number];
interface DieMesh {
 positions:number[];normals:number[];uvs:number[];indices:number[];
 vertices:Vector[];poses:Record<number,Rotation>;
 spec:{ROUND:number;CORE:number;CAMERA:number;PROJECTION:number;DURATION:number};
}
export interface TreasureDieAssets {shape:DieMesh;carving:Texture2D;effect:EffectAsset}

function load<T extends JsonAsset|Texture2D|EffectAsset>(path:string,type:{new():T}):Promise<T>{
 return new Promise((resolve,reject)=>gameResources.load(TREASURE_ART+path,type,(error,asset)=>error?reject(error):resolve(asset)));
}
export async function loadTreasureDie():Promise<TreasureDieAssets>{
 const [mesh,carving,effect]=await Promise.all([load('die-mesh',JsonAsset),load('die-numerals/texture',Texture2D),load('die-gold',EffectAsset)]);
 return {shape:mesh.json as DieMesh,carving,effect};
}

const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(t:number)=>t*t*(3-2*t);
const TAU=Math.PI*2;
function pacedTravel(t:number,peak:number){
 if(t<peak)return t-peak*Math.sin(Math.PI*t/peak)/Math.PI;
 const rest=1-peak;
 return t+rest*Math.sin(Math.PI*(t-peak)/rest)/Math.PI;
}

/** The review model and its engraved texture render into one native UI sprite. */
export class TreasureDie {
 private readonly stage:Node;
 private readonly camera:Camera;
 private readonly texture:RenderTexture;
 private readonly frame:SpriteFrame;
 private readonly material:Material;
 private readonly mesh;
 private readonly sprite:Sprite;
 private readonly shadow:Sprite;
 private readonly vertices:Vec3[];
 private readonly poses:Record<number,Quat>;
 private readonly pose=new Quat();
 private readonly twist=new Quat();
 private readonly tip=new Quat();
 private readonly axis:Vec3;
 private readonly vertical=new Vec3(0,0,1);
 private readonly transformed=new Vec3();
 private readonly orientation=new Vec4();
 private readonly framing=new Vec4(1,0,0,0);
 get duration(){return this.assets.shape.spec.DURATION;}

 constructor(host:Node,private readonly assets:TreasureDieAssets,private readonly width:number,private readonly height:number,private readonly unit:number,private readonly side:number){
  const {shape,carving,effect}=assets;
  this.vertices=shape.vertices.map(v=>new Vec3(...v));
  this.poses=Object.fromEntries(Object.entries(shape.poses).map(([score,q])=>[score,new Quat(...q)]));
  this.axis=new Vec3(.82,side*.94,side*.31).normalize();
  const layer=1<<20;
  this.stage=new Node('TreasureDieStage');host.scene!.addChild(this.stage);this.stage.setPosition(11000,0,11000);
  const die=new Node('TreasureDieMesh');die.layer=layer;this.stage.addChild(die);
  this.mesh=utils.createMesh({positions:shape.positions,normals:shape.normals,uvs:shape.uvs,indices:shape.indices,minPos:new Vec3(-1,-1,-1),maxPos:new Vec3(1,1,1)});
  this.material=new Material();this.material.initialize({effectAsset:effect});this.material.setProperty('carving',carving);
  const renderer=die.addComponent(MeshRenderer);renderer.mesh=this.mesh;renderer.setSharedMaterial(this.material,0);
  const cameraNode=new Node('TreasureDieCamera');this.stage.addChild(cameraNode);cameraNode.setPosition(0,0,5.8);
  this.camera=cameraNode.addComponent(Camera);this.camera.visibility=layer;this.camera.priority=-11;
  this.camera.projection=Camera.ProjectionType.ORTHO;this.camera.orthoHeight=1.5;this.camera.near=.1;this.camera.far=12;
  this.camera.clearFlags=Camera.ClearFlag.SOLID_COLOR;this.camera.clearColor=new Color(0,0,0,0);
  this.texture=new RenderTexture();this.texture.reset({width:384,height:384});this.camera.targetTexture=this.texture;
  this.frame=new SpriteFrame();this.frame.texture=this.texture;this.frame.packable=false;
  this.shadow=UiSkin.sprite(host,TREASURE_ART+'shadow',1,1);this.shadow.node.name='TreasureDieShadow';
  const node=new Node('TreasureD20');node.layer=host.layer;host.addChild(node);node.addComponent(UITransform);
  this.sprite=node.addComponent(Sprite);this.sprite.sizeMode=Sprite.SizeMode.CUSTOM;this.sprite.trim=false;this.sprite.spriteFrame=this.frame;
 }

 draw(score:number,elapsed:number){
  const t=clamp(elapsed/this.duration),{width,height,unit,side,pose}=this;
  let drift=0,lift=0,focus=1,opacity=1;
  if(t===1)pose.set(this.poses[score]);
  else {
   const slide=pacedTravel(clamp(t/.55),.40),centerward=smooth(clamp((t-.55)/.45));
   drift=side*(-.213+.262*slide-.049*centerward);
   if(t<.43){const flight=t/.43;lift=(.033+.408*flight)*(1-flight);}
   else if(t<.62)lift=.045*Math.sin(Math.PI*(t-.43)/.19);
   else if(t<.75)lift=.014*Math.sin(Math.PI*(t-.62)/.13);
   const settle=clamp((t-.62)/.38);
   const wobble=.13*Math.sin(settle*TAU)*(1-settle)**2;
   Quat.fromAxisAngle(this.twist,this.axis,pacedTravel(clamp(t/.91),.30)*2*TAU);
   Quat.fromAxisAngle(this.tip,this.vertical,side*wobble);
   Quat.slerp(pose,this.poses[16],this.poses[score],smooth(t));
   Quat.multiply(pose,this.twist,pose);Quat.multiply(pose,this.tip,pose);
   focus=smooth(settle);opacity=smooth(clamp(t/.063));
  }
  const {ROUND,CORE,CAMERA,PROJECTION}=this.assets.shape.spec;
  const radius=Math.min(73*unit,height*.29,width*.23)*(1+.035*focus),x=width*drift,floor=-height*.305;
  const parallax=(1-focus)/CAMERA;
  let support=0;
  for(const vertex of this.vertices){
   const {y,z}=Vec3.transformQuat(this.transformed,vertex,pose);
   support=Math.max(support,(ROUND-y*CORE)*radius/(1-z*CORE*parallax));
  }
  const y=floor+support+lift*height,shadowRadius=radius*(.86+lift*1.4+.26*focus),shadowFloor=floor-3*unit;
  this.shadow.node.setPosition(x,shadowFloor+(y-shadowFloor)*focus);
  this.shadow.node.getComponent(UITransform)!.setContentSize(2*shadowRadius,2*shadowRadius*(.23+.77*focus));
  this.shadow.color=new Color(255,255,255,Math.round(255*opacity*(.49-lift*1.35-.26*focus)));
  this.sprite.node.setPosition(x,y);
  this.sprite.node.getComponent(UITransform)!.setContentSize(2*radius/PROJECTION,2*radius/PROJECTION);
  this.sprite.color=new Color(255,255,255,Math.round(255*opacity));
  this.material.setProperty('pose',this.orientation.set(pose.x,pose.y,pose.z,pose.w));
  this.framing.x=focus;this.material.setProperty('framing',this.framing);
  this.camera.enabled=true;
  if(t===1)director.once(Director.EVENT_AFTER_DRAW,()=>{if(this.camera.isValid)this.camera.enabled=false;});
 }

 destroy(){
  this.camera.targetTexture=null;this.stage.destroy();
  this.sprite.node.destroy();this.shadow.node.destroy();this.frame.destroy();this.texture.destroy();this.material.destroy();this.mesh.destroy();
 }
}
