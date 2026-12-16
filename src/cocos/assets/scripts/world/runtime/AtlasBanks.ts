import {ATLAS_BANKS} from '../../data/world/RegionalBanks';
import type {AreaDef,Obstacle} from '../../core/Contracts';

/** The same surveyed cells define collision, rock relief and the visible shore.
 * Compute distance in the two-metre survey grid once when constructing terrain. */
export function atlasBanks(area:AreaDef){
 const rects=ATLAS_BANKS[area.id];
 if(!rects)return undefined;
 const rock=area.kind==='underground',step=2;
 const w=Math.ceil(area.width/step)+2,h=Math.ceil(area.depth/step)+2;
 const cells=new Uint8Array(w*h),barriers:Obstacle[]=[];
 for(const [x,z,width,depth] of rects){
  barriers.push({x,z,width,depth,height:rock?2.7:1,kind:rock?'atlas-rock':'atlas-water'});
  const left=1+(x-width/2+area.width/2)/step,bottom=1+(z-depth/2+area.depth/2)/step;
  for(let row=bottom;row<bottom+depth/step;row++)cells.fill(1,row*w+left,row*w+left+width/step);
 }
 const distances=(inside:number)=>{
  const d=Float32Array.from(cells,v=>v===inside?100:0);
  for(let i=0;i<d.length;i++){
   if(i%w)d[i]=Math.min(d[i],d[i-1]+step);
   if(i>=w)d[i]=Math.min(d[i],d[i-w]+step);
  }
  for(let i=d.length-1;i>=0;i--){
   if(i%w<w-1)d[i]=Math.min(d[i],d[i+1]+step);
   if(i+w<d.length)d[i]=Math.min(d[i],d[i+w]+step);
  }
  return d;
 };
 const inner=distances(1),outer=distances(0);
 const depth=inner.map((d,i)=>cells[i]?d-step/2:step/2-outer[i]);
 const distance=(x:number,z:number)=>{
  const u=Math.max(0,Math.min(w-1,(x+area.width/2)/step+.5));
  const v=Math.max(0,Math.min(h-1,(z+area.depth/2)/step+.5));
  const left=Math.floor(u),row=Math.floor(v),a=row*w+left,b=row*w+Math.min(left+1,w-1);
  const next=row<h-1?w:0,fx=u-left,fy=v-row;
  return (depth[a]*(1-fx)+depth[b]*fx)*(1-fy)+(depth[next+a]*(1-fx)+depth[next+b]*fx)*fy;
 };
 return {barriers,rock,distance};
}
