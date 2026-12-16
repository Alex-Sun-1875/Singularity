import type {Camera} from 'cc';
import type {SceneBuilder} from './SceneBuilder';
import {FlatWorldLayers,PAINTED_TERRAIN_LAYER} from './FlatWorldLayers';
import {PortalPresentation} from '../../portals/runtime/PortalPresentation';
import type {GameSession} from '../../core/GameSession';
import type {CinematicForeground} from '../../cinematics/runtime/CinematicBlocking';

export class FlatWorldPresentation {
 static readonly terrainLayer=PAINTED_TERRAIN_LAYER;
 private disposed=false;
 private layers:FlatWorldLayers|null=null;
 private portals:PortalPresentation|null=null;

 constructor(private readonly world:SceneBuilder,private camera:Camera){}

 async build():Promise<void>{
  if(this.disposed)throw new Error('Flat world presentation has been destroyed');
  this.layers??=new FlatWorldLayers(this.world,this.camera);
  await Promise.all([this.layers.build(),this.buildPortals()]);
 }

 surveyLandmarks(layer:number){return this.layers?.surveyLandmarks(layer);}

 private async buildPortals():Promise<void>{
  if(this.disposed||!this.world.root.isValid)return;
  this.portals??=new PortalPresentation(this.world,this.camera);await this.portals.build();
 }

 /** Background coordinates do not follow the camera; the original orthographic
  * camera may pan/zoom/aim exactly as before. No per-frame geometry is rebuilt. */
 update(camera?:Camera,game?:GameSession,foreground?:CinematicForeground):void {
  if(camera)this.camera=camera;
  if(game&&this.world.terrain.mineCrossing)this.roomWalker(game.state.player.x,game.state.player.z);
  this.layers?.update(camera,foreground,game);this.portals?.update(camera,game);
 }

 roomWalker(x:number,z:number){this.layers?.roomWalker(x,z);}
 relocate(){this.layers?.relocate();}
 cutaway(interior:string|undefined){this.layers?.cutaway(interior);}
 inspect(){
  if(this.layers)return {...this.layers.inspect(),portals:this.portals?.inspect()};
  return {mode:'painted-terrain-v1',ready:false,area:this.world.area.id,
   originalVolumeRenderersVisible:0,unmappedSourceKeys:[] as string[]};
 }

 destroy():void {
  if(this.disposed)return;this.disposed=true;
  this.portals?.destroy();this.portals=null;
  this.layers?.destroy();this.layers=null;
 }
}
