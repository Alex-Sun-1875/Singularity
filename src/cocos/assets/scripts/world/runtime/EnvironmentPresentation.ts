import {Camera,Color,Material,Node,PointLight,Vec3,Vec4,ParticleSystem} from 'cc';
import {ContactShadow} from './ContactShadow';
import type {GameSession} from '../../core/GameSession';
import type {SceneBuilder} from './SceneBuilder';
import {VfxAssets,constant} from '../../shared/assets/VfxAssets';
import {EarlyChapterPresentation} from '../../campaign/runtime/EarlyChapterPresentation';

export type PracticalSource={node:Node;kind:'lantern'|'candlestick'|'firepit';height:number};

// Covers the full flame profile, including billboard edges and all pooled source scales.
const PRACTICAL_FLAME_CULLING_HALF_EXTENT=2.5;

/** Native environmental light/particles only; never changes navigation or state. */
export class EnvironmentPresentation {
 private root:Node;
 private early:EarlyChapterPresentation;
 private readonly contacts=new ContactShadow();
 private contactTint?:Material;

 /** Conditional scenery shares one mesh and material. No permanent mark is
  * baked into either the walk surface or the map when a quest is hidden. */
 fixtureShadow(parent:Node,at:Vec3,width:number,depth:number){
  this.contactTint??=ContactShadow.material(new Vec4(.075,.062,.052,.78));
  const node=this.contacts.attach(parent,'FixtureContact',this.contactTint);
  node.setPosition(at.x,at.y+.033,at.z);node.setScale(width,1,depth);
  return node;
 }
 private sources:PracticalSource[]=[];private existing:PointLight[]=[];private pools:{node:Node;light:PointLight;flame:Node;system:ParticleSystem;source:PracticalSource}[]=[];private lightTime=-100;private lightPosition={x:Infinity,z:Infinity};
 constructor(private readonly world:SceneBuilder,sources:PracticalSource[]){
  this.early=new EarlyChapterPresentation(world);
  this.root=new Node('EnvironmentalPresentation');world.root.addChild(this.root);
  this.existing=world.root.getComponentsInChildren(PointLight);const budget=Math.max(0,6-this.existing.length);
  this.sources=sources.filter(source=>!this.existing.some(light=>Vec3.distance(light.node.worldPosition,source.node.worldPosition)<2.2));
  const start=world.area.spawn;
  for(const source of this.sources.slice().sort((a,b)=>Math.hypot(a.node.worldPosition.x-start.x,a.node.worldPosition.z-start.z)-Math.hypot(b.node.worldPosition.x-start.x,b.node.worldPosition.z-start.z)).slice(0,budget)){
   const node=new Node('PracticalLight');this.root.addChild(node);const light=node.addComponent(PointLight),flame=VfxAssets.emitter('flame',this.root);flame.system.capacity=20;
   const pool={node,light,flame:flame.node,system:flame.system,source};this.pools.push(pool);this.placeLight(pool,source);
  }
 }
 private placeLight(pool:{node:Node;light:PointLight;flame:Node;system:ParticleSystem;source:PracticalSource},source:PracticalSource):void {
  const p=source.node.worldPosition,fire=source.kind==='firepit',candle=source.kind==='candlestick',height=fire?source.height*.8:source.height*(candle?.96:.6),x=p.x,y=p.y+height,z=p.z;
  const at=pool.node.position;
  if(pool.source===source&&pool.node.active&&at.x===x&&at.y===y+.16&&at.z===z)return;
  pool.node.name='PracticalLight:'+source.kind;pool.node.setPosition(x,y+.16,z);pool.node.active=true;
  // Flux controls the inverse-square hotspot next to a wall; range alone only
  // trims distant spill and leaves the clipped white stone around lanterns.
  const light=pool.light;light.color=fire?new Color(255,182,114):new Color(255,199,132);light.range=fire?4:candle?1.8:3;light.term=0;light.luminousFlux=(fire?160:candle?35:85)*(this.world.area.kind==='underground'?.6:1);
  const changedSource=pool.source!==source;
  // Cocos recalculates the emitter bounds on stop and translates them on its next update.
  if(changedSource)pool.system.stop();
  pool.flame.name='PracticalFlame:'+source.kind;pool.flame.setPosition(x,y,z);pool.flame.setScale(fire?.55:candle?.095:.17,fire?.7:candle?.13:.23,fire?.55:candle?.095:.17);pool.flame.active=true;constant(pool.system.rateOverTime,fire?13:6);
  if(changedSource)pool.system.play();
  pool.source=source;
 }
 private nearbyLights(game:GameSession):void {
  const p=game.state.player;if(!this.pools.length||game.state.time-this.lightTime<.35&&Math.hypot(p.x-this.lightPosition.x,p.z-this.lightPosition.z)<3)return;
  this.lightTime=game.state.time;this.lightPosition={x:p.x,z:p.z};const chosen:PracticalSource[]=[];
  const nearest=this.sources.filter(source=>source.node.isValid).map(source=>{
   const at=source.node.worldPosition;return {source,distance:(at.x-p.x)**2+(at.z-p.z)**2};
  }).sort((a,b)=>a.distance-b.distance);
  for(const {source} of nearest){
   if(chosen.some(other=>Vec3.squaredDistance(other.node.worldPosition,source.node.worldPosition)<2.6**2))continue;chosen.push(source);if(chosen.length===this.pools.length)break;
  }
  this.pools.forEach((pool,index)=>{
   const source=chosen[index];
   if(source){
    this.placeLight(pool,source);
    const system=pool.system;
    if(!system.isPlaying)system.play();
    if(!system.renderCulling){
     system.cullingMode=ParticleSystem.CullingMode.AlwaysSimulate;
     system.renderCulling=true;
     system.aabbHalfX=Math.max(system.aabbHalfX,PRACTICAL_FLAME_CULLING_HALF_EXTENT);
     system.aabbHalfY=Math.max(system.aabbHalfY,PRACTICAL_FLAME_CULLING_HALF_EXTENT);
     system.aabbHalfZ=Math.max(system.aabbHalfZ,PRACTICAL_FLAME_CULLING_HALF_EXTENT);
    }
   }else if(pool.flame.active){
    pool.system.stop();
    pool.node.active=false;
    pool.flame.active=false;
   }
  });
 }

 prepare():Promise<void>{return this.early.prepare();}
 update(game:GameSession,camera:Camera):void {
  // Character heading belongs to MiniMap; combat ranges belong to Effects.
  this.world.syncLiftBridge(game.state.flags,game.state.time);
  this.nearbyLights(game);
  this.early.update(game,camera);
 }
 destroy():void {this.early.destroy();this.root.destroy();this.contacts.destroy();this.contactTint?.destroy();}
}
