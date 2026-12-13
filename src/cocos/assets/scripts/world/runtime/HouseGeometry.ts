// One painted atlas draw per shell or room. Model in facade coordinates:
// X runs across the wall, Y is height and positive Z faces the street.
export enum Finish {Stone,Plaster,Oak,Clay,Slate,Glass,Rug,Mosaic,Hearth,Archive,Tools,Tackle,Keys,Hanging,PanelDoor,ShellDoor,IronDoor,Solid}
export type P=[number,number,number];
type MeshData={positions:number[];indices:number[];uvs:number[];colors:number[]};
const mix=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const length=(a:P,b:P)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const tiles=[2.8,3.7,2.2,2.3,2.15];
interface AtlasLayout {
 tiles:number[];splitAt:number;rows:number;
 regions?:readonly (readonly [number,number,number,number])[];
}

export class HouseGeometry<F extends number = Finish> {
 constructor(readonly data:MeshData={positions:[],indices:[],uvs:[],colors:[]},
  private x=0,private y=0,private z=0,private nx=0,private nz=1,private readonly layout:AtlasLayout={tiles,splitAt:14,rows:4}){}
 private point(p:P):P{return [this.x+p[0]*this.nz+p[2]*this.nx,this.y+p[1],this.z-p[0]*this.nx+p[2]*this.nz];}
 frame(x:number,y:number,z:number,nx=0,nz=1){
  const p=this.point([x,y,z]);return new HouseGeometry<F>(this.data,...p,nx*this.nz+nz*this.nx,nz*this.nz-nx*this.nx,this.layout);
 }
 quad(a:P,b:P,c:P,d:P,finish:F,tint=0xffffff,mirror=false){
  const tile=this.layout.tiles[finish],cols=tile?Math.max(1,Math.round(length(a,b)/tile)):1,rows=tile?Math.max(1,Math.round(length(a,d)/tile)):1;
  const A=this.point(a),B=this.point(b),D=this.point(d);
  const ex=B[0]-A[0],ey=B[1]-A[1],ez=B[2]-A[2],fx=D[0]-A[0],fy=D[1]-A[1],fz=D[2]-A[2];
  const nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx,mag=Math.hypot(nx,ny,nz)||1;
  const light=.92+(.10*ny-.065*nx+.04*nz)/mag,packed=finish>=this.layout.splitAt;
  const cell=packed?this.layout.splitAt+Math.floor((finish-this.layout.splitAt)/2):finish;
  const [left,top,uw,vh]=this.layout.regions?.[finish]??[(cell%4+(packed?(finish%2)*.5:0))/4,Math.floor(cell/4)/this.layout.rows,packed?.125:.25,1/this.layout.rows];
  const vertex=(p:P,u:number,v:number)=>{
   this.data.positions.push(...this.point(p));this.data.uvs.push(left+.002+(uw-.004)*(mirror?1-u:u),top+.002+(vh-.004)*v);
   this.data.colors.push(Math.min(1,((tint>>16)&255)/255*light),Math.min(1,((tint>>8)&255)/255*light),Math.min(1,(tint&255)/255*light),1);
  };
  // Trim small faces out of the material instead of squeezing a wall's
  // worth of stonework into the thickness of a sill.
  const uMax=tile?Math.min(1,length(a,b)/tile):1,vMax=tile?Math.min(1,length(a,d)/tile):1;
  for(let j=0;j<rows;j++){
   const l=mix(a,d,j/rows),r=mix(b,c,j/rows),lt=mix(a,d,(j+1)/rows),rt=mix(b,c,(j+1)/rows);
   for(let i=0;i<cols;i++){
    const k=this.data.positions.length/3;
    vertex(mix(l,r,i/cols),0,vMax);vertex(mix(l,r,(i+1)/cols),uMax,vMax);
    vertex(mix(lt,rt,(i+1)/cols),uMax,0);vertex(mix(lt,rt,i/cols),0,0);
    this.data.indices.push(k,k+1,k+2,k,k+2,k+3);
   }
  }
 }
 panel(x:number,y:number,z:number,w:number,h:number,finish:F,tint=0xffffff,mirror=false){
  this.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],finish,tint,mirror);
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,f:F,tint=0xffffff){
  const l=x-w/2,r=x+w/2,k=z-d/2,n=z+d/2,t=y+h;
  this.panel(x,y,n,w,h,f,tint);
  this.quad([r,y,k],[l,y,k],[l,t,k],[r,t,k],f,tint);
  this.quad([r,y,n],[r,y,k],[r,t,k],[r,t,n],f,tint);
  this.quad([l,y,k],[l,y,n],[l,t,n],[l,t,k],f,tint);
  this.quad([l,t,n],[r,t,n],[r,t,k],[l,t,k],f,tint);
  this.quad([l,y,k],[r,y,k],[r,y,n],[l,y,n],f,tint);
 }
 floor(x:number,z:number,w:number,d:number,y:number,f:F,tint=0xffffff){
  this.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],f,tint);
 }
 // Four-sided moulding cut along a line in the wall's elevation.
 beam(a:P,b:P,width:number,depth:number,f:F,tint=0xffffff){
  const dx=b[0]-a[0],dy=b[1]-a[1],s=width/(2*(Math.hypot(dx,dy)||1)),u=-dy*s,v=dx*s;
  const ring=(p:P):P[]=>[[p[0]+u,p[1]+v,p[2]+depth/2],[p[0]-u,p[1]-v,p[2]+depth/2],[p[0]-u,p[1]-v,p[2]-depth/2],[p[0]+u,p[1]+v,p[2]-depth/2]];
  const lo=ring(a),hi=ring(b);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(lo[i],lo[j],hi[j],hi[i],f,tint);}
  this.quad(...hi as [P,P,P,P],f,tint);
 }
 // Elliptical voussoirs have an intrados, a face on both sides and a keystone.
 arch(x:number,spring:number,z:number,r:number,rise:number,band:number,depth:number,f:F,tint:number,segments=11){
  for(let i=0;i<segments;i++){
   const a=Math.PI*i/segments+.006,b=Math.PI*(i+1)/segments-.006;
   const extra=i===(segments-1)/2?.065:0;
   const arc=(angle:number,outer:boolean,front:boolean):P=>[x+(r+(outer?band:0))*Math.cos(angle),spring+(rise+(outer?band+extra:0))*Math.sin(angle),z+(front?1:-1)*(depth/2+extra/2)];
   const A=arc(a,false,true),B=arc(b,false,true),C=arc(b,true,true),D=arc(a,true,true);
   const E=arc(a,false,false),F=arc(b,false,false),G=arc(b,true,false),H=arc(a,true,false);
   this.quad(B,A,D,C,f,tint);this.quad(E,F,G,H,f,tint);this.quad(A,B,F,E,f,tint);
   this.quad(C,D,H,G,f,tint);this.quad(A,E,H,D,f,tint);this.quad(F,B,C,G,f,tint);
  }
 }
}
