import type {Point} from '../../core/Contracts';
import {dungeonElevation,type DungeonPlan} from '../../data/world/PalaceDungeons';
import type {P} from './HouseGeometry';

type Bounds={left:number;right:number;low:number;high:number};

type Pigment=(x:number,z:number)=>[number,number,number];
type Inlay=(a:P,b:P,c:P,d:P,silver:boolean)=>void;
const pt=(x:number,z:number):Point=>({x,z});
const bounds=(poly:Point[]):Bounds=>({left:Math.min(...poly.map(p=>p.x)),right:Math.max(...poly.map(p=>p.x)),
 low:Math.min(...poly.map(p=>p.z)),high:Math.max(...poly.map(p=>p.z))});
const overlap=(a:Bounds,b:Bounds)=>a.left<b.right&&a.right>b.left&&a.low<b.high&&a.high>b.low;
const rect=(x:number,z:number,w:number,h:number)=>[pt(x,z),pt(x+w,z),pt(x+w,z+h),pt(x,z+h)];

const area=(ring:Point[])=>ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p.x*q.z-q.x*p.z;},0)/2;
const random=(x:number,z:number)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};

// All surveyed floor strips and all stone faces are convex. Intersect them in
// metres so a slab crosses survey seams intact and stops at the actual rock.
function clip(poly:Point[],nx:number,nz:number,offset:number){
 const result:Point[]=[];
 if(!poly.length)return result;
 let previous=poly[poly.length-1],prevSide=previous.x*nx+previous.z*nz-offset;
 for(const p of poly){
  const side=p.x*nx+p.z*nz-offset;
  if(side*prevSide<0){
   const t=prevSide/(prevSide-side);
   result.push(pt(previous.x+(p.x-previous.x)*t,previous.z+(p.z-previous.z)*t));
  }
  if(side>=0)result.push(p);
  previous=p;prevSide=side;
 }
 return result;
}

