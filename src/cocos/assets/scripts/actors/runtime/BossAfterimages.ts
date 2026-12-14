import {Camera,Material,Mesh,MeshRenderer,Node,Vec3,Vec4} from 'cc';
import type {EnemyState} from '../../core/GameSession';
import type {FlatActor} from './FlatActors';

type Echo={node:Node;material:Material;owner:FlatActor;at:number;tint:Vec4};
// PixelFX moves/dash-strike holds the ghost pose on its initial .14s drive.
const LIFE=.145,MAX=3,OPACITY=.37;

/** Snapshots share the current sheet and its exact packed UVs. Never retain a
 * mutable pose mesh or advance the character from the presentation layer. */
export class BossAfterimages {
 private readonly pool:Echo[]=[];
 private readonly paths=new WeakMap<FlatActor,{cast:string;step:number;distance:number}>();
 private cursor=0;
 private readonly offset=new Vec3();

 update(now:number,camera:Camera,enemies:ReadonlyMap<string,EnemyState>,reduced:boolean){
  for(const echo of this.pool){
   if(!echo.node.active)continue;
   const age=(now-echo.at)/LIFE,owner=enemies.get(echo.owner.id);
   if(reduced||age<0||age>=1||!owner||owner.hp<=0||owner.bossReturning||!echo.owner.root.activeInHierarchy){
    echo.node.active=false;
    continue;
   }
   echo.tint.w=OPACITY*(1-age)**1.6;
   echo.material.setProperty('mainColor',echo.tint);
   echo.node.setWorldRotation(camera.node.worldRotation);
  }
 }
 sample(actor:FlatActor,e:EnemyState,quad:Mesh,now:number,dx:number,dz:number){
  const move=actor.bossMotion,c=e.combat,effect=actor.asset.relief?.effect;
  if(!move||!c||!effect||!actor.quadFrame||!actor.root.activeInHierarchy||e.bossReturning||e.hp<=0)return;
  if(move.castId!==c.castId||move.stepIndex!==c.stepIndex)return;
  const charge=move.step.selfMove?.mode==='charge'&&e.phase==='active';
  if(!charge&&!(e.phase==='windup'&&move.beat==='travel'&&move.step.bossWindupMove))return;
  const length=Math.hypot(dx,dz);
  if(length<.001||length>4)return;
  const stride=charge?.81:.52;
  let path=this.paths.get(actor);
  if(!path||path.cast!==move.castId||path.step!==move.stepIndex){
   path={cast:move.castId,step:move.stepIndex,distance:0};this.paths.set(actor,path);
  }
  // Sample the segment just traversed, including the departure pose on a fast frame.
  let d=path.distance;
  for(;d<length;d+=stride){
   let slot=this.pool[this.cursor];
   if(!slot){
    const node=new Node('BossAfterimage');node.layer=actor.sprite.layer;actor.root.parent!.addChild(node);
    const material=new Material();material.initialize({effectAsset:effect});
    material.setProperty('reliefMap',actor.asset.relief!.texture);
    const renderer=node.addComponent(MeshRenderer);renderer.mesh=quad;renderer.setSharedMaterial(material,0);
    renderer.priority=-1;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
    slot={node,material,at:now,owner:actor,tint:new Vec4(1,1,1,OPACITY)};
    this.pool.push(slot);
   }
   this.cursor=(this.cursor+1)%MAX;
   slot.owner=actor;slot.at=now;
   const {node,material,tint}=slot;
   material.setProperty('mainTexture',actor.quadFrame.texture);
   material.setProperty('tilingOffset',actor.material.getProperty('tilingOffset') as Vec4);
   material.setProperty('artBounds',actor.material.getProperty('artBounds') as Vec4);
   // Keep the painted costume visible through the echo. Use the cast's
   // accent only as a bias, not an opaque silhouette.
   if(move.step.element==='fire')tint.set(1.62,.82,.58,OPACITY);
   else tint.set(.85,1.26,1.47,OPACITY);
   material.setProperty('mainColor',tint);
   this.offset.set(dx*d/length,0,dz*d/length).add(actor.sprite.worldPosition);
   node.setWorldPosition(this.offset);
   node.setWorldRotation(actor.sprite.worldRotation);
   node.setWorldScale(actor.sprite.worldScale);
   node.active=true;
  }
  path.distance=d-length;
 }
 destroy(){
  for(const echo of this.pool){echo.node.destroy();echo.material.destroy();}
  this.pool.length=0;
 }
}
