import {AudioClip,AudioSource,Node} from 'cc';
import {gameResources} from '../../shared/assets/GameResources';

export function throwSound(custom:boolean,batch?:number[][],second?:number,third?:number){
 if(batch)return batch.some(r=>r.length>1)?'dice-lucky-batch':'dice-batch';
 if(third!==undefined)return 'dice-triple';
 if(second!==undefined)return 'dice-pair';
 return custom?'dice-boss':'dice';
}

/** Load with the die, never wait for sound to unlock the result. */
export class D20Sound {
 private readonly clips=new Map<string,AudioClip>();
 private readonly pending=new Set<string>();
 private source?:AudioSource;
 private waiting?:string;
 private destroyed=false;
 preload(id:string){
  if(this.clips.has(id)||this.pending.has(id))return;
  this.pending.add(id);
  gameResources.load('audio/'+id,AudioClip,(error,clip)=>{
   this.pending.delete(id);
   if(error||this.destroyed)return;
   clip.addRef();this.clips.set(id,clip);
   if(this.waiting===id&&this.source?.isValid){
    this.waiting=undefined;this.source.clip=clip;this.source.play();
   }
  });
 }
 roll(host:Node,id:string){
  this.stop();
  const source=this.source=host.addComponent(AudioSource);
  source.playOnAwake=false;source.volume=.35;
  const clip=this.clips.get(id);
  if(clip){source.clip=clip;source.play();}
  else this.waiting=id;
 }
 perfect(host:Node){
  const clip=this.clips.get('dice-perfect');
  if(!clip)return;
  const source=this.source??=host.addComponent(AudioSource);
  source.playOneShot(clip,.35);
 }
 expire(){this.waiting=undefined;}
 stop(){
  this.expire();
  if(this.source?.isValid){this.source.stop();this.source.destroy();}
  this.source=undefined;
 }
 destroy(){
  this.destroyed=true;this.stop();
  for(const clip of this.clips.values())clip.decRef();
  this.clips.clear();
 }
}
