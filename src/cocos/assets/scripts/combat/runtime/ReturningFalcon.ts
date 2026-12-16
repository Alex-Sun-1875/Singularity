import {Camera,Node,Texture2D,Vec3} from 'cc';
import type {ProjectileState} from '../../core/GameSession';
import {gameResources} from '../../shared/assets/GameResources';
import {PURE_SKILLS} from '../../data/combat/PureSkills';
import {FALCON_TURN_SECONDS} from '../common/PureCombat';
import {BossGroundMesh,MAX_VERTICES} from './BossGroundMesh';

const smooth=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t);};
const COLS=18,ROWS=12,STRIDE=COLS+1;
const PAINT_ANGLE=.395; // From the falcon's eye along its wake in silver-dive.png.

/** One continuous painting, including the entire hooked wake. Sampling a grid
 * lets the light run over the paint without deforming the wing silhouette. */
export class ReturningFalcon {
 private texture?:Texture2D;
 private pending?:Promise<void>;
 private mesh?:BossGroundMesh;
 private disposed=false;
 private readonly along=new Vec3();
 private readonly normal=new Vec3();
 constructor(private parent:Node,private camera:Camera){}

 prepare(){
  return this.pending??=new Promise<void>((resolve,reject)=>{
   gameResources.load<Texture2D>('vfx/production/returning-falcon-v1/texture',Texture2D,(error,texture)=>{
    if(this.disposed){resolve();return;}
    if(error){this.pending=undefined;reject(error);return;}
    texture.addRef();this.texture=texture;
    this.mesh=new BossGroundMesh(this.parent,texture,'ReturningFalcon',1);
    resolve();
   });
  });
 }
 begin(){this.mesh?.begin();}

 draw(q:ProjectileState,center:Vec3,reduced:boolean){
  const mesh=this.mesh;
  if(!mesh||mesh.vertices+STRIDE*(ROWS+1)>MAX_VERTICES)return;
  const turning=q.falconTurnLeft!==undefined;
  const turn=turning?1-q.falconTurnLeft!/FALCON_TURN_SECONDS:1;
  const travel=turning?0:Math.hypot(q.x-q.from!.x,q.z-q.from!.z);
  const growth=PURE_SKILLS.BOW_06.ranks[q.rank!-1].upgradeEffects!;
  const fade=smooth(q.remaining/1.8);
  const bank=reduced?0:Math.sin(Math.PI*turn);
  // As the dive levels out, leave the struck enemies visible on both sides.
  const scale=.68+.32*smooth(turn/.83)-.19*smooth(travel/2.4);
  const size=(4.36+.55*growth.returnWidthMetres)*scale;
  // Point the beak down the projected return line. Reflect left/right to
  // keep the crown up, then bank the whole silhouette through the turn.
  const {right,up}=this.camera.node,angle=turning?q.angle:q.angle+Math.PI;
  const dx=Math.sin(angle),dz=Math.cos(angle);
  const x=dx*right.x+dz*right.z,y=dx*up.x+dz*up.z,side=x<0?-1:1;
  const theta=Math.atan2(y,Math.abs(x))-PAINT_ANGLE+.21*bank;
  const cs=Math.cos(theta),sn=Math.sin(theta),a=this.along,b=this.normal;
  Vec3.multiplyScalar(a,right,side*cs);Vec3.scaleAndAdd(a,a,up,sn);
  Vec3.multiplyScalar(b,up,cs);Vec3.scaleAndAdd(b,b,right,-side*sn);

  const idx=mesh.indices;
  const sweep=travel/7.5;
  for(let row=0;row<=ROWS;row++){
   const v=row/ROWS,py=(.79-v)*size*2/3+.24*bank;
   for(let col=0;col<=COLS;col++){
    const u=col/COLS,px=(u-.26)*size;
    // The hook catches the light first, then it resolves into the diving head.
    const progress=.7*u+.3*(1-v);
    const alpha=fade*smooth((turn-.42*(1-progress))/.34);
    const wake=smooth((progress-.48)/.22);
    // The two wind blades are the painted leading and trailing edges of the
    // same stroke. Emphasise them in place as each rank unlocks.
    const edge=v+.78*u-1.14;
    const blade=growth.windBlades===2||growth.windBlades===1&&edge<0;
    const gleam=reduced?0:smooth(1-Math.abs(progress-sweep)/.23);
    const light=1+.15*gleam+wake*(blade ? .22 : .03);
    const i=mesh.vertices;
    mesh.vertex(center.x+px*a.x+py*b.x,center.y+px*a.y+py*b.y,center.z+px*a.z+py*b.z,
      u,v,light,light,light,alpha);
    if(!row||!col)continue;
    idx[mesh.indexCount++]=i-STRIDE-1;idx[mesh.indexCount++]=i-1;idx[mesh.indexCount++]=i-STRIDE;
    idx[mesh.indexCount++]=i-STRIDE;idx[mesh.indexCount++]=i-1;idx[mesh.indexCount++]=i;
   }
  }
 }

 end(){this.mesh?.end();}
 clear(){this.mesh?.clear();}
 destroy(){
  this.disposed=true;this.clear();this.mesh?.destroy();this.texture?.decRef();
 }
}
