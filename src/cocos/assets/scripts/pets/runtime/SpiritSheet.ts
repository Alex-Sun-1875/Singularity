import {Button,Color,isValid,Label,Node,Rect,Size,Sprite,SpriteFrame} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {SPIRIT_BESTIARY as entries,type SpiritEntry} from '../../data/pets/SpiritBestiary';
import {SPIRIT_ROWS} from '../../data/tables/Balance';
import {SPIRIT_ART} from './SpiritArt';
import {FrameCache} from '../../shared/assets/FrameCache';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {spiritContract,spiritRank} from '../common/SpiritContract';
import {spiritLabels as L,spiritNotes,spiritText as t} from '../locales/SpiritBestiaryText';

export const book='spirit-bestiary';
export const name=(entry:SpiritEntry)=>spiritNotes[entry.id].name;
const tierColors={1:'text.normal',2:'quality.fine',3:'quality.rare',4:'quality.epic',5:'quality.legendary'} as const;
export const spiritTone=(entry:SpiritEntry)=>tierColors[entry.stars];
export const tierColor=(entry:SpiritEntry)=>F.color(spiritTone(entry));
const frames=new FrameCache();
type Art='portrait'|'ready'|'scene';
export const SPIRIT_PORTRAITS='portraits/spirit-bestiary-v1';

