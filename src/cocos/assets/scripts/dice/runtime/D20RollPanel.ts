import {rewardArt} from '../../shared/ui/RewardAtlas';
import {BlockInputEvents,EffectAsset,Label,Node,isValid,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {rewardIcon,type RewardItem} from '../../shared/ui/RewardPanel';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {mercenaryText} from '../../journey/locales/MercenaryText';
import {loadTreasureDie,TREASURE_ART,TreasureDie,type TreasureDieAssets} from '../../treasure/runtime/TreasureDie';

import {D20BatchStage} from './D20BatchStage';
import {D20PairStage} from './D20PairStage';
import {gameResources} from '../../shared/assets/GameResources';
import {D20Motion,D20Reveal} from './D20Motion';
import {D20Perfect,type PerfectCaption} from './D20Perfect';
import {D20Sound,throwSound} from './D20Sound';

const ROLL_MOTION_MS=D20Motion.single,RESULT_PAUSE_MS=D20Motion.settled-ROLL_MOTION_MS;
type RollTiming={rollMs:number;settledMs:number};
type Motion={id:string;score:number;batch?:number[][];side:number;elapsed:number;finished:boolean;timing?:RollTiming;second?:number;third?:number;lucky?:boolean;still?:boolean;started?:boolean;announced?:boolean};

function luckyDiceCrest(parent:Node,x:number,y:number,width:number){
 const crest=UiSkin.sprite(parent,TREASURE_ART+'lucky-crest',width,width*72/372);
 crest.node.name='LuckyDiceCrest';crest.node.setPosition(x,y);
 return crest.node;
}

/** Shared native D20 presentation. The caller owns the already committed result. */
export class D20RollPanel {
 private root?:Node;
 private disposeRoot?:()=>void;
 private die?:TreasureDie|D20PairStage|D20BatchStage;
 private motion?:Motion;
 private reveal?:Node;
 private assets?:TreasureDieAssets;
 private pending?:Promise<TreasureDieAssets>;
 private side=1;
 private perfect?:D20Perfect;
 private effect?:EffectAsset;
 private loadingEffect=false;
 private readonly sound=new D20Sound();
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
 private report(error:unknown){if(!this.reportedLoadError){this.reportedLoadError=true;console.warn('[Rewards] Animation artwork unavailable',error);}}
 private warm(motion?:Motion){
  this.sound.preload(motion?throwSound(!!motion.timing,motion.batch,motion.second,motion.third):'dice');
  this.sound.preload('dice-perfect');
  if(this.effect||this.loadingEffect)return;
  this.loadingEffect=true;
  gameResources.load(TREASURE_ART+'perfect',EffectAsset,(error,effect)=>{
   this.loadingEffect=false;
   if(this.destroyed||error)return;
   effect.addRef();this.effect=effect;
   this.perfect?.attach(effect);
  });
 }
 silence(){this.sound.stop();}
 preload(){
  this.warm();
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

 show(id:string,roll:number|number[][],action?:string,label='',timing?:RollTiming,title='',second?:number,third?:number,ring=second!==undefined,prizes?:RewardItem[]){
  if(this.motion?.id!==id){
   const batch=typeof roll==='number'?undefined:roll,score=typeof roll==='number'?roll:roll[0][0];
   this.motion={id,score,batch,side:this.side,elapsed:0,finished:this.hud.reducedMotion,timing,second,third,lucky:ring};this.side=-this.side;
  }
  const motion=this.motion!,{width,height,uiUnit:u}=this.hud,safe=sys.getSafeAreaRect(false);
  const left=Math.max(-width/2,safe.x-width/2),right=Math.min(width/2,safe.x+safe.width-width/2);
  const x=(left+right)/2,bottom=Math.max(-height/2,safe.y-height/2)+28*u,top=Math.min(height/2,safe.y+safe.height-height/2)-7*u;
  const w=Math.min((motion.batch?660:476)*u,right-left-28*u),h=top-bottom-52*u;
  this.hud.clearModal();
  const root=this.root=this.hud.node('D20RollOverlay',this.hud.modal,0,0,width,height);
  root.addComponent(BlockInputEvents);
  // Consume the skip gesture here. It must never select the result underneath.
  root.on(Node.EventType.TOUCH_END,()=>{
   if(this.root===root)this.skip();
  });
  UiSkin.sprite(root,TREASURE_ART+'veil',width,height).node.name='D20RollVeil';
  const crest=motion.lucky?luckyDiceCrest(root,x,top-29*u,Math.min(372*u,w)):undefined;
  const heading=crest&&motion.third===undefined?mercenaryText('pair'):title;
  if(heading){
   const caption=this.hud.text(root,heading,x,top-(crest?72:34)*u,Math.min(420*u,w),(crest?19:23)*u,C.goldLight,32*u);
   caption.node.name='D20RollTitle';
   caption.horizontalAlign=Label.HorizontalAlign.CENTER;caption.enableWrapText=false;caption.overflow=Label.Overflow.SHRINK;
   caption.enableOutline=true;caption.outlineColor=C.dark;caption.outlineWidth=u;applyRpgFont(caption);
   if(!crest)UiSkin.asset(root,'rpg-equipment-title-rule-v5',Math.min(196*u,w),10*u,false).node.setPosition(x,top-55*u);
  }
  // Keep the top of the settled dice clear of the crest and caption in short viewports.
  const compression=Math.max(0,303-h/u),stageScale=motion.batch?1:Math.max(.58,1-compression/(crest?275:420));
  // Keep the same stage dimensions on ordinary throws. Reserve space for the
  // caption in every batch, without revealing a winning result before it stops.
  const header=motion.batch?(crest?86:61)*u:0;
  const stageH=motion.batch?Math.max(h*.4,h-header-51*u):h;
  const host=this.hud.node('D20RollStage',root,x,top-header-stageH/2-(motion.batch?0:((crest?12:0)+(1-stageScale)*56)*u),w,stageH);
  host.setScale(stageScale,stageScale,1);
  const hit=Math.max(48*u,this.hud.touchTargetSize);
  const reveal=action?this.hud.node(action,root,x,bottom+hit/2,180*u,hit):undefined;
  if(reveal&&action){
   this.reveal=reveal;
   reveal.addComponent(GoldMenuButton).configure({label,width:180*u,height:hit,unit:u,visualHeight:38*u,pixelScale:.48*u,fontSize:16*u,primary:true},()=>this.hud.actions.click(action));
   if(prizes?.length){
    const summary=prizes.map(item=>`${item.label} ×${item.quantity??1}`).join('  ·  ');
    const span=Math.min(summary.length*14*u,w-36*u),y=hit/2+13*u;
    rewardIcon(this.hud.node('D20RollRewardIcon',reveal,-span/2,y,25*u,25*u),prizes[0],25*u);
    const loot=this.hud.text(reveal,summary,15*u,y,span,16*u,C.goldLight,25*u);
    loot.node.name='D20RollReward';loot.horizontalAlign=Label.HorizontalAlign.CENTER;
    loot.enableWrapText=false;loot.overflow=Label.Overflow.SHRINK;
    loot.enableOutline=true;loot.outlineColor=C.dark;loot.outlineWidth=u;applyRpgFont(loot);
   }
   reveal.active=false;
  }
  const compact=!!prizes?.length;
  this.mountRoll(root,host,w,stageH,u,motion,{parent:root,x,y:bottom+(compact?94:81)*u,size:(compact?20:29)*u},reveal,crest);
 }

 skip(){
  const motion=this.motion;
  if(!this.die||!motion||motion.finished)return;
  this.sound.stop();
  motion.still=true;
  motion.elapsed=this.die.duration;this.die.draw(motion.score,motion.elapsed);this.showPerfect(motion);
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
  this.mountRoll(host,host,w,h,u,this.motion,{parent:host,x:0,y:-h*.39,size:(example?23:20)*u},this.reveal);
 }
 /** Different chest tiers can mix gold-only and lucky pairs in a single batch. */
 rollChests(host:Node,w:number,h:number,u:number,id:string,batch:number[][],reveal:Node,crest?:Node){
  if(this.motion?.id!==id)this.motion={id,score:batch[0][0],side:1,elapsed:0,finished:this.hud.reducedMotion,batch};
  this.root=host;this.reveal=reveal;reveal.active=false;
  this.mountRoll(host,host,w,h,u,this.motion,{parent:host,x:0,y:-h/2-10*u,size:18*u},reveal,crest);
 }
 private mountRoll(root:Node,host:Node,w:number,h:number,u:number,motion:Motion,caption:PerfectCaption,reveal?:Node,crest?:Node){
  this.warm(motion);
  // Fetch the two sheets during the committed throw. Results still work if a load needs retrying.
  for(const tile of ['die','vault'])void UiSkin.frame(rewardArt(tile),0,root).catch(()=>{});
  const cleanup=this.disposeRoot=()=>{
   this.perfect?.destroy();this.perfect=undefined;this.sound.stop();
   this.hud.modalDisposers.delete(cleanup);this.die?.destroy();this.die=undefined;this.reveal=undefined;this.root=undefined;this.disposeRoot=undefined;
  };
  this.hud.modalDisposers.add(cleanup);
  const active=()=>this.root===root&&isValid(root,true);
  const mount=(assets:TreasureDieAssets)=>{
   if(!active())return;
   this.die=motion.batch?new D20BatchStage(this.hud,host,assets,w,h,u,motion.batch,crest):motion.second===undefined
    ?new TreasureDie(host,assets,w,h,u,motion.side,motion.timing?.rollMs??ROLL_MOTION_MS)
    :new D20PairStage(this.hud,host,assets,u,motion.score,motion.second,motion.third,motion.lucky,crest);
   this.die.draw(motion.score,motion.finished?this.die.duration:motion.elapsed);
   const faces=this.die instanceof TreasureDie?(motion.score===20?[{holder:host,die:this.die}]:[]):this.die.perfectFaces;
   if(faces.length){
    const start=D20Reveal.start(this.die.duration,motion.batch,motion.second);
    this.perfect=new D20Perfect(this.hud,faces,caption,!!motion.batch,!!crest||!!motion.lucky,start);
    if(this.effect)this.perfect.attach(this.effect);
   }
   if(!motion.started){
    motion.started=true;
    if(motion.finished)motion.still=true;
    else this.sound.roll(root,throwSound(!!motion.timing,motion.batch,motion.second,motion.third));
   }
   this.showPerfect(motion);
   if(motion.finished&&reveal)reveal.active=true;
  };
  const fallback=(error:unknown)=>{
   if(!active())return;
   this.report(error);
   const value=this.hud.text(host,motion.batch?'':String(Math.max(motion.score,motion.second??0,motion.third??0)),0,-h*.055,w,68*u,C.goldLight,100*u);
   value.node.name='D20Fallback';value.horizontalAlign=Label.HorizontalAlign.CENTER;applyRpgFont(value);
   motion.finished=true;if(reveal)reveal.active=true;
  };
  if(this.assets){try{mount(this.assets);}catch(error){fallback(error);}}
  else void this.prepare().then(mount).catch(fallback);
 }

 private showPerfect(motion:Motion){
  const perfect=this.perfect;
  if(!perfect||perfect.complete)return;
  const age=motion.still?D20Reveal.end:motion.elapsed-perfect.start;
  if(age<0)return;
  perfect.draw(age);
  if(!motion.announced&&this.root){
   motion.announced=true;
   this.sound.perfect(this.root);
  }
 }
 update(dt:number){
  const die=this.die,motion=this.motion;if(!die||!motion)return;
  if(motion.finished&&(!this.perfect||this.perfect.complete))return;
  const settled=!motion.batch&&motion.second===undefined?(motion.timing?.settledMs??RESULT_PAUSE_MS):0;
  const previous=motion.elapsed;motion.elapsed+=1000*dt;
  if(previous<120&&motion.elapsed>=120)this.sound.expire();
  if(previous<die.duration)die.draw(motion.score,Math.min(motion.elapsed,die.duration));
  this.showPerfect(motion);
  // Only the opening tutorial auto-advances. Interactive rolls keep the original button timing.
  if(!this.reveal&&this.perfect&&!this.perfect.complete)return;
  if(!motion.finished&&motion.elapsed>=die.duration+settled){motion.finished=true;if(this.reveal)this.reveal.active=true;}
 }
 clear(){this.disposeRoot?.();this.motion=undefined;}
 destroy(){
  this.destroyed=true;this.clear();this.sound.destroy();this.effect?.decRef();this.effect=undefined;this.assets?.carving.decRef();this.assets?.effect.decRef();this.assets=undefined;
 }
}
