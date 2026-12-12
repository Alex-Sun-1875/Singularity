// Offline costume mesh. Reuse the existing 256 x 1024 W04 painting.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {glb} from './native-prop-glb.mjs';

const props=new URL('../assets/resources/actors/props-native/',import.meta.url);
const catalogFile=new URL('manifest.json',props);
const catalog=JSON.parse(fs.readFileSync(catalogFile,'utf8'));
const name='design-quiver',material='Wayfarer_Quiver';
const positions=[],uv=[],indices=[];

// The display profile is an oval, narrower towards the hem. Every row
// specifies elevation, two radii, then the row and half width in the painting.
function surface(profile, sides=14, offset=()=>[0,0]){
  for(const [i,[y,rx,rz,v,w,u=128,slope=0]] of profile.entries()){
    const [x,z]=offset(y);
    const first=positions.length/3;
    for(let j=0;j<sides;j++){
      const a=j*2*Math.PI/sides,s=Math.sin(a),c=Math.cos(a);
      positions.push((x+s*rx)*.001,(y+s*slope)*.001,(z+c*rz)*.001);
      uv.push((u+w*s)/256,v/1024);
      if(i){
        const p=first+j,q=first+(j+1)%sides;
        indices.push(p-sides,q-sides,p,p,q-sides,q);
      }
    }
  }
}

// Flared mouth with a hollow lip. The front UV keeps the painted hart
// between the rim and the first chevron, clear of the raised edging.
surface([
  [-328,.2,.2,1004,.3],[-326,24,16,991,15],[-321,34,22,976,22],
  [-306,38,25,955,24],[-282,39,25,924,24],[-271,40,26,905,24],
  [-259,37,24,885,24],[-102,40,25,724,26],[47,43,27,570,27],
  [170,46,29,433,29],[220,48,30,382,30],[288,50,32,284,31,128,7],
  [296,51,33,279,32,128,8],[302,52,34,273,32,128,8],
  [318,53,34,237,33,128,10],[323,54,35,229,32,128,10],
  [325,50,32,224,30,128,10],[325,45,27,219,27,128,10],
  [319,44,26,210,17,128,10],[280,42,25,196,14],[274,.5,.5,200,1],
],20);

// Rounded metal piping around the collar and foot. Sample a narrow
// highlight from the painted metal so the silhouette reads at game scale.
function band(y,rx,rz,slope=0){
  surface([[-5,-2,84],[-3,1,81],[0,2,78],[3,1,76],[5,-2,73]]
    .map(([dy,r,v])=>[y+dy,rx+r,rz+r,v,16,128,slope]),16);
}
band(-269,40,26);
band(291,51,33,7);
band(320,54,35,10);

// Inlaid seams meet the rim on either side of the leather panel.
for(const sign of [-1,1]){
  const seam=[[-265,37,24],[-102,40,25],[47,43,27],[170,46,29],[220,48,30],[291+sign*6,50,32]];
  surface(seam.map(([y],i)=>[y,1.8,1.7,75+i,6]),6,y=>{
    const [,rx,rz]=seam.find(row=>row[0]===y);
    return [sign*.84*rx,.54*rz];
  });
}

// Bridge the gap to the curved tunic. The shoulder sits farther from
// the case than the belt. Bury only the inner ends in the moving cloth.
for(const [y,depth] of [[-160,25],[174,33]]){
  surface([[y-24,1,1,188,1],[y-20,30,depth,180,16],
    [y+20,30,depth,159,16],[y+24,1,1,155,1]],12,()=>[0,-19-depth]);
}

// Four silhouettes, staggered to keep the negative space between plumes.
// The two vanes turn with each shaft to remain visible from the side.
for(const [x,z,top,fan,twist] of [[-29,-2,513,-16,-.42],[-10,10,546,-6,.24],[10,-11,524,6,.84],[28,5,536,17,-.57]]){
  const centre=y=>[x+fan*(y-300)/240,z];
  surface([[277,3,3,179,8],[top-91,3,3,120,9],[top-88,3.7,3.7,80,7],
    [top-83,3.7,3.7,76,7],[top-79,3,3,159,5],[top-12,3,3,114,6],
    [top-9,3.6,3.6,79,8],[top-5,3.6,3.6,76,8],[top,3,3,102,7],[top+1,.3,.3,102,1]],7,centre);
  for(const sign of [-1,1]){
    const vane=y=>{
      const d=sign*(3+Math.min(6,(y-top+81)*.115));
      return [centre(y)[0]+d*Math.cos(twist),z+d*Math.sin(twist)];
    };
    surface([[top-81,.5,.5,64,3],[top-63,4,2.8,56,6],[top-40,6,3.3,42,7],
      [top-34,4,2.7,39,7],[top-32,6,3.3,36,7],[top-19,6,3.5,28,6],
      [top-12,.4,.4,21,2]],6,vane);
  }
}

const geometry=new THREE.BufferGeometry();
geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
geometry.setIndex(indices);
geometry.computeVertexNormals();
const bytes=glb([{geometry,material}],name);
const hash=data=>createHash('sha256').update(data).digest('hex');
fs.writeFileSync(new URL(name+'/'+name+'.glb',props),bytes);
catalog.props[name]={
  id:name,resource:catalog.props[name].resource,
  source:'src/cocos/tools/build-quiver.mjs',
  sourceSHA256:hash(fs.readFileSync(new URL(import.meta.url))),
  exportSHA256:hash(bytes),
  license:'Project-authored geometry and W04 artwork.',
  materials:[{runtimeName:material,maps:{albedo:'../props-native/textures/scabbard-w04-albedo.png'},
    sourcePBR:{effectiveFactors:{roughness:.61,metallic:.13}}}],
  triangles:indices.length/3,review:'source-art/weapons/3d-bow-carry-v2/README.md',
};
fs.writeFileSync(catalogFile,JSON.stringify(catalog,null,2)+'\n');
console.log(name,indices.length/3,'triangles',bytes.length,'bytes');
