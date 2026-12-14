import {EffectAsset,JsonAsset,Material,MeshRenderer,Node,Texture2D,utils} from 'cc';
import type {AreaDef} from '../../core/Contracts';
import {riverObstacles} from '../../chapters/chapter-03/data/RiverFields';
import type {MapResources} from './MapResources';
import type {SceneBuilder} from './SceneBuilder';

type Frame=[x:number,y:number,width:number,height:number];
interface Scenery{
 frames:Record<string,Frame>;
 props:[key:string,x:number,y:number,width:number][];
 spans:[key:string,...number[]][];
}
type Load=<T extends Texture2D|JsonAsset|EffectAsset>(path:string,type:new()=>T)=>Promise<T>;

export async function riverbendAssets(base:string,load:Load){
 const vault=base==='expedition/34/';
 const surfaces={
  meadow:'stonebridge-green',gravel:vault?'crypt-fractured-bed':'stonebridge-lane-edge',paving:vault?'crypt-salvaged-flags':'street-setts',
  shore:'stonebridge-shore',barley:'stonebridge-barley',currentMap:vault?'crypt-midnight-bed':'water-v2'
 };
 const texture=(path:string)=>load(path+'/texture',Texture2D);
 const [coverMap,lightMap,sceneryMap,objects,tiles]=await Promise.all([
  texture(base+'layers'),texture(base+'light'),texture((vault?base:'expedition/3/')+'scenery'),load(base+'objects',JsonAsset),
  Promise.all(Object.entries(surfaces).map(async([name,file])=>
   [name,await texture('flat2d/terrain-v1/'+file)] as const))
 ]);
 return {coverMap,lightMap,sceneryMap,layout:objects.json as Scenery,tiles};
}

/** The chart is for navigation only. World-space colour comes from reusable
 * surfaces and a single transparent batch sorted once by contact point. */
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
 // The banks of each span have shared corners even where the walk bends.
 for(const [key,...corners] of layout.spans)quad(layout.frames[key],corners);
 for(const [key,x,y,width] of layout.props){
  const frame=layout.frames[key],half=width*.5/scale,top=y-Math.abs(width)*frame[3]/frame[2]/scale;
  quad(frame,[x-half,top,x+half,top,x-half,y,x+half,y]);
 }
 const mesh=utils.createMesh({positions,uvs,indices},undefined,{calculateBounds:true});
 world.meshes.set('riverbank',mesh);world.materials.set('riverbank',material);
 const node=new Node('Riverbank');world.root.addChild(node);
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
 const [plan,chart,effect,art]=await Promise.all([load(base+'plan',JsonAsset),load(base+'chart/texture',Texture2D),
  load('expedition/3/riverbank',EffectAsset),riverbendAssets(base,load)]);
 const {width,depth}=area;
 if(plan.json.width!==width||plan.json.depth!==depth)throw new Error('河湾地图尺寸与寻路数据不一致');
 const obstacles=riverObstacles(plan.json as Parameters<typeof riverObstacles>[0]);
 return {area:{...area,obstacles},chart,draw(world:SceneBuilder){
  const ground=new Material();ground.initialize({effectAsset:effect});
  world.materials.set('river-floor',ground);
  const x=width/2,z=depth/2;
  const mesh=utils.createMesh({positions:[-x,0,-z,x,0,-z,-x,0,z,x,0,z],
   indices:[0,2,1,1,2,3],uvs:[0,0,1,0,0,1,1,1]},undefined,{calculateBounds:true});
  world.meshes.set('river-floor',mesh);
  const node=new Node('RiverFloor');world.root.addChild(node);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(ground,0);
  drawRiverbend(world,ground,effect,art);
 }};
}
