import type {AreaDef,Point} from '../../core/Contracts';
import type {Visit} from '../../data/world/VisitCatalog';

type RoomCamera = {node:{right:Point;up:Point}};

/** Pixel insets on the 1536 x 1024 visit paintings. The lantern tower has
 * bevelled corners. Both bell floors are painted all the way to the edge. */
const roomTrim={side:16,top:16,bottom:52};
const towerTrim={side:40,top:104,bottom:52};
const fullFrame={side:0,top:0,bottom:0};

export function visitCameraFrame(area:AreaDef,style:Visit['style'],player:Point,aspect:number,upZ:number,height:number){
 const trim=style==='bell-hall'||style==='bell-crypt'?fullFrame:style==='lamp'?towerTrim:roomTrim;
 const xExtent=area.width*(.5-trim.side/1536);
 const near=area.depth*(trim.top/1024-.5),far=area.depth*(.5-trim.bottom/1024);
 const half=Math.min(height,xExtent/aspect,(far-near)*upZ/2);
 const inset=half/upZ,limitX=Math.max(0,xExtent-half*aspect);
 const x=Math.max(-limitX,Math.min(player.x,limitX));
 const followZ=trim===fullFrame?player.z:player.z*.61-.45;
 const z=Math.max(near+inset,Math.min(followZ,far-inset));
 return {height:half,focus:{x,z}};
}

/** Keep the room and its thresholds in view by adjusting camera focus. */
export function roomCameraFrame(camera:RoomCamera,area:AreaDef,player:Point,aspect:number,height:number,notice?:{mount:Point;approach:Point}){
 const right=camera.node.right,up=camera.node.up,tiltSquared=up.x*up.x+up.z*up.z;
 const halfWidth=height*aspect;
 const insetX=Math.abs(right.x)*halfWidth+Math.abs(up.x)*height/tiltSquared;
 const insetZ=Math.abs(right.z)*halfWidth+Math.abs(up.z)*height/tiltSquared;
 const limitX=Math.max(0,area.width/2-insetX),limitZ=Math.max(0,area.depth/2-insetZ);
 const dx=Math.max(-limitX,Math.min(limitX,player.x))-player.x;
 const dz=Math.max(-limitZ,Math.min(limitZ,player.z))-player.z;
 const shift=Math.max(1,Math.abs(dx*right.x+dz*right.z)/(halfWidth*.55),Math.abs(dx*up.x+dz*up.z)/(height*.54));
 const focus={x:player.x+dx/shift,z:player.z+dz/shift};
 if(notice){
  // Measure from the left in screen heights. Leave space for the tracker,
  // the sign and its action, without pushing the hero under the minimap.
  const left=(q:Point)=>aspect/2+((q.x-focus.x)*right.x+(q.z-focus.z)*right.z)/(2*height);
  const hero=left(player),slide=Math.min(aspect-.41-hero,Math.max(.66-left(notice.mount),.86-hero));
  const distance=Math.hypot(player.x-notice.approach.x,player.z-notice.approach.z);
  const t=Math.max(0,Math.min(1,(4.6-distance)/3));
  const offset=2*height*Math.max(0,slide)*t*t*(3-2*t);
  focus.x-=right.x*offset;focus.z-=right.z*offset;
 }
 return {height,focus};
}
