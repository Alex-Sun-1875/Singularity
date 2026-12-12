import {Asset,EffectAsset,Material,Mesh,Node,SkinnedMeshRenderer,sys} from 'cc';
import {loadBundleWithDependencies} from '../../shared/assets/AssetBundles';

type Piece={renderer:SkinnedMeshRenderer;slot:number;material:Material};
type Batch={node:Node;renderer:SkinnedMeshRenderer;mesh:Mesh};
type ClothingShadowAssets={mesh:Mesh;effect:EffectAsset};
const SHADOW_PARTS=new Set(['arms_Male_Ranger_Arms_Bracer','body_Male_Ranger_Body','body_Male_Ranger_Body_Belt_1','body_Male_Ranger_Body_Belt_2',
 'feet_Male_Ranger_Feet_Boots','legs_Male_Ranger_Legs','pauldrons_Male_Ranger_Acc_Pauldron'].map(name=>'raphael_native_'+name));

/** Merge only opaque, identically shaded clothing driven by the same skeleton.
 * Native Mesh.merge copies the original attributes and offsets indices. No
 * texture atlas, simplification, shader replacement or animation change. */
export class HeroBodyBatches {
 private sources:SkinnedMeshRenderer[]=[];
 private batches:Batch[]=[];
 private shadow?:{node:Node;renderer:SkinnedMeshRenderer;assets:ClothingShadowAssets;material:Material};
 private disposed=false;
 private batched=false;
 private ids=new WeakMap<object,number>();private nextId=0;
 private id(value:object){let id=this.ids.get(value);if(id===undefined){id=++this.nextId;this.ids.set(value,id);}return id;}
 private value(value:any):any {
  if(value instanceof Asset)return {asset:this.id(value)};
  if(Array.isArray(value)||ArrayBuffer.isView(value))return Array.from(value as any,v=>this.value(v));
  if(value&&typeof value==='object')return Object.fromEntries(['x','y','z','w','r','g','b','a'].filter(k=>typeof value[k]==='number').map(k=>[k,value[k]]));
  return value;
 }
 private materialKey(material:Material){
  const effect=material.effectAsset;
  if(!effect||material.effectName!=='builtin-standard'||material.passes[0]?.blendState.targets.some(t=>t.blend))return;
  return JSON.stringify({effect:this.id(effect),technique:material.technique,passes:material.passes.map(pass=>pass.hash),
   properties:effect.techniques[material.technique].passes.map((pass,index)=>Object.fromEntries(Object.keys(pass.properties??{}).map(key=>[key,this.value(material.getProperty(key,index))])))});
 }
 static async loadClothingShadow():Promise<ClothingShadowAssets|undefined>{
  if(!sys.isMobile)return;
  try{
   const bundle=await loadBundleWithDependencies('actor-raphael'),path='hero-clothing-shadow';
   const load=<T extends Asset>(name:string,type:new(...args:any[])=>T)=>new Promise<T>((resolve,reject)=>
    bundle.load(name,type,(error,asset)=>error?reject(error):resolve(asset)));
   const meshes=bundle.getDirWithPath(path,Mesh);
   if(meshes.length!==1)throw new Error('Expected one hero clothing shadow mesh');
   const [mesh,effect]=await Promise.all([load(meshes[0].path,Mesh),load(path,EffectAsset)]);
   return {mesh,effect};
  }catch(error){
   console.warn('[HeroBodyBatches] Using original clothing shadows',error);
   return undefined;
  }
 }
 prepare(model:Node,shadowAssets?:ClothingShadowAssets):void {
  if(this.disposed||this.batches.length)return;
  const groups=new Map<string,Piece[]>();
  const candidates=model.getComponentsInChildren(SkinnedMeshRenderer).filter(r=>r.enabled&&r.node.activeInHierarchy&&r.skeleton&&r.skinningRoot&&r.mesh&&!r.mesh.struct.morph&&!r.mesh.struct.dynamic&&/^raphael_native_(arms|body|feet|legs|pauldrons)_/.test(r.node.name));
  for(const renderer of candidates){
   const mesh=renderer.mesh!,materials=mesh.struct.primitives.map((_,slot)=>renderer.getSharedMaterial(slot));
   const keys=materials.map(material=>material&&this.materialKey(material));if(keys.some(key=>!key))continue;
   const n=renderer.node,p=n.position,q=n.rotation,s=n.scale;
   for(let slot=0;slot<mesh.struct.primitives.length;slot++){
    const primitive=mesh.struct.primitives[slot],layout=primitive.vertexBundelIndices.map(i=>mesh.struct.vertexBundles[i].attributes);
    const key=JSON.stringify([keys[slot],layout,primitive.primitiveMode,this.id(renderer.skeleton!),this.id(renderer.skinningRoot!),this.id(n.parent!),n.layer,p.x,p.y,p.z,q.x,q.y,q.z,q.w,s.x,s.y,s.z,renderer.shadowCastingMode,renderer.receiveShadow]);
    const group=groups.get(key)??[];group.push({renderer,slot,material:materials[slot]!});groups.set(key,group);
   }
  }
  const affected=new Set(Array.from(groups.values()).filter(g=>g.length>1).flatMap(g=>g.map(p=>p.renderer)));
  if(!affected.size)return;
  try{
   for(const group of groups.values()){
    const pieces=group.filter(p=>affected.has(p.renderer));if(!pieces.length)continue;
    const source=pieces[0].renderer,mesh=new Mesh();mesh.name='HeroClothingBatch';mesh.addRef();
    const node=new Node('HeroClothingBatch');node.active=false;node.layer=source.node.layer;source.node.parent!.addChild(node);node.setRTS(source.node.rotation,source.node.position,source.node.scale);
    const renderer=node.addComponent(SkinnedMeshRenderer);this.batches.push({node,renderer,mesh});
    let first=true;
    for(const piece of pieces){
     const original=piece.renderer.mesh!,struct=JSON.parse(JSON.stringify(original.struct)) as Mesh.IStruct;
     struct.primitives=[struct.primitives[piece.slot]];
     struct.vertexBundles=struct.primitives[0].vertexBundelIndices.map(i=>struct.vertexBundles[i]);
     struct.primitives[0].vertexBundelIndices=struct.vertexBundles.map((_,i)=>i);
     const part=new Mesh();part.reset({struct,data:original.data});
     try{if(!mesh.merge(part,undefined,!first))throw new Error('Hero mesh layouts cannot be merged');}finally{part.destroy();}
     first=false;
    }
    renderer.mesh=mesh;renderer.skeleton=source.skeleton;renderer.skinningRoot=source.skinningRoot;
    renderer.setSharedMaterial(pieces[0].material,0);renderer.shadowCastingMode=source.shadowCastingMode;renderer.receiveShadow=source.receiveShadow;
   }
   this.sources=Array.from(affected);
   for(const source of this.sources)source.node.on(Node.EventType.ACTIVE_IN_HIERARCHY_CHANGED,this.sync,this);
   if(shadowAssets)this.prepareShadow(shadowAssets);
   this.sync();
  }catch(error){this.destroy();console.warn('[HeroBodyBatches] Keeping separate clothing renderers',error);}
 }
 private prepareShadow(assets:ClothingShadowAssets):void {
  const source=this.sources[0];
  const names=new Set(this.sources.map(renderer=>renderer.node.name));
  // A different outfit or a partially visible batch must keep its own casters.
  if(names.size!==SHADOW_PARTS.size||!Array.from(SHADOW_PARTS).every(name=>names.has(name))
   ||this.sources.some(r=>r.skeleton!==source.skeleton||r.skinningRoot!==source.skinningRoot||r.node.parent!==source.node.parent
    ||!r.node.position.equals(source.node.position)||!r.node.rotation.equals(source.node.rotation)||!r.node.scale.equals(source.node.scale)
    ||r.shadowCastingMode!==1))return;
  const node=new Node('HeroClothingShadow'),material=new Material();
  node.active=false;
  try{
   node.layer=source.node.layer;source.node.parent!.addChild(node);node.setRTS(source.node.rotation,source.node.position,source.node.scale);
   material.initialize({effectAsset:assets.effect});
   const renderer=node.addComponent(SkinnedMeshRenderer);
   renderer.mesh=assets.mesh;renderer.skeleton=source.skeleton;renderer.skinningRoot=source.skinningRoot;
   renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=1;renderer.receiveShadow=0;
   assets.mesh.addRef();assets.effect.addRef();
   this.shadow={node,renderer,assets,material};
   for(const batch of this.batches)batch.renderer.shadowCastingMode=0;
  }catch(error){
   node.destroy();material.destroy();
   console.warn('[HeroBodyBatches] Using original clothing shadows',error);
  }
 }
 private sync(){
  if(this.disposed)return;
  const visible=this.sources.every(source=>source.isValid&&source.node.activeInHierarchy);
  if(visible===this.batched)return;this.batched=visible;
  for(const source of this.sources)if(source.isValid)source.enabled=!visible;
  for(const batch of this.batches)if(batch.node.isValid)batch.node.active=visible;
  if(this.shadow)this.shadow.node.active=visible;
 }
 destroy(){
  if(this.disposed)return;this.disposed=true;
  for(const source of this.sources){if(!source.isValid)continue;source.node.off(Node.EventType.ACTIVE_IN_HIERARCHY_CHANGED,this.sync,this);source.enabled=true;}this.sources=[];
  for(const {node,renderer,mesh}of this.batches){if(node.isValid){node.active=false;renderer.mesh=null;renderer.skeleton=null;renderer.skinningRoot=null;node.destroy();}mesh.decRef(false);if(mesh.refCount===0)mesh.destroy();}this.batches=[];
  if(this.shadow){
   const {node,renderer,assets,material}=this.shadow;this.shadow=undefined;
   if(node.isValid){node.active=false;renderer.mesh=null;renderer.skeleton=null;renderer.skinningRoot=null;node.destroy();}
   material.destroy();assets.mesh.decRef();assets.effect.decRef();
  }
 }
}
