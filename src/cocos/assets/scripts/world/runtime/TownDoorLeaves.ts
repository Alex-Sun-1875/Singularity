import {Material,Mesh,MeshRenderer,Node,primitives,utils} from 'cc';
import type {AreaDef,Point} from '../../core/Contracts';
import {houseFabric} from '../../data/world/StonebridgeInteriors';
import {doorOpening} from './DoorThreshold';

export const DOOR_LEAF_ATLAS='flat2d/terrain-v1/double-door-leaves';
const HALF_OPENING=1.215,SILL=.19;

// Build each slab around its hinge. Both faces put the ring at the meeting
// stile so its position stays consistent when viewed from inside the room.
type LeafArt={region:readonly [number,number,number,number];across:number;high:number};
function leafMesh(column:number,side:number,art?:LeafArt){
 const [u0,v0,du,dv]=art?.region??[(column+.015)/3,.01,.97/3,.98];
 const box=primitives.box(),positions=box.positions,normals=box.normals!,uvs=box.uvs!;
 const colors:number[]=[];
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i],y=positions[i+1],z=positions[i+2],nx=normals[i],ny=normals[i+1],nz=normals[i+2];
  const fromHinge=.5-side*x;
  const u=Math.abs(nx)>.5?(fromHinge>.5?.92:.07)+z*.025:fromHinge;
  const v=Math.abs(ny)>.5?(ny>0?.032:.968)+z*.025:.5-y;
  uvs[i/3*2]=u0+du*u;uvs[i/3*2+1]=v0+dv*v;
  positions[i]=(x-side*.5)*(HALF_OPENING-.008);
  positions[i+1]=y+.5;positions[i+2]=z*.115;
  const shade=nz>.5?1:nz<-.5?.94:ny>.5?.89:.69;
  colors.push(shade,shade,shade,1);
 }
 // Raised metal follows the ring in the original leaf painting. Its profile
 // and mounting clearance are visible when an open door is seen edge-on.
 const across=art?.across??[.784,.767,.859][column],high=art?.high??[.425,.416,.405][column],centreX=-side*across*HALF_OPENING;
 const indices=box.indices!,around=16,section=6;
 for(const face of [-1,1]){
  const start=positions.length/3;
  for(let i=0;i<around;i++)for(let j=0;j<section;j++){
   const a=i*2*Math.PI/around,b=j*2*Math.PI/section,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
   const dx=(.094+.015*cb)*ca,dy=(.049+.0065*cb)*sa;
   positions.push(centreX+dx,high+dy,face*(.078+.015*sb-.014*sa));
   normals.push(ca*cb,sa*cb,face*sb);
   uvs.push(u0+du*(across-side*dx/HALF_OPENING),v0+dv*(1-high-dy));
   const light=.83+.14*sa+.08*sb;colors.push(light,light,light,1);
   const n=start+i*section+j,ni=start+(i+1)%around*section+j;
   const nj=start+i*section+(j+1)%section,nij=start+(i+1)%around*section+(j+1)%section;
   if(face>0)indices.push(n,ni,nij,n,nij,nj);else indices.push(n,nij,ni,n,nj,nij);
  }
 }
 // The primitive's bounds still describe its original centred unit cube.
 return utils.createMesh({positions,normals,uvs,colors,indices},undefined,{calculateBounds:true});
}

type Pair={threshold:Point;normal:Point;yaw:number;left:Node;right:Node;angle:number;requires?:string};
export class TownDoorLeaves{
 private readonly pairs:Pair[]=[];
 constructor(area:AreaDef,parent:Node,height:(p:Point)=>number,material:Material,layer:number,ownedMeshes:Set<Mesh>,art?:{main:LeafArt;side:LeafArt}){
  const column={panel:0,shell:1,strapped:2}[houseFabric[area.id].leaf];
  const pair=(finish?:LeafArt)=>{
   const leftMesh=leafMesh(column,-1,finish),rightMesh=leafMesh(column,1,finish);
   ownedMeshes.add(leftMesh);ownedMeshes.add(rightMesh);
   return {leftMesh,rightMesh};
  };
  const regular=pair(art?.side),front=art?pair(art.main):regular;
  for(const exit of area.exits){
   if(!exit.doorway)continue;
   const {threshold:t,direction:n}=exit.doorway,yaw=Math.atan2(n.x,n.z)*180/Math.PI;
   const {head,main}=doorOpening(area.id,exit.id);
   const {leftMesh,rightMesh}=main?front:regular;
   const hang=(side:number,mesh:Mesh)=>{
    const leaf=new Node(side<0?'DoorLeafLeft':'DoorLeafRight');parent.addChild(leaf);leaf.layer=layer;
    leaf.setPosition(t.x+side*HALF_OPENING*n.z-.065*n.x,height(t)+SILL,t.z-side*HALF_OPENING*n.x-.065*n.z);
    leaf.setRotationFromEuler(0,yaw,0);leaf.setScale(1,head-SILL-.014,1);
    const r=leaf.addComponent(MeshRenderer);r.mesh=mesh;r.setSharedMaterial(material,0);
    return leaf;
   };
   this.pairs.push({threshold:t,normal:n,yaw,left:hang(-1,leftMesh),right:hang(1,rightMesh),angle:0,requires:exit.requires});
  }
 }
 update(x:number,z:number,insideFlags?:Readonly<Record<string,boolean>>){
  for(const pair of this.pairs){
   const dx=x-pair.threshold.x,dz=z-pair.threshold.z,n=pair.normal;
   const along=dx*n.x+dz*n.z,across=dx*n.z-dz*n.x;
   const distance=Math.hypot(along,1.45*Math.max(0,Math.abs(across)-.75));
   // The complete crossing corridor, including the swept tips on the room
   // side, is already clear before the walker reaches either leaf.
   const locked=pair.requires&&insideFlags&&!insideFlags[pair.requires];
   const t=locked?0:Math.max(0,Math.min(1,(3.65-distance)/(3.65-1.58)));
   const angle=100*t*t*(3-2*t);
   if(angle===pair.angle)continue;
   pair.left.setRotationFromEuler(0,pair.yaw+angle,0);
   pair.right.setRotationFromEuler(0,pair.yaw-angle,0);
   pair.angle=angle;
  }
 }
}
