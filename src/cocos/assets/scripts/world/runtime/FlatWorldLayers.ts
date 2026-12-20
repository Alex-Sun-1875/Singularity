import {viewportMetrics} from '../../platform/ViewportMetrics';
import {gameResources as resources} from '../../shared/assets/GameResources';
import {Camera,Color,EffectAsset,JsonAsset,Material,Mesh,MeshRenderer,Node,Quat,Rect,Size,SpriteFrame,Texture2D,Vec3,Vec4,gfx,geometry,primitives,utils} from 'cc';
import type {SceneBuilder,FlatEnvironmentObject,FlatEnvironmentPatch} from './SceneBuilder';
import {ironwood,mapArtSurface,MAP_ART_SURFACES,MAP_ART_TEXTURE_ROOT,type MapArtSurface,type MapArtProfile} from '../../data/world/MapArt';
import {usesIronwood} from './HighlandWorks';
import {SurfaceMaterials} from './SurfaceMaterials';
import {PaintedTerrainDetails} from './PaintedTerrainDetails';
import {COUNTER_ATLAS,counterGeometry} from './CounterJoinery';
import type {Point,InteractionDef} from '../../core/Contracts';
import type {CinematicForeground} from '../../cinematics/runtime/CinematicBlocking';
import type {GameSession} from '../../core/GameSession';
import {gableFaces,reliefResource} from './TownArchitecture';
import {DOOR_LEAF_ATLAS,TownDoorLeaves} from './TownDoorLeaves';
import {townGround} from '../../data/world/StonebridgeTown';
import {streetBench} from './ThirdCupExterior';
import {dungeonPlan} from '../../data/world/PalaceDungeons';

const ROOM_PLASTER={...MAP_ART_SURFACES.flagstone,resource:MAP_ART_TEXTURE_ROOT+'room-plaster',tileMetres:2};

const ROOM_ROOF={...ROOM_PLASTER,resource:'surfaces/roof-color',tileMetres:2.0};
const reliefSurface=(id:string)=>({...ROOM_PLASTER,resource:reliefResource(id)});
type Art={images:Record<string,{resource:string}>;sprites:Record<string,{image:string;rect:[number,number,number,number]}>;modelDimensions:Record<string,[number,number,number]>;limits:string[]};
const STONEBRIDGE_BUILDINGS:Readonly<Record<string,string>>={
 'S01-T1':'stonebridge-inn','S01-T2':'stonebridge-guild','S01-T3':'stonebridge-smith',
 'S01-T4':'stonebridge-warehouse','S01-T5':'stonebridge-watch','S01-T6':'stonebridge-pavilion',
};
// Static map geometry is visible to both the walking and survey cameras.
// Treasure, waystones and actors have their own live presentation.
export const PAINTED_TERRAIN_LAYER=1<<16;
export const WALKING_VIEW_LAYER=1<<18;
type Previous={enabled:boolean;materials:Material[];cast:number;receive:number;priority:number;layer:number};
type Card={node:Node;fixture?:boolean;shadow?:Node;renderer:MeshRenderer;key:string;opaque:Material;occluder:boolean;fadedOut:boolean;base:Vec3;dimensions:Vec3;sourceRatio?:number;anchorToBase:boolean;reverseRoof:boolean;
 departure?:{material:Material;tint:Color}};
type CardGroup={node:Node;cards:Card[];bounds:geometry.AABB};
type GroundPaint={positions:number[];indices:number[];colors:number[]};

/** Reuses original walk-surface geometry/UVs, replacing environment volumes by
 * painted cutouts. Native unlit, alpha test, instancing and frustum culling own
 * rendering; no navigation, collision, terrain or game-state changes. */
