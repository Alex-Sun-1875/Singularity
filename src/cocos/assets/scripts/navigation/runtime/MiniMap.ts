import {visitFor} from '../../data/world/VisitCatalog';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {Camera,Color,Graphics,Label,Node,Quat,Sorting2D,Sprite,SpriteFrame,Texture2D,UITransform,director} from 'cc';
import type {LocalMapCapture} from './LocalMapCapture';
import type {Hud} from '../../app/Hud';
import type {GameSession,EnemyState} from '../../core/GameSession';
import {bossKind,bossName,nearestBoss,BOSS_NOTICE_RANGE} from '../../combat/common/BossAwareness';
import type {JourneyGuidance} from '../../journey/common/JourneyGuide';
import {objectiveTarget,type ObjectiveTarget} from '../../journey/common/ObjectiveTarget';
import {riverArea,riverPassages} from '../../data/world/ExpeditionAreas';
import {AREAS} from '../../data/world/WorldData';
import {playableExits} from '../../data/journey/ChapterJourney';
import {LocalCartography as Chart,type MiniMapFogState} from './LocalCartography';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {HUD_FEEDBACK_PREFIX,UiSkin} from '../../shared/ui/UiSkin';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import type {FeedbackRole} from '../../shared/ui/FeedbackPalette';
import {UI_FRAME_GOLD} from '../../shared/ui/UiChrome';

// These layers follow the chart mask and precede ordinary HUD and popup ink.
export const MINIMAP_RENDER_ORDER={frame:-40,toolBezel:-30,toolIcon:-28} as const;
const EXIT_ARROW_OUTLINE=new Color(16,11,26);
const PIN_GLYPHS=['exit','exit-near','exit-locked','exit-near-locked','enemy','large-enemy','site','npc','quest','boss','elite','objective','objective-blocked','objective-corners','objective-blocked-corners','arrow','exit-arrow','exit-arrow-outline'];

const position=(node:Node,x:number,y:number)=>{const p=node.position;if(p.x!==x||p.y!==y)node.setPosition(x,y);};

type PinKind='exit'|'guidedExit'|'site'|'npc'|'quest'|'enemy'|'largeEnemy'|'boss'|'elite'|'objective'|'bossObjective';
type PinInk={kind:PinKind;x:number;y:number;primary?:boolean;locked?:boolean;blocked?:boolean;arrow?:{x:number;y:number}};

/** Leave static glyph transforms alone between changes to visible marks. */
function sameInk(previous:readonly PinInk[],next:readonly PinInk[]):boolean {
 if(previous.length!==next.length)return false;
 return next.every((pin,i)=>{
  const old=previous[i];
  return old.kind===pin.kind&&old.x===pin.x&&old.y===pin.y&&old.primary===pin.primary&&old.locked===pin.locked
   &&old.blocked===pin.blocked&&old.arrow?.x===pin.arrow?.x&&old.arrow?.y===pin.arrow?.y;
 });
}


