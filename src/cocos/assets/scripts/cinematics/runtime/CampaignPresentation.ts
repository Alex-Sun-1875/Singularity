import {BlockInputEvents,Camera,isValid,Node} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import type {CampaignScene,CampaignBeat} from '../common/CinematicTypes';
import {CINEMATIC_STYLE as S,subtitlePages} from '../common/CinematicLayout';
import {cinematicText} from '../locales';
import {onLocaleChanged} from '../../shared/i18n/Localization';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {CinematicSubtitles} from './CinematicSubtitles';
import {CinematicCamera} from './CinematicCamera';
import {CinematicCues} from './CinematicCues';
import type {CinematicFraming,CinematicForeground} from './CinematicBlocking';

interface CampaignCast {
 prepareCampaignCast(scene:CampaignScene):Promise<void>;
 frameCampaignCast(scene:CampaignScene,beat:CampaignBeat,game:GameSession):CinematicFraming;
 animateCampaignCast(beat:CampaignBeat,dt:number,game:GameSession,lookAt?:Point):void;
 clearCampaignCast():void;
}

/** One presenter for every authored scene. Save/quest receipts stay in the director. */
export class CampaignPresentation {
 private view?:CinematicSubtitles;private cues?:CinematicCues;private shot:CinematicCamera;
 private scene?:CampaignScene;private beat=0;private page=0;private pages:string[]=[];
 private time=0;private turning=false;private opacity=0;private voice=0;private entrance=0;private change=0;private exit=0;
 private leaving=false;private width=0;private height=0;private hidden=new Map<Node,boolean>();
 private castRequest?:Promise<void>;private started=false;private framePending=false;
 private framedCast?:CinematicForeground;
 private partner?:Point;private lookAt?:Point;
 get playerTarget(){
  if(!this.scene)return;
  if(this.leaving){
   const p=this.game.state.player;
   return {x:p.x+Math.sin(p.angle),z:p.z+Math.cos(p.angle)};
  }
  return this.time>=.72&&this.lookAt?this.lookAt:this.partner;
 }
 private stopLocale:()=>void;
 constructor(private hud:Hud,camera:Camera,private world:SceneBuilder,private game:GameSession,
  private done:(id:string)=>void,private sound:(cue:string)=>void,
  private army:(beat:CampaignBeat|undefined,time:number)=>void,private cast?:CampaignCast){
  this.shot=new CinematicCamera(camera,world);
  this.layout=()=>{
   this.restore();this.releaseView();this.width=hud.width;this.height=hud.height;
   this.view=new CinematicSubtitles(hud);this.view.root.addComponent(BlockInputEvents);
   this.cues=new CinematicCues(this.view.root,hud,camera,world,game);this.view.root.active=this.active;
   if(this.scene){if(this.started)this.reflow();this.conceal();}
  };
  this.stopLocale=onLocaleChanged(()=>{if(this.started&&this.scene&&this.view)this.reflow();});
 }
 private layout:()=>void;
 private releaseView(){
  if(this.view&&isValid(this.view.root,true)){
   this.view.root.active=false;
   this.view.destroy();
  }
  this.view=undefined;this.cues=undefined;
 }
 get active(){return !!this.scene;}
 get foreground(){return this.framedCast;}
 private current(){return this.scene!.beats[this.beat];}
 private focus(){const actor=this.world.area.objects.find(o=>o.actor&&o.actor===this.scene?.focusActor);return this.current().focus??actor?.staffPosition??actor;}
 inspect(){return this.scene&&this.view?{id:this.scene.id,beat:this.beat,page:this.page,pages:this.pages.length,time:this.time,
  title:cinematicText(this.scene.title),phase:this.leaving?'leaving':this.opacity<1?'entering':'playing',subtitles:this.view.inspect()}:null;}
 private restore(){for(const[n,active]of this.hidden)if(isValid(n,true))n.active=active;this.hidden.clear();}
 private conceal(){for(const n of this.hud.root.children)if(n!==this.view?.root&&isValid(n,true)){if(!this.hidden.has(n))this.hidden.set(n,n.active);n.active=false;}}
 suspend(){if(this.view&&isValid(this.view.root,true))this.view.root.active=false;this.army(undefined,0);this.cast?.clearCampaignCast();this.framedCast=undefined;this.framePending=true;this.restore();}
 start(scene:CampaignScene){
  if(this.active)return;
  this.layout();
  this.opacity=this.voice=0;
  const view=this.view!;
  this.scene=scene;this.beat=0;this.page=0;this.time=0;this.turning=false;this.partner=undefined;this.lookAt=undefined;this.entrance=0;this.change=0;this.exit=0;this.leaving=false;
  this.started=false;this.pages=[];this.shot.begin(this.game.state.player,this.focus());
  this.conceal();view.root.active=true;view.fade(0);
  const request=this.cast?.prepareCampaignCast(scene);
  this.castRequest=request;
  const settled=()=>{if(this.castRequest===request)this.castRequest=undefined;};
  void request?.then(settled,error=>{console.warn('[Cinematic] Could not prepare cast',scene.id,error);settled();});
 }
 private reflow(){
  if(!this.view)return;
  const l=this.view.layout,offset=this.pages.slice(0,this.page).join('').replace(/\n/g,'').length;
  this.pages=subtitlePages(this.game.heroText(cinematicText(this.current().text)),l.captionWidth,S.caption*l.unit);
  let total=0;this.page=0;while(this.page<this.pages.length-1&&total+this.pages[this.page].replace(/\n/g,'').length<=offset){total+=this.pages[this.page].replace(/\n/g,'').length;this.page++;}
  this.display();
 }
 private display(){
  const last=this.beat+1===this.scene!.beats.length&&this.page+1===this.pages.length;
  const area=this.world.area.kind;
  this.view?.show(this.game.heroText(cinematicText(this.current().speaker)),this.pages[this.page],last&&area!=='interior'&&area!=='town');
 }
 private showBeat(){
  this.pages=[];this.page=0;this.time=0;this.change=0;this.framePending=true;this.reflow();
  const b=this.current();
  this.lookAt=b.lookAtEvent?this.world.area.objects.find(o=>o.action==='campaign_event'&&o.eventId===b.lookAtEvent):undefined;
  if(b.cue)this.sound(b.cue);
 }
 next(){
  if(!this.scene||!this.started||this.leaving||this.turning)return;
  if(!this.hud.reducedMotion&&(this.opacity<1||this.change<S.change))return;
  if(this.page+1>=this.pages.length&&this.beat+1>=this.scene.beats.length){this.finish();return;}
  this.turning=true;this.change=0;
 }
 private advance(){
  this.turning=false;this.change=0;
  if(this.page+1<this.pages.length){this.page++;this.display();}
  else if(this.beat+1<this.scene!.beats.length){this.beat++;this.showBeat();}
  else this.finish();
 }
 private finish(){if(this.scene&&!this.leaving){this.leaving=true;this.exit=0;this.shot.beginRestore();this.army(undefined,0);this.cues?.clear();}}
 private complete(){
  const id=this.scene?.id;if(!id)return;this.scene=undefined;this.castRequest=undefined;this.framedCast=undefined;this.leaving=false;this.cast?.clearCampaignCast();this.shot.restore();this.releaseView();this.restore();this.done(id);
 }
 handle(action:string){if(action==='campaign:next'){this.next();return true;}if(action==='campaign:skip'){this.finish();return true;}return this.active;}
 update(dt:number,allowed:boolean){
  if(!this.scene)return false;if(!allowed){this.suspend();return false;}
  if(!this.view||!isValid(this.view.root,true)||this.width!==this.hud.width||this.height!==this.hud.height||this.view.revision!==viewportMetrics.revision)this.layout();
  const view=this.view!;
  this.conceal();view.root.active=true;dt=Math.max(0,Math.min(.1,dt));
  if(this.leaving){
   this.exit+=dt;const amount=this.hud.reducedMotion?1:Math.min(1,this.exit/S.exit);
   const opacity=this.opacity*(1-amount);
   if(this.framedCast)this.framedCast.opacity=opacity;
   view.fade(opacity,this.voice);this.shot.restore(amount);if(amount>=1)this.complete();return true;
  }
  if(this.castRequest)return true;
  if(!this.started){this.started=true;this.showBeat();}
  this.change+=dt;
  if(this.turning&&(this.hud.reducedMotion||this.change>=S.change))this.advance();
  const b=this.current(),player=this.game.state.player;
  if(this.framePending){
   const framing=this.cast?.frameCampaignCast(this.scene,b,this.game);
   const hasCast=framing&&framing.members.some(member=>member!==player);
   this.framedCast=framing&&{members:framing.members,opacity:0};
   this.partner=framing?.speaker&&framing.speaker!==player?framing.speaker:framing?.members.find(member=>member!==player)??this.focus();
   this.shot.frame(player,hasCast?framing.speaker:this.focus(),framing?.members);
   this.framePending=false;
  }
  this.entrance+=dt;
  const reduced=this.hud.reducedMotion;
  const fade=reduced?1:Math.min(1,Math.max(0,(this.entrance-.12)/S.enter));
  const progress=reduced?1:Math.min(1,this.change/S.change);
  this.opacity=fade;this.voice=this.turning?1-progress:progress;
  if(this.framedCast)this.framedCast.opacity=fade;
  view.fade(this.opacity,this.voice);
  this.shot.update(dt,reduced);
  this.cast?.animateCampaignCast(b,dt,this.game,this.time>=.72?this.lookAt:undefined);
  this.army(b,this.time);this.cues?.draw(b,this.time);this.time+=dt;
  // Story time animates the actors and cues only. Reading never advances the quest by itself.
  return true;
 }
 destroy(){this.stopLocale();this.army(undefined,0);this.cast?.clearCampaignCast();this.castRequest=undefined;this.framedCast=undefined;if(this.scene)this.shot.restore();this.scene=undefined;this.restore();this.releaseView();}
}