export class FlatWorldLayers {
 // Cutout geometry is independent of its image. Keep the small, finite UV
 // layouts across areas so Cocos can reuse their native instancing buffers.
 private static readonly cardMeshes=new Map<string,Mesh>();
 static releaseMeshes(){for(const mesh of this.cardMeshes.values())mesh.destroy();this.cardMeshes.clear();}
 private previous=new Map<MeshRenderer,Previous>();
 private materials=new Set<Material>();private meshes=new Set<Mesh>();private frames=new Set<SpriteFrame>();private textures=new Set<Texture2D>();
 private textureCache=new Map<string,Promise<Texture2D>>();private spriteMeshes=new Map<string,Mesh>();private spriteMaterials=new Map<string,Material>();private unlitMaterials=new Map<Material,Material>();
 private retained=new Set<MeshRenderer>();private cards:Card[]=[];private unmapped=new Set<string>();
 private conditionalProps:{card:Card;object:InteractionDef;leaveAt?:number}[]=[];
 private cardGroups:CardGroup[]=[];private cullPosition=new Vec3(Infinity,Infinity,Infinity);private cullHeight=-1;private cullAspect=-1;
 private groupBoundsDirty=true;private cullWidth=-1;private cullViewportHeight=-1;private cullProjection=-1;private cullNear=-1;private cullFar=-1;
 private root:Node|null=null;private art:Art|null=null;private disposed=false;private lastRotation=new Quat(0,0,0,0);
 private readonly style:MapArtProfile;
 private surfaceTextures=new Map<string,Texture2D>();private structureMeshes=new Map<string,Mesh>();private structureMaterials=new Map<string,Material>();
 private groundPaint:GroundPaint={positions:[],indices:[],colors:[]};private paintedStructures=0;private groundAccents=0;private lampPools=0;
 private fadedMaterials=new Map<Material,Material>();private lastFocus=new Vec3(Infinity,Infinity,Infinity);
 private lastSubjects?:readonly Point[];
 private readonly fadedFixtures=new Map<Material,Color>();
 private fixtureAlpha=136;
 private readonly occlusionDelta=new Vec3();private readonly playerHead=new Vec3();
 private terrainDetails:PaintedTerrainDetails|null=null;
 private townAtlas:Texture2D|null=null;
 private readonly roomMaterials:Material[]=[];
 private readonly walker=new Vec4(0,0,0,0);
 private roofMaterial:Material|null=null;
 private groundMaterial:Material|null=null;
 constructor(private world:SceneBuilder,private camera:Camera){
  this.style=world.mapArt;
  if(!world.usesSurveyTerrain)for(const r of world.root.getComponentsInChildren(MeshRenderer))this.previous.set(r,{enabled:r.enabled,materials:r.sharedMaterials.slice(),cast:r.shadowCastingMode,receive:r.receiveShadow,priority:r.priority,layer:r.node.layer});
 }
 private texture(path:string):Promise<Texture2D>{
  const key=path+'/texture',cached=this.textureCache.get(key);if(cached)return cached;
  const pending=new Promise<Texture2D>((resolve,reject)=>this.world.loadAsset(key,Texture2D,(error,asset)=>{
   if(error){reject(new Error('Flat world texture '+key+': '+error.message));return;}
   // SurfaceMaterials owns its chapter-wide albedos. Releasing those here
   // invalidates that library's cached objects after the first area change.
   if(!this.disposed&&path.startsWith('flat2d/')&&!this.textures.has(asset)){
    asset.addRef();this.textures.add(asset);
    const tile=[this.style.ground,this.style.road,this.style.grass,this.style.wood,this.style.paving,this.style.water,this.style.groundVariation,ROOM_PLASTER,...Object.values(MAP_ART_SURFACES),...Object.values(townGround)].some(surface=>surface?.resource===path);
    asset.setWrapMode(tile?Texture2D.WrapMode.REPEAT:Texture2D.WrapMode.CLAMP_TO_EDGE,tile?Texture2D.WrapMode.REPEAT:Texture2D.WrapMode.CLAMP_TO_EDGE);
    asset.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
    // Both cameras share this sampler. Enabling a mip filter after loading
    // cannot create the missing levels of a single-level compressed atlas.
    const mip=asset.mipmapLevel>1&&(tile||path===ironwood.resource||path===MAP_ART_TEXTURE_ROOT+'wayside-v1'||path===MAP_ART_TEXTURE_ROOT+'worksite-slate-v1'||path===MAP_ART_TEXTURE_ROOT+'highland-trades'||path.endsWith('-streets')||path===MAP_ART_TEXTURE_ROOT+'gothic-landmarks'||/\/(river|crown|vault)-buildings$/.test(path)||path===MAP_ART_TEXTURE_ROOT+'valley-trees'||path===COUNTER_ATLAS||path===DOOR_LEAF_ATLAS||path===reliefResource(this.world.area.id));
    asset.setMipFilter(mip?Texture2D.Filter.LINEAR:Texture2D.Filter.NONE);if(mip)asset.setAnisotropy(4);
   }resolve(asset);
  }));this.textureCache.set(key,pending);return pending;
 }
 async build():Promise<void>{
  if(this.disposed||this.root)return;
  const neededSurfaces=new Map<string,MapArtSurface>();
  for(const r of this.world.flatMapSurfaces){const s=mapArtSurface(this.style,r.node.name);if(s)neededSurfaces.set(s.resource,s);}
  const loadSurfaces=()=>Promise.all(Array.from(neededSurfaces.keys(),async path=>this.surfaceTextures.set(path,await this.texture(path))));
  if(this.world.area.id==='S01-T1'||dungeonPlan(this.world.area.id)){
   await loadSurfaces();
   if(this.disposed||!this.world.root.isValid)return;
   this.paintWalkSurfaces();
   this.root=new Node('FlatWorldLayers');this.world.root.addChild(this.root);return;
  }
  const json=await new Promise<JsonAsset>((resolve,reject)=>this.world.loadAsset('flat2d/terrain-v1/manifest',JsonAsset,(error,asset)=>error?reject(error):resolve(asset)));
  this.art=json.json as Art;if(!this.art?.sprites?.rocks||(!this.world.usesSurveyTerrain&&!this.world.flatMapSurfaces.length))throw new Error('Missing painted world metadata or walk-surface records');
  const objects=this.world.flatMapObjects;
  const needed=new Set<string>();for(const object of objects){const key=this.spriteFor(object);if(key)needed.add(this.spriteImage(key));}
  const imagesPending=Promise.all(Array.from(needed,async name=>[name,await this.texture(this.art!.images[name].resource)]as const));
  if(this.world.usesSurveyTerrain){
   const images=new Map(await imagesPending);
   if(this.disposed||!this.world.root.isValid)return;
   this.root=new Node('FieldInteractions');this.world.root.addChild(this.root);
   this.paintObjects(images);this.finishGroundPaint();this.groupCards();this.update(this.camera);
   return;
  }
  if(usesIronwood(this.world.terrain))neededSurfaces.set(ironwood.resource,ironwood);
  if(this.world.area.id==='S01')for(const surface of Object.values(townGround))neededSurfaces.set(surface.resource,{key:'earth',resource:surface.resource,tileMetres:surface.metres,tint:'#ffffff'});
  const banks=this.world.terrain.atlasBanks,hasWater=this.world.flatMapPatches.some(p=>p.kind==='water')||!!banks&&!banks.rock;
  if(hasWater)neededSurfaces.set(this.style.water.resource,this.style.water);
  for(const s of [this.style.wood,this.style.paving])neededSurfaces.set(s.resource,s);
  if(this.world.terrain.gorges.length||this.world.terrain.atlasBanks?.rock)neededSurfaces.set(MAP_ART_SURFACES.bedrock.resource,MAP_ART_SURFACES.bedrock);
  if(this.world.roomParts.some(part=>part.surface==='plaster'||part.surface==='ashlar'))
   neededSurfaces.set(ROOM_PLASTER.resource,ROOM_PLASTER);
  if(this.world.roomParts.some(part=>part.surface==='roof'))neededSurfaces.set(ROOM_ROOF.resource,ROOM_ROOF);
  if(this.world.roomParts.some(part=>part.surface==='relief')){
   const relief=reliefSurface(this.world.area.id);neededSurfaces.set(relief.resource,relief);
  }
  const variation=this.style.groundVariation;
  if(variation)neededSurfaces.set(variation.resource,variation);
  const effectPending=variation?new Promise<EffectAsset>((resolve,reject)=>
   this.world.loadAsset(MAP_ART_TEXTURE_ROOT+'painted-ground-v3',EffectAsset,(error,asset)=>error?reject(error):resolve(asset))):undefined;
  const roomEffectPending=neededSurfaces.has(ROOM_ROOF.resource)||this.world.terrain.mineCrossing?new Promise<EffectAsset>((resolve,reject)=>
   this.world.loadAsset(MAP_ART_TEXTURE_ROOT+'room-cutaway',EffectAsset,(error,asset)=>error?reject(error):resolve(asset))):undefined;
  const waterPending=hasWater?new Promise<EffectAsset>((resolve,reject)=>
   this.world.loadAsset(MAP_ART_TEXTURE_ROOT+'highland-water',EffectAsset,(error,asset)=>error?reject(error):resolve(asset))):undefined;
  const counters=counterGeometry(this.world.fittedCounters);
  const counterPending=counters.indices.length?this.texture(COUNTER_ATLAS):undefined;
  const doorPending=STONEBRIDGE_BUILDINGS[this.world.area.id]?this.texture(DOOR_LEAF_ATLAS):undefined;
  const [imageEntries,,groundEffect,counterTexture,roomEffect,doorTexture,waterEffect]=await Promise.all([
   imagesPending,loadSurfaces(),effectPending,counterPending,roomEffectPending,doorPending,waterPending,
  ]);const images=new Map(imageEntries);
  if(this.disposed||!this.world.root.isValid)return;
  this.root=new Node('FlatWorldLayers');this.world.root.addChild(this.root);
  if(groundEffect&&variation){
   const cave=this.world.area.kind==='underground'||this.world.area.id==='S17',town=this.world.area.id==='S01';
   const mat=this.groundMaterial=new Material();
   mat.name='PaintedGroundV3';
   mat.initialize({effectAsset:groundEffect,defines:{USE_CAVE_FLOOR_LIGHT:cave}});
   this.materials.add(mat);
   const ground=this.style.ground;
   const tint=(spec:MapArtSurface)=>{const c=new Color().fromHEX(spec.tint);return new Vec4(c.r/255,c.g/255,c.b/255, c.a/255);};
   const laid=(spec:MapArtSurface)=>spec.key==='cobble'||spec.key==='flagstone'||spec.key==='wood';
   mat.setProperty('baseTexture',this.surfaceTextures.get(ground.resource)!);
   mat.setProperty('variationTexture',this.surfaceTextures.get(variation.resource)!);
   mat.setProperty('baseTint',tint(ground));mat.setProperty('variationTint',tint(variation));
   mat.setProperty('materialScale',new Vec4(1/ground.tileMetres,1/variation.tileMetres,laid(ground)?.12:1.2,laid(variation)?0:1));
   const [exposure,reflected,warmth]=this.style.floorLight??(ground.key==='bedrock'?[1.36,.040,1]:[1.26,.036,1]);
   const caveLight=new Vec4(exposure,reflected,.56,warmth);
   mat.setProperty('groundLight',cave?caveLight:town?new Vec4(1.055,.014,0,0):new Vec4(1.115,.022,0,0));
  }
  this.townAtlas=images.get('stonebridge-streets')??null;
  this.terrainDetails=new PaintedTerrainDetails(this.world,this.root,this.style,this.surfaceTextures,waterEffect);
  for(const r of this.previous.keys())if(r.isValid)r.enabled=false;
  this.paintWalkSurfaces();
  for(const patch of this.world.flatMapPatches)this.patch(patch);
  this.roomJoinery(roomEffect);
  if(doorTexture)this.world.doors=new TownDoorLeaves(this.world.area,this.root,p=>this.world.height(p),
   this.roomMaterial(doorTexture,roomEffect),PAINTED_TERRAIN_LAYER,this.meshes);
  if(counterTexture){
   const mesh=utils.createMesh(counters,undefined,{calculateBounds:true});this.meshes.add(mesh);
   const node=new Node('FittedCounters');this.root.addChild(node);
   this.renderer(node,mesh,this.material(counterTexture,false,true));
  }
  this.terrainDetails.gorges();
  this.terrainDetails.registeredBanks();
  if(this.groundMaterial)this.terrainDetails.furnaceFloor(this.groundMaterial);
  this.terrainDetails.bridges(this.world.terrain.mineCrossing?this.roomMaterial(this.surfaceTextures.get(ironwood.resource),roomEffect):undefined);
  this.terrainDetails.townGrounds();
  this.paintObjects(images);
  this.paintBanks();this.paintLamps();this.finishGroundPaint();
  for(const renderer of this.retained)if(renderer.node.layer!==WALKING_VIEW_LAYER)renderer.node.layer=PAINTED_TERRAIN_LAYER;
  for(const renderer of this.root.getComponentsInChildren(MeshRenderer)){
   if(renderer.node.layer===this.world.root.layer)renderer.node.layer=PAINTED_TERRAIN_LAYER;
  }
  this.groupCards();this.update(this.camera);
 }
 private paintWalkSurfaces(){
  for(const r of this.world.flatMapSurfaces){
   const old=this.previous.get(r);if(!old||!r.isValid)continue;
   r.sharedMaterials.forEach((source,index)=>{if(source)r.setSharedMaterial(this.unlit(source,r.node.name),index);});r.enabled=old.enabled;r.shadowCastingMode=0;r.receiveShadow=0;
   // Transparent map ribbons have region-sized centres. Depth sorting those
   // centres against foot-anchored actors can paint a road over their bodies.
   // Native transparent priority draws map layers first; opaque tall props
   // keep depth-tested occlusion and actor priorities remain unchanged.
   r.priority=r.node.name==='TownSquare'?-98:-100;this.retained.add(r);
  }
 }
 private paintObjects(images:Map<string,Texture2D>){
  const composites=new Set(this.world.flatMapObjects.filter(o=>o.kind==='building'||o.key==='wagon').map(o=>o.node));
  for(const object of this.world.flatMapObjects){
   if(object.node.name==='BridgeRail')continue;
   if(object.kind==='building'&&object.dimensions){
    const p=object.node.position,d=object.dimensions;
    // Shared by the walking and survey cameras. The cool eave shadow reaches
    // beyond the plinth and the tighter contact stays beneath the threshold.
    const shade=this.style.facadeTint?[.034,.048,.09]:[.095,.074,.062];
    this.ellipse(p.x+.29,p.z+.05,d.x*.77,d.z*.75,shade,.31);
    this.ellipse(p.x,p.z,d.x*.63,d.z*.63,shade,.54);
    this.groundAccents+=2;
    if(object.key.startsWith('vault-')){
     // Open stone rooms project a corner towards the walking camera.
     this.ellipse(p.x+d.x*.22,p.z+d.z*.32,d.x*.40,d.z*.38,shade,.51);
     this.groundAccents++;
    }
   }
   if(object.interior==='S01-T1'){
    const bench=streetBench,base=object.node.position;
    this.ellipse(base.x+bench.x,base.z+bench.z,bench.width*.62,bench.depth*.89,[.10,.065,.035],.54);
    this.groundAccents++;
   }
   if(object.kind==='asset'&&this.hasAncestor(object.node,composites))continue;
   if(object.kind==='asset'&&this.insideForge(object))continue;
   const key=this.spriteFor(object);if(key)this.object(object,key,images.get(this.spriteImage(key))!);
  }
 }
 private material(texture?:Texture2D,blend=false,vertexColors=false,cutout=false):Material{
  const m=new Material();m.name='FlatWorld-'+(cutout?'PaintedCutout':blend?'MapOverlay':'MapSurface');
  m.initialize({effectName:'builtin-unlit',technique:blend?1:0,defines:{USE_TEXTURE:!!texture,USE_VERTEX_COLOR:vertexColors,USE_ALPHA_TEST:cutout,ALPHA_TEST_CHANNEL:'a',USE_INSTANCING:cutout},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:!blend}}});
  if(!m.passes.length){m.destroy();throw new Error('Flat world requires bundled builtin-unlit');}
  m.setProperty('mainColor',Color.WHITE);m.setProperty('tilingOffset',new Vec4(1,1,0,0));if(texture)m.setProperty('mainTexture',texture);if(cutout)m.setProperty('alphaThreshold',.12);this.materials.add(m);return m;
 }
 private unlit(source:Material,name:string){
  if(name==='Ground'&&this.groundMaterial)return this.groundMaterial;
  const cached=this.unlitMaterials.get(source);if(cached)return cached;
  const blend=name==='Road'||name==='GrassCover'||name==='TownSquare',vertexColors=blend||name==='RoomFoundationStone'||name==='Ground'&&this.world.area.kind!=='interior',surface=mapArtSurface(this.style,name),texture=surface?this.surfaceTextures.get(surface.resource):source.getProperty('mainTexture')as Texture2D|undefined,m=this.material(texture,blend,vertexColors),tint=source.getProperty('mainColor')as Color|undefined;
  if(tint)m.setProperty('mainColor',tint);
  if(surface){
   // Keep the original collision mesh and metre-based UVs. Only its sampling
   // scale changes to the painted material's authored metres per tile.
   const oldTile=name==='Ground'?SurfaceMaterials.tileMetres(SurfaceMaterials.ground(this.world.area)):name==='RoomFoundationStone'?SurfaceMaterials.tileMetres('cobble'):name==='Road'?SurfaceMaterials.tileMetres(this.world.area.kind==='town'||this.world.area.kind==='underground'?'cobble':'earth'):2;
   const scale=name==='TownSquare'?1:oldTile/surface.tileMetres,paint=new Color().fromHEX(surface.tint);
   // The ground already blends laid stone along the route. This ribbon only
   // adds the surface wear so it can follow the same light as the stone below.
   if(name==='Road'&&this.style.floorLight)paint.a=90;
   m.setProperty('tilingOffset',new Vec4(scale,scale,0,0));m.setProperty('mainColor',paint);
  }
  this.unlitMaterials.set(source,m);return m;
 }
 private renderer(node:Node,mesh:Mesh,material:Material){const r=node.addComponent(MeshRenderer);r.mesh=mesh;r.setSharedMaterial(material,0);r.shadowCastingMode=0;r.receiveShadow=0;return r;}
 private patch(patch:FlatEnvironmentPatch){
  if(patch.kind==='water'){this.terrainDetails!.water(patch);return;}
  const source=patch.node,d=source.worldScale,surface=this.style.paving,texture=patch.kind==='rug'?undefined:this.surfaceTextures.get(surface.resource),tile=surface.tileMetres;
  const geometry=primitives.plane({width:d.x,length:d.z,widthSegments:1,lengthSegments:1});geometry.uvs=geometry.uvs!.map((v,i)=>v*(i%2?d.z:d.x)/tile);
  const mesh=utils.createMesh(geometry,undefined,{calculateBounds:true});this.meshes.add(mesh);const node=new Node('FlatPatch:'+source.name);this.root!.addChild(node);node.layer=source.layer;
  node.setWorldPosition(source.worldPosition.x,source.worldPosition.y+d.y/2+.003,source.worldPosition.z);node.setWorldRotation(source.worldRotation);
  const m=this.material(texture);m.setProperty('mainColor',new Color().fromHEX(patch.kind==='rug'?patch.color:surface.tint));this.renderer(node,mesh,m);
 }
 private spriteImage(key:string):string{
  return this.art!.sprites[key].image;
 }
 private spriteFor(object:FlatEnvironmentObject):string|null{
  const key=object.key;let sprite=key;
  if(object.streetHouse||this.world.area.id==='S01'&&object.interior)return null; // Both cameras see the model.
  if(object.kind==='building'&&this.world.area.kind==='underground'&&key==='ruin')sprite='crypt-ruin';
  else if(object.kind==='building')sprite=['house','inn','workshop','barn','mill'].includes(key)?'house':key;
  else if((this.world.area.id==='S01'||STONEBRIDGE_BUILDINGS[this.world.area.id])&&(key==='crate'||key==='chest'))sprite=key==='crate'?'town-freight-box':'town-strongbox';
  else if(key==='tree'&&this.world.area.id==='S01'&&!object.decorative)sprite='town-orchard';
  else if(key==='tree'&&this.world.area.campaignRegion==='R2')sprite='pine';
  else if(key==='tree'){const seed=Math.abs(Math.round(object.node.worldPosition.x*7+object.node.worldPosition.z*11));sprite=this.world.area.palette==='forest'?(seed%3?'birch':'oak'):['oak','birch','pine'][seed%3];}
  else if(/^rocks-\d/.test(key))sprite='rocks-'+String.fromCharCode(97+parseInt(key.slice(6),10)%(object.decorative&&object.terrainRole!=='framing'?6:4));
  else if(key.startsWith('grass-'))sprite=(this.style.family==='reed-marsh'?'reed-':'grass-')+(parseInt(key.slice(6),10)%2?'b':'a');
  else if(key.startsWith('fern-'))sprite='fern-'+(parseInt(key.slice(5),10)%2?'b':'a');
  if(!this.art?.sprites[sprite]){this.unmapped.add(key);return null;}return sprite;
 }
 private hasAncestor(node:Node,roots:Set<Node>){for(let p=node.parent;p&&p!==this.world.root;p=p.parent)if(roots.has(p))return true;return false;}
 private insideForge(object:FlatEnvironmentObject){const p=object.node.worldPosition;return this.world.flatMapObjects.some(o=>(o.key==='forge'||o.key==='smithy-hearth')&&o.dimensions&&Math.abs(p.x-o.node.worldPosition.x)<o.dimensions.x/2&&Math.abs(p.z-o.node.worldPosition.z)<o.dimensions.z/2);}
 private object(object:FlatEnvironmentObject,key:string,texture:Texture2D){
  const p=object.node.worldPosition.clone(),scale=object.node.worldScale,native=this.art!.modelDimensions[object.key]??[1,1,1],d=object.dimensions?.clone()??new Vec3(native[0]*scale.x,native[1]*scale.y,native[2]*scale.z);
  if(object.centered)p.y-=d.y/2;
  if(key==='signpost'){d.x=.95;d.z=.35;d.y=1.9;p.y=this.world.height(p);}
  if(object.node.name==='BridgeRail'){d.y=.85;p.y=this.world.height(p)+.02;}
  if(key==='gem-samples'||key==='forge-tongs'){
   const [x,y,w,h]=this.art!.sprites[key].rect,meshData=primitives.plane({width:d.x,length:d.z,widthSegments:1,lengthSegments:1});
   meshData.uvs=meshData.uvs!.map((uv,i)=>i%2?(y+uv*h)/texture.height:(x+uv*w)/texture.width);
   const mesh=utils.createMesh(meshData,undefined,{calculateBounds:true});this.meshes.add(mesh);
   const node=new Node('CounterSample:'+key);this.root!.addChild(node);node.setWorldPosition(p);
   this.renderer(node,mesh,this.material(texture,false,false,true));return;
  }
  if(key==='stone-wall'){this.wall(object,p,d);return;}
  if(object.interaction){
   const o=object.interaction,rect=this.art!.sprites[key].rect;
   const conditional=o.departAfterInspect!==undefined||!!o.eventId||o.action.startsWith('highland_')||o.action==='pet_journey'||o.action==='growing_rematch';
   const card=this.card(p,d,key,texture,rect[3]/rect[2],false,false,this.world.fixtureTint(p));
   card.fixture=true;card.occluder=d.y>1.25;
   if(conditional){
    // No shadow or symbol in the permanent survey while the quest is hidden.
    const post=key.endsWith('-direction')||key.endsWith('-banner');
    card.shadow=this.world.presentation.fixtureShadow(this.root!,p,post?.38:d.x*.57,post?.32:d.z*.58);
    card.shadow.active=card.node.active=false;
    this.conditionalProps.push({card,object:o});
   }else{
    // Keep the contact shadow under small, low scenery and inside its outline.
    if(d.y<=1)this.ellipse(p.x,p.z,d.x*.43,d.z*.46,[.105,.08,.059],.24);
    else this.ellipse(p.x+.13,p.z-.1,d.x*.62,d.z*.66,[.105,.08,.059],.39);
    this.groundAccents++;
    if(key==='slate-lamp'||key==='slate-cook'||key==='slate-lectern'||key==='slate-board'||key==='slate-tools'){
     const glow=key==='slate-cook'?1.56:1.06;
     this.ellipse(p.x,p.z+.26,glow,glow*.85,[1,.48,.13],.14);this.lampPools++;
    }
   }
   return;
  }
  if(object.kind!=='building'&&!['grass-a','grass-b','fern-a','fern-b','reed-a','reed-b','lantern','candlestick','books','bowl','jug','highland-ferry'].includes(key)&&p.y-this.world.height(p)<.4){
   this.ellipse(p.x,p.z,Math.min(8,d.x*.48),Math.min(7,d.z*.48),[.12,.115,.09],.18);this.groundAccents++;
  }
  if(key.startsWith('gothic-')){
   // Carry the shadow past the base of the steps, with reflected light
   // limited to the braziers and crystal setting.
   this.ellipse(p.x+.48,p.z+.52,d.x*.68,d.z*.67,[.078,.066,.092],.39);
   if(key==='gothic-orrery')this.ellipse(p.x,p.z+d.z*.36,3.28,2.72,[.34,.8,.82],.22);
   if(key==='gothic-throne'||key==='gothic-chancery')for(const side of [-1,1])
    this.ellipse(p.x+d.x*.23*side,p.z+d.z*.41,1.86,1.54,[1,.56,.18],.24);
  }
  if(key.startsWith('crown-detail-')&&key!=='crown-detail-banner'){
   const span=key==='crown-detail-brazier'?3.2:key==='crown-detail-lamp'?2.6:1.45;
   this.ellipse(p.x,p.z,span,span,[1,.47,.13],.24);
   this.ellipse(p.x,p.z,span*.56,span*.56,[1,.64,.25],.22);
   this.lampPools++;
  }
  if(key.startsWith('crown-night-')){
   // Baked into the existing ground batch. Lanterns light only the sill
   // and the first few stones, leaving the main route free of orange haze.
   const forge=key==='crown-night-forge',front=p.z+d.z*.49;
   const twin=['crown-night-gate','crown-night-archive','crown-night-prison','crown-night-treasury','crown-night-hall','crown-night-store'].includes(key);
   const offset=forge?.18:key==='crown-night-house'?.14:0;
   for(const at of twin?[-.23,.18]:[offset]){
    const x=p.x+d.x*at,span=forge?3.5:twin?1.75:Math.min(2.3,d.x*.42);
    this.ellipse(x,front,span*1.4,span,[1,.4,.075],forge?.32:.16);
    this.ellipse(x,front,span*.71,span*.51,[1,.63,.17],forge?.36:.19);
    this.lampPools++;
   }
  }
  if(key==='vault-kitchen')this.ellipse(p.x-d.x*.18,p.z+d.z*.37,2.6,1.85,[1,.50,.14],.27);
  if(key==='vault-furnace'||key==='crown-forge')this.ellipse(p.x+1,p.z+d.z*.42,4.5,3.4,[1,.48,.105],.34);
  if(key==='vault-mirror')this.ellipse(p.x,p.z+d.z*.37,3.3,2.8,[.26,.88,.79],.18);
  if(key==='smithy-hearth')this.ellipse(p.x,p.z+.65,d.x*.55,d.z*.85,[1,.49,.13],.23);
  if(key==='highland-ferry'){
   const rect=this.art!.sprites[key].rect;
   this.card(p,d,key,texture,rect[3]/rect[2]);return;
  }
  if(object.kind==='building'||object.kind==='structure'&&object.node.name.startsWith('Landmark:')&&key!=='lantern'){
   // Furnished vaults include their own cutaway floor and stone sill.
   if(key==='crypt-ruin')this.foundation(object,p,d);
   const tint=this.style.facadeTint;
   this.card(p,d,key,texture,undefined,true,object.node.forward.z>0,tint?new Color().fromHEX(tint):undefined);return;
  }
  // These paintings already contain their three-quarter perspective. Keep
  // their source aspect on a facing card instead of projecting them a second
  // time onto XZ or stretching each axis to a full world-space bounding box.
  if(key.startsWith('counter-')||['red-flask','blue-flask','linen-rolls','town-strongbox','town-freight-box','dried-herbs','table','round-table','wagon','apothecary','jewel-bench','smithy-hearth'].includes(key)){
   const rect=this.art!.sprites[key].rect;
   const tint=this.style.fixtures&&(key==='table'||key==='wagon')?this.world.fixtureTint(p):undefined;
   this.card(p,d,key,texture,rect[3]/rect[2],false,false,tint);return;
  }
  if(['books','bowl','jug','candlestick'].includes(key)&&p.y-this.world.height(p)>.35&&this.world.flatMapObjects.some(o=>{
   if(o.key!=='table'&&o.key!=='round-table')return false;
   const q=o.node.worldPosition,s=o.node.worldScale,n=this.art!.modelDimensions[o.key];return !!n&&Math.abs(p.x-q.x)<=n[0]*s.x/2&&Math.abs(p.z-q.z)<=n[2]*s.z/2;
  }))p.y=this.world.height(p)+.45;
  if(key==='wood-fence'){
   const axis=d.x>=d.z?'x':'z',length=d[axis],count=Math.max(1,Math.ceil(length/2.5));
   for(let i=0;i<count;i++){const offset=new Vec3(axis==='x'?(i+.5)/count*length-length/2:0,0,axis==='z'?(i+.5)/count*length-length/2:0);Vec3.transformQuat(offset,offset,object.node.worldRotation);const q=p.clone().add(offset),size=d.clone();size[axis]=length/count;size.y=Math.min(1.8,Math.max(.7,size.y));this.card(q,size,key,texture);}return;
  }
  if((key==='rocks'||key.startsWith('rocks-'))&&Math.max(d.x,d.z)>4){
   const nx=Math.max(1,Math.ceil(d.x/3)),nz=Math.max(1,Math.ceil(d.z/3));
   for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){const q=new Vec3(p.x+(x+.5)/nx*d.x-d.x/2,0,p.z+(z+.5)/nz*d.z-d.z/2);q.y=this.world.height(q)-.04;const variant='rocks-'+String.fromCharCode(97+(x*3+z+Math.abs(Math.round(p.x+p.z)))%4),rect=this.art!.sprites[variant].rect;this.card(q,new Vec3(d.x/nx,Math.min(d.y,3.2),d.z/nz),variant,texture,rect[3]/rect[2]);}return;
  }
  const natural=key==='town-orchard'||key==='wayside-verge'||key.startsWith('edge-')||key.startsWith('rocks-')||/^(?:grass|fern|reed)-/.test(key)||key==='shipwreck',rect=this.art!.sprites[key].rect;
  // A painted cask or crate contains its own top face. Projecting ground
  // depth a second time cuts its front edge off at the terrain plane.
  const standing=['crate','barrel','chest','stool','lantern','firepit'].includes(key)&&p.y-this.world.height(p)<.2;
  const tint=standing&&this.style.fixtures&&key!=='lantern'?this.world.fixtureTint(p):undefined;
  this.card(p,d,key,texture,natural||standing?rect[3]/rect[2]:undefined,false,false,tint);
 }
 private foundation(object:FlatEnvironmentObject,base:Vec3,dimensions:Vec3){
  // The original building collider remains solid. Its low stone footprint is
  // still legible when the large painted roof/wall fades out in front of us.
  const {x:w,z:d}=dimensions,thickness=.38,height=object.key==='ruin'?.8:.6;
  for(const side of [-1,1])for(const axis of ['x','z']as const){
   const offset=new Vec3(axis==='x'?side*(w/2-thickness/2):0,0,axis==='z'?side*(d/2-thickness/2):0);Vec3.transformQuat(offset,offset,object.node.worldRotation);const p=base.clone().add(offset);p.y=this.world.height(p);
   this.wall(object,p,axis==='x'?new Vec3(thickness,height,d):new Vec3(w,height,thickness));
  }
 }
 /** Batch fitted joinery in world space. The same surfaces appear on the survey camera. */
 /** Shift a retained district without rebuilding world-space mesh buffers. */
 relocate(){this.groupBoundsDirty=true;}
 cutaway(interior:string|undefined){
  for(const card of this.cards)if(card.key.startsWith('stonebridge-')&&Object.values(STONEBRIDGE_BUILDINGS).includes(card.key))
   card.node.active=card.key!==STONEBRIDGE_BUILDINGS[interior??''];
 }
 roomWalker(x:number,z:number){
  const origin=this.world.root.worldPosition,worldX=x+origin.x,worldZ=z+origin.z,worldY=this.world.height({x,z})+origin.y+.98;
  if(!this.roomMaterials.length||this.walker.w===1&&Math.abs(this.walker.x-worldX)+Math.abs(this.walker.z-worldZ)+Math.abs(this.walker.y-worldY)<.01)return;
  this.walker.set(worldX,worldY,worldZ,1);
  for(const material of this.roomMaterials)material.setProperty('walker',this.walker);
 }
 private roomMaterial(texture?:Texture2D,effect?:EffectAsset,roof=false){
  if(!effect)return this.material(texture,false,true);
  const material=new Material();material.initialize({effectAsset:effect,defines:{FADE_ROOF:roof}});this.materials.add(material);
  if(texture)material.setProperty('mainTexture',texture);
  if(!roof)this.roomMaterials.push(material);
  return material;
 }
 private roomJoinery(roomEffect?:EffectAsset){
  if(!this.world.roomParts.length)return;
  for(const o of this.world.area.obstacles)if(o.kind==='desk'||o.kind==='counter'||o.kind==='shelf'){
   this.ellipse(o.x,o.z,o.width*.56,o.depth*.85,[.12,.10,.08],.26);this.groundAccents++;
  }
  const cube=primitives.box(),v=new Vec3(),normal=new Vec3();
  for(const surface of ['wood','stone','ashlar','plaster','plain','roof','relief'] as const){
   const texture=surface==='wood'?this.style.wood:surface==='stone'?this.style.paving:surface==='plaster'||surface==='ashlar'?ROOM_PLASTER:surface==='roof'?ROOM_ROOF:surface==='relief'?reliefSurface(this.world.area.id):undefined;
   const geometry={positions:[] as number[],uvs:[] as number[],colors:[] as number[],indices:[] as number[]};
   for(const part of this.world.roomParts){
    if(part.surface!==surface)continue;
    const first=geometry.positions.length/3,d=part.node.worldScale,color=part.color,box=part.node.name==='GableInfill'?gableFaces:cube;
    for(let i=0;i<box.positions.length;i+=3){
     v.set(box.positions[i],box.positions[i+1],box.positions[i+2]);Vec3.transformMat4(v,v,part.node.worldMatrix);geometry.positions.push(v.x,v.y,v.z);
     const nx=box.normals![i],ny=box.normals![i+1],tile=texture?.tileMetres??1,uv=i/3*2;
     if(surface==='relief')geometry.uvs.push(box.uvs![uv],box.uvs![uv+1]);
     else geometry.uvs.push(box.uvs![uv]*(Math.abs(nx)>.5?d.z:d.x)/tile,box.uvs![uv+1]*(Math.abs(ny)>.5?d.z:d.y)/tile);
     normal.set(nx,ny,box.normals![i+2]);Vec3.transformQuat(normal,normal,part.node.worldRotation);
     const shade=normal.y>.5?1:normal.x>.5?.83:.91;
     geometry.colors.push(color.r*shade/255,color.g*shade/255,color.b*shade/255,1);
    }
    for(const index of box.indices!)geometry.indices.push(first+index);
   }
   if(!geometry.indices.length)continue;
   const mesh=utils.createMesh(geometry,undefined,{calculateBounds:true});this.meshes.add(mesh);
   const node=new Node('RoomFabric:'+surface);this.root!.addChild(node);
   const tex=texture&&this.surfaceTextures.get(texture.resource);
   const roof=surface==='roof'&&!!roomEffect,material=this.roomMaterial(tex,roomEffect,roof);
   const renderer=this.renderer(node,mesh,material);
   if(roof)this.world.addOccludingRoof(renderer,material);
  }
 }
 private wall(object:FlatEnvironmentObject,base:Vec3,dimensions:Vec3){
  // A low cutaway prism retains the wall's real yaw and thickness. Unlike a
  // facing paper strip its ends join correctly around doorways and corners.
  const height=Math.min(dimensions.y,this.world.area.kind==='interior'?1.35:1.6),w=Math.max(.18,dimensions.x),d=Math.max(.18,dimensions.z),key=[w,height,d].join(',');
  let mesh=this.structureMeshes.get(key);
  if(!mesh){const g=primitives.box({width:w,height,length:d}),normals=g.normals!,tile=this.style.paving.tileMetres;g.colors=[];
   for(let i=0;i<normals.length;i+=3){const nx=Math.abs(normals[i]),ny=Math.abs(normals[i+1]),vertex=i/3;g.uvs![vertex*2]*=(nx>.5?d:w)/tile;g.uvs![vertex*2+1]*=(ny>.5?d:height)/tile;const shade=normals[i+1]>.5?1:normals[i+2]>.5?.82:normals[i]<-.5?.76:.9;g.colors.push(shade,shade,shade,1);}
   mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);this.structureMeshes.set(key,mesh);
  }
  let m=this.structureMaterials.get('wall');if(!m){m=this.material(this.surfaceTextures.get(this.style.paving.resource),false,true);m.setProperty('mainColor',new Color().fromHEX(this.style.propTints.stone));this.structureMaterials.set('wall',m);}
  const node=new Node('PaintedStructure:Wall');this.root!.addChild(node);node.layer=object.node.layer;node.setWorldPosition(base.x,base.y+height/2,base.z);node.setWorldRotation(object.node.worldRotation);this.renderer(node,mesh,m);this.paintedStructures++;
  this.ellipse(base.x,base.z,w/2+.22,d/2+.22,[.12,.115,.09],.2,object.node.worldRotation);this.groundAccents++;
 }
 private ellipse(x:number,z:number,rx:number,rz:number,color:number[],alpha:number,rotation?:Quat){
  if(rx<.04||rz<.04)return;
  const g=this.groundPaint,start=g.positions.length/3,segments=16;
  const vertex=(px:number,pz:number,a:number)=>{g.positions.push(px,this.world.height({x:px,z:pz})+.047,pz);g.colors.push(color[0],color[1],color[2],a);};
  vertex(x,z,alpha);
  for(const radius of [.55,1])for(let j=0;j<segments;j++){const a=j*Math.PI*2/segments,offset=new Vec3(Math.cos(a)*rx*radius,0,Math.sin(a)*rz*radius);if(rotation)Vec3.transformQuat(offset,offset,rotation);vertex(x+offset.x,z+offset.z,radius===1?0:alpha*.65);}
  for(let j=0;j<segments;j++){const next=(j+1)%segments;g.indices.push(start,start+1+next,start+1+j);const a=start+1+j,b=start+1+next,c=a+segments,d=b+segments;g.indices.push(a,b,c,b,d,c);}
 }
 private paintBanks(){
  for(const water of this.world.terrain.waters){
   if(water.banks)continue; // The town has a continuous surveyed shore material.
   // Shallow damp marks cross the existing shoreline. The water's depth test
   // hides submerged parts; no new bank, blocker or traversable ledge is added.
   for(let side=0;side<4;side++){const horizontal=side%2===0,length=horizontal?water.width:water.depth;
    for(let along=.4;along<length;along+=1.1){const wobble=Math.sin(along*2.3+side)*.12,x=water.x+(horizontal?along-water.width/2:(side===1?1:-1)*(water.width/2+.16+wobble)),z=water.z+(horizontal?(side===0?1:-1)*(water.depth/2+.16+wobble):along-water.depth/2);
     this.ellipse(x,z,horizontal?.85:.5,horizontal?.5:.85,[.23,.28,.22],.24);this.groundAccents++;
    }
   }
  }
 }
 private paintLamps(){
  const room=this.world.area;
  if(room.kind==='underground'||room.id==='S17')return; // The stone itself receives light from the oil lamps.
  if(STONEBRIDGE_BUILDINGS[room.id]){
   const x=-room.width*.29,z=-room.depth/2+.52;
   const slant=Quat.fromEuler(new Quat(),0,19,0);
   this.ellipse(x+.58,z+1.93,1.21,2.29,[1,.85,.60],.19,slant);
  }
  const used:Vec3[]=[],composites=new Set(this.world.flatMapObjects.filter(o=>o.kind==='building'||o.key==='wagon').map(o=>o.node));
  for(const source of this.world.practicalSources){const p=source.node.worldPosition;
   const object=this.world.flatMapObjects.find(o=>o.node===source.node);if(object&&(this.hasAncestor(object.node,composites)||this.insideForge(object)))continue;
   if(used.some(q=>Vec3.distance(q,p)<1.2))continue;used.push(p.clone());
   const radius=source.kind==='firepit'?2:source.kind==='candlestick'?.72:1.15;
   // Static unlit scenery receives a soft painted pool. Native flame particles
   // and the existing light budget still own motion and character lighting.
   this.ellipse(p.x,p.z,radius,radius,[1,.65,.27],source.kind==='firepit'?.16:.13);this.lampPools++;
  }
 }
 private finishGroundPaint(){
  const g=this.groundPaint;if(!g.indices.length)return;
  const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);const node=new Node('PaintedGroundContacts');this.root!.addChild(node);node.layer=this.world.root.layer;
  const r=this.renderer(node,mesh,this.material(undefined,true,true));r.priority=-90;
 }
 private card(base:Vec3,dimensions:Vec3,key:string,texture:Texture2D,sourceRatio?:number,anchorToBase=false,reverseRoof=false,light?:Color){
  const finish=light?key+'-'+light.toHEX():key;
  let mesh=this.spriteMeshes.get(key),material=this.spriteMaterials.get(finish);
  if(!mesh){
   const rect=this.art!.sprites[key].rect,frame=new SpriteFrame();frame.reset({texture,rect:new Rect(...rect),originalSize:new Size(rect[2],rect[3])});frame.packable=false;this.frames.add(frame);
   const uv=frame.uv,uvs=[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7],uv[2],uv[3]],layout=uvs.join(',');mesh=FlatWorldLayers.cardMeshes.get(layout);
   if(!mesh){const geometry=primitives.quad();geometry.uvs=uvs;mesh=utils.createMesh(geometry,undefined,{calculateBounds:true});FlatWorldLayers.cardMeshes.set(layout,mesh);}
   this.spriteMeshes.set(key,mesh);
  }
  if(!material){material=this.material(texture,false,false,true);const tint=(key.startsWith('edge-')||key==='wayside-verge')?(/grass|fern|reed|verge/.test(key)?this.style.propTints.foliage:this.style.propTints.stone):key==='rocks'||key.startsWith('rocks-')?this.style.propTints.stone:['oak','birch','pine','grass-a','grass-b','fern-a','fern-b','reed-a','reed-b'].includes(key)?this.style.propTints.foliage:['house','wood-fence','wagon'].includes(key)?this.style.propTints.timber:undefined;if(tint)material.setProperty('mainColor',new Color().fromHEX(tint));if(light)material.setProperty('mainColor',light);this.spriteMaterials.set(finish,material);}
  const node=new Node('PaintedWorld:'+key);this.root!.addChild(node);node.layer=WALKING_VIEW_LAYER;const renderer=this.renderer(node,mesh,material);
  const occluder=anchorToBase||['oak','birch','pine','pillar','town-orchard','apothecary','smithy-hearth','jewel-bench'].includes(key)||key.startsWith('rocks-')&&dimensions.y>.8;
  const card:Card={node,renderer,key,opaque:material,occluder,fadedOut:false,base,dimensions,sourceRatio,anchorToBase,reverseRoof};
  this.cards.push(card);return card;
 }
 /** Lay the existing painted cutouts over their real ground footprints for the
  * survey camera. The walking camera keeps its own facing and culling. */
 surveyLandmarks(layer:number):()=>void{
  const root=new Node('SurveyLandmarks');this.world.root.addChild(root);
  const batches=new Map<Material,{positions:number[];uvs:number[];indices:number[]}>();
  const meshes:Mesh[]=[];
  for(const card of this.cards){
   if(card.shadow)continue;
   const {base,dimensions:d,key}=card;
   const canopy=key.startsWith('market-');
   const roofKey=canopy?'roof-'+key:this.townAtlas&&(key.startsWith('stonebridge-')||key.startsWith('town-'))?'town-roof-'+key.slice(key.indexOf('-')+1):'';
   const roof=this.art!.sprites[roofKey],rect=(roof??this.art!.sprites[key]).rect;
   const opaque=roof&&!canopy?(this.roofMaterial??=this.material(this.townAtlas!,false,false,true)):card.opaque;
   const width=Math.max(.1,d.x)*(roof?1.035:1),depth=card.anchorToBase?d.z*(roof?1.035:1):Math.min(Math.max(d.z,d.y*.65),width*rect[3]/rect[2]);
   const z0=base.z-depth/2,z1=base.z+depth/2,x0=base.x-width/2,x1=base.x+width/2;
   // Put symbols above their terrain. Taller landmarks cover smaller details.
   const y=base.y+Math.max(.1,d.y)+.06;
   let batch=batches.get(opaque);
   if(!batch){batch={positions:[],uvs:[],indices:[]};batches.set(opaque,batch);}
   const i=batch.positions.length/3;
   batch.positions.push(x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0);
   const texture=opaque.getProperty('mainTexture')as Texture2D;
   const u=rect[0]/texture.width,v=rect[1]/texture.height,u1=(rect[0]+rect[2])/texture.width,v1=(rect[1]+rect[3])/texture.height;
   if(roof&&!canopy&&card.reverseRoof)batch.uvs.push(u1,v,u1,v1,u,v1,u,v);
   else batch.uvs.push(u,v1,u,v,u1,v,u1,v1);
   batch.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  for(const [material,geometry]of batches){
   const node=new Node('SurveySymbols');root.addChild(node);node.layer=layer;
   const mesh=utils.createMesh(geometry,undefined,{calculateBounds:true});meshes.push(mesh);this.renderer(node,mesh,material);
  }
  return ()=>{root.active=false;root.destroy();for(const mesh of meshes)mesh.destroy();};
 }
 private groupCards(){
  const groups=new Map<string,CardGroup>();
  for(const card of this.cards){
   const key=`${Math.floor(card.base.x/8)},${Math.floor(card.base.z/8)}`;let group=groups.get(key);
   if(!group){const node=new Node('PaintedCardGroup:'+key);node.layer=WALKING_VIEW_LAYER;this.root!.addChild(node);group={node,cards:[],bounds:new geometry.AABB()};groups.set(key,group);}
   // Group transforms remain identity; only these presentation nodes move.
   group.node.addChild(card.node);if(card.shadow){group.node.addChild(card.shadow);card.shadow.layer=WALKING_VIEW_LAYER;}group.cards.push(card);
  }
  this.cardGroups=Array.from(groups.values());this.groupBoundsDirty=true;
 }
 private cullCards(rotationChanged:boolean){
  const position=this.camera.node.worldPosition,camera=this.camera.camera,viewport=viewportMetrics.windowSize;
  if(!rotationChanged&&!this.groupBoundsDirty&&Vec3.squaredDistance(position,this.cullPosition)<.0625&&Math.abs(this.camera.orthoHeight-this.cullHeight)<.05&&camera.aspect===this.cullAspect&&viewport.width===this.cullWidth&&viewport.height===this.cullViewportHeight&&this.camera.projection===this.cullProjection&&this.camera.near===this.cullNear&&this.camera.far===this.cullFar)return false;
  if(rotationChanged||this.groupBoundsDirty){
   const right=this.camera.node.right,up=this.camera.node.up,min=new Vec3(),max=new Vec3();
   for(const group of this.cardGroups){
    min.set(Infinity,Infinity,Infinity);max.set(-Infinity,-Infinity,-Infinity);
    for(const card of group.cards){
     const p=card.node.worldPosition,s=card.node.worldScale;
     const x=(Math.abs(right.x*s.x)+Math.abs(up.x*s.y))/2,y=(Math.abs(right.y*s.x)+Math.abs(up.y*s.y))/2,z=(Math.abs(right.z*s.x)+Math.abs(up.z*s.y))/2;
     // A two-metre apron keeps cards active before they can enter the view,
     // covering the sub-quarter-metre culling cadence and hit-camera motion.
     min.x=Math.min(min.x,p.x-x-2);min.y=Math.min(min.y,p.y-y-2);min.z=Math.min(min.z,p.z-z-2);
     max.x=Math.max(max.x,p.x+x+2);max.y=Math.max(max.y,p.y+y+2);max.z=Math.max(max.z,p.z+z+2);
    }
    geometry.AABB.fromPoints(group.bounds,min,max);
   }
   this.groupBoundsDirty=false;
  }
  // Component updates precede the render scene's camera update. Refresh its
  // public frustum here rather than testing against the previous frame.
  camera.update();
  let visibilityChanged=false;
  for(let i=0;i<this.cardGroups.length;i++){const group=this.cardGroups[i],active=geometry.intersect.aabbFrustum(group.bounds,camera.frustum)!==0;if(group.node.active!==active){group.node.active=active;visibilityChanged=true;}}
  this.cullPosition.set(position);this.cullHeight=this.camera.orthoHeight;this.cullAspect=camera.aspect;this.cullWidth=viewport.width;this.cullViewportHeight=viewport.height;this.cullProjection=this.camera.projection;this.cullNear=this.camera.near;this.cullFar=this.camera.far;
  return visibilityChanged;
 }
 private fadeDeparture(card:Card,remaining:number){
  // The shared atlas and occlusion materials still serve other fixtures.
  if(!card.departure){
   const material=this.material(card.opaque.getProperty('mainTexture')as Texture2D,true);
   card.departure={material,tint:(card.opaque.getProperty('mainColor')as Color).clone()};
   card.renderer.setSharedMaterial(material,0);
  }
  const {material,tint}=card.departure,opacity=remaining/.5;
  tint.a=Math.round((card.fadedOut?this.fixtureAlpha:255)*opacity);
  material.setProperty('mainColor',tint);
  card.shadow?.setScale(card.dimensions.x*.57*opacity,1,card.dimensions.z*.58*opacity);
 }
 /** Native frustum culling/instancing handles the active groups. Ordinary camera
  * following does not rebuild geometry; only its view rotation updates cards. */
 update(camera?:Camera,foreground?:CinematicForeground,game?:GameSession){
  if(camera)this.camera=camera;if(this.disposed||!this.root)return;
  const rotation=this.camera.node.worldRotation,changed=!Quat.equals(rotation,this.lastRotation);if(changed)this.lastRotation.set(rotation);
  const right=this.camera.node.right,up=this.camera.node.up;
  if(changed){const bias=this.camera.node.forward.clone().multiplyScalar(-.035),upXZ2=up.x*up.x+up.z*up.z;
  for(let i=0;i<this.cards.length;i++){
   const card=this.cards[i];
   const d=card.dimensions,foot=Math.abs(up.x)*d.x+Math.abs(up.z)*d.z;let w=Math.max(.08,Math.abs(right.x)*d.x+Math.abs(right.z)*d.z),h=Math.max(.08,Math.abs(up.y)*d.y+foot),anchor=card.anchorToBase?h/2:(h-foot)/2;
   const contact=card.base.clone();
   if(card.anchorToBase){
    // The cutout already contains the roof and the side wall. Keep its native
    // aspect and fit it within the projected footprint and height budget.
    const rect=this.art!.sprites[card.key].rect,ratio=rect[3]/rect[2];
    h=Math.max(.08,Math.min(w*ratio,Math.abs(up.y)*d.y+.60*foot));
    w=h/ratio;anchor=h/2;
   }else if(card.sourceRatio){
    // Uniformly fit low art inside the projected width and a low-object
    // height envelope. Its painted perspective already supplies depth; using
    // the full ground span again makes a table several metres tall.
    const limit=card.key==='town-orchard'?d.y:Math.abs(up.y)*d.y+.4*foot;
    h=Math.max(.08,Math.min(w*card.sourceRatio,limit));w=h/card.sourceRatio;
    anchor=h/2;
   }
   // Put the front edge of a low prop over the near side of its shadow.
   // Re-sample the ground here so the bottom stays on a slope. Leave
   // elevated monuments and objects resting on furniture at their own base.
   if((card.anchorToBase||card.fixture&&d.y<=1)&&upXZ2>.001&&contact.y-this.world.height(contact)<.4){
    const advance=foot*(card.anchorToBase?.38:.17)/upXZ2;
    contact.x-=up.x*advance;contact.z-=up.z*advance;
    contact.y=this.world.height(contact);
   }
   if(card.key==='apothecary'||card.key==='smithy-hearth'||card.key==='jewel-bench'){
    // Stand the painted elevation upright. A camera-tilted hutch leans back
    // through the plaster and loses its top shelf to the wall's depth buffer.
    if(card.key==='smithy-hearth'){
     // The bottom of the cutout is the anvil at the front of the firebed.
     // Place it on that edge and keep the chimney within its physical height.
     h=Math.min(h,Math.abs(up.y)*d.y);w=h/card.sourceRatio!;
     if(upXZ2>.001){const advance=.4*foot/upXZ2;contact.x-=up.x*advance;contact.z-=up.z*advance;}
    }
    const front=this.camera.node.forward,vertical=h/Math.max(.1,up.y);
    const zMin=contact.z-Math.abs(right.z)*w/2,southWall=-this.world.area.depth/2+.65;
    const clearance=front.z<-.01?Math.max(0,(southWall-zMin)/-front.z):0;
    contact.y+=vertical/2;
    contact.subtract(Vec3.multiplyScalar(new Vec3(),front,clearance)).add(bias);
    card.node.setPosition(contact);card.node.setRotationFromEuler(0,Math.atan2(-front.x,-front.z)*180/Math.PI,0);
    card.node.setScale(w,vertical,1);continue;
   }
   const p=contact.add(Vec3.multiplyScalar(new Vec3(),up,anchor)).add(bias);card.node.setPosition(p);card.node.setWorldRotation(rotation);card.node.setScale(w,h,1);
  }
  }
  let visibilityChanged=this.cullCards(changed);
  if(game)for(const prop of this.conditionalProps){
   const {node,shadow,fadedOut}=prop.card;
   if(!node.parent?.activeInHierarchy)continue;
   let active=game.interactionVisible(prop.object);
   // Only a rescue seen in this scene gets a short hold. Reloading a cleared
   // site starts with an inactive card and must never replay the departure.
   if(!active&&node.active&&prop.object.departAfterInspect){
    prop.leaveAt??=game.state.time+prop.object.departAfterInspect;
    const remaining=prop.leaveAt-game.state.time;
    active=remaining>0;
    if(active&&remaining<.5)this.fadeDeparture(prop.card,remaining);
   }
   if(active!==node.active){node.active=active;visibilityChanged=true;}
   if(shadow)shadow.active=active&&!(foreground&&fadedOut);
  }
  // Only the blended copies change while the camera eases in and out.
  // Unobstructed copies of the same landmark keep their original material.
  const subjects=foreground?.members;
  const alpha=foreground?Math.round(255*(1-foreground.opacity)):136;
  if(alpha!==this.fixtureAlpha){
   this.fixtureAlpha=alpha;
   for(const [material,tint] of this.fadedFixtures){
    tint.a=alpha;material.setProperty('mainColor',tint);
   }
  }
  const focus=this.world.root.getChildByName('player')?.worldPosition;
  if(!focus&&!subjects?.length)return;
  if(!changed&&!visibilityChanged&&subjects===this.lastSubjects&&(!focus||Vec3.squaredDistance(focus,this.lastFocus)<.0025))return;
  if(focus){this.lastFocus.set(focus);this.playerHead.set(focus.x,focus.y+1,focus.z);}
  this.lastSubjects=subjects;
  const heads=subjects?.length?subjects.map(p=>new Vec3(p.x,this.world.height(p)+1,p.z)):undefined;
  const headCount=heads?.length??1;
  const forward=this.camera.node.forward;
  // Indexed loops avoid the per-card iterator results emitted by the Web
  // transpiler; reuse scratch storage for this frame's occlusion checks.
  for(let i=0;i<this.cards.length;i++){
   const card=this.cards[i];
   if(card.departure||!(card.occluder||card.fixture&&heads||card.fadedOut)||!card.node.activeInHierarchy)continue;
   let obscures=false;
   for(let j=0;j<headCount&&!obscures;j++){
    const delta=Vec3.subtract(this.occlusionDelta,heads?heads[j]:this.playerHead,card.node.worldPosition),x=Vec3.dot(delta,right),y=Vec3.dot(delta,up);
    // The head sample can clear a camera-facing wall while the body still
    // intersects it. Include the legs down to the ankle on tall facades.
    const clearance=card.anchorToBase&&card.dimensions.y>2 ? .8*Math.abs(forward.y) : 0;
    const behind=Vec3.dot(delta,forward)+clearance>.05;
    const size=card.node.scale;
    if(card.fixture&&heads){
     // Project the whole figure from its feet to the top of the painted
     // head. A roof corner can cover the hands even when the face is clear.
     const feet=y-up.y;
     obscures=Vec3.dot(delta,forward)-forward.y>.05&&Math.abs(x)<size.x/2+.45
      &&feet<size.y/2&&feet+1.8>-size.y/2;
    }
    else if(card.fixture)obscures=card.occluder&&behind&&Math.abs(x)<size.x*.32&&Math.abs(y)<size.y*.46;
    else{
     const halfWidth=card.anchorToBase?size.x*.46:size.x/2+.3;
     obscures=behind&&Math.abs(x)<halfWidth&&y>-size.y/2-.3&&y<size.y/2+.45;
    }
   }
   if(card.shadow)card.shadow.active=!(foreground&&obscures);
   if(obscures===card.fadedOut)continue;card.fadedOut=obscures;
   if(obscures){
    let faded=this.fadedMaterials.get(card.opaque);
    if(!faded){
     faded=this.material(card.opaque.getProperty('mainTexture')as Texture2D,true);
     const tint=(card.opaque.getProperty('mainColor')as Color).clone();
     tint.a=card.fixture?this.fixtureAlpha:card.anchorToBase?76:58;
     if(card.fixture)this.fadedFixtures.set(faded,tint);
     faded.setProperty('mainColor',tint);this.fadedMaterials.set(card.opaque,faded);
    }
    card.renderer.setSharedMaterial(faded,0);card.renderer.priority=-20;
   }
   else{card.renderer.setSharedMaterial(card.opaque,0);card.renderer.priority=0;}
  }
 }
 inspect(){return{mode:'painted-terrain-v1',ready:!!this.root?.isValid&&!this.disposed,area:this.world.area.id,width:this.world.area.width,depth:this.world.area.depth,terrainFamily:this.style.family,terrainDetails:this.terrainDetails?.inspect(),entranceClusters:this.world.flatEntranceClusters,fadedOccluders:this.cards.filter(c=>c.fadedOut).length,groundSurface:this.style.ground.key,roadSurface:this.style.road.key,groundTileMetres:this.style.ground.tileMetres,paintedStructures:this.paintedStructures,groundContacts:this.groundAccents,localLampPools:this.lampPools,hiddenEnvironmentRenderers:Array.from(this.previous.keys()).filter(r=>r.isValid&&!r.enabled).length,originalVolumeRenderersVisible:Array.from(this.previous.keys()).filter(r=>r.isValid&&r.enabled&&!this.retained.has(r)).length,retainedTexturedWalkSurfaces:this.retained.size,paintedCutouts:this.cards.length,footprintCutouts:0,aspectLockedCutouts:this.cards.filter(c=>!!c.sourceRatio).length,unmappedSourceKeys:Array.from(this.unmapped),artLimits:this.art?.limits??[]};}
 destroy(){
  if(this.disposed)return;this.disposed=true;this.terrainDetails?.destroy();this.terrainDetails=null;if(this.root?.isValid){this.root.active=false;this.root.destroy();}
  for(const[r,old]of this.previous)if(r.isValid){r.sharedMaterials=old.materials;r.enabled=old.enabled;r.shadowCastingMode=old.cast;r.receiveShadow=old.receive;r.priority=old.priority;r.node.layer=old.layer;}
  for(const mesh of this.meshes)mesh.destroy();for(const m of this.materials)m.destroy();for(const f of this.frames)f.destroy();for(const t of this.textures)t.decRef();
  this.previous.clear();this.cards=[];this.cardGroups=[];this.root=null;
 }
}
