import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {Camera,Color,Graphics,Label,Node,Quat,Sorting2D,Sprite,UITransform,director} from 'cc';
import type {LocalMapCapture} from './LocalMapCapture';
import type {Hud} from '../../app/Hud';
import type {GameSession,EnemyState} from '../../core/GameSession';
import {bossKind,bossName,nearestBoss,BOSS_NOTICE_RANGE} from '../../combat/common/BossAwareness';
import type {JourneyGuidance} from '../../journey/common/JourneyGuide';
import {objectiveTarget,type ObjectiveTarget} from '../../journey/common/ObjectiveTarget';
import {AREAS} from '../../world/data/WorldData';
import {playableExits} from '../../journey/data/ChapterJourney';
import {LocalCartography as Chart} from './LocalCartography';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {UiSkin} from '../../shared/ui/UiSkin';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import type {FeedbackRole} from '../../shared/ui/FeedbackPalette';
import {UI_FRAME_GOLD} from '../../shared/ui/UiChrome';

// These layers follow the chart mask and precede ordinary HUD and popup ink.
export const MINIMAP_RENDER_ORDER={frame:-40,toolBezel:-30} as const;

const position=(node:Node,x:number,y:number)=>{const p=node.position;if(p.x!==x||p.y!==y)node.setPosition(x,y);};

type PinKind='exit'|'site'|'npc'|'quest'|'enemy'|'largeEnemy'|'boss'|'elite'|'objective'|'bossObjective';
type PinInk={kind:PinKind;x:number;y:number;primary?:boolean;locked?:boolean;blocked?:boolean;arrow?:{x:number;y:number}};

