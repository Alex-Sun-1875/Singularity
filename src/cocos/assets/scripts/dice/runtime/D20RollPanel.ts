import {BlockInputEvents,Label,Node,isValid,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {loadTreasureDie,TREASURE_ART,TreasureDie,type TreasureDieAssets} from '../../treasure/runtime/TreasureDie';

const RESULT_PAUSE_MS=160;
type RollTiming={rollMs:number;settledMs:number};
type Motion={id:string;score:number;side:number;elapsed:number;finished:boolean;timing?:RollTiming};

/** Shared native D20 presentation. The caller owns the already committed result. */
export class D20RollPanel {
 private root?:Node;
 private disposeRoot?:()=>void;
 private die?:TreasureDie;
 private motion?:Motion;
 private reveal?:Node;
 private assets?:TreasureDieAssets;
 private pending?:Promise<TreasureDieAssets>;
 private side=1;
 private destroyed=false;
 private reportedLoadError=false;
 constructor(private readonly hud:Hud){}
 get busy(){return !!this.root&&!!this.motion&&!this.motion.finished;}
 finished(id:string){return this.motion?.id===id&&this.motion.finished;}

 private prepare():Promise<TreasureDieAssets>{
  return this.pending??=loadTreasureDie().then(assets=>{
   if(!this.destroyed){assets.carving.addRef();assets.effect.addRef();this.assets=assets;}
   return assets;
  }).catch(error=>{this.pending=undefined;throw error;});
 }
 private report(error:unknown){if(!this.reportedLoadError){this.reportedLoadError=true;console.warn('[D20] Dice artwork unavailable',error);}}
 preload(){if(!this.pending)void this.prepare().catch(error=>this.report(error));}

 /** Render the same die at rest before a roll. The preview camera renders a single frame. */
 preview(host:Node,width:number,height:number,unit:number){
  let preview:TreasureDie|undefined;
  let disposed=false;
  const cleanup=()=>{
   disposed=true;this.hud.modalDisposers.delete(cleanup);preview?.destroy();preview=undefined;
  };
  this.hud.modalDisposers.add(cleanup);
  void this.prepare().then(assets=>{
   if(disposed||!isValid(host,true))return;
   preview=new TreasureDie(host,assets,width,height,unit,1);
   preview.draw(16,preview.duration);
  }).catch(error=>{if(!disposed)this.report(error);});
 }

 show(id:string,score:number,action?:string,label='',timing?:RollTiming){
  if(this.motion?.id!==id){this.motion={id,score,side:this.side,elapsed:0,finished:this.hud.reducedMotion,timing};this.side=-this.side;}
  const motion=this.motion!,{width,height,uiUnit:u}=this.hud,safe=sys.getSafeAreaRect(false);
  const left=Math.max(-width/2,safe.x-width/2),right=Math.min(width/2,safe.x+safe.width-width/2);
  const x=(left+right)/2,bottom=Math.max(-height/2,safe.y-height/2)+28*u,top=Math.min(height/2,safe.y+safe.height-height/2)-7*u;
  const w=Math.min(476*u,right-left-28*u),h=top-bottom-52*u;
  this.hud.clearModal();
  const root=this.root=this.hud.node('D20RollOverlay',this.hud.modal,0,0,width,height);
  root.addComponent(BlockInputEvents);
  UiSkin.sprite(root,TREASURE_ART+'veil',width,height).node.name='D20RollVeil';
  const host=this.hud.node('D20RollStage',root,x,top-h/2,w,h);
  const reveal=action?this.hud.node(action,root,x,bottom+24*u,180*u,48*u):undefined;
  if(reveal&&action){
   this.reveal=reveal;
   reveal.addComponent(GoldMenuButton).configure({label,width:180*u,height:48*u,unit:u,visualHeight:38*u,fontSize:14*u,skin:'rpg-button-gold-v3',ink:C.dark},()=>this.hud.actions.click(action));
   reveal.active=false;
  }
  this.mountRoll(root,host,w,h,u,motion,reveal);
 }

 /** An embedded stage keeps the committed throw in the scene across layout changes. */
 rollIn(host:Node,w:number,h:number,u:number,id:string,score:number){
  if(this.motion?.id!==id){
   this.motion={id,score,side:this.side,elapsed:0,finished:this.hud.reducedMotion};
   this.side=-this.side;
  }
  this.root=host;
  this.mountRoll(host,host,w,h,u,this.motion);
 }
 private mountRoll(root:Node,host:Node,w:number,h:number,u:number,motion:Motion,reveal?:Node){
  const cleanup=this.disposeRoot=()=>{
   this.hud.modalDisposers.delete(cleanup);this.die?.destroy();this.die=undefined;this.reveal=undefined;this.root=undefined;this.disposeRoot=undefined;
  };
  this.hud.modalDisposers.add(cleanup);
  const active=()=>this.root===root&&isValid(root,true);
  const mount=(assets:TreasureDieAssets)=>{
   if(!active())return;
   this.die=new TreasureDie(host,assets,w,h,u,motion.side);
   const duration=motion.timing?.rollMs??this.die.duration;
   this.die.draw(motion.score,motion.finished?this.die.duration:Math.min(1,motion.elapsed/duration)*this.die.duration);
   if(motion.finished&&reveal)reveal.active=true;
  };
  const fallback=(error:unknown)=>{
   if(!active())return;
   this.report(error);
   const value=this.hud.text(host,String(motion.score),0,-h*.055,w,68*u,C.goldLight,100*u);
   value.node.name='D20Fallback';value.horizontalAlign=Label.HorizontalAlign.CENTER;applyRpgFont(value);
   motion.finished=true;if(reveal)reveal.active=true;
  };
  if(this.assets){try{mount(this.assets);}catch(error){fallback(error);}}
  else void this.prepare().then(mount).catch(fallback);
 }

 update(dt:number){
  const die=this.die,motion=this.motion;if(!die||!motion||motion.finished)return;
  const duration=motion.timing?.rollMs??die.duration,settled=motion.timing?.settledMs??RESULT_PAUSE_MS;
  const previous=motion.elapsed;motion.elapsed+=1000*dt;
  if(previous<duration)die.draw(motion.score,Math.min(1,motion.elapsed/duration)*die.duration);
  if(motion.elapsed>=duration+settled){motion.finished=true;if(this.reveal)this.reveal.active=true;}
 }
 clear(){this.disposeRoot?.();this.motion=undefined;}
 destroy(){
  this.destroyed=true;this.clear();this.assets?.carving.decRef();this.assets?.effect.decRef();this.assets=undefined;
 }
}