export function dungeonPavement(plan:DungeonPlan,light:Pigment,inlay:Inlay){
 const data={positions:[] as number[],uvs:[] as number[],colors:[] as number[],indices:[] as number[]};
 const regions=plan.floorPolygons.map(poly=>({box:bounds(poly),planes:poly.map((p,i)=>{
  const q=poly[(i+1)%poly.length],nx=p.z-q.z,nz=q.x-p.x;
  return [nx,nz,p.x*nx+p.z*nz] as const;
 })}));
 const visit=(poly:Point[],draw:(part:Point[])=>void)=>{
  const ext=bounds(poly);
  for(const region of regions){
   if(!overlap(ext,region.box))continue;
   let part=poly;
   for(const plane of region.planes){part=clip(part,...plane);if(part.length<3)break;}
   if(part.length>=3&&Math.abs(area(part))>.000005)draw(part);
  }
 };
 const vertex=(p:Point,y:number,u:number,v:number,grade:number)=>{
  const rgb=light(p.x,p.z);
  data.positions.push(p.x,y+dungeonElevation(plan,p.z),p.z);data.uvs.push(u,v);data.colors.push(rgb[0],rgb[1],rgb[2],grade);
 };
 const fan=(start:number,count:number)=>{
  for(let i=1;i<count-1;i++)data.indices.push(start,start+i+1,start+i);
 };
 // This mesh only samples lighting. Position in world metres drives the one
 // continuous rock material on both sides of every triangle and survey seam.
 const box=bounds(plan.contours[0]),pitch=1.6;
 for(let row=Math.floor(box.low/pitch);row*pitch<box.high;row++)for(let col=Math.floor(box.left/pitch);col*pitch<box.right;col++){
  visit(rect(col*pitch,row*pitch,pitch,pitch),part=>{
   const first=data.positions.length/3;
   for(const p of part)vertex(p,0,p.x,p.z,0);
   fan(first,part.length);
  });
 }

 const seed=plan.kind==='armory'?23:plan.kind==='mirror'?71:113;
 const completed:{mid:Point;nx:number;nz:number;width:number;depth:number}[]=[];
 // A short sill or apron is all that remains of the dressed floor. Its outer
 // edges fray into individual stones no longer than a walking step or two.
 const apron=(mid:Point,width:number,depth:number,nx=0,nz=1)=>{
  const patchSeed=seed+19*completed.length;
  const world=(u:number,v:number)=>pt(mid.x+u*nz+v*nx,mid.z-u*nx+v*nz);
  let row=0;
  for(let z=-depth/2;z<depth/2;row++){
   const height=.38+.26*random(row,patchSeed);
   let col=0;
   for(let x=-width/2-random(patchSeed,row)*.71;x<width/2;col++){
    const length=.50+.49*random(patchSeed+row,col),u=x+length/2,v=z+height/2;
    x+=length;
    const n=random(patchSeed+u,v),edge=Math.min((width/2-Math.abs(u))/.86,(depth/2-Math.abs(v))/.60);
    const damage=.22*Math.sin(u*1.15+v*.62+patchSeed)+.16*Math.sin(v*2.24-u*.52);
    if(edge+damage<.06+.75*n||random(row+patchSeed,col-seed)<.055)continue;
    const pivot=world(u,v);
    if(completed.some(p=>{
     const dx=pivot.x-p.mid.x,dz=pivot.z-p.mid.z;
     return Math.abs(dx*p.nz-dz*p.nx)<p.width/2+.40&&Math.abs(dx*p.nx+dz*p.nz)<p.depth/2+.30;
    }))continue;
    // A few centimetres of chipping, softened corners and a feathered rim
    // make the stone meet the rock without a drawn black mortar line.
    const w=length/2-.015,h=height/2-.013,c=.034+.12*random(u+seed,v),lean=(n-.5)*.10;
    const local=[pt(u-w+c,v-h),pt(u+w-c*.72,v-h),pt(u+w,v-h+c*.67),
     pt(u+w+lean,v+h-c*.73),pt(u+w+lean-c*.83,v+h),pt(u-w+lean+c*.72,v+h),
     pt(u-w+lean,v+h-c*.80),pt(u-w,v-h+c*.83)];
    const outer=local.map(q=>world(q.x,q.z)),actual=Math.abs(area(outer));
    let covered=0;visit(outer,part=>covered+=Math.abs(area(part)));
    if(covered<actual-.00002)continue;
    const centreOffset=.24+.51*n,grade=.73+.11*random(u,v+seed);
    const texture=(p:Point):[number,number]=>[.002+.496*(centreOffset+(p.x-pivot.x)*.25),.002+.496*(.5+(p.z-pivot.z)*.26)];
    const first=data.positions.length/3,count=outer.length;
    for(const p of outer)vertex(p,.006,...texture(p),.50);
    for(const p of outer){
     const q=pt(.78*p.x+.22*pivot.x,.78*p.z+.22*pivot.z);
     vertex(q,.006,...texture(q),grade);
    }
    fan(first+count,count);
    for(let j=0;j<count;j++){
     const a=first+j,b=first+(j+1)%count;
     data.indices.push(a,b+count,b,a,a+count,b+count);
    }
   }
   z+=height;
  }
  completed.push({mid,nx,nz,width,depth});
 };
 // Thresholds retain sills set across the opening. Each of the two occupied
 // side chambers also has a ragged work apron around its surviving furnishing.
 for(const door of plan.arches)apron(door,door.width+1.6,3.05,door.nx,door.nz);
 apron(plan.exit,6.8,3.55);
 for(const detail of plan.details){
  if(detail.furnishing)apron(detail.furnishing,detail.furnishing.width+4.7,detail.furnishing.depth+3.55);
 }
 apron(plan.relic,plan.relic.width+5.0,plan.relic.depth+4.0);
 const fragments=plan.kind==='armory'
  ?[[0,-19,7.2,2.4,.10],[28,-5,7.9,2.2,-.16],[-31,4,7.8,2.4,.38],[-1,4,6.7,2.80,-.22]]
  :plan.kind==='mirror'
   ?[[-13,-16,5.4,2.9,-.5],[-20,-.1,7.1,2.2,.49],[15,10,5.9,2.6,-.46],[5,24,5.3,2.5,-.34]]
   :[[6,-20.2,5.1,2.8,.06],[3.7,19.4,5.7,2.8,.02],[-15,4,6.5,3.1,.29],[21,-6.4,5.4,2.1,-.30]];
 for(const [x,z,width,depth,angle] of fragments)apron(pt(x,z),width,depth,Math.sin(angle),Math.cos(angle));

 if(plan.kind!=='command'){
  // Surviving register marks belong to the apparatus, close to its base.
  // Neither the arms nor the mirror pit has a route traced across the floor.
  const anchors=plan.details.filter(d=>d.furnishing).map(d=>d.furnishing!);
  for(const p of anchors){
   const z=p.z-p.depth/2-.30;
   for(let i=0;i<3;i++){
    const x=p.x-.67+i*.69,wide=i===1?.22:.14;
    const mark=rect(x,z,wide,.055);let visible=0;
    visit(mark,part=>visible+=Math.abs(area(part)));
    if(visible<wide*.055-.00001)continue;
    const v=mark.map(q=>[q.x,.012,q.z] as P);
    inlay(v[0],v[3],v[2],v[1],plan.kind==='mirror');
   }
  }
 }
 return data;
}
