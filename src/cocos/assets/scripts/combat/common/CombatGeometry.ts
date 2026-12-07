/** Expand both axes by the target's contact radius, as for other skill areas. */
export function ellipseTouches(side:number,forward:number,width:number,depth:number,radius:number):boolean {
 return width>0&&depth>0&&Math.hypot(side/(width*.5+radius),forward/(depth*.5+radius))<=1;
}
