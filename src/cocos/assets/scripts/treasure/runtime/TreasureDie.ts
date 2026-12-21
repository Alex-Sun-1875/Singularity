import {Camera,Color,Director,EffectAsset,JsonAsset,Material,MeshRenderer,Node,Quat,Rect,RenderTexture,Size,Sprite,SpriteFrame,Texture2D,UITransform,Vec3,Vec4,director,utils} from 'cc';
import {D20Motion} from '../../dice/runtime/D20Motion';
import {gameResources} from '../../shared/assets/GameResources';
import {UiSkin} from '../../shared/ui/UiSkin';

export const TREASURE_ART='ui/treasure-v2/';
type Vector=[number,number,number];
type Rotation=[number,number,number,number];
interface DieMesh {
 positions:number[];normals:number[];uvs:number[];indices:number[];
 vertices:Vector[];poses:Record<number,Rotation>;
 spec:{ROUND:number;CORE:number;CAMERA:number;PROJECTION:number};
}
export interface TreasureDieAssets {shape:DieMesh;carving:Texture2D;effect:EffectAsset}

function load<T extends JsonAsset|Texture2D|EffectAsset>(path:string,type:{new():T}):Promise<T>{
 return new Promise((resolve,reject)=>gameResources.load(TREASURE_ART+path,type,(error,asset)=>error?reject(error):resolve(asset)));
}
export async function loadTreasureDie():Promise<TreasureDieAssets>{
 const [mesh,carving,effect]=await Promise.all([load('die-mesh',JsonAsset),load('die-numerals/texture',Texture2D),load('die-gold',EffectAsset)]);
 return {shape:mesh.json as DieMesh,carving,effect};
}

const TAU=Math.PI*2;
// These finish IDs match the shared die-gold.effect shader. Keep camera slots independent.
export enum DieFinish { Gold=0, Silver=1, Purple=2 }
const DIE_LAYERS=[1<<20,1<<15,1<<14];

/** A throw shares one camera and mesh. Each face has its own square on the render texture. */
export class DieSheet {
 private readonly stage:Node;
 private readonly camera:Camera;
 private readonly texture=new RenderTexture();
 private readonly mesh;
 private readonly cols:number;
 private readonly rows:number;
 private readonly size:number;
 constructor(host:Node,private readonly assets:TreasureDieAssets,count:number,private readonly layer=DIE_LAYERS[0]){
  const {shape}=assets;
  this.cols=Math.ceil(Math.sqrt(count));this.rows=Math.ceil(count/this.cols);
  this.size=count===1?384:count<=4?288:count<=10?192:144;
  this.stage=new Node('TreasureDieStage');host.scene!.addChild(this.stage);this.stage.setPosition(11000,0,11000);
  this.mesh=utils.createMesh({positions:shape.positions,normals:shape.normals,uvs:shape.uvs,indices:shape.indices,minPos:new Vec3(-1,-1,-1),maxPos:new Vec3(1,1,1)});
  const cameraNode=new Node('TreasureDieCamera');this.stage.addChild(cameraNode);cameraNode.setPosition(0,0,5.8);
  this.camera=cameraNode.addComponent(Camera);this.camera.visibility=layer;this.camera.priority=-11;
  this.camera.projection=Camera.ProjectionType.ORTHO;this.camera.orthoHeight=1.5;this.camera.near=.1;this.camera.far=12;
  this.camera.clearFlags=Camera.ClearFlag.SOLID_COLOR;this.camera.clearColor=new Color(0,0,0,0);
  this.texture.reset({width:this.cols*this.size,height:this.rows*this.size});this.camera.targetTexture=this.texture;
 }
 face(index:number){
  const {size,cols,rows}=this,x=index%cols,y=Math.floor(index/cols);
  const die=new Node('TreasureDieMesh');die.layer=this.layer;this.stage.addChild(die);
  const material=new Material();material.initialize({effectAsset:this.assets.effect});material.setProperty('carving',this.assets.carving);
  material.setProperty('cell',new Vec4((2*x+1)/cols-1,1-(2*y+1)/rows,1/cols,1/rows));
  const renderer=die.addComponent(MeshRenderer);renderer.mesh=this.mesh;renderer.setSharedMaterial(material,0);
  const frame=new SpriteFrame();
  frame.reset({texture:this.texture,rect:new Rect(x*size,y*size,size,size),originalSize:new Size(size,size)});frame.packable=false;
  return {material,frame};
 }
 draw(final:boolean){
  this.camera.enabled=true;
  if(final)director.once(Director.EVENT_AFTER_DRAW,()=>{if(this.camera.isValid)this.camera.enabled=false;});
 }
 destroy(){this.camera.targetTexture=null;this.stage.destroy();this.texture.destroy();this.mesh.destroy();}
}

