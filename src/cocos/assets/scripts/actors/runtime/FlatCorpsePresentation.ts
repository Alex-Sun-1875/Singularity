import {Material,Mesh,MeshRenderer,Node,Quat,Vec3,Vec4,gfx,utils} from 'cc';
import type {Camera,Texture2D} from 'cc';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';

export type CorpseFrameBounds={left:number;right:number;bottom:number;top:number};
export type FallenPose={image:string;width:number;duration:number;impact:number;roll:number;tuck:number};
type PaintedBody={holder:Node;surface:Node;material:Material;tint:Vec4;model:Node;bounds:CorpseFrameBounds};
type Contact={node:Node;material:Material;tint:Vec4;settled?:{
 bounds:CorpseFrameBounds;position:Vec3;rotation:Quat;angle:number;size:number;
}};
export type StandingContact={node:Node;anchor:Vec3};
const GROUND_CLEARANCE=.045;

/** Reuse the cutout's silhouette while placing its support and shadow on the walk surface. */
export class FlatCorpsePresentation {
 private readonly contacts=new Map<Node,Contact>();
 private mesh?:Mesh;
 private standingMaterial?:Material;
 private readonly bodies=new Map<Node,PaintedBody>();
 private readonly pose=new Quat();
 private readonly across=new Vec3();
 private readonly along=new Vec3();
 private readonly normal=new Vec3();
 private readonly point=new Vec3();

 constructor(private readonly world:SceneBuilder,private readonly camera:Camera){}

 stand(root:Node,contact?:StandingContact):StandingContact{
  const at=root.worldPosition;
  if(contact&&Vec3.strictEquals(contact.anchor,at))return contact;
  if(!contact){
   this.standingMaterial??=this.contactMaterial(new Vec4(.075,.062,.052,.72));
   contact={node:this.contactNode(root,'NpcContactShadow',this.standingMaterial),anchor:at.clone()};
  }else contact.anchor.set(at);
  this.placeContact(contact.node,at,at.x,at.z,1,0,.35,.27,.026);
  return contact;
 }

 hide(root:Node){
  const body=this.bodies.get(root);
  if(body){body.holder.active=false;body.model.active=true;}
  const contact=this.contacts.get(root);
  if(contact?.node.active){contact.node.active=false;contact.settled=undefined;}
 }

