import {Color,Node,UIOpacity} from 'cc';
import type {Hud} from '../../app/Hud';
import {UiSkin} from '../../shared/ui/UiSkin';
import {DieFinish,DieSheet,TreasureDie,TREASURE_ART,type TreasureDieAssets} from '../../treasure/runtime/TreasureDie';
import {D20Motion as M,D20Reveal} from './D20Motion';

/** One position per chest, in the same order as the receipt. Never draw a new result. */
export class D20BatchStage {
 readonly duration:number;
 private readonly sheet:DieSheet;
 private readonly groups;
 private readonly glint;
 private readonly rollMs:number;
 get perfectFaces(){return this.groups.flatMap(group=>group.faces.filter(face=>face.kept&&face.score===20));}

 constructor(hud:Hud,host:Node,assets:TreasureDieAssets,w:number,h:number,u:number,batch:readonly number[][],crest?:Node){
  const count=batch.length,cols=count<=5?count:Math.ceil(count/2),rows=Math.ceil(count/cols);
  const paired=batch.some(rolls=>rolls.length===2);
  this.rollMs=paired?M.pair:1560;
  this.duration=(paired?M.pairSettled:this.rollMs+D20Reveal.batchPause)+(count-1)*D20Reveal.stagger;
  this.sheet=new DieSheet(host,assets,batch.reduce((sum,rolls)=>sum+rolls.length,0));
  const pitch=Math.min(w/cols,paired?254*u:186*u),rowH=h/rows;
  const radius=Math.min(69*u,pitch*.38,rowH*.39),small=Math.min(radius,pitch*.202,rowH*.31);
  const art=(parent:Node,id:string,width:number,height:number)=>UiSkin.sprite(parent,TREASURE_ART+id,width,height);
  if(paired&&crest){
   this.glint=art(crest,'choice-star',20*u,20*u);
   this.glint.node.setPosition(6*u,15*u);
  }
  let slot=0;
  this.groups=batch.map((rolls,i)=>{
   const row=Math.floor(i/cols),n=Math.min(cols,count-row*cols);
   const x=(i%cols-(n-1)/2)*pitch,y=((rows-1)/2-row)*rowH;
   const root=hud.node('ChestRoll'+i,host,x,y,pitch,rowH);
   const winner=rolls.indexOf(Math.max(...rolls));
   const faces=rolls.map((score,index)=>{
    const holder=hud.node('ChestFace'+index,root,0,0,pitch,rowH);
    const opacity=holder.addComponent(UIOpacity);
    const die=new TreasureDie(holder,assets,330,260,1,row%2?-1:1,this.rollMs,slot++,index?DieFinish.Silver:DieFinish.Gold,this.sheet);
    return {die,score,holder,opacity,kept:index===winner,side:index?1:-1};
   });
   const group={faces,radius,small,delay:D20Reveal.stagger*i};
   if(rolls.length!==2||!crest)return {...group,highlight:undefined};
   const {holder,die}=faces[winner];
   const light=art(holder,'choice-light',die.radius*3.9,die.radius*3.2);
   light.node.setSiblingIndex(0);
   // The holder follows the winner through its pulse, lift and move to center.
   const star=art(holder,'choice-star',die.radius,die.radius);
   star.node.setPosition(0,die.settledBottom);
   return {...group,highlight:{star,light}};
  });
 }
 draw(_score:number,elapsed:number){
  const ms=Math.min(elapsed,this.duration);
  if(this.glint)this.glint.color=new Color(255,248,209,Math.round(255*Math.sin(Math.PI*M.compare(ms,true).choice)));
  for(const group of this.groups){
   const {faces,radius,small,highlight,delay}=group,t=Math.max(0,ms-delay);
   for(const face of faces){
    const p=faces.length===2?M.compare(t,face.kept):undefined;
    const r=p?small+(radius-small)*p.move:radius;
    const x=p?face.side*small*1.14*p.offset:0;
    const lift=p?p.lift*r/75:0;
    // Compute the contact and tumble in the original single-die coordinates.
    const scale=r/face.die.radius*(p?.scale??1);
    face.holder.setScale(scale,scale,1);
    face.holder.setPosition(x,lift+8*scale);
    face.opacity.opacity=Math.round(255*(p?.opacity??1));
    const choice=face.kept?highlight:undefined;
    face.die.draw(face.score,Math.min(t,this.rollMs),choice?p?.sweep:0);
    if(!choice||!p)continue;
    choice.light.color=new Color(255,195,102,Math.round(220*p.glow));
    choice.star.color=new Color(255,233,170,Math.round(255*p.glow));
   }
  }
  this.sheet.draw(ms>=this.duration);
 }
 destroy(){
  for(const group of this.groups)for(const face of group.faces)face.die.destroy();
  this.sheet.destroy();
 }
}
