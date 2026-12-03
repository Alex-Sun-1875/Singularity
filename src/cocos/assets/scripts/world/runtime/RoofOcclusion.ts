import {Camera,Material,MeshRenderer,Vec3,Vec4,geometry} from 'cc';

type Roof={
 renderer:MeshRenderer;
 material:Material;
 fade:Vec4;
 active:boolean;
 blocksView:boolean;
};

const rayOptions:geometry.IRayModelOptions={mode:geometry.ERaycastMode.ANY,distance:24,doubleSided:true};
const bodyHeights=[.28,.98,1.69];
const shoulderOffsets=[-.26,.26];

/** Check the rendered roof surface along the same orthographic rays as the walking camera. */
export class RoofOcclusion {
 private readonly roofs:Roof[]=[];
 private readonly ray=new geometry.Ray();
 private readonly previousFeet=new Vec3(Infinity,0,0);
 private readonly previousDirection=new Vec3();

 add(renderer:MeshRenderer,material:Material){
  this.roofs.push({renderer,material,fade:new Vec4(1,0,0,0),active:false,blocksView:false});
 }

 update(feet:Vec3,camera:Camera,dt:number){
  const direction=camera.node.forward,right=camera.node.right;
  const moved=Vec3.squaredDistance(feet,this.previousFeet)>.0001
   ||Vec3.squaredDistance(direction,this.previousDirection)>.000001;
  if(moved){
   this.previousFeet.set(feet);
   this.previousDirection.set(direction);
   Vec3.negate(this.ray.d,direction);
  }
  for(const roof of this.roofs){
   const active=roof.renderer.node.activeInHierarchy;
   if(active&&(moved||!roof.active))roof.blocksView=this.intersects(roof,feet,right);
   roof.active=active;
   const opacity=!active?1:roof.blocksView?Math.max(0,roof.fade.x-dt/.16):Math.min(1,roof.fade.x+dt/.24);
   if(opacity===roof.fade.x)continue;
   roof.fade.x=opacity;
   roof.material.setProperty('roofFade',roof.fade);
  }
 }

 private intersects(roof:Roof,feet:Vec3,right:Vec3):boolean {
  const model=roof.renderer.model;
  if(!model?.enabled)return false;
  for(const height of bodyHeights){
   this.ray.o.set(feet.x,feet.y+height,feet.z);
   if(geometry.intersect.rayModel(this.ray,model,rayOptions)>0)return true;
  }
  for(const offset of shoulderOffsets){
   this.ray.o.set(feet.x+right.x*offset,feet.y+1.24+right.y*offset,feet.z+right.z*offset);
   if(geometry.intersect.rayModel(this.ray,model,rayOptions)>0)return true;
  }
  return false;
 }
}