 /** Keep the actual final combat pose until weight leaves the feet, then overlap
  * it with the painted weight-bearing flank. Both poses use the same world anchor. */
 showPainted(root:Node,model:Node,quad:Mesh,texture:Texture2D,style:FallenPose,size:number,angle:number,
  progress:number,alpha:number,tone:readonly [number,number,number]){
  let body=this.bodies.get(root);
  if(!body){
   const holder=new Node('FallenBody'),surface=new Node('RestingPose');
   holder.layer=surface.layer=root.layer;root.addChild(holder);holder.addChild(surface);
   const material=new Material();
   material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true},states:{
    rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false},
   }});
   material.setProperty('mainTexture',texture);
   // Cocos sprite-frame UVs reverse V relative to the native primitive quad.
   material.setProperty('tilingOffset',new Vec4(1,-1,0,1));
   const renderer=surface.addComponent(MeshRenderer);
   renderer.mesh=quad;renderer.setSharedMaterial(material,0);renderer.priority=1;
   renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   const height=style.width*texture.height/texture.width;
   body={holder,surface,material,tint:new Vec4(-1,-1,-1,-1),model,
    bounds:{left:-style.width*.5,right:style.width*.5,bottom:0,top:height}};
   this.bodies.set(root,body);
  }
  const camera=this.camera.node,rotation=camera.worldRotation;
  const side=(Math.sin(angle)*camera.right.x+Math.cos(angle)*camera.right.z)>=0?1:-1;
  const t=Math.min(1,progress/style.impact),drop=t*t;
  const mix=Math.max(0,Math.min(1,(progress-style.impact+.16)/.20));
  const blend=mix*mix*(3-2*mix);
  model.active=blend<1;
  if(model.active){
   Quat.rotateZ(this.pose,rotation,-side*style.roll*drop);
   Quat.rotateX(this.pose,this.pose,-.32*drop);
   model.setWorldRotation(this.pose);
   model.setScale(size*(1+.07*drop),size*(1-style.tuck*drop),1);
   // Preserve some overlap between the two silhouettes as the shoulder lands.
   const offset=-side*style.width*size*.18*drop;
   model.setPosition(camera.right.x*offset,0,camera.right.z*offset);
  }
  const {holder,surface,material,tint,bounds}=body;
  holder.active=blend>0;
  if(!Quat.equals(holder.worldRotation,rotation))holder.setWorldRotation(rotation);
  const settle=Math.max(0,(progress-style.impact)/(1-style.impact));
  const pulse=Math.sin(Math.PI*settle)*(1-settle);
  const sy=size*(1-.10*pulse);
  if(holder.scale.x!==size||holder.scale.y!==sy)holder.setScale(size,sy,1);
  const width=bounds.right-bounds.left,height=bounds.top;
  // The authored head points left. Reflect in the screen plane for opposite falls.
  if(surface.scale.x!==-side*width)surface.setScale(-side*width,height,1);
  const y=height*.5;
  if(surface.position.y!==y)surface.setPosition(0,y,.035);
  const opacity=alpha*blend;
  if(tint.x!==tone[0]||tint.y!==tone[1]||tint.z!==tone[2]||tint.w!==opacity){
   tint.set(tone[0],tone[1],tone[2],opacity);material.setProperty('mainColor',tint);
  }
  this.show(root,holder,bounds,.035,angle,progress,alpha,true,true);
  return alpha*(1-blend);
 }

 show(root:Node,model:Node,bounds:CorpseFrameBounds,depth:number,angle:number,fall:number,alpha:number,authored:boolean,lowBody:boolean){
  const camera=this.camera.node,rotation=camera.worldRotation,at=root.worldPosition;
  const contact=this.contacts.get(root)??this.create(root),node=contact.node;
  const fallen=fall*fall*(3-2*fall),opacity=alpha*(.45+.55*fallen);
  if(contact.tint.w!==opacity){contact.tint.w=opacity;contact.material.setProperty('mainColor',contact.tint);}
  if(!node.active)node.active=true;
  const settled=contact.settled;
  if(fall===1){
   if(settled?.bounds===bounds&&settled.angle===angle&&settled.size===model.scale.x&&
    Vec3.strictEquals(settled.position,at)&&Quat.equals(settled.rotation,rotation))return;
   contact.settled={bounds,position:at.clone(),rotation:rotation.clone(),angle,size:model.scale.x};
  }else contact.settled=undefined;

  const {right,forward}=camera;
  const side=-(Math.sign(Math.sin(angle)*right.x+Math.cos(angle)*right.z)||1);
  const {left,right:edge,bottom,top}=bounds,center=(left+edge)/2;
  const width=(edge-left)*model.scale.x,height=(top-bottom)*model.scale.y;
  const {x,y,z}=at;
  let lift=0;
  if(!authored){
   if(lowBody){
    Quat.rotateX(this.pose,rotation,-.54);
    Quat.rotateZ(this.pose,this.pose,side*.28);
   }else{
    // The long axis follows a diagonal into the scene. A shallow pitch keeps the
    // upper body raised above the legs and prevents an edge-on final silhouette.
    this.along.set(side*right.x*.91+forward.x*.55,.2,side*right.z*.91+forward.z*.55).normalize();
    Vec3.cross(this.across,this.along,Vec3.UP).normalize();
    Vec3.cross(this.normal,this.across,this.along);
    Quat.fromAxes(this.pose,this.across,this.along,this.normal);
   }
   Quat.slerp(this.pose,rotation,this.pose,fallen);
   if(!Quat.equals(model.worldRotation,this.pose))model.setWorldRotation(this.pose);
   // Sample the lower edge and the length of the body on sloping ground.
   const support=(u:number,v:number)=>{
    const p=Vec3.transformQuat(this.point.set(u*model.scale.x,v*model.scale.y,depth),this.point,this.pose);
    return this.world.height({x:x+p.x,z:z+p.z})-y-p.y;
   };
   lift=Math.max(0,support(left,bottom),support(edge,bottom),support(center,top))+GROUND_CLEARANCE;
   lift*=fallen;
  }
  if(model.position.y!==lift)model.setPosition(0,lift,0);

  const p=Vec3.transformQuat(this.point.set(center*model.scale.x,(bottom+(top-bottom)*(authored?.29:.36))*model.scale.y,depth),
   this.point,authored?rotation:this.pose);
  // Project the belly contact onto the walk plane along the view ray. Dropping
  // it vertically would draw the shadow in front of the paws at this camera pitch.
  const toFloor=authored?p.y/Math.max(.24,-forward.y):0;
  const sx=x+p.x+forward.x*toFloor,sz=z+p.z+forward.z*toFloor;
  const length=Math.max(.32,authored||lowBody?width*.52*(.64+.36*fallen):(width+(height-width)*fallen)*.56);
  const breadth=Math.max(.22,authored||lowBody?height*.38:(height*.20+(width-height*.20)*fallen*.53));
  const turn=authored||lowBody?0:side*fallen*.55;
  this.along.set(right.x+turn*forward.x,0,right.z+turn*forward.z).normalize();
  const {x:axisX,z:axisZ}=this.along;
  this.placeContact(node,at,sx,sz,axisX,axisZ,length,breadth,GROUND_CLEARANCE);
 }

 private placeContact(node:Node,at:Vec3,sx:number,sz:number,axisX:number,axisZ:number,length:number,breadth:number,clearance:number){
  const floor=this.world.height({x:sx,z:sz});
  const riseX=this.world.height({x:sx+axisX*length,z:sz+axisZ*length})-this.world.height({x:sx-axisX*length,z:sz-axisZ*length});
  const riseZ=this.world.height({x:sx-axisZ*breadth,z:sz+axisX*breadth})-this.world.height({x:sx+axisZ*breadth,z:sz-axisX*breadth});
  this.across.set(axisX,riseX/(2*length),axisZ).normalize();
  this.along.set(-axisZ,riseZ/(2*breadth),axisX).normalize();
  Vec3.cross(this.normal,this.along,this.across).normalize();
  Vec3.cross(this.along,this.across,this.normal);
  Quat.fromAxes(this.pose,this.across,this.normal,this.along);
  if(!Quat.equals(node.worldRotation,this.pose))node.setWorldRotation(this.pose);
  const x=sx-at.x,y=floor-at.y+clearance,z=sz-at.z;
  if(node.position.x!==x||node.position.y!==y||node.position.z!==z)node.setPosition(x,y,z);
  if(node.scale.x!==length||node.scale.z!==breadth)node.setScale(length,1,breadth);
 }

 private contactNode(root:Node,name:string,material:Material):Node{
  if(!this.mesh){
   const positions=[0,0,0],colors=[1,1,1,.57],indices:number[]=[];
   const segments=16,rings=[[.44,.43],[.74,.12],[1,0]];
   for(const [ring,[radius,opacity]] of rings.entries())for(let i=0;i<segments;i++){
    const angle=i*2*Math.PI/segments;
    positions.push(radius*Math.cos(angle),0,radius*Math.sin(angle));colors.push(1,1,1,opacity);
    const a=1+ring*segments+i,b=1+ring*segments+(i+1)%segments;
    if(ring===0)indices.push(0,b,a);
    else indices.push(a-segments,b-segments,a,b-segments,b,a);
   }
   this.mesh=utils.createMesh({positions,colors,indices},undefined,{calculateBounds:true});
  }
  const node=new Node(name);node.layer=root.layer;root.addChild(node);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=this.mesh;renderer.setSharedMaterial(material,0);
  renderer.priority=-2;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  return node;
 }

 private contactMaterial(tint:Vec4):Material{
  const material=new Material();
  material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_VERTEX_COLOR:true},states:{
   rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false},
  }});
  material.setProperty('mainColor',tint);
  return material;
 }

 private create(root:Node):Contact{
  const tint=new Vec4(.075,.062,.052,1),material=this.contactMaterial(tint);
  const node=this.contactNode(root,'CorpseContactShadow',material);
  const contact={node,material,tint};this.contacts.set(root,contact);return contact;
 }

 destroy(){for(const body of this.bodies.values())body.material.destroy();this.bodies.clear();for(const contact of this.contacts.values())contact.material.destroy();this.contacts.clear();this.standingMaterial?.destroy();this.mesh?.destroy();}
}
