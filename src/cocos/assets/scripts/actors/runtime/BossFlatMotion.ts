import {MeshRenderer,Vec3,utils} from 'cc';
import type {BossAppearance} from '../../combat/data/EnemyCombat';
import type {BossActionSample} from './BossActionPresentation';

import {BossFootwork,type BootFrame} from './BossFootwork';

const rows=9;
const clamp=(n:number)=>Math.max(0,Math.min(n,1));

/** Deform the current 2D cutout on a single mesh, with a fixed row at the feet. */
export class BossFlatMotion {
 private readonly geometry;
 private readonly columns:number;
 private readonly feet?:BossFootwork;
 private mesh:ReturnType<typeof utils.MeshUtils.createDynamicMesh>|undefined;
 private bend=0;
 private compress=0;
 private twist=0;
 private footY=Infinity;
 private footX=Infinity;
 private registered?:BootFrame['anchors'];
 constructor(registeredBoots=false){
  this.columns=registeredBoots?5:2;
  if(registeredBoots)this.feet=new BossFootwork();
  const columns=this.columns,vertices=rows*columns;
  this.geometry={positions:new Float32Array(vertices*3),uvs:new Float32Array(vertices*2),
   indices16:new Uint16Array((rows-1)*(columns-1)*6),minPos:new Vec3(-1,-1,0),maxPos:new Vec3(1,1,0)};
  for(let row=0;row<rows-1;row++)for(let col=0;col<columns-1;col++){
   const a=row*columns+col,b=a+columns;
   this.geometry.indices16.set([a,b,b+1,a,b+1,a+1],(row*(columns-1)+col)*6);
  }
 }
 render(renderer:MeshRenderer,appearance:NonNullable<BossAppearance['flatMotion']>,motion:BossActionSample|undefined,
  facing:number,across:number,travel:number,footX:number,footY:number,dt:number,boots?:BootFrame){
  const cue=motion?.step.bossCue,effort=motion?.effort??0;
  const moving=motion?.beat==='travel';
  const charge=motion?.step.selfMove?.mode==='charge';
  const step=motion?.step;
  const side=step?.sweepArc?step.sweepArc==='clockwise'?1:-1:
   step?.bossThrowWeapon?step.bossThrowWeapon==='left'?-1:1:(motion?.stepIndex??0)%2?-1:1;
  const load=Math.max(0,-effort),drive=Math.max(0,effort);
  // Project the strike axis onto the screen. A horizontal cut crosses the
  // chest, a cast transfers weight into the throwing shoulder, a rush drives
  // straight off the loaded legs and sits back into its landing.
  const sweep=cue==='sweep'||!!step?.sweepArc;
  const cast=cue==='volley';
  const landing=charge?Math.max(0,((motion?.strike??0)-.70)/.30):0;
  const forward=effort*(sweep?.44:1)-landing*.62;
  const cross=effort*side*(sweep?.90:cast?.35:0);
  const targetBend=appearance.reach*(facing*forward+across*cross+(moving?travel*.30:0));
  const slam=cue==='fault'||cue==='vent'||cue==='shockwave';
  const targetCompress=appearance.brace*(cast?load*.30-drive*.62:
   -load*.78-drive*(slam?.96:.28)-landing*.66);
  const targetTwist=appearance.twist*effort*side*across*(sweep?1:cast?.77:charge?.12:.38);
  const rate=dt>0?1-Math.exp(-32*dt):1;
  const feet=this.feet;
  const newFootprint=this.registered!==boots?.anchors;
  this.registered=boots?.anchors;
  if(newFootprint&&!boots)feet?.reset();
  const stride=boots&&feet?.update(boots,!!step&&!charge&&motion?.beat!=='travel',dt);
  if(!newFootprint&&!stride&&this.mesh&&this.footX===footX&&this.footY===footY&&
   Math.abs(targetBend-this.bend)+Math.abs(targetCompress-this.compress)+Math.abs(targetTwist-this.twist)<.00075){
   if(renderer.mesh!==this.mesh)renderer.mesh=this.mesh;
  }else{
   this.bend+=(targetBend-this.bend)*rate;
   this.compress+=(targetCompress-this.compress)*rate;
   this.twist+=(targetTwist-this.twist)*rate;
   this.footX=footX;this.footY=footY;
   const {positions,uvs,indices16}=this.geometry,columns=this.columns;
   const left=boots?footX+boots.anchors[0]/boots.width:-.5;
   const right=boots?footX+boots.anchors[2]/boots.width:.5;
   for(let row=0;row<rows;row++){
    // Allocate two rows below the foot anchor and six above it. The feet and
    // the stone base stay at their registered position while the torso bends.
    const y=row<=2?-.5+(footY+.5)*row/2:footY+(.5-footY)*(row-2)/(rows-3);
    const height=clamp((y-footY)/Math.max(.15,.5-footY)),upper=height*height;
    const taper=clamp((height-.075)/.53);
    const legs=1-taper*taper*(3-2*taper);
    for(let col=0;col<columns;col++){
     // Columns on the two registered soles keep the rigid boot silhouettes
     // moving independently. The knee and pelvis absorb the smaller offsets.
     const x=boots&&columns===5?(col===0?-.5:col===1?left:col===2?(left+right)/2:col===3?right:.5):col/(columns-1)-.5;
     const index=row*columns+col;
     positions[3*index]=x+this.bend*upper;
     positions[3*index+1]=y+this.compress*height+this.twist*(x-footX)*upper;
     if(feet&&boots){
      const w=clamp((col-1)/2),shift=feet.offset;
      // A changing stance moves the belt and shoulders over the support.
      // Leaving the torso behind would stretch the raised leg at a profile cut.
      const hipsX=.36*(shift[0]+shift[2]),hipsY=.24*(shift[1]+shift[3]);
      positions[3*index]+=((1-legs)*hipsX+legs*((1-w)*shift[0]+w*shift[2]))/boots.width;
      positions[3*index+1]+=((1-legs)*hipsY+legs*((1-w)*shift[1]+w*shift[3]))/boots.height;
     }
     uvs[2*index]=x+.5;uvs[2*index+1]=y+.5;
    }
   }
   if(!this.mesh)this.mesh=utils.MeshUtils.createDynamicMesh(0,this.geometry,undefined,
    {maxSubMeshes:1,maxSubMeshVertices:positions.length/3,maxSubMeshIndices:indices16.length});
   else {this.mesh.updateSubMesh(0,this.geometry);renderer.onGeometryChanged();}
   if(renderer.mesh!==this.mesh)renderer.mesh=this.mesh;
  }
 }

