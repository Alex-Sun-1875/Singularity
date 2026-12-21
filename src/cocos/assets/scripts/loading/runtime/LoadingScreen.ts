import type {AreaDef} from '../../core/Contracts';
import {chapterForArea} from '../../data/journey/ChapterJourney';
import {guideText} from '../../progression/locales/GuideText';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {BlockInputEvents,Color,EventTouch,Graphics,Label,Node,Sprite,SpriteFrame,Texture2D,Tween,UITransform,sys,tween} from 'cc';
import type {Hud} from '../../app/Hud';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';

const INK=C.ink,GOLD=C.gold;
const TIPS=[
 guideText.loading[0],
 '沿道路和石阶探索。地图上的标记可帮助你找到实际可走的入口。',
 '弓按住蓄力、松手放箭。技能可按住预瞄、拖动选点，再松手释放。',
 guideText.loading[1],
 '脱战后可随时更换装备，无需返回检查点。已领取的遗物和商人的余货会随旅途保存。',
 guideText.loading[2],
 '一条路走不通时，试试别的办法。留意信件、侧门，以及人物愿意说出的另一条线索。',
];

/** Original artwork; the caller supplies real asset/actor loading progress. */
export class LoadingScreen {
 private pageRoot:Node|null=null;private pageVisible=false;private pageMessage=false;
 private root:Node|null=null;private background:Sprite|null=null;private percentage:Label|null=null;private tip:Label|null=null;
 private fill:Graphics|null=null;private spinner:Node|null=null;private visible=false;private progress=0;private width=0;private height=0;
 private readonly startupFrame=new SpriteFrame();
 private posterFrame:SpriteFrame|null=null;
 private posterChapter=1;
 private journeyChapter=0;
 private chapterFrame:SpriteFrame|null=null;
 private artworkOwner:Node|null=null;
 private artworkPath='';
 private caption='';
 private elapsed=0;
 private tipIndex=0;
 constructor(private readonly hud:Hud,texture:Texture2D|null){
  // The first scene owns this texture. It is ready even before resources or login.
  this.startupFrame.packable=false;
  if(texture)this.startupFrame.texture=texture;
  // The host already decoded the lightweight JPEG. Keep its pixels through
  // authentication, without adding another scene dependency or bundle request.
  const host=globalThis as {__SINGULARITY_POSTER__?:{chapter?:number;image?:HTMLImageElement}};
  const poster=host.__SINGULARITY_POSTER__;
  delete host.__SINGULARITY_POSTER__;
  if(!poster?.image||(poster.chapter!==2&&poster.chapter!==3))return;
  const image=poster.image,width=image.naturalWidth??image.width,height=image.naturalHeight??image.height;
  if(!width||!height)return;
  const preview=new Texture2D();
  try{
   preview.reset({width,height,format:Texture2D.PixelFormat.RGBA8888});
   preview.uploadData(image);
   const frame=new SpriteFrame();frame.packable=false;frame.texture=preview;
   this.posterFrame=frame;this.posterChapter=poster.chapter;
   this.tipIndex=poster.chapter-1;
  }catch{preview.destroy();}
 }
 private releasePoster():void {
  const frame=this.posterFrame;
  if(!frame)return;
  const texture=frame.texture;
  this.posterFrame=null;frame.destroy();texture.destroy();
 }
 startJourney(chapter:1|2|3):void {
  this.journeyChapter=chapter;
  if(this.posterChapter!==chapter)this.releasePoster();
  this.showChapter(chapter,'');
 }
 enterArea(area:Pick<AreaDef,'id'|'name'>):void {
  // The saved map may belong to an earlier chapter. During cold start the
  // whole cover follows the story until the first world has been drawn.
  if(this.journeyChapter)return;
  this.showChapter(chapterForArea(area.id),area.name);
 }
 private showChapter(chapter:number,name:string):void {
  const path=chapter===2?'ui/loading/split-peaks':chapter===3?'ui/loading/storm-estuary':'';
  const changed=this.caption!==name;
  this.caption=name;
  if(this.artworkPath!==path)this.selectArtwork(path);
  else this.displayArtwork();
  if(!this.visible)this.show(-1);
  else if(changed)this.refresh();
 }
 show(progress:number,caption?:string):void {
  if(caption!==undefined)this.caption=caption;
  this.visible=true;this.progress=progress<0?-1:Math.max(0,Math.min(1,progress));
  if(!this.root?.isValid||this.root.parent!==this.hud.root||this.width!==this.hud.width||this.height!==this.hud.height)this.build();
  if(this.root){this.root.active=true;this.root.setSiblingIndex(this.hud.root.children.length-1);}this.refresh();
 }
 /** Call after Hud.resize(); rebuilds safely if Hud replaced its root children. */
 update(dt=0):void {
  if(this.visible){
   if(!this.root?.isValid||this.root.parent!==this.hud.root||this.width!==this.hud.width||this.height!==this.hud.height)this.build();
   this.root?.setSiblingIndex(this.hud.root.children.length-1);
   if(!this.hud.reducedMotion&&this.elapsed<6){
    this.elapsed=Math.min(6,this.elapsed+Math.min(dt,.1));
    const zoom=1+.025*(1-Math.pow(1-this.elapsed/6,2));
    this.background?.node.setScale(zoom,zoom,1);
   }
  }
  if(this.pageVisible)this.coverPage();
 }
 /** Keep the complete previous page visible while blocking its stale controls. */
 coverPage(message=false):void {
  this.pageVisible=true;this.pageMessage=this.pageMessage||message;
  const size=this.pageRoot?.getComponent(UITransform);
  if(!this.pageRoot?.isValid||this.pageRoot.parent!==this.hud.root||size?.width!==this.hud.width||size?.height!==this.hud.height){
   this.pageRoot?.destroy();this.pageRoot=this.hud.node('PreparingPage',this.hud.root,0,0,this.hud.width,this.hud.height);this.pageRoot.addComponent(BlockInputEvents);
  }
  this.pageRoot.setSiblingIndex(this.hud.root.children.length-1);
  if(this.pageMessage&&!this.pageRoot.getChildByName('PageLoadingStatus')){
   const u=this.hud.touchTargetSize/48,status=this.hud.node('PageLoadingStatus',this.pageRoot,0,0,250*u,64*u);UiSkin.panel(status,250*u,64*u);
   this.hud.text(status,'正在准备页面…',0,0,224*u,16*u,INK,48*u).horizontalAlign=Label.HorizontalAlign.CENTER;
  }
 }
 uncoverPage():void {this.pageVisible=false;this.pageMessage=false;this.pageRoot?.destroy();this.pageRoot=null;}
 hide():void {
  // A fast progress burst must not cycle through several unreadable tips.
  if(this.visible)this.tipIndex=(this.tipIndex+1)%TIPS.length;
  this.visible=false;this.caption='';this.journeyChapter=0;this.releaseScreen();this.releasePoster();
 }
 trimArtwork():void {if(!this.visible)this.selectArtwork('');}
 destroy():void {this.uncoverPage();this.hide();this.trimArtwork();this.startupFrame.destroy();}
 private releaseScreen():void {
  if(!this.root)return;
  this.elapsed=0;
  if(this.spinner)Tween.stopAllByTarget(this.spinner);
  if(this.root.isValid){
   this.root.active=false;
   if(this.background)this.background.spriteFrame=null;
   this.root.destroy();
  }
  UiSkin.releaseOwner(this.root);
  this.root=this.spinner=null;
  this.background=this.percentage=this.tip=this.fill=null;
 }
 private build():void {
  this.releaseScreen();
  const hud=this.hud,w=hud.width,h=hud.height,mobile=sys.isMobile,portrait=w<h;this.width=w;this.height=h;
  const root=hud.node('JourneyLoading',hud.root,0,0,w,h);this.root=root;
  const backdrop=root.addComponent(CompactGraphics);backdrop.fillColor=new Color(40,62,65);backdrop.rect(-w/2,-h/2,w,h);backdrop.fill();
  for(const type of [Node.EventType.TOUCH_START,Node.EventType.TOUCH_MOVE,Node.EventType.TOUCH_END,Node.EventType.TOUCH_CANCEL])root.on(type,(event:EventTouch)=>{event.propagationStopped=true;});
  const picture=hud.node('ChapterArtwork',root,0,0,w,h);this.background=picture.addComponent(Sprite);this.background.sizeMode=Sprite.SizeMode.CUSTOM;this.background.trim=false;
  this.displayArtwork();
  const shade=hud.node('ReadingShade',root,0,0,w,h),g=shade.addComponent(CompactGraphics);
  // Wide phones crop part of the natural foreground, especially on the river.
  const band=h*.36/48;
  for(let i=0;i<48;i++){g.fillColor=new Color(5,10,15,Math.round(226*(1-Math.pow(i/47,2))));g.rect(-w/2,-h/2+i*band,w,band+.3);g.fill();}
  const bottom=-h/2,tipY=bottom+(portrait?180:mobile?92:76),progressY=bottom+(portrait?112:mobile?35:30),pad=Math.max(38,w*.035),contentW=portrait?w-56:Math.min(980,w-pad*2-140);
  this.tip=hud.text(root,TIPS[0],0,tipY,contentW,portrait?22:mobile?27:19,INK,portrait?90:mobile?82:58);this.tip.horizontalAlign=Label.HorizontalAlign.CENTER;this.tip.node.name='LoadingTip';
  const trackW=portrait?w-76:Math.min(480,w*.37),track=hud.node('RealProgress',root,0,progressY,trackW,2),tg=track.addComponent(CompactGraphics);tg.strokeColor=new Color(C.line.r,C.line.g,C.line.b,150);tg.lineWidth=1;tg.moveTo(-trackW/2,0);tg.lineTo(trackW/2,0);tg.stroke();this.fill=hud.node('ProgressFill',track,0,0,trackW,2).addComponent(CompactGraphics);
  const statusY=portrait?bottom+78:tipY-1,spinner=hud.node('LoadingCompass',root,portrait?45:w/2-pad-22,statusY,54,54);this.spinner=spinner;const sg=spinner.addComponent(CompactGraphics);sg.strokeColor=GOLD;sg.lineWidth=1.6;sg.circle(0,0,16);sg.stroke();sg.strokeColor=C.ink;sg.lineWidth=2.4;sg.arc(0,0,11,Math.PI*.08,Math.PI*1.43,false);sg.stroke();for(let i=0;i<4;i++){const a=i*Math.PI/2;sg.moveTo(Math.cos(a)*19,Math.sin(a)*19);sg.lineTo(Math.cos(a)*25,Math.sin(a)*25);sg.stroke();}
  this.percentage=hud.text(root,'',portrait?-30:w/2-pad-95,statusY,84,mobile?28:19,GOLD,45);this.percentage.horizontalAlign=Label.HorizontalAlign.RIGHT;this.percentage.node.name='LoadingPercentage';
  if(!hud.reducedMotion)tween(spinner).by(2.8,{angle:-360}).repeatForever().start();
  this.refresh();
 }
 // Keep one optional chapter image between trips. A late download may warm
 // the next trip, but cannot replace a newer destination or reopen a cover.
 private selectArtwork(path:string):void {
  this.chapterFrame=null;
  this.displayArtwork();
  if(this.artworkOwner){
   UiSkin.releaseOwner(this.artworkOwner);
   this.artworkOwner.destroy();
   this.artworkOwner=null;
  }
  this.artworkPath=path;
  if(!path)return;
  const owner=this.artworkOwner=new Node('LoadingArtwork');
  void UiSkin.frame(path,0,owner).then(frame=>{
   if(this.artworkOwner!==owner)return;
   this.chapterFrame=frame;
   this.displayArtwork();
  }).catch(()=>{
   if(this.artworkOwner===owner)this.selectArtwork('');
  });
 }
 private displayArtwork():void {
  const sprite=this.background,frame=this.chapterFrame??this.posterFrame??this.startupFrame;
  if(!sprite||!frame.texture)return;
  sprite.spriteFrame=frame;
  const aspect=frame.originalSize.width/frame.originalSize.height;
  const width=Math.max(this.width,this.height*aspect);
  sprite.node.getComponent(UITransform)!.setContentSize(width,width/aspect);
 }
 private refresh():void {
  if(!this.root?.isValid)return;const known=this.progress>=0;
  if(this.percentage)this.percentage.string=known?`${Math.round(this.progress*100)}%`:'';
  if(this.tip){
   const portrait=this.width<this.height;
   this.tip.fontSize=portrait?22:this.caption?(sys.isMobile?38:28):(sys.isMobile?27:19);
   this.tip.string=portrait?'横屏游玩，地图与背包会更清晰。':this.caption||TIPS[this.tipIndex];
  }
  if(this.fill){const width=this.fill.node.getComponent(UITransform)!.width;this.fill.clear();if(known){this.fill.strokeColor=GOLD;this.fill.lineWidth=2;this.fill.moveTo(-width/2,0);this.fill.lineTo(-width/2+width*this.progress,0);this.fill.stroke();}}
 }
}
