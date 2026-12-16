import {Camera,Material,Mesh,MeshRenderer,Node,Quat,Texture2D,utils,gfx} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {earlyWorldStates,type EarlyWorldKind} from '../common/EarlyChapterState';
import {WALKING_VIEW_LAYER} from '../../world/runtime/FlatWorldLayers';

type Visual={node:Node;shadow:Node;renderer:MeshRenderer;complete:boolean};
type Art={texture:Texture2D;material:Material;meshes:readonly [Mesh,Mesh]};
const STATE_ART:Readonly<Record<EarlyWorldKind,{asset:string;size:number}>>={
 winch:{asset:'worksite-winch-v1',size:2.03},
 valve:{asset:'worksite-valve-v1',size:1.87},
 scales:{asset:'worksite-scales-v1',size:1.94},
 lever:{asset:'worksite-lever-v1',size:1.82},
 gauge:{asset:'worksite-gauge-v1',size:1.81},
 relayLamp:{asset:'worksite-lamp-v1',size:1.85},
 switch:{asset:'highland-workshop-switch-v1',size:1.28},
 wheel:{asset:'highland-quarry-hoist-v1',size:1.92},
 waterwheel:{asset:'story-prop-mill-wheel-v1',size:1.92},
 lamp:{asset:'story-prop-watch-lamp-v1',size:1.56},
 bench:{asset:'story-prop-repair-bench-v1',size:1.82},
 record:{asset:'story-prop-record-board-v1',size:1.4},
};

/** Area-local art shared by all props of the same kind. The saved flags own
 * visibility and choose which frame to show. */
export class EarlyChapterPresentation {
 private root:Node|null=null;private signature='';private disposed=false;
 private readonly art=new Map<EarlyWorldKind,Art>();
 private readonly visuals=new Map<string,Visual>();
 private readonly artRotation=new Quat();
 constructor(private readonly world:SceneBuilder){}

 async prepare():Promise<void>{
  const kinds=new Set(earlyWorldStates(this.world.area.id,{}).map(state=>state.kind));
  await Promise.all(Array.from(kinds,kind=>this.prepareArt(kind)));
 }

 private async prepareArt(kind:EarlyWorldKind):Promise<void>{
  const {size}=STATE_ART[kind];
  const asset=this.world.mapArt.fixtures&&(kind==='lever'||kind==='switch')?'worksite-ratchet-v1':STATE_ART[kind].asset;
  const texture=await new Promise<Texture2D|undefined>(resolve=>this.world.loadAsset(`flat2d/terrain-v1/${asset}/texture`,Texture2D,(error,loaded)=>{
   if(error)console.warn(`[World] ${asset} art unavailable`,error);
   resolve(error?undefined:loaded);
  }));
  if(!texture||this.disposed)return;
  texture.addRef();
  const material=new Material();material.name=asset;
  material.initialize({effectName:'builtin-unlit',defines:{USE_TEXTURE:true,USE_ALPHA_TEST:true,ALPHA_TEST_CHANNEL:'a'},
   states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:true}}});
  material.setProperty('mainTexture',texture);material.setProperty('alphaThreshold',.30);
  // Both poses share the same support, 1/32 of the frame above its bottom.
  const half=size/2,bottom=-size/32;
  const frame=(u0:number,u1:number)=>utils.createMesh({positions:[-half,bottom,0,half,bottom,0,half,bottom+size,0,-half,bottom+size,0],
   indices:[0,1,2,0,2,3],uvs:[u0,1,u1,1,u1,0,u0,0]},undefined,{calculateBounds:true});
  this.art.set(kind,{texture,material,meshes:[frame(0,.5),frame(.5,1)]});
  this.signature='';
 }

 update(game:GameSession,camera:Camera):void {
  if(this.disposed||!this.art.size)return;
  if(!Quat.equals(camera.node.worldRotation,this.artRotation)){
   this.artRotation.set(camera.node.worldRotation);
   for(const visual of this.visuals.values())visual.node.setWorldRotation(this.artRotation);
  }
  const states=earlyWorldStates(this.world.area.id,game.state.flags);
  const signature=states.map(state=>state.id+':'+Number(state.visible)+Number(state.complete)).join('|');
  if(signature===this.signature)return;this.signature=signature;
  for(const state of states){
   const old=this.visuals.get(state.id);
   if(!state.visible){if(old)old.shadow.active=old.node.active=false;continue;}
   const art=this.art.get(state.kind);if(!art)continue;
   const mesh=art.meshes[Number(state.complete)];
   if(old){
    if(old.complete!==state.complete){old.renderer.mesh=mesh;old.complete=state.complete;}
    old.shadow.active=old.node.active=true;continue;
   }
   const object=this.world.area.objects.find(object=>object.eventId===state.eventId);if(!object)continue;
   if(!this.root){this.root=new Node('EarlyChapterSavedState');this.world.root.addChild(this.root);}
   const node=new Node('SavedState:'+state.id);node.layer=WALKING_VIEW_LAYER;this.root.addChild(node);
   const site=this.world.fixturePosition(object);
   node.setPosition(site.x,this.world.height(site)+.02,site.z);node.setWorldRotation(this.artRotation);
   const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(art.material,0);renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   renderer.getMaterialInstance(0)?.setProperty('mainColor',this.world.fixtureTint(site));
   const size=STATE_ART[state.kind].size,post=state.kind==='lamp';
   const base=node.position.clone();
   if(post)base.subtract(camera.node.right.multiplyScalar(size*.23));
   const shadow=this.world.presentation.fixtureShadow(this.root,base,size*(post?.19:.48),size*(post?.16:.31));
   shadow.layer=WALKING_VIEW_LAYER;
   this.visuals.set(state.id,{node,shadow,renderer,complete:state.complete});
  }
 }

 inspect(){return {area:this.world.area.id,states:Array.from(this.visuals,([id,v])=>({id,visible:v.node.active,complete:v.complete})),liveLights:0};}

 destroy(){
  if(this.disposed)return;this.disposed=true;this.root?.destroy();this.visuals.clear();
  for(const art of this.art.values()){for(const mesh of art.meshes)mesh.destroy();art.material.destroy();art.texture.decRef();}
  this.art.clear();this.root=null;
 }
}
