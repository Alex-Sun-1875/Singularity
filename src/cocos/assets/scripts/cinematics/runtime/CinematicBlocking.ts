import type {Point} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';

export interface CinematicPose {dt:number;target?:Point}
export interface CinematicFraming {members:Point[];speaker?:Point}
export interface CinematicForeground {members:readonly Point[];opacity:number}

// Match the fixed isometric shot, in ground metres along screen right and up.
const length=Math.hypot(18,15);
const right={x:18/length,z:-15/length};
const up={x:-15/length,z:-18/length};
const marks=[
 [-2.22,-.7],[2.15,.7],[-3.9,1.45],[3.95,1.65],
 [-1.45,1.95],[1.45,2.45],[-2.2,-.65],[2.2,-.65],
 [0,2.6],[0,-2.1],[-1.35,.15],[1.35,.15],
];

export function cinematicMark(world:SceneBuilder,player:Point,occupied:readonly Point[]):Point|undefined {
 const height=world.height(player);
 for(const [side,depth] of marks){
  const delta={x:right.x*side+up.x*depth,z:right.z*side+up.z*depth};
  const target={x:player.x+delta.x,z:player.z+delta.z};
  const point=world.move(player,delta,.38);
  if(Math.hypot(target.x-point.x,target.z-point.z)>.15||Math.abs(world.height(point)-height)>.6)continue;
  const clear=occupied.every(other=>{
   const dx=other.x-point.x,dz=other.z-point.z;
   return Math.abs(dx*right.x+dz*right.z)>=1.25||Math.abs(dx*up.x+dz*up.z)>=1.85;
  });
  if(clear)return point;
 }
}
