import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {RESOURCE_PACKS} from '../assets/scripts/shared/assets/ResourcePacks';

test('Ember Fox shares one cutout atlas across the coat and the four baked companion motions',()=>{
 const path='actors/companions/ember-fox.glb';
 const file=join(__dirname,'../assets/resources',path);
 const bytes=readFileSync(file);
 assert.equal(bytes.toString('ascii',0,4),'glTF');
 assert.equal(bytes.readUInt32LE(8),bytes.length);
 const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const reviewed=JSON.parse(readFileSync(join(__dirname,'../../../source-art/pets/ember-fox-v1/verification.json'),'utf8'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),reviewed.sha256,'reimport the current GLB with review.py');
 assert.ok(reviewed.shell.seamGroups>0 && reviewed.shell.maxGap<.00001);
 assert.equal(reviewed.shell.poseSamples,120);
 assert.equal(doc.skins.length,1);
 const bones=doc.skins[0].joints.map((id:number)=>doc.nodes[id].name) as string[];
 assert.ok(!doc.nodes.some((node:{name:string})=>node.name?.startsWith('Goal.')));
 for(const side of ['R','L']){
  for(const chain of [
   ['Pelvis','Ribcage','Scapula.'+side,'Fore.'+side,'Fore.'+side+'.Shin','Fore.'+side+'.Foot'],
   ['Pelvis','Hind.'+side,'Hind.'+side+'.Shin','Hind.'+side+'.Hock','Hind.'+side+'.Foot']
  ]){
   const ids=chain.map(name=>doc.skins[0].joints[bones.indexOf(name)]);
   for(let i=1;i<ids.length;i++)assert.ok(doc.nodes[ids[i-1]]?.children?.includes(ids[i]),chain[i]);
  }
 }
 assert.equal(doc.meshes.length,1);
 assert.equal(doc.meshes[0].primitives.length,1);
 const primitive=doc.meshes[0].primitives[0];
 assert.equal(doc.accessors[primitive.indices].count,reviewed.triangles*3);
 assert.equal(doc.accessors[primitive.attributes.POSITION].count,reviewed.vertices);
 assert.ok(Number.isInteger(primitive.attributes.WEIGHTS_0));
 assert.ok(Number.isInteger(primitive.attributes.JOINTS_0));
 assert.equal(primitive.attributes.WEIGHTS_1,undefined);
 assert.equal(doc.materials.length,1);
 const material=doc.materials[primitive.material];
 assert.equal(material.alphaMode,'MASK');
 assert.equal(material.doubleSided,true);
 assert.ok(material.pbrMetallicRoughness.roughnessFactor>=.95);
 assert.ok(Math.abs(material.alphaCutoff-.43)<.001);
 assert.equal(doc.textures.length,1);
 assert.equal(material.pbrMetallicRoughness.baseColorTexture.index,0);
 assert.equal(doc.images.length,1);
 assert.ok(Number.isInteger(doc.images[0].bufferView));
 const image=doc.bufferViews[doc.images[0].bufferView];
 const offset=28+bytes.readUInt32LE(12)+(image.byteOffset??0);
 assert.equal(doc.images[0].mimeType,'image/png');
 assert.equal(bytes.readUInt32BE(offset+16),512);
 assert.equal(bytes.readUInt32BE(offset+20),512);
 assert.equal(bytes[offset+25],6,'RGBA atlas keeps the fur coverage mask');
 const motions=['idle','pounce','run','trot'];
 assert.deepEqual(doc.animations.map((a:{name:string})=>a.name).sort(),motions);
 const meta=JSON.parse(readFileSync(file+'.meta','utf8'));
 const parts=Object.values<{name:string,importer:string,userData?:{hasAlpha?:boolean}}>(meta.subMetas);
 assert.equal(parts.find(p=>p.importer==='gltf-embeded-image')?.userData?.hasAlpha,true);
 assert.ok(parts.some(p=>p.name==='ember-fox.prefab'));
 assert.deepEqual(parts.filter(p=>p.importer==='gltf-animation').map(p=>p.name).sort(),motions.map(m=>m+'.animation'));
 assert.equal(RESOURCE_PACKS.find(p=>path.startsWith(p.prefix))?.bundle,'pet-companions');
});
