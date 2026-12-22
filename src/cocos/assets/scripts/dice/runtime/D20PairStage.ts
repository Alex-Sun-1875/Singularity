import {Color,Node,UIOpacity} from 'cc';
import type {Hud} from '../../app/Hud';
import {UiSkin} from '../../shared/ui/UiSkin';
import {DieFinish,TreasureDie,TREASURE_ART,type TreasureDieAssets} from '../../treasure/runtime/TreasureDie';
import {D20Motion as M} from './D20Motion';

/** Two or three committed faces. Each renders once at rest, then its UI parent moves. */
export class D20PairStage {
 readonly duration=M.pairSettled;
 private readonly sides;
 private readonly winner;
 get perfectFaces(){return this.winner.face===20?[this.winner]:[];}
 private readonly highlight;
 private frozen=false;
 private sweep=0;

 constructor(hud:Hud,host:Node,assets:TreasureDieAssets,private readonly u:number,gold:number,second:number,third?:number,lucky=true,crest?:Node){
  // Bounty rolls are ordered base, optional legendary bonus, optional lucky ring.
  const faces=third===undefined?[gold,second]:[gold,second,third];
  const finishes=[DieFinish.Gold,third!==undefined||!lucky?DieFinish.Purple:DieFinish.Silver,DieFinish.Silver];
  const winner=faces.indexOf(Math.max(...faces)),finish=finishes[winner];
  this.sides=faces.map((face,i)=>{
   const side=i===0?1:-1;
   const root=hud.node('D20Side'+i,host,0,0,380*u,300*u);
   const holder=hud.node('D20Face',root,0,18*u,476*u,304*u);
   const opacity=root.addComponent(UIOpacity);
   const die=new TreasureDie(holder,assets,476*u,304*u,u,side,M.pair,i,finishes[i]);
   return {root,holder,opacity,die,face,offset:(i-(faces.length-1)/2)*(faces.length===3?1.72:2)};
  });
  this.winner=this.sides[winner];
  // A legendary bounty can compare two dice without a lucky ring.
  if(!lucky)return;
  const tint=finish===DieFinish.Purple?new Color(192,143,255):finish===DieFinish.Silver?new Color(222,222,226):new Color(255,172,47);
  const art=(root:Node,id:string,w:number,h:number)=>UiSkin.sprite(root,TREASURE_ART+id,w*u,h*u);
  const light=art(this.winner.root,'choice-light',350,286);
  light.node.setSiblingIndex(0);
  const sparks=[[-65,37,26],[65,-37,21],[71,41,14],[-79,-11,12],[-52,52,10],[76,6,9]].map(([x,y,size])=>
   ({sprite:art(this.winner.root,'choice-star',size,size),x,y}));
  const marker=hud.node('D20Selected',host,0,0,124*u,22*u);
  art(marker,'choice-light',128,2).color=new Color(255,216,144);
  art(marker,'choice-star',30,30).color=new Color(255,229,169);
  const glint=art(crest??host,'choice-star',crest?18:24,crest?18:24);
  glint.node.setPosition(Math.sign(this.winner.offset)*6*u,(crest?15:162)*u);
  this.highlight={tint,light,sparks,marker,glint};
 }

 draw(gold:number,ms:number){
  const u=this.u;
  for(const side of this.sides){
   const kept=side===this.winner,p=M.compare(ms,kept);
   const sweep=this.highlight?p.sweep:0;
   if(!this.frozen||kept&&sweep!==this.sweep){
    side.die.draw(side.face,Math.min(ms,M.pair),sweep);
    if(kept)this.sweep=sweep;
   }
   const x=side.offset*M.spacing*p.offset*u;
   side.root.setPosition(x,p.lift*u);
   const scale=p.scale*(this.sides.length===3?.79+.21*p.move:1);
   side.root.setScale(scale,scale,1);
   side.opacity.opacity=Math.round(255*p.opacity);
   if(!kept||!this.highlight)continue;
   const {tint,light,glint,marker,sparks}=this.highlight;
   light.color=new Color(tint.r,tint.g,tint.b,Math.round(255*p.glow));
   glint.color=new Color(255,248,210,Math.round(255*Math.sin(Math.PI*p.choice)));
   marker.active=p.glow>0;
   marker.setPosition(x,-(95-7*p.move)*u);
   const markerScale=Math.min(1,p.choice*2.6)*(1-.25*p.move);
   marker.setScale(markerScale,markerScale,1);
   sparks.forEach(({sprite,x,y},index)=>{
    const flash=.74+.26*Math.sin(ms*.015+index*2);
    sprite.color=new Color(255,249,226,Math.round(255*p.glow*flash));
    sprite.node.setPosition(x*u,(y+(index>2?12*p.choice:0))*u);
   });
  }
  this.frozen=ms>=M.pair;
 }
 destroy(){for(const side of this.sides)side.die.destroy();}
}
