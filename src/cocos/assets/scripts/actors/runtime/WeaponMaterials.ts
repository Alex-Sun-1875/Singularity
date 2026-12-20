import {gameResources as resources} from '../../shared/assets/GameResources';
import {gfx,JsonAsset,Mesh,MeshRenderer,Node,Prefab,SkinnedMeshRenderer,Vec3} from 'cc';
import {ashBowLimbIndices} from '../common/BowGeometry';
import {NativeActorMaterials,type NativeActorMaterialManifest} from './NativeActorMaterials';
import {CourtStaffMist} from './CourtStaffMist';
import {EQUIPMENT} from '../../data/equipment/Equipment';

/** Physical variants are separate prefabs, not equipment names on one mesh. */
export const EQUIPMENT_WEAPON_RESOURCES:Readonly<Record<string,string>>={
 W01:'design-w01',W02:'design-w02',W03:'design-w03',W04:'design-w04',W05:'design-w05',W06:'design-w06',
 W07:'design-w07',W08:'design-w08',W09:'design-w09',W10:'design-w10',
 W11:'design-w11',W12:'design-w12',W13:'design-w13',W14:'design-w14',
 DG_L01:'heirloom-dg-l01',DG_L02:'heirloom-dg-l02',
 DG_L03:'heirloom-dg-l03',DG_L04:'heirloom-dg-l04',
 'DR2-03':'design-dr2-03','DR3-03':'design-dr3-03','DR4-03':'design-dr4-03','DU1-04':'design-du1-04','DU2-04':'design-du2-04',
 DE02:'design-de02',DE05:'design-de05',DE06:'design-de06',L01:'veil-l01',DG_A01:'design-l01',DG_A03:'veil-dg-a03',DG_A04:'veil-dg-a04',DG_A05:'veil-dg-a05',L02:'design-l02',
};
export function playerWeaponResource(id:string):string {
 const art=EQUIPMENT[id]?.artSource;
 return EQUIPMENT_WEAPON_RESOURCES[id]??(art==='L01'?'design-l01':EQUIPMENT_WEAPON_RESOURCES[art??id])??EQUIPMENT_WEAPON_RESOURCES.W01;
}
export const WEAPON_VARIANT_PREFIX='WeaponVariant:';

export function weaponAttachmentKind(id:string):'sword'|'greatsword'|'bow'|'staff' {
 const family=EQUIPMENT[id]?.kind,art=EQUIPMENT[id]?.artSource??id;return family==='bow'?'bow':family==='staff'?'staff':art==='L01'?'greatsword':'sword';
}
export function playerWeaponVariants(kind:string):string[]{return Object.entries(EQUIPMENT_WEAPON_RESOURCES).filter(([id])=>weaponAttachmentKind(id)===kind).map(([,resource])=>resource);}

/** Also used by CharacterPreview after cloning a paused equipped actor. */
export function selectEquipmentWeaponVariants(root:Node,weapon:string):void {
 const resource=playerWeaponResource(weapon);
 const visit=(node:Node)=>{
  if(node.name.startsWith(WEAPON_VARIANT_PREFIX)){
   node.active=node.name===WEAPON_VARIANT_PREFIX+resource;
   // Only shorten the local span. The grip, Draw displacement and arrow stay aligned.
   if(node.active&&weaponAttachmentKind(weapon)==='bow')node.setScale(1,resource==='design-du2-04'?.95:.92,1);
  }
  for(const child of node.children)visit(child);
 };
 visit(root);
}

type WeaponManifest={props:Record<string,NativeActorMaterialManifest&{materials:NonNullable<NativeActorMaterialManifest['materials']>;stowedResource?:string;carryEffect?:string;carryAccent?:string;heldPosition?:[number,number,number]}>};