 /** Sample the same mesh strip as the painted grip or blade tip. Its two
  * neighboring rows are linearly interpolated by the GPU. */
 paintedOffset(x:number,y:number){
  if(this.feet){
   const {uvs,positions}=this.geometry,columns=this.columns;
   const u=x+.5,v=y+.5;
   let col=0,row=0;
   while(col<columns-2&&uvs[(col+1)*2]<u)col++;
   while(row<rows-2&&uvs[(row+1)*columns*2+1]<v)row++;
   const a=row*columns+col,b=a+columns;
   const s=clamp((u-uvs[a*2])/Math.max(.00001,uvs[(a+1)*2]-uvs[a*2]));
   const t=clamp((v-uvs[a*2+1])/Math.max(.00001,uvs[b*2+1]-uvs[a*2+1]));
   const lt=Math.max(0,t-s),rt=Math.min(s,t),rb=Math.max(0,s-t),lb=1-lt-rt-rb;
   return {x:positions[a*3]*lb+positions[b*3]*lt+positions[(b+1)*3]*rt+positions[(a+1)*3]*rb-x,
    y:positions[a*3+1]*lb+positions[b*3+1]*lt+positions[(b+1)*3+1]*rt+positions[(a+1)*3+1]*rb-y};
  }
  const height=clamp((y-this.footY)/Math.max(.15,.5-this.footY));
  const rowsAboveFeet=rows-3;
  const row=Math.min(rowsAboveFeet-1,Math.floor(height*rowsAboveFeet));
  const t=height*rowsAboveFeet-row;
  const lower=row*row/(rowsAboveFeet*rowsAboveFeet);
  const difference=(2*row+1)/(rowsAboveFeet*rowsAboveFeet);
  const upper=lower+difference*t;
  // The diagonal runs from bottom left to top right. Only the top-right
  // vertex contributes the positive side of the twist on the upper row.
  const twist=(x-this.footX)*lower+difference*((-.5-this.footX)*t+Math.min(x+.5,t));
  return {x:this.bend*upper,y:this.compress*height+this.twist*twist};
 }
 destroy(){this.mesh?.destroy();}
}
