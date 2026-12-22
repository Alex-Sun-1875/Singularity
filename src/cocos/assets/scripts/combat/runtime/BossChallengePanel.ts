import {BlockInputEvents,ButtonComponent as Button,Color,isValid,Label,Node,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {BOSS_BOXES,BOSS_DAMAGE,BOSS_DROPS,DIFFICULTIES,bossChances,type Difficulty} from '../../data/treasure/BossChests';
import {mainStoryBoss,MAIN_STORY_BOSSES} from '../../data/chapters/MainStoryBosses';
import {AREAS} from '../../data/world/WorldData';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../../data/campaign/Campaign';
import {CHEST_GRADES} from '../../data/treasure/BountyChests';
import {mercenaryText} from '../../journey/locales/MercenaryText';
import {unlockedDifficulty,victories} from '../../treasure/common/BossVault';
import {chestArt} from '../../treasure/runtime/ChestArt';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {ModalHudCover} from '../../shared/ui/ModalHudCover';
import {DoubleGoldFrame} from '../../shared/ui/DoubleGoldFrame';
import {rewardSurface} from '../../shared/ui/RewardPanel';
import {challengeBadge,rewardArt} from '../../shared/ui/RewardAtlas';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {UiSkin} from '../../shared/ui/UiSkin';
import {challengeText as t,difficultyText} from '../locales/BossChallengeText';

const hex=(c:string)=>new Color().fromHEX(c);
export const gold=hex('#ffda8c'),ink=hex('#fff0d2'),muted=hex('#d7c4a6');
const tones=['#badca7','#ffc181','#e7bbff'].map(hex);
export const gradeColors=['#d5c2a4','#f0e3cc','#a1d898','#96cfff','#dbafff','#ffd381'].map(hex);
export const chiefName=(id:string)=>(CAMPAIGN_ENEMY_TEMPLATES[id]?.name??id).split('·').pop()!;
export const grade=(tier:number)=>['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'][tier]+' · '+mercenaryText(CHEST_GRADES[tier-1]);

/** Top-left logical coordinates within the safe landscape area. */
export class ChallengeSheet {
 readonly u:number;
 readonly hit:number;
 readonly root:Node;
 readonly panel:Node;
 constructor(readonly hud:Hud,readonly width:number,readonly height:number,name:string){
  hud.clearModal();hud.modal.setSiblingIndex(hud.root.children.length-1);
  const safe=sys.getSafeAreaRect(false),w=hud.width,h=hud.height;
  const l=Math.max(0,safe.x),r=Math.min(w,safe.x+safe.width),a=Math.max(0,safe.y),b=Math.min(h,safe.y+safe.height);
  const u=this.u=Math.min(hud.uiUnit,(r-l-16*hud.uiUnit)/width,(b-a-12*hud.uiUnit)/height);
  this.hit=Math.max(48,hud.touchTargetSize/u);
  const root=this.root=hud.node('ChallengeVeil',hud.modal,0,0,w,h);
  root.addComponent(ModalHudCover).concealHud(hud);root.addComponent(BlockInputEvents);
  const g=root.addComponent(CompactGraphics);g.fillColor=new Color(9,6,5,164);g.rect(-w/2,-h/2,w,h);g.fill();
  this.panel=hud.node(name,root,(l+r-w)/2,(a+b-h)/2,width*u,height*u);
  rewardSurface(this.panel,width*u,height*u,u);
 }
 x(n:number){return (n-this.width/2)*this.u;}
 y(n:number){return (this.height/2-n)*this.u;}
 node(name:string,x:number,y:number,w:number,h:number,parent=this.panel){
  return this.hud.node(name,parent,this.x(x),this.y(y),w*this.u,h*this.u);
 }
 text(value:string,x:number,y:number,w:number,size:number,color=ink,parent=this.panel){
  const u=this.u,l=this.hud.text(parent,value,this.x(x),this.y(y),w*u,size*u,color,size*u*1.48);
  l.horizontalAlign=Label.HorizontalAlign.CENTER;l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;l.lineHeight=size*1.29*u;
  applyRpgFont(l);l.enableOutline=true;l.outlineWidth=.7*u;l.outlineColor=new Color(18,9,4,216);
  return l;
 }
 image(path:string,x:number,y:number,w:number,h:number,stretch=false){
  const art=UiSkin.sprite(this.panel,path,w*this.u,h*this.u,Color.WHITE,stretch?false:'contain');
  art.node.setPosition(this.x(x),this.y(y));return art;
 }
 line(x:number,y:number,w:number,h:number,color:Color){
  const g=this.node('Rule',x,y,w,h).addComponent(CompactGraphics);
  g.fillColor=color;g.rect(-w*this.u/2,-h*this.u/2,w*this.u,h*this.u);g.fill();
 }
 heading(value:string,x:number,y:number,width:number,span:number,size=16){
  this.text(value,x,y,span,size,gold);
  const lw=(width-span)/2-10;
  for(const dir of [-1,1]){
   const end=x+dir*(span/2+8);
   this.line(end+dir*lw/2,y,lw,.8,hex('#a97235'));
   this.line(end,y,4,4,hex('#d39c4e'));this.panel.children[this.panel.children.length-1].angle=45;
  }
 }
 touch(action:string,x:number,y:number,w:number,h:number){
  const n=this.node('chief:'+action,x,y,w,h);
  n.addComponent(Button).transition=Button.Transition.NONE;
  n.on(Button.EventType.CLICK,()=>{if(this.root.parent&&isValid(this.root,true))this.hud.actions.click('chief:'+action);});
  return n;
 }
 button(action:string,title:string,x:number,y:number,w:number,primary=false,disabled=false,parent=this.panel){
  const u=this.u,n=this.node('chief:'+action,x,y,w,this.hit,parent);
  n.addComponent(GoldMenuButton).configure({width:w*u,height:this.hit*u,unit:u,visualHeight:40*u,fontSize:18*u,pixelScale:.49*u,
   label:title,primary,disabled,ink},()=>{if(this.root.parent&&isValid(this.root,true))this.hud.actions.click('chief:'+action);});
  return n;
 }
 card(x:number,y:number,w:number,h:number,on:boolean){
  const sprite=this.image('ui/quiet-bronze/prep-book-row'+(on?'-selected':'')+'-v8',x,y,w,h,true);
  if(on){
   const g=this.node('ActiveEdge',x,y,w,h).addComponent(CompactGraphics);
   g.strokeColor=gold;g.lineWidth=1.15*this.u;
   g.roundRect(-w*this.u/2,-h*this.u/2,w*this.u,h*this.u,Math.min(h*.22,14)*this.u);g.stroke();
   this.image('ui/quiet-bronze/double-gold-tab-rule-v6',x,y+h/2,69,12);
  }
  return sprite;
 }
 banner(title:string,scene:'castle'|'vault'|'forge'){
  this.image(rewardArt(scene),this.width/2,49,this.width-10,88,true);
  this.text(title,this.width/2,48,this.width-80,33,gold);
 }
 finish(){this.panel.getComponent(DoubleGoldFrame)!.bringBorderToFront();}
}

const scenes=new Map(Object.entries(MAIN_STORY_BOSSES).map(([name,boss])=>[boss.id,'ui/boss-scenes/'+name+'/scene'] as const));

export function showChallenge(hud:Hud,game:GameSession,id:string,d:Difficulty,details:boolean){
 const s=game.state,def=mainStoryBoss(id)!,limit=unlockedDifficulty(s,id);
 const ui=new ChallengeSheet(hud,details?656:808,360,details?'BossRates':'BossChallenge');
 const {chance,three,quality,high}=bossChances(d,def.chapter),rates=t('rates',{n:high,p:quality.神器});
 const center=details?328:564,tabW=details?166:137,pitch=tabW+Math.max(10,8*hud.uiUnit/ui.u);
 const ty=Math.max(58,ui.hit+8*hud.uiUnit/ui.u)+(details?26:33);
 ui.heading(t(details?'detail':'title'),center,32,300,116,24);
 ui.text('×',ui.width-32,30,38,27,gold);
 ui.touch('back',ui.width-32,ui.hit/2,ui.hit,ui.hit);
 for(const i of DIFFICULTIES){
  const x=center+(i-1)*pitch,h=details?50:66;
  ui.card(x,ty,tabW,h,i===d);
  ui.image(challengeBadge(i),x-(details?25:34),ty,details?44:55,details?44:55);
  ui.text(difficultyText(i),x+23,ty-(details?0:10),70,19,tones[i]);
  if(!details)ui.text(t('hit',{n:BOSS_DAMAGE[i]}),x+24,ty+14,75,13);
  ui.touch('difficulty:'+i,x,ty,tabW,Math.max(h,ui.hit));
 }
 if(details){
  const cols=[74,164,244,329,414,499,584],y=Math.max(147,ty+43);
  ui.line(328,y,602,29,new Color(175,128,77,26));
  [t('box'),t('miss'),...CHEST_GRADES.map((q,i)=>['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'][i]+' '+mercenaryText(q))].forEach((v,i)=>ui.text(v,cols[i],y,80,14,gradeColors[i-1]??muted));
  BOSS_BOXES.forEach((category,i)=>{
   const cy=y+29*(i+1);
   ui.text(t(category),cols[0],cy,88,15);
   BOSS_DROPS[d][i].forEach((n,j)=>ui.text(n?n*5+'%':'—',cols[j+1],cy,73,15,n?gradeColors[j]:hex('#876d58')));
   ui.line(328,cy+14,600,.7,new Color(184,137,71,112));
  });
  ui.text(t('all',{n:three}),328,270,584,15,muted);
  ui.heading(rates,328,301,594,334,18);ui.text(t('source'),328,328,590,13,muted);
 }else{
  ui.image(scenes.get(def.id)!,162,163,316,316,true);
  // Keep the name readable over wet stone, reflective armor and axe blades.
  const fade=ui.node('PortraitShade',162,268,316,106).addComponent(CompactGraphics);
  for(let i=0;i<53;i++){
   fade.fillColor=new Color(15,9,6,Math.round(188*Math.min(1,i/31)));
   fade.rect(-158*ui.u,(51-2*i)*ui.u,316*ui.u,2*ui.u);fade.fill();
  }
  ui.line(320,180,1.6,352,hex('#ae773a'));
  ui.heading(chiefName(id),161,292,252,126,27);
  const first=d===2&&d<=limit&&!victories(s).some(v=>v.boss===id&&v.difficulty===2);
  if(first)ui.text(t('bonus'),161,257,284,13,gold);
  ui.text('Lv.'+def.level+'　·　'+AREAS[def.area].name,161,325,285,15,muted);
  const tip=d>limit?t('lock',{d:difficultyText(d-1)}):d===0?t('plain'):d===2&&id===MAIN_STORY_BOSSES.hrag.id?t('flame'):t('pursuit');
  ui.text(tip,center,ty+54,429,14.5,muted);
  ui.heading(rates,center,ty+82,425,275,15.5);
  BOSS_BOXES.forEach((cat,i)=>{
   const x=center+(i-1)*pitch;
   ui.image(chestArt(([5,3,4] as const)[i],false),x,ty+130,110,75);
   ui.text(t(cat),x-20,ty+181,77,14.5);
   ui.text(i?chance[i]+'%':t('always'),x+34,ty+181,43,15.5,gold);
  });
  const y=349-ui.hit/2;
  ui.button('detail',t('detail'),463,y,181);
  ui.button('fight',d>limit?t('locked'):t('start'),683,y,235,true,d>limit);
 }
 ui.finish();
}
