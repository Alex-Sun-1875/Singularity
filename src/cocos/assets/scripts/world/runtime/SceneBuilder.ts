import {Asset,EffectAsset,type Camera} from 'cc';
import {gameResources} from '../../shared/assets/GameResources';
import type {MapResources} from './MapResources';
import {Node,Mesh,MeshRenderer,MeshCollider,Material,Vec3,Vec4,Color,Quat,utils,primitives,BoxCollider,Collider,PhysicsSystem,geometry,Texture2D,math,DirectionalLight,PointLight,gfx,director} from 'cc';
import type {AreaDef,InteractionDef,Point,Obstacle,WorldQuery,Building} from '../../core/Contracts';
import {playableExits} from '../../data/journey/ChapterJourney';
import {planWalkingRoads,roadSamples} from './WalkingRoads';
import {groundNoise as paintedField,groundVariation} from './GroundVariation';
import {planEdgeDressing} from './EdgeDressing';
import {Navigation} from '../../navigation/runtime/Navigation';
import {enemyHurtRadius} from '../../combat/common/EnemyCombat';
import {getTerrain,TerrainDef,BridgeDef,gorgeEdge,waterX,waterInset} from './Terrain';
import {SurfaceMaterials} from './SurfaceMaterials';
import {withTangents} from '../../actors/runtime/MeshTangents';
import {EnvironmentAssets,PropSize} from './EnvironmentAssets';
import {FlatWorldLayers,PAINTED_TERRAIN_LAYER,WALKING_VIEW_LAYER} from './FlatWorldLayers';
import {COUNTER_ATLAS,counterGeometry,type FittedCounter} from './CounterJoinery';
import {buildTownArchitecture,gableFaces,reliefResource,type RoomSurface} from './TownArchitecture';
import {DOOR_LEAF_ATLAS,TownDoorLeaves} from './TownDoorLeaves';
import {houseFabric} from '../../data/world/StonebridgeInteriors';
import {AREAS} from '../../data/world/WorldData';
import {PALACE_ATLAS,palaceGeometry,cavernPassageGeometry} from './PalaceArchitecture';
import {PALACE_SITES,PALACE_SCALE} from '../../data/world/PalaceSites';
import {UNDERGROUND_ACCESS} from '../../data/world/UndergroundAccess';
import {bellSluiceGeometry,undergroundAccessGeometry} from './UndergroundAccessArt';
import {UNDERCITY_PASSAGES} from '../../data/world/UndercityPassages';
import {dungeonElevation,dungeonPlan} from '../../data/world/PalaceDungeons';
import {chasmHaze} from './DungeonChasmHaze';
import {DUNGEON_ATLAS,dungeonGeometry,isEarlyCavern,usesCavernLamps,cavernLight,cavernShell,cavernLampStands} from './DungeonScenery';
import {mountDungeonRelic} from './DungeonRelics';
import {HOUSE_ATLAS,houseExterior,houseInterior,streetHouse} from './StonebridgeHouseArt';
import {INN_EXTERIOR_ATLAS,innDoorLeaves,streetBench,thirdCupCutaway,thirdCupExterior} from './ThirdCupExterior';
import {INN_ATLAS,innBoard,thirdCupGeometry} from './ThirdCupInn';
import {townFooting,TOWN_FLOOR_RISE} from './DoorThreshold';
import {LocalMapCapture} from '../../navigation/runtime/LocalMapCapture';
import {RoofOcclusion} from './RoofOcclusion';
import {getMapArt} from '../../data/world/MapArt';
import {courtOffsetZ,stonebridgeOutbuildings,streetHouses,marketStalls,type StreetHouse} from '../../data/world/StonebridgeTown';
import {interactionArt} from '../../data/world/InteractionArt';
import {highlandProp,highlandSites} from '../../data/world/HighlandSites';
import {regionalFacades} from '../../data/world/RegionalArchitecture';
import {mineTracks} from './HighlandWorks';
import {CACHE_DRESSING,INN_OPENING,ScenePlacement} from '../../data/world/SceneDressing';
import {EnvironmentPresentation,type PracticalSource} from './EnvironmentPresentation';
import {planExitSigils,type PortalMount,type PortalPlacementReport} from '../../portals/runtime/PortalPlacement';
import {isEarlyStateProp} from '../../campaign/common/EarlyChapterState';