export class TreasureDie {
 private readonly ownSheet?:DieSheet;
 private readonly frame:SpriteFrame;
 private readonly material:Material;
 private readonly sprite:Sprite;
 private readonly shadow:Sprite;
 readonly radius:number;
 /** The lowest point of every settled face, in the coordinates of the die's holder. */
 readonly settledBottom:number;
 private readonly vertices:Vec3[];
 private readonly poses:Record<number,Quat>;
 private readonly pose=new Quat();
 private readonly twist=new Quat();
 private readonly axis:Vec3;
 private readonly transformed=new Vec3();
 private readonly orientation=new Vec4();
 private readonly framing=new Vec4(1,0,0,0);
 constructor(host:Node,private readonly assets:TreasureDieAssets,private readonly width:number,private readonly height:number,private readonly unit:number,private readonly side:number,readonly duration:number,slot=0,private readonly finish=DieFinish.Gold,sheet?:DieSheet){
  const {shape}=assets;
  this.radius=Math.min(73*unit,height*.29,width*.23)*1.035;
  this.settledBottom=-height*.305;
  this.vertices=shape.vertices.map(v=>new Vec3(...v));
  this.poses=Object.fromEntries(Object.entries(shape.poses).map(([score,q])=>[score,new Quat(...q)]));
  this.axis=new Vec3(.82,side*.94,side*.31).normalize();
  if(!sheet)this.ownSheet=new DieSheet(host,assets,1,DIE_LAYERS[slot]);
  const face=sheet?sheet.face(slot):this.ownSheet!.face(0);
  this.material=face.material;this.frame=face.frame;
  this.shadow=UiSkin.sprite(host,TREASURE_ART+'shadow',1,1);this.shadow.node.name='TreasureDieShadow';
  const node=new Node('TreasureD20');node.layer=host.layer;host.addChild(node);node.addComponent(UITransform);
  this.sprite=node.addComponent(Sprite);this.sprite.sizeMode=Sprite.SizeMode.CUSTOM;this.sprite.trim=false;this.sprite.spriteFrame=this.frame;
  const size=2*this.radius/shape.spec.PROJECTION;
  node.getComponent(UITransform)!.setContentSize(size,size);
 }

 draw(score:number,elapsed:number,sweep=0){
  const {width,height,unit,side,pose,radius}=this;
  const {drift,focus,opacity,lift,tumble,turns,perspective}=D20Motion.pose(elapsed,this.duration,side);
  if(tumble===1)pose.set(this.poses[score]);
  else {
   Quat.fromAxisAngle(this.twist,this.axis,turns*TAU);
   Quat.slerp(pose,this.poses[16],this.poses[score],tumble);
   Quat.multiply(pose,this.twist,pose);
  }
  const {ROUND,CORE,CAMERA}=this.assets.shape.spec;
  const x=width*drift,floor=this.settledBottom;
  // Finish the projection change with the last bounce, before the die comes to rest.
  const parallax=perspective/CAMERA;
  let support=0;
  for(const vertex of this.vertices){
   const {y,z}=Vec3.transformQuat(this.transformed,vertex,pose);
   support=Math.max(support,(ROUND-y*CORE)*radius/(1-z*CORE*parallax));
  }
  const y=floor+support+lift*height,shadowRadius=radius*(.86+lift*1.4+.26*focus),shadowFloor=floor-3*unit;
  // Keep the silver die's soft shadow near the contact point as it settles.
  const shadowFocus=this.finish===DieFinish.Silver?focus*.18:focus;
  this.shadow.node.setPosition(x,shadowFloor+(y-shadowFloor)*shadowFocus);
  this.shadow.node.getComponent(UITransform)!.setContentSize(2*shadowRadius,2*shadowRadius*(.23+.77*shadowFocus));
  this.shadow.color=new Color(255,255,255,Math.round(255*opacity*(.49-lift*1.35-.26*focus)));
  this.sprite.node.setPosition(x,y);
  this.sprite.color=new Color(255,255,255,Math.round(255*opacity));
  this.material.setProperty('pose',this.orientation.set(pose.x,pose.y,pose.z,pose.w));
  this.material.setProperty('framing',this.framing.set(focus,parallax,this.finish,sweep));
  this.ownSheet?.draw(elapsed>=this.duration);
 }

 destroy(){
  this.sprite.node.destroy();this.shadow.node.destroy();this.frame.destroy();this.material.destroy();this.ownSheet?.destroy();
 }
}
