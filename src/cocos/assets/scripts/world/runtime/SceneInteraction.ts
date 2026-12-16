import {viewportMetrics} from '../../platform/ViewportMetrics';
import {Button,Camera,EventTouch,Label,Mat4,Node,UITransform,Vec2,Vec3,sys} from 'cc';
import type {Point,InteractionDef} from '../../core/Contracts';
import type {Hud} from '../../app/Hud';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {journeyText} from '../../journey/locales';
import {currentLocale,type GameLocale} from '../../shared/i18n/Localization';

export interface SceneInteractionTarget {id:string;name:string;verb:string;point:Point;height:number;blocked?:string;quality?:string;anchorHeight?:number;wallMounted?:boolean;avoid?:{point:Point;height:number};objective?:boolean}
const samePoint=(a:Point|undefined,b:Point|undefined)=>a?.x===b?.x&&a?.z===b?.z;
function sameTarget(a:SceneInteractionTarget,b:SceneInteractionTarget):boolean {
 return a.id===b.id&&a.name===b.name&&a.verb===b.verb&&a.height===b.height&&a.blocked===b.blocked&&a.quality===b.quality&&
  a.anchorHeight===b.anchorHeight&&a.wallMounted===b.wallMounted&&a.objective===b.objective&&samePoint(a.point,b.point)&&
  a.avoid?.height===b.avoid?.height&&samePoint(a.avoid?.point,b.avoid?.point);
}

