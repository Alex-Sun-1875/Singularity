import {Camera,EffectAsset,JsonAsset,Material,MeshRenderer,Node,Texture2D,utils,Vec3,Vec4} from 'cc';
import {Actors} from '../../actors/runtime/Actors';
import {GameSession,type EquipmentState} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {riverMaps,roomKey,passages,expeditionArea,expeditionRoute,type ExpeditionStep,interiorPlan,type ExpeditionPlan,type ExpeditionRoom} from '../../data/world/ExpeditionAreas';
import {PortalPresentation} from '../../portals/runtime/PortalPresentation';
import {SIGIL_FRAME} from '../../portals/runtime/PortalPlacement';
import {MapResources} from './MapResources';
import {drawRiverbend,riverbendAssets} from './Riverbend';
import {LocalMapCapture} from '../../navigation/runtime/LocalMapCapture';
import {PAINTED_TERRAIN_LAYER} from './FlatWorldLayers';
import {SceneBuilder} from './SceneBuilder';

const speed=5;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// The painting already contains perspective. A plane tilted by half the
// viewing angle projects one map metre equally along both axes. Movement,
// map pins, portal projection and picking all use that same plane.
const eyeY=27,eyeZ=22,grade=eyeZ/(Math.hypot(eyeY,eyeZ)+eyeY);

