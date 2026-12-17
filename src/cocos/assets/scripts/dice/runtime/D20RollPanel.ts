import {rewardArt} from '../../shared/ui/RewardAtlas';
import {BlockInputEvents,Label,Node,isValid,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {loadTreasureDie,TREASURE_ART,TreasureDie,type TreasureDieAssets} from '../../treasure/runtime/TreasureDie';

import {D20PairStage} from './D20PairStage';
import {D20Motion} from './D20Motion';

const ROLL_MOTION_MS=D20Motion.single,RESULT_PAUSE_MS=D20Motion.settled-ROLL_MOTION_MS;
type RollTiming={rollMs:number;settledMs:number};
type Motion={id:string;score:number;side:number;elapsed:number;finished:boolean;timing?:RollTiming;second?:number;third?:number;lucky?:boolean};

/** Shared native D20 presentation. The caller owns the already committed result. */
export class D20RollPanel {
 private root?:Node;
 private disposeRoot?:()=>void;
 private die?:TreasureDie|D20PairStage;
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
 preload(){
  if(this.assets)return;
  return this.pending??this.prepare().catch(error=>this.report(error));
 }

 /** Render the same die at rest before a roll. The preview camera renders a single frame. */
 preview(host:Node,width:number,height:number,unit:number){
  let preview:TreasureDie|undefined;
  let disposed=false;
  const cleanup=()=>{
   disposed=true;this.hud.modalDisposers.delete(cleanup);preview?.destroy();preview=undefined;
  };
  this.hud.modalDisposers.add(cleanup);
  const mount=(assets:TreasureDieAssets)=>{
   if(disposed||!isValid(host,true))return;
   preview=new TreasureDie(host,assets,width,height,unit,1,ROLL_MOTION_MS);
   preview.draw(16,preview.duration);
  };
  if(this.assets){try{mount(this.assets);}catch(error){this.report(error);}}
  else void this.prepare().then(mount).catch(error=>{if(!disposed)this.report(error);});
 }

 show(id:string,score:number,action?:string,label='',timing?:RollTiming,title='',second?:number,third?:number,ring=second!==undefined){
  if(this.motion?.id!==id){this.motion={id,score,side:this.side,elapsed:0,finished:this.hud.reducedMotion,timing,second,third,lucky:ring};this.side=-this.side;}
  const motion=this.motion!,{width,height,uiUnit:u}=this.hud,safe=sys.getSafeAreaRect(false);
  const left=Math.max(-width/2,safe.x-width/2),right=Math.min(width/2,safe.x+safe.width-width/2);
  const x=(left+right)/2,bottom=Math.max(-height/2,safe.y-height/2)+28*u,top=Math.min(height/2,safe.y+safe.height-height/2)-7*u;
  const w=Math.min(476*u,right-left-28*u),h=top-bottom-52*u;
  this.hud.clearModal();
  const root=this.root=this.hud.node('D20RollOverlay',this.hud.modal,0,0,width,height);
  root.addComponent(BlockInputEvents);
  // Consume the skip gesture here. It must never select the result underneath.
  root.on(Node.EventType.TOUCH_END,()=>{
   if(this.root===root)this.skip();
  });
  UiSkin.sprite(root,TREASURE_ART+'veil',width,height).node.name='D20RollVeil';
  if(title){
   if(ring){
    const ring=this.hud.node('LuckyRing',root,x,top-18*u,32*u,32*u);
    UiSkin.sprite(ring,'equipment/v3/lucky-ring',31*u,31*u);
   }
   const caption=this.hud.text(root,title,x,top-(second===undefined?42:49)*u,Math.min(420*u,w),19*u,C.goldLight,32*u);
   caption.horizontalAlign=Label.HorizontalAlign.CENTER;caption.enableWrapText=false;caption.overflow=Label.Overflow.SHRINK;applyRpgFont(caption);
   UiSkin.asset(this.hud.node('RewardRule',root,x,top-64*u,232*u,6*u),'settings-title-rule-v11',232*u,6*u,false,u);
  }
  const host=this.hud.node('D20RollStage',root,x,top-h/2,w,h);
  const reveal=action?this.hud.node(action,root,x,bottom+24*u,180*u,48*u):undefined;
  if(reveal&&action){
   this.reveal=reveal;
   reveal.addComponent(GoldMenuButton).configure({label,width:180*u,height:48*u,unit:u,visualHeight:38*u,fontSize:14*u,skin:'rpg-button-gold-v3',ink:C.dark},()=>this.hud.actions.click(action));
   reveal.active=false;
  }
  this.mountRoll(root,host,w,h,u,motion,reveal);
 }

 skip(){
  const motion=this.motion;
  if(!this.die||!motion||motion.finished)return;
  motion.elapsed=this.die.duration;this.die.draw(motion.score,motion.elapsed);
 }

 /** An embedded stage keeps the committed throw in the scene across layout changes. */
 rollIn(host:Node,w:number,h:number,u:number,id:string,score:number,example?:{silver?:number;reveal:Node}){
  if(this.motion?.id!==id){
   this.motion={id,score,side:this.side,elapsed:0,finished:this.hud.reducedMotion,second:example?.silver};
   this.side=-this.side;
  }
  this.root=host;
  this.reveal=example?.reveal;
  if(this.reveal)this.reveal.active=false;
  this.mountRoll(host,host,w,h,u,this.motion,this.reveal);
 }
 private mountRoll(root:Node,host:Node,w:number,h:number,u:number,motion:Motion,reveal?:Node){
  // Fetch the two sheets during the committed throw. Results still work if a load needs retrying.
  for(const tile of ['die','vault'])void UiSkin.frame(rewardArt(tile),0,root).catch(()=>{});
  const cleanup=this.disposeRoot=()=>{
   this.hud.modalDisposers.delete(cleanup);this.die?.destroy();this.die=undefined;this.reveal=undefined;this.root=undefined;this.disposeRoot=undefined;
  };
  this.hud.modalDisposers.add(cleanup);
  const active=()=>this.root===root&&isValid(root,true);
  const mount=(assets:TreasureDieAssets)=>{
   if(!active())return;
   this.die=motion.second===undefined
    ?new TreasureDie(host,assets,w,h,u,motion.side,motion.timing?.rollMs??ROLL_MOTION_MS)
    :new D20PairStage(this.hud,host,assets,u,motion.score,motion.second,motion.third,motion.lucky);
   this.die.draw(motion.score,motion.finished?this.die.duration:motion.elapsed);
   if(motion.finished&&reveal)reveal.active=true;
  };
  const fallback=(error:unknown)=>{
   if(!active())return;
   this.report(error);
   const value=this.hud.text(host,String(Math.max(motion.score,motion.second??0,motion.third??0)),0,-h*.055,w,68*u,C.goldLight,100*u);
   value.node.name='D20Fallback';value.horizontalAlign=Label.HorizontalAlign.CENTER;applyRpgFont(value);
   motion.finished=true;if(reveal)reveal.active=true;
  };
  if(this.assets){try{mount(this.assets);}catch(error){fallback(error);}}
  else void this.prepare().then(mount).catch(fallback);
 }

 update(dt:number){
  const die=this.die,motion=this.motion;if(!die||!motion||motion.finished)return;
  const settled=motion.second===undefined?(motion.timing?.settledMs??RESULT_PAUSE_MS):0;
  const previous=motion.elapsed;motion.elapsed+=1000*dt;
  if(previous<die.duration)die.draw(motion.score,Math.min(motion.elapsed,die.duration));
  if(motion.elapsed>=die.duration+settled){motion.finished=true;if(this.reveal)this.reveal.active=true;}
 }
 clear(){this.disposeRoot?.();this.motion=undefined;}
 destroy(){
  this.destroyed=true;this.clear();this.assets?.carving.decRef();this.assets?.effect.decRef();this.assets=undefined;
 }
}
