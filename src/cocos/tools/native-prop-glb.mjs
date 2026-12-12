import * as THREE from 'three';
import {pack} from './prepare-runtime-actor.cjs';

// Reuse the project's GLB writer. The texture is external and loaded by
// NativeActorMaterials so there is only one ASTC copy on mini-game builds.
export function glb(parts, name) {
  const accessors=[], chunks=new Map();
  function write(type,values) {
    const count=values.count, index=accessors.length;
    const a={type,componentType:type==='SCALAR'?5123:5126,count};
    if(type==='VEC3'){
      const bounds=new THREE.Box3().setFromBufferAttribute(values);
      a.min=bounds.min.toArray();a.max=bounds.max.toArray();
    }
    accessors.push(a);
    chunks.set(index,Buffer.from(values.array.buffer,values.array.byteOffset,values.array.byteLength));
    return index;
  }
  const mesh={name,primitives:[]};
  for(const [material,{geometry}] of parts.entries()){
    if(!(geometry.index.array instanceof Uint16Array))throw Error('Prop exceeds 16-bit index budget');
    const attributes={
      POSITION:write('VEC3',geometry.attributes.position),
      NORMAL:write('VEC3',geometry.attributes.normal),
      TEXCOORD_0:write('VEC2',geometry.attributes.uv),
    };
    const primitive={attributes,indices:write('SCALAR',geometry.index),material};
    if(geometry.morphAttributes.position?.length){
      if(parts.length!==1)throw Error('Draw requires a single primitive');
      primitive.targets=[{POSITION:write('VEC3',geometry.morphAttributes.position[0])}];
      mesh.weights=[0];
      mesh.extras={targetNames:['Draw']};
    }
    mesh.primitives.push(primitive);
  }
  const materials=parts.map(part=>({name:part.material}));
  return pack({asset:{version:'2.0'},scene:0,scenes:[{name,nodes:[0]}],nodes:[{name,mesh:0}],
    meshes:[mesh],materials,accessors},null,chunks);
}