/** Native ellipse Mask clips the metre-based local chart, not a symbolic graph. */
export class MiniMap {
 private host:Node;private terrain:Node;private fog:Sprite;private pins:Node;private bossMarks:Node;private heading:Node;
 private readonly pinSprites:Sprite[]=[];
 private readonly crownSprites:Sprite[]=[];
 private pinFrames:Map<string,SpriteFrame>|null=null;
 private fogTexture:Texture2D|null=null;
 private fogFrame:SpriteFrame|null=null;
 private fogPixels=new Uint8Array(0);
 private fogState?:MiniMapFogState;
 private surveySource:LocalMapCapture|null=null;
 private roadInk:Graphics;
 private surveySprite:Sprite|null=null;
 private journey:GameSession|null=null;
 private navigationRole:FeedbackRole='state.idle';
 setNavigationFeedback(role:FeedbackRole){this.navigationRole=role;}
 private guidance:JourneyGuidance|null=null;private guidancePin:{x:number;y:number;offscreen:boolean}|null=null;
 private area='';private updateClock=Infinity;private lastHeading=Infinity;private scale=1;private chartRadius=1;private worldRadius=28;
 private center={x:0,z:0};private playerClamped=false;
 private enemyPins:{id:string;x:number;y:number;boss:boolean}[]=[];
 private bossPins:{id:string;name:string;kind:string;distance:number;x:number;y:number;offscreen:boolean}[]=[];
 private bossContact:{id:string;name:string;kind:string;distance:number}|null=null;
 private objective:ObjectiveTarget|null=null;
 private chartProjection:Node;private chartBasis:Node;private directions:{node:Node;x:number;z:number}[]=[];
 private right={x:1,z:0};private up={x:0,z:1};private bearing=Infinity;private tilt=Infinity;
 private readonly cameraRotation=new Quat(0,0,0,0);
 private exitPins:{id:string;to:string;name:string;distance:number;x:number;y:number;offscreen:boolean;locked:boolean}[]=[];
 private pinInk:PinInk[]=[];
 private crownInk:PinInk[]=[];
 constructor(private hud:Hud,parent:Node,x:number,y:number,private size:number){
  this.host=hud.node('CircularMiniMap',parent,x,y,size,size);hud.circularHitArea(this.host,size);const r=size/2;this.chartRadius=size*.425; // Slightly underlap the fixed r216.5/512 bezel aperture.
  const viewport=hud.node('ChartCircle',this.host,0,0,this.chartRadius*2,this.chartRadius*2);viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_ELLIPSE;
  const base=UiSkin.sprite(viewport,HUD_FEEDBACK_PREFIX+'solid',this.chartRadius*2,this.chartRadius*2,C.dark);base.node.name='ChartBackdrop';
  this.chartProjection=hud.node('CameraGroundProjection',viewport);this.chartBasis=hud.node('CameraAlignedChart',this.chartProjection);this.chartBasis.setScale(1,-1,1);
  this.terrain=hud.node('MinimapTerrain',this.chartBasis);this.terrain.addComponent(CompactGraphics);this.pins=hud.node('MinimapPins',viewport);
  this.roadInk=hud.node('SurveyRoadInk',this.terrain).addComponent(CompactGraphics);
  this.fog=hud.node('ExplorationFog',this.terrain).addComponent(Sprite);
  this.fog.sizeMode=Sprite.SizeMode.CUSTOM;this.fog.enabled=false;
  this.fog.node.once(Node.EventType.NODE_DESTROYED,()=>{
   this.fogFrame?.destroy();
   this.fogTexture?.destroy();
  });
  this.bossMarks=hud.node('BossRadarCrowns',viewport);
  this.heading=UiSkin.sprite(viewport,HUD_FEEDBACK_PREFIX+'heading',28,28).node;
  this.heading.name='PlayerHeading';
  void Promise.all(PIN_GLYPHS.map(async name=>[name,await UiSkin.frame(HUD_FEEDBACK_PREFIX+name,0,this.host)] as const))
   .then(entries=>{
    if(!this.host.isValid)return;
    this.pinFrames=new Map(entries);
    this.paintPins(this.pins,this.pinSprites,this.pinInk);
    this.paintPins(this.bossMarks,this.crownSprites,this.crownInk);
   }).catch(error=>{if(this.host.isValid)console.warn('[Minimap] Marker atlas unavailable',error);});
  // The wider shared-gold bezel contains its own carved vines around the clear chart aperture.
  const frame=UiSkin.asset(this.host,'unified-gold-ring-v16',size,size,false);frame.node.name='CompassGoldFrame';frame.node.addComponent(Sorting2D).sortingOrder=MINIMAP_RENDER_ORDER.frame;this.addDirections(r);
  this.host.on(Node.EventType.TOUCH_END,()=>{Chart.flush();hud.actions.click('map');});
 }
 private addDirections(r:number):void{
  const engraving=this.hud.node('CompassEngraving',this.host,0,0,this.size,this.size);
  for(const [i,title]of ['N','E','S','W'].entries()){
   const angle=i*Math.PI/2,cx=Math.sin(angle)*(r-10),cy=Math.cos(angle)*(r-10);
   const label=this.hud.text(engraving,title,cx,cy,18,14,i===0?new Color(255,220,141):UI_FRAME_GOLD.light,14);label.node.name='CompassDirection:'+title;label.fontFamily='Georgia';label.isBold=true;label.horizontalAlign=1;label.enableOutline=true;label.outlineWidth=1.6;label.outlineColor=C.dark;
   // Four fixed letters share one glyph texture when the dynamic image atlas is disabled.
   label.cacheMode=Label.CacheMode.CHAR;label.node.addComponent(Sorting2D).sortingOrder=MINIMAP_RENDER_ORDER.frame;
   this.directions.push({node:label.node,x:Math.sin(angle),z:Math.cos(angle)});
  }
 }
 private project(x:number,z:number):{x:number;y:number}{return{x:x*this.right.x+z*this.right.z,y:x*this.up.x+z*this.up.z};}
 private orient(camera:Camera,areaChanged:boolean,painting:boolean):void{
  const rotation=camera.node.worldRotation;
  if(!areaChanged&&Quat.strictEquals(rotation,this.cameraRotation))return;
  this.cameraRotation.set(rotation);
  const right=camera.node.right,up=camera.node.up,bearing=Math.atan2(right.z,right.x);
  // Exterior paintings already compensate for the camera's tilt. Apply the
  // same unit projection to the map, its pins and the player heading.
  const vertical=Math.hypot(up.x,up.z),tilt=painting?1:vertical;
  if(Math.abs(bearing-this.bearing)<.000001&&Math.abs(tilt-this.tilt)<.000001)return;
  const scale=painting?1/Math.max(.001,vertical):1;
  this.bearing=bearing;this.tilt=tilt;this.right={x:right.x,z:right.z};this.up={x:up.x*scale,z:up.z*scale};
  // The world camera looks down with world Y upright. Reflect chart +Z, then
  // rotate into its ground bearing and apply the same foreshortening as the view.
  this.chartBasis.setRotationFromEuler(0,0,bearing*180/Math.PI);this.chartProjection.setScale(1,tilt,1);
  for(const direction of this.directions){const p=this.project(direction.x,direction.z),length=Math.hypot(p.x,p.y);direction.node.setPosition(p.x/length*(this.size/2-10),p.y/length*(this.size/2-10));}
 }
 // All chart projection, exploration checks and contact scans share a 200 ms budget.
 private updateDue(){this.updateClock+=director.getDeltaTime();if(this.updateClock+1e-6<.2)return false;this.updateClock=0;return true;}
 update(game:GameSession,camera:Camera,guide:JourneyGuidance|null=null):void{
  if(!this.updateDue()&&this.area===game.state.area&&this.journey===game&&this.surveySource===this.hud.areaSurvey)return;
  this.guidance=guide;
  const area=AREAS[game.state.area];if(!area)return;
  const p=game.state.player,areaChanged=this.area!==area.id||this.journey!==game,oldBearing=this.bearing,oldTilt=this.tilt,oldScale=this.scale;this.journey=game;
  const surveyed=riverArea(area.id)||!!visitFor(area.id);
  const explored=Chart.track(game);
  this.orient(camera,areaChanged,surveyed&&area.kind!=='interior');
  const projectionChanged=oldBearing!==this.bearing||oldTilt!==this.tilt,tilt=Math.max(.1,this.tilt);
  // Rooms fit the aperture. Across larger districts the dial frames the
  // next junction. The map page still supplies the complete local survey.
  const spanX=Math.hypot(this.right.x,this.up.x/(tilt*tilt)),spanZ=Math.hypot(this.right.z,this.up.z/(tilt*tilt));
  const survey=this.hud.areaSurvey?.areaId===area.id?this.hud.areaSurvey:null;
  if(areaChanged||projectionChanged||survey!==this.surveySource){
   this.area=area.id;const mapWidth=area.width/spanX,mapHeight=area.depth/spanZ;
   this.worldRadius=Math.max(.1,Math.min(mapWidth/2,mapHeight/2,area.kind==='interior'?Infinity:26));
   this.scale=this.chartRadius/this.worldRadius;const g=this.terrain.getComponent(Graphics)!;g.clear();
   if(!survey?.frame)Chart.drawTerrain(g,area,this.scale,0,0);
   const width=area.width*this.scale,height=area.depth*this.scale;
   if(survey!==this.surveySource){
    this.surveySprite?.node.destroy();this.surveySource=survey;
    this.surveySprite=survey?.attach(this.terrain,width,height)??null;
    // River artwork has north at -Z, whereas the camera capture has north at +Z.
    if(surveyed)this.surveySprite?.node.setScale(1,-1,1);
   }else this.surveySprite?.node.getComponent(UITransform)!.setContentSize(width,height);
   this.roadInk.node.setSiblingIndex(this.terrain.children.length-1);
   this.fog.node.setSiblingIndex(this.terrain.children.length-1);
   Chart.drawMiniRoads(this.roadInk,area,this.scale);

  }
  // Clamp the view at real region boundaries, rather than showing empty space
  // beyond the floor. Pins and the player arrow share this exact chart centre.
  const halfX=this.worldRadius*spanX,halfZ=this.worldRadius*spanZ;
  this.center.x=Math.max(-area.width/2+halfX,Math.min(area.width/2-halfX,p.x));this.center.z=Math.max(-area.depth/2+halfZ,Math.min(area.depth/2-halfZ,p.z));
  position(this.terrain,-this.center.x*this.scale,-this.center.z*this.scale);
  if(!surveyed&&(areaChanged||this.scale!==oldScale)){
   const fog=Chart.miniMapFogLayout(area);
   position(this.fog.node,fog.x*this.scale,fog.z*this.scale);
   this.fog.node.getComponent(UITransform)!.setContentSize(fog.worldWidth*this.scale,fog.worldDepth*this.scale);
   const previous=this.fogTexture;
   if(!previous||fog.width!==previous.width||fog.height!==previous.height){
    const previousFrame=this.fogFrame;
    // Resetting a live texture leaves Cocos 3.8's UI descriptor bound to its old GPU texture.
    const texture=new Texture2D();
    texture.reset({width:fog.width,height:fog.height,format:Texture2D.PixelFormat.RGBA8888});
    texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
    texture.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE,Texture2D.WrapMode.CLAMP_TO_EDGE);
    const frame=new SpriteFrame();frame.texture=texture;frame.packable=false;
    this.fogTexture=texture;this.fogFrame=frame;this.fog.spriteFrame=frame;
    previousFrame?.destroy();previous?.destroy();
    this.fogPixels=new Uint8Array(fog.width*fog.height*4);
    this.fogState=undefined;
   }
  }
  if(surveyed)this.fog.enabled=false;
  const repaintFog=!surveyed&&(areaChanged||!this.fogState);
  if(repaintFog)this.fogState=Chart.paintMiniMapFog(this.fogPixels,area);
  if(explored||repaintFog){
   const hasFog=Chart.rasterizeMiniMapFog(this.fogPixels,area,game,this.fogState);
   if(hasFog&&(repaintFog||this.fogState?.changed))this.fogTexture?.uploadData(this.fogPixels);
   this.fog.enabled=hasFog;
  }
  const playerPoint=this.project(p.x-this.center.x,p.z-this.center.z),playerLength=Math.hypot(playerPoint.x,playerPoint.y)*this.scale,playerLimit=this.chartRadius-12;
  // At the extreme corner of a rectangular room, retain a visible player
  // indicator on the rim even when the covered circular view crops that corner.
  this.playerClamped=playerLength>playerLimit;const playerScale=this.playerClamped?playerLimit/playerLength:1;
  position(this.heading,playerPoint.x*this.scale*playerScale,playerPoint.y*this.scale*playerScale);
  this.drawPins(game);
  if(p.angle===this.lastHeading&&!projectionChanged)return;
  this.lastHeading=p.angle;
  const forward=this.project(Math.sin(p.angle),Math.cos(p.angle));
  this.heading.setRotationFromEuler(0,0,Math.atan2(-forward.x,forward.y)*180/Math.PI);
 }
 /** Cinematics freeze the chart projection, but a defeated contact must clear.
  * Avoid rebuilding terrain/fog while the cinematic camera is moving. */
 refreshContacts(game:GameSession){
  if(this.journey!==game||this.area!==game.state.area||!this.updateDue())return;
  const boss=nearestBoss(game),objective=objectiveTarget(game,this.guidance);
  if((boss?.id??'')!==(this.bossContact?.id??'')||(objective?.id??'')!==(this.objective?.id??'')||this.bossPins.some(pin=>!game.state.enemies.some(e=>e.id===pin.id&&e.hp>0)))this.drawPins(game);
 }
 private drawPins(game:GameSession):void{
  const area=AREAS[game.state.area],p=game.state.player,pins:PinInk[]=[],crowns:PinInk[]=[];
  this.exitPins.length=0;this.enemyPins.length=0;this.bossPins.length=0;this.bossContact=null;
  this.objective=objectiveTarget(game,this.guidance);
  const guided=(type:ObjectiveTarget['type'],id:string)=>this.objective?.type===type&&this.objective.id===id;
  const exits=playableExits(area).filter(exit=>!exit.doorway&&(guided('exit',exit.id)||Chart.exitRevealed(area.id,exit,game)))
   .map(exit=>({exit,selected:guided('exit',exit.id),distance:Math.hypot(exit.x-p.x,exit.z-p.z)}))
   .sort((u,v)=>Number(v.selected)-Number(u.selected)||u.distance-v.distance);
  let guidedExit:PinInk|undefined;
  for(const [index,{exit,selected,distance}]of exits.entries()){
   const q=this.project(exit.x-this.center.x,exit.z-this.center.z),dx=q.x*this.scale,dy=q.y*this.scale,length=Math.hypot(dx,dy);
   const limit=this.chartRadius-(selected?18:13),offscreen=length>limit;
   let x=dx,y=dy,arrow:PinInk['arrow'];
   if(offscreen){
    const angle=Math.atan2(dy,dx);
    // Only crowded secondary symbols step along the rim. The arrow keeps the exit's bearing.
    for(const offset of [0,.14,-.14,.28,-.28,.42,-.42]){
     x=Math.cos(angle+offset)*limit;y=Math.sin(angle+offset)*limit;
     if(!this.exitPins.some(q=>Math.hypot(q.x-x,q.y-y)<16))break;
    }
    arrow={x:Math.cos(angle),y:Math.sin(angle)};
   }
   const locked=!!game.exitRequirement(exit);
   this.exitPins.push({id:exit.id,to:exit.to,name:AREAS[exit.to]?.name??exit.label,distance,x,y,offscreen,locked});
   if(selected)guidedExit={kind:'guidedExit',x,y,primary:true,locked,blocked:this.objective?.blocked,arrow};
   else pins.push({kind:'exit',x,y,primary:index===0,locked,arrow});
  }
  const gates=riverArea(area.id)?riverPassages(area.id):undefined;
  for(const object of area.objects){
   if(gates?.some(g=>g.site===object.id)){
    const q=this.project(object.x-this.center.x,object.z-this.center.z),x=q.x*this.scale,y=q.y*this.scale;
    if(Math.hypot(x,y)<=this.chartRadius-12&&!guided('object',object.id))pins.push({kind:'exit',x,y});
    continue;
   }
   if(!game.interactionVisible(object)||!Chart.revealed(area.id,object,game)||['cache','inspect','locked_cache'].includes(object.action)&&!object.actor)continue;
   if(guided('object',object.id))continue;
   const kind=Chart.kind(object);if(kind==='place')continue;
   const q=this.project(object.x-this.center.x,object.z-this.center.z),x=q.x*this.scale,y=q.y*this.scale;
   if(Math.hypot(x,y)<=this.chartRadius-4)pins.push({kind:kind==='npc'?'npc':kind==='quest'?'quest':'site',x,y});
  }
  // Radar contacts remain visible behind cover and exploration fog.
  const focus=nearestBoss(game);
  for(const enemy of game.state.enemies){
   if(enemy.hp<=0||bossKind(enemy)||Math.hypot(enemy.x-p.x,enemy.z-p.z)>28)continue;
   const q=this.project(enemy.x-this.center.x,enemy.z-this.center.z),x=q.x*this.scale,y=q.y*this.scale,boss=!!enemy.bossId;
   if(Math.hypot(x,y)>this.chartRadius-(boss?6:4.5)-2)continue;
   this.enemyPins.push({id:enemy.id,x,y,boss});
   if(!guided('enemy',enemy.id))pins.push({kind:boss?'largeEnemy':'enemy',x,y});
  }
  // Boss crowns retain their separate layer. The selected contact stays on top.
  for(const enemy of game.state.enemies){
   if(enemy===focus)continue;
   const kind=bossKind(enemy);
   if(kind)this.addCrown(enemy,kind,Math.hypot(enemy.x-p.x,enemy.z-p.z),p.hp,crowns);
  }
  if(focus){
   const kind=bossKind(focus)!,distance=Math.hypot(focus.x-p.x,focus.z-p.z);
   this.addCrown(focus,kind,distance,p.hp,crowns);
   this.bossContact={id:focus.id,name:bossName(focus),kind,distance};
  }
  const task=this.objectiveInk(guidedExit);if(task)pins.push(task);
  if(!sameInk(this.pinInk,pins)){this.paintPins(this.pins,this.pinSprites,pins);this.pinInk=pins;}
  if(!sameInk(this.crownInk,crowns)){this.paintPins(this.bossMarks,this.crownSprites,crowns);this.crownInk=crowns;}
  this.bossMarks.active=crowns.length>0;
 }
 private objectiveInk(guidedExit?:PinInk):PinInk|undefined {
  const target=this.objective;if(!target){this.guidancePin=null;return;}
  // A tracked exit and its navigation hint describe the same passage.
  if(guidedExit){
   const {x,y,arrow}=guidedExit;this.guidancePin={x,y,offscreen:!!arrow};return guidedExit;
  }
  const boss=this.bossPins.find(pin=>pin.id===target.id);
  if(boss){
   this.guidancePin={x:boss.x,y:boss.y,offscreen:boss.offscreen};
   return {kind:'bossObjective',x:boss.x,y:boss.y,blocked:target.blocked};
  }
  const q=this.project(target.point.x-this.center.x,target.point.z-this.center.z),dx=q.x*this.scale,dy=q.y*this.scale,length=Math.hypot(dx,dy),limit=this.chartRadius-22;
  const offscreen=length>limit,factor=offscreen?limit/length:1,x=dx*factor,y=dy*factor;
  this.guidancePin={x,y,offscreen};
  return {kind:'objective',x,y,blocked:target.blocked,arrow:offscreen&&length>0?{x:dx/length,y:dy/length}:undefined};
 }
 private addCrown(enemy:EnemyState,kind:NonNullable<ReturnType<typeof bossKind>>,distance:number,playerHp:number,crowns:PinInk[]){
  if(enemy.hp<=0||playerHp<=0||distance>BOSS_NOTICE_RANGE)return;
  const q=this.project(enemy.x-this.center.x,enemy.z-this.center.z),dx=q.x*this.scale,dy=q.y*this.scale,length=Math.hypot(dx,dy),limit=this.chartRadius-21;
  const offscreen=length>limit,factor=offscreen?limit/length:1,x=dx*factor,y=dy*factor;
  this.bossPins.push({id:enemy.id,name:bossName(enemy),kind,distance,x,y,offscreen});
  this.enemyPins.push({id:enemy.id,x,y,boss:true});
  crowns.push({kind:kind==='elite'?'elite':'boss',x,y,arrow:offscreen&&length>0?{x:dx/length,y:dy/length}:undefined});
 }
 private paintPins(parent:Node,pool:Sprite[],marks:readonly PinInk[]){
  const frames=this.pinFrames;if(!frames)return;
  let used=0;
  const draw=(key:string,x:number,y:number,color=Color.WHITE,angle=0,scale=1)=>{
   const frame=frames.get(key)!;
   let sprite=pool[used++];
   if(!sprite){
    sprite=this.hud.node('MapGlyph',parent).addComponent(Sprite);
    sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;pool.push(sprite);
   }
   if(sprite.spriteFrame!==frame){
    sprite.spriteFrame=frame;
    const {width,height}=frame.rect;
    sprite.node.getComponent(UITransform)!.setContentSize(width/2,height/2);
   }
   position(sprite.node,x,y);if(sprite.node.angle!==angle)sprite.node.angle=angle;
   if(sprite.node.scale.x!==scale)sprite.node.setScale(scale,scale,1);
   sprite.color=color;sprite.node.active=true;
  };
  for(const {kind,x,y,primary,locked,blocked,arrow} of marks){
   let key:string=kind,arrowDistance=0,arrowColor=Color.WHITE;
   switch(kind){
   case 'exit':case 'guidedExit':
    key=(primary?'exit-near':'exit')+(locked?'-locked':'');arrowDistance=8.5;arrowColor=locked?C.purple:C.route;
    if(kind==='guidedExit')arrowColor=F.color(blocked?'state.blocked':'map.task');
    break;
   case 'largeEnemy':key='large-enemy';break;
   case 'elite':case 'boss':
    arrowDistance=16;arrowColor=F.color(kind==='elite'?'identity.elite':'identity.boss');
    break;
   case 'objective':case 'bossObjective':
    key=(blocked?'objective-blocked':'objective')+(kind==='bossObjective'?'-corners':'');
    arrowDistance=17;arrowColor=F.color(blocked?'state.blocked':'map.task');
    break;
   }
   draw(key,x,y);
   if(kind==='guidedExit')draw(blocked?'objective-blocked-corners':'objective-corners',x,y,Color.WHITE,0,.62);
   if(arrow&&arrowDistance){
    const cx=x+arrow.x*arrowDistance,cy=y+arrow.y*arrowDistance,angle=Math.atan2(arrow.y,arrow.x)*180/Math.PI;
    const exit=kind==='exit'||kind==='guidedExit';
    draw(exit?'exit-arrow':'arrow',cx,cy,arrowColor,angle);
    if(exit)draw('exit-arrow-outline',cx,cy,EXIT_ARROW_OUTLINE,angle);
   }
  }
  for(let i=used;i<pool.length;i++)pool[i].node.active=false;
 }
 inspect(){return{area:this.area,guidance:this.guidance?{instruction:this.guidance.instruction,detail:this.guidance.detail,target:this.guidance.destination.area,point:this.guidance.point,pin:this.guidancePin}:null,revealedExits:this.exitPins.map(pin=>({...pin})),nearestExit:this.exitPins[0]?{...this.exitPins[0]}:null,objective:this.objective?{id:this.objective.id,type:this.objective.type,kind:this.objective.kind,name:this.objective.name,distance:this.objective.distance,blocked:this.objective.blocked,point:{x:this.objective.point.x,z:this.objective.point.z},combinedWithBoss:this.bossContact?.id===this.objective.id}:null,nearbyBoss:this.bossContact,bosses:this.bossPins.map(pin=>({...pin})),chartRadius:this.chartRadius,worldRadius:this.worldRadius,pixelsPerMetre:this.scale,center:{...this.center},playerClamped:this.playerClamped,enemies:this.enemyPins.map(pin=>({...pin}))};}
 destroy():void{Chart.flush();this.host.destroy();}
}
