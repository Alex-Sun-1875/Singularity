import type {Camera} from 'cc';
import type {AreaDef,Point} from '../../core/Contracts';

/** Keep the room in view near the walls, while leaving the walker visible
 * at every threshold and corner. The camera remains orthographic. */
export function roomCameraFrame(camera:Camera,area:AreaDef,player:Point,aspect:number,requestedHeight:number){
 const height=Math.min(requestedHeight,Math.min(area.width,area.depth)*.33);
 const right=camera.node.right,up=camera.node.up,tiltSquared=up.x*up.x+up.z*up.z;
 const halfWidth=height*aspect;
 const insetX=Math.abs(right.x)*halfWidth+Math.abs(up.x)*height/tiltSquared;
 const insetZ=Math.abs(right.z)*halfWidth+Math.abs(up.z)*height/tiltSquared;
 const limitX=Math.max(0,area.width/2-insetX),limitZ=Math.max(0,area.depth/2-insetZ);
 const dx=Math.max(-limitX,Math.min(limitX,player.x))-player.x;
 const dz=Math.max(-limitZ,Math.min(limitZ,player.z))-player.z;
 const shift=Math.max(1,Math.abs(dx*right.x+dz*right.z)/(halfWidth*.55),Math.abs(dx*up.x+dz*up.z)/(height*.54));
 return {height,focus:{x:player.x+dx/shift,z:player.z+dz/shift}};
}
