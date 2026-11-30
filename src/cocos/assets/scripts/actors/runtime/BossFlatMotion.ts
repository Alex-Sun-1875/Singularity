import {MeshRenderer,Vec3,utils} from 'cc';
import type {BossAppearance} from '../../combat/data/EnemyCombat';
import type {BossActionSample} from './BossActionPresentation';

const rows=9,vertices=rows*2;
const clamp=(n:number)=>Math.max(0,Math.min(n,1));

/** Deform the current 2D cutout on a single mesh, with a fixed row at the feet. */
export class BossFlatMotion {
 private readonly geometry={
  positions:new Float32Array(vertices*3),uvs:new Float32Array(vertices*2),
  indices16:new Uint16Array((rows-1)*6),minPos:new Vec3(-1,-1,0),maxPos:new Vec3(1,1,0),
 };
 private mesh:ReturnType<typeof utils.MeshUtils.createDynamicMesh>|undefined;
 private bend=0;
 private compress=0;
 private twist=0;
 private lift=0;
 private footY=Infinity;
 private footX=Infinity;
 constructor(){
  const {indices16}=this.geometry;
  for(let row=0;row<rows-1;row++){
   const a=row*2;
   indices16.set([a,a+2,a+3,a,a+3,a+1],row*6);
  }
 }
 render(renderer:MeshRenderer,appearance:NonNullable<BossAppearance['flatMotion']>,motion:BossActionSample|undefined,
  facing:number,travel:number,footX:number,footY:number,dt:number){
  const cue=motion?.step.bossCue,effort=motion?.effort??0;
  const moving=motion?.beat==='travel';
  const charge=motion?.step.selfMove?.mode==='charge';
  const side=(motion?.step.bossPoseVariant??motion?.stepIndex??0)%2?-1:1;
  const lateral=moving?travel:facing;
  const load=Math.max(0,-effort),drive=Math.max(0,effort);
  const impact=motion?.strike??0;
  const pouncing=!!(charge&&cue==='rush'&&motion?.step.bossBrush==='claws');
  const grounded=pouncing?1-Math.sin(Math.PI*impact):1;
  const targetBend=appearance.reach*(lateral*(effort*(charge?1:.7)+Number(moving)*.38));
  const targetCompress=-appearance.brace*(load*.88+drive*grounded*(cue==='fault'||cue==='vent'||cue==='shockwave'?.82:.42));
  const targetTwist=appearance.twist*effort*side*(moving?.55:1);
  const rate=dt>0?1-Math.exp(-32*dt):1;
  if(this.mesh&&this.footX===footX&&this.footY===footY&&
   Math.abs(targetBend-this.bend)+Math.abs(targetCompress-this.compress)+Math.abs(targetTwist-this.twist)<.00075){
   if(renderer.mesh!==this.mesh)renderer.mesh=this.mesh;
  }else{
   this.bend+=(targetBend-this.bend)*rate;
   this.compress+=(targetCompress-this.compress)*rate;
   this.twist+=(targetTwist-this.twist)*rate;
   this.footX=footX;this.footY=footY;
   const {positions,uvs,indices16}=this.geometry;
   for(let row=0;row<rows;row++){
    // Allocate two rows below the foot anchor and six above it. The feet and
    // the stone base stay at their registered position while the torso bends.
    const y=row<=2?-.5+(footY+.5)*row/2:footY+(.5-footY)*(row-2)/(rows-3);
    const height=clamp((y-footY)/Math.max(.15,.5-footY)),upper=height*height;
    for(let col=0;col<2;col++){
     const x=col-.5,index=row*2+col;
     positions[3*index]=x+this.bend*upper;
     positions[3*index+1]=y+this.compress*height+this.twist*(x-footX)*upper;
     uvs[2*index]=col;uvs[2*index+1]=y+.5;
    }
   }
   if(!this.mesh)this.mesh=utils.MeshUtils.createDynamicMesh(0,this.geometry,undefined,
    {maxSubMeshes:1,maxSubMeshVertices:vertices,maxSubMeshIndices:indices16.length});
   else {this.mesh.updateSubMesh(0,this.geometry);renderer.onGeometryChanged();}
   if(renderer.mesh!==this.mesh)renderer.mesh=this.mesh;
  }
  const targetLift=pouncing?(appearance.lift??0)*Math.sin(Math.PI*impact):0;
  this.lift+=(targetLift-this.lift)*rate;
  if(this.lift<.001)this.lift=0;
  return this.lift;
 }

 destroy(){this.mesh?.destroy();}
}