/** One text action attached to the nearby scene target, never a permanent HUD slot. */
export class SceneInteraction {
 private root:Node|null=null;private button:Node|null=null;private label:Label|null=null;
 private target:SceneInteractionTarget|null=null;private pressedId:string|null=null;
 private width=0;private height=0;private faceWidth=0;private faceHeight=0;
 private placement?:{target:SceneInteractionTarget;inputVersion:number;width:number;height:number;transform:number;locale:GameLocale;visible:boolean};
 private readonly placementProjection=new Mat4();
 private approached=new Set<string>();private approachScan=0;
 constructor(private hud:Hud,private camera:Camera,private perform:(id:string)=>void){}
 rememberApproach(objects:InteractionDef[],player:Point){
  for(const o of objects)if(Math.hypot(o.x-player.x,o.z-player.z)<=Math.min(1.35,o.radius??1.35)+.35)this.approached.add(o.id);
 }
 approach(objects:InteractionDef[],player:Point,dt:number,available:(o:InteractionDef)=>boolean,preferredId?:string){
  this.approachScan-=dt;if(this.approachScan>0)return;this.approachScan=.1;
  let nearest:InteractionDef|undefined,best=Infinity;
  for(const o of objects){
   const d=Math.hypot(o.x-player.x,o.z-player.z),radius=Math.min(1.35,o.radius??1.35);
   // A wider exit radius prevents close/reopen loops and boundary jitter.
   if(d>radius+.75){this.approached.delete(o.id);continue;}
   if(d>radius||this.approached.has(o.id)||!available(o))continue;
   if(o.id===preferredId){nearest=o;break;}
   if(d<best){nearest=o;best=d;}
  }
  if(nearest)this.rememberApproach(objects,player);
  return nearest;
 }
 private build(width:number,height:number){
  this.placement=undefined;
  this.root?.destroy();this.width=this.hud.width;this.height=this.hud.height;
  this.faceHeight=height;this.faceWidth=width;
  this.root=this.hud.node('SceneInteraction',this.hud.root);
  this.hud.modal.setSiblingIndex(this.hud.root.children.length-1);
  this.button=this.hud.button(this.root,'',0,0,this.faceWidth,this.faceHeight,'scene-interaction');
  this.label=this.button.getComponentInChildren(Label)!;this.label.fontSize=sys.isMobile?22:16;this.label.lineHeight=this.label.fontSize*1.25;
  this.button.off(Button.EventType.CLICK);
  this.button.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{e.propagationStopped=true;this.pressedId=this.target?.id??null;});
  this.button.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;});
  this.button.on(Node.EventType.TOUCH_CANCEL,()=>{this.pressedId=null;});
  this.button.on(Button.EventType.CLICK,()=>{const id=this.pressedId;this.pressedId=null;if(id&&id===this.target?.id&&!this.target.blocked){this.root!.active=false;this.perform(id);}});
 }
 update(target:SceneInteractionTarget|null,hidden=false){
  const height=Math.max(sys.isMobile?this.hud.touchTargetSize:48,48);
  const compact=sys.isMobile&&target?.wallMounted;
  const width=compact?204:Math.max(sys.isMobile?284:208,height*3);
  if(!this.root?.isValid||this.width!==this.hud.width||this.height!==this.hud.height||
   (target&&(width!==this.faceWidth||height!==this.faceHeight)))this.build(width,height);
  if(this.target?.id!==target?.id)this.pressedId=null;
  this.target=target;
  if(!target||hidden){this.root!.active=false;this.placement=undefined;return;}
  const pixels=viewportMetrics.windowSize,view=this.camera.camera,inputVersion=this.hud.worldOverlayLayoutVersion(),locale=currentLocale(),previous=this.placement;
  if(previous&&previous.inputVersion===inputVersion&&previous.width===pixels.width&&previous.height===pixels.height&&previous.transform===view.surfaceTransform&&previous.locale===locale&&
   previous.visible===this.root!.active&&sameTarget(previous.target,target)&&Mat4.strictEquals(this.placementProjection,view.matViewProj))return;
  this.placementProjection.set(view.matViewProj);
  this.placement={target:{...target,point:{...target.point},avoid:target.avoid?{point:{...target.avoid.point},height:target.avoid.height}:undefined},
   inputVersion,width:pixels.width,height:pixels.height,transform:view.surfaceTransform,locale,visible:false};
  const at=this.camera.worldToScreen(new Vec3(target.point.x,target.height+(target.anchorHeight??2.4),target.point.z));
  const x=at.x/Math.max(1,pixels.width)*this.width-this.width/2,y=at.y/Math.max(1,pixels.height)*this.height-this.height/2;
  const halfW=this.faceWidth/2,halfH=this.faceHeight/2;
  const avoid=target.avoid&&this.camera.worldToScreen(new Vec3(target.avoid.point.x,target.avoid.height,target.avoid.point.z));
  const player=avoid?{x:avoid.x/Math.max(1,pixels.width)*this.width-this.width/2,y:avoid.y/Math.max(1,pixels.height)*this.height-this.height/2}:undefined;
  // If the target is offscreen or hidden by existing edge controls, do not pin
  // a detached action somewhere else on the screen.
  const candidates=target.quality||target.objective||target.avoid?[
   {x:Math.max(x+halfW+24,(player?.x??x)+halfW+this.faceHeight*.65+16),y},
   {x:Math.min(x-halfW-24,(player?.x??x)-halfW-this.faceHeight*.65-16),y},
   {x,y:Math.max(y+halfH+24,(player?.y??y)+halfH+this.faceHeight*1.2+16)},
   {x,y:Math.min(y-halfH-24,(player?.y??y)-halfH-this.faceHeight*1.2-16)},
  ]:[{x,y:y+halfH+8},{x:x+halfW+16,y},{x:x-halfW-16,y}];
  const clearance=halfW+this.faceHeight*(target.wallMounted?.44:.65);
  if(target.wallMounted&&player){
   // Stay on the board's side of the hero. Slide along its edge first,
   // then down past the quest tracker when the corner is crowded.
   const side=x<player.x?-1:1;
   const near=player.x+side*Math.max(Math.abs(x-player.x),clearance+2);
   candidates.unshift({x:near,y},{x:near,y:y-halfH},{x:near,y:y-this.faceHeight},
    {x,y:player.y-halfH-this.faceHeight*1.2-2});
  }
  const place=candidates.find(q=>(!player||Math.abs(q.x-player.x)>clearance||Math.abs(q.y-player.y)>halfH+this.faceHeight*1.2)&&Math.abs(q.x)+halfW<this.width/2-12&&Math.abs(q.y)+halfH<this.height/2-12&&[
   [0,0],[-halfW,-halfH],[halfW,-halfH],[-halfW,halfH],[halfW,halfH],
  ].every(([dx,dy])=>!this.hud.isOverUI(new Vec2((q.x+dx+this.width/2)/this.width*pixels.width,(q.y+dy+this.height/2)/this.height*pixels.height))));
  this.root!.active=!!place;this.placement.visible=!!place;if(!place)return;
  this.root!.setPosition(place.x,place.y);
  const name=!target.wallMounted&&target.name.length>10?target.name.slice(0,9)+'…':target.name;
  const marker=target.objective&&!compact?' · '+journeyText('marker.task'):'';
  const action=sys.isMobile?(compact&&locale==='en'?'':'点击'):'F ·';
  this.label!.enableWrapText=!target.wallMounted;
  this.label!.string=`${compact&&target.objective?'◆ ':''}${name}\n${target.blocked??action+target.verb+marker}`;
  F.tint(this.label!,target.blocked?'state.blocked':target.objective?'map.task':target.quality?qualityFeedbackRole(target.quality):'state.ready');
  this.button!.getComponent(Button)!.interactable=!target.blocked;
 }
 isOverUI(point:Vec2){return !!this.root?.activeInHierarchy&&!!this.button?.getComponent(UITransform)?.hitTest(point);}
 get visibleTargetId(){return this.root?.activeInHierarchy?this.target?.id:undefined;}
 inspect(){return {visible:!!this.root?.activeInHierarchy,target:this.target?.id??null,name:this.target?.name??'',verb:this.target?.verb??'',blocked:this.target?.blocked??null,text:this.label?.string??'',position:this.root?{x:this.root.position.x,y:this.root.position.y}:null,width:this.faceWidth,height:this.faceHeight};}
 destroy(){this.root?.destroy();this.root=null;this.target=null;this.pressedId=null;}
}
