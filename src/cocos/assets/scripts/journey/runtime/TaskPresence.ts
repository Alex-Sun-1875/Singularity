import {viewportMetrics} from '../../platform/ViewportMetrics';
import {Camera,Graphics,Label,Mat4,Node,Rect,Vec2,Vec3,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {WHITE_STAG} from '../../data/world/InteractionArt';
import type {JourneyGuidance} from '../common/JourneyGuide';
import {objectiveTarget,type ObjectiveTarget} from '../common/ObjectiveTarget';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {fitRpgLine} from '../../shared/ui/RpgFont';
import {journeyText as text} from '../locales';
import {currentLocale,type GameLocale} from '../../shared/i18n/Localization';

type TaskSight={px:number;pz:number;x:number;z:number;revision:number;ground:number;clear:boolean};
type TaskPlacement={sight:TaskSight;exit:boolean;width:number;height:number;surface:number;layout:number};
type TaskCaption={target:ObjectiveTarget;distance:number;summary:string|undefined;locale:GameLocale};

/** One passive, camera-anchored objective. The existing scene button owns input. */
export class TaskPresence {
 private root:Node|null=null;private title:Label|null=null;private detail:Label|null=null;private mark:Graphics|null=null;
 private width=0;private height=0;private target='';private visible=false;private skin='';private compact=false;
 private anchor=new Vec3();private projected=new Vec3();private sample=new Vec2();
 private sight?:TaskSight;private placement?:TaskPlacement;private caption?:TaskCaption;
 private readonly projection=new Mat4();private readonly cameraRect=new Rect();
 constructor(private hud:Hud,private camera:Camera,private world:SceneBuilder){}
 private build(){
  this.root?.destroy();this.width=this.hud.width;this.height=this.hud.height;this.skin='';this.placement=undefined;this.caption=undefined;
  this.root=this.hud.node('TaskPresence',this.hud.root,0,0,300,62);
  this.mark=this.hud.node('TaskPresenceFlag',this.root,-137,12,22,26).addComponent(CompactGraphics);
  this.title=this.hud.text(this.root,'',12,12,274,sys.isMobile?24:20,F.color('map.task'),30);this.title.node.name='TaskPresenceName';this.title.horizontalAlign=Label.HorizontalAlign.CENTER;
  this.detail=this.hud.text(this.root,'',0,-16,284,sys.isMobile?21:16,F.color('text.normal'),26);this.detail.node.name='TaskPresenceDistance';this.detail.horizontalAlign=Label.HorizontalAlign.CENTER;
  for(const label of [this.title,this.detail]){label.enableWrapText=false;label.enableOutline=true;label.outlineWidth=2;label.outlineColor=F.color('text.outline');}
 }
 private hide(){this.visible=false;if(this.root?.active)this.root.active=false;}
 update(game:GameSession,guide:JourneyGuidance|null,hidden=false,interactionId?:string){
  const target=objectiveTarget(game,guide);this.target=target?.id??'';
  // Enemy names and HP belong to EnemyCombatFeedback, not a second quest caption.
  if(hidden||!target||target.type==='enemy'||target.id===interactionId||target.type==='exit'&&this.world.area.id.startsWith('room-')){this.placement=undefined;this.hide();return;}
  if(!this.root?.isValid||this.width!==this.hud.width||this.height!==this.hud.height)this.build();
  const p=game.state.player,{x,z}=target.point,revision=this.world.groundProjectionVersion;
  const priorSight=this.sight;
  if(!priorSight||priorSight.px!==p.x||priorSight.pz!==p.z||priorSight.x!==x||priorSight.z!==z||priorSight.revision!==revision){
   const from=this.world.height(p),ground=this.world.height(target.point);
   this.sight={px:p.x,pz:p.z,x,z,revision,ground,clear:Math.abs(from-ground)<=6&&this.world.visible(p,target.point,from,ground)};
  }
  const sight=this.sight!;
  if(!sight.clear){this.hide();return;}
  const pixels=viewportMetrics.windowSize,view=this.camera.camera,rect=this.camera.rect;
  const exit=target.type==='exit',layout=this.hud.worldOverlayLayoutVersion(),previous=this.placement;
  if(!previous||previous.sight!==sight||previous.exit!==exit||previous.width!==pixels.width||previous.height!==pixels.height||
   previous.surface!==view.surfaceTransform||previous.layout!==layout||!this.cameraRect.equals(rect)||!Mat4.strictEquals(this.projection,view.matViewProj)){
   this.placement={sight,exit,width:pixels.width,height:pixels.height,surface:view.surfaceTransform,layout};
   this.projection.set(view.matViewProj);this.cameraRect.set(rect);
   this.place(sight,exit,pixels.width,pixels.height);
  }
  if(this.visible)this.updateCaption(target);
 }
 private place(sight:TaskSight,exit:boolean,pixelWidth:number,pixelHeight:number){
  const lift=this.target===WHITE_STAG.site?WHITE_STAG.markerHeight:exit?3.1:2;
  this.anchor.set(sight.x,sight.ground,sight.z);this.anchor.add(Vec3.multiplyScalar(this.projected,this.camera.node.up,lift));
  this.camera.worldToScreen(this.anchor,this.projected);if(this.projected.z<0||this.projected.z>1){this.hide();return;}
  const x=this.projected.x/Math.max(1,pixelWidth)*this.width-this.width/2,y=this.projected.y/Math.max(1,pixelHeight)*this.height-this.height/2,halfW=150,halfH=31;
  const fits=(w:number,h:number)=>{
   if(Math.abs(x)+w>this.width/2-16||Math.abs(y)+h>this.height/2-16)return false;
   for(const [dx,dy]of [[0,0],[-w,-h],[w,-h],[-w,h],[w,h]]){this.sample.set((x+dx+this.width/2)/this.width*pixelWidth,(y+dy+this.height/2)/this.height*pixelHeight);if(this.hud.isOverUI(this.sample))return false;}return true;
  };
  this.compact=!fits(halfW,halfH);if(this.compact&&!fits(15,16)){this.hide();return;}
  this.title!.node.active=!this.compact;this.detail!.node.active=!this.compact;this.mark!.node.setPosition(this.compact?0:-137,this.compact?0:12);
  this.root!.setPosition(x,y);this.root!.active=true;this.visible=true;
 }
 private updateCaption(target:ObjectiveTarget){
  const distance=Math.ceil(target.distance),summary=target.blockage?.summary,locale=currentLocale(),prior=this.caption;
  if(prior?.distance===distance&&prior.summary===summary&&prior.locale===locale&&prior.target.name===target.name&&
   prior.target.type===target.type&&prior.target.kind===target.kind&&prior.target.action===target.action&&
   prior.target.level===target.level&&prior.target.blocked===target.blocked)return;
  this.caption={target,distance,summary,locale};
  const role=target.blocked?'state.blocked':'map.task';
  if(this.skin!==role){this.skin=role;const g=this.mark!;g.clear();F.ink(g,role,'fill');F.ink(g,'text.outline','stroke');g.lineWidth=2;
   g.moveTo(-8,-10);g.lineTo(-8,10);g.lineTo(9,10);g.lineTo(4,3);g.lineTo(-8,3);g.close();g.fill();g.stroke();F.tint(this.title!,role);
  }
  const prefix=target.kind==='hunt'?text('marker.hunt'):target.type==='exit'?text('marker.travel'):text('marker.task'),title=fitRpgLine(`${prefix} · ${target.name}`,274,this.title!.fontSize),detail=`${target.blocked?summary??text('detail.blocked'):target.action}${target.level?` · Lv${target.level}`:''} · ${text('detail.distance',{distance})}`;
  if(this.title!.string!==title)this.title!.string=title;if(this.detail!.string!==detail)this.detail!.string=detail;
 }
 get visibleTargetId(){return this.visible?this.target:undefined;}
 get captionTargetId(){return this.visible&&!this.compact?this.target:undefined;}
 inspect(){return {id:this.target,visible:this.visible,compact:this.compact,name:this.title?.string??'',detail:this.detail?.string??'',x:this.root?.position.x??0,y:this.root?.position.y??0};}
 destroy(){this.root?.destroy();this.root=null;this.visible=false;}
}