const VISIBILITY_GROUP=2;
const COUNTER_ROWS:Readonly<Record<string,number>>={supplies:0,mira:1,jeweler:3};
const colors={grass:'#73916f',forest:'#426c56',dirt:'#947b63',stone:'#a4b1ba',darkStone:'#596b79',wood:'#64503c',timber:'#414c55',roof:'#9ba8b5',teal:'#315e68',brass:'#c9ae7b',water:'#3c7285',cave:'#536779',linen:'#d8d8ca'};
const rgb=(s:string)=>new Color().fromHEX(s);
const noise=(a:number,b:number)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n);};
const OCCLUSION_CELL_SIZE=2;
const OCCLUSION_BOX_MARGIN=.1;
/** Presentation metadata only. Physics and navigation retain their original nodes. */
export type FlatEnvironmentObject={node:Node;key:string;kind:'asset'|'building'|'structure';interior?:string;streetHouse?:StreetHouse;dimensions?:Vec3;interaction?:InteractionDef;centered?:boolean;decorative?:boolean;terrainRole?:'verge'|'ground-cluster'|'framing'};
export type FlatEnvironmentPatch={node:Node;kind:'water'|'bridge'|'paving'|'rug';color:string};
export class SceneBuilder implements WorldQuery {
 readonly wallNotice?:ReturnType<typeof innBoard>;
 private readonly stepHeight?:ReturnType<typeof townFooting>;
 playerHeight(p:Point){
  const ground=this.height(p);
  return this.stepHeight?this.stepHeight(p,ground):ground;
 }
 static preload(painted=false){return painted?EnvironmentAssets.loadLayout():EnvironmentAssets.load();}
 static releaseAssets(){EnvironmentAssets.dispose();FlatWorldLayers.releaseMeshes();}
 private accessRoutes:Point[][]=[];
 private sampleGroundVariation?:(x:number,z:number)=>number;
 readonly roadNetwork:Point[][]=[];
 private roadsForDressing:ReturnType<typeof planWalkingRoads>['roads']=[];
 // Scene collision boxes are immutable after assembly. Share the existing
 // navigation footprint query instead of reading every Cocos transform on
 // every axis of every movement substep. A newly added obstacle invalidates it.
 private movementNavigation:Navigation|null=null;
 private readonly bridgeFootprints:readonly BridgeDef[];
 liftBridgeNode?:Node;
 private liftBridgeCollider?:BoxCollider;
 private liftBridgeOpen?:boolean;
 private liftBridgeLoweringSince?:number;
 private vaultRouting?:Navigation;
 private physicsDirty=true;
 private physicsRevision=0;
 private groundOcclusionCells?:Map<number,Set<number>>|null;
 private sharedScenery=false;
 private readonly visibilityDirection=new Vec3();
 private readonly visibilityRay=new geometry.Ray();
 // Exact endpoints, one render frame, fixed capacity. Static group-2 scenery
 // is the only raycast target; overflow simply performs the original query.
 private visibilityFrame=-1;
 private obstacleRevision=0;
 get visibilityRevision(){return this.obstacleRevision;}
 private readonly visibilityKeys=new Float64Array(128*4);
 private readonly visibilityFlags=new Uint8Array(128);
 private heightFrame=-1;
 private readonly heightSamples=new Float64Array(64*3);
 private readonly heightSampleTypes=new Uint8Array(64);
 private scenePlacements=new Map<Obstacle,ScenePlacement>();
 private meetingTable?:Obstacle;
 readonly layoutObstacles:Obstacle[]=[];
 root:Node; area:AreaDef; navigation:Navigation; terrain:TerrainDef;readonly meshes=new Map<string,Mesh>();readonly materials=new Map<string,Material>();
 propNodes=new Map<string,Node>();colliders:BoxCollider[]=[];
 readonly generatedMeshes=new Set<Mesh>();private textures=new Set<Texture2D>();
 readonly practicalSources:PracticalSource[]=[];presentation:EnvironmentPresentation;
 readonly flatMapSurfaces:MeshRenderer[]=[];
 readonly groundChunks:MeshRenderer[]=[];
 readonly flatMapPatches:FlatEnvironmentPatch[]=[];
 readonly flatMapObjects:FlatEnvironmentObject[]=[];
 readonly roomParts:{node:Node;surface:RoomSurface;color:Color}[]=[];
 roomLanding?:Node;
 doors?:TownDoorLeaves;
 private houseMaterial?:Material;
 private roofOcclusion?:RoofOcclusion;
 private readonly houseWalkerFeet=new Vec3();
 private readonly vault:ReturnType<typeof dungeonPlan>;
 private caveIrradiance?:ReturnType<typeof cavernLight>;
 readonly mapArt:ReturnType<typeof getMapArt>;
 private palaceRoot?:Node;
 private houseWalker=new Vec4(0,0,0,0);
 readonly fittedCounters:FittedCounter[]=[];
 readonly flatEntranceClusters:Point[]=[];
 private readonly mountedPortals:PortalMount[]=[];
 private portalPlacementReport:PortalPlacementReport|null=null;
 get portalMounts():readonly PortalMount[]{return this.mountedPortals;}
 get portalPlacementReview():Readonly<PortalPlacementReport>|null{return this.portalPlacementReport;}
 loadAsset<T extends Asset>(path:string,type:{new(...args:any[]):T},complete:(error:Error|null,asset:T)=>void){if(this.resourceScope)this.resourceScope.load(this.area.id,path,type,complete);else gameResources.load(path,type,complete);}
 async prepareHouseArt(){
  const street=this.area.id==='S01';
  const palace=PALACE_SITES[this.area.id],passages=UNDERCITY_PASSAGES[this.area.id],dungeon=this.vault;
  const approaches=this.area.exits.filter(exit=>UNDERGROUND_ACCESS[exit.id]),cave=usesCavernLamps(this.area.id);
  if(!street&&!houseFabric[this.area.id]&&!palace&&!passages&&!dungeon&&!cave&&!approaches.length)return;
  const load=<T extends Asset>(path:string,type:{new():T})=>new Promise<T>((resolve,reject)=>this.loadAsset(path,type,(error,a)=>error?reject(error):resolve(a)));
  // A palace can have its own atlas in a cavern without side passages.
  const inn=this.area.id==='S01-T1';
  const texture=inn?INN_ATLAS:palace||passages?PALACE_ATLAS:dungeon||cave?DUNGEON_ATLAS:HOUSE_ATLAS;
  const [atlas,effect,entranceAtlas,caveAtlas,floorArt,hazeEffect,innFacade]=await Promise.all([load(texture+'/texture',Texture2D),load('flat2d/terrain-v1/room-cutaway',EffectAsset),
   approaches.some(exit=>!UNDERGROUND_ACCESS[exit.id]?.art)&&texture!==HOUSE_ATLAS?load(HOUSE_ATLAS+'/texture',Texture2D):Promise.resolve(undefined),
   cave&&texture!==DUNGEON_ATLAS?load(DUNGEON_ATLAS+'/texture',Texture2D):Promise.resolve(undefined),
   dungeon?Promise.all([load('flat2d/terrain-v1/dungeon-floors/texture',Texture2D),load('flat2d/terrain-v1/dungeon-floor',EffectAsset),
    load('flat2d/terrain-v1/crypt-midnight-bed/texture',Texture2D)]):Promise.resolve(undefined),
   dungeon?.stairs?load('flat2d/terrain-v1/vault-chasm-haze',EffectAsset):Promise.resolve(undefined),
   street||inn?load(INN_EXTERIOR_ATLAS+'/texture',Texture2D):Promise.resolve(undefined)]);
  if(!this.root.isValid)return;
  const firstCaves=cave&&(this.area.id==='S17'||this.area.id.startsWith('U1-'));
  const architecture={effectAsset:effect,defines:{CAVERN_RELIEF:firstCaves,INN_ATLAS:inn}};
  const material=new Material();material.initialize(architecture);material.setProperty('mainTexture',atlas);
  this.houseMaterial=material;this.materials.set('Architecture',material);
  const facade=innFacade?new Material():undefined;
  if(facade){
   facade.initialize({effectAsset:effect,defines:{INN_EXTERIOR:true}});
   facade.setProperty('mainTexture',innFacade);
   this.materials.set('InnFacade',facade);
  }
  const mount=(name:string,parent:Node,data:ReturnType<typeof houseInterior>,finish=material)=>{
   const mesh=utils.createMesh(data,undefined,{calculateBounds:true});this.generatedMeshes.add(mesh);
   const node=new Node(name);parent.addChild(node);node.layer=this.painted?PAINTED_TERRAIN_LAYER:this.root.layer;
   const r=node.addComponent(MeshRenderer);r.mesh=mesh;r.setSharedMaterial(finish,0);return r;
  };
  if(inn&&facade){
   const parts=thirdCupGeometry(this.area);
   mount('ThirdCupWalls',this.root,thirdCupCutaway(this.area),facade);
   mount('ThirdCupHall',this.root,parts.shell);
   mount('ThirdCupFurniture',this.root,parts.furniture).node.layer=WALKING_VIEW_LAYER;
   mount('ThirdCupSurvey',this.root,parts.survey).node.layer=LocalMapCapture.landmarkLayer;
   const box=mount('ThirdCupLockbox',this.root,parts.lockbox).node;
   const chest=INN_OPENING.find(o=>o.key==='lockbox')!;
   box.setPosition(chest.x,0,chest.z);
   box.layer=WALKING_VIEW_LAYER;this.propNodes.set('t1-lockbox',box);
   this.doors=new TownDoorLeaves(this.area,this.root,p=>this.height(p),facade,
    this.painted?PAINTED_TERRAIN_LAYER:this.root.layer,this.generatedMeshes,innDoorLeaves);
   return;
  }
  if(dungeon&&floorArt){
   const parts=dungeonGeometry(dungeon),floorMaterial=new Material();
   floorMaterial.initialize({effectAsset:floorArt[1]});floorMaterial.setProperty('mainTexture',floorArt[0]);
   floorMaterial.setProperty('bedTexture',floorArt[2]);
   floorMaterial.setProperty('sanctuaryTint',new Vec4(...parts.sanctuaryTint,0));
   if(dungeon.kind==='command')floorMaterial.setProperty('stoneTint',new Vec4(.79,.88,1.045,0));
   else if(dungeon.kind==='armory')floorMaterial.setProperty('ambientTone',new Vec4(1.09,1.12,1.20,.90));
   this.materials.set('DungeonPaving',floorMaterial);
   mount('DungeonPaving:'+this.area.id,this.root,parts.floor,floorMaterial);
   mount('DungeonMasonry:'+this.area.id,this.root,parts.masonry);
   if(hazeEffect){
    const haze=new Material();haze.initialize({effectAsset:hazeEffect});this.materials.set('VaultChasmHaze',haze);
    const mesh=utils.createMesh(chasmHaze(dungeon),undefined,{calculateBounds:true});this.generatedMeshes.add(mesh);
    const node=new Node('VaultChasmHaze');this.root.addChild(node);node.layer=WALKING_VIEW_LAYER;
    const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(haze,0);
   }
   await mountDungeonRelic(this,this.area.id,parts.lampAt);
   return;
  }
  let rockMaterial=material;
  if(cave){
   if(caveAtlas){rockMaterial=new Material();rockMaterial.initialize(architecture);rockMaterial.setProperty('mainTexture',caveAtlas);this.materials.set('CavernRock',rockMaterial);}
   const strata=isEarlyCavern(this.area.id),height=(p:Point)=>this.height(p);
   const shell=strata?cavernShell(this.area,height,this.terrain.atlasBanks):cavernLampStands(this.area,height);
   if(shell.indices.length)mount((strata?'CavernStrata:':'CavernLamps:')+this.area.id,this.root,shell,rockMaterial);
  }
  let entranceMaterial=material;
  if(entranceAtlas){entranceMaterial=new Material();entranceMaterial.initialize(architecture);entranceMaterial.setProperty('mainTexture',entranceAtlas);this.materials.set('UndergroundAccess',entranceMaterial);}
  let sluiceMaterial:Material|undefined;
  for(const exit of approaches){
   const site=UNDERGROUND_ACCESS[exit.id]!,anchor=new Node('PassageLanding:'+exit.id);this.root.addChild(anchor);
   anchor.setPosition(exit.x,this.height(exit),exit.z);anchor.setRotationFromEuler(0,site.yaw,0);
   if(site.art==='bell-sluice'){
    if(!sluiceMaterial){
     sluiceMaterial=new Material();sluiceMaterial.initialize(architecture);
     sluiceMaterial.setProperty('mainTexture',caveAtlas??atlas);
     this.materials.set('BellSluice',sluiceMaterial);
    }
    mount('PassageStructure:'+exit.id,anchor,bellSluiceGeometry(site.kind==='cellar-stair'),sluiceMaterial);
   }else{
    const steps=undergroundAccessGeometry(site.kind);
    if(cave)for(let i=0;i<steps.colors.length;i+=4){steps.colors[i]*=.81;steps.colors[i+1]*=.77;steps.colors[i+2]*=.70;}
    mount('PassageStructure:'+exit.id,anchor,steps,entranceMaterial);
   }
  }
  if(palace||passages){
   const fit=(name:string,parent:Node,geometry:ReturnType<typeof palaceGeometry>,yaw=0,scale=1,finish=material)=>{
    const origin=parent.position,angle=yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0,j=0;i<geometry.positions.length;i+=3,j+=4){
     if(geometry.positions[i+1]>.25&&!this.caveIrradiance)continue;
     const x=geometry.positions[i],z=geometry.positions[i+2];
     const wx=origin.x+(x*c+z*s)*scale,wz=origin.z+(-x*s+z*c)*scale,ground=this.height({x:wx,z:wz});
     if(geometry.positions[i+1]<=.25)geometry.positions[i+1]+=(ground-origin.y)/scale;
     if(this.caveIrradiance){
      const tint=this.caveIrradiance(wx,wz,origin.y+geometry.positions[i+1]*scale-ground);
      for(let channel=0;channel<3;channel++)geometry.colors[j+channel]*=tint[channel];
     }
    }
    mount(name,parent,geometry,finish);
   };
   if(palace&&this.palaceRoot){
    this.palaceRoot.setScale(PALACE_SCALE,PALACE_SCALE,PALACE_SCALE);
    const geometry=palaceGeometry(palace.kind);
    if(palace.kind==='command'){
     // Preserve the illuminated gilding, with cool shadow on slate and brick.
     const rgb=geometry.colors;
     for(let j=0;j<rgb.length;j+=4){
      const gold=rgb[j]>rgb[j+2]*1.8&&rgb[j+1]>.43;
      rgb[j]*=gold?.94:.62;rgb[j+1]*=gold?.89:.73;rgb[j+2]*=.96;
     }
    }
    fit('Palace:'+this.area.id,this.palaceRoot,geometry,0,PALACE_SCALE);
   }
   for(const passage of passages??[]){
    const wall=new Node('PassageWall');this.root.addChild(wall);
    wall.setPosition(passage.x,this.height(passage),passage.z);wall.setRotationFromEuler(0,passage.yaw,0);wall.setScale(passage.scale,passage.scale,passage.scale);
    fit('Passage:'+this.area.id,wall,cavernPassageGeometry(passage.kind),passage.yaw,passage.scale,passage.kind==='mine'?rockMaterial:material);
   }
   return;
  }
  if(street){
   for(const o of this.flatMapObjects){
    if(o.streetHouse&&o.dimensions){
     const {x,y,z}=o.dimensions;
     mount('StreetHouse:'+o.streetHouse,o.node,streetHouse(x,z,y,o.streetHouse));
     continue;
    }
    if(!o.interior)continue;
    const room=AREAS[o.interior],exterior=o.interior==='S01-T1'?innFacade:undefined;
    let parts:ReturnType<typeof houseExterior>;
    let wallMaterial=material;
    if(exterior&&facade){
     const frontage=thirdCupExterior(room);parts=frontage;
     wallMaterial=facade;
     mount('ThirdCupFrontage',this.root,frontage.street,wallMaterial).node.setPosition(o.node.position);
    }else parts=houseExterior(room);
    mount('HouseExterior:'+o.interior,o.node,parts.walls,wallMaterial);
    const roofMaterial=new Material();
    roofMaterial.initialize({effectAsset:effect,defines:{FADE_ROOF:true,INN_EXTERIOR:!!exterior}});
    roofMaterial.setProperty('mainTexture',exterior??atlas);
    this.materials.set('Roof:'+o.interior,roofMaterial);
    this.addOccludingRoof(mount('HouseRoof:'+o.interior,o.node,parts.roof,roofMaterial),roofMaterial);
   }
  }else if(houseFabric[this.area.id])mount('HouseInterior:'+this.area.id,this.root,houseInterior(this.area));
 }
 addOccludingRoof(renderer:MeshRenderer,material:Material){
  (this.roofOcclusion??=new RoofOcclusion()).add(renderer,material);
 }
 updateHouseWalker(x:number,z:number,camera:Camera,dt:number){
  if(this.surveyHeight){
   const contact=this.houseWalker;
   if(contact.z===1&&contact.x===x&&contact.y===z)return;
   contact.set(x,z,1,0);
   this.materials.get('river-floor')?.setProperty('playerXZ',contact);
   this.materials.get('riverbank')?.setProperty('playerXZ',contact);
   return;
  }
  if(!this.houseMaterial&&!this.roofOcclusion)return;
  const p=this.root.worldPosition,wx=x+p.x,wz=z+p.z,wy=this.height({x,z})+p.y,w=this.houseWalker;
  this.roofOcclusion?.update(this.houseWalkerFeet.set(wx,wy,wz),camera,Math.min(dt,.1));
  if(!this.houseMaterial)return;
  const center=wy+.98;
  if(w.w&&Math.abs(w.x-wx)+Math.abs(w.y-center)+Math.abs(w.z-wz)<.01)return;
  w.set(wx,center,wz,this.area.kind==='interior'?7:24);this.houseMaterial.setProperty('walker',w);
  this.materials.get('InnFacade')?.setProperty('walker',w);
  this.materials.get('CavernRock')?.setProperty('walker',w);this.materials.get('UndergroundAccess')?.setProperty('walker',w);
 }
 // Sample the same occluded lamp field as the surrounding stonework only
 // when the prop is installed. There is no light or material update per frame.
 fixtureTint(p:Point){
  const style=this.mapArt.fixtures;
  if(!style)return new Color().fromHEX(this.area.id.startsWith('H')?'#E7E5E4':this.area.id.startsWith('B')?'#E6E8E2':'#FBF8F1');
  if(style==='fortress')return new Color().fromHEX(this.area.campaignRegion==='R4'?'#BDC9E1':'#DEE1ED');
  const light=this.caveIrradiance?.(p.x,p.z,.86);
  const base=style==='hearth'?[255,228,198]:style==='crypt'?[187,211,243]:[226,234,248];
  const channel=(i:number)=>Math.min(255,Math.round(base[i]*(light?.[i]??.84)/.93));
  return new Color(channel(0),channel(1),channel(2));
 }
 get usesSurveyTerrain(){return !!this.surveyHeight;}
 constructor(parent:Node,area:AreaDef,private readonly painted=false,private readonly resourceScope?:MapResources,private readonly surveyHeight?:(p:Point)=>number){this.area={...area,exits:playableExits(area)};this.vault=dungeonPlan(area.id);this.mapArt=getMapArt(area);
  if(area.id==='S01-T1')this.wallNotice=innBoard(this.area);
  if(area.id==='S01'||houseFabric[area.id])this.stepHeight=townFooting(this.area,AREAS);
  if(area.id==='S01')this.area.buildings=[...area.buildings,...stonebridgeOutbuildings];
  if(usesCavernLamps(area.id))this.caveIrradiance=cavernLight(this.area);
  this.terrain=getTerrain(area);
  const lift=this.terrain.liftBridge;
  this.bridgeFootprints=lift?[...this.terrain.bridges,lift.deck]:this.terrain.bridges;
  if(surveyHeight){
   // The survey supplies a painted terrain mesh and an indexed collision raster.
   // Manual and routed movement share it without hundreds of static BoxColliders.
   this.terrain={...this.terrain,height:surveyHeight,barriers:[]};
   this.root=new Node(area.id);parent.addChild(this.root);
   this.navigation=new Navigation(area.width,area.depth,area.obstacles,true);
   // The river fields supply their own floor and scenery.
   if(painted)for(const o of area.objects)this.prop(o);
   const portals=planExitSigils(this.area,p=>this.height(p));
   this.mountedPortals.push(...portals.mounts);this.portalPlacementReport=portals.report;
   this.presentation=new EnvironmentPresentation(this,this.practicalSources);
   this.physicsDirty=false;
   return;
  }
  if(area.id==='S01-T1')for(const placement of INN_OPENING)this.registerPlacement(placement);
  if(area.id==='U1-04'){
   const dinner=area.objects.find(o=>o.action==='meeting');
   if(dinner){
    this.meetingTable={kind:'table',x:dinner.x,z:dinner.z,width:3.56,depth:1.53,height:.95};
    this.layoutObstacles.push(this.meetingTable);
   }
  }
  if(area.id==='S01')this.prepareStreetFrontages();
  this.navigation=new Navigation(area.width,area.depth,[...area.obstacles,...this.terrain.barriers,...this.layoutObstacles],true);this.root=new Node(area.id);parent.addChild(this.root);this.build();}
 private registerPlacement(placement:ScenePlacement){
  const angle=(placement.yaw??0)*Math.PI/180,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  const o:Obstacle={kind:'furniture',x:placement.x,z:placement.z,width:placement.width*c+placement.depth*s,depth:placement.width*s+placement.depth*c,height:placement.height};
  this.layoutObstacles.push(o);this.scenePlacements.set(o,placement);
 }
 private prepareStreetFrontages(){
  const quay=this.terrain.bridges.find(b=>b.id==='s01-south-quay');
  if(quay){
   const x=quay.x+quay.width/2,z=quay.z+quay.depth/2+1.2;
   this.registerPlacement({key:'crate',x,z,width:1.1,height:.85,depth:.95,yaw:12});
   this.registerPlacement({key:'barrel',x:x+1.4,z:z+.3,width:.78,height:1.05,depth:.78});
  }
  for(const [stall,goods] of marketStalls){
   const fish=goods==='market-fish';
   if(!fish&&goods!=='market-greens')continue;
   this.registerPlacement({key:fish?'barrel':'crate',x:stall.x+(fish?1:-1)*(stall.width/2+.42),z:stall.z-.2,width:.76,height:fish?.9:.56,depth:.74,yaw:12});
  }
  for(const [index,b] of this.area.buildings.entries()){
   if(!b.enter)continue;
   if(b.enter==='S01-T1'){
    this.layoutObstacles.push({...streetBench,kind:'building',x:b.x+streetBench.x,z:b.z+streetBench.z});
    continue;
   }
   const angle=(b.rotation??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
   const place=(key:string,x:number,z:number,width:number,height:number,depth:number,yaw=0)=>this.registerPlacement({key,x:b.x+x*c+z*s,z:b.z-x*s+z*c,width,height,depth,yaw:(b.rotation??0)+yaw});
   // Paired objects belong to a doorway/work bay, never a random street pile.
   const side=index%2?-1:1,x=side*b.width*.33,z=-b.depth/2-.64;
   place(index===2?'stump':'barrel',x,z,index===2?.85:.74,index===2?.48:.92,index===2?.78:.74,11+index*19);
   if(index!==4)place(index===3?'chest':'stool',x-side*1.05,z+.12,index===3?.9:.6,index===3?.58:.46,index===3?.65:.6,-8);
  }
 }
 beginHeightFrame():void {
  this.heightFrame=director.getTotalFrames();
  this.heightSampleTypes.fill(0);
 }
 height(p:Point,groundSurface=false):number {
  if(this.vault)return dungeonElevation(this.vault,p.z);
  // Only share exact coordinates during the active gameplay frame. Scene
  // assembly still reads the terrain directly and does not fill this cache.
  if(this.heightFrame<0||this.heightFrame!==director.getTotalFrames())return this.sampleHeight(p,groundSurface);
  const type=groundSurface&&this.terrain.groundHeight?2:1;
  const samples=this.heightSamples,types=this.heightSampleTypes;
  let slot=((p.x*73856093)^(p.z*19349663)^(type*311))&63;
  for(let probe=0;probe<4;probe++,slot=(slot+1)&63){
   const offset=slot*3;
   if(!types[slot]){
    const height=this.sampleHeight(p,groundSurface);
    samples[offset]=p.x;samples[offset+1]=p.z;samples[offset+2]=height;types[slot]=type;
    return height;
   }
   if(types[slot]===type&&samples[offset]===p.x&&samples[offset+1]===p.z)return samples[offset+2];
  }
  return this.sampleHeight(p,groundSurface);
 }
 private sampleHeight(p:Point,groundSurface:boolean):number {
  const crossing=this.terrain.mineCrossing;
  const verge=crossing?Math.max(0,14-Math.abs(p.z-crossing.deck.z)):0;
  const outside=Math.max(0,Math.abs(p.x)-this.area.width/2-verge,Math.abs(p.z)-this.area.depth/2);
  const height=groundSurface?(this.terrain.groundHeight??this.terrain.height):this.terrain.height;
  return height(p)+(this.area.kind==='interior'?0:Math.min(6,outside*.23)*(this.area.palette==='stone'?1.2:.6));
 }
 material(name:string,color:string,grain=false):Material {
  const key=name+color;if(this.materials.has(key))return this.materials.get(key)!;
  const surface=name==='GrassCover'?'grass':name==='Flagstone'||name==='ResidenceStoneFloor'?'cobble':name==='HearthStone'?'cobble':name==='Road'&&this.area.kind==='underground'?'cobble':SurfaceMaterials.scenery(name,this.area);
  const ground=name==='Ground',road=name==='Road',cover=name==='GrassCover',blended=road||cover||name==='TownSquare';
  const natural=ground||road||cover||surface==='wood'||surface==='rock'||surface==='cobble';
  const tint=natural?new Color(255,255,255):rgb(color);
  // Keep the source PBR texture detail. Only large surface dyes change: subdued
  // green verges and neutral masonry/structural wood, with earth left warm.
  // Grass007 already contains vivid green: attenuate green relative to red/blue
  // instead of multiplying a second green dye over the photographed groundcover.
  if(surface==='grass')tint.set(255,216,246,255);
  if(this.area.kind==='underground'&&surface==='rock')tint.set(223,226,228,255);
  if(this.area.kind==='underground'&&ground)tint.set(177,180,182,255);
  if(this.area.kind==='underground'&&road)tint.set(199,201,201,255);
  if(name==='ResidenceStoneFloor')tint.set(207,208,207,255);
  if(surface==='wood'&&/Timber|DoorFrame|WindowFrame/.test(name))tint.set(162,164,165,255);
  // Shared Material assets must receive pipeline overrides at initialization.
  // Runtime overridePipelineStates is only supported on material instances.
  const states=blended?{depthStencilState:{depthWrite:false},blendState:{targets:[{blend:true,blendSrc:gfx.BlendFactor.SRC_ALPHA,blendDst:gfx.BlendFactor.ONE_MINUS_SRC_ALPHA,blendSrcAlpha:gfx.BlendFactor.ONE,blendDstAlpha:gfx.BlendFactor.ONE_MINUS_SRC_ALPHA}]}}:undefined;
  // Painted source surfaces can render briefly during async preparation. They
  // need neither lighting nor instancing of their unique procedural meshes.
  let m:Material;
  if(this.painted){m=new Material();m.name=name;m.initialize({effectName:'builtin-unlit',technique:blended?1:0,defines:{USE_VERTEX_COLOR:blended||ground&&this.area.kind!=='interior'},states});m.setProperty('mainColor',tint);m.setProperty('tilingOffset',new Vec4(1,1,0,0));}
  else{m=SurfaceMaterials.create(name,surface,tint,1,undefined,false,states,cover||name==='RoomFoundationStone');if(ground)m.setProperty('normalStrength',this.area.kind==='interior'?.45:.35);}
  this.materials.set(key,m);return m;
 }
 mesh(kind:string,size?:Vec3,tile?:number):Mesh {
  const key=kind==='box'&&size&&tile?kind+':'+size.x+','+size.y+','+size.z+':'+tile:kind;
  if(!this.meshes.has(key)){
   const g=kind==='gable'?gableFaces:kind==='sphere'?primitives.sphere(.5,{segments:14}):kind==='cylinder'?primitives.cylinder(.5,.5,1,{radialSegments:12}):kind==='cone'?primitives.cylinder(.03,.5,1,{radialSegments:14}):primitives.box();
   if(kind==='box'&&size&&tile&&g.uvs&&g.normals){
    // Keep the native box's face orientation. Its +/-Z faces use X/Y UV axes,
    // +/-X use Z/Y, and +/-Y use X/Z. Positive scaling preserves its tangents.
    for(let i=0;i<g.uvs.length/2;i++){
     const nx=Math.abs(g.normals[i*3]),ny=Math.abs(g.normals[i*3+1]);
     g.uvs[i*2]*=(nx>.5?size.z:size.x)/tile;
     g.uvs[i*2+1]*=(ny>.5?size.z:size.y)/tile;
    }
   }
   this.meshes.set(key,utils.createMesh(withTangents(g),undefined,{calculateBounds:true}));
  }return this.meshes.get(key)!;
 }
 shape(name:string,kind:string,p:Vec3,size:Vec3,color:string,parent=this.root,rotation?:Vec3):Node {
  const n=new Node(name);parent.addChild(n);n.setPosition(p);n.setScale(size);if(rotation)n.setRotationFromEuler(rotation);
  const surface=name==='Flagstone'||name==='HearthStone'?'cobble':SurfaceMaterials.scenery(name,this.area);
  // Painted scenery consumes the transform/layout metadata below. Its final
  // cards and surfaces are built by FlatWorldPresentation; no hidden 3D volume
  // mesh, material or render component is needed for these placeholders.
  if(!this.painted){const renderer=n.addComponent(MeshRenderer);renderer.mesh=this.mesh(kind,kind==='box'&&surface?size:undefined,surface?SurfaceMaterials.tileMetres(surface):undefined);renderer.setMaterial(this.material(name,color,name==='Ground'||name==='Road'||name.includes('Stone')||name.includes('Timber')),0);renderer.shadowCastingMode=1;renderer.receiveShadow=1;}
  if(name==='RiverWater'||name==='BridgeDeck'||name==='Flagstone'||name==='HearthStone'||name==='WovenRugTrim')this.flatMapPatches.push({node:n,kind:name==='RiverWater'?'water':name==='BridgeDeck'?'bridge':name==='WovenRugTrim'?'rug':'paving',color});
  if(parent===this.root&&['PlasterWall','PillarStone','ResidencePierStone','ResidenceWallFootStone','BridgeRail','Waypost'].includes(name))this.flatMapObjects.push({node:n,key:name==='PlasterWall'||name==='ResidenceWallFootStone'?'stone-wall':name==='BridgeRail'?'wood-fence':name==='Waypost'?'signpost':'pillar',kind:'structure',dimensions:size.clone(),centered:true});
  return n;
 }
 box(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,parent=this.root){return this.shape(name,'box',new Vec3(x,y,z),new Vec3(w,h,d),color,parent);}
 obstacle(o:Obstacle){const n=new Node('Collision:'+o.kind);this.root.addChild(n);n.setPosition(o.x,this.height(o)+o.height/2,o.z);const c=n.addComponent(BoxCollider);c.size=new Vec3(o.width,o.height,o.depth);c.setGroup(o.kind==='water'||o.kind==='gorge'||o.kind==='atlas-water'||o.kind?.startsWith('bridge-')?4:VISIBILITY_GROUP);c.setMask(8);this.colliders.push(c);this.physicsDirty=true;this.movementNavigation=null;this.visibilityFrame=-1;this.obstacleRevision++;}
 private surface(name:string,positions:number[],indices:number[],uvs:number[],color:string,vertexColors?:number[],groundCollision=true){
  if(this.painted&&this.area.kind!=='interior'&&(name==='Ground'||name==='Road'||name==='GrassCover')){
   // Baked art modulation, not dynamic lighting: broad 11–23m patches break
   // up texture repetition without extra surfaces, samples or frame work.
   // Apply the same field to road/verge RGB while preserving their fade alpha.
   const existing=vertexColors,ground=name==='Ground';vertexColors=[];
   const track=ground?mineTracks[this.area.id]:undefined;
   for(let i=0;i<positions.length/3;i++){
    const x=positions[i*3],z=positions[i*3+2];
    // Meadow shade follows world coordinates so a dark tuft never repeats
    // at the albedo tile interval. The street and its mortar stay in sunlight.
    const broadLight=.64*paintedField(x/23,z/23)+.36*paintedField((x*.8+z*.6)/11+17,(z*.8-x*.6)/11-9);
    let base=ground?.92+.08*broadLight:.985+.015*broadLight;
    if(ground&&this.terrain.mineCrossing){
     const river=this.terrain.waters[0],inset=waterInset(river,x,z);
     base*=1-.32*Math.min(1,Math.max(0,(inset+1.6)/2.4));
    }
    if(ground&&(highlandSites[this.area.id]||regionalFacades[this.area.id])){
     // Keep a worn footprint visible when a tall cutout fades near the hero.
     for(const b of this.area.buildings){
      const edge=Math.max(Math.abs(x-b.x-.48)-b.width/2,Math.abs(z-b.z-.35)-b.depth/2);
      base*=1-.23*Math.min(1,Math.max(0,(2.5-edge)/2.8));
     }
    }
    if(track){
     const [tx,tz,sign,drift,length]=track,along=(z-tz)*sign;
     const cross=Math.abs(x-tx-drift*along),wear=Math.min(1,along+1.4,length+1.6-along,(2.1-cross)*.91);
     base*=1-Math.max(0,wear)*(.22+.14*paintedField(x,z));
    }
    const warmth=(ground?.028:.008)*(2*paintedField((x*.94-z*.34)/17+53,(z*.94+x*.34)/17-31)-1),j=i*4;
    const alpha=ground?(this.sampleGroundVariation?.(x,z)??1):(existing?.[j+3]??1);
    const lamp=this.caveIrradiance?.(x,z);
    vertexColors.push((existing?.[j]??1)*(base+warmth)*(lamp?.[0]??1),(existing?.[j+1]??1)*base*(lamp?.[1]??1),(existing?.[j+2]??1)*(base-warmth)*(lamp?.[2]??1),alpha);
   }
  }
  const geometry={positions,indices,uvs,...(vertexColors?{colors:vertexColors}:{})};
  // Painted surfaces use an unlit effect. Avoid four extra height samples per
  // vertex and tangent generation for attributes that shader never reads.
  const normals:number[]=[];
  if(!this.painted)for(let i=0;i<positions.length;i+=3){const x=positions[i],z=positions[i+2],dx=this.height({x:x-.04,z})-this.height({x:x+.04,z}),dz=this.height({x,z:z-.04})-this.height({x,z:z+.04});const n=new Vec3(dx/.08,1,dz/.08).normalize();normals.push(n.x,n.y,n.z);}
  const mesh=utils.createMesh(this.painted?geometry:withTangents({...geometry,normals}),undefined,{calculateBounds:true});
  const n=new Node(name);this.root.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.setMaterial(this.material(name,color,true),0);r.receiveShadow=1;this.flatMapSurfaces.push(r);this.generatedMeshes.add(mesh);
  if(name==='Ground'&&groundCollision){const collider=n.addComponent(MeshCollider);collider.mesh=mesh;collider.convex=false;collider.setGroup(4);collider.setMask(8);this.physicsDirty=true;}return r;
 }
 private chunkedGround(positions:number[],indices:number[],uvs:number[],color:string,nx:number,nz:number){
  // Keep the original collision triangles in one continuous Bullet shape.
  // Collision needs positions/indices only, and has no render component.
  const collisionMesh=utils.createMesh({positions,indices},undefined,{calculateBounds:true}),node=new Node('GroundCollision');this.generatedMeshes.add(collisionMesh);this.root.addChild(node);
  const collider=node.addComponent(MeshCollider);collider.mesh=collisionMesh;collider.convex=false;collider.setGroup(4);collider.setMask(8);this.physicsDirty=true;
  // The collision ramp rises to meet the deck. Carve only the visible riverbed
  // below water so the stream passes under the bridge on both sides.
  for(const water of this.terrain.waters)for(let i=0;i<positions.length;i+=3){
   const z=positions[i+2],dx=waterInset(water,positions[i],z),dz=water.depth/2-Math.abs(z-water.z);
   if(water.id==='highland-millrace'&&Math.abs(dx)<2.5){
    // Fit the closest pair of grid columns to the bend, keeping the
    // ordinary 1.5 m grid and its shared edges across terrain chunks.
    const spacing=positions[3]-positions[0],left=waterX(water,z,0),right=waterX(water,z,1);
    const edge=positions[i]<(left+right)/2?left:right;
    const column=(edge-positions[0])/spacing;
    const shift=(column-Math.round(column))*spacing;
    positions[i]+=shift*Math.max(0,1-Math.abs(positions[i]-edge+shift)/(2*spacing));
    const fitted=waterInset(water,positions[i],z);
    if(fitted>0)positions[i+1]+=Math.min(0,water.y-.52-positions[i+1])*Math.min(1,fitted/.87);
    continue;
   }
   if(dx<=0||dz<0)continue;
   const inland=this.area.id==='S01'?dx:Math.min(dx,dz);
   positions[i+1]+=Math.min(0,water.y-.48-positions[i+1])*Math.min(1,inland/.8);
  }
  // The dry stone beam spans rock, not the walkable ramp of its collider.
  for(const gorge of this.terrain.gorges)if(gorge.id==='h07-dry-gorge')for(let i=0;i<positions.length;i+=3){
   const edge=gorgeEdge(gorge,positions[i],positions[i+2]);
   if(edge>0)positions[i+1]+=Math.min(0,gorge.y-.8-positions[i+1])*Math.min(1,edge/1.45);
  }
  // Partition the existing 1.5m grid, preserving every triangle and global UV.
  // Native Cocos bounds/frustum culling then submits only intersecting chunks.
  const cells=16;
  for(let z=0;z<nz;z+=cells)for(let x=0;x<nx;x+=cells){
   const width=Math.min(cells,nx-x),depth=Math.min(cells,nz-z),p:number[]=[],t:number[]=[],uv:number[]=[];
   for(let dz=0;dz<=depth;dz++)for(let dx=0;dx<=width;dx++){const i=(z+dz)*(nx+1)+x+dx;p.push(positions[i*3],positions[i*3+1],positions[i*3+2]);uv.push(uvs[i*2],uvs[i*2+1]);}
   for(let dz=0;dz<depth;dz++)for(let dx=0;dx<width;dx++){const i=dz*(width+1)+dx;t.push(i,i+width+1,i+1,i+1,i+width+1,i+width+2);}
   this.groundChunks.push(this.surface('Ground',p,t,uv,color,undefined,false));
  }
 }
 private onBridgeDeck(x:number,z:number,margin=0):boolean{
  return this.bridgeFootprints.some(deck=>Math.abs(x-deck.x)<deck.width/2+margin&&Math.abs(z-deck.z)<deck.depth/2+margin);
 }
 private ground(){
  const plan=this.area.kind!=='interior'?planWalkingRoads(this.area,this.terrain,this.navigation):undefined;
  if(this.painted&&plan)this.sampleGroundVariation=groundVariation(this.area,this.terrain,this.mapArt,plan.roads);
  const {width:logicalW,depth:logicalD}=this.area,w=logicalW+(this.area.kind==='interior'?0:70),d=logicalD+(this.area.kind==='interior'?0:70),positions:number[]=[],indices:number[]=[],uvs:number[]=[];const step=1.5,nx=Math.ceil(w/step),nz=Math.ceil(d/step),tile=SurfaceMaterials.tileMetres(SurfaceMaterials.ground(this.area));for(let z=0;z<=nz;z++)for(let x=0;x<=nx;x++){const px=-w/2+w*x/nx,pz=-d/2+d*z/nz;positions.push(px,this.height({x:px,z:pz},true)-(this.onBridgeDeck(px,pz,.01)?.08:0),pz);uvs.push(px/tile,pz/tile);}for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const i=z*(nx+1)+x;indices.push(i,i+nx+1,i+1,i+1,i+nx+1,i+nx+2);}const color=this.area.kind==='interior'?(this.area.id==='S01-T6'?'#938776':'#927353'):this.area.palette==='forest'?colors.forest:this.area.palette==='cave'?colors.cave:this.area.palette==='stone'?colors.stone:this.area.palette==='marsh'?'#697966':colors.grass;if(this.painted&&(this.area.kind!=='interior'||this.terrain.waters.length>0))this.chunkedGround(positions,indices,uvs,color,nx,nz);else this.surface('Ground',positions,indices,uvs,color);
  this.sampleGroundVariation=undefined;
  if(!plan){this.indoorFloor();return;}
  this.buildRoads(plan);
  if(this.painted&&this.area.id==='S01')this.stonebridgePaving();
  if(this.painted&&(regionalFacades[this.area.id]||highlandSites[this.area.id]))this.forecourts();
  if(this.area.kind!=='underground'&&(this.area.palette==='forest'||this.area.palette==='marsh'||this.area.palette==='meadow'&&this.area.kind!=='town'))this.forestGroundCover();
 }
 // One feathered batch at the thresholds. Follow the walking grade without
 // raising or extending a building's solid footprint into the street.
 private forecourts(){
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[],colors:number[]=[];
  const tile=SurfaceMaterials.tileMetres(this.area.kind==='town'||this.area.kind==='underground'?'cobble':'earth');
  const facades=regionalFacades[this.area.id],sites=highlandSites[this.area.id];
  for(const [index,b] of this.area.buildings.entries()){
   const key=facades?.[index]??sites?.[index]?.[6];if(!key||['pillar','shipwreck','ruin','broken-wall'].includes(key))continue;
   const masonry=key.startsWith('crown-')||key.startsWith('vault-')||key.startsWith('gothic-');
   // Keep the apron at the doorway. A full-width patch on all four sides
   // read as a road running through the building, especially at a junction.
   const night=key.startsWith('crown-night-');
   const rx=night?b.width*.49:Math.min(4.8,b.width*.37+.6);
   const rz=night?3.25:Math.min(2.65,b.depth*.17+1.2);
   const cx=b.x,cz=b.z+b.depth/2+.36;
   const nx=Math.ceil(rx*2),nz=Math.ceil(rz*2);
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const u=i*2/nx-1,v=j*2/nz-1,x=cx+u*rx,z=cz+v*rz;
    const wear=(paintedField(x*.65,z*.65)-.5)*.25;
    const r=masonry?Math.max(Math.abs(u),Math.abs(v),.66*(Math.abs(u)+Math.abs(v))):Math.hypot(u,v);
    const alpha=Math.min(1,Math.max(0,(1-r+wear)*3.2));
    const dry=this.terrain.waters.every(w=>Math.abs(z-w.z)>w.depth/2+1||waterInset(w,x,z)<-1)
     &&this.terrain.gorges.every(g=>gorgeEdge(g,x,z)<-1)
     &&(!this.terrain.atlasBanks||this.terrain.atlasBanks.distance(x,z)<-.5)
     &&!this.onBridgeDeck(x,z,.35);
    const a=positions.length/3;
    positions.push(x,this.height({x,z})+.036,z);uvs.push(x/tile,z/tile);
    colors.push(.94,.93,masonry?.98:.87,dry?alpha*.73:0);
    if(i<nx&&j<nz)indices.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);
   }
  }
  if(indices.length)this.surface('Road',positions,indices,uvs,'#ffffff',colors);
 }
 private stonebridgePaving(){
  for(const exit of this.area.exits){
   const door=exit.doorway;if(!door)continue;
   const n=door.direction,t=door.threshold;
   this.roadRibbon([{x:t.x-n.x*2.2,z:t.z-n.z*2.2},t],2.5);
  }
  const center=this.area.spawn,positions:number[]=[],indices:number[]=[],uvs:number[]=[],colors:number[]=[];
  const segments=48,radius=6;
  const vertex=(dx:number,dz:number,alpha:number)=>{
   const x=center.x+dx,z=center.z+dz;
   positions.push(x,this.height({x,z})+.062,z);uvs.push(.5+dx/(2*radius),.5+dz/(2*radius));colors.push(1,1,1,alpha);
  };
  vertex(0,0,1);
  const rings=[1.5,3,4.5,5.35,radius];
  rings.forEach((r,ring)=>{
   const start=1+ring*segments;
   for(let i=0;i<segments;i++){
    const angle=i*Math.PI*2/segments;
    vertex(r*Math.cos(angle),r*Math.sin(angle),r===radius?0:1);
    const a=start+i,b=start+(i+1)%segments;
    if(ring===0)indices.push(0,b,a);
    else indices.push(a-segments,b-segments,a,b-segments,b,a);
   }
  });
  this.surface('TownSquare',positions,indices,uvs,'#ffffff',colors);
 }
 private forestGroundCover(){
  // One shared mesh holds irregular, alpha-faded patches above the existing
  // walk surface. Source UVs stay at the original two-metre grass tile scale.
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[],vertexColors:number[]=[],used=new Set<string>(),tile=SurfaceMaterials.tileMetres('grass'),marsh=this.area.palette==='marsh',limit=marsh?20:38;let patches=0;
  for(const [i,route] of this.roadNetwork.entries()){
   for(const p of roadSamples(route,4,10.5))for(const side of [-1,1]){
    const {dx,dz,along}=p;
    if(patches>=limit)break;
    // Missing patches and varied shoulders form a broken verge, rather than
    // two evenly spaced strings following every generated approach route.
    if(noise(Math.floor(along)+i*19,side+17)<.42)continue;
    const shoulder=2.6+noise(along,i+side)*2.2,x=p.x-dz*side*shoulder,z=p.z+dx*side*shoulder,key=Math.round(x/4)+','+Math.round(z/4);
    if(used.has(key)||!this.clearForDecoration(x,z,.7))continue;used.add(key);
    const start=positions.length/3,seed=patches++,rx=1.15+noise(seed,41)*1.25,rz=.8+noise(seed,42)*.9,segments=12;
    const vertex=(px:number,pz:number,alpha:number)=>{positions.push(px,this.height({x:px,z:pz})+.018,pz);uvs.push(px/tile,pz/tile);vertexColors.push(1,1,1,alpha);};
    vertex(x,z,.34);
    for(const ring of [.6,1])for(let j=0;j<segments;j++){const angle=(j+noise(j,seed+51)*.45)*Math.PI*2/segments,r=ring*(.65+noise(j,seed)*.65);vertex(x+Math.cos(angle)*rx*r,z+Math.sin(angle)*rz*r,ring===1?0:.38);}
    for(let j=0;j<segments;j++){const next=(j+1)%segments;indices.push(start,start+1+next,start+1+j);const inner=start+1+j,innerNext=start+1+next,outer=start+1+segments+j,outerNext=start+1+segments+next;indices.push(inner,innerNext,outer,innerNext,outerNext,outer);}
   }
  }
  if(indices.length)this.surface('GrassCover',positions,indices,uvs,'#ffffff',vertexColors);
 }
 private buildRoads(plan:ReturnType<typeof planWalkingRoads>){
  this.accessRoutes=plan.access;
  this.roadsForDressing=plan.roads;
  for(const {path,width} of plan.roads){
   this.roadNetwork.push(path);
   this.roadRibbon(this.scenicRoad(path),width);
  }
 }
 // Continue only the painted ribbon. Off-map points must never become
 // navigation targets, decoration anchors, or extra travel triggers.
 private scenicRoad(path:Point[]):Point[]{
  if(this.area.kind==='underground'||this.area.kind==='interior')return path;
  const p=path[path.length-1],exit=this.area.exits.find(e=>Math.hypot(e.x-p.x,e.z-p.z)<.1);
  if(!exit||UNDERGROUND_ACCESS[exit.id]||!/^[SHBF]\d\d$/.test(exit.to))return path;
  const dx=Math.abs(p.x)>=this.area.width/2-2.1?Math.sign(p.x):0;
  const dz=!dx&&Math.abs(p.z)>=this.area.depth/2-2.1?Math.sign(p.z):0;
  if(!dx&&!dz)return path;
  const deck=this.terrain.mineCrossing?.deck,span=deck&&deck.x===p.x&&deck.z===p.z?deck.width/2:0;
  const result=path.slice(),turn=Math.sin(p.x+p.z)*.021;
  for(let i=1;i<=24;i++){
   const bend=turn*Math.max(0,i-span-3)**2,x=p.x+dx*i-dz*bend,z=p.z+dz*i+dx*bend;
   if(i>span&&this.terrain.waters.some(w=>Math.abs(z-w.z)<w.depth/2&&waterInset(w,x,z)>-1))break;
   result.push({x,z});
  }
  return result;
 }
 private asset(key:string,x:number,y:number,z:number,size:PropSize={},parent=this.root){const node=EnvironmentAssets.place(key,parent,new Vec3(x,y,z),size,this.painted);this.flatMapObjects.push({node,key,kind:'asset'});if(key==='lantern'||key==='candlestick'||key==='firepit')this.practicalSources.push({node,kind:key,height:size.height??.4});return node;}
 private decoration(key:string,x:number,y:number,z:number,size:PropSize,terrainRole:'verge'|'ground-cluster'|'framing'){
  const node=this.asset(key,x,y,z,size),record=this.flatMapObjects[this.flatMapObjects.length-1];record.decorative=true;record.terrainRole=terrainRole;return node;
 }
 private carpet(x:number,z:number,w:number,d:number,tint='#6a4c55'){
  // World-sized UVs keep a small woven rug from becoming one stretched swatch.
  const y=this.height({x,z})+.035,tile=SurfaceMaterials.tileMetres('fabric');
  this.surface('WovenRug',[x-w/2,y,z-d/2,x+w/2,y,z-d/2,x-w/2,y,z+d/2,x+w/2,y,z+d/2],[0,2,1,1,2,3],[0,0,w/tile,0,0,d/tile,w/tile,d/tile],tint);
  const trim=(xx:number,zz:number,ww:number,dd:number,color:string)=>{const part=this.box('WovenRugTrim',xx,y+.018,zz,ww,.008,dd,color);if(!this.painted)part.getComponent(MeshRenderer)!.shadowCastingMode=0;};
  for(const side of [-1,1]){trim(x+side*(w/2-.13),z,.055,d-.15,'#889797');trim(x,z+side*(d/2-.13),w-.15,.055,'#889797');}
  for(const side of [-1,1]){trim(x+side*(w/2-.24),z,.025,d-.4,'#394954');trim(x,z+side*(d/2-.24),w-.4,.025,'#394954');}
 }
 private indoorFloor(){
  const {id}=this.area;
  if(houseFabric[id]&&!this.painted){
   const material=new Material();
   material.initialize({effectName:'builtin-standard',defines:{USE_ALBEDO_MAP:true,USE_VERTEX_COLOR:true}});
   material.setProperty('roughness',.86);this.materials.set('DoorLeaves',material);
   this.doors=new TownDoorLeaves(this.area,this.root,p=>this.height(p),material,this.root.layer,this.generatedMeshes);
   this.loadAsset(DOOR_LEAF_ATLAS+'/texture',Texture2D,(error,atlas)=>{
    if(error){console.warn('[World] Door leaf texture',error);return;}
    if(material.isValid)material.setProperty('mainTexture',atlas);
   });
  }
  if(id==='S01-T3'){
   const hearth=this.area.obstacles.find(o=>o.kind==='forge')!;
   this.box('HearthStone',hearth.x,.025,hearth.z+.5,hearth.width+.75,.035,hearth.depth+1.65,'#898a83');
  }
  buildTownArchitecture(this.area,p=>this.height(p),(name,x,y,z,w,h,d,color,surface)=>
   this.roomPart(name,x,y,z,w,h,d,color,surface));
 }
 private buildRoomLanding(){
  // The walking camera can still be at street zoom when the street disappears.
  // Continuous stone courses tuck under the sill and catch oblique ground rays.
  const {width,depth}=this.area,positions:number[]=[],indices:number[]=[],uvs:number[]=[],colors:number[]=[];
  const building=AREAS.S01.buildings.find(b=>b.enter===this.area.id);
  const centerZ=building?courtOffsetZ(building):0,tile=SurfaceMaterials.tileMetres('cobble');
  const courses=[{offset:-.45,shade:.66},{offset:.12,shade:.77},{offset:1.15,shade:.98},{offset:160,shade:.98}];
  for(const {offset,shade} of courses){
   const start=positions.length/3,x=width/2+offset,z=depth/2+offset;
   for(const [px,pz] of [[-x,-z],[-x,z],[x,z],[x,-z]]){
    positions.push(px,-.07,pz);uvs.push(px/tile,(pz-centerZ)/tile);
    colors.push(shade,shade*.945,shade*.86,1);
   }
   if(start)for(let edge=0;edge<4;edge++){
    const inner=start-4+edge,next=start-4+(edge+1)%4;
    indices.push(inner,inner+4,next+4,inner,next+4,next);
   }
  }
  const landing=this.surface('RoomFoundationStone',positions,indices,uvs,'#b7a78f',colors,false).node;
  landing.layer=WALKING_VIEW_LAYER;landing.active=false;this.roomLanding=landing;
 }
 /** Fitted furniture and wall panels use their actual XZ footprint in both views. */
 private roomPart(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,surface:RoomSurface='wood'){
  const node=this.box(name,x,y,z,w,h,d,color);
  if(this.painted)this.roomParts.push({node,surface,color:rgb(color)});
  else if(name==='GableInfill')node.getComponent(MeshRenderer)!.mesh=this.mesh('gable');
  else if(surface==='relief'){
   let material=this.materials.get('ReliefTablet');
   if(!material){
    material=new Material();material.initialize({effectName:'builtin-unlit',defines:{USE_TEXTURE:true}});
    this.materials.set('ReliefTablet',material);
    const target=material;
    this.loadAsset(reliefResource(this.area.id)+'/texture',Texture2D,(error,texture)=>{
     if(error){console.warn('[World] Door relief',error);return;}
     if(target.isValid)target.setProperty('mainTexture',texture);
    });
   }
   const renderer=node.getComponent(MeshRenderer)!;renderer.mesh=this.mesh('box');renderer.setSharedMaterial(material,0);
  }
  return node;
 }
 private worktop(o:Obstacle){
  const {x,z,width:w,depth:d,height:h}=o,y=this.height(o),top=y+h;
  if(o.kind!=='counter'){
   for(const xx of [-1,1])for(const zz of [-1,1])
    this.roomPart('TableLeg',x+xx*(w/2-.18),y+h*.46,z+zz*(d/2-.14),.15,h*.92,.15,'#79624f');
   this.roomPart('TableApron',x,top-.2,z,w-.2,.22,d-.16,'#a08064');
   this.roomPart('TimberCounterRim',x,top-.11,z,w,.09,d,'#72563e');
   this.roomPart('TimberWorktop',x,top-.045,z,w,.09,d,'#d9ba90');
  }
  const seller=o.kind==='counter'?this.area.objects.find(object=>object.staffPosition&&Math.abs(object.x-x)<=w/2&&Math.abs((object.z+object.staffPosition.z)/2-z)<d/2):undefined;
  if(o.kind==='counter'){
   const row=COUNTER_ROWS[seller?.merchant??'']??(this.area.id==='S01-T4'?2:1);
   this.fittedCounters.push({obstacle:o,floor:y,row,crest:!!seller});
   this.counterFixtures(o,row,!!seller);
  }
  if(!seller){
   this.asset('books',x-w*.32,top+.01,z,{width:.55,height:.13,depth:.36,yaw:-8});
   this.asset('candlestick',x+w*.34,top+.01,z,{height:.32});return;
  }
  // Keep the tallest instrument out of the sightline between clerk and customer.
  const display=x+(seller.x>x?-1:1)*w*.23,service=2*x-display;
  const wares=(key:string,xx:number,dz:number,width:number,height:number,depth:number,fallback:string)=>{
   const zz=z+dz;
   if(!this.painted){this.asset(fallback,xx,top+.014,zz,{width,height,depth});return;}
   const node=new Node(key);this.root.addChild(node);node.setPosition(xx,top+.014+(key==='counter-vitrine'?.08:key==='gem-samples'?-.09:0),zz);
   this.flatMapObjects.push({key,node,kind:'structure',dimensions:new Vec3(width,height,depth)});
  };
  if(seller.merchant==='supplies'){
   wares('counter-scales',display,0,1,.97,.62,'candlestick');
   wares('red-flask',service-.24,.09,.37,.51,.32,'jug');wares('blue-flask',service+.14,-.12,.31,.54,.29,'jug');
   wares('linen-rolls',service+.5,.15,.43,.27,.31,'books');
  }else if(seller.merchant==='jeweler'){
   wares('counter-vitrine',x+w*.34,-.04,1.55,1.32,.82,'chest');
   wares('gem-samples',x-w*.34,0,.94,.09,.87,'bowl');
  }else{
   wares('counter-ledger',display,-.04,1.25,1,.7,'books');
   this.roomPart('ContractFolio',service-.3,top+.02,z,.52,.028,.4,'#cebc99','plain');
   this.asset('candlestick',service+.3,top+.01,z,{height:.38});
  }
 }
 private counterFixtures(o:Obstacle,row:number,staffed:boolean){
  const {x,z,width:w,depth:d,height:h}=o,y=this.height(o);
  const timber=(name:string,dx:number,dy:number,dz:number,width:number,height:number,depth:number,color:string)=>
   this.roomPart(name,x+dx,y+dy,z+dz,width,height,depth,color,'wood');
  const metal=(name:string,dx:number,dy:number,dz:number,width:number,height:number,depth:number,color:string)=>
   this.roomPart(name,x+dx,y+dy,z+dz,width,height,depth,color,'plain');
  if(staffed&&row===0){
   for(const side of [-1,1])for(let col=0;col<3;col++)for(let tier=0;tier<2;tier++){
    const dx=side*(.92+col*.55),dy=.38+tier*.32;
    timber('ApothecaryDrawer',dx,dy,d/2-.044,.5,.27,.14,'#a47a53');
    metal('DrawerLabel',dx,dy+.032,d/2+.032,.18,.066,.018,'#ceb689');
    metal('DrawerKnob',dx,dy-.052,d/2+.058,.077,.064,.065,'#765638');
   }
  }else if(staffed&&row===1){
   timber('WritingApron',0,h-.25,-d*.31,w-.3,.27,.15,'#684634');
   timber('FootRail',0,.21,-d*.23,w*.64,.10,.12,'#8e6040');
  }else if(!staffed&&row===2){
   const wood='#a1825a';
   for(const side of [-1,1])for(const fore of [-1,1])
    timber('TrestleLeg',side*w*.39,h*.44,fore*d*.3,.24,h*.88,.23,wood);
   for(const fore of [-1,1])timber('PackingRail',0,h-.22,fore*d*.32,w-.16,.22,.15,wood);
   for(let board=0;board<3;board++)timber('ToolShelf',0,.28,(board-1)*d*.22,w*.81,.1,d*.18,wood);
   for(let board=0;board<4;board++)timber('WorkPlank',0,h-.085,(board-1.5)*d*.24,w,.15,d*.232,'#b69770');
   this.asset('crate',x+w*.26,y+.33,z,{width:1.06,height:.47,depth:.64});
   this.asset('books',x-w*.22,y+.34,z,{width:.7,height:.23,depth:.48});
  }else if(!staffed&&row===1){
   const end=-w*.22;
   for(const side of [-1,1])timber('WicketPost',end+side*.68,h+.44,-d*.28,.1,.88,.12,'#865c3e');
   timber('WicketHeader',end,h+.86,-d*.28,1.47,.14,.17,'#9d7550');
   for(let i=0;i<5;i++)metal('WicketBar',end+(i-2)*.24,h+.59,-d*.28,.042,.48,.045,'#9a7951');
  }
 }
 private nativeCounterJoinery(){
  const geometry=counterGeometry(this.fittedCounters);if(!geometry.indices.length)return;
  const mesh=utils.createMesh(geometry,undefined,{calculateBounds:true});
  this.generatedMeshes.add(mesh);
  const node=new Node('FittedCounters');this.root.addChild(node);
  const material=new Material();material.initialize({effectName:'builtin-unlit',defines:{USE_TEXTURE:true,USE_VERTEX_COLOR:true}});
  this.materials.set('FittedCounters',material);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=1;
  this.loadAsset(COUNTER_ATLAS+'/texture',Texture2D,(error,asset)=>{
   if(!node.isValid||!material.isValid)return;
   if(error){console.warn('[World] Counter joinery texture',error);return;}
   material.setProperty('mainTexture',asset);
  });
 }
 private roomWall(o:Obstacle){
  const {x,z,width:w,depth:d}=o,y=this.height(o),horizontal=w>d,length=Math.max(w,d);
  const outside=horizontal?Math.abs(z)>this.area.depth/2-1:Math.abs(x)>this.area.width/2-1;
  const front=horizontal?z>0:x>0;
  const house=houseFabric[this.area.id];
  const h=outside&&front?Math.min(o.height,.88):outside&&house&&o.height>1?house.eaves:o.height;
  const panel=(name:string,offset:number,bottom:number,span:number,height:number,thickness:number,color:string,surface:RoomSurface)=>
   this.roomPart(name,x+(horizontal?offset:0),y+bottom+height/2,z+(horizontal?0:offset),horizontal?span:thickness,height,horizontal?thickness:span,color,surface);
  const thick=Math.min(w,d),bars=o.kind==='bars',masonry=this.area.id==='S01-T6';
  panel('WallFootStone',0,0,length,.31,thick+.035,'#a29785','stone');
  if(!bars)panel('RoomPlaster',0,.3,length,h-.3,thick,masonry?'#b6ada0':'#c8b79d',masonry?'stone':'plaster');
  const bays=Math.max(1,Math.ceil(length/(bars?.27:2.6)));
  if(!bars&&this.area.id==='S01-T2'&&h>1.4){
   panel('OakWainscot',0,.30,length,.46,thick+.018,'#a38972','wood');
   panel('OakSkirting',0,.30,length,.09,thick+.066,'#816b55','wood');
   for(let i=0;i<bays;i++){
    const t=((i+.5)/bays-.5)*length;
    panel('RaisedPanel',t,.42,length/bays-.25,.25,thick+.038,'#baa084','wood');
   }
  }
  for(let i=0;i<=bays;i++){
   const t=(i/bays-.5)*(length-.12);
   panel(bars?'MetalBar':'TimberPost',t,.29,bars?.065:.13,h-.29,thick+.045,bars?'#505653':'#826b52',bars?'plain':'wood');
  }
  panel(bars?'MetalRail':'TimberBeam',0,h-.108,length,.133,thick+.08,bars?'#4c5151':'#856d53',bars?'plain':'wood');
  if(bars||h>1.4)panel(bars?'MetalRail':'TimberDado',0,bars?.92:.72,length,.09,thick+.05,bars?'#555958':'#9a7f60',bars?'plain':'wood');
  if(outside&&!front&&!masonry&&length>3){
   // Narrow leaded windows belong between the posts, above the working surface.
   const offset=(.5/bays-.5)*(length-.12),span=Math.min(1.25,length/bays-.24);
   panel('WindowFrame',offset,1.32,span,1.02,thick+.07,'#6b5743','wood');
   panel('WindowGlass',offset,1.44,span-.19,.78,thick+.085,'#95a59a','plain');
   panel('WindowMullion',offset,1.44,.06,.78,thick+.1,'#806951','wood');
   panel('WindowMullion',offset,1.79,span-.19,.065,thick+.1,'#806951','wood');
  }
 }
 private tableware(x:number,y:number,z:number,w:number,d:number,parent=this.root){
  for(const side of [-1,1])this.asset('bowl',x+side*w*.27,y,z+d*.18,{width:.29,height:.12,depth:.28},parent);
  this.asset('jug',x+w*.12,y,z-d*.18,{width:.3,height:.32,depth:.24,yaw:25},parent);
  this.asset('candlestick',x-w*.25,y,z-d*.15,{height:.36},parent);
 }
 private furnishing(o:Obstacle):boolean {
  const x=o.x,z=o.z,w=o.width,d=o.depth,h=o.height,y=this.height(o);
  const placement=this.scenePlacements.get(o);
  if(placement){
   const {key,width,height,depth,yaw}=placement;
   this.asset(key,x,y,z,{width,height,depth,yaw});
   if(placement.dressing==='supper'){
    this.asset('jug',x-.2,y+height+.018,z-.15,{height:.25,width:.22,depth:.21,yaw:25});
    this.asset('bowl',x+.22,y+height+.018,z+.28,{height:.10,width:.27,depth:.26});
   }else if(placement.dressing==='ledger'){
    this.asset('books',x-.12,y+height+.018,z-.03,{width:.42,height:.13,depth:.32,yaw:-12});
    this.asset('bowl',x+.25,y+height+.018,z+.28,{height:.09,width:.23,depth:.23});
   }else if(placement.dressing==='sideboard'){
    this.asset('jug',x-.62,y+height+.01,z,{height:.29,width:.22,depth:.2});
    this.asset('bowl',x+.35,y+height+.01,z,{height:.1,width:.28,depth:.25});
    this.asset('books',x,y+.13,z-.1,{width:.58,height:.16,depth:.32});
   }
   return true;
  }
  if(o.kind==='counter'||o.kind==='desk'){this.worktop(o);return true;}
  if(this.area.kind==='interior'&&(o.kind==='wall'||o.kind==='bars')){this.roomWall(o);return true;}
  if(o.kind==='table'){
   this.asset(this.layoutObstacles.includes(o)&&o.x>0?'round-table':'table',x,y,z,{width:w,height:h,depth:d});this.tableware(x,y+h+.018,z,w,d);
   return true;
  }
  if(o.kind==='bench'){
   const seats=Math.max(2,Math.floor(w/1.1));for(let i=0;i<seats;i++)this.asset(i%2===0?'chair':'stool',x-w/2+(i+.5)*w/seats,y,z,{width:Math.min(.65,w/seats-.1),height:i%2===0?h*2.4:h,depth:Math.min(.65,d),yaw:180});return true;
  }
  if(o.kind==='shelf'&&this.area.kind==='interior'){
   // Back-stock fits the joinery instead of repeating a freestanding bookcase picture.
   this.roomPart('WoodShelfBack',x,y+h/2,z-d*.43,w,h,.09,'#927659');
   for(const side of [-1,1])this.roomPart('WoodShelfEnd',x+side*(w/2-.07),y+h/2,z,.14,h,d,'#ad916b');
   for(let level=0;level<3;level++){
    const yy=y+.15+level*(h-.37)/2;
    this.roomPart('WoodShelfBoard',x,yy,z,w,.095,d,'#be9e76');
    const bins=Math.max(1,Math.floor(w/1.1));
    for(let i=0;i<bins;i++){
     const xx=x+((i+.5)/bins-.5)*(w-.17);
     if(this.area.id==='S01-T3'){
      const billet=w/bins*.47;
      for(const offset of [-.14,.1])this.roomPart('MetalBillet',xx,yy+.11,z+offset,billet,.12,.17,'#45505a','plain');
      this.roomPart('MetalBillet',xx-.06,yy+.22,z-.02,billet*.83,.1,.14,'#687078','plain');
     }
     else this.asset(this.area.id==='S01-T4'?'crate':level===1&&i%2===0?'jug':'books',xx,yy+.055,z+.055,{width:Math.min(.72,w/bins*.64),height:level===1?.32:.24,depth:d*.7});
    }
   }return true;
  }
  if(o.kind==='shelf'){
   const bays=Math.max(1,Math.round(w/1.7));for(let i=0;i<bays;i++){
    const xx=x-w/2+(i+.5)*w/bays;this.asset('shelf',xx,y,z,{width:w/bays-.08,height:h,depth:d});
    for(let level=0;level<3;level++){
     const yy=y+h*(.1+level*.27);
     if((i+level)%3===0)this.asset('jug',xx,yy,z-d*.08,{height:h*.21,width:w/bays*.24,depth:d*.48,yaw:i*53});
     else this.asset('books',xx,yy,z-d*.13,{width:w/bays*.72,height:h*.21,depth:d*.57});
    }
   }return true;
  }
  if(o.kind==='apothecary'||o.kind==='jewel-bench'){
   if(this.painted)this.flatMapObjects.push({node:this.colliders[this.colliders.length-1].node,key:o.kind,kind:'structure',dimensions:new Vec3(w,h,d),centered:true});
   else if(o.kind==='apothecary'){
    this.asset('shelf',x,y,z,{width:w,height:h,depth:d});
    for(const offset of [-.32,0,.32])this.asset('jug',x+w*offset,y+h*.42,z-d*.2,{width:.31,height:.45,depth:.28});
   }else{
    this.asset('table',x,y,z,{width:w,height:h,depth:d});this.asset('bowl',x-.5,y+h,z,{width:.36,height:.15,depth:.36});
    this.asset('lantern',x+.8,y+h,z,{height:.48});
   }
   return true;
  }
  if(o.kind==='forge'){
   this.flatMapObjects.push({node:this.colliders[this.colliders.length-1].node,key:this.area.id==='S01-T3'?'smithy-hearth':'forge',kind:'structure',dimensions:new Vec3(w,h,d),centered:true});
   if(this.area.id==='S01-T3'){
    // The painted elevation includes the anvil, bellows and coals on this footprint.
    const cx=x-w*.06,cz=z-d*.09;
    this.asset('firepit',cx,y+.8,cz,{width:w*.42,height:.69,depth:d*.51});
    if(!this.painted){
     this.box('ForgeStone',cx,y+.4,cz,w*.72,.8,d*.72,colors.darkStone);
     this.box('FirebrickBack',cx,y+1.2,cz-d*.30,w*.66,.94,.26,'#513e34');
     for(const side of [-1,1])this.box('FirebrickJamb',cx+side*w*.28,y+1.26,cz,w*.12,1.16,d*.64,'#8b6e53');
     this.box('IronHoodRim',cx,y+1.86,cz,w*.76,.2,d*.8,'#423d36');
     this.shape('IronSmokeHood','cone',new Vec3(cx,y+2.48,cz),new Vec3(w*.81,1.16,d*.86),'#534c42');
     this.box('StoneFlue',cx,y+3.25,cz,w*.24,1.34,d*.32,colors.darkStone);
     this.box('StoneFlueCap',cx,y+3.97,cz,w*.29,.16,d*.39,'#91836f');
     const ax=x-w*.28,az=z+d*.32;
     this.shape('AnvilStump','cylinder',new Vec3(ax,y+.26,az),new Vec3(.87,.52,.76),'#7b5439');
     this.box('AnvilFoot',ax,y+.57,az,.66,.12,.43,'#4c4c4a');
     this.box('AnvilWaist',ax,y+.7,az,.34,.24,.29,'#4c4c4a');
     this.box('AnvilFace',ax,y+.86,az,.9,.17,.42,'#676662');
     this.shape('AnvilHorn','cone',new Vec3(ax-.61,y+.86,az),new Vec3(.19,.42,.35),'#676662',this.root,new Vec3(0,0,90));
    }
    return true;
   }
   this.box('ForgeStone',x,y+.34,z,w,.68,d,colors.darkStone);this.asset('firepit',x,y+.69,z,{width:w*.72,height:.52,depth:d*.78});
   this.box('Anvil',x-w*.28,y+1.12,z-d*.21,w*.28,.28,d*.3,'#565957');return true;
  }
  if(o.kind==='wall'){
   const indoor=this.area.kind==='interior',height=indoor&&((w>d&&z>this.area.depth*.23)||(d>w&&x>this.area.width*.23))?Math.min(h,1.1):h;
   this.box('PlasterWall',x,y+height/2,z,w,height,d,indoor?'#c4cbd0':colors.stone);this.box('WallFootStone',x,y+.18,z,w+.04,.36,d+.04,colors.darkStone);
   const horizontal=w>d,length=horizontal?w:d;for(let k=-length/2+.2;k<length/2;k+=3.5){
    this.box('TimberPost',x+(horizontal?k:0),y+height/2,z+(horizontal?0:k),horizontal?.16:w+.045,height,horizontal?d+.045:.16,colors.timber);
    if(indoor&&height>2){const panel=this.box('TimberBrace',x+(horizontal?k+.75:0),y+height*.7,z+(horizontal?0:k+.75),horizontal?1.6:w+.06,.09,horizontal?d+.06:1.6,colors.timber);panel.setRotationFromEuler(horizontal?0:35,0,horizontal?35:0);}
   }
   this.box('TimberBeam',x,y+height-.1,z,w+.05,.16,d+.05,colors.timber);
   if(indoor&&height>2)this.box('TimberDado',x,y+.88,z,w+.06,.09,d+.06,colors.timber);return true;
  }
  return false;
 }
 private roadRibbon(path:Point[],width:number){
  const samples=[{x:path[0].x,z:path[0].z,along:0}];let distance=0;
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z);
   if(length<.015)continue;
   const steps=Math.max(path.length===2?2:1,Math.ceil(length/.65));
   for(let j=1;j<=steps;j++)samples.push({x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps,along:distance+length*j/steps});
   distance+=length;
  }
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[],vertexColors:number[]=[];
  const tile=SurfaceMaterials.tileMetres(this.area.kind==='town'||this.area.kind==='underground'?'cobble':'earth');
  const finish=this.mapArt.road.key,paved=finish==='cobble'||finish==='flagstone';
  if(samples.length<2)return;
  // The two wheel tracks share the road mesh and world UVs. Short footpaths
  // and laid stone keep a continuous walking surface through the middle.
  const cartway=!paved&&width>=2.4,columns=cartway?9:5;
  const nightPaving=paved&&this.area.campaignRegion==='R4';
  const fadeLength=Math.min(distance*.38,paved?.75:1.35);
  const join=(p:Point)=>this.onBridgeDeck(p.x,p.z,1.8)||this.area.exits.some(e=>e.doorway&&Math.hypot(e.x-p.x,e.z-p.z)<1.4);
  const startJoint=join(samples[0]),endJoint=join(samples[samples.length-1]);
  for(let i=0;i<samples.length;i++){
   const {x,z}=samples[i],before=samples[Math.max(0,i-1)],after=samples[Math.min(samples.length-1,i+1)];
   const dx=after.x-before.x,dz=after.z-before.z,len=Math.hypot(dx,dz)||1;
   const shoulder=(side:number)=>{
    const worn=paintedField(x*.25+side*11,z*.25+side*6);
    const chips=paintedField(x*.71-side*17,z*.71+side*3);
    const limit=width/2-.07+.45*worn+.29*chips;
    if(Math.abs(x)>this.area.width/2-.15||Math.abs(z)>this.area.depth/2-.15)return limit;
    const clear=(r:number)=>!this.navigation.blockedAt(x-dz/len*r*side,z+dx/len*r*side,.06);
    if(clear(limit*.5)&&clear(limit))return limit;
    let low=0,high=clear(limit*.5)?limit:limit*.5;
    for(let n=0;n<4;n++){const mid=(low+high)/2;if(clear(mid))low=mid;else high=mid;}
    return low;
   };
   const left=shoulder(-1),right=shoulder(1);
   // Fade across the junction, leaving stone thresholds and abutments intact.
   const along=samples[i].along;
   const fade=Math.min(1,startJoint?1:along/fadeLength,endJoint?1:(distance-along)/fadeLength);
   const grain=paintedField(.72*x,.72*z),traffic=paintedField(.18*x+7,.18*z);
   const wear=(nightPaving?.74:paved?.65:.45)+.14*grain;
   const vertex=(offset:number,alpha:number,shade:number)=>{
    const px=x-dz/len*offset,pz=z+dx/len*offset;
    positions.push(px,this.height({x:px,z:pz})+.035,pz);uvs.push(px/tile,pz/tile);
    vertexColors.push(shade,shade,shade,alpha*fade);
   };
   const verge=(offset:number)=>vertex(offset*(.82+.18*fade),0,.85);
   const track=(span:number)=>{
    // Stable axle spacing, even where a rock or bank narrows one shoulder.
    const gauge=Math.min(.58+.08*traffic,Math.abs(span)*.52);
    const side=Math.sign(span);
    const rut=.81+.15*paintedField(x*.53+side*5,z*.53);
    const outer=span*(.63+.12*grain),inner=side*gauge*.64;
    if(side<0)vertex(outer,.60+.24*grain,.94);
    else vertex(inner,.93,1);
    vertex(side*gauge,1,1-(1-rut)*fade);
    if(side<0)vertex(inner,.93,1);
    else vertex(outer,.60+.24*grain,.94);
   };
   verge(-left);
   if(cartway){
    track(-left);vertex(0,.67+.26*traffic,1);track(right);
   }else{
    vertex(-left*wear,.8+.14*grain,.94);
    vertex(0,paved?1:.84+.14*traffic,1);
    vertex(right*wear,.8+.14*grain,.94);
   }
   verge(right);
   if(i===samples.length-1)continue;
   const midX=(x+after.x)/2,midZ=(z+after.z)/2;
   if(this.onBridgeDeck(midX,midZ))continue;
   for(let k=0;k<columns-1;k++){const j=i*columns+k;indices.push(j,j+1,j+columns,j+1,j+columns+1,j+columns);}
  }
  if(indices.length)this.surface('Road',positions,indices,uvs,this.area.kind==='underground'?'#77756a':colors.dirt,vertexColors);
 }
 private building(b:Building){const n=new Node(b.name);this.root.addChild(n);n.setPosition(b.x,this.height(b),b.z);if(b.rotation)n.setRotationFromEuler(0,b.rotation,0);const w=b.width,d=b.depth,h=b.height;
  if(PALACE_SITES[this.area.id]?.landmark===b.name){this.palaceRoot=n;return;}
  if(this.area.id==='S17'&&b.name==='洞口石门框')return;
  const index=this.area.buildings.indexOf(b),site=highlandSites[this.area.id]?.[index];
  const facade=regionalFacades[this.area.id]?.[index];
  const house=streetHouses.get(b);
  // Public doors use -Z as the local front. HouseGeometry draws towards +Z.
  if(house)n.setRotationFromEuler(0,(b.rotation??0)+180,0);
  const key=marketStalls.get(b)??facade??site?.[6]??(this.area.kind==='underground'?'ruin':b.style);
  // Allow taller silhouettes inside the original blocked plot. This only
  // changes the height budget of the painting, never the collision bounds.
  const elevation=key==='gothic-chancery'||key==='gothic-nave'?Math.max(h,w*.88):h;
  this.flatMapObjects.push({node:n,key,kind:'building',interior:b.enter,streetHouse:house,dimensions:new Vec3(w,elevation,d)});
  // The regional paintings include their doors, machinery and timberwork.
  if(house||this.painted&&facade)return;
  if(this.area.id==='S01'&&b.enter){n.setRotationFromEuler(0,0,0);n.setPosition(b.x,this.height(b)+TOWN_FLOOR_RISE,b.z);return;}
  if(this.painted&&this.area.id==='S01'&&!b.enter)return;
  if(b.style==='tent'){this.shape('Canvas','cone',new Vec3(0,h/2,0),new Vec3(w,h,d),this.area.id==='S09'?'#596c78':'#bfc9c6',n);this.box('Door',0,h*.28,-d*.43,w*.28,h*.5,.06,colors.timber,n);return;}
  if(b.style==='ruin'){for(const x of [-w/2,w/2])this.box('BrokenStone',x,h*.32,0,.65,h*.64,d,colors.stone,n);this.box('BrokenStone',0,h*.2,d/2,w,h*.4,.65,colors.darkStone,n);for(let i=0;i<5;i++)this.asset('rocks-'+i,(noise(i,3)-.5)*w,0,(noise(i,4)-.5)*d,{width:1.3,height:.7,depth:1.1,yaw:i*47},n);return;}
  if(this.area.kind==='underground'){this.undergroundMasonry(b,n);return;}
  if(this.area.id==='S01'){this.townFacade(b,n);return;}
  const stone=b.style==='tower'||b.style==='gate'||b.style==='workshop';this.box('Plaster',0,h/2,0,w,h,d,stone?'#a9b5bd':'#c6cdd0',n);this.box('FoundationStone',0,.4,0,w+.16,.8,d+.16,colors.darkStone,n);
  for(const x of [-w*.48,w*.48])for(const z of [-d*.48,d*.48])this.box('Timber',x,h/2,z,.18,h,.18,colors.timber,n);
  for(const y of [1.1,h-.2]){this.box('Timber',0,y,-d/2-.035,w,.12,.1,colors.timber,n);this.box('Timber',-w/2-.035,y,0,.1,.12,d,colors.timber,n);}
  this.box('DoorFrame',0,1.2,-d/2-.09,1.35,2.4,.18,colors.timber,n);this.asset('door',0,0,-d/2-.2,{width:1.2,height:2.4,depth:.15},n);
  for(const side of [-1,1]){this.box('WindowFrame',side*w*.28,1.8,-d/2-.1,1.1,1.25,.12,colors.timber,n);this.box('WindowGlow',side*w*.28,1.8,-d/2-.18,.85,.95,.06,'#a9c7d5',n);this.box('Mullion',side*w*.28,1.8,-d/2-.22,.07,1.05,.05,colors.timber,n);}
  const pitch=30;for(const side of [-1,1])this.shape('Roof','box',new Vec3(side*w*.25,h+.65,0),new Vec3(w*.61,.18,d+.7),colors.roof,n,new Vec3(0,0,side*pitch));
  this.box('RoofRidge',0,h+1.4,0,.16,.2,d+.8,colors.timber,n);
  this.box('ChimneyStone',w*.28,h+1.3,d*.2,.65,2,.7,colors.stone,n);
  this.asset('lantern',w*.16,1.35,-d/2-.33,{height:.58},n);
  for(const side of [-1,1])this.shape('TimberBrace','box',new Vec3(side*w*.3,h*.54,-d/2-.055),new Vec3(w*.37,.14,.12),colors.timber,n,new Vec3(0,0,side*37));
  if(b.style==='mill'){const hub=new Node('Waterwheel');n.addChild(hub);hub.setPosition(w/2+.55,1.7,0);this.flatMapObjects.push({node:hub,key:'waterwheel',kind:'structure',dimensions:new Vec3(3.4,3.4,1.2),centered:true});for(let i=0;i<10;i++){const a=i*36;this.shape('WheelSpoke','box',new Vec3(0,0,0),new Vec3(.16,.15,3.2),colors.wood,hub,new Vec3(a,0,0));}for(const x of [-.35,.35])this.shape('WheelRim','cylinder',new Vec3(x,0,0),new Vec3(3.4,.12,3.4),colors.wood,hub,new Vec3(0,0,90));}
  if(b.style==='gate'){this.box('GatePostStone',-w*.7,2.6,0,1.1,5.2,1.6,colors.stone,n);this.box('GatePostStone',w*.7,2.6,0,1.1,5.2,1.6,colors.stone,n);this.box('GateLintel',0,4.7,0,w*1.5,.9,1.5,colors.stone,n);}
 }
 private undergroundMasonry(b:Building,n:Node){
  // Retain the blocked building footprint, but use cellar masonry and original
  // rock caps rather than above-ground cottage roofs inside the cavern.
  const w=b.width,d=b.depth,h=Math.min(4.4,b.height),front=-d/2;
  this.box('DungeonWallStone',0,h*.45,0,w,h*.9,d,'#777b70',n);
  this.box('DungeonWallFootStone',0,.28,0,w+.02,.56,d+.02,colors.darkStone,n);
  for(const x of [-w/2+.32,w/2-.32])this.box('DungeonPierStone',x,h*.47,front+.22,.62,h*.94,.48,colors.stone,n);
  const bays=Math.max(2,Math.round(w/5));
  for(let i=0;i<bays;i++)this.asset('rocks-'+i%6,-w/2+(i+.5)*w/bays,h*.73,0,{width:w/bays*.99,height:h*.38,depth:d*.96,yaw:i*41},n);
  for(const side of [-1,1]){
   const x=side*w*.29;this.box('DungeonRecess',x,1.8,front-.018,1.05,.8,.035,'#202c39',n);
   this.box('DungeonLintelStone',x,2.27,front+.04,1.4,.17,.19,colors.stone,n);
   for(const bar of [-.28,0,.28])this.box('DungeonIronGrille',x+bar,1.8,front-.05,.045,.8,.045,'#4e5e6b',n);
  }
  this.box('DungeonDoorFrameStone',0,1.28,front+.1,1.8,2.56,.28,colors.darkStone,n);
  this.asset('door',0,0,front-.055,{width:1.22,height:2.24,depth:.12},n);
  this.box('DungeonThresholdStone',0,.07,front+.05,1.95,.14,.28,colors.stone,n);
  this.asset('lantern',1.15,1.58,front-.24,{height:.47},n);
 }
 private townFacade(b:Building,n:Node){
  const w=b.width,d=b.depth,h=b.height,front=-d/2,workshop=b.style==='workshop',warehouse=b.style==='barn';
  // Recess the plaster rather than expanding the ground-level footprint. Every
  // sill, jamb and post remains inside the existing Navigation/Bullet building.
  this.box('Plaster',0,h/2,.3,w,h,d-.6,workshop?'#9aabb1':'#c3cbce',n);
  this.box('FoundationStone',0,.37,0,w,.74,d,colors.darkStone,n);
  this.box('WallFootStone',0,.85,front+.25,w,.22,.5,colors.stone,n);
  for(const x of [-w/2+.15,w/2-.15])for(const z of [front+.15,d/2-.15])this.box('TimberPost',x,h/2,z,.25,h,.25,colors.timber,n);
  for(const x of [-w*.42,-w*.14,w*.14,w*.42])this.box('TimberPost',x,h/2,front+.27,.18,h,.24,colors.timber,n);
  for(const y of [1.02,3.22,h-.18])this.box('TimberBeam',0,y,front+.24,w,.15,.26,colors.timber,n);
  this.box('DoorFrame',0,1.34,front+.36,1.65,2.68,.38,colors.timber,n);
  this.asset('door',0,0,front+.08,{width:1.24,height:2.45,depth:.12},n);
  this.box('ThresholdStone',0,.07,front+.23,2.15,.14,.46,colors.stone,n);
  for(const side of [-1,1]){
   const x=side*w*.28;
   this.box('WindowFrame',x,1.98,front+.36,2.32,1.75,.32,colors.timber,n);
   this.box('WindowWell',x,2.0,front+.13,1.96,1.39,.045,'#2d4050',n);
   this.box('WindowPane',x,2.0,front+.105,1.78,1.25,.025,workshop?'#7694a1':'#92acb7',n);
   this.box('Mullion',x,2.0,front+.078,.085,1.4,.04,colors.timber,n);
   this.box('Mullion',x,2.0,front+.076,1.98,.075,.04,colors.timber,n);
   this.box('WindowSillStone',x,1.08,front+.24,2.58,.16,.47,colors.stone,n);
   this.box('WindowShutter',x+side*1.42,2.0,front+.15,.48,1.65,.18,colors.wood,n);
   const brace=this.box('TimberBrace',x,h*.61,front+.25,w*.22,.12,.19,colors.timber,n);brace.setRotationFromEuler(0,0,side*38);
  }
  // A narrow canopy gives the doorway a shadow and human scale. Its posts sit
  // in the wall band; the projecting fabric is overhead, above the player.
  const awning=this.box(warehouse?'TimberAwning':'Canvas',0,2.92,front-.34,warehouse?3.8:3.4,.12,1.22,warehouse?colors.wood:workshop?'#536d7b':'#607d73',n);awning.setRotationFromEuler(-9,0,0);
  for(const side of [-1,1])this.box('TimberPost',side*1.4,1.4,front+.13,.14,2.8,.19,colors.timber,n);
  this.asset('lantern',1.03,1.8,front-.25,{height:.49},n);
  for(const side of [-1,1])this.shape('Roof','box',new Vec3(side*w*.25,h+.65,0),new Vec3(w*.61,.18,d+1.1),colors.roof,n,new Vec3(0,0,side*30));
  this.box('TimberEave',0,h-.03,front-.35,w+.45,.21,.6,colors.timber,n);
  this.box('RoofRidge',0,h+1.4,0,.16,.2,d+1.1,colors.timber,n);
  this.box('ChimneyStone',w*.28,h+1.3,d*.2,.65,2,.7,colors.stone,n);
 }
 private tree(x:number,z:number,s:number,seed:number,framing=false){
  const size={height:s*1.55,yaw:seed*67};if(framing)this.decoration('tree',x,this.height({x,z}),z,size,'framing');else this.asset('tree',x,this.height({x,z}),z,size);
  if(seed%3===0)this.asset('fern-'+Math.abs(seed%4),x+s*.23,this.height({x:x+s*.23,z}),z,{height:.55,yaw:seed*39});
 }
 // Keep the trigger on the original approach tile. Move the upright
 // structure towards the nearest verge, never across a wall or onto a bridge.
 fixturePosition(o:InteractionDef,trail=false):Point{
  if(this.area.kind==='interior')return o;
  let x=o.x,z=o.z;
  if(o.id==='s07-latch'){x-=.88;z+=.18;}
  // At the fork, the freight survey table already occupies the west bank.
  else if(o.id==='s02-slope'){x+=.98;z-=.79;}
  else if(o.id==='s01-streets'){x-=.13;z+=.32;}
  else if(o.eventId==='b04-mirror-test'){x-=.32;z-=.95;}
  else if(o.action==='hunting_guide'){x+=.58;z-=.83;}
  else if(o.action==='journey_board'&&this.area.id==='S02'){x+=.32;z+=1.04;}
  else if(o.action==='journey_board')z-=this.area.objects.some(a=>a.action==='growing_rematch'&&a.x===o.x&&a.z===o.z)?1.18:.94;
  else{
   let nearest=Infinity;
   for(const {path,width} of this.roadsForDressing){
    if(!trail&&width<2.4)continue;
    for(let i=1;i<path.length;i++){
     const a=path[i-1],dx=path[i].x-a.x,dz=path[i].z-a.z;
     const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.z-a.z)*dz)/(dx*dx+dz*dz||1)));
     const nx=o.x-a.x-t*dx,nz=o.z-a.z-t*dz,d=Math.hypot(nx,nz);
     if(d>=nearest||d>width/2+(trail?1.6:.35)||d<.02)continue;
     // A broken branch just beyond a footpath may move inwards. A cart
     // wheel in the road moves outwards. Stay within the original reach.
     const limit=trail?Math.min(1.24,o.radius??1.35):.93;
     const shift=math.clamp(width/2+.42-d,-limit,limit);
     x=o.x+shift*nx/d;z=o.z+shift*nz/d;nearest=d;
    }
   }
  }
  if(x===o.x&&z===o.z)return o;
  const site={x,z};
  if(this.navigation.blocked(site,.32)||this.onBridgeDeck(x,z,.18)||!this.navigation.visible(o,site,.16)
    ||Math.abs(this.height(site)-this.height(o))>.26)return o;
  return site;
 }
 private prop(o:InteractionDef){
  const n=new Node(o.id);this.root.addChild(n);n.setPosition(o.x,this.height(o),o.z);this.propNodes.set(o.id,n);if(o.actor&&o.action!=='meeting')return;
  // Reversible workstation props are supplied by their saved-state presenter,
  // so they do not inherit the generic paper-on-stool placeholder underneath.
  if(this.area.id.startsWith('room-')||o.action.startsWith('treasure_')||o.action==='highland_patrol_cache')return;
  if(o.action==='campaign_event'&&isEarlyStateProp(o.eventId))return;
  // Returning a quest to a standing NPC needs no second prop at their feet.
  if(o.action==='campaign_event'&&this.area.objects.some(a=>a.actor&&a.x===o.x&&a.z===o.z))return;
  if(this.painted&&highlandSites[this.area.id]&&o.action==='campaign_event'&&o.eventId){
   const prop=highlandProp(o.eventId);
   if(prop){
    const [key,w,h,d]=prop;
    this.flatMapObjects.push({node:n,key,kind:'structure',dimensions:new Vec3(w,h,d),interaction:o});
    return;
   }
  }
  if(!this.painted&&o.action==='pet_journey'){
   // Physical field objectives, not menu checkboxes. Availability and repaired
   // states are supplied by PetJourneys; only current objectives stay visible.
   const part=/:switch:([0-2])$/.exec(o.id);
   if(part){
    this.box('PetSupportBase',0,.12,0,.7,.24,.6,colors.wood,n);
    this.box('PetSupportPost',0,.55,0,.14,.9,.14,colors.timber,n);
    const index=Number(part[1]);
    if(index===0){for(const side of [-1,1])this.shape('PetBrace','box',new Vec3(side*.22,.38,0),new Vec3(.12,.65,.15),colors.wood,n,new Vec3(0,0,side*30));}
    else if(index===1){this.shape('PetDrive','cylinder',new Vec3(0,.79,0),new Vec3(.5,.11,.5),colors.darkStone,n,new Vec3(90,0,0));this.box('PetDriveLever',.22,.8,.1,.46,.07,.08,colors.timber,n);}
    else{this.box('PetLatch',0,.85,0,.5,.12,.28,colors.darkStone,n);this.box('PetLatchHandle',0,.98,0,.1,.22,.1,colors.timber,n);}
   }else{
    this.asset('crate',0,0,0,{width:.7,height:.5,depth:.6},n);
    this.asset('books',0,.51,0,{width:.48,height:.16,depth:.32},n);
    this.asset('lantern',.48,0,.25,{height:.35},n);
   }return;
  }
  if(this.area.kind==='interior'&&(o.action==='journey_board'||o.action==='hunting_guide')){
   // The board is mounted to the entrance wall; read it from the clear tile in front.
   const z=-this.area.depth/2+.65;
   this.roomPart('WoodNoticeBoard',o.x,1.38,z,1.04,.82,.11,'#a28664');
   this.roomPart('NoticeSheet',o.x-.14,1.39,z+.068,.37,.53,.022,'#d4be96','plain');
   this.roomPart('NoticeSheet',o.x+.23,1.45,z+.068,.24,.38,.022,'#a8b3a0','plain');
   return;
  }
  if(this.area.kind==='interior'&&o.action!=='cache'&&o.action!=='dice_check'){
   const top=this.area.obstacles.find(t=>(t.kind==='counter'||t.kind==='desk')&&Math.abs(o.x-t.x)<t.width/2+.22&&Math.abs(o.z-t.z)<t.depth/2+1.35);
   if(top){
    const dx=Math.max(-top.width/2+.28,Math.min(top.width/2-.28,o.x-top.x));
    this.asset('books',top.x+dx,this.height(top)+top.height+.02,top.z+.09,{width:.47,depth:.33,height:.09,yaw:12});return;
   }
   if(o.action==='highland_patrol_forge'||o.id==='t6-table'||o.id==='t4-watergate'||o.id==='t6-line')return;
  }
  if(o.action==='checkpoint'){
   // The interact/spawn point is clear ground beside the hearth, never its fire.
   this.asset('firepit',1.65,0,.1,{width:1.3,height:.32,depth:1.3},n);
   for(let i=0;i<3;i++)this.shape('Firewood','cylinder',new Vec3(1.65,.17+i*.055,.1),new Vec3(.12,1.05,.12),colors.wood,n,new Vec3(90,i*60,0));
   if(!this.painted){this.asset('stool',-1.7,0,-1.1,{height:.48},n);this.asset('jug',-1.7,.49,-1.1,{height:.2},n);}
   this.asset('lantern',2.6,0,.65,{height:.4},n);return;
  }
  if(o.action==='cache'||o.action==='recover'||o.check==='inn-lockbox'){
   if(o.action==='recover')this.flatMapObjects.push({node:n,key:'wagon',kind:'structure',dimensions:new Vec3(2.8,1.9,4.4)});
   this.asset('chest',0,0,0,{width:1.05,height:.68,depth:.72},n);
   if(o.action==='recover'){
    // The broken cart keeps its original gameplay footprint; scanned parcels replace cubes.
    this.box('CartBed',0,.75,2.7,1.7,.16,2.7,colors.wood,n);
    for(const side of [-1,1]){this.box('CartSide',side*.85,1.12,2.7,.1,.65,2.7,colors.wood,n);this.box('CartShaft',side*.58,.8,.3,.1,.12,2.6,colors.timber,n);for(const zz of [1.8,3.6])this.shape('CartWheel','cylinder',new Vec3(side*1.02,.48,zz),new Vec3(.95,.12,.95),colors.timber,n,new Vec3(0,0,90));}
    this.asset('barrel',-.36,.85,2.3,{height:.9,width:.65,depth:.65,yaw:15},n);this.asset('crate',.35,.85,3.1,{width:.85,height:.6,depth:1.05,yaw:-8},n);
    this.box('BrokenAxle',-.4,.16,4.2,2.5,.18,.18,colors.timber,n);
   }return;
  }
  if(o.action==='captain_gate'){this.flatMapObjects.push({node:n,key:'gate',kind:'structure',dimensions:new Vec3(3.7,2.5,.6)});this.box('GateBar',0,1.15,0,3.7,.2,.22,colors.wood,n);for(const x of [-1.6,1.6])this.box('GatePost',x,1.25,0,.25,2.5,.3,colors.timber,n);return;}
  if(o.action==='meeting'){this.asset('table',0,0,0,{width:3.5,height:.9,depth:1.5},n);this.box('TimberDiningBoard',0,.925,0,3.56,.05,1.53,colors.wood,n);this.tableware(0,.96,0,3.5,1.5,n);if(this.area.id==='U1-04')this.dinnerResidence(o,n);return;}
  if(this.painted){
   const {key,size,trail}=interactionArt(o,!!this.mapArt.fixtures);
   // These points already have a bell, desk or signal shared by both tasks.
   if(o.eventId&&['river-stairs','c2-ridge-battle','c2-oath-battle','side-bridge-boss'].includes(o.eventId))return;
   const place=this.fixturePosition(o,trail);
   n.setPosition(place.x,this.height(place),place.z);
   this.flatMapObjects.push({node:n,key,kind:'structure',dimensions:new Vec3(...size),interaction:o});
   return;
  }
  const cup=/thirdcup|cup|dinner|living/.test(o.id),ledger=/book|ledger|registry|contract|letter|copy/.test(o.id);
  this.asset('stool',0,0,0,{width:.72,height:.72,depth:.65},n);
  if(cup)this.asset('jug',0,.73,0,{height:.24,width:.24,depth:.2},n);
  else if(ledger)this.asset('books',0,.74,0,{width:.62,height:.2,depth:.38},n);
  else{this.box('Paper',0,.74,0,.55,.018,.37,colors.linen,n);this.asset('candlestick',.22,.75,.12,{height:.3},n);}
 }
 private dinnerResidence(o:Point,parent:Node){
  // A worn residence floor gives this story location its own place in the
  // cavern. The two small pier/wall ends clear every existing approach route.
  const corners=[[-4.8,-3.2],[-4.2,-3.8],[4.2,-3.8],[4.8,-3.2],[4.8,3.2],[4.2,3.8],[-4.2,3.8],[-4.8,3.2]],positions:number[]=[o.x,this.height(o)+.029,o.z],uvs:number[]=[o.x/2,o.z/2],indices:number[]=[];
  for(const [x,z]of corners){const q={x:o.x+x,z:o.z+z};positions.push(q.x,this.height(q)+.029,q.z);uvs.push(q.x/2,q.z/2);}
  for(let i=0;i<corners.length;i++)indices.push(0,1+(i+1)%corners.length,1+i);
  this.surface('ResidenceStoneFloor',positions,indices,uvs,'#b6ad97');
  for(const side of [-1,1]){
   const x=o.x+side*4.25,z=o.z+3.5,y=this.height({x,z}),h=side<0?2.15:1.55,wx=o.x+side*3.25,wz=o.z+3.5,wy=this.height({x:wx,z:wz}),wallClear=this.clearForDecoration(wx,wz,.9,true);
   if(this.clearForDecoration(x,z,.52,true)){
    this.box('ResidencePierStone',x,y+h/2,z,.76,h,.7,colors.darkStone);this.box('ResidencePierFootStone',x,y+.15,z,.94,.3,.88,colors.stone);
    this.asset('rocks-'+(side<0?1:3),x,y+h-.12,z,{width:.82,height:.36,depth:.76,yaw:side*33});this.addDressingObstacle('stone',x,z,.94,.88,h);
   }
   if(wallClear){this.box('ResidenceWallFootStone',wx,wy+.32,wz,1.75,.64,.48,colors.stone);this.addDressingObstacle('stone',wx,wz,1.75,.48,.64);if(side<0)this.asset('lantern',wx-.5,wy+.65,wz,{height:.42});}
   const chairX=o.x+side*1.25,chairZ=o.z-1.3;
   if(this.clearForDecoration(chairX,chairZ,.3)){this.asset('chair',chairX,this.height({x:chairX,z:chairZ}),chairZ,{height:.95,width:.57,depth:.55,yaw:0});this.addDressingObstacle('chair',chairX,chairZ,.57,.55,.95);}
  }
  this.asset('books',-.4,.965,.15,{height:.11,width:.48,depth:.31,yaw:8},parent);
 }
 private bridge(deck:BridgeDef,gap=0){
  const {x,z,width:w,depth:d,deckHeight:y}=deck,stone=deck.material==='stone',color=stone?colors.stone:colors.wood,axis=deck.axis==='x',length=axis?w:d;
  const slab=(center:number,len:number)=>{const node=this.box(stone?'BridgeDeck':'TimberBridgeDeck',x+(axis?center:0),y-.16,z+(axis?0:center),axis?len:w,.32,axis?d:len,color);if(!gap){const collider=node.addComponent(BoxCollider);collider.setGroup(4);collider.setMask(8);this.physicsDirty=true;}};
  if(gap){const len=(length-gap)/2;for(const side of [-1,1])slab(side*(gap/2+len/2),len);}else slab(0,length);
  for(let along=-length/2+.4;along<length/2;along+=stone?2:.55){if(gap&&Math.abs(along)<gap/2)continue;this.box('BridgeJoint',x+(axis?along:0),y+.012,z+(axis?0:along),axis?.025:w-.12,.018,axis?d-.12:.025,stone?colors.darkStone:colors.timber);}
  for(const side of [-1,1])for(let along=-length/2+.5;along<length/2;along+=stone?2.5:2){if(gap&&Math.abs(along)<gap/2+.2)continue;const xx=x+(axis?along:side*(w/2-.2)),zz=z+(axis?side*(d/2-.2):along);this.box(stone?'BridgeStonePost':'BridgeTimberPost',xx,y+.48,zz,stone?.38:.16,.96,stone?.38:.16,color);if(along+2<length/2&&(!gap||Math.abs(along+1)>gap/2))this.box('BridgeRail',xx+(axis?1:0),y+.84,zz+(axis?0:1),axis?2.2:.12,.14,axis?.12:2.2,color);}
  for(const p of deck.supports){const bottom=this.terrain.waters.find(water=>Math.abs(p.x-water.x)<water.width/2+2&&Math.abs(p.z-water.z)<water.depth/2+2)?.y??y-1.2;this.box('BridgePier',p.x,(bottom+y)/2-.46,p.z,stone?1.1:.35,y-bottom+.28,stone?1.1:.35,stone?colors.darkStone:colors.timber);}
 }
 private waterworks(){for(const w of this.terrain.waters){if(w.banks&&!this.painted){
   const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
   for(const [i,[left,right]] of w.banks.entries()){
    const z=w.z-w.depth/2+i;positions.push(left,w.y+.02,z,right,w.y+.02,z);uvs.push(left/4,z/4,right/4,z/4);
    if(i>0){const j=i*2;indices.push(j-2,j,j-1,j-1,j,j+1);}
   }
   this.surface('RiverWater',positions,indices,uvs,colors.water).shadowCastingMode=0;
  }else{
   const n=this.box('RiverWater',w.x,w.y,w.z,w.width,.04,w.depth,colors.water);
   if(!this.painted)n.getComponent(MeshRenderer)!.shadowCastingMode=0;
  }
  for(let i=0;i<10;i++){const zz=w.z+(noise(i,19)-.5)*w.depth*.9,xx=waterX(w,zz,.1+noise(i,17)*.8);this.box('WaterCurrent',xx,w.y+.028,zz,Math.min(1.4,w.width*.16),.008,.06,'#91b5bf');}}for(const deck of this.terrain.bridges)this.bridge(deck);for(const deck of this.terrain.brokenBridges)this.bridge(deck,deck.gapWidth);}
 private buildLiftBridge(){
  const lift=this.terrain.liftBridge;if(!lift)return;
  const deck=lift.deck,y=deck.deckHeight;
  const pivot=this.liftBridgeNode=new Node('MineLiftBridge');this.root.addChild(pivot);
  if(!this.painted){
   this.box('MineBridgeTimberDeck',deck.x,y-.18,deck.z,deck.width,.36,deck.depth,colors.wood,pivot);
   for(const side of [-1,1]){
    const z=deck.z+side*(deck.depth/2-.22);
    this.box('MineBridgeTimberRail',deck.x,y+.72,z,deck.width,.19,.18,colors.wood,pivot);
    for(let x=deck.x-deck.width/2+.3;x<deck.x+deck.width/2;x+=2.4)this.box('MineBridgeTimberPost',x,y+.4,z,.21,.8,.21,colors.wood,pivot);
    for(const x of [deck.x-deck.width/2+.55,deck.x+deck.width/2-.55]){
     this.box('MineBridgeStoneFoot',x,y+.18,z,1.18,.36,1.16,colors.stone);
     this.box('MineBridgeTimberFrame',x,y+2.85,z,.48,5.7,.48,colors.timber);
    }
   }
  }
  const surface=new Node('MineBridgeCollision');this.root.addChild(surface);surface.setPosition(deck.x,y-.18,deck.z);
  const collider=this.liftBridgeCollider=surface.addComponent(BoxCollider);collider.size=new Vec3(deck.width,.36,deck.depth);collider.setGroup(4);collider.setMask(8);collider.enabled=false;
 }
 syncLiftBridge(flags:Readonly<Record<string,boolean>>,time:number):void{
  const lift=this.terrain.liftBridge,pivot=this.liftBridgeNode,collider=this.liftBridgeCollider;
  if(!lift||!pivot||!collider)return;
  const requested=!!flags[lift.requires],initial=this.liftBridgeOpen===undefined;
  if(!initial&&requested===this.liftBridgeOpen)return;
  if(initial||!requested)this.liftBridgeLoweringSince=undefined;
  else if(!this.liftBridgeOpen&&this.liftBridgeLoweringSince===undefined)this.liftBridgeLoweringSince=time;
  const fraction=requested?this.liftBridgeLoweringSince===undefined?1:Math.min(1,Math.max(0,(time-this.liftBridgeLoweringSince)/.95)):0;
  const open=fraction===1;
  pivot.setPosition(0,4.4*(1-fraction*fraction*(3-2*fraction)),0);
  if(open===this.liftBridgeOpen)return;
  this.liftBridgeOpen=open;collider.enabled=open;this.physicsDirty=true;
  this.liftBridgeLoweringSince=undefined;
  this.movementNavigation?.dispose();this.movementNavigation=null;
  this.navigation.dispose();
  this.navigation=new Navigation(this.area.width,this.area.depth,[...this.area.obstacles,...this.terrain.barriers,...this.layoutObstacles,...this.closedLiftBarrier()],true);
 }
 private closedLiftBarrier():Obstacle[]{
  const lift=this.terrain.liftBridge;
  return lift&&!this.liftBridgeOpen?[lift.closedBarrier]:[];
 }
 private waterfrontLandmarks(){
  if(this.area.id!=='B14')return;
  const water=this.terrain.waters.find(w=>w.kind==='harbor')??this.terrain.waters[0];if(!water||water.width<6||water.depth<4)return;
  const width=Math.min(7,water.width-.8),depth=Math.min(2.6,water.depth-.8),x=water.x+Math.max(0,water.width/2-width/2-.6),z=water.z,y=water.y+.045;
  // The wreck remains wholly inside the already blocked water footprint.
  // Native timber ribs serve the retained 3D comparison; 2D uses its own
  // painted transparent hull rather than relabelling a wagon as a boat.
  const n=new Node('RiverShipwreck');this.root.addChild(n);n.setPosition(x,y,z);
  this.flatMapObjects.push({node:n,key:'shipwreck',kind:'structure',dimensions:new Vec3(width,1.3,depth)});
  this.box('WreckWoodKeel',0,.08,0,width*.9,.16,.22,colors.timber,n);
  for(let i=0;i<6;i++){
   const along=(i/5-.5)*width*.78;
   this.box('WreckTimberRib',along,.22,0,.14,.16,depth*.86,colors.wood,n);
   for(const side of [-1,1])if(!(side>0&&i===4))this.box('WreckWoodHull',along,.4+Math.abs(i-2.5)*.04,side*depth*.42,width*.15,.5,.15,colors.wood,n);
  }
 }
 private clearForDecoration(x:number,z:number,radius=1,tall=false){
  // Late dressing must reserve authored encounter/respawn footprints too. The
  // stone collider is wider than the candidate radius, so keep a full metre.
  if(tall&&this.area.enemies.some(e=>Math.abs(e.x-x)<1+Math.max(.4,enemyHurtRadius(e))&&Math.abs(e.z-z)<1+Math.max(.4,enemyHurtRadius(e))))return false;
  if([...this.area.obstacles,...this.terrain.barriers,...this.layoutObstacles].some(o=>Math.abs(o.x-x)<o.width/2+radius&&Math.abs(o.z-z)<o.depth/2+radius))return false;
  if(this.area.objects.some(o=>Math.hypot(o.x-x,o.z-z)<(tall?2:1.4)+radius)||this.area.exits.some(e=>Math.hypot(e.x-x,e.z-z)<2.2+radius))return false;
  if(Math.hypot(this.area.spawn.x-x,this.area.spawn.z-z)<(tall?2.6:1.6))return false;
  if(this.onBridgeDeck(x,z,radius+.35))return false;
  if(this.terrain.waters.some(w=>waterInset(w,x,z)>-.5&&Math.abs(z-w.z)<w.depth/2+.5))return false;
  return ![this.roadNetwork,this.accessRoutes].some(routes=>routes.some(route=>route.some((b,i)=>{if(!i)return false;const a=route[i-1],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<(tall?1.25:.65)+radius;})));
 }
 private riverBanks(){
  if(this.painted&&['S02','S06','S11','S14','H18','B02','B13','B14','B16'].includes(this.area.id)){
   const harbor=this.area.id==='H18';
   for(const water of this.terrain.waters){
    const count=harbor?15:Math.ceil(water.depth/2.4);
    for(const side of harbor?[-1]:[-1,1])for(let i=0;i<count;i++){
     const z=water.z+water.depth/2-1-i*(harbor?3:(water.depth-2)/(count-1)),edge=waterX(water,z,side<0?0:1);
     const x=edge-side*(.58+noise(i,4)*.52);
     if(this.onBridgeDeck(x,z,.5))continue;
     const size=1.25+noise(i,7)*1.35;
     this.decoration('rocks-'+i%6,x,water.y-.16,z,{width:size,height:size*.51,depth:size*.79},'verge');
     if(this.area.id!=='S11')this.decoration('grass-'+i%4,x,water.y,z+.61,{height:.71+noise(i,11)*.35},'verge');
    }
   }
  }
  const crossing=this.terrain.mineCrossing;if(!crossing)return;
  const river=this.terrain.waters.find(w=>w.id==='highland-millrace')!,deck=crossing.deck;
  // Keep the visible reach identical on the two maps. Talus touches the
  // water, evergreens sit farther back, leaving a clear sightline at the rune.
  for(const bank of [-1,1])for(const side of [-1,1])for(let i=0;i<6;i++){
   const seed=19*i+bank*3+side,z=deck.z+side*(3.9+i*2.45+noise(seed,13)*.6);
   const edge=waterX(river,z,bank<0?0:1);
   const x=edge-bank*(.65+noise(seed,12)*.62),scale=1.2+noise(seed,18)*1.65;
   this.decoration('rocks-'+(i+(side>0?2:1))%6,x,river.y-.24,z,{width:scale*1.49,height:scale*.73,depth:scale,yaw:seed*33},'verge');
   if(i%2===0)this.decoration('rocks-'+(5-i),x-bank*1.07,river.y-.13,z+side*.82,{width:1.25,height:.65,depth:1,yaw:seed*51},'verge');
   if(i===0||i===3)continue;
   const tx=edge+bank*(1.2+noise(seed,14)*2);
   if(this.area.objects.some(o=>Math.hypot(o.x-tx,o.z-z)<2.6)||this.area.exits.some(e=>Math.hypot(e.x-tx,e.z-z)<4.5))continue;
   const y=this.height({x:tx,z});
   this.decoration('fern-'+i%4,tx,y,z,{height:.44+noise(seed,15)*.42,yaw:seed*71},'verge');
   if(i===5)this.decoration('tree',tx,y-.2,z,{height:3.6+noise(seed,16)*2.3,yaw:i*39},'framing');
  }
 }
 private landmarkDressing(){
  const id=this.area.id,facades=regionalFacades[id];
  if(!this.painted||(!highlandSites[id]&&!facades))return;
  const display=(key:string,x:number,z:number,w:number,h:number,d:number,y=this.height({x,z}))=>{
   const node=new Node('Landmark:'+key);this.root.addChild(node);node.setPosition(x,y,z);
   this.flatMapObjects.push({node,key,kind:'structure',dimensions:new Vec3(w,h,d),decorative:true,terrainRole:'verge'});
  };
  if(facades){
   // The memorial rises from the existing cemetery wall behind the graves.
   if(id==='S03'){
    const wall=this.area.obstacles.find(o=>o.kind==='wall'&&o.x>0);
    if(wall)display('gothic-angel',wall.x-wall.width/2+2.75,wall.z,3.75,5.1,1.8,this.height(wall)+1.6);
   }
   // Berths are inside the water barrier, clear of the walkable bridge.
   const water=this.terrain.waters[0],deck=this.terrain.bridges[0];
   if(water&&deck&&['S02','B03','B06','B10','B11'].includes(id)){
    const dir=id==='B06'?1:-1;
    const z=deck.z+dir*(deck.depth/2+2.35),x=water.x-water.width/2+2.1;
    if(id==='B03'||id==='S02'||id==='B10')display('highland-ferry',water.x+1,z-.92,6.4,3.8,3,water.y+.04);
    if(id!=='S02'){
     display('cargo',x-3.7,z,2.15,1.47,1.46);
     display('barrel',x-4.74,z+dir*1.1,.83,1.06,.83);
     if(id==='B11'||id==='B10')display(id==='B11'?'highland-crane':'highland-winch',x-4.6,z+dir*4.2,4.8,4.2,3);
    }
   }
   for(const [i,b] of this.area.buildings.entries()){
    const key=facades[i];
    if(key?.startsWith('crown-night-')||id==='F13'&&!key){
     // Reserve the entire walking approach. The two bases sit just inside
     // the front corners of the parcel, behind its collision edge.
     const palace=!key;
     const front=b.z+(palace?-1:1)*(b.depth/2-.57);
     const place=(prop:string,side:number,w:number,h:number,d:number)=>{
      const x=b.x+side*(b.width/2-w/2-.16);
      display('crown-detail-'+prop,x,front,w,h,d);
     };
     if(palace||key==='crown-night-gate'||key==='crown-night-prison'){
      for(const side of [-1,1])place('brazier',side,1.22,2.1,1);
     }else if(key==='crown-night-archive'||key==='crown-night-hall'||key==='crown-night-shrine'){
      for(const side of [-1,1])place('lamp',side,1,3.65,.74);
     }else if(key==='crown-night-pavilion'||key==='crown-night-barracks'||key==='crown-night-tower'){
      place('banner',-1,1.42,4.65,.9);
      place('brazier',1,1.05,1.95,.86);
     }else if(key==='crown-night-forge'||key==='crown-night-store'||key==='crown-night-hoist'||key==='crown-night-pump'){
      place('cargo',-1,1.79,2.12,1.05);
      place('lamp',1,.94,3.4,.72);
     }else if(key!=='crown-night-kiosk')place('lamp',-1,.94,3.3,.72);
     continue;
    }
    if(!key)continue;
    const side=i%2?-1:1,x=b.x+side*(b.width/2-.62),z=b.z-b.depth/2+.5;
    if(key==='gothic-tomb'||key==='gothic-nave'){
     for(const s of [-1,1]){
      const corner=b.x+s*(b.width/2-.67),front=b.z+b.depth/2-.62;
      if(key==='gothic-tomb')display('gravestone',corner,front,1.12,1.54,.78);
      else display('rocks-d',corner,front,2.59,1.31,1.8);
     }
    }else if(['river-lodge','river-fisher','river-inn','town-cottage'].includes(key)){
     this.decoration('tree',x,this.height({x,z})-.1,z,{height:4.8+noise(i,23)*1.8},'framing');
     this.decoration('fern-'+i,x-side*1.1,this.height({x,z}),z,{height:.92},'verge');
    }else if(['vault-hoist','vault-furnace','highland-headframe'].includes(key)){
     display('highland-ore-cart',x,b.z+b.depth/2-.55,2.05,1.58,1.45);
    }
   }
   return;
  }
  const crossing=this.terrain.mineCrossing;
  if(crossing){
   // The same two roofs mark the banks even before crossing the scene seam.
   const {deck,outward}=crossing;
   if(outward===1)display('tent',deck.x+13,deck.z+6,6,4,4);
   else display('highland-bastion',deck.x-12,deck.z+7,5,6,5);
   display('highland-ore-cart',deck.x+10,deck.z-3.9,2.1,1.75,1.45);
   display('cargo',deck.x+11.8,deck.z-4.8,1.8,1.2,1.25);
   display('barrel',deck.x-10.8,deck.z+3.9,.74,1,.74);
   for(const side of [-1,1])display('lantern',deck.x+side*(deck.width/2+.48),deck.z-2.45,.47,.65,.4,deck.deckHeight+1.43);
  }
  if(this.area.id==='H18'){
   const water=this.terrain.waters.find(w=>w.kind==='harbor');
   if(water)display('highland-ferry',55,-24.8,6.4,3.8,3,water.y+.04);
  }
  for(const [i,b] of this.area.buildings.entries()){
   // Anchor tall scenery to the occupied back corners. Keep the doorway,
   // the interaction apron and both directions along the path clear.
   const corner=b.x+(i%2?-1:1)*(b.width/2-.38),rear=b.z-b.depth/2+.4;
   if(['H01','H06','H14','H16'].includes(this.area.id)){
    this.decoration('tree',corner,this.height({x:corner,z:rear})-.14,rear,{height:4.3+noise(i,4)*2},'framing');
    this.decoration('tree',corner-1.7,this.height({x:corner-1.7,z:rear})-.11,rear,{height:3.1+noise(i,3)},'framing');
   }
   if(crossing&&Math.abs(b.x-crossing.deck.x)<17)continue;
   const key=highlandSites[id][i][6];
   if(key.startsWith('market-')||key.startsWith('highland-')||key.startsWith('river-'))continue;
   const left=b.x-b.width/2+.62,front=b.z+b.depth/2-.54;
   if(b.style==='ruin'||b.style==='gate'){
    display('broken-wall',left,front,2.85,1.48,.84);
    display('rocks-d',left+1.45,front-.64,1.7,.81,1.1);
   }else if(b.style==='workshop'||b.style==='barn'){
    display('cargo',left,front,1.65,1.25,1.18);
    if(b.width>6)display('barrel',left+1.25,front-.5,.77,.94,.75);
   }else if(b.style==='inn'||b.style==='house'||b.style==='tent'){
    display('rope-fence',left,front,2.47,.93,.6);
    this.decoration('fern-'+i%4,left+1,this.height({x:left+1,z:front}),front,{height:.6},'verge');
   }
  }
 }
 private setDressing(){
  if(this.area.kind==='interior')return;
  this.riverBanks();
  this.landmarkDressing();
  if(!this.painted){
   // Small dressing grows out of an edge, bank or an existing solid footprint.
   // These are non-blocking groups: the broad floor and travel lanes stay calm.
   const anchors:{x:number;z:number;seed:number}[]=[];
   for(const [i,o]of [...this.area.obstacles,...this.area.buildings].entries()){
    const solid='kind'in o?['tree','rock','wall','building'].includes(o.kind):true;if(!solid)continue;
    for(const side of [-1,1])anchors.push({x:o.x+side*(o.width/2+.95),z:o.z+(noise(i,side+43)-.5)*o.depth,seed:i*2+(side>0?1:0)});
   }
   for(let side=0;side<4;side++)for(let i=0;i<5;i++){
    const horizontal=side%2===0,length=horizontal?this.area.width:this.area.depth,t=-length/2+(i+.35+noise(i,side)*.45)*length/5;
    anchors.push({x:horizontal?t:(side===1?1:-1)*(this.area.width/2-3.5),z:horizontal?(side===0?1:-1)*(this.area.depth/2-3.5):t,seed:200+side*5+i});
   }
   for(const [i,water]of this.terrain.waters.entries())for(let side=0;side<4;side++)for(let j=0;j<3;j++){
    const horizontal=side%2===0,t=(j+.35+noise(i+j,side)*.3)/3-.5;
    anchors.push({x:water.x+(horizontal?t*water.width:(side===1?1:-1)*(water.width/2+1.2)),z:water.z+(horizontal?(side===0?1:-1)*(water.depth/2+1.2):t*water.depth),seed:400+i*12+side*3+j});
   }
   const used=new Set<string>();
   for(const p of anchors){const key=Math.round(p.x/3)+','+Math.round(p.z/3);if(used.has(key))continue;used.add(key);this.groundCluster(p.x,p.z,p.seed,'ground-cluster');}
  }
  this.pathsideDressing();
  this.entranceDressing();
  if(this.painted){
   const details=planEdgeDressing(this.area,this.terrain,this.roadsForDressing,(x,z,r)=>this.clearForDecoration(x,z,r));
   for(const p of details){
    const node=new Node('Edge:'+p.edge+':'+p.key);this.root.addChild(node);
    node.setPosition(p.x,this.height(p)+.025,p.z);
    this.flatMapObjects.push({node,key:p.key,kind:'asset',dimensions:new Vec3(p.width,p.height,p.depth),decorative:true,terrainRole:'verge'});
   }
  }
  for(const chest of this.area.objects.filter(o=>o.action==='treasure_chest')){
   for(const [key,dx,dz,width,height,depth,yaw] of CACHE_DRESSING[chest.eventId??'']??[]){
    const x=chest.x+dx,z=chest.z+dz;
    if(this.clearForDecoration(x,z,Math.hypot(width,depth)/2)){
     this.decoration(key,x,this.height({x,z}),z,{width,height,depth,yaw},'ground-cluster');
    }
   }
  }
  // Stonebridge already has individually placed frontage props. Elsewhere,
  // use the building's purpose to pick a small ground-level group.
  if(this.area.id!=='S01'&&!(this.painted&&(highlandSites[this.area.id]||regionalFacades[this.area.id]))&&(this.area.kind==='town'||this.area.kind==='camp'))for(const [index,b] of this.area.buildings.entries()){
   if(b.style==='ruin'||b.style==='gate')continue;
   const yaw=b.rotation??0,a=yaw*Math.PI/180,dx=Math.sin(a),dz=Math.cos(a),tx=Math.cos(a),tz=-Math.sin(a);
   const service=b.style==='barn'||b.style==='workshop'||b.style==='mill',side=index%2?-1:1,along=b.width*.32*side;
   const place=(key:string,offset:number,width:number,height:number,depth:number,turn:number)=>{
    const x=b.x+tx*(along+offset)-dx*(b.depth/2-.25),z=b.z+tz*(along+offset)-dz*(b.depth/2-.25);
    this.asset(key,x,this.height({x,z}),z,{width,height,depth,yaw:yaw+turn});
   };
   if(service){place('barrel',0,.76,.91,.75,8);place('crate',-side*1.08,1.05,.56,.72,23);}
   else if(b.style==='tent'){place('crate',0,.9,.47,.66,17);}
   else{place('stool',0,.58,.46,.56,-13);place('jug',-side*.72,.31,.38,.3,31);}
  }
 }
 private entranceDressing(){
  // Dress the normal camera's near edges after the established framing
  // colliders have been placed. These additions never create new blockers.
  const spawn=this.area.spawn,warm=this.area.kind==='underground'&&this.area.palette==='warm',candidates:Point[]=[];
  if(warm){
   for(const object of this.flatMapObjects.filter(o=>o.key==='stone-wall')){
    const p=object.node.worldPosition,d=object.dimensions??new Vec3(1,1,1),horizontal=d.x>d.z,inverse=new Quat(),local=new Vec3(spawn.x-p.x,0,spawn.z-p.z);Quat.invert(inverse,object.node.worldRotation);Vec3.transformQuat(local,local,inverse);
    const along=Math.max(-(horizontal?d.x:d.z)/2+.25,Math.min((horizontal?d.x:d.z)/2-.25,horizontal?local.x:local.z));
    for(const side of [-1,1]){
     const offset=new Vec3(horizontal?along:side*(d.x/2+.6),0,horizontal?side*(d.z/2+.6):along);Vec3.transformQuat(offset,offset,object.node.worldRotation);candidates.push({x:p.x+offset.x,z:p.z+offset.z});
    }
   }
  }else{
   // A nearby real bank takes precedence over generic approach-side tufts.
   if(this.area.palette==='marsh')for(const water of this.terrain.waters)for(const side of [-1,1]){
    candidates.push({x:water.x+side*(water.width/2+1.3),z:Math.max(water.z-water.depth/2+.8,Math.min(water.z+water.depth/2-.8,spawn.z+.6))});
    candidates.push({x:Math.max(water.x-water.width/2+.8,Math.min(water.x+water.width/2-.8,spawn.x-.7)),z:water.z+side*(water.depth/2+1.3)});
   }
   const main=this.roadNetwork.slice(0,this.area.exits.length).find(route=>route.length>1),step=main?.find((p,i)=>i>0&&Math.hypot(p.x-spawn.x,p.z-spawn.z)>.1),dx=step?step.x-spawn.x:0,dz=step?step.z-spawn.z:1,length=Math.hypot(dx,dz)||1,fx=dx/length,fz=dz/length;
   // Three compositions and a few offset alternatives, not a circular scatter.
   for(const [side,along]of [[-2.8,1.9],[3.5,-.8],[-1.9,-4.3],[3.1,3.2],[-4.4,-.7],[1.7,-4.4],[-3.8,3.5],[4.7,.9]])candidates.push({x:spawn.x-fz*side+fx*along,z:spawn.z+fx*side+fz*along});
  }
  for(const p of candidates){
   const distance=Math.hypot(p.x-spawn.x,p.z-spawn.z);if(distance<3||distance>6||this.flatEntranceClusters.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<2.1)||!this.clearForDecoration(p.x,p.z,.4))continue;
   const before=this.flatMapObjects.length;this.groundCluster(p.x,p.z,700+this.flatEntranceClusters.length*13,'verge',true);
   if(this.flatMapObjects.length>before)this.flatEntranceClusters.push(p);
   if(this.flatEntranceClusters.length>=(warm?2:3))break;
  }
 }
 private groundCluster(x:number,z:number,seed:number,role:'verge'|'ground-cluster',entrance=false){
  const cave=this.area.kind==='underground',stone=this.area.palette==='stone',forest=this.area.palette==='forest',marsh=this.area.palette==='marsh',warm=cave&&this.area.palette==='warm';
  if(Math.abs(x)>this.area.width/2-1||Math.abs(z)>this.area.depth/2-1||!this.clearForDecoration(x,z,.35))return;
  const count=warm?2:cave||stone?3:marsh||forest&&entrance?5:forest?4:3;
  for(let j=0;j<count;j++){
   const angle=noise(seed+j,29)*Math.PI*2,radius=j===0?0:.3+noise(seed,j+19)*.65,gx=x+Math.cos(angle)*radius,gz=z+Math.sin(angle)*radius;
   if(!this.clearForDecoration(gx,gz,.28))continue;
   const y=this.height({x:gx,z:gz}),n=seed*7+j;
   if(cave||stone||(entrance&&forest&&j===0)||(!forest&&!marsh&&j===count-1&&seed%3===0)){
    this.decoration('rocks-'+(entrance?4+n%2:n%6),gx,y-.035,gz,{width:.35+noise(n,11)*.6,height:.1+noise(n,8)*.18,depth:.3+noise(n,9)*.55,yaw:n*73},role);
   }else if((forest||marsh)&&j===count-1){
    this.decoration('fern-'+n%4,gx,y-.015,gz,{height:.22+noise(n,13)*.18,yaw:n*43},role);
   }else this.decoration('grass-'+n%4,gx,y-.02,gz,{height:(marsh?(entrance?.42:.25):.14)+noise(n,8)*(marsh?.22:.13),yaw:n*137},role);
  }
 }
 private pathsideDressing(){
  // The market is a paved through-route. Its stock belongs to individual
  // stalls, never to the shoulder of a path sampled from the spawn point.
  if(this.painted&&this.area.id==='S01')return;
  const cave=this.area.kind==='underground',stone=this.area.palette==='stone',town=this.area.kind==='town'||this.area.kind==='camp',points:{x:number;z:number;seed:number}[]=[],used=new Set<string>();
  // Keep the established framing/collider candidates stable. Low decoration
  // selects separated groups from these candidates instead of filling each one.
  for(const [i,route] of this.roadNetwork.entries()){
   for(const p of roadSamples(route,2,4.2))for(const side of [-1,1]){
    const shoulder=side*(1.9+noise(p.along,i)*.5),x=p.x-p.dz*shoulder,z=p.z+p.dx*shoulder,key=Math.round(x)+','+Math.round(z);
    if(used.has(key))continue;used.add(key);points.push({x,z,seed:points.length});
   }
  }
  // Include the entrance/checkpoint vicinity even when the first route is long.
  for(let i=0;i<24;i++){const a=i*Math.PI/12,r=3.4+(i%3)*1.4;points.push({x:this.area.spawn.x+Math.sin(a)*r,z:this.area.spawn.z+Math.cos(a)*r,seed:i+1000});}
  points.sort((a,b)=>Math.hypot(a.x-this.area.spawn.x,a.z-this.area.spawn.z)-Math.hypot(b.x-this.area.spawn.x,b.z-this.area.spawn.z));
  let groups=0,tall=0;const lowGroups:Point[]=[];
  for(const p of points){
   const {x,z,seed}=p;
   if(!this.painted&&groups<(cave?14:town?18:30)&&seed<1000&&noise(seed,121)>.56&&Math.hypot(x-this.area.spawn.x,z-this.area.spawn.z)>4.5&&!lowGroups.some(q=>Math.hypot(q.x-x,q.z-z)<6.5)&&this.clearForDecoration(x,z,.35)){
    this.groundCluster(x,z,seed,'verge');lowGroups.push({x,z});groups++;
   }
   if(tall>=(cave||town?10:18)||seed%3!==0)continue;
   // Place framing objects a little farther from the verge; their footprint is
   // shared by Bullet and Navigation. Keep the whole route corridor untouched.
   const fromSpawn={x:x-this.area.spawn.x,z:z-this.area.spawn.z},length=Math.hypot(fromSpawn.x,fromSpawn.z)||1,xx=x+fromSpawn.x/length*.9,zz=z+fromSpawn.z/length*.9;
   if(!this.clearForDecoration(xx,zz,.55,true))continue;
   const yy=this.height({x:xx,z:zz});
   if(!cave&&!stone&&!town||['H01','H06','H14','H16'].includes(this.area.id)&&tall%3!==1){
    this.asset('tree',xx,yy,zz,{height:3.7+noise(seed,36)*1.5,yaw:seed*67});
    this.addDressingObstacle('tree',xx,zz,.75,.75,3.3);
   }else if(cave){
    if(this.area.palette==='warm'){
     this.asset(seed%2?'crate':'barrel',xx,yy,zz,{width:.85,height:seed%2?.65:1,depth:.8,yaw:seed*13});
     this.asset('lantern',xx,yy+(seed%2?.67:1.02),zz,{height:.36});
     this.addDressingObstacle('crate',xx,zz,.85,.8,1);
    }else{
     const rockHeight=1.3+noise(seed,37)*1.3;this.asset('rocks-'+seed%6,xx,yy-.1,zz,{width:1.1,height:rockHeight,depth:.9,yaw:seed*43});
     if(tall%2===0)this.asset('lantern',xx,yy+rockHeight-.14,zz,{height:.42,yaw:seed*29});
     this.addDressingObstacle('rock',xx,zz,1.1,.9,1.4);
    }
   }else if(town){
    const crate=tall%3!==1,key=crate?'crate':'barrel',height=crate?.72:.94;
    this.asset(key,xx,yy,zz,{width:crate?.87:.75,height,depth:crate?.73:.75,yaw:seed*37});
    this.addDressingObstacle(key,xx,zz,.85,.85,height);
   }else{
    this.asset('rocks-'+seed%6,xx,yy-.12,zz,{width:1.3,height:.7+noise(seed,38)*.7,depth:1.1,yaw:seed*43});
    this.addDressingObstacle('rock',xx,zz,1.3,1.1,1);
   }
   tall++;
  }
 }
 private addDressingObstacle(kind:string,x:number,z:number,width:number,depth:number,height:number){const o={kind,x,z,width,depth,height};this.layoutObstacles.push(o);this.obstacle(o);}
 private build(){
  if(houseFabric[this.area.id])this.buildRoomLanding();
  if(this.vault||this.area.id==='S01-T1'){
   const {width,depth}=this.vault??this.area,positions:number[]=[],indices:number[]=[];
   const w=width/2,d=depth/2;
   const floorPolygons=this.vault?.floorPolygons??[[{x:-w,z:-d},{x:w,z:-d},{x:w,z:d},{x:-w,z:d}]];
   for(const polygon of floorPolygons){
    const base=positions.length/3;
    for(const p of polygon)positions.push(p.x,this.height(p),p.z);
    for(let i=1;i<polygon.length-1;i++)indices.push(base,base+i+1,base+i);
   }
   // Match ground picking to the grade and bridge silhouette. The traversable
   // incline also keeps the capsule from catching on individual stair risers.
   const mesh=utils.createMesh({positions,indices},undefined,{calculateBounds:true});this.generatedMeshes.add(mesh);
   const floor=new Node(this.vault?'DungeonGroundCollision':'InnGroundCollision');this.root.addChild(floor);
   const collider=floor.addComponent(MeshCollider);collider.mesh=mesh;collider.convex=false;collider.setGroup(4);collider.setMask(8);
   for(const obstacle of [...this.area.obstacles,...this.layoutObstacles])this.obstacle(obstacle);
   if(!this.vault){
    // The opening hall uses one hand-painted kit, including its fittings.
    // Staff, interactions, door leaves and the hero retain their live state.
    this.presentation=new EnvironmentPresentation(this,this.practicalSources);
    return;
   }
   // A turn starts just before the previous waypoint. Reserve 26 cm on each
   // side so the capsule can round the surveyed corners and furniture.
   const turningSpace=this.navigation.obstacles.map(o=>({...o,width:o.width+.52,depth:o.depth+.52}));
   this.vaultRouting=new Navigation(width,depth,turningSpace,true);
   const portalPlan=planExitSigils(this.area,point=>this.height(point));
   this.mountedPortals.push(...portalPlan.mounts);this.portalPlacementReport=portalPlan.report;
   this.presentation=new EnvironmentPresentation(this,this.practicalSources);
   return;
  }
  this.ground();this.waterworks();this.buildLiftBridge();this.waterfrontLandmarks();for(const b of this.area.buildings)this.building(b);
  for(const o of [...this.area.obstacles,...this.terrain.barriers,...this.layoutObstacles]){
   this.obstacle(o);if(o===this.meetingTable||o.kind==='cave-pier'||o.kind==='building'||o.kind==='water'||o.kind==='gorge'||o.kind?.startsWith('atlas-')||o.kind?.startsWith('bridge-'))continue;if(this.furnishing(o))continue;
   if(o.kind==='orchard')this.asset('tree',o.x,this.height(o),o.z,{width:o.height*.94,height:o.height,depth:o.height*.94});
   else if(o.kind==='tree')this.tree(o.x,o.z,Math.max(2.6,o.height),Math.round(o.x+o.z));
   else if(o.kind==='barrel')this.asset('barrel',o.x,this.height(o),o.z,{width:o.width,height:Math.min(o.height,1.4),depth:o.depth,yaw:o.x*13});
   else if(o.kind==='crate')this.asset('crate',o.x,this.height(o),o.z,{width:o.width,height:o.height,depth:o.depth,yaw:0});
   else if(o.kind==='rock')this.asset('rocks-'+Math.abs(Math.round(o.x+o.z)%6),o.x,this.height(o)-.08,o.z,{width:o.width,height:o.height,depth:o.depth,yaw:o.x*7});
   else this.box('PillarStone',o.x,this.height(o)+o.height/2,o.z,o.width,o.height,o.depth,colors.stone);
  }
  if(this.area.kind!=='interior')for(let side=0;side<4;side++)for(let i=0;i<9;i++){
   const horizontal=side%2===0,length=horizontal?this.area.width:this.area.depth,t=-length/2+(i+.2+noise(i+side*13,65)*.6)*length/9,x=horizontal?t:(side===1?1:-1)*(this.area.width/2+7+noise(i,side)*3),z=horizontal?(side===0?1:-1)*(this.area.depth/2+7+noise(i,side)*3):t;
   if(this.area.exits.some(e=>Math.hypot(e.x-x,e.z-z)<12))continue;
   const mine=this.terrain.mineCrossing;
   if(mine&&Math.hypot(x-mine.deck.x,z-mine.deck.z)<20)continue;
   if(this.terrain.waters.some(w=>w.banks&&Math.abs(w.z-z)<w.depth/2&&waterInset(w,x,z)>-5))continue;
   if(this.area.kind==='underground'||this.area.palette==='stone')this.decoration('rocks-'+(i+side)%6,x,this.height({x,z})-.25,z,{width:8+noise(i,1)*5,height:6+noise(i,2)*5,depth:8+noise(i,3)*4,yaw:i*51},'framing');
   else this.tree(x,z,6.5+noise(i,8)*3,i+side*30,true);
  }
  for(const o of this.area.objects)this.prop(o);
  if(!this.painted&&this.fittedCounters.length)this.nativeCounterJoinery();
  this.setDressing();
  const portalPlan=planExitSigils(this.area,point=>this.height(point));
  this.mountedPortals.push(...portalPlan.mounts);this.portalPlacementReport=portalPlan.report;
  // Road planning happened before dressing; discard those cached routes now that
  // the final collider footprints are known.
  this.navigation=new Navigation(this.area.width,this.area.depth,[...this.area.obstacles,...this.terrain.barriers,...this.layoutObstacles],true);
  this.presentation=new EnvironmentPresentation(this,this.practicalSources);
 }
 // Static geometry is synchronized when created or queried; capsule motion remains explicit.
 // Consumers of ground projection must observe pending collider changes before reuse.
 get groundProjectionVersion(){this.syncPhysics();return this.physicsRevision;}
 syncPhysics(){if(this.physicsDirty){const physics=PhysicsSystem.instance;physics.syncSceneToPhysics();if(!physics.autoSimulation)physics.step(physics.fixedTimeStep);this.physicsDirty=false;this.physicsRevision++;this.visibilityFrame=-1;this.groundOcclusionCells=undefined;}}
 shareSceneryCollision(){this.sharedScenery=true;this.groundOcclusionCells=null;}
 /** A false result keeps the exact native query. Only prove empty footprints. */
 groundFootprintClear(origin:Point,center:Point,radius:number):boolean {
  if(this.sharedScenery||!(radius>=0&&radius<=2))return false;
  this.syncPhysics();
  return this.occlusionRectClear(Math.min(origin.x,center.x-radius),Math.min(origin.z,center.z-radius),
   Math.max(origin.x,center.x+radius),Math.max(origin.z,center.z+radius));
 }
 private occlusionRectClear(minX:number,minZ:number,maxX:number,maxZ:number):boolean {
  if(this.sharedScenery||!Number.isFinite(minX+minZ+maxX+maxZ))return false;
  const left=Math.floor(minX/OCCLUSION_CELL_SIZE),right=Math.floor(maxX/OCCLUSION_CELL_SIZE);
  const bottom=Math.floor(minZ/OCCLUSION_CELL_SIZE),top=Math.floor(maxZ/OCCLUSION_CELL_SIZE);
  const columns=right-left+1,rows=top-bottom+1;
  if(columns*rows>25)return false;
  if(this.groundOcclusionCells===undefined)this.groundOcclusionCells=this.indexGroundOcclusion();
  const cells=this.groundOcclusionCells;
  if(!cells)return false;
  for(let z=0;z<rows;z++){
   const row=cells.get(bottom+z);if(!row)continue;
   for(let x=0;x<columns;x++)if(row.has(left+x))return false;
  }
  return true;
 }
 private indexGroundOcclusion():Map<number,Set<number>>|null {
  const scene=this.root.scene;
  if(!scene)return null;
  const staticBoxes=new Set<Collider>(this.colliders);
  for(const collider of scene.getComponentsInChildren(Collider)){
   if(collider.enabledInHierarchy&&(collider.getGroup()&VISIBILITY_GROUP)&&!staticBoxes.has(collider))return null;
  }
  const cells=new Map<number,Set<number>>();
  let covered=0;
  for(const collider of this.colliders){
   if(!collider.isValid)return null;
   if(!(collider.getGroup()&VISIBILITY_GROUP))continue;
   const box=collider.worldBounds,center=box?.center,half=box?.halfExtents;
   if(!center||!half||!Number.isFinite(center.x+center.z+half.x+half.z)||half.x<=0||half.z<=0)return null;
   // Include a conservative band around the native shape for Bullet's margin.
   const left=Math.floor((center.x-half.x-OCCLUSION_BOX_MARGIN)/OCCLUSION_CELL_SIZE),right=Math.floor((center.x+half.x+OCCLUSION_BOX_MARGIN)/OCCLUSION_CELL_SIZE);
   const bottom=Math.floor((center.z-half.z-OCCLUSION_BOX_MARGIN)/OCCLUSION_CELL_SIZE),top=Math.floor((center.z+half.z+OCCLUSION_BOX_MARGIN)/OCCLUSION_CELL_SIZE);
   covered+=(right-left+1)*(top-bottom+1);
   if(covered>8192)return null;
   for(let z=bottom;z<=top;z++){
    let row=cells.get(z);if(!row){row=new Set();cells.set(z,row);}
    for(let x=left;x<=right;x++)row.add(x);
   }
  }
  return cells;
 }
 move(from:Point,delta:Point,radius:number):Point {
  this.syncPhysics();
  // Most simulation steps are shorter than the collision subdivision. Keep
  // only the coordinates when the caller passes an entire actor state.
  const steps=Math.abs(delta.x)+Math.abs(delta.z)<.15?1:Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.15));
  const p={x:from.x,z:from.z};
  const navigation=this.surveyHeight?this.navigation:(this.movementNavigation??=new Navigation(this.area.width,this.area.depth,[...this.colliders.map(c=>{const v=c.node.worldPosition,s=c.size;return {x:v.x,z:v.z,width:s.x,depth:s.z,height:s.y};}),...this.closedLiftBarrier()],true));
  for(let i=0;i<steps;i++){const x=p.x+delta.x/steps,z=p.z+delta.z/steps;if(x!==p.x&&!navigation.blockedAt(x,p.z,radius))p.x=x;if(z!==p.z&&!navigation.blockedAt(p.x,z,radius))p.z=z;}return p;
 }
 /** A visual sweep can skip physics only when its projected segment misses every possible occluder. */
 visibilityObstacles(origin:Point,radius:number): (target:Point)=>boolean {
  this.syncPhysics();
  const colliders=this.root.scene?.getComponentsInChildren(Collider);
  // Leave room for the physics backend's tolerance at box edges.
  const {x,z}=origin,padding=.05,limit=radius+padding;
  if(!colliders||!Number.isFinite(x+z+radius)||radius<0)return ()=>true;
  const boxes:{left:number;right:number;near:number;far:number}[]=[];
  for(const collider of colliders){
   if(!collider.enabledInHierarchy||!(collider.getGroup()&VISIBILITY_GROUP))continue;
   // An unfamiliar or moving shape must keep the authoritative physics query.
   if(!(collider instanceof BoxCollider)||!this.colliders.includes(collider))return ()=>true;
   const {center,halfExtents}=collider.worldBounds;
   if(!Number.isFinite(center.x+center.z+halfExtents.x+halfExtents.z)||halfExtents.x<=0||halfExtents.z<=0)return ()=>true;
   const cx=center.x-x,cz=center.z-z,hx=halfExtents.x+padding,hz=halfExtents.z+padding;
   if(Math.abs(cx)>limit+hx||Math.abs(cz)>limit+hz)continue;
   boxes.push({left:cx-hx,right:cx+hx,near:cz-hz,far:cz+hz});
  }
  return target=>{
   const dx=target.x-x,dz=target.z-z;
   if(!(Math.abs(dx)<=limit&&Math.abs(dz)<=limit))return true;
   const left=Math.min(0,dx),right=Math.max(0,dx),near=Math.min(0,dz),far=Math.max(0,dz);
   for(const box of boxes){
    if(right>=box.left&&left<=box.right&&far>=box.near&&near<=box.far)return true;
   }
   return false;
  };
 }
 visible(from:Point,to:Point,fromGround?:number,toGround?:number):boolean {
  if(this.surveyHeight)return this.navigation.visible(from,to);
  this.syncPhysics();
  const frame=director.getTotalFrames();if(frame!==this.visibilityFrame){this.visibilityFrame=frame;this.visibilityFlags.fill(0);}
  const npc=typeof(to as Point&{actor?:unknown}).actor==='string',keys=this.visibilityKeys,flags=this.visibilityFlags;
  let slot=((from.x*73856093)^(from.z*19349663)^(to.x*83492791)^(to.z*15485863)^(npc?31:0))&127,insert=-1;
  for(let probe=0;probe<4;probe++,slot=(slot+1)&127){
   const flag=flags[slot],offset=slot*4;if(!flag){insert=slot;break;}
   if(!!(flag&2)===npc&&keys[offset]===from.x&&keys[offset+1]===from.z&&keys[offset+2]===to.x&&keys[offset+3]===to.z)return !!(flag&4);
  }
  // The whole projected segment fits inside this rectangle. Occupied cells
  // retain the native ray, including height, grazing hits and NPC shoulders.
  let visible=this.occlusionRectClear(Math.min(from.x,to.x),Math.min(from.z,to.z),Math.max(from.x,to.x),Math.max(from.z,to.z));
  if(!visible){
   const startY=(fromGround??this.height(from))+.9,endY=(toGround??this.height(to))+(npc?1.65:.9);
   const d=this.visibilityDirection.set(to.x-from.x,endY-startY,to.z-from.z),length=d.length();
   if(length<.001)visible=true;
   else{d.normalize();const ray=this.visibilityRay;ray.o.set(from.x,startY,from.z);ray.d.set(d);visible=!PhysicsSystem.instance.raycastClosest(ray,VISIBILITY_GROUP,length,false);}
  }
  if(insert>=0){const offset=insert*4;keys[offset]=from.x;keys[offset+1]=from.z;keys[offset+2]=to.x;keys[offset+3]=to.z;flags[insert]=1|(npc?2:0)|(visible?4:0);}
  return visible;
 }
 path(from:Point,to:Point){
  const routing=this.vaultRouting;
  if(!routing||Math.hypot(to.x-from.x,to.z-from.z)<=1.4)return this.navigation.path(from,to);
  // For a player against the wall or a destination beside a display, connect
  // the exact endpoint to the wider aisle over a physically clear short leg.
  const aisle=(p:Point)=>{
   if(!routing.blocked(p,.42))return p;
   for(let d=.35;d<=1.4;d+=.35)for(let i=0;i<16;i++){
    const a=i*Math.PI/8,q={x:p.x+Math.cos(a)*d,z:p.z+Math.sin(a)*d};
    if(!routing.blocked(q,.42)&&this.navigation.visible(p,q,.32))return q;
   }
   return p;
  };
  const start=aisle(from),end=aisle(to),route=routing.path(start,end);
  if(!route.length)return this.navigation.path(from,to);
  if(start!==from)route.unshift({...from});
  if(end!==to)route.push({...to});
  return route;
 }
 recoverPosition(point:Point,radius:number):Point|undefined {
  const nav=this.navigation,room=this.area.kind==='interior';
  // A save from before the river bend may be on the far bank or under the
  // raised deck. Recover on this side without granting the crossing flag.
  const crossing=this.terrain.mineCrossing;
  if(crossing){
   const {deck,outward}=crossing,river=this.terrain.waters[0];
   if(outward*(point.x-waterX(river,point.z,outward>0?1:0))>0||nav.blocked(point,radius)&&waterInset(river,point.x,point.z)>0){
    const landing={x:deck.x-outward*(deck.width/2+1.5),z:deck.z};
    if(!nav.blocked(landing,radius))return landing;
   }
  }
  // Old room coordinates can land in a narrow pocket between storage and a wall.
  if(!nav.blocked(point,radius)&&(!room||nav.path(this.area.spawn,point).length))return point;
  // Use the final terrain/dressing footprints and existing navigation. A nearby
  // empty pocket across water or on another floor is not a valid recovery site.
  const height=this.height(point);
  for(let distance=.5;distance<=6;distance+=.5)for(let i=0;i<24;i++){
   const angle=i*Math.PI/12,candidate={x:point.x+Math.cos(angle)*distance,z:point.z+Math.sin(angle)*distance};
   if(!nav.blocked(candidate,radius)&&Math.abs(this.height(candidate)-height)<.6&&nav.path(this.area.spawn,candidate).length>1)return candidate;
  }
  if((room||highlandSites[this.area.id]||dungeonPlan(this.area.id)||(this.terrain.atlasBanks?.distance(point.x,point.z)??0)>0)&&!nav.blocked(this.area.spawn,radius))return {...this.area.spawn};
  return undefined;
 }
 destroy(){
  // Cocos destroys nodes at the end of the frame. Disable the old colliders
  // now so a replacement map can query its own scenery during initialization.
  if(this.root.isValid)this.root.active=false;
  this.navigation.dispose();this.movementNavigation?.dispose();this.vaultRouting?.dispose();this.presentation?.destroy();this.root.destroy();const unique=new Set<Mesh>();this.meshes.forEach(mesh=>unique.add(mesh));this.generatedMeshes.forEach(mesh=>unique.add(mesh));unique.forEach(mesh=>mesh.destroy());for(const material of this.materials.values())material.destroy();for(const texture of this.textures)texture.destroy();this.meshes.clear();this.generatedMeshes.clear();this.materials.clear();this.textures.clear();
 }
}