/** Map assets shared by ChapterGame and the standalone art viewer. */
export class ExpeditionField {
 readonly resources=new MapResources();
 world:SceneBuilder;
 game:GameSession;
 hero:Actors;
 plan:ExpeditionPlan;
 private painting?:Texture2D;
 private survey?:LocalMapCapture;
 // Wait until the field has been made visible before scheduling its one draw.
 get chart(){return this.survey??=new LocalMapCapture(this.world.area,PAINTED_TERRAIN_LAYER,undefined,this.painting);}
 route:ExpeditionStep[]=[];
 private playerRoot?:Node;
 private get baseHeight(){
  if(!this.room&&riverMaps.includes(this.key))return 4.6;
  if(this.room)return this.plan.width>=30?7.35:4.6;
  return Math.min(27,this.plan.width*.093);
 }
 private get figureScale(){return Math.max(1,this.baseHeight/9.5);}
 target?:Point;
 private stalled=0;
 private disposed=false;
 private ground:Material;
 private scenery?:Material;
 private portals?:PortalPresentation;
 gates:ReturnType<typeof passages>=[];
 private readonly shadow=new Vec4();
 readonly center=new Vec3();
 get player(){return this.game.state.player;}
 readonly key:string;
 constructor(readonly region:string,private readonly camera:Camera,readonly room?:ExpeditionRoom){
  this.key=roomKey(region,room);
 }
 // Ascending restores the exact stair in the parent hall, even if its
 // exterior entrance shares a location with a regional travel sigil.
 doorway(site:string){
  const room=this.plan.rooms?.[site];
  if(room)return {label:(this.room?'下至':'进入')+room[1],room:{site,room,parent:this.room},arrival:undefined};
  if(this.room&&site==='out'){
   const {parent,site:arrival}=this.room;
   return {label:parent?'回到'+parent.room[1]:'返回门外',room:parent,arrival};
  }
 }
 async build(parent:Node,arrival?:string,regions=riverMaps){
  const id='expedition-'+this.key;
  this.resources.select({id,exits:[]},()=>undefined);
  const load=<T extends Texture2D|JsonAsset|EffectAsset>(name:string,type:new()=>T)=>new Promise<T>((resolve,reject)=>
   this.resources.load(id,name,type,(error,asset)=>error||!asset?reject(error??new Error(name)):resolve(asset)));
  const base='expedition/'+this.key+'/';
  const river=riverMaps.includes(this.key);
  const texture=(path:string)=>load(path+'/texture',Texture2D);
  const survey=this.room?Promise.resolve(interiorPlan(this.room)):load(base+'plan',JsonAsset).then(a=>a.json as ExpeditionPlan);
  const riverbend=river&&!this.room;
  const [plan,painting,effect,field]=await Promise.all([
   survey,riverbend?undefined:survey.then(plan=>{
    if(!plan.painting)throw new Error('区域缺少地表贴图 '+this.key);
    return texture(plan.painting);
   }),load(riverbend?'expedition/3/riverbank':'expedition/walk-surface',EffectAsset),
   riverbend?riverbendAssets(base,load):undefined
  ]);
  if(this.disposed)return;
  this.plan=plan;this.painting=painting;
  const area=expeditionArea(this.key,this.plan,arrival);
  const world=this.world=new SceneBuilder(parent,area,true,this.resources,p=>this.room?0:-p.z*grade);
  world.root.active=false;
  this.landscape(effect);
  if(field)this.scenery=drawRiverbend(world,this.ground,effect,field);
  else if(painting)this.ground.setProperty('terrainTexture',painting);
  this.gates=passages(this.key,regions);
  for(const [a,b] of plan.crossings??[]){
   this.gates.push({site:a,region:this.key,arrival:b},{site:b,region:this.key,arrival:a});
  }
  if(this.gates.length){
   // One rune per actual landing, even where two destinations share a site.
   const anchors=world.area.objects.filter(o=>this.gates.some(g=>g.site===o.id)).map(o=>({
    ...o,to:this.gates.filter(g=>g.site===o.id).map(g=>g.region).join(',')
   }));
   this.portals=new PortalPresentation(world,this.camera,{gates:anchors,scale:this.figureScale,brightGround:river&&this.key==='32'||this.key==='50'});
   await this.portals.build();
  }
 }
 async load(parent:Node,arrival:string|undefined,regions:string[],gear?:Readonly<EquipmentState>){
  await this.build(parent,arrival,regions);
  if(this.disposed)return;
  const world=this.world,area=world.area;
  const game=this.game=new GameSession(1847,{
   move:(p,d,r)=>world.move(p,d,r),height:p=>world.height(p),
   visible:(a,b)=>world.navigation.visible(a,b),path:(a,b)=>world.navigation.path(a,b)
  });
  game.enter(area);game.setMovementSpeed(speed);
  // Only the visible slots travel with the actor. Never share inventory,
  // quest state or equipment objects with the parked session.
  if(gear){
   game.state.equipment.weapon=gear.weapon;
   game.state.equipment.head=gear.head;
   game.state.equipment.hands=gear.hands;
  }
  const hero=this.hero=new Actors(parent,world,true);
  hero.setStartingWeapon(game.state.equipment.weapon);
  await hero.create('player','raphael',game.state.player.x,game.state.player.z);
  if(!this.disposed)hero.update(game,0,false);
 }
 private landscape(effect:EffectAsset){
  const material=this.ground=new Material();
  material.initialize({effectAsset:effect,defines:{USE_SUNKEN_VAULT:!this.room&&this.key==='34'}});
  this.world.materials.set('land',material);
  const x=this.plan.width/2,z=this.plan.depth/2,y=this.world.height({x,z});
  const mesh=utils.createMesh({
   positions:[-x,-y,-z, x,-y,-z, -x,y,z, x,y,z],
   indices:[0,2,1,1,2,3],uvs:[0,0,1,0,0,1,1,1]
  },undefined,{calculateBounds:true});
  this.world.meshes.set('land',mesh);
  const node=new Node('RegionalGround');node.layer=PAINTED_TERRAIN_LAYER;this.world.root.addChild(node);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setMaterial(material,0);
 }
 get roomHeightLimit(){return this.plan.width/(2*this.camera.camera.aspect);}
 focus(requestedHeight?:number,weight=1){
  const p=this.player,cam=this.camera.node;
  // Frame a district at the scale of the source painting. The campaign
  // wheel remains relative to the usual 4.6 m setting. Rooms keep their zoom.
  const limit=Math.min(this.roomHeightLimit,this.plan.depth/(this.room?2.62:2));
  // The same actor may be carried out of the survey. Scale its visual
  // holder only, and restore it before the campaign resumes.
  if(!this.playerRoot&&this.figureScale>1){
   const root=this.world.root.getChildByName('player');
   if(root){this.playerRoot=root;const s=this.figureScale;root.setScale(s,s,s);}
  }
  const base=this.baseHeight;
  const target=Math.min(limit,base*(requestedHeight??4.6)/4.6);
  const h=Math.min(limit,this.camera.orthoHeight+(target-this.camera.orthoHeight)*weight);
  if(this.camera.orthoHeight!==h)this.camera.orthoHeight=h;
  const follow=(from:number,to:number,extent:number)=>{
   const bound=Math.max(0,extent);
   return Math.max(-bound,Math.min(bound,from+(to-from)*weight));
  };
  const halfWidth=h*this.camera.camera.aspect;
  const x=follow(this.center.x,p.x,this.plan.width/2-halfWidth);
  const z=follow(this.center.z,p.z-(this.room ? .85 : h*.12),this.plan.depth/2-h*(this.room?1.31:1));
  this.center.set(x,this.world.height({x,z}),z);
  cam.setPosition(x,this.center.y+eyeY,z+eyeZ);cam.lookAt(this.center);
  this.shadow.set(p.x,p.z,1/this.figureScale,0);
  this.ground.setProperty('playerXZ',this.shadow);
  this.scenery?.setProperty('playerXZ',this.shadow);
  this.portals?.update(this.camera,this.game);
 }
 pick(u:number,v:number):Point{
  const scale=this.camera.orthoHeight*2;
  return {x:this.center.x+u*scale,z:this.center.z-v*scale/(this.room?-this.camera.node.up.z:1)};
 }
 entrance(u:number,v:number){
  const scale=this.camera.orthoHeight*2,up=this.camera.node.up;
  const px=this.center.x+u*scale;
  // Hit the projected face of the standing rune, not the ground behind it.
  for(const gate of this.gates){
   const site=this.world.area.objects.find(o=>o.id===gate.site)!;
   const y=(this.world.height(site)+SIGIL_FRAME.centerHeight*this.figureScale-this.center.y)*up.y+(site.z-this.center.z)*up.z;
   if(Math.hypot(px-site.x,v*scale-y)<=SIGIL_FRAME.size*this.figureScale*.5)return site;
  }
  const boxes=this.plan.inspect;
  if(!boxes)return;
  const {x,z}=this.pick(u,v);
  return this.world.area.objects.find(o=>{
   const box=boxes[o.id];
   return box&&x>=box[0]&&x<=box[2]&&z>=box[1]&&z<=box[3];
  });
 }
 stop(){this.route=[];this.target=undefined;this.stalled=0;}
 walk(to:Point){
  const nav=this.world.navigation;
  const path=expeditionRoute(this.plan,nav,this.player,to);
  if(!path.length)return false;
  this.stop();this.route=path.slice(1);this.target={x:to.x,z:to.z};return true;
 }
 step(dt:number,x:number,z:number){
  const p=this.player,old={x:p.x,z:p.z};
  if(x||z)this.stop();
  else if(this.target){
   while(this.route.length&&distance(this.route[0],p)<.055)this.route.shift();
   if(this.route[0]?.transfer){
    const landing=this.route.shift()!;
    p.x=landing.x;p.z=landing.z;
   }
   const next=this.route[0];
   if(!next)this.stop();
   else{
    const divisor=Math.max(distance(next,p),speed*dt);
    x=(next.x-p.x)/divisor;z=(next.z-p.z)/divisor;
   }
  }
  this.game.advance(dt,{x,z});
  const moved=distance(p,old)>.0001;
  this.stalled=this.target&&!moved?this.stalled+dt:0;
  if(this.stalled>.35){
   const to=this.target;this.stop();
   if(to&&!this.walk(to))return false;
  }
  this.hero.update(this.game,dt,moved);
  this.focus();return true;
 }
 release(){
  if(this.playerRoot?.isValid)this.playerRoot.setScale(1,1,1);
  this.disposed=true;this.survey?.destroy();this.portals?.destroy();this.resources.destroy();
 }
 destroy(){
  this.hero?.destroy();this.release();this.world?.destroy();
 }
}
