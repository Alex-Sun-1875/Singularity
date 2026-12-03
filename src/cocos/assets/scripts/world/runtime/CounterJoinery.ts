import type {Obstacle} from '../../core/Contracts';

export const COUNTER_ATLAS='flat2d/terrain-v1/counter-joinery';
export interface FittedCounter {obstacle:Obstacle; floor:number; row:number; crest:boolean}

/** A whole room shares one opaque mesh and one atlas. Rows hold matched fronts
 * and tops. The narrow edges use the cabinet's own rails and pilasters. */
export function counterGeometry(counters:readonly FittedCounter[]){
 const g={positions:[] as number[],uvs:[] as number[],colors:[] as number[],indices:[] as number[]};
 const section=(o:Obstacle,floor:number,row:number,crest:boolean,slabOnly=false)=>{
  type Point=[number,number];
  const ring=(inset:number,chamfer:number):Point[]=>{
   const x=o.width/2-inset,z=o.depth/2-inset,end=x-chamfer;
   // Extra vertices either side of the seal preserve its proportions on long fronts.
   const seal=Math.min(.56,end*.35);
   return [[-end,z],[-seal,z],[seal,z],[end,z],[x,z-chamfer],[x,-z+chamfer],[end,-z],
    [seal,-z],[-seal,-z],[-end,-z],[-x,-z+chamfer],[-x,z-chamfer]];
  };
  const vertex=(p:Point,height:number,u:number,v:number,top:boolean,light:number)=>{
   g.positions.push(o.x+p[0],floor+height,o.z+p[1]);
   // Half-texel gutters stay inside each cell when the camera pulls back.
   g.uvs.push(((top?1:0)+.005+.99*u)/2,(row+.014+.972*v)/4);
   g.colors.push(light,light,light,1);
  };
  const band=(lower:Point[],upper:Point[],lo:number,hi:number,vBottom:number,vTop:number)=>{
   for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length;
    let u0=.02,u1=.075,light=.84;
    if(i<3||i>=6&&i<9){
     const bay=i%6,us=crest?[0,.36,.64,1]:[.02,.12,.23,.34];
     u0=us[bay];u1=us[bay+1];light=i<3?.98:.79;
    }else if(i===4||i===10){u0=.075;u1=.335;light=i===4?.83:.91;}
    const n=g.positions.length/3;
    vertex(lower[i],lo,u0,vBottom,false,light);vertex(lower[j],lo,u1,vBottom,false,light);
    vertex(upper[j],hi,u1,vTop,false,light);vertex(upper[i],hi,u0,vTop,false,light);
    g.indices.push(n,n+1,n+2,n,n+2,n+3);
   }
  };
  const h=o.height,foot=ring(.052,.12),base=ring(.012,.15),body=ring(.087,.14);
  const lip=ring(.028,.16),edge=ring(0,.18),slab=ring(.024,.17);
  if(!slabOnly){
   band(foot,base,.008,.084,.998,.92);
   band(base,body,.084,.155,.91,.86);
   band(body,body,.155,h-.15,.91,.055);
  }
  band(body,lip,h-.15,h-.105,.145,.07);
  band(lip,edge,h-.105,h-.065,.058,.016);
  band(edge,slab,h-.065,h,.984,.916);
  const center=g.positions.length/3;
  vertex([0,0],h,.5,.5,true,1);
  for(const p of slab)vertex(p,h,.5+p[0]/o.width,.5+p[1]/o.depth,true,1);
  for(let i=0;i<slab.length;i++)g.indices.push(center,center+i+1,center+1+(i+1)%slab.length);
 };
 for(const {obstacle:o,floor,row,crest} of counters){
  const piece=(x:number,width:number,depth:number,height:number,base=0,slab=false,z=o.z)=>
   section({...o,x,z,width,depth,height},floor+base,row,crest,slab);
  const {x,width:w,depth:d,height:h}=o;
  if(!crest){
   if(row===1)piece(x,w,d,h); // Guild wicket. The document screen sits above the body.
   continue; // The freight table uses open timber framing and planks throughout.
  }
  if(row===0){
   piece(x,w,d,h); // Pharmacy island with a marble lip above its bank of drawers.
  }else if(row===1){
   for(const side of [-1,1])piece(x+side*w*.33,w*.27,d-.22,h-.16);
   piece(x,w,d,.15,h-.15,true);
  }else if(row===3){
   // Three linked display islands step down to the open handover in the centre.
   piece(x-w*.34,w*.29,d*.91,h-.09);
   piece(x,w*.39,d*.72,h-.2);
   piece(x+w*.34,w*.31,d,h+.08);
  }
 }
 return g;
}
