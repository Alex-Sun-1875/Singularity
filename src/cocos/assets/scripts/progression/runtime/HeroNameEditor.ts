import {BlockInputEvents,Color,EditBox,Label,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {HERO_NAME_LIMIT,validHeroName} from '../../data/chapters/chapter-01/OpeningJourney';
import {preparationText as t} from '../locales';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {GoldPanelShell} from '../../shared/ui/GoldPanelShell';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {goldTextField} from '../../shared/ui/GoldTextField';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {applyRpgFont} from '../../shared/ui/RpgFont';

export class HeroNameEditor {
 private edit?:EditBox;
 private feedback?:Label;
 constructor(private draft:string){}
 suspend(){
  if(this.edit?.isValid){this.draft=this.edit.string;this.edit.blur();}
 }
 submit(commit:(value:string)=>boolean){
  this.suspend();
  const name=this.draft.trim();
  const error=!name?t('name.empty'):!validHeroName(name)?t('name.invalid'):!commit(name)?t('name.failure'):'';
  if(error&&this.feedback){this.feedback.string=error;this.feedback.color=C.red;}
  return !error;
 }
 render(hud:Hud){
  if(this.edit)hud.clearModal();
  const safe=sys.getSafeAreaRect(false),u=Math.max(hud.uiUnit,hud.touchTargetSize/48),hit=48*u,gap=10*u;
  const width=Math.min(396*u,safe.width-2*gap),fieldWidth=width-4*gap,mobile=sys.isMobile;
  const body=GoldPanelShell.measure({width,hit,unit:u,mobile}).bodyTop,height=body+2*hit+100*u;
  const cover=hud.node('HeroNameBackdrop',hud.modal,0,0,hud.width,hud.height);
  const shade=cover.addComponent(CompactGraphics);
  shade.fillColor=new Color(C.background.r,C.background.g,C.background.b,160);
  shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
  cover.addComponent(BlockInputEvents);
  const panel=hud.node('HeroNameEditor',cover,safe.x+(safe.width-hud.width)/2,safe.y+(safe.height-hud.height)/2,width,height);
  const click=(action:string)=>hud.actions.click(action);
  panel.addComponent(GoldPanelShell).configure({title:t('name.title'),width,height,hit,unit:u,mobile,viewport:hud,dismissAction:'name:cancel'},click);
  const top=height/2-body;
  const message=(text:string,y:number)=>{
   const l=hud.text(panel,text,0,y,fieldWidth,14*u,C.muted,28*u);
   l.horizontalAlign=Label.HorizontalAlign.CENTER;l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;applyRpgFont(l);return l;
  };
  message(t('name.hint',{limit:HERO_NAME_LIMIT}),top-18*u);
  const edit=this.edit=goldTextField(hud,panel,'HeroName',top-40*u-hit/2,fieldWidth,hit,u,18*u,this.draft,t('name.title'));
  this.feedback=message('',top-40*u-hit-18*u);
  edit.node.on('text-changed',()=>{this.draft=edit.string;if(this.feedback)this.feedback.string='';});
  edit.node.on('editing-return',()=>edit.blur());
  hud.modalDisposers.add(()=>{this.suspend();this.edit=undefined;this.feedback=undefined;});
  const w=(fieldWidth-gap)/2;
  [t('cancel'),t('name.save')].forEach((label,i)=>{
   const action=i?'name:save':'name:cancel',n=hud.node(action,panel,(i-.5)*(w+gap),-height/2+2*gap+hit/2,w,hit);
   n.addComponent(GoldMenuButton).configurePreparation({label,width:w,height:hit,unit:u,primary:!!i},()=>click(action));
  });
 }
}
