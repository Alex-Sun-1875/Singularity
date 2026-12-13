import {BUILD_PROFILE} from '../../shared/BuildProfile';
import {trainingText} from '../../debug/locales';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {_decorator,BlockInputEvents,Color,Component,Graphics,Label,Node,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {BUILD_INFO} from '../../app/BuildInfo';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {UI_START_MENU as R} from '../../shared/ui/UiChrome';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {GoldMenuActions} from '../../shared/ui/GoldMenuActions';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {startMenuText as text} from '../locales/StartMenuText';

export interface JourneyStartState {canContinue:boolean;recoveryRequired:boolean;fromTitle?:boolean;restartError?:string;temporary?:boolean;}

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
  const u=sys.isMobile?hud.touchTargetSize/R.hit:1.5,safe=sys.getSafeAreaRect(false),pad=12*u;
  const left=-hud.width/2+Math.max(pad,safe.x),right=-hud.width/2+Math.min(hud.width-pad,safe.x+safe.width),bottom=-hud.height/2+Math.max(pad,safe.y),x=(left+right)/2;
  const vertical=hud.height/R.height,art=Math.min(vertical,hud.width/R.width,R.maxWidth*u/R.buttonWidth),width=R.buttonWidth*art,visualH=R.buttonHeight*art,hit=Math.max(hud.touchTargetSize,R.hit*u),step=Math.max(R.buttonStep*vertical,hit+R.gap*u);
  this.node.addComponent(BlockInputEvents);
  if(BUILD_PROFILE.name==='test'&&!failure&&!state.temporary){
   const w=112*u,h=Math.max(hud.touchTargetSize,48*u);
   const survey=hud.node('ExpeditionEntry',this.node,right-w/2,bottom+h/2,w,h).addComponent(GoldMenuButton);
   survey.configure({label:'第三章 · 河湾',width:w,height:h,unit:u,visualHeight:h*.86,pixelScale:art,fontSize:14*u},()=>hud.actions.click('expedition:start'));
  }
  const shade=this.node.addComponent(CompactGraphics);shade.fillColor=new Color(C.background.r,C.background.g,C.background.b,108);shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
  const entries=[
   {action:'begin',label:failure?text('reload'):state.canContinue?text('continue'):state.recoveryRequired?text('unavailable'):text('start'),disabled:!state.canContinue&&state.recoveryRequired},
   ...(!state.temporary?[{action:'saves',label:text('saves')}]:[]),
   ...(state.canContinue||state.recoveryRequired?[{action:'new',label:text('restart')}]:[]),
   {action:'settings',label:text('settings')},...(BUILD_PROFILE.trainingRange?[{action:'training:enter',label:trainingText('title')}]:[]),
  ];
  const footerY=Math.max(bottom+12*u,hud.height/2-R.footerY*vertical),lastMinimum=footerY+R.footerClearance*u+hit/2;
  const top=Math.min(hud.height/2,safe.y+safe.height-hud.height/2);
  // Leave the wordmark clear of the action stack on shorter test devices.
  const split=entries.length===5&&top-lastMinimum-4*step-hit/2<70*u;
  const pair=split?entries.splice(-2):[];
  const span=(entries.length-1)*step,first=Math.min(R.buttonFirstY*vertical,hud.height/2-lastMinimum-span-(split?step:0));
  const space=top-(hud.height/2-first+hit/2),scale=Math.min(art,Math.max(.01,(space-8*u)/220));
  const ruleY=hud.height/2-first+hit/2+Math.max(10*u,20*scale);
  const titleY=ruleY+(R.ruleY-R.titleY)*scale,subtitleY=ruleY+(R.ruleY-R.subtitleY)*scale;
  const title=this.text('StartTitle','剑与火',x,titleY,R.titleWidth*scale,R.titleHeight*scale,90*scale,C.gold),subtitle=this.text('StartSubtitle','破晓之战',x,subtitleY,R.subtitleWidth*scale,R.subtitleHeight*scale,44*scale,C.gold);
  UiSkin.asset(hud.node('StartWordmark',this.node,x,titleY,R.titleWidth*scale,R.titleHeight*scale),R.title,R.titleWidth*scale,R.titleHeight*scale,false,scale);
  UiSkin.asset(hud.node('StartSubtitleArt',this.node,x,subtitleY,R.subtitleWidth*scale,R.subtitleHeight*scale),R.subtitle,R.subtitleWidth*scale,R.subtitleHeight*scale,false,scale);
  if(state.recoveryRequired)this.text('StartSaveStatus',text(state.canContinue?'recovery':'restartRequired'),x,ruleY,Math.max(width,640*art),20*u,11*u,C.muted);
  else UiSkin.asset(hud.node('StartTitleRule',this.node,x,ruleY,R.ruleWidth*scale,R.ruleHeight*scale),R.rule,R.ruleWidth*scale,R.ruleHeight*scale,false,scale);
  const actions=hud.node('MenuActions',this.node,x,hud.height/2-first-span/2,width,hit+span).addComponent(GoldMenuActions);
  actions.configure(entries.map((entry,i)=>({...entry,primary:i===0})),{width,height:hit,gap:step-hit,unit:u,visualHeight:visualH,pixelScale:art,fontSize:Math.max(14*u,R.labelSize*art)},action=>hud.actions.click(action));
  pair.forEach((entry,i)=>{
   const gap=R.gap*u,w=(width-gap)/2;
   const button=hud.node(entry.action,this.node,x+(i-.5)*(w+gap),hud.height/2-first-span-step,w,hit).addComponent(GoldMenuButton);
   button.configure({label:entry.label,width:w,height:hit,unit:u,visualHeight:visualH,pixelScale:art,fontSize:14*u},()=>hud.actions.click(entry.action));
  });
  this.text('StartVersion',`v${BUILD_INFO.version}${guestTest?' · 游客测试 · 仅本机存档':''}`,x,footerY,Math.max(width,hud.width-48*u),24*u,guestTest?11*u:12*u,C.muted);
  void Promise.all([actions.ready,...[R.title,R.subtitle,R.rule].map(id=>UiSkin.frame('ui/quiet-bronze/'+id,0,this.node))]).then(()=>{if(this.isValid&&!this.released){title.node.active=false;subtitle.node.active=false;this.loaded=actions.loaded;}}).catch(()=>{console.warn('Title menu chrome unavailable; wordmark text retained.');});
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
