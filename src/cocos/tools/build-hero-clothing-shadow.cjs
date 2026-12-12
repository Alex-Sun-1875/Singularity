// Generate the shadow mesh from the current glTF using the installed MIT meshoptimizer.
const fs=require('node:fs');
const path=require('node:path');
const {MeshoptSimplifier}=require('meshoptimizer');
const {unpack,data,pack}=require('./prepare-runtime-actor.cjs');

const folder=path.resolve(__dirname,'../assets/resources/actors/raphael');
const output=path.join(folder,'hero-clothing-shadow.glb');
const parts=['arms_Male_Ranger_Arms_Bracer','body_Male_Ranger_Body','body_Male_Ranger_Body_Belt_1','body_Male_Ranger_Body_Belt_2',
 'feet_Male_Ranger_Feet_Boots','legs_Male_Ranger_Legs','pauldrons_Male_Ranger_Acc_Pauldron'];
const fields={POSITION:3,NORMAL:3,JOINTS_0:4,WEIGHTS_0:4};

function simplify(geometry,sourceIndices){
 const {POSITION:positions,JOINTS_0:joints,WEIGHTS_0:weights}=geometry;
 // Strip UV seams only when both sides will deform identically. Keep the
 // original vertex of each welded position and protect actual open edges.
 const lookup=new Map(),unique=[],remap=new Uint32Array(positions.length/3);
 for(let i=0;i<remap.length;i++){
  const influence=Array.from(weights.subarray(4*i,4*i+4),(weight,j)=>[joints[4*i+j],weight]).filter(([,weight])=>weight>0).sort(([a],[b])=>a-b);
  const key=JSON.stringify([...positions.subarray(3*i,3*i+3),influence]);
  if(!lookup.has(key)){lookup.set(key,unique.length);unique.push(i);}
  remap[i]=lookup.get(key);
 }
 const weldedPositions=new Float32Array(unique.length*3),jointSlots=new Map();
 for(let i=0;i<unique.length;i++){
  const old=unique[i];
  weldedPositions.set(positions.subarray(3*old,3*old+3),3*i);
  for(let j=0;j<4;j++)if(weights[4*old+j]>0&&!jointSlots.has(joints[4*old+j]))jointSlots.set(joints[4*old+j],jointSlots.size);
 }
 if(jointSlots.size>32)throw Error('Too many joints for attribute-aware simplification');
 const stride=jointSlots.size,influences=new Float32Array(unique.length*stride);
 for(let i=0;i<unique.length;i++)for(let j=0;j<4;j++){
  const weight=weights[4*unique[i]+j];
  if(weight>0)influences[i*stride+jointSlots.get(joints[4*unique[i]+j])]+=weight;
 }
 const indices=sourceIndices.map(i=>remap[i]);
 const [simplified,error]=MeshoptSimplifier.simplifyWithAttributes(indices,weldedPositions,3,influences,stride,
  Array(stride).fill(.06),null,Math.floor(indices.length*.35/3)*3,.004,['LockBorder','ErrorAbsolute']);
 if(!simplified.length||error>.00401)throw Error('Shadow mesh exceeded simplification limits');
 const [kept,count]=MeshoptSimplifier.compactMesh(simplified);
 const compact=Object.fromEntries(Object.entries(fields).map(([name,arity])=>[name,Array(count*arity)]));
 for(let i=0;i<kept.length;i++)if(kept[i]!==0xffffffff)for(const [name,arity] of Object.entries(fields)){
  for(let j=0;j<arity;j++)compact[name][kept[i]*arity+j]=geometry[name][unique[i]*arity+j];
 }
 return {indices:simplified,compact,count,error};
}

async function main(){
 await MeshoptSimplifier.ready;
 const {json:g,bin}=unpack(fs.readFileSync(path.join(folder,'raphael-polish.glb')));
 const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
 const nodes=parts.map(name=>g.nodes.findIndex(node=>node.name==='raphael_native_'+name));
 if(nodes.includes(-1)||g.skins.length!==1)throw Error('Missing reviewed wardrobe or skeleton');
 const parent=g.nodes.find(node=>node.children?.includes(nodes[0]));
 if(!parent||!nodes.every(id=>parent.children.includes(id)))throw Error('Wardrobe parts must share a mesh space');
 const stats=[],merged=Object.fromEntries(Object.keys(fields).map(field=>[field,[]])),combined=[];
 let vertexCount=0;
 for(const id of nodes){
  const node=g.nodes[id],mesh=g.meshes[node.mesh];
  if(node.skin!==0||node.matrix||node.translation||node.rotation||node.scale||mesh.primitives.length!==1)throw Error('Unsupported transform or skin on '+node.name);
  const primitive=mesh.primitives[0],material=g.materials[primitive.material];
  const surface=manifest.materials.find(m=>m.runtimeName===material.name);
  if((primitive.mode??4)!==4||primitive.targets||!surface||surface.alphaClip||surface.doubleSided)throw Error('Expected an opaque, single-sided, non-morphed triangle mesh');
  const input=data(g,bin,primitive.indices);
  const geometry=Object.fromEntries(Object.keys(fields).map(field=>[field,data(g,bin,primitive.attributes[field])]));
  const {indices,compact,count,error}=simplify(geometry,input);
  for(const name of Object.keys(fields))merged[name].push(...compact[name]);
  for(const index of indices)combined.push(index+vertexCount);
  vertexCount+=count;
  stats.push({part:node.name,sourceTriangles:input.length/3,shadowTriangles:indices.length/3,shadowVertices:count,error});
 }
 if(vertexCount>65535)throw Error('Shadow mesh exceeds uint16 index range');
 const replacements=new Map();
 const add=(values,arity,integer)=>{
  const bytes=integer?2:4,payload=Buffer.alloc(values.length*bytes),count=values.length/arity;
  const min=Array(arity).fill(Infinity),max=Array(arity).fill(-Infinity);
  values.forEach((value,i)=>{
   if(!Number.isFinite(value))throw Error('Invalid shadow attribute');
   if(integer)payload.writeUInt16LE(value,i*bytes);else payload.writeFloatLE(value,i*bytes);
   min[i%arity]=Math.min(min[i%arity],value);max[i%arity]=Math.max(max[i%arity],value);
  });
  const id=g.accessors.length;
  g.accessors.push({componentType:integer?5123:5126,count,type:arity===1?'SCALAR':'VEC'+arity,min,max});
  replacements.set(id,payload);return id;
 };
 const indices=add(combined,1,true);
 const attributes=Object.fromEntries(Object.entries(fields).map(([name,arity])=>[name,add(merged[name],arity,name==='JOINTS_0')]));
 g.meshes=[{name:'HeroClothingShadow',primitives:[{indices,attributes}]}];
 g.nodes.forEach((node,i)=>{
  if(i===nodes[0]){node.name='HeroClothingShadow';node.mesh=0;}
  else if(node.mesh!==undefined){delete node.mesh;delete node.skin;}
 });
 delete g.animations;delete g.materials;
 const result=pack(g,bin,replacements);
 if(process.argv.includes('--check')){
  if(!fs.readFileSync(output).equals(result))throw Error('Regenerate hero-clothing-shadow.glb');
 }else fs.writeFileSync(output,result);
 console.log(JSON.stringify({stats,vertices:vertexCount,triangles:combined.length/3,bytes:result.length},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
