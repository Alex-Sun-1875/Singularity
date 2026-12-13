import {EffectAsset,JsonAsset,Material,MeshRenderer,Node,Texture2D,utils} from 'cc';
import type {SceneBuilder} from './SceneBuilder';

type Frame=[x:number,y:number,width:number,height:number];
interface Scenery{
 frames:Record<string,Frame>;
 props:[key:string,x:number,y:number,width:number][];
 spans:[key:string,...number[]][];
}
type Load=<T extends Texture2D|JsonAsset|EffectAsset>(path:string,type:new()=>T)=>Promise<T>;

export async function riverbendAssets(base:string,load:Load){
 const surfaces={
  meadow:'stonebridge-green',gravel:'stonebridge-lane-edge',paving:'street-setts',
  shore:'stonebridge-shore',barley:'stonebridge-barley',currentMap:'water-v2'
 };
 const texture=(path:string)=>load(path+'/texture',Texture2D);
 const [coverMap,lightMap,sceneryMap,objects,tiles]=await Promise.all([
  texture(base+'layers'),texture(base+'light'),texture(base+'scenery'),load(base+'objects',JsonAsset),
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
