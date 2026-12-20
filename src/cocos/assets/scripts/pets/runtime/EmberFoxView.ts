import {AnimationClip,AnimationState,instantiate,Node,Prefab,SkeletalAnimation} from 'cc';
import type {Point} from '../../core/Contracts';
import {gameResources} from '../../shared/assets/GameResources';

const PATH='actors/companions/ember-fox/ember-fox';
const motions=['idle','trot','run','pounce'] as const;
type Motion=typeof motions[number];

/** One rig for escorts and deployed foxes. Only simulation time advances a pose. */
export class EmberFoxView {
 private prefab?:Prefab;
 private animation?:SkeletalAnimation;
 private clips=new Map<Motion,AnimationClip>();
 private state?:AnimationState;
 private motion?:Motion;
 private lastTime=-1;
 private lastX=0;
 private lastZ=0;
 private frame=-1;
 private cycle=0;
 private strike=-Infinity;
 private disposed=false;

 constructor(private root:Node,fallback:()=>void){
  gameResources.load(PATH,Prefab,(error,prefab)=>{
   if(this.disposed||!root.isValid)return;
   let model:Node|undefined;
   try{
    if(error||!prefab)throw error??new Error('Missing Ember Fox prefab');
    model=instantiate(prefab);
    const rig=model.getComponent(SkeletalAnimation)??model.getComponentInChildren(SkeletalAnimation);
    if(!rig)throw new Error('Missing Ember Fox skeleton');
    for(const name of motions){
     const clip=rig.clips.find(c=>c?.name.split('|').pop()===name);
     if(!clip)throw new Error('Missing Ember Fox clip '+name);
     this.clips.set(name,clip);
    }
    rig.playOnLoad=false;
    rig.useBakedAnimation=true;
    root.addChild(model);
    prefab.addRef();this.prefab=prefab;
    this.animation=rig;
   }catch(reason){
    model?.destroy();
    console.warn('[EmberFox] Using simple companion',reason);
    fallback();
   }
  });
 }
 pounce(time:number){this.strike=time;}
 update(at:Point,time:number,moving:boolean){
  const rig=this.animation;
  if(!rig||time===this.lastTime)return;
  const dt=this.lastTime<0?0:Math.min(.15,Math.max(0,time-this.lastTime));
  const distance=Math.hypot(at.x-this.lastX,at.z-this.lastZ);
  const speed=dt>0&&distance<1?distance/dt:0;
  this.lastTime=time;this.lastX=at.x;this.lastZ=at.z;
  const elapsed=time-this.strike;
  const attacking=elapsed>=0&&elapsed<this.clips.get('pounce')!.duration;
  const motion:Motion=attacking?'pounce':!moving?'idle':speed>(this.motion==='run'?2.2:2.8)?'run':'trot';
  const clip=this.clips.get(motion)!;
  if(this.motion!==motion){
   this.motion=motion;
   this.cycle=0;this.frame=-1;
   rig.play(clip.name);
   this.state=rig.getState(clip.name);
   this.state.speed=0;
  }
  // Resample only when the baked pose changes. Pauses and slow motion use
  // the same clock as the triggering hit and never award additional hits.
  const rate=motion==='idle'?1:Math.min(1.7,Math.max(.7,speed/(motion==='run'?3.6:1.65)));
  this.cycle=attacking?elapsed:(this.cycle+dt*rate)%clip.duration;
  const frame=Math.floor(this.cycle*clip.sample);
  if(this.state&&frame!==this.frame){
   this.frame=frame;
   this.state.time=this.cycle;
   this.state.sample();
  }
 }
 destroy(){
  this.disposed=true;
  this.prefab?.decRef();
  this.prefab=undefined;this.animation=undefined;this.state=undefined;
  this.clips.clear();
 }
}
