import {viewportMetrics} from '../../platform/ViewportMetrics';
import {HUD_FEEDBACK_PREFIX,UiSkin} from '../../shared/ui/UiSkin';
import {Camera,Color,Node,Sprite,SpriteFrame,UITransform,Vec2,Vec3,isValid} from 'cc';
import type {GameEvent,Point} from '../../core/Contracts';
import type {GameSession} from '../../core/GameSession';
import {impactKey,impactStyle,combatOutcomeStyle,type ImpactStyle} from '../../data/combat/CombatImpact';
import type {Hud} from '../../app/Hud';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import type {FeedbackRole} from '../../shared/ui/FeedbackPalette';

const BRACKETS=new Set(['evade','break','interrupt','stagger','counter','absorbed','hurt']);
const SHAPES=['core','arc','brackets','broken','sparks','armor','critical','burn'] as const;
type Shape=typeof SHAPES[number];
type Contact={node:Node;core:Sprite;symbol:Sprite;arc:Sprite;id:string;point:Point;start:number;style:ImpactStyle;angle:number};
/** Visual contact cues and camera impulses; combat contacts have no sound. */
export class CombatImpactFeedback {
 reducedMotion=false;
 steadyCamera=false;
 private root:Node;private contacts:Contact[]=[];private clock=0;private nextKick=0;
 private kick:{start:number;strength:number;direction:Vec2}|null=null;private offset=new Vec3();
 private hits=0;private maximumKick=0;
 private frames=new Map<Shape,SpriteFrame>();private tint=new Color();
 constructor(private hud:Hud,private camera:Camera,private world:SceneBuilder,private headPoint?:(id:string)=>Vec3|undefined){
  this.root=this.mount();
 }
 private mount(){
  const root=this.hud.node('CombatImpactFeedback',this.hud.root,0,0,1,1);root.setSiblingIndex(0);
  this.frames.clear();
  void Promise.all(SHAPES.map(async shape=>[shape,await UiSkin.frame(HUD_FEEDBACK_PREFIX+'impact-'+shape,0,root)] as const))
   .then(entries=>{if(root.isValid)this.frames=new Map(entries);})
   .catch(error=>{if(root.isValid)console.warn('[HUD] Contact atlas unavailable',error);});
  return root;
 }
 private bodyPoint(id:string,point:Point){const foot=new Vec3(point.x,this.world.height(point),point.z),head=this.headPoint?.(id);return head?Vec3.lerp(new Vec3(),foot,head,.53):foot.add(new Vec3(0,.95,0));}
 /** Remove last frame's visual displacement before the normal camera follows. */
 beforeCamera(){if(this.offset.lengthSqr()>0&&this.camera.node.isValid)this.camera.node.setPosition(this.camera.node.position.clone().subtract(this.offset));this.offset.set(0,0,0);}
 onEvents(events:readonly GameEvent[],game:GameSession){
  if(events.some(e=>['area','travel','retry'].includes(e.type))){this.clear();return;}
  if(!isValid(this.root,true)){this.clear();this.contacts.length=0;this.root=this.mount();}
  if(!events.length)return;
  const blocked=new Set(events.filter(e=>e.type==='block').map(impactKey)),chosen=new Map<string,{event:GameEvent;style:ImpactStyle}>();
  for(const event of events){
   const key=impactKey(event),isBlocked=blocked.has(key),contact=impactStyle(event,isBlocked);
   const style=combatOutcomeStyle(event)??contact,id=event.id??(event.type==='hurt'?'player':undefined);if(!style||!id)continue;const resolved=event.id?event:{...event,id},visualKey=impactKey(resolved),previous=chosen.get(visualKey);if(!previous||style.priority>=previous.style.priority)chosen.set(visualKey,{event:resolved,style});
  }
  for(const {event,style}of chosen.values()){
   const enemy=game.state.enemies.find(e=>e.id===event.id),point=event.at??(event.id==='player'?game.state.player:enemy);if(!point)continue;
   // Offscreen contacts do not consume the visual budget or shake the camera.
   const at=this.camera.worldToScreen(this.bodyPoint(event.id!,point)),size=viewportMetrics.windowSize;
   if(at.z<0||at.z>1||at.x<0||at.x>size.width||at.y<0||at.y>size.height)continue;
   let cue=this.contacts.find(c=>!c.node.active)|| (this.contacts.length<12?this.create():this.contacts.reduce((a,b)=>a.start<b.start?a:b));
   const duplicate=this.contacts.find(c=>c.node.active&&c.id===event.id&&this.clock-c.start<.045);if(duplicate){if(duplicate.style.priority>=style.priority)continue;cue=duplicate;}
   cue.id=event.id!;cue.point={x:point.x,z:point.z};cue.start=this.clock;cue.style=style;cue.angle=Number(event.angle??Math.atan2(point.x-game.state.player.x,point.z-game.state.player.z));cue.node.active=true;this.hits++;
   if(!this.steadyCamera&&!this.reducedMotion&&style.kick>0&&this.clock>=this.nextKick){
    const right=this.camera.node.right,up=this.camera.node.up,direction=new Vec2(Math.sin(cue.angle)*right.x+Math.cos(cue.angle)*right.z,Math.sin(cue.angle)*up.x+Math.cos(cue.angle)*up.z);direction.normalize();
    this.kick={start:this.clock,strength:style.kick,direction};this.nextKick=this.clock+.095;
   }else if(this.kick&&this.clock-this.kick.start<.025)this.kick.strength=Math.max(this.kick.strength,style.kick);
  }
 }
 private create():Contact {
  const node=this.hud.node('ContactImpact',this.root,0,0,1,1);node.active=false;
  const sprite=(name:string)=>{
   const image=this.hud.node(name,node).addComponent(Sprite);
   image.sizeMode=Sprite.SizeMode.CUSTOM;image.trim=false;return image;
  };
  const cue={node,core:sprite('ImpactCore'),symbol:sprite('ImpactSymbol'),arc:sprite('ImpactArc'),id:'',point:{x:0,z:0},start:0,style:undefined as unknown as ImpactStyle,angle:0};
  this.contacts.push(cue);return cue;
 }
 private paint(sprite:Sprite,shape:Shape,role:FeedbackRole,alpha:number,rotation=0){
  const frame=this.frames.get(shape);
  sprite.node.active=alpha>0&&!!frame;
  if(!sprite.node.active||!frame)return;
  if(sprite.spriteFrame!==frame){
   sprite.spriteFrame=frame;
   sprite.node.getComponent(UITransform)!.setContentSize(frame.rect.width/2,frame.rect.height/2);
  }
  const color=F.color(role);this.tint.set(color.r,color.g,color.b,alpha);sprite.color=this.tint;
  sprite.node.angle=rotation;
 }
 update(dt:number,game:GameSession,paused:boolean){
  if(paused||!isValid(this.root,true)){this.clear();return;}this.clock+=Math.min(.1,Math.max(0,dt));
  const cssHeight=viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio),scale=this.hud.height/Math.max(1,cssHeight);
  if(this.steadyCamera)this.kick=null;
  if(this.kick&&!this.reducedMotion){const age=(this.clock-this.kick.start)/.13;if(age>=1)this.kick=null;else{const amount=this.kick.strength*scale*Math.sin(age*Math.PI*3)*Math.exp(-age*4),worldPixel=2*this.camera.orthoHeight/this.hud.height;this.offset.set(this.camera.node.right).multiplyScalar(this.kick.direction.x*amount*worldPixel).add(this.camera.node.up.clone().multiplyScalar(this.kick.direction.y*amount*worldPixel));this.camera.node.setPosition(this.camera.node.position.clone().add(this.offset));this.maximumKick=Math.max(this.maximumKick,Math.abs(amount)/scale);}}
  for(const cue of this.contacts){if(!cue.node.active)continue;const progress=(this.clock-cue.start)/cue.style.duration;if(progress>=1){cue.node.active=false;continue;}
   const p=(cue.id==='player'?game.state.player:game.state.enemies.find(e=>e.id===cue.id))??cue.point,at=this.camera.worldToScreen(this.bodyPoint(cue.id,p)),pixels=viewportMetrics.windowSize;
   if(at.z<0||at.z>1||at.x<0||at.x>pixels.width||at.y<0||at.y>pixels.height){cue.node.active=false;continue;}
   cue.node.setPosition(at.x/pixels.width*this.hud.width-this.hud.width/2,at.y/pixels.height*this.hud.height-this.hud.height/2);
   const radius=cue.style.radius*scale*(.55+progress*.7),fade=Math.pow(1-progress,1.4),alpha=Math.round((this.reducedMotion?110:235)*fade);
   // The atlas shapes are centred on a radius of 12 design units.
   cue.node.setScale(radius/12,radius/12,1);
   const {kind,role}=cue.style;
   if(BRACKETS.has(kind)){
    cue.core.node.active=cue.arc.node.active=false;
    this.paint(cue.symbol,kind==='break'||kind==='stagger'?'broken':'brackets',role,alpha);
    continue;
   }
   const critical=kind==='critical'||kind==='kill';
   this.paint(cue.core,'core','impact.core',!this.reducedMotion&&progress<.28?Math.round(alpha*(1-progress/.28)*.65):0);
   this.paint(cue.symbol,kind==='burn'?'burn':critical?'critical':kind==='armor'?'armor':'sparks',role,alpha,cue.angle*180/Math.PI);
   this.paint(cue.arc,'arc',critical?'damage.critical':role,kind==='burn'?0:Math.round(alpha*.55),progress*.9*180/Math.PI);
  }
 }
 clear(){this.beforeCamera();for(const cue of this.contacts)if(isValid(cue.node,true))cue.node.active=false;this.kick=null;}
 inspect(){return {allocated:this.contacts.length,limit:12,active:this.contacts.filter(c=>c.node.active).map(c=>({id:c.id,kind:c.style.kind,age:this.clock-c.start,radius:c.style.radius})),hits:this.hits,sounds:0,maximumKickPixels:this.maximumKick,reducedMotion:this.reducedMotion};}
 destroy(){this.clear();if(isValid(this.root,true))this.root.destroy();this.contacts=[];}
}
