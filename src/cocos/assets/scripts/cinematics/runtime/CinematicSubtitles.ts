import {ButtonComponent as Button,Color,Graphics,Label,Node,sys,UIOpacity,UITransform,Vec2} from 'cc';
import type {Hud} from '../../app/Hud';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {isMinigameRuntime} from '../../platform/RuntimePlatform';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_PANEL_HEADER} from '../../shared/ui/UiChrome';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {currentLocale} from '../../shared/i18n/Localization';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {cinematicText} from '../locales';
import {cinematicLayout,CINEMATIC_STYLE as S} from '../common/CinematicLayout';
import {bindButtonFeedback} from '../../shared/ui/ButtonFeedback';

/** The backdrop and the lower rule stay still while the two voices trade places. */
export class CinematicSubtitles {
 readonly root:Node;readonly layout:ReturnType<typeof cinematicLayout>;
 readonly revision=viewportMetrics.revision;
 private opacity:UIOpacity;private voice:UIOpacity;private speaker:Label;private caption:Label;
 private controls:Label[]=[];private last=false;
 private continueArrow:Graphics;private skipArrows:Node;private rule:Node;
 private continueGeometry?:{labelX:number;arrowX:number;arrowY:number;width:number;height:number;gap:number};
 constructor(private hud:Hud){
  const w=hud.width,h=hud.height,scale=viewportMetrics.logicalPixel(h),safe=sys.getSafeAreaRect(false);
  const l=this.layout=cinematicLayout(w,h,{left:safe.x,right:Math.max(0,w-safe.x-safe.width),top:Math.max(0,h-safe.y-safe.height),bottom:safe.y},scale);
  const u=l.unit,menu=viewportMetrics.menuRect;
  const reserved=menu?menu.bottom/menu.windowHeight*h:isMinigameRuntime?UI_PANEL_HEADER.fallbackCapsuleHeight*scale:0;
  if(reserved)l.skipY=Math.max(l.skipY,reserved+8*scale+l.hit/2);
  this.root=hud.node('CinematicSubtitles',hud.root,0,0,w,h);this.opacity=this.root.addComponent(UIOpacity);
  const shade=(height:number,top:boolean,alpha:number)=>{
   const node=hud.node(top?'StoryShade':'SubtitleGradient',this.root,0,(top?1:-1)*(h-height)/2,w,height);
   UiSkin.sprite(node,'ui/cinematics/subtitle-gradient',w,height,new Color(255,255,255,alpha));
   if(top)node.setScale(1,-1,1);
  };
  shade(105*u,true,210);
  // Layer the game's existing soft mask for legibility over sunlit stone.
  const depth=h-l.captionY+(S.gradientHeight-75)*u;
  shade(depth,false,255);shade(depth,false,223);
  this.rule=UiSkin.asset(this.root,'start-menu-rule-v8',122*u,10*u,false).node;
  const content=hud.node('Voice',this.root,0,0,w,h);
  this.voice=content.addComponent(UIOpacity);
  this.speaker=this.label(content,'Speaker',l.captionX-w/2,h/2-l.speakerY,l.captionWidth,S.speaker*u,26*u,C.gold);
  this.speaker.overflow=Label.Overflow.NONE;
  const name=this.speaker.node,box=name.getComponent(UITransform)!;
  const rules=[-1,1].map(sign=>{
   const rule=UiSkin.asset(name,'rpg-forge-header-rule-v7',139*u,6*u,false).node;
   if(sign<0)rule.setScale(-rule.scale.x,rule.scale.y,1);
   return rule;
  });
  const align=()=>rules.forEach((rule,i)=>{
   rule.active=box.width+120*u<l.captionWidth;
   rule.setPosition((i?1:-1)*(box.width/2+80*u),0);
  });
  name.on(Node.EventType.SIZE_CHANGED,align);align();
  this.caption=this.label(content,'Subtitle',l.captionX-w/2,h/2-l.captionY,l.captionWidth,S.caption*u,S.lineHeight*2*u,F.color('text.normal'));
  this.caption.lineHeight=S.lineHeight*u;
  const skip=this.control('SkipStory',l.skipX,l.skipY,'campaign:skip',false);
  const arrows=hud.node('SkipChevrons',skip,0,0,13*u,13*u).addComponent(CompactGraphics);
  this.skipArrows=arrows.node;
  arrows.lineWidth=u;arrows.strokeColor=C.gold;
  for(const x of [-3,1]){arrows.moveTo(x*u,4*u);arrows.lineTo((x+4)*u,0);arrows.lineTo(x*u,-4*u);}arrows.stroke();
  const next=this.control('ContinueStory',l.continueX,l.continueY,'campaign:next',true);
  this.continueArrow=hud.node('ContinueChevron',next,0,0,10*u,16*u).addComponent(CompactGraphics);
  this.refreshControls();
 }
 private label(parent:Node,name:string,x:number,y:number,width:number,size:number,height:number,color:Color){
  const n=this.hud.node(name,parent,x,y,width,height),l=n.addComponent(Label);
  l.fontSize=size;l.lineHeight=size*1.5;l.color=color;l.horizontalAlign=Label.HorizontalAlign.CENTER;
  l.verticalAlign=Label.VerticalAlign.CENTER;l.overflow=Label.Overflow.CLAMP;l.enableWrapText=false;
  l.enableShadow=true;l.shadowColor=new Color(0,0,0,230);l.shadowBlur=3*this.layout.unit;l.shadowOffset=new Vec2(0,-this.layout.unit);
  applyRpgFont(l);return l;
 }
 private control(name:string,x:number,y:number,action:string,next:boolean){
  const l=this.layout,u=l.unit,n=this.hud.node(name,this.root,x-this.hud.width/2,this.hud.height/2-y,l.controlWidth,l.hit);
  const button=n.addComponent(Button);button.transition=Button.Transition.NONE;
  const idle=next?C.gold:F.color('text.normal');
  const text=this.label(n,name+'Label',next?0:-8*u,0,l.controlWidth,S.controlSize*u,26*u,idle);
  bindButtonFeedback(n,button,state=>{text.color=state==='idle'?idle:F.color('state.ready');if(next)this.drawContinueArrow(text.color);});
  n.on(Button.EventType.CLICK,()=>this.hud.actions.click(action));this.controls.push(text);
  return n;
 }
 refreshControls(){
  const u=this.layout.unit,size=S.controlSize*u,en=currentLocale()==='en';
  const [skip,next]=this.controls;
  skip.string=cinematicText('ui.skip');
  this.skipArrows.setPosition((en?1.09:1)*size+4*u,u);
  next.string=cinematicText(this.last?'ui.resume':'ui.continue');
  // Ink bounds of rpg-serif-v2 in em. Keep each chevron on the glyph centre instead of the label box.
  const [advance,left,right,bottom,top]=en
   ?this.last?[3.959,.051,3.917,-.015,.732]:[4.56,.054,4.518,-.017,.777]
   :this.last?[4,.033,3.965,-.082,.841]:[2,.029,1.967,-.084,.839];
  const width=6*u,gap=8*u;
  const geo=this.continueGeometry={labelX:-(width+gap+(left+right-advance)*size)/2,
   arrowX:((right-left)*size+gap)/2,arrowY:((top+bottom)/2-.37)*size-next.shadowOffset.y,
   width,height:(top-bottom)*size*.78,gap};
  next.node.setPosition(geo.labelX,0);this.continueArrow.node.setPosition(geo.arrowX,geo.arrowY);
  this.drawContinueArrow(next.color);
 }
 private drawContinueArrow(color:Color){
  const g=this.continueArrow,geometry=this.continueGeometry;if(!g||!geometry)return;
  const {width,height}=geometry;g.clear();g.strokeColor=color;g.lineWidth=1.25*this.layout.unit;
  g.lineCap=Graphics.LineCap.ROUND;g.lineJoin=Graphics.LineJoin.ROUND;
  g.moveTo(-width/2,height/2);g.lineTo(width/2,0);g.lineTo(-width/2,-height/2);g.stroke();
 }
 show(speaker:string,text:string,last:boolean){
  const l=this.layout,u=l.unit,two=text.includes('\n');
  this.speaker.string=speaker;this.caption.string=text;
  this.speaker.node.setPosition(l.captionX-this.hud.width/2,this.hud.height/2-l.speakerY+(two?11*u:0));
  this.rule.setPosition(l.captionX-this.hud.width/2,this.hud.height/2-l.captionY-(two?42:32)*u);
  this.last=last;this.refreshControls();
 }
 fade(amount:number,captionAmount=1){
  this.opacity.opacity=Math.round(255*amount);this.voice.opacity=Math.round(255*captionAmount);
 }
 inspect(){const l=this.layout,u=l.unit;return {speaker:this.speaker.string,text:this.caption.string,fontSize:this.caption.fontSize/u,lineHeight:this.caption.lineHeight/u,
  subtitle:{x:l.captionX/u,y:l.captionY/u,width:l.captionWidth/u},controls:this.controls.map(c=>c.string),continueGeometry:this.continueGeometry,hit:l.hit/u,layout:l};}
 destroy(){this.root.destroy();}
}