/** Reuses the existing native PBR adapter on the attached prop instances. */
export class WeaponMaterials {
 readonly mist=new CourtStaffMist();
 private native=new NativeActorMaterials();
 private readonly ferruleMeshes=new Set<Mesh>();
 private static readonly preparedBowBuffers=new WeakSet<gfx.Buffer>();
 private manifest:Promise<WeaponManifest>|null=null;
 private static readManifest():Promise<WeaponManifest>{return new Promise<WeaponManifest>((resolve,reject)=>resources.load('actors/props-native/manifest',JsonAsset,(error,asset)=>error?reject(error):resolve(asset.json as WeaponManifest)));}
 private load():Promise<WeaponManifest>{
  if(!this.manifest)this.manifest=WeaponMaterials.readManifest();
  return this.manifest;
 }
 static async preloadPlayer(weapon:string,quiver?:string){
  const manifest=await this.readManifest(),variant=playerWeaponResource(weapon);
  const names=new Set([variant,manifest.props[variant]?.stowedResource??variant,'arrow',...(quiver?[quiver]:[])]);
  await Promise.all([
   ...Array.from(names,name=>new Promise<Prefab>((resolve,reject)=>resources.load(`actors/props-native/${name}/${name}/${name}`,Prefab,(error,asset)=>error?reject(error):resolve(asset)))),
   NativeActorMaterials.preload({materials:Array.from(names).flatMap(name=>manifest.props[name]?.materials??[])}),
  ]);
 }
 async apply(model:Node,resource:string,usage?:'held'|'stowed'):Promise<void>{
  const manifest=await this.load(),record=manifest.props[resource];
  if(!record)throw new Error('Missing redesigned weapon material record: '+resource);
  // The prefab's +Y axis points to the staff head. Keep the hand socket and
  // the independently mounted back copy untouched; the elemental FX follow the mesh.
  if(usage==='held'&&record.heldPosition)model.setPosition(...record.heldPosition);
  const report=await this.native.apply(model,{runtimeProfile:'native-kit-v1',materials:record.materials});
  if(record.carryEffect)await this.mist.attach(model,resource,record.carryEffect,record.carryAccent,usage==='held');
  if(report.unmatched.length)throw new Error('Weapon PBR material names do not match '+resource+': '+report.unmatched.join(', '));
  if(resource==='design-w07'&&model.isValid)this.prepareAshBow(model);
  if(usage==='stowed'&&!record.carryEffect&&model.isValid)this.batchFerrules(model);
 }
 private prepareAshBow(model:Node):void {
  const parts=model.getComponentsInChildren(MeshRenderer);
  const string=parts.find(r=>r.node.name==='W07_AuthoredBowString');
  const limbs=parts.find(r=>r.node.name==='Design_W07')?.mesh;
  if(!limbs||!string?.mesh?.struct.morph?.targetNames?.includes('Draw'))return;
  string.getMaterialInstance(0)?.setProperty('albedoScale',new Vec3(2.6,2.6,2.6));
  // Instances share the limb buffers. Leave the imported data and the separate
  // articulated string intact, including when equipping the same model again.
  for(const [i,part] of limbs.renderingSubMeshes.entries()){
   const buffer=part.indexBuffer;
   if(!buffer||WeaponMaterials.preparedBowBuffers.has(buffer)||part.primitiveMode!==gfx.PrimitiveMode.TRIANGLE_LIST)continue;
   const positions=limbs.readAttribute(i,gfx.AttributeName.ATTR_POSITION),indices=limbs.readIndices(i);
   if(!(positions instanceof Float32Array)||!(indices instanceof Uint16Array||indices instanceof Uint32Array)||indices.byteLength!==buffer.size)continue;
   const corrected=ashBowLimbIndices(positions,indices);
   if(corrected)buffer.update(corrected.buffer);
   WeaponMaterials.preparedBowBuffers.add(buffer);
  }
 }
 /** The ferrules move with the same scabbard and share the player's shadow rule.
  * Keep their exact vertices and material in one submission per lighting pass. */
 private batchFerrules(model:Node):void {
  const candidates=model.getComponentsInChildren(MeshRenderer).filter(renderer=>{
   const {node,mesh}=renderer;
   return /(?:^|_)ScabbardFerrule(?:\.\d+)?$/.test(node.name)&&node.active&&renderer.enabled&&
    !node.children.length&&!(renderer instanceof SkinnedMeshRenderer)&&mesh?.struct.primitives.length===1&&
    !!mesh.struct.primitives[0].indexView&&!mesh.struct.dynamic&&!mesh.struct.morph;
  });
  if(candidates.length<2)return;
  const first=candidates[0],base=first.mesh!,node=first.node,material=first.getSharedMaterial(0);
  if(!material||material.effectName!=='builtin-standard'||material.passes[0]?.blendState.targets.some(t=>t.blend))return;
  const group=candidates.filter(renderer=>{
   const other=renderer.node,mesh=renderer.mesh!;
   return other.parent===node.parent&&other.layer===node.layer&&other.position.strictEquals(node.position)&&
    other.rotation.strictEquals(node.rotation)&&other.scale.strictEquals(node.scale)&&renderer.getSharedMaterial(0)===material&&
    renderer.shadowCastingMode===first.shadowCastingMode&&renderer.receiveShadow===first.receiveShadow&&renderer.priority===first.priority&&
    mesh.struct.primitives[0].primitiveMode===base.struct.primitives[0].primitiveMode&&base.validateMergingMesh(mesh);
  });
  if(group.length<2)return;
  const merged=new Mesh();merged.name=node.name+'-Batch';
  try{
   for(const [index,renderer]of group.entries())if(!merged.merge(renderer.mesh!,undefined,index>0)){merged.destroy();return;}
  }catch(error){merged.destroy();console.warn('[WeaponMaterials] Keeping separate scabbard ferrules',error);return;}
  merged.addRef();this.ferruleMeshes.add(merged);first.mesh=merged;
  for(const renderer of group.slice(1))renderer.enabled=false;
 }
 async stowedResource(resource:string):Promise<string>{return (await this.load()).props[resource]?.stowedResource??resource;}
 destroy(){this.mist.destroy();this.native.destroy();for(const mesh of this.ferruleMeshes){mesh.decRef(false);if(mesh.refCount===0)mesh.destroy();}this.ferruleMeshes.clear();}
}