// Crop the source rectangle instead of distorting the art or creating a mask per card.
async function paint(sprite:Sprite,e:SpiritEntry,aspect:number,mode:Art){
 const owner=sprite.node,wide=e.stars===1&&mode!=='portrait';
 const path=wide?'portraits/spirit-'+e.id+'-'+mode:SPIRIT_PORTRAITS;
 const sheet=await UiSkin.frame(path,0,owner);
 if(!isValid(owner,true))return;
 const key=path+':'+e.id+':'+aspect.toFixed(4);
 const frame=await frames.get(key,owner,()=>{
  const tile=sheet.rect.width/4,sw=wide?sheet.rect.width:tile-4,sh=wide?sheet.rect.height:tile-4;
  const w=Math.min(sw,sh*aspect),h=Math.min(sh,sw/aspect);
  // Several profiles look right. Keep the muzzle in frame on tall cards.
  const bias=wide?.50:['fox','calico','lion','monkey','eagle','unicorn','phoenix','panda'].includes(e.id)?.80:.5;
  const x=(wide?0:e.tile%4*tile+2)+(sw-w)*bias;
  const y=(wide?0:Math.floor(e.tile/4)*tile+2)+(sh-h)*(wide?.45:.27);
  const f=new SpriteFrame();
  f.reset({texture:sheet.texture,rect:new Rect(x,y,w,h),originalSize:new Size(w,h)});f.packable=false;
  return f;
 });
 if(isValid(owner,true))sprite.spriteFrame=frame;
}
function art(node:Node,e:SpiritEntry,w:number,h:number,mode:Art){
 const image=node.addComponent(Sprite);image.sizeMode=Sprite.SizeMode.CUSTOM;
 const ready=paint(image,e,w/h,mode).catch(error=>{
  if(!isValid(node,true))return;
  if(mode!=='portrait'&&e.stars===1)return paint(image,e,w/h,'portrait').catch(err=>console.warn('[SpiritPortrait]',err));
  else console.warn('[SpiritPortrait]',error);
 });
 return {image,ready};
}
export function spiritPortrait(hud:Hud,entry:SpiritEntry){
 return (parent:Node,size:number)=>{
  const node=hud.node('SpiritPortrait',parent,0,0,size,size);
  return art(node,entry,size,size,'portrait').ready;
 };
}
export type SpiritFilter='all'|'attack'|'guard'|'owned'|'ready'|'train';
type Browse={current:SpiritEntry;filter:SpiritFilter;offset:number;compact?:boolean};
const views=new WeakMap<GameSession,Browse>();
export function browsing(game:GameSession){
 let view=views.get(game);
 if(!view){view={current:entries[0],filter:'all',offset:0};views.set(game,view);}
 return view;
}
const align=Label.HorizontalAlign;
export class SpiritSheet extends RpgPanel {
 readonly u=this.hit/48;
 readonly W=this.width-4*this.gap;
 readonly left=-this.W/2;
 readonly bottom=this.bodyBottom+this.gap;
 readonly top=this.bodyTop-2*this.u;
 readonly H=this.top-this.bottom;
 readonly mid=(this.top+this.bottom)/2;
 readonly rev=this.game.state.revision;
 readonly collection=this.game.state.spirits;
 readonly browse=browsing(this.game);
 readonly headRight=Math.min(this.width/2-this.hit-2*this.gap,
  GoldPanelHeader.contentRight(this.hud,this.panel.parent!.position,this.headerY,this.hit,this.gap));
 readonly headLeft=-this.width/2+this.hit+2*this.gap;
 constructor(hud:Hud,game:GameSession,back?:string){
  super(hud,game,'catalog','SpiritBestiary',true,'',false,false,back);
 }
 page(kind:string,e:SpiritEntry){return 'spirit-page:'+kind+':'+e.id+':'+this.rev;}
 target(e:SpiritEntry){
  return this.page(spiritContract(e,this.collection).owned?'train':'fuse',e);
 }
 line(parent:Node,value:string,x:number,y:number,w:number,size=15,color=C.ink,where:'center'|'left'|'right'='center'){
  const l=this.text(parent,value,x,y,Math.max(1,w),size*1.42*this.u,color,size*this.u);
  l.horizontalAlign=where==='center'?align.CENTER:where==='left'?align.LEFT:align.RIGHT;
  l.overflow=Label.Overflow.SHRINK;l.enableWrapText=false;return l;
 }
 box(parent:Node,key:string,x:number,y:number,w:number,h:number,color:Color,r=0){
  const n=this.hud.node(key,parent,x,y,w,h),g=n.addComponent(CompactGraphics);
  g.fillColor=color;
  if(r)g.roundRect(-w/2,-h/2,w,h,r*this.u);else g.rect(-w/2,-h/2,w,h);
  g.fill();return n;
 }
 touch(parent:Node,key:string,x:number,y:number,w:number,h:number,run?:()=>void,feedbackHeight=h){
  const n=this.hud.node(key,parent,x,y,w,h),b=n.addComponent(Button);
  b.transition=Button.Transition.NONE;
  n.on(Button.EventType.CLICK,()=>run?run():this.hud.actions.click(key));
  this.feedback(n,w,feedbackHeight);return n;
 }
 action(label:string,x:number,y:number,w:number,key:string,primary=false,enabled=true,run?:()=>void){
  return this.button(this.panel,label,x,y,w,key,enabled,false,this.hit,run,primary?'primary':'footer');
 }
 tabs(items:[string,string][],selected:number,start=this.headLeft,end=this.headRight){
  const {u,hit,gap,headerY,panel}=this;
  const step=Math.min(125*u,(end-start+gap)/items.length),w=step-gap;
  const center=Math.max(start+(step*items.length-gap)/2,Math.min(0,end-(step*items.length-gap)/2));
  items.forEach(([title,key],i)=>{
   const n=this.touch(panel,key,center+step*(i-(items.length-1)/2),headerY,w,hit,selected===i?()=>{}:undefined);
   this.line(n,title,0,4*u,w,17,i===selected?C.goldLight:C.ink);
   if(selected===i)P.art(this,n,'active',0,-16*u,Math.min(w,101*u)/this.scale,8*u/this.scale);
  });
 }
 heading(text:string){
  this.line(this.panel,text,(this.headLeft+this.headRight)/2,this.headerY+4*this.u,this.headRight-this.headLeft,20,C.goldLight);
 }
 photo(parent:Node,e:SpiritEntry,x:number,y:number,w:number,h:number,mode:Art='portrait'){
  return art(this.hud.node('SpiritPortrait',parent,x,y,w,h),e,w,h,mode).image;
 }
 skin(id:keyof typeof SPIRIT_ART,parent:Node,x:number,y:number,w:number,h:number,tint:Color=Color.WHITE){
  const node=this.hud.node('SpiritArt:'+id,parent,x,y,w,h),s=node.addComponent(Sprite);
  s.sizeMode=Sprite.SizeMode.CUSTOM;s.color=tint;
  const key='album:'+id,ready=frames.getReady(key,node);
  if(ready)s.spriteFrame=ready;
  else void UiSkin.frame('ui/quiet-bronze/spirit-cards-v3',0,node).then(sheet=>{
   if(!isValid(node,true))return;
   const [sx,sy,sw,sh]=SPIRIT_ART[id];
   return frames.get(key,node,()=>{
    const f=new SpriteFrame();f.reset({texture:sheet.texture,rect:new Rect(sx,sy,sw,sh),originalSize:new Size(sw,sh)});
    f.packable=false;return f;
   });
  }).then(frame=>{if(frame&&isValid(node,true))s.spriteFrame=frame;}).catch(error=>{
   if(isValid(node,true))console.warn('[SpiritArt]',error);
  });
  return s;
 }
 starLine(parent:Node,e:SpiritEntry,x:number,y:number,size:number){
  const rank=spiritRank(e,this.collection),d=size*this.u;
  for(let i=0;i<SPIRIT_ROWS.length;i++){
   const dx=(i-(SPIRIT_ROWS.length-1)/2)*d*.92;
   this.skin(i<rank?'star':'outline',parent,x+dx,y,d,d);
  }
 }
 meter(parent:Node,x:number,y:number,w:number,h:number,amount:number,goal:number){
  const p=Math.min(1,amount/Math.max(1,goal)),u=this.u;
  const n=this.box(parent,'Progress',x,y,w,h,new Color(148,111,62),2);
  this.box(n,'Groove',0,0,w-u*1.5,h-u*1.5,C.dark,1);
  const length=(w-3*u)*p;
  if(p>0)this.skin('meter',n,-w/2+1.5*u+length/2,0,length,h-3*u);
  if(p>0)this.skin('sun',n,-w/2+1.5*u+length,0,15*u,14*u);
 }
 // Keep the illustration near-square and let the footer absorb extra card height.
 cover(n:Node,e:SpiritEntry,w:number,h:number,footer=0){
  const {u}=this,iw=w-4*u,ih=Math.min(h-4*u-footer,iw*1.13);
  const top=h/2-2*u;
  this.box(n,'Matte',0,0,w-2*u,h-2*u,C.background);
  this.photo(n,e,0,top-ih/2,iw,ih);
  this.skin('night',n,0,top-ih*.83,iw,ih*.34);
  this.cardFrame(n,e,w,h);
 }
 cardFrame(n:Node,e:SpiritEntry,w:number,h:number){
  this.skin('trim',n,0,0,w,h);
  this.skin('inlay',n,0,0,w,h,tierColor(e));
 }
 // Shared portrait, gradient, rank and class crest for the album, reserves and trade.
 card(n:Node,e:SpiritEntry,w:number,h:number,layout:'album'|'compact'|'standby',banner?:[string,'jade'|'blue'|'banner']){
  const {u}=this,k=Math.min(u,w/110,h/170);
  const compact=layout==='compact',standby=layout==='standby';
  this.cover(n,e,w,h,standby?62*k:0);
  const crest=compact?Math.min(24*u,w*.29):Math.min(38*u,w*.26);
  this.skin(e.role,n,-w/2+crest*.60,h/2-crest*.6,crest,crest);
  if(banner){
   const bw=Math.min(w-crest-9*u,(banner[0].length*14+20)*u);
   const bx=w/2-bw/2-2*u,by=h/2-20*u;
   const plate=this.skin(banner[1],n,bx,by,bw,Math.min(25*u,h*.16));
   plate.node.angle=180;
   this.line(n,banner[0],bx+3*u,by,bw-10*u,13,C.ink);
  }
  const title=compact?Math.min(16,w/u/3.6):Math.min(21,w/u/5);
  // Anchor the name above the same five star slots in both layouts.
  const sy=compact?-h*.414:-h/2+(standby?50:54)*k;
  const ty=sy+(compact?h*.144:(standby?22:24)*k);
  this.line(n,name(e),0,ty,w-6*u,title,tierColor(e)).isBold=true;
  this.starLine(n,e,0,sy,Math.min(compact?14:17,w/u/SPIRIT_ROWS.length));
 }
 // Leave the shared panel surface visible beside the portrait.
 hero(e:SpiritEntry,right:number,mode:Art,button?:[string,string]){
  const {panel,u,hit,gap}=this,l=-this.width/2+6*u,top=this.height/2-49*u,b=-this.height/2+6*u;
  const w=right-l,h=top-b,cy=b+h/2;
  this.photo(panel,e,l+w/2,cy,w,h,mode);
  this.skin('night',panel,l+w/2,b+h*.25,w,h*.50);
  this.skin('night',panel,l+w/2,b+h*.135,w,h*.27);
  P.separator(this,panel,right,cy,h/this.scale);
  const px=l+18*u,words=name(e),titleW=words.length*32*u;
  const bw=Math.min(116*u,w*.36);
  const tw=w-36*u-(button?bw+gap:0),titleY=b+64*u;
  this.line(panel,words,px+titleW/2,titleY,titleW,30,tierColor(e),'left').isBold=true;
  this.starLine(panel,e,px+titleW+8*u+SPIRIT_ROWS.length*8.5*u,titleY,18);
  this.skin(e.role,panel,px+10*u,b+24*u,22*u,22*u);
  this.line(panel,L.tiers[e.stars-1]+'  ·  '+t(e.role),px+tw/2+14*u,b+24*u,tw-27*u,14,C.ink,'left');
  if(button)this.action(button[0],right-bw/2-12*u,b+hit/2+6*u,bw,button[1]);
 }
}
