import {Color,Material,Mesh,MeshRenderer,Node,gfx,utils} from 'cc';
import type {Point} from '../../core/Contracts';
import type {EnemyState} from '../../core/GameSession';
import {FeedbackView} from '../../shared/ui/FeedbackView';
import {bossArena,type BossArena} from '../common/EnemyCombat';

type Boundary={node:Node;mesh:Mesh;arena:BossArena};

/** A terrain-following outline of the actual leash, cached for each encounter. */
export class BossArenaBoundary {
 private readonly rings=new Map<string,Boundary>();
 private readonly liveArenas=new Set<string>();
 private material?:Material;

 constructor(private readonly parent:Node,private readonly height:(p:Point)=>number){}

 update(enemies:readonly EnemyState[],player:Point){
  this.liveArenas.clear();
  for(const enemy of enemies){
   const arena=enemy.hp>0?bossArena(enemy):undefined;
   if(!arena||this.liveArenas.has(arena.id))continue;
   this.liveArenas.add(arena.id);
   const nearby=Math.hypot(arena.center.x-player.x,arena.center.z-player.z)<=arena.radius+8;
   let ring=this.rings.get(arena.id);
   if(ring&&(ring.arena.radius!==arena.radius||ring.arena.center.x!==arena.center.x||ring.arena.center.z!==arena.center.z)){
    this.remove(arena.id,ring);ring=undefined;
   }
   if(!ring&&nearby){ring=this.create(arena);this.rings.set(arena.id,ring);}
   if(ring&&ring.node.active!==nearby)ring.node.active=nearby;
  }
  for(const [id,ring] of this.rings)if(!this.liveArenas.has(id))this.remove(id,ring);
 }

 private create(arena:BossArena):Boundary {
  const {center,radius}=arena;
  const segments=Math.max(64,Math.ceil(2*Math.PI*radius/.55));
  const edge=FeedbackView.color('text.outline',216),gold=FeedbackView.color('identity.boss',245);
  const offsets=[-.22,-.09,.09,.22],positions:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let i=0;i<=segments;i++){
   const angle=i===segments?0:i*2*Math.PI/segments,sin=Math.sin(angle),cos=Math.cos(angle);
   for(const [j,offset] of offsets.entries()){
    const p={x:center.x+sin*(radius+offset),z:center.z+cos*(radius+offset)};
    positions.push(p.x,this.height(p)+.085,p.z);
    const ink=j===0||j===offsets.length-1?edge:gold;
    colors.push(ink.r/255,ink.g/255,ink.b/255,ink.a/255);
    if(i===0||j===0)continue;
    const a=(i-1)*offsets.length+j-1,b=a+offsets.length;
    indices.push(a,b,a+1,a+1,b,b+1);
   }
  }
  if(!this.material){
   this.material=new Material();
   this.material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_VERTEX_COLOR:true},states:{
    rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false},
    blendState:{targets:[{blend:true,blendSrc:gfx.BlendFactor.SRC_ALPHA,blendDst:gfx.BlendFactor.ONE_MINUS_SRC_ALPHA}]},
   }});
   this.material.setProperty('mainColor',Color.WHITE);
  }
  const node=new Node('BossArenaBoundary');node.layer=this.parent.layer;this.parent.addChild(node);
  const mesh=utils.createMesh({positions,colors,indices},undefined,{calculateBounds:true});
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(this.material,0);
  renderer.priority=-2;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  return {node,mesh,arena:{...arena,center:{...center}}};
 }

 private remove(id:string,ring:Boundary){ring.node.destroy();ring.mesh.destroy();this.rings.delete(id);}
 hide(){for(const {node} of this.rings.values())node.active=false;}
 destroy(){for(const [id,ring] of this.rings)this.remove(id,ring);this.material?.destroy();}
}
