import {Camera,Collider,Node} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {AREAS} from '../../data/world/WorldData';
import {Actors} from '../../actors/runtime/Actors';
import {FlatActors} from '../../actors/runtime/FlatActors';
import {PortalPresentation} from '../../portals/runtime/PortalPresentation';
import {TreasurePresentation} from '../../treasure/runtime/TreasurePresentation';
import {MapResources} from './MapResources';
import {SceneBuilder} from './SceneBuilder';
import {TOWN_FLOOR_RISE} from './DoorThreshold';
import {FlatWorldPresentation} from './FlatWorldPresentation';

export type TownSection={world:SceneBuilder;flat?:FlatWorldPresentation;portals?:PortalPresentation;cast:Actors|FlatActors;treasure:TreasurePresentation};
type Section=TownSection&{center:Point;colliders:Collider[];scope?:MapResources};
const houses=AREAS.S01.buildings.filter(b=>!!b.enter);
const origins=new Map<string,Point>([['S01',{x:0,z:0}],...houses.map(house=>[house.enter!,house] as const)]);
export const inStonebridge=(id:string)=>origins.has(id);

/** The street and its six buildings share a scene. Only the active district owns
 * physics and quest coordinates. Rebase their roots together to retain old saves. */
export class StonebridgeBlock{
 private sections=new Map<string,Section>();
 private pending=new Map<string,Promise<Section|undefined>>();
 private current='';private open='';private approaching='';private disposed=false;
 constructor(private scene:Node,private camera:Camera,private painted:boolean,private modelPlayer:boolean){}
 private record(section:TownSection,scope?:MapResources){
  const id=section.world.area.id;
  section.world.shareSceneryCollision();
  const recorded={...section,scope,center:origins.get(id)!,colliders:section.world.root.getComponentsInChildren(Collider)};
  this.sections.set(id,recorded);
  return recorded;
 }
 mount(active:TownSection,game:GameSession){
  this.record(active);
  this.activate(active.world.area.id,game);
 }
 loadSection(id:string,game:GameSession):Promise<Section|undefined>{
  if(this.disposed||!inStonebridge(id))return Promise.resolve(undefined);
  const pending=this.pending.get(id);
  if(pending)return pending;
  const existing=this.sections.get(id);
  if(existing)return Promise.resolve(existing);
  const load=this.buildSection(id,game).finally(()=>this.pending.delete(id));
  this.pending.set(id,load);
  return load;
 }
 private async buildSection(id:string,game:GameSession){
  const area=AREAS[id],scope=new MapResources();
  scope.select(area,()=>undefined);
  let section:Section|undefined;
  try{
   const world=new SceneBuilder(this.scene,area,this.painted,scope);
   world.root.active=false;
   const flat=this.painted?new FlatWorldPresentation(world,this.camera):undefined;
   const portals=flat?undefined:new PortalPresentation(world,this.camera);
   const cast=this.painted?new FlatActors(this.scene,world,this.camera,this.modelPlayer):new Actors(this.scene,world,false,this.camera);
   const treasure=new TreasurePresentation(world,this.camera);
   section=this.record({world,flat,portals,cast,treasure},scope);
   await Promise.all([flat?.build()??portals?.build(),world.prepareHouseArt(),world.presentation.prepare(),cast.build(game),treasure.build()]);
   if(this.disposed)return;
   const current=this.sections.get(this.current);
   if(current)this.position(section,current,false);
   return section;
  }catch(error){
   if(this.disposed)return;
   this.sections.delete(id);
   if(section)this.releaseSection(section);
   else scope.destroy();
   throw error;
  }
 }
 section(id:string){return this.pending.has(id)?undefined:this.sections.get(id);}
 origin(id:string):Point|undefined{return origins.get(id);}
 private layerHeight(id:string){return id==='S01'?0:TOWN_FLOOR_RISE;}
 heightOffset(from:string,to:string){return this.layerHeight(from)-this.layerHeight(to);}
 private position(section:Section,active:Section,inside:boolean){
  if(section.world.roomLanding)section.world.roomLanding.active=inside;
  section.world.root.setPosition(section.center.x-active.center.x,this.heightOffset(section.world.area.id,active.world.area.id),section.center.z-active.center.z);
  for(const collider of section.colliders)collider.enabled=inside;
  if(!this.modelPlayer){const hero=section.world.root.getChildByName('player');if(hero)hero.active=inside;}
  section.flat?.relocate();
  section.world.root.active=inside;
 }
 activate(id:string,game:GameSession){
  const active=this.sections.get(id)!;
  this.current=id;this.open='';this.approaching='';
  for(const [key,section] of this.sections){
   if(!this.pending.has(key))this.position(section,active,key===id);
  }
  this.showFrontage(game,true);
  this.update(game,0,false);
 }
 private showFrontage(game:GameSession,force=false,prefetch=false){
  const street=this.section('S01');if(!street)return;
  let open=this.current;
  if(this.current==='S01'){
   const player=game.state.player;
   const door=street.world.area.exits.find(e=>e.doorway&&Math.abs(e.x-player.x)<4&&Math.abs(e.z-player.z)<4);
   const approaching=door?.to??'';
   if(prefetch&&approaching!==this.approaching){
    this.approaching=approaching;
    if(approaching&&!this.section(approaching))void this.loadSection(approaching,game).catch(error=>console.warn('[Stonebridge] Doorway preload failed',approaching,error));
   }
   // Keep the facade in place until the interior behind it can draw.
   open=this.section(approaching)?approaching:'';
  }
  if(!force&&this.open===open)return;this.open=open;
  street.flat?.cutaway(open);
  for(const o of street.world.flatMapObjects)if(o.kind==='building'&&o.interior)o.node.active=o.interior!==open;
  for(const [key,section] of this.sections)if(key!=='S01'&&!this.pending.has(key))section.world.root.active=key===open;
 }
 update(game:GameSession,dt:number,prefetch:boolean){
  this.showFrontage(game,false,prefetch);
  // The active room can draw before the street has finished preloading.
  const player=game.state.player,inside=this.current!=='S01';
  const room=inside?this.section(this.current):this.open&&this.section(this.open);
  if(room){
   const origin=this.sections.get(this.current)!.center;
   const x=player.x+origin.x-room.center.x,z=player.z+origin.z-room.center.z;
   room.world.doors?.update(x,z,inside?game.state.flags:undefined);
   room.world.updateHouseWalker(x,z,this.camera,dt);
   room.flat?.roomWalker(x,z);
  }
  if(this.current==='S01'){
   this.sections.get('S01')!.world.updateHouseWalker(player.x,player.z,this.camera,dt);
   if(room)room.flat?.update(this.camera);
  }
 }
 private releaseSection(section:Section){
  section.cast.destroy();section.treasure.destroy();section.flat?.destroy();section.portals?.destroy();
  section.world.root.active=false;section.world.destroy();section.scope?.destroy();
 }
 destroy(keep:SceneBuilder|undefined){
  this.disposed=true;
  for(const s of this.sections.values()){
   if(s.world!==keep)this.releaseSection(s);
   else s.scope?.destroy();
  }
  this.sections.clear();this.pending.clear();
 }
}
