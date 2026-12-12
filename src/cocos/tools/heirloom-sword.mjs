// Offline contours in the original upright DG_L01 portrait.
// The local origin is the centre of the grip. Both faces share the same paint.
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

function sculpture(width,height,originX,originY,length) {
  const scale=length/height, parts=[];
  function add(mesh,paint=(x,y)=>[x,y]){
    const g=mesh.index?mesh.toNonIndexed():mesh;
    const {position,uv}=g.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=-position.getY(i),z=position.getZ(i);
      const [u,v]=paint(x,y,z);
      uv.setXY(i,THREE.MathUtils.clamp((u+originX)/width,.002,.998),THREE.MathUtils.clamp(v/height,.001,.999));
      position.setXYZ(i,x*scale,(originY-y)*scale,z*scale);
    }
    parts.push(g);
    return g;
  }
  function plate(depth,outline,bevel=1) {
    const shape=new THREE.Shape();
    for(const [i,point] of outline.entries()){
      const args=point.map((v,k)=>v*(k%2?-1:1));
      if(!i)shape.moveTo(...args);
      else if(args.length===2)shape.lineTo(...args);
      else if(args.length===4)shape.quadraticCurveTo(...args);
      else shape.bezierCurveTo(...args);
    }
    shape.closePath();
    const solid=new THREE.ExtrudeGeometry(shape,{depth,curveSegments:6,bevelSegments:1,
      bevelThickness:bevel,bevelSize:bevel*.65});
    add(solid.translate(0,0,-depth/2));
  }
  function turned(profile,paint,thickness=1,x=0) {
    const points=profile.slice().reverse().map(([y,r])=>new THREE.Vector2(r,-y));
    add(new THREE.LatheGeometry(points,16).scale(1,1,thickness).translate(x,0,0),paint);
  }
  // Keep hard facets on the blade.
  function loft(rows,section,smooth=false){
    const positions=[],indices=[];
    for(const [i,row] of rows.entries()){
      const sectionPoints=section(...row),n=sectionPoints.length;
      for(const [j,[x,z]] of sectionPoints.entries()){
        positions.push(x,-row[0],z);
        if(!i)continue;
        const a=i*n+j,b=i*n+(j+1)%n;
        indices.push(a-n,a,b-n,a,b,b-n);
      }
    }
    let g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
    g.setIndex(indices);
    if(!smooth)g=g.toNonIndexed();
    g.computeVertexNormals();
    add(g);
  }
  function finish(){
    return mergeVertices(mergeGeometries(parts),1e-6);
  }
  return {add,plate,turned,loft,scale,finish};
}

export function sword(){
  const {add,plate,turned,loft,finish}=sculpture(465,2062,232.5,1736,1.15);
  loft([[1,.4,.3],[274,74,19],[530,79,20],[1100,84,22],[1300,89,24],[1525,94,26]],
      (y,w,d)=>[[-w,0],[-.52*w,d*.87],[0,d],[.52*w,d*.87],[w,0],[.52*w,-d*.87],[0,-d],[-.52*w,-d*.87]]);
  // A single straight, chamfered crossguard sits on the original collar.
  plate(67,[[0,1511],[144,1520],[203,1517],[220,1537],[186,1554],
    [161,1559],[72,1565],[0,1570],[-72,1565],[-161,1559],[-186,1554],
    [-220,1537],[-203,1517],[-144,1520]],5);
  function gem(y,rx,ry,base,rise){
    const shape=new THREE.Shape();
    shape.moveTo(0,ry);shape.lineTo(rx,0);shape.lineTo(0,-ry);shape.lineTo(-rx,0);shape.closePath();
    const inset=rx*.4;
    const g=new THREE.ExtrudeGeometry(shape,{depth:base*2,bevelSegments:1,bevelThickness:rise,
      bevelSize:inset,bevelOffset:-inset});
    // Fit the facets to the amber pommel on the original grip.
    g.computeBoundingBox();
    g.scale(rx/g.boundingBox.max.x,ry/g.boundingBox.max.y,1);
    return g.translate(0,-y,-base);
  }
  turned([[1556,0],[1556,68],[1567,76],[1573,61],[1587,66],[1594,36],[1610,34],[1864,34],
    [1876,36],[1880,63],[1888,60],[1908,69],[1914,61],[1923,0]],
    (x,y)=>[y>=1594&&y<=1876?x*1.83:x,y]);
  turned([[1907,0],[1907,61],[1944,88],[2061,0]],undefined,.59);
  add(gem(1963,44,65,41,19));
  return finish();
}
