import {AudioClip,AudioSource,Node} from 'cc';
import {gameResources} from '../../shared/assets/GameResources';
import type {KeyValueStore} from '../../persistence/common/SaveStore';

const PREFERENCE='sword-and-fire.music.v1';
const TRACK='audio/music/first-light-road';
const NORMAL_VOLUME=.28;
const QUIET_VOLUME=.13;
const FADE_SECONDS=1.5;

/** One continuous score follows the player through exploration and combat. */
export class BackgroundMusic {
 private readonly source:AudioSource;
 private clip:AudioClip|undefined;
 private requested=false;
 private loading=false;
 private disposed=false;
 private suspended=false;
 private allowed=false;
 private playing=false;
 private volume=0;
 enabled=true;
 failed=false;

 constructor(parent:Node,private readonly store:KeyValueStore,private readonly changed:()=>void){
  const node=new Node('BackgroundMusic');
  parent.addChild(node);
  this.source=node.addComponent(AudioSource);
  this.source.playOnAwake=false;
  this.source.loop=true;
  this.source.volume=0;
  try{this.enabled=this.store.getItem(PREFERENCE)!=='off';}catch{ /* Keep the default if preference storage fails. */ }
 }

 start():void{this.requested=true;this.gesture();}

 /** Cocos can use real input to unlock audio on mobile browsers. */
 gesture():void{
  if(this.disposed||!this.requested||!this.enabled||this.suspended)return;
  this.load();
  if(this.allowed)this.play();
 }

 toggle():void{
  if(this.failed){this.failed=false;this.enabled=true;}
  else this.enabled=!this.enabled;
  if(this.enabled)this.gesture();else this.pause();
  try{this.store.setItem(PREFERENCE,this.enabled?'on':'off');}catch{ /* Apply the choice for this session. */ }
  this.changed();
 }

 get label():string{return this.failed?'背景音乐：载入失败，点击重试':`背景音乐：${this.enabled?'开':'关'}`;}

 setSuspended(value:boolean):void{
  if(this.disposed)return;
  this.suspended=value;
  if(value){this.allowed=false;this.pause();}
  else this.gesture();
 }

 update(dt:number,allowed:boolean,quiet:boolean):void{
  if(this.disposed)return;
  this.allowed=allowed;
  if(!allowed||!this.requested||!this.enabled||this.suspended){this.pause();return;}
  this.load();
  if(!this.clip)return;
  this.play();
  const target=quiet?QUIET_VOLUME:NORMAL_VOLUME;
  const step=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.25))*NORMAL_VOLUME/FADE_SECONDS;
  const difference=target-this.volume;
  this.setVolume(Math.abs(difference)<=step?target:this.volume+Math.sign(difference)*step);
 }

 /** Read-only playback diagnostics for browser and device checks. */
 inspect(){
  return {path:TRACK,enabled:this.enabled,failed:this.failed,loaded:!!this.clip,loading:this.loading,
   requested:this.requested,suspended:this.suspended,playing:this.source.playing,volume:this.volume,
   currentTime:this.source.currentTime,duration:this.source.duration,loop:this.source.loop};
 }

 private load():void{
  if(this.clip||this.loading||this.failed)return;
  this.loading=true;
  gameResources.load(TRACK,AudioClip,(error,clip)=>{
   this.loading=false;
   if(this.disposed)return;
   if(error||!clip){
    this.failed=true;
    console.warn('[Music] Background track unavailable.');
    this.changed();
    return;
   }
   clip.addRef();
   this.clip=clip;
   this.source.clip=clip;
   this.gesture();
  });
 }

 private play():void{
  if(!this.clip||this.playing)return;
  // Cocos resumes a paused player but restarts an already playing source.
  if(!this.source.playing)this.source.play();
  this.playing=true;
 }

 private pause():void{
  if(this.playing||this.source.playing)this.source.pause();
  this.playing=false;
  this.setVolume(0);
 }

 private setVolume(value:number):void{
  if(value===this.volume)return;
  this.source.volume=value;
  this.volume=value;
 }

 dispose():void{
  if(this.disposed)return;
  this.disposed=true;
  this.source.stop();
  this.source.clip=null;
  this.clip?.decRef();
  this.clip=undefined;
  this.source.node.destroy();
 }
}
