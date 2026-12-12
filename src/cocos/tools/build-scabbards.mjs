// The full stowed sword uses one surface painting, UV space and material.
// Coordinates are in the same rectified 320 x 1024 frame for all eleven styles.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {glb} from './native-prop-glb.mjs';

const props=fileURLToPath(new URL('../assets/resources/actors/props-native/',import.meta.url));
const profiles=JSON.parse(fs.readFileSync(0,'utf8'));
const heroFile=path.join(props,'../raphael/manifest.json');
const hero=JSON.parse(fs.readFileSync(heroFile));
const carry=hero.cocosBinding.swordBackCarry.items;
const scale=.00108;
const centre=149;

function model({rings,guard,length}){
  // The hilt, grip and decorated throat share the same centreline. Only the
  // lower portion of the case varies in length between the different swords.
  const yAt=y=>(Math.min(y,310)-centre)*scale+Math.max(0,y-310)*(length-300*scale)/702;
  const vertices=[],uv=[],indices=[],sides=16;
  for(const [i,[y,radius]] of rings.entries()){
    const round=THREE.MathUtils.clamp((220-y)/20,0,1);
    const relief=Math.max(0,1-Math.abs(y-248)/42);
    const depth=Math.min(radius,y<202?22:17+10*relief);
    for(let j=0;j<sides;j++){
      const angle=j*2*Math.PI/sides;
      // Circular grip blending into a broad, softly bevelled leather section.
      const x=-Math.cos(angle)*radius;
      const z=Math.sign(Math.sin(angle))*Math.abs(Math.sin(angle))**(.55+.45*round)*depth;
      vertices.push(x*scale,yAt(y),z*scale);
      uv.push(.5+x/320,y/1024);
      if(!i)continue;
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      indices.push(a-sides,b-sides,a,a,b-sides,b);
    }
  }
  const last=(rings.length-1)*sides;
  for(let i=1;i<sides-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  const core=new THREE.BufferGeometry();
  core.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  core.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  core.setIndex(indices);
  core.computeVertexNormals();

  // Preserve concave details such as antlers and individual feathers. Both
  // faces project the very same pixels as the centre of the solid.
  const shape=new THREE.Shape(guard.map(([x,y])=>new THREE.Vector2(x,y)));
  const rim=new THREE.ExtrudeGeometry(shape,{depth:21,bevelEnabled:true,
    bevelSize:1.2,bevelOffset:-1.2,bevelThickness:2.8,bevelSegments:1});
  rim.translate(0,0,-10.5);
  const p=rim.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    rim.attributes.uv.setXY(i,.5+x/320,y/1024);
    p.setXYZ(i,x*scale,yAt(y),z*scale);
  }
  return mergeVertices(mergeGeometries([core.toNonIndexed(),rim]),1e-6);
}

// Rest pose relative to Raphael. Seat the guard at the shoulder, leave
// clearance over the belt, and turn the decorated face slightly outwards.
const across=.51, pitch=THREE.MathUtils.degToRad(5.7);
const right=new THREE.Vector3(1,0,0);
const blade=new THREE.Vector3(across,-Math.sqrt(1-across*across),0).applyAxisAngle(right,pitch);
const normal=new THREE.Vector3(0,0,-1).applyAxisAngle(right,pitch)
  .applyAxisAngle(blade,THREE.MathUtils.degToRad(15));
const counts={};
for(const [id,profile] of Object.entries(profiles)){
  const {name}=profile,geometry=model(profile);
  const material='Scabbard_'+id.replaceAll('-','_');
  fs.writeFileSync(path.join(props,name,name+'.glb'),glb([{geometry,material}],name));
  counts[id]=geometry.index.count/3;
  carry[id]={position:[-.213,1.63,-.16],blade:blade.toArray(),normal:normal.toArray()};
}
fs.writeFileSync(heroFile,JSON.stringify(hero,null,2)+'\n');
console.log(JSON.stringify(counts));
