import {Color,Material,MeshRenderer,Node,Texture2D,Vec3,gfx,utils} from 'cc';
import {LocalMapCapture} from '../../navigation/runtime/LocalMapCapture';
import {dungeonPlan} from '../../data/world/PalaceDungeons';
import {HouseGeometry} from './HouseGeometry';
import {PAINTED_TERRAIN_LAYER,WALKING_VIEW_LAYER} from './FlatWorldLayers';
import type {SceneBuilder} from './SceneBuilder';

/** The walk view uses the original three-quarter paintings. From above the
 * furnishings read as the stone, wood or iron surfaces on their real footprints. */
export async function mountDungeonRelic(world:SceneBuilder,id:string,lampAt:(x:number,y:number,z:number)=>number){
 const plan=dungeonPlan(id);
 if(!plan)return;
 const load=(name:string)=>new Promise<Texture2D>((resolve,reject)=>
  world.loadAsset('flat2d/terrain-v1/'+name+'/texture',Texture2D,(err,texture)=>err?reject(err):resolve(texture)));
 const [stone,relic,furniture,desk]=await Promise.all([
  load('dungeon-masonry'),load('dungeon-relic-'+plan.kind),load('dungeon-furnishings-'+plan.kind),
  plan.id==='U1-08-D'?load('dungeon-furnishings-command'):undefined
 ]);
 if(!world.root.isValid)return;
 const material=(name:string,texture:Texture2D,cutout:boolean)=>{
  const m=new Material();
  m.initialize({effectName:'builtin-unlit',defines:{USE_TEXTURE:true,USE_VERTEX_COLOR:true,USE_ALPHA_TEST:cutout,ALPHA_TEST_CHANNEL:'a'},
   states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:true}}});
  m.setProperty('mainTexture',texture);m.setProperty('mainColor',Color.WHITE);
  if(cutout)m.setProperty('alphaThreshold',.30);
  world.materials.set(name,m);return m;
 };
 const mount=(name:string,layer:number,data:Parameters<typeof utils.createMesh>[0],finish:Material)=>{
  const mesh=utils.createMesh(data,undefined,{calculateBounds:true});world.generatedMeshes.add(mesh);
  const node=new Node(name);world.root.addChild(node);node.layer=layer;
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(finish,0);
  return node;
 };
 const painted=(name:string,x:number,y:number,z:number,size:number,u0:number,u1:number,finish:Material)=>{
  const half=size/2;
  // Sample both ends of each painted object in the same room light as its plinth.
  const tint=(height:number)=>{
   const lamp=lampAt(x,height,z);
   return [Math.min(1,.96+.14*lamp),Math.min(1,.92+.12*lamp),.81+.09*lamp,1];
  };
  const foot=tint(y),upper=tint(y+size*.76);
  const node=mount(name,WALKING_VIEW_LAYER,{positions:[-half,0,0,half,0,0,half,size,0,-half,size,0],
   indices:[0,1,2,0,2,3],uvs:[u0,1,u1,1,u1,0,u0,0],colors:[...foot,...foot,...upper,...upper]},finish);
  node.setPosition(x,y,z);
  const p=node.worldPosition;
  // Fixed underground walking-camera axes; preserve the painted perspective.
  node.lookAt(new Vec3(p.x-15,p.y-19.35,p.z-18));
 };
 const stonework=()=>new HouseGeometry<number>(undefined,0,0,0,0,1,{tiles:[2,3,2],splitAt:Infinity,rows:4});
 const stoneFinish=material('DungeonDaisStone',stone,false);
 const {x,z,width,depth}=plan.relic,ground=world.height(plan.relic),base=stonework();
 base.box(0,0,0,width,.20,depth,1,0x96949e);
 base.box(0,.20,0,width-.18,.28,depth-.14,4,0xaca49b);
 base.floor(0,0,width-.20,depth-.14,.49,plan.kind==='mirror'?6:11);
 mount('RelicDais',PAINTED_TERRAIN_LAYER,base.data,stoneFinish).setPosition(x,ground,z);
 painted('DungeonRelic:'+plan.kind,x,ground+.46,z,plan.kind==='command'?5.55:5.25,0,1,material('DungeonReliquary',relic,true));
 const furnitureFinish=material('DungeonSideFurnishings',furniture,true);
 const chart=stonework();
 for(const [i,detail] of plan.details.entries()){
  const location=detail.furnishing;
  if(!location)continue;
  const ledger=i===1&&desk?material('DungeonLedger',desk,true):undefined;
  const y=world.height(location),surface=ledger?12:plan.kind==='mirror'?6:plan.kind==='armory'&&i===0?1:12;
  chart.box(location.x,y+.06,location.z,location.width,.56,location.depth,surface);
  painted('DungeonFurniture:'+i,location.x,y+.03,location.z,location.width*1.20,i/2,(i+1)/2,ledger??furnitureFinish);
 }
 mount('SurveyFurnishings',LocalMapCapture.landmarkLayer,chart.data,stoneFinish);
}
