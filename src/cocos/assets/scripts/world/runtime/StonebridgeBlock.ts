import {Camera,Collider,Director,director,Layers,Node} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {AREAS} from '../data/WorldData';
import {Actors} from '../../actors/runtime/Actors';
import {FlatActors} from '../../actors/runtime/FlatActors';
import {PortalPresentation} from '../../portals/runtime/PortalPresentation';
import {TreasurePresentation} from '../../treasure/runtime/TreasurePresentation';
import {LocalMapCapture} from '../../navigation/runtime/LocalMapCapture';
import {MapResources} from './MapResources';
import {SceneBuilder} from './SceneBuilder';
import {FlatWorldPresentation} from './FlatWorldPresentation';

export type TownSection={world:SceneBuilder;flat?:FlatWorldPresentation;portals?:PortalPresentation;cast:Actors|FlatActors;treasure:TreasurePresentation};
type Section=TownSection&{center:Point;colliders:Collider[];scope?:MapResources};
const houses=AREAS.S01.buildings.filter(b=>!!b.enter);
export const inStonebridge=(id:string)=>id==='S01'||houses.some(b=>b.enter===id);

/** The street and its six buildings share a scene. Only the active district owns
 * physics and quest coordinates. Rebase their roots together to retain old saves. */
export class StonebridgeBlock{
 streetSurvey?:LocalMapCapture;
 private sections=new Map<string,Section>();
 private current='';private open='';private disposed=false;
 constructor(private scene:Node,private camera:Camera,private painted:boolean,private modelPlayer:boolean){}
 private record(section:TownSection,scope?:MapResources){
  const house=houses.find(b=>b.enter===section.world.area.id);
  this.sections.set(section.world.area.id,{...section,scope,center:house??{x:0,z:0},colliders:section.world.root.getComponentsInChildren(Collider)});
 }
 async prepare(active:TownSection,game:GameSession){
  this.record(active);
  for(const id of ['S01',...houses.map(b=>b.enter!)]){
   if(this.disposed||id===active.world.area.id)continue;
   const area=AREAS[id],scope=new MapResources();scope.select(area,()=>undefined);
   const world=new SceneBuilder(this.scene,area,this.painted,scope);
   world.root.active=false;
   const flat=this.painted?new FlatWorldPresentation(world,this.camera):undefined;
   const portals=flat?undefined:new PortalPresentation(world,this.camera);
   const cast=this.painted?new FlatActors(this.scene,world,this.camera,this.modelPlayer):new Actors(this.scene,world,false,this.camera);
   const treasure=new TreasurePresentation(world,this.camera);
   this.record({world,flat,portals,cast,treasure},scope);
   await Promise.all([flat?.build()??portals?.build(),world.prepareHouseArt(),world.presentation.prepare(),cast.build(game),treasure.build()]);
   if(this.disposed)return;
  }
  if(this.disposed)return;
  const street=this.sections.get('S01')!;
  for(const section of this.sections.values())section.world.root.active=section===street;
  this.streetSurvey=new LocalMapCapture(street.world.area,this.painted?FlatWorldPresentation.terrainLayer:Layers.Enum.DEFAULT,()=>street.flat?.surveyLandmarks(LocalMapCapture.landmarkLayer));
  await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
  if(!this.disposed)this.activate(active.world.area.id,game.state.player);
 }
 section(id:string){return this.sections.get(id);}
 origin(id:string):Point{return this.sections.get(id)!.center;}
 private layerHeight(id:string){return id==='S01'?0:.22;}
 heightOffset(from:string,to:string){return this.layerHeight(from)-this.layerHeight(to);}
 activate(id:string,player:Point){
  const active=this.sections.get(id)!;
  this.current=id;this.open=''; // Reapply the cutaway after the origin changes.
  for(const [key,section] of this.sections){
   const inside=key===id;
   if(section.world.roomLanding)section.world.roomLanding.active=inside;
   section.world.root.setPosition(section.center.x-active.center.x,this.heightOffset(key,id),section.center.z-active.center.z);
   for(const collider of section.colliders)collider.enabled=inside;
   if(!this.modelPlayer){const hero=section.world.root.getChildByName('player');if(hero)hero.active=inside;}
   section.flat?.relocate();
   section.world.root.active=inside;
  }
  this.showFrontage(player,true);
  this.update(player,0);
 }
 showFrontage(player:Point,force=false){
  const street=this.sections.get('S01');if(!street)return;
  let open=this.current;
  if(this.current==='S01'){
   // Lift the roof before the walker reaches any of the building's openings.
   const door=street.world.area.exits.find(e=>e.doorway&&Math.abs(e.x-player.x)<4&&Math.abs(e.z-player.z)<4);
   open=door?.to??'';
  }
  if(!force&&this.open===open)return;this.open=open;
  street.flat?.cutaway(open);
  for(const o of street.world.flatMapObjects)if(o.kind==='building'&&o.interior)o.node.active=o.interior!==open;
  for(const [key,section] of this.sections)if(key!=='S01')section.world.root.active=key===open;
 }
 update(player:Point,dt:number){
  this.showFrontage(player);
  const room=this.open&&this.sections.get(this.open);
  if(room){
   const origin=this.sections.get(this.current)!.center;
   const x=player.x+origin.x-room.center.x,z=player.z+origin.z-room.center.z;
   room.world.doors?.update(x,z);
   room.world.updateHouseWalker(x,z,this.camera,dt);
   room.flat?.roomWalker(x,z);
  }
  if(this.current==='S01'){
   this.sections.get('S01')!.world.updateHouseWalker(player.x,player.z,this.camera,dt);
   if(room)room.flat?.update(this.camera);
  }
 }
 destroy(keep:SceneBuilder|undefined){
  this.disposed=true;this.streetSurvey?.destroy();
  for(const s of this.sections.values()){
   if(s.world!==keep){s.cast.destroy();s.treasure.destroy();s.flat?.destroy();s.portals?.destroy();s.world.root.active=false;s.world.destroy();}
   s.scope?.destroy();
  }
  this.sections.clear();
 }
}