/** Graphics keeps the last mesh until the visible shapes or their order change. */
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
 private host:Node;private terrain:Node;private fog:Node;private pins:Graphics;private bossMarks:Graphics;private heading:Graphics;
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
  const base=hud.node('ChartBackdrop',viewport,0,0,this.chartRadius*2,this.chartRadius*2).addComponent(CompactGraphics);base.fillColor=C.dark;base.circle(0,0,this.chartRadius);base.fill();
  this.chartProjection=hud.node('CameraGroundProjection',viewport);this.chartBasis=hud.node('CameraAlignedChart',this.chartProjection);this.chartBasis.setScale(1,-1,1);
  this.terrain=hud.node('MinimapTerrain',this.chartBasis);this.terrain.addComponent(CompactGraphics);this.fog=hud.node('ExplorationFog',this.chartBasis);this.fog.addComponent(CompactGraphics);this.pins=hud.node('MinimapPins',viewport).addComponent(CompactGraphics);
  this.roadInk=hud.node('SurveyRoadInk',this.terrain).addComponent(CompactGraphics);
  this.heading=hud.node('PlayerHeading',viewport).addComponent(CompactGraphics);
  this.bossMarks=hud.node('BossRadarCrowns',viewport).addComponent(CompactGraphics);
  this.heading.node.setSiblingIndex(viewport.children.length-1); // Keep the player indicator above map contacts.
  // The wider shared-gold bezel contains its own carved vines around the clear chart aperture.
  const frame=UiSkin.asset(this.host,'unified-gold-ring-v16',size,size,false);frame.node.name='CompassGoldFrame';frame.node.addComponent(Sorting2D).sortingOrder=MINIMAP_RENDER_ORDER.frame;this.addDirections(r);
  this.host.on(Node.EventType.TOUCH_END,()=>{Chart.flush();hud.actions.click('map');});
 }
 private addDirections(r:number):void{
  const engraving=this.hud.node('CompassEngraving',this.host,0,0,this.size,this.size);
  for(const [i,title]of ['N','E','S','W'].entries()){
   const angle=i*Math.PI/2,cx=Math.sin(angle)*(r-10),cy=Math.cos(angle)*(r-10);
   const label=this.hud.text(engraving,title,cx,cy,18,14,i===0?new Color(255,220,141):UI_FRAME_GOLD.light,14);label.node.name='CompassDirection:'+title;label.fontFamily='Georgia';label.isBold=true;label.horizontalAlign=1;label.enableOutline=true;label.outlineWidth=1.6;label.outlineColor=C.dark;
   // Fixed glyphs can share the native dynamic atlas; SHRINK and styling stay intact.
   label.cacheMode=Label.CacheMode.BITMAP;label.node.addComponent(Sorting2D).sortingOrder=MINIMAP_RENDER_ORDER.frame;
   this.directions.push({node:label.node,x:Math.sin(angle),z:Math.cos(angle)});
  }
 }
 private project(x:number,z:number):{x:number;y:number}{return{x:x*this.right.x+z*this.right.z,y:x*this.up.x+z*this.up.z};}
 private orient(camera:Camera):void{
  const rotation=camera.node.worldRotation;if(Quat.strictEquals(rotation,this.cameraRotation))return;this.cameraRotation.set(rotation);
  const right=camera.node.right,up=camera.node.up,bearing=Math.atan2(right.z,right.x),tilt=Math.hypot(up.x,up.z);
  if(Math.abs(bearing-this.bearing)<.000001&&Math.abs(tilt-this.tilt)<.000001)return;
  this.bearing=bearing;this.tilt=tilt;this.right={x:right.x,z:right.z};this.up={x:up.x,z:up.z};
  // The world camera looks down with world Y upright. Reflect chart +Z, then
  // rotate into its ground bearing and apply the same foreshortening as the view.
  this.chartBasis.setRotationFromEuler(0,0,bearing*180/Math.PI);this.chartProjection.setScale(1,tilt,1);
  for(const direction of this.directions){const p=this.project(direction.x,direction.z),length=Math.hypot(p.x,p.y);direction.node.setPosition(p.x/length*(this.size/2-10),p.y/length*(this.size/2-10));}
 }
 // All chart projection, exploration checks and contact scans share a 200 ms budget.
 private updateDue(){this.updateClock+=director.getDeltaTime();if(this.updateClock+1e-6<.2)return false;this.updateClock=0;return true;}
 update(game:GameSession,camera:Camera,guide:JourneyGuidance|null=null):void{
  if(!this.updateDue()&&this.area===game.state.area&&this.journey===game)return;
  this.guidance=guide;
  const area=AREAS[game.state.area];if(!area)return;
  const p=game.state.player,changed=Chart.track(game),areaChanged=this.area!==area.id||this.journey!==game,oldBearing=this.bearing,oldTilt=this.tilt;this.journey=game;
  this.orient(camera);
  const projectionChanged=oldBearing!==this.bearing||oldTilt!==this.tilt,tilt=Math.max(.1,this.tilt);
  // Rooms fit the aperture. Across larger districts the dial frames the
  // next junction. The map page still supplies the complete local survey.
  const spanX=Math.hypot(this.right.x,this.up.x/(tilt*tilt)),spanZ=Math.hypot(this.right.z,this.up.z/(tilt*tilt));
  const survey=(area.id==='S01'?this.hud.streetSurvey:null)??(this.hud.areaSurvey?.areaId===area.id?this.hud.areaSurvey:null);
  if(areaChanged||projectionChanged||survey!==this.surveySource){
   this.area=area.id;const mapWidth=area.width/spanX,mapHeight=area.depth/spanZ;
   this.worldRadius=Math.max(.1,Math.min(mapWidth/2,mapHeight/2,area.kind==='interior'?Infinity:26));
   this.scale=this.chartRadius/this.worldRadius;const g=this.terrain.getComponent(Graphics)!;g.clear();
   if(!survey?.frame)Chart.drawTerrain(g,area,this.scale,0,0);
   const width=area.width*this.scale,height=area.depth*this.scale;
   if(survey!==this.surveySource){
    this.surveySprite?.node.destroy();this.surveySource=survey;
    this.surveySprite=survey?.attach(this.terrain,width,height)??null;
   }else this.surveySprite?.node.getComponent(UITransform)!.setContentSize(width,height);
   this.roadInk.node.setSiblingIndex(this.terrain.children.length-1);
   Chart.drawMiniRoads(this.roadInk,area,this.scale);

  }
  // Clamp the view at real region boundaries, rather than showing empty space
  // beyond the floor. Pins and the player arrow share this exact chart centre.
  const halfX=this.worldRadius*spanX,halfZ=this.worldRadius*spanZ;
  this.center.x=Math.max(-area.width/2+halfX,Math.min(area.width/2-halfX,p.x));this.center.z=Math.max(-area.depth/2+halfZ,Math.min(area.depth/2-halfZ,p.z));
  position(this.terrain,-this.center.x*this.scale,-this.center.z*this.scale);position(this.fog,-this.center.x*this.scale,-this.center.z*this.scale);
  const playerPoint=this.project(p.x-this.center.x,p.z-this.center.z),playerLength=Math.hypot(playerPoint.x,playerPoint.y)*this.scale,playerLimit=this.chartRadius-12;
  // At the extreme corner of a rectangular room, retain a visible player
  // indicator on the rim even when the covered circular view crops that corner.
  this.playerClamped=playerLength>playerLimit;const playerScale=this.playerClamped?playerLimit/playerLength:1;
  position(this.heading.node,playerPoint.x*this.scale*playerScale,playerPoint.y*this.scale*playerScale);
  // Exploration is static between newly revealed cells. Keep its existing GPU
  // geometry instead of tessellating the entire region on a repeating timer.
  // Show the whole regional basemap beneath a light unexplored shade. The full
  // map retains opaque fog and pins still use the original discovery records.
  if(changed||areaChanged||projectionChanged){const fog=this.fog.getComponent(Graphics)!;fog.clear();Chart.drawFog(fog,area,this.scale,0,0,game,Chart.regionalFog,Chart.surveyedRoofs(area,game));}
  this.drawPins(game);
  if(!areaChanged&&p.angle===this.lastHeading&&oldBearing===this.bearing&&oldTilt===this.tilt)return;this.lastHeading=p.angle;
  const g=this.heading;g.clear();
  g.strokeColor=new Color(34,38,39,214);g.lineWidth=2.5;g.circle(0,0,10);g.stroke();
  g.strokeColor=new Color(236,223,191,200);g.lineWidth=1;g.circle(0,0,10);g.stroke();
  const forward=this.project(Math.sin(p.angle),Math.cos(p.angle)),angle=Math.atan2(forward.x,forward.y);
  const points=[[0,10],[-5.4,-6.4],[0,-3.7],[5.4,-6.4]].map(([x,y])=>({x:x*Math.cos(angle)+y*Math.sin(angle),y:-x*Math.sin(angle)+y*Math.cos(angle)}));
  g.fillColor=F.color('map.player');g.strokeColor=C.dark;g.lineWidth=2.5;
  g.moveTo(points[0].x,points[0].y);for(const q of points.slice(1))g.lineTo(q.x,q.y);g.close();g.fill();g.stroke();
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
  const guided=(exit:{id:string})=>this.objective?.type==='exit'&&exit.id===this.objective.id;
  const exits=playableExits(area).filter(exit=>!exit.doorway&&(guided(exit)||Chart.exitRevealed(area.id,exit,game))).map(exit=>({exit,distance:Math.hypot(exit.x-p.x,exit.z-p.z)})).sort((u,v)=>Number(guided(v.exit))-Number(guided(u.exit))||u.distance-v.distance);
  for(const [index,{exit,distance}]of exits.entries()){
   const q=this.project(exit.x-this.center.x,exit.z-this.center.z),dx=q.x*this.scale,dy=q.y*this.scale,length=Math.hypot(dx,dy),limit=this.chartRadius-13,offscreen=length>limit;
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
   pins.push({kind:'exit',x,y,primary:index===0,locked,arrow});
  }
  for(const object of area.objects){
   if(!game.interactionVisible(object)||!Chart.revealed(area.id,object,game)||['cache','inspect','locked_cache'].includes(object.action)&&!object.actor)continue;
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
   this.enemyPins.push({id:enemy.id,x,y,boss});pins.push({kind:boss?'largeEnemy':'enemy',x,y});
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
  const task=this.objectiveInk();if(task)pins.push(task);
  if(!sameInk(this.pinInk,pins)){this.paintPins(this.pins,pins);this.pinInk=pins;}
  if(!sameInk(this.crownInk,crowns)){this.paintPins(this.bossMarks,crowns);this.crownInk=crowns;}
  this.bossMarks.node.active=crowns.length>0;
 }
 private objectiveInk():PinInk|undefined {
  const target=this.objective;if(!target){this.guidancePin=null;return;}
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
 private paintPins(g:Graphics,marks:readonly PinInk[]){
  g.clear();
  for(const {kind,x,y,primary,locked,blocked,arrow} of marks){
   if(kind==='exit'){
    this.exitRune(g,x,y,!!primary,!!locked);
    if(arrow){
     g.fillColor=locked?C.purple:C.route;g.strokeColor=new Color(16,11,26);g.lineWidth=1.5;
     this.edgeArrow(g,x,y,arrow,8.5);g.stroke();
    }
   }else if(kind==='enemy'||kind==='largeEnemy'){
    const radius=kind==='largeEnemy'?6:4.5;g.fillColor=C.red;g.strokeColor=C.dark;g.lineWidth=1.8;
    g.moveTo(x,y+radius);g.lineTo(x+radius,y);g.lineTo(x,y-radius);g.lineTo(x-radius,y);g.close();g.fill();g.stroke();
    if(kind==='largeEnemy'){g.strokeColor=C.red;g.lineWidth=1.5;g.circle(x,y,radius+2.5);g.stroke();}
   }else if(kind==='boss'||kind==='elite'){
    const role=kind==='elite'?'identity.elite':'identity.boss';
    F.ink(g,'text.outline','fill',235);g.circle(x,y,14);g.fill();F.ink(g,role,'stroke');g.lineWidth=2;g.circle(x,y,13);g.stroke();
    F.ink(g,role,'fill');F.ink(g,'text.outline','stroke');g.lineWidth=1.8;
    g.moveTo(x-10,y+5);g.lineTo(x-5,y);g.lineTo(x,y+9);g.lineTo(x+5,y);g.lineTo(x+10,y+5);g.lineTo(x+7,y-6);g.lineTo(x-7,y-6);g.close();g.fill();g.stroke();
    F.ink(g,'identity.enemy','fill');g.circle(x,y-2,2);g.fill();
    if(arrow){F.ink(g,role,'fill');this.edgeArrow(g,x,y,arrow,16,3);}
   }else if(kind==='objective'||kind==='bossObjective'){
    const role=blocked?'state.blocked':'map.task';
    if(kind==='bossObjective'){
     F.ink(g,role,'stroke');g.lineWidth=2.5;for(const sx of [-1,1])for(const sy of [-1,1]){g.moveTo(x+sx*12,y+sy*18);g.lineTo(x+sx*18,y+sy*18);g.lineTo(x+sx*18,y+sy*12);}g.stroke();
    }else{
     F.ink(g,'text.outline','fill',235);g.circle(x,y,14);g.fill();F.ink(g,role,'stroke');g.lineWidth=2.5;g.circle(x,y,13);g.stroke();F.ink(g,role,'fill');
     g.moveTo(x-6,y-9);g.lineTo(x-6,y+9);g.lineTo(x+8,y+9);g.lineTo(x+3,y+2);g.lineTo(x-6,y+2);g.close();g.fill();g.stroke();
     if(arrow)this.edgeArrow(g,x,y,arrow,17,3);
    }
   }else{
    g.fillColor=kind==='npc'?C.green:C.gold;g.strokeColor=C.dark;g.lineWidth=1;
    if(kind==='quest'){g.moveTo(x,y+4);g.lineTo(x+4,y);g.lineTo(x,y-4);g.lineTo(x-4,y);g.close();}else g.circle(x,y,2.7);
    g.fill();g.stroke();
   }
  }
 }
 private edgeArrow(g:Graphics,x:number,y:number,direction:{x:number;y:number},distance:number,tip=4){
  const {x:ux,y:uy}=direction,cx=x+ux*distance,cy=y+uy*distance;
  g.moveTo(cx+ux*tip,cy+uy*tip);g.lineTo(cx-ux*2-uy*3,cy-uy*2+ux*3);g.lineTo(cx-ux*2+uy*3,cy-uy*2-ux*3);g.close();g.fill();
 }
 private exitRune(g:Graphics,x:number,y:number,primary:boolean,locked:boolean):void{
  const radius=primary?6.5:5.2,ink=new Color(16,11,26),cyan=locked?new Color(131,205,230,145):C.route,purple=locked?new Color(196,165,237,160):C.purple;
  g.strokeColor=ink;g.lineWidth=4;g.circle(x,y,radius);g.stroke();g.strokeColor=purple;g.lineWidth=1.6;g.circle(x,y,radius);g.stroke();
  g.strokeColor=cyan;g.fillColor=ink;g.lineWidth=1.5;g.moveTo(x,y+radius*.54);g.lineTo(x+radius*.46,y);g.lineTo(x,y-radius*.54);g.lineTo(x-radius*.46,y);g.close();g.fill();g.stroke();
  for(let i=0;i<4;i++){const angle=i*Math.PI/2;g.moveTo(x+Math.cos(angle)*(radius-1.1),y+Math.sin(angle)*(radius-1.1));g.lineTo(x+Math.cos(angle)*(radius+1.6),y+Math.sin(angle)*(radius+1.6));}g.stroke();
 }
 inspect(){return{area:this.area,guidance:this.guidance?{instruction:this.guidance.instruction,detail:this.guidance.detail,target:this.guidance.destination.area,point:this.guidance.point,pin:this.guidancePin}:null,revealedExits:this.exitPins.map(pin=>({...pin})),nearestExit:this.exitPins[0]?{...this.exitPins[0]}:null,objective:this.objective?{id:this.objective.id,type:this.objective.type,kind:this.objective.kind,name:this.objective.name,distance:this.objective.distance,blocked:this.objective.blocked,point:{x:this.objective.point.x,z:this.objective.point.z},combinedWithBoss:this.bossContact?.id===this.objective.id}:null,nearbyBoss:this.bossContact,bosses:this.bossPins.map(pin=>({...pin})),chartRadius:this.chartRadius,worldRadius:this.worldRadius,pixelsPerMetre:this.scale,center:{...this.center},playerClamped:this.playerClamped,enemies:this.enemyPins.map(pin=>({...pin}))};}
 destroy():void{Chart.flush();this.host.destroy();}
}
