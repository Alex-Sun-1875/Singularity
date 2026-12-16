import type {Point} from '../../core/Contracts';
import {dungeonElevation,type DungeonPlan} from '../../data/world/PalaceDungeons';

// Sample the same rim surveyed for navigation, including inward bays. Each
// layer fades before it touches the wall so the illuminated rock stays sharp.
export function chasmHaze(plan:DungeonPlan){
 const data={positions:[] as number[],colors:[] as number[],indices:[] as number[]};
 for(const [key,depth] of Object.entries(plan.chasms)){
  const ring=plan.contours[Number(key)];
  const edges=ring.map((a,i)=>[a,ring[(i+1)%ring.length]] as const);
  const crossing=([a,b]:readonly [Point,Point],z:number)=>a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
  const ends=[...new Set(ring.map(p=>p.z))].sort((a,b)=>a-b);
  const rows=[ends[0]];
  for(let i=1;i<ends.length;i++){
   const a=ends[i-1],b=ends[i],n=Math.ceil((b-a)/1.15);
   for(let j=1;j<=n;j++)rows.push(a+(b-a)*j/n);
  }
  const fade=(x:number,z:number)=>{
   let d=5;
   for(const [a,b] of edges){
    const dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
    d=Math.min(d,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));
   }
   return Math.min(1,d/1.55);
  };
  for(const [fraction,opacity] of [[.74,.32],[.49,.29],[.28,.20],[.14,.105]]){
   for(let i=1;i<rows.length;i++){
    const lo=rows[i-1],hi=rows[i],mid=(lo+hi)*.5;
    const sides=edges.filter(([a,b])=>(a.z>mid)!==(b.z>mid)).sort((a,b)=>crossing(a,mid)-crossing(b,mid));
    for(let k=0;k<sides.length;k+=2){
     const a=sides[k],b=sides[k+1],l0=crossing(a,lo),r0=crossing(b,lo),l1=crossing(a,hi),r1=crossing(b,hi);
     const cols=Math.max(4,Math.ceil((r0-l0+r1-l1)*.46));
     const first=data.positions.length/3;
     for(let j=0;j<=cols;j++)for(const [l,r,z] of [[l0,r0,lo],[l1,r1,hi]]){
      const x=l+(r-l)*j/cols;
      data.positions.push(x,dungeonElevation(plan,z)-fraction*depth,z);
      const cool=plan.id==='U1-08-D';
      data.colors.push(cool?.48:1,cool?.86:1,1,opacity*fade(x,z)*(plan.kind==='command'?1:cool?.62:.31));
     }
     for(let j=0;j<cols;j++){
      const n=first+j*2;
      data.indices.push(n,n+1,n+2,n+1,n+3,n+2);
     }
    }
   }
  }
 }
 return data;
}
