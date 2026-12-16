import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {trainingText} from '../../debug/locales';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {_decorator,BlockInputEvents,Color,Component,Label,Node,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {BUILD_INFO} from '../../app/BuildInfo';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {UI_MENU_BUTTON,UI_START_MENU as R} from '../../shared/ui/UiChrome';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {GoldMenuActions,type GoldMenuAction} from '../../shared/ui/GoldMenuActions';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {startMenuText as text} from '../locales/StartMenuText';

export interface JourneyStartState {canContinue:boolean;recoveryRequired:boolean;fromTitle?:boolean;restartError?:string;legacy?:boolean;}

const {ccclass}=_decorator;

/** Approved narrow menu. World/HUD ownership is restored when any action opens. */
@ccclass('JourneyStartScreen')
export class JourneyStartScreen extends Component {
 loaded=false;
 private hud:Hud;
 private hidden=new Map<Node,boolean>();
 private released=false;
 concealHud(hud:Hud){
  this.hud=hud;hud.modalDisposers.add(this.release);this.conceal();
 }
 configure(hud:Hud,failure:string,guestTest:boolean,state:JourneyStartState){
  this.concealHud(hud);
  const mobile=sys.isMobile,u=mobile?hud.touchTargetSize/R.hit:1.5,safe=sys.getSafeAreaRect(false),pad=12*u;
  const left=Math.max(pad,safe.x)-hud.width/2,right=Math.min(hud.width-pad,safe.x+safe.width)-hud.width/2,x=(left+right)/2;
  const top=Math.min(hud.height,safe.y+safe.height)-hud.height/2,bottom=Math.max(8*u,safe.y)-hud.height/2;
  const vertical=hud.height/R.height,reference=mobile?vertical:Math.min(vertical,hud.width/R.width);
  const art=Math.min(reference,R.maxWidth*u/R.buttonWidth,(right-left)/R.buttonWidth);
  const width=R.buttonWidth*art,hit=Math.max(hud.touchTargetSize,R.hit*u),minGap=(mobile?R.gap:R.desktopGap)*u;
  this.node.addComponent(BlockInputEvents);
  const shade=this.node.addComponent(CompactGraphics);shade.fillColor=new Color(C.background.r,C.background.g,C.background.b,108);shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
  const main:GoldMenuAction[]=[
   {action:'begin',primary:true,label:failure?text('reload'):state.canContinue?text('continue'):state.recoveryRequired?text('unavailable'):text('start'),disabled:!state.canContinue&&state.recoveryRequired},
   state.legacy?{action:'quick-legacy',label:'复制旧旅程'}:{action:'saves',label:text('saves')},
   ...(state.canContinue||state.recoveryRequired?[{action:'new',label:text('restart')}]:[]),
   {action:'settings',label:text('settings')},
  ];
  const tools:GoldMenuAction[]=[];
  if(BUILD_PROFILE.quickVerification)tools.push({action:'quick',label:'快速验证'});
  if(BUILD_PROFILE.trainingRange)tools.push({action:'training:enter',label:trainingText('title')});

  // Reserve a single version line below the visible main column, including when it scrolls.
  const stackHeight=(count:number,gap:number)=>count*hit+(count-1)*gap;
  const minimum=stackHeight(main.length,minGap);
  const footerH=R.footerClearance*u,footerGap=2*u,floor=bottom+footerH+footerGap;
  // Reserve the artwork and the clear strip above it before laying out any touch targets.
  const titleTop=Math.min(top-4*u,hud.height/2-(R.titleY-R.titleHeight/2)*(mobile?vertical:art));
  const titleY=titleTop-R.titleHeight*art/2,subtitleY=titleY-(R.subtitleY-R.titleY)*art;
  const subtitleBottom=subtitleY-R.subtitleHeight*art/2,ruleY=titleY-(R.ruleY-R.titleY)*art;
  const headerGap=(state.recoveryRequired?24:4)*u;
  const showRule=!state.recoveryRequired&&ruleY-10*u>=floor+minimum;
  const showSubtitle=subtitleBottom-headerGap>=floor+minimum;
  const logoBottom=showSubtitle?subtitleBottom:titleY-R.titleHeight*art/2;
  const headerBottom=showRule?ruleY-10*u:logoBottom-headerGap;
  // The saved location can put bright paving directly behind the gold lettering.
  for(let i=0;i<16;i++){
   shade.fillColor=new Color(C.background.r,C.background.g,C.background.b,5+i);
   shade.ellipse(x,(titleY+subtitleY)/2,(324-12*i)*art,(202-9*i)*art);shade.fill();
  }
  const title=this.text('StartTitle','剑与火',x,titleY,R.titleWidth*art,R.titleHeight*art,90*art,C.gold);
  const artwork=(name:string,id:string,y:number,w:number,h:number)=>
   UiSkin.asset(hud.node(name,this.node,x,y,w*art,h*art),id,w*art,h*art,false,art);
  artwork('StartWordmark',R.title,titleY,R.titleWidth,R.titleHeight);
  const subtitle=showSubtitle?this.text('StartSubtitle','破晓之战',x,subtitleY,R.subtitleWidth*art,R.subtitleHeight*art,44*art,C.gold):null;
  if(showSubtitle)artwork('StartSubtitleArt',R.subtitle,subtitleY,R.subtitleWidth,R.subtitleHeight);
  if(state.recoveryRequired)this.text('StartSaveStatus',text(state.canContinue?'recovery':'restartRequired'),x,logoBottom-12*u,Math.min(right-left,Math.max(width,640*art)),20*u,11*u,C.muted);
  else if(showRule)artwork('StartTitleRule',R.rule,ruleY,R.ruleWidth,R.ruleHeight);

  // Share the surplus between each pair of rows and both ends of the column.
  const available=Math.max(hit,headerBottom-floor);
  const gap=minGap+Math.min(12*u,Math.max(0,available-minimum)/(main.length+1));
  const stackH=stackHeight(main.length,gap),viewH=Math.min(stackH,available),stackTop=floor+(available+viewH)/2;
  const scroll=viewH<stackH?RpgPanel.scroll(hud,this.node,x,stackTop-viewH/2,width,viewH,stackH,u):null;
  const actions=hud.node('MenuActions',scroll??this.node,scroll?0:x,(scroll?0:stackTop)-stackH/2,width,stackH).addComponent(GoldMenuActions);
  const activate=(action:string)=>hud.actions.click(action);
  actions.configure(main,{width,height:hit,gap,unit:u,visualHeight:mobile?hit-2*u:R.buttonHeight*art,pixelScale:art,fontSize:Math.max(14*u,R.labelSize*art)},activate);
  const groups=[actions],stackBottom=stackTop-viewH;
  if(tools.length){
   const toolWidth=Math.min(136*u,right-x-width/2-pad),h=stackHeight(tools.length,gap);
   const shortcuts=hud.node('TestActions',this.node,right-toolWidth/2,stackBottom+h/2,toolWidth,h).addComponent(GoldMenuActions);
   shortcuts.configure(tools,{width:toolWidth,height:hit,gap,unit:u,visualHeight:UI_MENU_BUTTON.visualHeight*u,fontSize:14*u},activate);
   groups.push(shortcuts);
  }
  const version=this.text('StartVersion',`v${BUILD_INFO.version}${guestTest?' · 游客测试 · 仅本机存档':''}`,x,stackBottom-footerGap-footerH/2,(guestTest?176:92)*u,footerH,guestTest?11*u:12*u,C.muted);
  version.enableWrapText=false;version.lineHeight=15*u;version.enableOutline=true;version.outlineColor=C.dark;version.outlineWidth=u;
  const frames=(showSubtitle?[R.title,R.subtitle]:[R.title]).map(id=>UiSkin.frame('ui/quiet-bronze/'+id,0,this.node));
  void Promise.all([...groups.map(group=>group.ready),...frames]).then(()=>{
   if(!this.isValid||this.released)return;
   title.node.active=false;if(subtitle)subtitle.node.active=false;this.loaded=groups.every(group=>group.loaded);
  }).catch(()=>{console.warn('Title menu chrome unavailable; wordmark text retained.');});
 }
 private text(name:string,value:string,x:number,y:number,w:number,h:number,size:number,color:Color,parent=this.node){
  const label=this.hud.text(parent,value,x,y,w,size,color,h);label.node.name=name;label.horizontalAlign=Label.HorizontalAlign.CENTER;applyRpgFont(label);return label;
 }
 private conceal(){
  for(const child of this.hud.root.children){
   if(child===this.hud.modal||child.name==='JourneyLoading'||child.name==='PreparingPage'||child.name==='CampaignScene')continue;
   if(!this.hidden.has(child))this.hidden.set(child,child.active);
   child.active=false;
  }
 }
 lateUpdate(){if(!this.released)this.conceal();}
 private release=()=>{if(this.released)return;this.released=true;this.enabled=false;for(const [node,active]of this.hidden)if(node.isValid)node.active=active;this.hidden.clear();this.hud?.modalDisposers.delete(this.release);};
 onDestroy(){this.release();}
}

export function showJourneyStart(hud:Hud,failure:string,guestTest:boolean,state:JourneyStartState){
 hud.clearModal();hud.modal.setSiblingIndex(hud.root.children.length-1);
 const root=hud.node('JourneyStartScreen',hud.modal,0,0,hud.width,hud.height);
 root.addComponent(JourneyStartScreen).configure(hud,failure,guestTest,state);
}
