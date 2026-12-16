import {Color,EffectAsset,JsonAsset,Material,MeshRenderer,Node,Texture2D,utils} from 'cc';
import type {AreaDef} from '../../core/Contracts';
import {riverObstacles} from '../../data/chapters/chapter-03/RiverFields';
import type {MapResources} from './MapResources';
import {PAINTED_TERRAIN_LAYER} from './FlatWorldLayers';
import type {SceneBuilder} from './SceneBuilder';

type Frame=[x:number,y:number,width:number,height:number];
interface Scenery{
 frames:Record<string,Frame>;
 props:[key:string,x:number,y:number,width:number][];
 spans:[key:string,...number[]][];
 belowDeck?:string[];
}
type Load=<T extends Texture2D|JsonAsset|EffectAsset>(path:string,type:new()=>T)=>Promise<T>;

export async function riverbendAssets(base:string,load:Load){
 const vault=base==='expedition/34/';
 // Use the edge-joined copies from bake-material-study.py for continuous fields.
 // The original town overlays have cut edges.
 const common='flat2d/terrain-v1/',joined='expedition/surfaces/';
 const surfaces={
  ...(vault?{}:{meadow:common+'stonebridge-green',shore:joined+'stonebridge-shore',barley:joined+'stonebridge-barley'}),
  gravel:vault?joined+'crypt-fractured-bed':common+'stonebridge-lane-edge',
  paving:vault?joined+'crypt-salvaged-flags':common+'street-setts',
  currentMap:vault?base+'chasm':common+'water-v2'
 };
 const texture=(path:string)=>load(path+'/texture',Texture2D);
 const [coverMap,lightMap,sceneryMap,objects,tiles]=await Promise.all([
  texture(base+'layers'),texture(base+'light'),texture((vault?base:'expedition/3/')+'scenery'),load(base+'objects',JsonAsset),
  Promise.all(Object.entries(surfaces).map(async([name,file])=>
   [name,await texture(file)] as const))
 ]);
 return {coverMap,lightMap,sceneryMap,layout:objects.json as Scenery,tiles};
}

/** Both the world camera and the one-shot map camera see this terrain layer. */
export function drawRiverbend(world:SceneBuilder,ground:Material,effect:EffectAsset,assets:Awaited<ReturnType<typeof riverbendAssets>>){
 const {coverMap,lightMap,sceneryMap,layout,tiles}=assets;
 ground.setProperty('coverMap',coverMap);
 ground.setProperty('lightMap',lightMap);
 for(const [name,tile] of tiles)ground.setProperty(name,tile);
 const material=new Material();
 material.initialize({effectAsset:effect,technique:1});
 material.setProperty('sceneryMap',sceneryMap);
 const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
 const scale=world.area.width/768;
 const quad=([u,v,w,h]:Frame,points:number[])=>{
  const n=positions.length/3;
  for(let i=0;i<4;i++){
   const x=(points[i*2]-384)*scale,z=(points[i*2+1]-256)*scale;
   positions.push(x,world.height({x,z})+.012,z);
   uvs.push((u+(i%2)*w)/sceneryMap.width,(v+(i>=2?h:0))/sceneryMap.height);
  }
  indices.push(n,n+2,n+1,n+1,n+2,n+3);
 };
 const prop=([key,x,y,width]:Scenery['props'][number])=>{
  const frame=layout.frames[key],half=width*.5/scale,top=y-Math.abs(width)*frame[3]/frame[2]/scale;
  quad(frame,[x-half,top,x+half,top,x-half,y,x+half,y]);
 };
 // The cliff shelves sit behind the stone parapet. Keep their original
 // contact points for navigation and keep all the scenery in one draw.
 const below=layout.belowDeck;
 if(below)for(const item of layout.props)if(below.includes(item[0]))prop(item);
 for(const [key,...corners] of layout.spans)quad(layout.frames[key],corners);
 for(const item of layout.props)if(!below?.includes(item[0]))prop(item);
 const mesh=utils.createMesh({positions,uvs,indices},undefined,{calculateBounds:true});
 world.meshes.set('riverbank',mesh);world.materials.set('riverbank',material);
 const node=new Node('Riverbank');node.layer=PAINTED_TERRAIN_LAYER;world.root.addChild(node);
 const renderer=node.addComponent(MeshRenderer);
 // Render decks and paving before the transparent travel runes (-6, -5).
 renderer.priority=-90;renderer.mesh=mesh;renderer.setSharedMaterial(material,0);
 return material;
}

/** Stream one field inside the ordinary journey's resource scope. */
export async function prepareRiverField(area:AreaDef,key:string,resources:MapResources){
 const base='expedition/'+key+'/';
 const load:Load=(name,type)=>new Promise((resolve,reject)=>
  resources.load(area.id,name,type,(error,asset)=>error||!asset?reject(error??new Error(name)):resolve(asset)));
 const [plan,effect,art]=await Promise.all([load(base+'plan',JsonAsset),
  load('expedition/3/riverbank',EffectAsset),riverbendAssets(base,load)]);
 const {width,depth}=area;
 if(plan.json.width!==width||plan.json.depth!==depth)throw new Error('河湾地图尺寸与寻路数据不一致');
 const obstacles=riverObstacles(plan.json as Parameters<typeof riverObstacles>[0]);
 return {area:{...area,obstacles},draw(world:SceneBuilder){
  const ground=new Material();ground.initialize({effectAsset:effect,defines:{USE_SUNKEN_VAULT:key==='34'}});
  drawPaintedFloor(world,ground);
  drawRiverbend(world,ground,effect,art);
 }};
}

export async function prepareVisit(area:AreaDef,style:string,resources:MapResources){
 const path='expedition/interiors/'+style+'/texture';
 const texture=await new Promise<Texture2D>((resolve,reject)=>resources.load(area.id,path,Texture2D,
  (error,asset)=>error||!asset?reject(error??new Error(path)):resolve(asset)));
 return {area,draw(world:SceneBuilder){
  const ground=new Material();
  ground.initialize({effectName:'builtin-unlit',defines:{USE_TEXTURE:true}});
  ground.setProperty('mainTexture',texture);
  if(area.id.startsWith('room-F'))ground.setProperty('mainColor',new Color(164,171,201));
  else if(area.id.startsWith('room-U'))ground.setProperty('mainColor',new Color(200,205,221));
  drawPaintedFloor(world,ground);
 }};
}

function drawPaintedFloor(world:SceneBuilder,ground:Material){
  world.materials.set('river-floor',ground);
  const x=world.area.width/2,z=world.area.depth/2;
  const mesh=utils.createMesh({positions:[-x,0,-z,x,0,-z,-x,0,z,x,0,z],
   indices:[0,2,1,1,2,3],uvs:[0,0,1,0,0,1,1,1]},undefined,{calculateBounds:true});
  world.meshes.set('river-floor',mesh);
  const node=new Node('RiverFloor');node.layer=PAINTED_TERRAIN_LAYER;world.root.addChild(node);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(ground,0);
}
